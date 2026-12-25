// O que aparece durante a partida: placar, avaria da nave, monstro, radar, avisos, setas, direcional e botões.
import { BICHOS } from '../../nucleo/bichos.js';
import { armaPronta, armaPresa } from '../../nucleo/combate.js';
import { ELEMENTOS, RARIDADES, armaPorId, perkPorId } from '../../nucleo/dados/armas.js';
import { EFEITO_PECA, NOME_PECA, PECAS } from '../../nucleo/dados/naves.js';
import { CELA } from '../../nucleo/pista.js';
import { corDe } from '../cena/naves.js';
import { atributo, el, estilo, liga, texto } from './comum.js';
import { comandos, temRato } from './comandos.js';
import { icone } from './icones.js';
import { criarMira } from './mira.js';

// a nave vista de cima, bico para cima; uma forma por peça
const DESENHO = {
  asaE: 'M21 30L3 42v9l5-2v4l13-5z', asaD: 'M39 30l18 12v9l-5-2v4l-13-5z', motorE: 'M14 47h9l1 4v11l-2 4h-7l-2-4V51z', motorD: 'M37 47h9l1 4v11l-2 4h-7l-2-4V51z',
  bico: 'M27 3h6l6 18H21z', cauda: 'M26 56h8l1 8 6 4v4H19v-4l6-4z',
};
const CASCO = 'M22 23h16l2 6v22l-4 4H24l-4-4V29z';
const OITAVADO = '30,4 70,4 96,30 96,70 70,96 30,96 4,70 4,30';
const MIOLO = '33,12 67,12 88,33 88,67 67,88 33,88 12,67 12,33';
const estadoDaPeca = (parte) => (parte <= 0 ? 'fora' : parte < 0.45 ? 'ruim' : parte < 0.8 ? 'meio' : 'boa');
const ALTO = 12, CRUZEIRO = 3.2; // faixa do indicador de altura, em metros
const ALCANCE = 170, RADAR = 104; // metros do meio à beira do radar; tamanho em px
const MASCULINAS = new Set(['laser', 'plasma', 'misseis', 'canhao', 'arpao', 'pulso', 'serra', 'ralo']);
const RARO = ['comum', 'incomum', ['rara', 'raro'], ['épica', 'épico'], ['lendária', 'lendário']];
const ELEM = { fogo: 'de fogo', choque: 'de choque', acido: 'ácid', gelo: 'de gelo' };
const QUEDA = { morteiro: 'Bigorna caindo', garra: 'Garra descendo', pixel: 'Bomba dos Invasores', lava: 'Lava caindo' };
const AMEACA = { misseis: 'Foguete travado', galinha: 'Galinha atrás de você', canhao: 'Fura-Fila na mira', laser: 'Maçarico na mira' };
const trocarIcone = (no, id) => { if (no.dataset.id !== id) { no.dataset.id = id; no.replaceChildren(id ? icone(id) : ''); } };

