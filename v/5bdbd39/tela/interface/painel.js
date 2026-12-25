// O que aparece durante a corrida: lugar, volta, avaria da nave, altura, alertas, direcional e botões.
import { armaPronta, armaPresa } from '../../nucleo/combate.js';
import { armaPorId, perkPorId } from '../../nucleo/dados/armas.js';
import { EFEITO_PECA, NOME_PECA, PECAS } from '../../nucleo/dados/naves.js';
import { corDe } from '../cena/naves.js';
import { el, texto } from './comum.js';
import { icone } from './icones.js';

// a nave vista de cima, bico para cima; uma forma por peça
const DESENHO = {
  asaE: 'M21 30L3 42v9l5-2v4l13-5z', asaD: 'M39 30l18 12v9l-5-2v4l-13-5z', motorE: 'M14 47h9l1 4v11l-2 4h-7l-2-4V51z', motorD: 'M37 47h9l1 4v11l-2 4h-7l-2-4V51z',
  bico: 'M27 3h6l6 18H21z', cauda: 'M26 56h8l1 8 6 4v4H19v-4l6-4z',
};
const CASCO = 'M22 23h16l2 6v22l-4 4H24l-4-4V29z';
const OITAVADO = '30,3 70,3 97,30 97,70 70,97 30,97 3,70 3,30';
const estadoDaPeca = (parte) => (parte <= 0 ? 'fora' : parte < 0.45 ? 'ruim' : parte < 0.8 ? 'meio' : 'boa');
const ALTO = 12, CRUZEIRO = 3.2; // faixa do indicador de altura, em metros
const classe = (no, c) => { if (no.getAttribute('class') !== c) no.setAttribute('class', c); };
const trocarIcone = (no, id) => { if (no.dataset.id !== id) { no.dataset.id = id; no.replaceChildren(id ? icone(id) : ''); } };

// o feixe de aviso passa perto de mim?
function naMira(m, j) {
  let achou = '';
  for (const f of m.feixes ?? []) {
    if (f.forte || f.de === j.id) continue;
    const o = m.naves.find((n) => n.id === f.de);
    if (!o) continue;
    const n = Math.hypot(f.dx, f.dy, f.dz) || 1, x = j.x - o.x, y = j.y - o.y, z = j.z - o.z;
    const t = (x * f.dx + y * f.dy + z * f.dz) / n;
    if (t < 0 || t > f.comp + 5 || Math.hypot(x - f.dx / n * t, y - f.dy / n * t, z - f.dz / n * t) > 4.5) continue;
    if (o.armas[f.i] === 'canhao') return 'canhao';
    achou = 'laser';
  }
  return achou;
}
// bomba de morteiro que vai cair onde estou, ou onde vou estar
const vemMorteiro = (m, j) => (m.quedas ?? []).some((q) => {
  const falta = q.cai - m.tempo;
  return falta > 0 && (Math.hypot(q.x - j.x, q.z - j.z) < 11 || Math.hypot(q.x - j.x - j.vx * falta, q.z - j.z - j.vz * falta) < 11);
});
// muro ou viga logo adiante, na minha faixa e na minha altura: 'cima', 'baixo' ou ''
function barreira(m, j) {
  const p = m.pista, comp = p.fitas[j.fita]?.comprimento;
  let melhor = '', perto = 130;
  for (const o of p.obstaculos ?? []) {
    if ((o.tipo !== 'muro' && o.tipo !== 'viga') || o.fita !== j.fita) continue;
    let d = o.m - j.m;
    if (p.fechada && !j.fita && d < 0) d += comp;
    if (d < 25 || d > perto || Math.abs(j.lado - o.lado) > o.meioLarg + 2 || j.y + 1.2 < o.y0 || j.y - 1.2 > o.y1) continue;
    perto = d; melhor = o.tipo === 'muro' ? 'cima' : 'baixo';
  }
  return melhor;
}

