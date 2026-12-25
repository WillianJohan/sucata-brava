// O que aparece durante a corrida: lugar, volta, avaria da nave, direcional e botões.
import { armaPronta, armaPresa } from '../../nucleo/combate.js';
import { armaPorId, perkPorId } from '../../nucleo/dados/armas.js';
import { EFEITO_PECA, NOME_PECA, PECAS } from '../../nucleo/dados/naves.js';
import { corDe } from '../cena/naves.js';
import { el, texto } from './comum.js';

// a nave vista de cima, bico para cima; uma forma por peça
const DESENHO = {
  asaE: 'M4 30l17-7v17L6 46z', asaD: 'M56 30l-17-7v17l15 6z', motorE: 'M20 44h8v16h-8z', motorD: 'M32 44h8v16h-8z', bico: 'M30 2l8 17H22z', cauda: 'M22 63h16l3 7H19z',
};
const estadoDaPeca = (parte) => (parte <= 0 ? 'fora' : parte < 0.45 ? 'ruim' : parte < 0.8 ? 'meio' : 'boa');

export function criarPainel(raiz, controles, acoes) {
  const lugar = el('b', { class: 'lugar' }), volta = el('span', { class: 'volta' }), vel = el('span', { class: 'vel' });
  const silhueta = el('div', { class: 'silhueta' });
  silhueta.innerHTML = `<svg viewBox="0 0 60 72" aria-hidden="true">${Object.entries(DESENHO).map(([k, d]) => `<path class="p-${k}" d="${d}"/>`).join('')}<rect class="casco" x="22" y="20" width="16" height="24" rx="5"/></svg>`;
  const formas = PECAS.map((p) => silhueta.querySelector(`.p-${p}`)), casco = silhueta.querySelector('.casco');
  const aviso = el('div', { class: 'aviso', role: 'status' });
  const contagem = el('div', { class: 'contagem' });
  const perigo = el('div', { class: 'perigo' });
  const atalho = el('div', { class: 'atalho' });
  const trilho = el('div', { class: 'trilho' });
  const manete = el('div', { class: 'manete' }, el('i', {}, '◀'), el('i', {}, '▶'));
  const zona = el('div', { class: 'zona' }, manete);
  const botoes = ['a', 'b', 'p'].map((q) => {
    const icone = el('span', { class: 'icone' }), nome = el('small');
    const no = el('div', { class: `gatilho g-${q}`, role: 'button', 'aria-label': q === 'p' ? 'Perk' : `Arma ${q === 'a' ? 1 : 2}` }, el('i', { class: 'carga' }), icone, nome);
    controles.botao(no, q);
    return { no, icone, nome };
  });
  const pausa = el('button', { class: 'pausa', type: 'button', 'aria-label': 'Pausa', ao: () => acoes.pausar() }, '❚❚');
  const nomes = el('div', { class: 'nomes' });
  controles.direcional(zona, manete);
  raiz.replaceChildren(nomes, zona, el('div', { class: 'topo' }, el('div', { class: 'placar' }, lugar, el('div', {}, volta, vel)), silhueta, pausa), trilho, atalho, aviso, contagem, perigo, el('div', { class: 'gatilhos' }, botoes[2].no, botoes[1].no, botoes[0].no));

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
      j.armas.forEach((a, i) => { const arma = armaPorId(a); texto(botoes[i].icone, arma.icone); texto(botoes[i].nome, arma.nome); });
      aviso.className = 'aviso'; texto(contagem, '');
    },
    avisar(titulo, detalhe = '', tipo = '', tempo = 1.6) {
      aviso.replaceChildren(el('b', {}, titulo), detalhe ? el('small', {}, detalhe) : '');
      aviso.className = `aviso visivel ${tipo}`;
      some = performance.now() + tempo * 1000;
    },
    evento(e, m, j) {
      if (e.q !== j.id) return;
      if (e.t === 'solta') this.avisar(`${NOME_PECA[PECAS[e.p]]} já era!`, EFEITO_PECA[PECAS[e.p]], 'ruim', 1.9);
      if (e.t === 'explode') {
        const por = e.por && m.naves.find((o) => o.id === e.por);
        this.avisar(por ? `${por.nome} te explodiu` : { abismo: 'Caiu no buraco', barril: 'Era um barril…', presa: 'De volta à pista' }[e.motivo] ?? 'Virou sucata!', 'Já volta', 'ruim', 1.6);
      }
      if (e.t === 'solda') this.avisar('Soldado!', '', 'boa', 1);
      if (e.t === 'volta') this.avisar(e.n === m.pista.voltas ? 'Última volta!' : `Volta ${e.n}`, '', 'ouro', 1.8);
    },
    atualizar(m, j, palco) {
      const agora = performance.now();
      if (some && agora > some) { some = 0; aviso.classList.remove('visivel'); }
      texto(lugar, `${j.lugar}º`);
      texto(volta, m.pista.fechada ? `Volta ${Math.min(j.volta + 1, m.pista.voltas)}/${m.pista.voltas}` : `${Math.max(0, Math.round((m.pista.percurso - j.dist) / 10) * 10)} m`);
      texto(vel, `${Math.round(Math.hypot(j.vx, j.vz) * 6 / 5) * 5} km/h`);
      PECAS.forEach((p, i) => { const c = `p-${p} ${estadoDaPeca(j.vida[i] / j.dados.pecas[p].vida)}`; if (formas[i].getAttribute('class') !== c) formas[i].setAttribute('class', c); });
      const c = `casco ${j.estado === 'fora' ? 'fora' : estadoDaPeca(Math.max(0.01, j.casco / j.dados.casco))}`;
      if (casco.getAttribute('class') !== c) casco.setAttribute('class', c);
      j.armas.forEach((_, i) => {
        const b = botoes[i].no;
        b.classList.toggle('pronta', armaPronta(j, i)); b.classList.toggle('perdida', !armaPresa(j, i));
        b.style.setProperty('--falta', (j.recarga[i] / j.recargaMax[i]).toFixed(2));
      });
      const perk = perkPorId(j.perk);
      texto(botoes[2].icone, perk?.icone ?? ''); texto(botoes[2].nome, perk?.nome ?? 'pegue uma caixa');
      botoes[2].no.classList.toggle('pronta', !!perk);
      // placa do atalho, uns quatro segundos antes
      const vem = j.fita ? null : m.pista.fitas.find((f, k) => k && f.sai - j.m > 0 && f.sai - j.m < 260);
      texto(atalho, vem ? (vem.lado > 0 ? `Atalho ${vem.nome} ▶` : `◀ Atalho ${vem.nome}`) : '');
      atalho.className = `atalho ${vem ? (vem.lado > 0 ? 'direita' : 'esquerda') : ''}`;
      // contagem da largada
      const falta = -m.tempo;
      texto(contagem, falta > 3 || m.tempo > 0.8 ? '' : falta > 0 ? String(Math.ceil(falta)) : 'VAI!');
      // ameaça vindo de trás
      const missil = m.tiros.some((t) => t.tipo === 'missil' && t.alvo === j.id);
      const tras = missil || m.tiros.some((t) => t.dono !== j.id && Math.hypot(t.x - j.x, t.z - j.z) < 45 && (t.x - j.x) * j.eixos.f[0] + (t.z - j.z) * j.eixos.f[2] < 0 && t.vx * j.eixos.f[0] + t.vz * j.eixos.f[2] > 30);
      perigo.className = `perigo ${missil ? 'missil' : tras ? 'tiro' : ''}`;
      texto(perigo, missil ? '🚀 Míssil em você' : '');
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
        const ver = o.estado === 'voando' && d < 110 && postos.length < 4 && tela.z < 1 && tela.y > 40 && !postos.some(([x, y]) => Math.abs(x - tela.x) < 84 && Math.abs(y - tela.y) < 24);
        e.style.display = ver ? '' : 'none';
        if (!ver) continue;
        postos.push([tela.x, tela.y]);
        e.style.transform = `translate(${tela.x.toFixed(0)}px,${tela.y.toFixed(0)}px) translate(-50%,-100%)`; e.style.opacity = d > 70 ? '0.6' : '1';
      }
    },
  };
}