// "Matraca LENDÁRIA de fogo!"
function fraseDoPremio(arma, raro, elem) {
  const fem = !MASCULINAS.has(arma.id), r = Array.isArray(RARO[raro]) ? RARO[raro][fem ? 0 : 1] : RARO[raro];
  const e = !elem || elem === arma.elem ? '' : elem === 'acido' ? ` ${ELEM.acido}${fem ? 'a' : 'o'}` : ` ${ELEM[elem]}`;
  return [arma.nome, r.toUpperCase(), `${e}!`];
}
// o feixe de aviso passa perto de mim?
function naMira(m, j) {
  let achou = '';
  for (const f of m.feixes) {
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
// marca no chão que vai cair onde estou, ou onde vou estar
function vemQueda(m, j) {
  for (const q of m.quedas) {
    const falta = q.cai - m.tempo, r = q.raio + 4;
    if (Math.abs(q.y - j.y) > r + 8) continue; // estoura longe daqui, lá embaixo ou lá em cima
    if (falta > 0 && (Math.hypot(q.x - j.x, q.z - j.z) < r || Math.hypot(q.x - j.x - j.vx * falta, q.z - j.z - j.vz * falta) < r)) return q.tipo;
  }
  return '';
}
// muro ou viga logo adiante, na minha faixa e na minha altura: 'cima', 'baixo' ou ''
function barreira(m, j) {
  const p = m.pista;
  if (p.arena) return '';
  const comp = p.fitas[j.fita]?.comprimento;
  let melhor = '', perto = 130;
  for (const o of p.obstaculos) {
    if ((o.tipo !== 'muro' && o.tipo !== 'viga') || o.fita !== j.fita) continue;
    let d = o.m - j.m;
    if (p.fechada && !j.fita && d < 0) d += comp;
    if (d < 25 || d > perto || Math.abs(j.lado - o.lado) > o.meioLarg + 2 || j.y + 1.2 < o.y0 || j.y - 1.2 > o.y1) continue;
    perto = d; melhor = o.tipo === 'muro' ? 'cima' : 'baixo';
  }
  return melhor;
}
// o mapa da ilha, pintado uma vez: um ponto por célula do terreno, com nanquim na divisa
function pintarIlha(p) {
  const { nx, nz, altura, nivel, liquido, monte, dados } = p, v = dados.vulcao;
  const CORES = [[232, 190, 110], [38, 126, 168], [255, 98, 20], [128, 112, 122], [146, 84, 62]];
  const tipo = new Uint8Array(nx * nz);
  for (let c = 0; c < nx * nz; c++) {
    const molhado = liquido[c] && nivel[c] > altura[c];
    const x = p.x0 + (c % nx) * CELA, z = p.z0 + Math.floor(c / nx) * CELA;
    tipo[c] = molhado ? liquido[c] : monte[c] > -900 ? 3 : Math.hypot(x - v.x, z - v.z) < v.raio * 0.75 ? 4 : 0;
  }
  const tela = el('canvas', { width: nx, height: nz }), g = tela.getContext('2d'), img = g.createImageData(nx, nz);
  for (let c = 0; c < nx * nz; c++) {
    const risco = tipo[c] !== tipo[c + 1] || tipo[c] !== tipo[c + nx] || tipo[c] !== tipo[c - 1] || tipo[c] !== tipo[c - nx];
    const [r, gg, b] = risco && tipo[c] !== undefined ? [20, 16, 22] : CORES[tipo[c]];
    img.data.set([r, gg, b, 255], c * 4);
  }
  g.putImageData(img, 0, 0);
  return tela;
}

// ?fps no endereço: números do aparelho num canto, para quem for medir
function medidor() {
  if (!new URLSearchParams(location.search).has('fps')) return;
  const no = el('pre', { class: 'medidor' });
  document.body.append(no);
  setInterval(() => {
    const jogo = globalThis.jogo;
    if (!jogo) return;
    const p = jogo.palco, r = p.renderizador.info.render;
    texto(no, `${jogo.fps} fps · nível ${p.nivel} · dens ${p.densidade.toFixed(2)}\n${r.calls} desenhos · ${(r.triangles / 1000).toFixed(1)} mil tri`);
  }, 500);
}

export function criarPainel(raiz, controles, acoes) {
  const lugar = el('b', { class: 'lugar' }), volta = el('span', { class: 'volta' }), vel = el('span', { class: 'vel' });
  const placar = el('div', { class: 'placar' }, lugar, el('div', {}, volta, vel));
  const silhueta = el('div', { class: 'silhueta', role: 'img', 'aria-label': 'Avaria da nave' });
  silhueta.innerHTML = `<svg viewBox="0 0 60 75" aria-hidden="true">${Object.entries(DESENHO).map(([k, d]) => `<path class="p-${k}" d="${d}"/>`).join('')}<path class="casco" d="${CASCO}"/><path class="trama" d="M30 25v28M23 33h14M23 45h14M27 21l3-9 3 9"/></svg>`;
  const formas = PECAS.map((p) => silhueta.querySelector(`.p-${p}`)), casco = silhueta.querySelector('.casco');
  const males = [['fogo', 'fogo', 'Em chamas'], ['acido', 'acido', 'Derretendo'], ['frio', 'gelo', 'Congelado']].map(([campo, elem, nome]) => {
    const no = el('span', { class: 'mal' }, icone(elem), nome);
    no.style.setProperty('--cor', ELEMENTOS[elem].cor);
    return { campo, no };
  });
  const aviso = el('div', { class: 'aviso', role: 'status' });
  const premio = el('div', { class: 'premio', role: 'status' }, el('span'), el('b'), el('span'));
  const grito = el('div', { class: 'grito', role: 'alert' }, el('b'), el('small'));
  const contagem = el('div', { class: 'contagem' });
  const critico = el('div', { class: 'critico' });
  const perigo = el('div', { class: 'perigo' });
  const ameaca = el('div', { class: 'ameaca', role: 'alert' }, el('span', { class: 'sinal' }), el('b'));
  const [sinal, dizer] = ameaca.children;
  const chefe = el('div', { class: 'chefe' }, el('div', {}, el('b'), el('span')), el('p', {}, el('i')), el('p', { class: 'prazo' }, el('i')));
  const chefeNome = chefe.querySelector('b'), chefeTempo = chefe.querySelector('span'), [chefeVida, chefePrazo] = chefe.querySelectorAll('i');
  const obstaculo = el('div', { class: 'obstaculo' }, el('span', { class: 'sinal' }), el('small'));
  const [seta, rumo] = obstaculo.children;
  const marca = el('i', { class: 'marca-alt' }), metros = el('b');
  marca.append(metros);
  const cruzeiro = el('i', { class: 'cruzeiro' });
  cruzeiro.style.bottom = `${(CRUZEIRO / ALTO) * 100}%`;
  const altimetro = el('div', { class: 'altimetro', 'aria-label': 'Altura' }, el('div', { class: 'escala' }, cruzeiro, marca), el('small', {}, 'ALT'));
  const atalho = el('div', { class: 'atalho' });
  const trilho = el('div', { class: 'trilho' });
  const radar = el('canvas', { class: 'radar', 'aria-hidden': 'true' }), tinta = radar.getContext('2d');
  const feitos = el('div', { class: 'feitos' }, el('p'), el('p'), el('p'));
  // setas na beira da tela: três de inimigo e uma do monstro
  const setas = [0, 1, 2, 3].map((i) => el('i', { class: `beira${i === 3 ? ' do-chefe' : ''}` }, icone(i === 3 ? 'caveira' : 'cima')));
  // em pé ou deitado é igual: um polegar pilota, o outro atira e tem o acelerador ao lado
  const zonas = [['', ['d', 'h']], [' gas', ['', 'g'], true]].map(([classe, eixos, presa]) => {
    const manete = el('div', { class: 'manete' }, ['cima', 'baixo', 'esquerda', 'direita'].map((d) => icone(d, `s-${d}`)), el('i', { class: 'pino' }));
    const no = el('div', { class: `zona${classe}` }, manete);
    controles.direcional(no, manete, eixos, presa);
    return no;
  });
  const botoes = ['a', 'b', 'p'].map((q) => {
    const figura = el('span', { class: 'icone' }), nome = el('small'), selo = el('span', { class: 'elem' });
    const no = el('div', { class: `gatilho g-${q}`, role: 'button', 'aria-label': q === 'p' ? 'Perk' : `Arma ${q === 'a' ? 1 : 2}` });
    no.innerHTML = `<svg class="aro" viewBox="0 0 100 100" aria-hidden="true"><polygon class="sombra" points="${OITAVADO}" transform="translate(4 4)"/><polygon class="base" points="${OITAVADO}"/><polygon class="raro" points="${OITAVADO}"/><polygon class="recarga" pathLength="100" stroke-dasharray="0 100" points="${MIOLO}"/><polygon class="carga" pathLength="100" stroke-dasharray="0 100" points="${MIOLO}"/></svg>`;
    no.append(figura, nome, selo, el('span', { class: 'sozinha' }, 'auto'));
    controles.botao(no, q);
    return { no, figura, nome, selo, aro: no.querySelector('.raro'), recarga: no.querySelector('.recarga'), carga: no.querySelector('.carga'), cheia: 0 };
  });
  const pausa = el('button', { class: 'pausa', type: 'button', 'aria-label': 'Pausa', ao: () => acoes.pausar() }, icone('pausa'));
  const nomes = el('div', { class: 'nomes' });
  const mira = criarMira(controles.guia), dica = el('div', { class: 'dica' });
  raiz.replaceChildren(critico, perigo, nomes, ...mira.nos, ...setas, ...zonas, dica,
    el('div', { class: 'topo' }, placar, el('div', { class: 'estado' }, silhueta, ...males.map((x) => x.no)), pausa),
    trilho, chefe, radar, feitos, altimetro, obstaculo, atalho, aviso, premio, grito, contagem, ameaca, el('div', { class: 'gatilhos' }, botoes[2].no, botoes[1].no, botoes[0].no));
  medidor();

  let pontos = new Map(), etiquetas = new Map(), ilha = null, desenhado = 0;
  // o que some sozinho: nó -> quando
  const prazos = new Map();
  const mostrar = (no, tempo) => { no.classList.add('visivel'); prazos.set(no, performance.now() + tempo * 1000); };
  let luta = null; // o monstro de agora: quando chegou e a vida que tinha inteiro
  const tela = {}, outros = [], postos = [];

  function gritar(titulo, detalhe, tipo) {
    texto(grito.firstChild, titulo); texto(grito.lastChild, detalhe);
    grito.className = `grito ${tipo}`;
    void grito.offsetWidth; // recomeça o pulo se já havia um grito na tela
    mostrar(grito, 2.2);
  }
  // põe a seta na beira, apontando o rumo do alvo em relação ao meu bico
  function apontar(no, j, x, z, largura, alturaTela) {
    const dx = x - j.x, dz = z - j.z, a = Math.atan2(dx * j.eixos.r[0] + dz * j.eixos.r[2], dx * j.eixos.f[0] + dz * j.eixos.f[2]);
    // a moldura onde a seta anda desvia do altímetro, do placar, do radar e dos botões
    const deitado = largura > alturaTela, s = Math.sin(a), c = Math.cos(a), meioX = largura / 2, meioY = alturaTela / 2;
    const k = Math.min((meioX - 58) / Math.abs(s || 1e-6), (meioY - (c > 0 ? (deitado ? 92 : 232) : (deitado ? 60 : 250))) / Math.abs(c || 1e-6));
    const px = meioX + s * k;
    let py = meioY - c * k;
    if (deitado) { if (temRato() ? px > largura - 285 && py < 150 : px > largura - 285 && py > alturaTela - 215) py = temRato() ? 150 : alturaTela - 215; else if (px < 130 && py < 200) py = 200; } // embaixo dos botões e do radar
    else if (px > largura - 225 && py > alturaTela - 215) py = alturaTela - 215; // por cima dos botões
    estilo(no, 'transform', `translate(${Math.round(px)}px,${Math.round(py)}px) rotate(${Math.round(a * 57.3)}deg)`);
    liga(no, 'visivel', true);
  }
  function monstro(m, j, palco, largura, alturaTela) {
    const a = m.ameaca;
    liga(raiz, 'com-chefe', a);
    liga(chefe, 'visivel', a);
    if (!a) { luta = null; liga(setas[3], 'visivel', false); return; }
    let vida = 0, max = 0, visto = false, perto = null, menor = Infinity;
    for (const b of m.bichos) {
      if (b.tipo === 'mae') continue; // a luta acaba sem ela
      vida += Math.max(0, b.vida); max += b.max;
      const d = Math.hypot(b.x - j.x, b.z - j.z);
      if (d < menor) { menor = d; perto = b; }
      if (visto) continue;
      palco.naTela(b.x + (b.ex ?? 0), b.y + (b.ey ?? 0), b.z + (b.ez ?? 0), tela);
      visto = tela.z < 1 && tela.x > 0 && tela.x < largura && tela.y > 0 && tela.y < alturaTela;
    }
    // os derrubados somem da lista: o inteiro é o maior que já se viu nesta luta
    if (!luta || luta.desde !== a.desde) luta = { desde: a.desde, max };
    luta.max = Math.max(luta.max, max);
    const resta = Math.max(0, a.ate - m.tempo);
    texto(chefeNome, BICHOS[a.tipo].nome);
    texto(chefeTempo, `bote em ${Math.ceil(resta)}s`);
    estilo(chefeVida, 'transform', `scaleX(${(luta.max ? vida / luta.max : 0).toFixed(3)})`);
    estilo(chefePrazo, 'transform', `scaleX(${Math.min(1, resta / Math.max(1, a.ate - a.desde)).toFixed(2)})`);
    liga(chefe, 'urgente', resta < 6);
    if (perto && !visto) apontar(setas[3], j, perto.x, perto.z, largura, alturaTela); else liga(setas[3], 'visivel', false);
  }
  function desenharRadar(m, j) {
    const p = m.pista, lado = radar.width, meio = lado / 2, k = meio / ALCANCE;
    tinta.setTransform(1, 0, 0, 1, 0, 0);
    tinta.clearRect(0, 0, lado, lado);
    tinta.save();
    tinta.beginPath(); tinta.arc(meio, meio, meio - 1, 0, 6.29); tinta.clip();
    tinta.fillStyle = '#277ea8'; tinta.fillRect(0, 0, lado, lado);
    // gira com a nave: o bico fica para cima
    tinta.translate(meio, meio); tinta.rotate(-Math.atan2(j.eixos.f[2], j.eixos.f[0]) - Math.PI / 2);
    tinta.drawImage(ilha, (p.x0 - CELA / 2 - j.x) * k, (p.z0 - CELA / 2 - j.z) * k, p.nx * CELA * k, p.nz * CELA * k);
    const e = lado / RADAR; // um px de tela
    const ponto = (x, z, raio, cor, forma) => {
      let dx = (x - j.x) * k, dz = (z - j.z) * k;
      const d = Math.hypot(dx, dz), beira = meio - raio * e - 2 * e;
      if (d > beira) { dx *= beira / d; dz *= beira / d; }
      tinta.beginPath();
      if (forma) tinta.rect(dx - raio * e, dz - raio * e, raio * 2 * e, raio * 2 * e); else tinta.arc(dx, dz, raio * e, 0, 6.29);
      tinta.fillStyle = cor; tinta.fill(); tinta.stroke();
    };
    tinta.lineWidth = 1.5 * e; tinta.strokeStyle = '#141016';
    for (const c of p.caixas) if (c.bau && !(m.caixas[c.id] > m.tempo) && Math.hypot(c.x - j.x, c.z - j.z) < ALCANCE) ponto(c.x, c.z, 3, '#ffc41f', true);
    for (const o of m.naves) if (o !== j && o.estado === 'voando') ponto(o.x, o.z, 3.5, corDe(m, o));
    for (const b of m.bichos) ponto(b.x, b.z, b.tipo === 'invasor' ? 3 : 7, '#e8452c');
    tinta.restore();
    tinta.beginPath(); tinta.moveTo(meio, meio - 7 * e); tinta.lineTo(meio + 5 * e, meio + 5 * e); tinta.lineTo(meio - 5 * e, meio + 5 * e); tinta.closePath();
    tinta.fillStyle = '#fff6e0'; tinta.lineWidth = 2 * e; tinta.strokeStyle = '#141016'; tinta.fill(); tinta.stroke();
  }

  return {
    comecar(m, eu) {
      trilho.replaceChildren(); nomes.replaceChildren();
      pontos = new Map(); etiquetas = new Map();
      const arena = !!m.pista.arena;
      liga(raiz, 'na-ilha', arena);
      ilha = arena ? pintarIlha(m.pista) : null;
      radar.width = radar.height = RADAR * Math.min(2, devicePixelRatio || 1);
      desenhado = 0; luta = null;
      m.naves.forEach((j) => {
        const cor = corDe(m, j);
        if (!arena) {
          const p = el('i', { class: j.id === eu ? 'eu' : '' });
          p.style.background = cor;
          trilho.append(p); pontos.set(j.id, p);
        }
        if (j.id === eu) return;
        const e = el('span', { class: j.robo ? 'robo' : '' }, j.nome);
        e.style.setProperty('--cor', cor);
        nomes.append(e); etiquetas.set(j.id, e);
      });
      for (const b of botoes) b.cheia = 0;
      for (const no of [aviso, premio, grito, ...feitos.children]) no.classList.remove('visivel');
      for (const no of setas) liga(no, 'visivel', false);
      prazos.clear();
      controles.livre = arena;
      dica.replaceChildren(comandos(arena && acoes.arrasta()));
      dica.classList.remove('visivel');
      if (acoes.ensinar()) mostrar(dica, 9);
      texto(contagem, '');
    },
    avisar(titulo, detalhe = '', tipo = '', tempo = 1.6) {
      aviso.replaceChildren(el('b', {}, titulo), detalhe ? el('small', {}, detalhe) : '');
      aviso.className = `aviso ${tipo}`;
      mostrar(aviso, tempo);
    },
    evento(e, m, j) {
      if (e.t === 'ameaca') {
        if (e.fase === 'vem') gritar(`${BICHOS[e.tipo].nome}!`, e.tipo === 'papaferro' ? 'Todo mundo atirando nele!' : 'Derrubem antes do bote!', 'mau');
        else if (e.fase === 'venceu') gritar('Derrubado!', 'Quem atirou ganhou arma melhor', 'bom');
        else gritar('O bote!', '', 'mau');
        return;
      }
      if (e.t === 'erupcao' && m.pista.arena) this.avisar('Erupção!', 'Lava caindo do céu', 'ruim', 1.6);
      if (e.t === 'explode' && m.pista.arena && e.por && e.q !== j.id) {
        const nome = (id) => (id === j.id ? 'Você' : m.naves.find((o) => o.id === id)?.nome);
        const linha = feitos.lastChild, quem = nome(e.por), caiu = nome(e.q);
        if (!quem || !caiu) return;
        linha.replaceChildren(el('b', {}, quem), ' derrubou ', el('b', {}, caiu));
        linha.className = e.por === j.id ? 'meu' : '';
        feitos.prepend(linha);
        mostrar(linha, 3);
      }
      if ((e.t === 'acerto' || e.t === 'bicho') && e.a === j.id) mira.acertou();
      if (e.q !== j.id) return;
      if (e.t === 'premio') {
        const [a, b, c] = fraseDoPremio(armaPorId(e.arma), e.raro, e.elem);
        texto(premio.children[0], `${a} `); texto(premio.children[1], b); texto(premio.children[2], c);
        premio.style.setProperty('--cor', RARIDADES[e.raro].cor);
        premio.classList.remove('visivel'); void premio.offsetWidth;
        mostrar(premio, 2.4);
      }
      if (e.t === 'solta') this.avisar(`${NOME_PECA[PECAS[e.p]]} ${/^(Asa|Cauda)/.test(NOME_PECA[PECAS[e.p]]) ? 'arrancada' : 'arrancado'}`, EFEITO_PECA[PECAS[e.p]], 'ruim', 1.9);
      if (e.t === 'explode') {
        const por = e.por && m.naves.find((o) => o.id === e.por);
        const motivo = { abismo: 'Caiu no abismo', presa: m.pista.arena ? 'Encalhou' : 'De volta à pista', batida: 'Destroçada na batida', lava: 'Derretida na lava', fogo: 'Virou churrasco' }[e.motivo];
        this.avisar(por ? `${por.nome} te derrubou` : motivo ?? 'Nave destruída', 'voltando', 'ruim', 1.6);
      }
      if (e.t === 'solda') this.avisar('Nave soldada', '', 'ouro', 1);
      if (e.t === 'volta') this.avisar(e.n === m.pista.voltas ? 'Última volta' : `Volta ${e.n}`, '', 'ouro', 1.8);
    },
    atualizar(m, j, palco) {
      const agora = performance.now(), largura = innerWidth, alturaTela = innerHeight, arena = m.pista.arena;
      for (const [no, ate] of prazos) if (agora > ate) { no.classList.remove('visivel'); prazos.delete(no); }
      if (arena) {
        const falta = Math.ceil(Math.max(0, m.pista.dados.duracao - Math.max(0, m.tempo)));
        texto(lugar, String(j.abates));
        texto(volta, `de ${m.pista.dados.meta} abates`);
        texto(vel, `${Math.floor(falta / 60)}:${String(falta % 60).padStart(2, '0')} · ${j.lugar}º lugar`);
      } else {
        texto(lugar, `${j.lugar}º`);
        texto(volta, m.pista.fechada ? `Volta ${Math.min(j.volta + 1, m.pista.voltas)}/${m.pista.voltas}` : `${Math.max(0, Math.round((m.pista.percurso - j.dist) / 10) * 10)} m`);
        texto(vel, `${Math.round(Math.hypot(j.vx, j.vz) * 6 / 5) * 5} km/h`);
      }
      for (let i = 0; i < PECAS.length; i++) atributo(formas[i], 'class', `p-${PECAS[i]} ${estadoDaPeca(j.vida[i] / j.dados.pecas[PECAS[i]].vida)}`);
      const fora = j.estado === 'fora', vivo = j.casco / j.dados.casco;
      atributo(casco, 'class', `casco ${fora ? 'fora' : estadoDaPeca(Math.max(0.01, vivo))}`);
      for (const x of males) liga(x.no, 'visivel', !fora && j[x.campo] > 0);
      liga(critico, 'ligado', !fora && vivo < 0.3);
      estilo(marca, 'bottom', `${Math.round(Math.max(0, Math.min(1, j.altura / ALTO)) * 100)}%`);
      texto(metros, String(Math.round(Math.max(0, j.altura))));
      for (let i = 0; i < 2; i++) {
        const b = botoes[i], arma = armaPorId(j.armas[i]), elem = j.elem[i] || '';
        trocarIcone(b.figura, arma.id); texto(b.nome, arma.nome);
        trocarIcone(b.selo, elem);
        if (elem) estilo(b.selo, '--cor', ELEMENTOS[elem].cor);
        estilo(b.aro, 'stroke', RARIDADES[j.raro[i]].cor);
        liga(b.no, 'automatica', acoes.sozinha(i));
        liga(b.no, 'pronta', armaPronta(j, i)); liga(b.no, 'perdida', !armaPresa(j, i));
        const falta = j.recargaMax[i] ? Math.max(0, Math.min(1, j.recarga[i] / j.recargaMax[i])) : 0;
        atributo(b.recarga, 'stroke-dasharray', `${Math.round((1 - falta) * 100)} 100`);
        const carga = j.carga[i] ?? 0;
        b.cheia = carga > 0 ? Math.max(b.cheia, carga, arma.aviso ?? 0) : 0;
        liga(b.no, 'carregando', carga > 0);
        atributo(b.carga, 'stroke-dasharray', `${b.cheia ? Math.round((1 - carga / b.cheia) * 100) : 0} 100`);
      }
      const perk = perkPorId(j.perk), bp = botoes[2];
      trocarIcone(bp.figura, perk?.id ?? ''); texto(bp.nome, perk?.nome ?? 'sem perk');
      liga(bp.no, 'pronta', perk);
      atributo(bp.recarga, 'stroke-dasharray', perk ? '100 0' : '0 100');
      // placa do atalho, uns quatro segundos antes
      let vem = null;
      if (!j.fita) for (let k = 1; k < m.pista.fitas.length; k++) { const d = m.pista.fitas[k].sai - j.m; if (d > 0 && d < 260) { vem = m.pista.fitas[k]; break; } }
      const lado = vem ? (vem.lado > 0 ? 'direita' : 'esquerda') : '', placa = vem ? vem.nome + lado : '';
      if ((atalho.dataset.v ?? '') !== placa) {
        atalho.dataset.v = placa;
        atalho.replaceChildren(...(vem ? [icone(lado), el('span', {}, el('small', {}, 'Atalho'), vem.nome)] : []));
        atalho.className = `atalho ${lado}`;
      }
      // contagem da largada
      const falta = -m.tempo;
      texto(contagem, falta > 3 || m.tempo > 0.8 ? '' : falta > 0 ? String(Math.ceil(falta)) : 'VAI!');
      // ameaças: o que vem travado em mim, mira de canhão ou laser, marca no chão; tiro por trás só avermelha a borda
      let tipo = '', tras = false;
      if (!fora) {
        for (const t of m.tiros) {
          if (t.alvo === j.id && (t.tipo === 'misseis' || t.tipo === 'galinha')) tipo = t.tipo;
          const x = t.x - j.x, z = t.z - j.z;
          if (!tras && t.dono !== j.id && Math.hypot(x, z) < 45 && x * j.eixos.f[0] + z * j.eixos.f[2] < 0 && t.vx * j.eixos.f[0] + t.vz * j.eixos.f[2] > 30) tras = true;
        }
        tipo ||= naMira(m, j);
      }
      const caindo = fora || tipo ? '' : vemQueda(m, j);
      const travado = tipo === 'misseis' || tipo === 'galinha';
      liga(perigo, 'missil', travado); liga(perigo, 'tiro', !travado && (tipo || caindo || tras));
      atributo(ameaca, 'class', `ameaca ${tipo || caindo ? `visivel ${travado ? 'missil' : tipo || 'morteiro'}` : ''}`);
      if (tipo || caindo) {
        trocarIcone(sinal, tipo === 'galinha' ? 'galinha' : tipo === 'misseis' ? 'missil' : 'alerta');
        texto(dizer, tipo ? AMEACA[tipo] : QUEDA[caindo]);
      }
      const desvio = fora ? '' : barreira(m, j);
      atributo(obstaculo, 'class', `obstaculo ${desvio ? `visivel ${desvio}` : ''}`);
      if (desvio) { trocarIcone(seta, desvio); texto(rumo, desvio === 'cima' ? 'Suba' : 'Desça'); }
      if (!arena) for (const o of m.naves) {
        const parte = Math.max(0, Math.min(1, m.pista.fechada ? (((o.dist % m.pista.comprimento) + m.pista.comprimento) % m.pista.comprimento) / m.pista.comprimento : o.dist / m.pista.percurso));
        estilo(pontos.get(o.id), 'left', `${(parte * 100).toFixed(1)}%`);
      }
      // nome só dos quatro mais próximos, e sem um em cima do outro; na ilha, seta para quem está fora da tela
      outros.length = 0;
      for (const o of m.naves) if (o !== j) { o.longe = Math.hypot(o.x - j.x, o.z - j.z); outros.push(o); }
      outros.sort((a, b) => a.longe - b.longe);
      let np = 0, ns = 0;
      for (const o of outros) {
        const e = etiquetas.get(o.id), d = o.longe;
        palco.naTela(o.x + o.erroX, o.y + 2.8, o.z + o.erroZ, tela);
        const dentro = tela.z < 1 && tela.x > 0 && tela.x < largura && tela.y > 0 && tela.y < alturaTela;
        let ver = o.estado === 'voando' && d < 110 && np < 8 && tela.z < 1 && tela.y > 70;
        for (let i = 0; ver && i < np; i += 2) if (Math.abs(postos[i] - tela.x) < 84 && Math.abs(postos[i + 1] - tela.y) < 24) ver = false;
        estilo(e, 'display', ver ? '' : 'none');
        if (ver) {
          postos[np++] = tela.x; postos[np++] = tela.y;
          estilo(e, 'transform', `translate(${tela.x.toFixed(0)}px,${tela.y.toFixed(0)}px) translate(-50%,-100%)`); estilo(e, 'opacity', d > 70 ? '0.6' : '1');
        }
        if (arena && !fora && !dentro && ns < 3 && d < 220 && o.estado === 'voando') {
          estilo(setas[ns], '--cor', corDe(m, o));
          apontar(setas[ns++], j, o.x, o.z, largura, alturaTela);
        }
      }
      while (ns < 3) liga(setas[ns++], 'visivel', false);
      monstro(m, j, palco, largura, alturaTela);
      mira.atualizar(m, j, palco);
      if (arena && agora - desenhado > 100) { desenhado = agora; desenharRadar(m, j); }
    },
  };
}