export function criarPainel(raiz, controles, acoes) {
  const lugar = el('b', { class: 'lugar' }), volta = el('span', { class: 'volta' }), vel = el('span', { class: 'vel' });
  const silhueta = el('div', { class: 'silhueta', role: 'img', 'aria-label': 'Avaria da nave' });
  silhueta.innerHTML = `<svg viewBox="0 0 60 75" aria-hidden="true">${Object.entries(DESENHO).map(([k, d]) => `<path class="p-${k}" d="${d}"/>`).join('')}<path class="casco" d="${CASCO}"/><path class="trama" d="M30 25v28M23 33h14M23 45h14M27 21l3-9 3 9"/></svg>`;
  const formas = PECAS.map((p) => silhueta.querySelector(`.p-${p}`)), casco = silhueta.querySelector('.casco');
  const aviso = el('div', { class: 'aviso', role: 'status' });
  const contagem = el('div', { class: 'contagem' });
  const critico = el('div', { class: 'critico' });
  const perigo = el('div', { class: 'perigo' });
  const ameaca = el('div', { class: 'ameaca', role: 'alert' }, el('span', { class: 'sinal' }), el('b'));
  const [sinal, dizer] = ameaca.children;
  const obstaculo = el('div', { class: 'obstaculo' }, el('span', { class: 'sinal' }), el('small'));
  const [seta, rumo] = obstaculo.children;
  const marca = el('i', { class: 'marca-alt' }), metros = el('b');
  marca.append(metros);
  const cruzeiro = el('i', { class: 'cruzeiro' });
  cruzeiro.style.bottom = `${(CRUZEIRO / ALTO) * 100}%`;
  const altimetro = el('div', { class: 'altimetro', 'aria-label': 'Altura' }, el('div', { class: 'escala' }, cruzeiro, marca), el('small', {}, 'ALT'));
  const atalho = el('div', { class: 'atalho' });
  const trilho = el('div', { class: 'trilho' });
  const manete = el('div', { class: 'manete' }, ['cima', 'baixo', 'esquerda', 'direita'].map((d) => icone(d, `s-${d}`)), el('i', { class: 'pino' }));
  const zona = el('div', { class: 'zona' }, manete);
  const botoes = ['a', 'b', 'p'].map((q) => {
    const figura = el('span', { class: 'icone' }), nome = el('small');
    const no = el('div', { class: `gatilho g-${q}`, role: 'button', 'aria-label': q === 'p' ? 'Perk' : `Arma ${q === 'a' ? 1 : 2}` });
    no.innerHTML = `<svg class="aro" viewBox="0 0 100 100" aria-hidden="true"><polygon class="base" points="${OITAVADO}"/><polygon class="recarga" pathLength="100" stroke-dasharray="0 100" points="${OITAVADO}"/><polygon class="carga" pathLength="100" stroke-dasharray="0 100" points="${OITAVADO}"/></svg>`;
    no.append(figura, nome);
    controles.botao(no, q);
    return { no, figura, nome, recarga: no.querySelector('.recarga'), carga: no.querySelector('.carga'), cheia: 0 };
  });
  const pausa = el('button', { class: 'pausa', type: 'button', 'aria-label': 'Pausa', ao: () => acoes.pausar() }, icone('pausa'));
  const nomes = el('div', { class: 'nomes' });
  controles.direcional(zona, manete);
  raiz.replaceChildren(critico, perigo, nomes, zona,
    el('div', { class: 'topo' }, el('div', { class: 'placar' }, lugar, el('div', {}, volta, vel)), silhueta, pausa),
    trilho, altimetro, obstaculo, atalho, aviso, contagem, ameaca, el('div', { class: 'gatilhos' }, botoes[2].no, botoes[1].no, botoes[0].no));

  let pontos = new Map(), etiquetas = new Map(), some = 0;
  const tela = {};

  return {
    comecar(m, eu) {
      trilho.replaceChildren(); nomes.replaceChildren();
      pontos = new Map(); etiquetas = new Map();
      m.naves.forEach((j) => {
        const cor = corDe(m, j);
        const p = el('i', { class: j.id === eu ? 'eu' : '' });
        p.style.background = cor;
        trilho.append(p); pontos.set(j.id, p);
        if (j.id === eu) return;
        const e = el('span', { class: j.robo ? 'robo' : '' }, j.nome);
        e.style.setProperty('--cor', cor);
        nomes.append(e); etiquetas.set(j.id, e);
      });
      const j = m.naves.find((n) => n.id === eu);
      j.armas.forEach((a, i) => { trocarIcone(botoes[i].figura, a); texto(botoes[i].nome, armaPorId(a).nome); botoes[i].cheia = 0; });
      aviso.className = 'aviso'; texto(contagem, ''); some = 0;
    },
    avisar(titulo, detalhe = '', tipo = '', tempo = 1.6) {
      aviso.replaceChildren(el('b', {}, titulo), detalhe ? el('small', {}, detalhe) : '');
      aviso.className = `aviso visivel ${tipo}`;
      some = performance.now() + tempo * 1000;
    },
    evento(e, m, j) {
      if (e.q !== j.id) return;
      if (e.t === 'solta') this.avisar(`${NOME_PECA[PECAS[e.p]]} ${/^(Asa|Cauda)/.test(NOME_PECA[PECAS[e.p]]) ? 'arrancada' : 'arrancado'}`, EFEITO_PECA[PECAS[e.p]], 'ruim', 1.9);
      if (e.t === 'explode') {
        const por = e.por && m.naves.find((o) => o.id === e.por);
        const motivo = { abismo: 'Caiu no abismo', presa: 'De volta à pista', batida: 'Destroçada na batida', lava: 'Derretida na lava' }[e.motivo];
        this.avisar(por ? `Abatido por ${por.nome}` : motivo ?? 'Nave destruída', 'voltando', 'ruim', 1.6);
      }
      if (e.t === 'solda') this.avisar('Nave soldada', '', 'ouro', 1);
      if (e.t === 'volta') this.avisar(e.n === m.pista.voltas ? 'Última volta' : `Volta ${e.n}`, '', 'ouro', 1.8);
    },
    atualizar(m, j, palco) {
      const agora = performance.now();
      if (some && agora > some) { some = 0; aviso.classList.remove('visivel'); }
      texto(lugar, `${j.lugar}º`);
      texto(volta, m.pista.fechada ? `Volta ${Math.min(j.volta + 1, m.pista.voltas)}/${m.pista.voltas}` : `${Math.max(0, Math.round((m.pista.percurso - j.dist) / 10) * 10)} m`);
      texto(vel, `${Math.round(Math.hypot(j.vx, j.vz) * 6 / 5) * 5} km/h`);
      PECAS.forEach((p, i) => classe(formas[i], `p-${p} ${estadoDaPeca(j.vida[i] / j.dados.pecas[p].vida)}`));
      const fora = j.estado === 'fora', vivo = j.casco / j.dados.casco;
      classe(casco, `casco ${fora ? 'fora' : estadoDaPeca(Math.max(0.01, vivo))}`);
      classe(critico, `critico ${!fora && vivo < 0.3 ? 'ligado' : ''}`);
      marca.style.bottom = `${Math.max(0, Math.min(1, j.altura / ALTO)) * 100}%`;
      texto(metros, String(Math.round(Math.max(0, j.altura))));
      j.armas.forEach((id, i) => {
        const b = botoes[i];
        b.no.classList.toggle('pronta', armaPronta(j, i)); b.no.classList.toggle('perdida', !armaPresa(j, i));
        const falta = j.recargaMax[i] ? Math.max(0, Math.min(1, j.recarga[i] / j.recargaMax[i])) : 0;
        b.recarga.setAttribute('stroke-dasharray', `${((1 - falta) * 100).toFixed(1)} 100`);
        const carga = j.carga?.[i] ?? 0;
        b.cheia = carga > 0 ? Math.max(b.cheia, carga, armaPorId(id).aviso ?? 0) : 0;
        b.no.classList.toggle('carregando', carga > 0);
        b.carga.setAttribute('stroke-dasharray', `${b.cheia ? ((1 - carga / b.cheia) * 100).toFixed(1) : 0} 100`);
      });
      const perk = perkPorId(j.perk);
      trocarIcone(botoes[2].figura, perk?.id ?? ''); texto(botoes[2].nome, perk?.nome ?? 'sem perk');
      botoes[2].no.classList.toggle('pronta', !!perk);
      botoes[2].recarga.setAttribute('stroke-dasharray', perk ? '100 0' : '0 100');
      // placa do atalho, uns quatro segundos antes
      const vem = j.fita ? null : m.pista.fitas.find((f, k) => k && f.sai - j.m > 0 && f.sai - j.m < 260);
      const lado = vem ? (vem.lado > 0 ? 'direita' : 'esquerda') : '';
      if (atalho.dataset.v !== (vem ? vem.nome + lado : '')) {
        atalho.dataset.v = vem ? vem.nome + lado : '';
        atalho.replaceChildren(...(vem ? [icone(lado), el('span', {}, el('small', {}, 'Atalho'), vem.nome)] : []));
        atalho.className = `atalho ${lado}`;
      }
      // contagem da largada
      const falta = -m.tempo;
      texto(contagem, falta > 3 || m.tempo > 0.8 ? '' : falta > 0 ? String(Math.ceil(falta)) : 'VAI');
      // ameaças: míssil travado, mira de canhão ou laser, morteiro; tiro por trás só avermelha a borda
      const tipo = fora ? '' : m.tiros.some((t) => t.tipo === 'misseis' && t.alvo === j.id) ? 'missil' : naMira(m, j) || (vemMorteiro(m, j) ? 'morteiro' : '');
      const tras = !fora && m.tiros.some((t) => t.dono !== j.id && Math.hypot(t.x - j.x, t.z - j.z) < 45 && (t.x - j.x) * j.eixos.f[0] + (t.z - j.z) * j.eixos.f[2] < 0 && t.vx * j.eixos.f[0] + t.vz * j.eixos.f[2] > 30);
      classe(perigo, `perigo ${tipo === 'missil' ? 'missil' : tipo || tras ? 'tiro' : ''}`);
      classe(ameaca, `ameaca ${tipo ? `visivel ${tipo}` : ''}`);
      if (tipo) {
        trocarIcone(sinal, tipo === 'missil' ? 'missil' : 'alerta');
        texto(dizer, { missil: 'Míssil travado', canhao: 'Canhão na mira', laser: 'Laser na mira', morteiro: 'Morteiro caindo' }[tipo]);
      }
      const desvio = fora ? '' : barreira(m, j);
      classe(obstaculo, `obstaculo ${desvio ? `visivel ${desvio}` : ''}`);
      if (desvio) { trocarIcone(seta, desvio); texto(rumo, desvio === 'cima' ? 'Suba' : 'Desça'); }
      for (const o of m.naves) {
        const p = pontos.get(o.id);
        const parte = Math.max(0, Math.min(1, m.pista.fechada ? (((o.dist % m.pista.comprimento) + m.pista.comprimento) % m.pista.comprimento) / m.pista.comprimento : o.dist / m.pista.percurso));
        p.style.left = `${(parte * 100).toFixed(1)}%`;
      }
      // nome só dos quatro mais próximos, e sem um em cima do outro
      const postos = [];
      const perto = m.naves.filter((o) => o !== j).map((o) => [Math.hypot(o.x - j.x, o.z - j.z), o]).sort((a, b) => a[0] - b[0]);
      for (const [d, o] of perto) {
        const e = etiquetas.get(o.id);
        palco.naTela(o.x + o.erroX, o.y + 2.8, o.z + o.erroZ, tela);
        const ver = o.estado === 'voando' && d < 110 && postos.length < 4 && tela.z < 1 && tela.y > 70 && !postos.some(([x, y]) => Math.abs(x - tela.x) < 84 && Math.abs(y - tela.y) < 24);
        e.style.display = ver ? '' : 'none';
        if (!ver) continue;
        postos.push([tela.x, tela.y]);
        e.style.transform = `translate(${tela.x.toFixed(0)}px,${tela.y.toFixed(0)}px) translate(-50%,-100%)`; e.style.opacity = d > 70 ? '0.6' : '1';
      }
    },
  };
}
