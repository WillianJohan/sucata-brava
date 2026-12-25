// A corrida inteira: cria o mundo, dá o passo, conta voltas e decide a chegada. Não sabe nada de tela nem de rede.
import { criarSorteio } from './aleatorio.js';
import { FOLEGO, apontar, explodir, inteira, limitar, soldar, voltar } from './avaria.js';
import { acionar, cair, moverTiros, puxarCabos, resolverChao, rolar } from './combate.js';
import { ARMAS, PERKS, armaPorId, perkPorId } from './dados/armas.js';
import { NAVES, PECAS, navePorId } from './dados/naves.js';
import { criarPista } from './pista.js';
import { pilotar, sortearRota } from './robo.js';
import { CRUZEIRO, trombar, voar } from './voo.js';

export const PASSO = 1 / 60;
export const TOTAL = 8;
export const LARGADA = 3.6;
const ESPERA_FINAL = 30;
const NOMES = ['Zé Ferrugem', 'Dona Biela', 'Parafuso', 'Lata Velha', 'Tia Solda', 'Rebimboca', 'Chico Graxa', 'Mola Mestra', 'Vó Turbina', 'Catraca'];

// deixa só o que existe; o que não existe vira o padrão da nave
export function montagem(pedido) {
  const { nave, armas, perk } = pedido ?? {};
  const n = navePorId(nave) ?? NAVES[0];
  return { nave: n.id, armas: n.encaixes.map((_, i) => (armaPorId(armas?.[i]) ? armas[i] : n.armas[i])), perk: perkPorId(perk) ? perk : 'nitro' };
}

function criarNave({ id, nome, robo = false, ...m }) {
  const { nave, armas, perk } = montagem(m);
  const j = {
    id, nome, robo, nave, armas, perk, dados: navePorId(nave), ajuste: 1, embalo: 0,
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, qx: 0, qy: 0, qz: 0, qw: 1, wx: 0, wy: 0, wz: 0, eixos: { f: [1, 0, 0], u: [0, 1, 0], r: [0, 0, 1] },
    vida: PECAS.map(() => 1), forca: PECAS.map(() => 1), casco: 1, massa: 1, leme: 0, sobe: 0, altura: CRUZEIRO, folego: 40, puxao: 0, noAr: false, contra: false,
    turbo: 0, vacuo: 0, fraca: 0, imune: 0, escorrega: 0, escudo: 0, graca: 0, protegida: 0,
    recarga: [0, 0], recargaMax: [1, 1], rajada: [0, 0], rajadaEm: [0, 0], carga: [0, 0], feixe: [0, 0], mira: [0, 0], visa: [0, 0],
    entrada: { d: 0, h: 0, a: false, b: false, p: false }, toque: { a: false, b: false, p: false }, segurava: false,
    estado: 'voando', espera: 0, virada: 0, marco: -Infinity, marcoEm: 0, autor: 0, autorEm: -99,
    fita: 0, amostra: 0, m: 0, lado: 0, dx: 1, dz: 0, larga: 20, prog: 0, dist: 0, volta: 0, lugar: 1, chegada: 0, quedas: 0, abates: 0,
    rota: [], manha: { lado: 0, pericia: 1, pensa: 0 },
  };
  inteira(j);
  return j;
}

// `pilotos`: gente, na ordem da sala; o resto vira robô. `espelho`: a cópia do convidado, que não decide nada.
export function criarCorrida({ semente = 1, prova = 'volta', pilotos, robos = true, espelho = false, elenco = null }) {
  const sorte = criarSorteio(semente);
  const pista = criarPista(prova);
  const lista = elenco ?? [...pilotos];
  if (!elenco && robos) {
    const nomes = NOMES.map((n) => [sorte(), n]).sort((a, b) => a[0] - b[0]).map(([, n]) => n);
    const naves = NAVES.map((n) => [sorte(), n]).sort((a, b) => a[0] - b[0]).map(([, n]) => n);
    let id = 100;
    while (lista.length < TOTAL) {
      const n = naves[lista.length % naves.length];
      lista.push({ id: id++, nome: nomes.pop(), robo: true, nave: n.id, armas: n.encaixes.map((_, i) => (sorte() < 0.5 ? n.armas[i] : ARMAS[Math.floor(sorte() * ARMAS.length)].id)), perk: PERKS[Math.floor(sorte() * PERKS.length)].id });
    }
    // gente larga atrás: ultrapassar é mais gostoso que fugir
    lista.sort((a, b) => (a.robo ? 0 : 1) - (b.robo ? 0 : 1));
  }
  const m = {
    semente, prova, pista, sorte, espelho, fase: 'largada', tempo: -LARGADA, fim: 0, proximo: 1000,
    naves: lista.map(criarNave), tiros: [], feixes: [], quedas: [], minas: [], destrocos: [], cabos: [], eventos: [], estourar: [],
    barris: {}, caixas: {}, elenco: lista,
  };
  m.naves.forEach((j, i) => {
    const q = pista.ponto(0, pista.largada - 12 - (i >> 1) * 10, i % 2 ? 8 : -8);
    j.x = q.x; j.z = q.z; j.y = pista.superficie(q.x, q.z) + CRUZEIRO;
    apontar(j, q.dx, q.dz);
    situar(m, j);
    j.dist = j.prog - pista.largada - (pista.fechada && j.prog > pista.comprimento / 2 ? pista.comprimento : 0);
    sortearRota(m, j);
    if (j.robo) { j.manha = { lado: sorte() * 1.3 - 0.65, pericia: 0.4 + sorte() * 0.6, pensa: sorte() }; j.ajuste = 0.925 + 0.012 * i + sorte() * 0.02; }
  });
  classificar(m);
  return m;
}

function situar(m, j) {
  const antes = j.prog;
  m.pista.localizar(j.x, j.z, j);
  return j.prog - antes;
}

export function naveDe(m, id) { return m.naves.find((j) => j.id === id); }

function classificar(m) {
  const l = [...m.naves].sort((a, b) => (a.chegada || Infinity) - (b.chegada || Infinity) || b.dist - a.dist);
  l.forEach((j, i) => { j.lugar = i + 1; });
  return l;
}
export const classificacao = classificar;

export function passo(m, dt = PASSO) {
  const { pista } = m;
  m.tempo += dt;
  if (m.fase === 'largada' && m.tempo >= 0) { m.fase = 'corrida'; m.eventos.push({ t: 'valeu' }); for (const j of m.naves) { j.marcoEm = 0; } }
  if (!m.espelho) m.feixes.length = 0;
  const lider = Math.max(...m.naves.map((j) => (j.chegada ? -Infinity : j.dist)));
  for (const j of m.naves) {
    if (j.estado === 'fora') {
      if (!m.espelho && (j.espera -= dt) <= 0) voltar(m, j);
      continue;
    }
    if (!m.espelho && (j.robo || j.chegada)) pilotar(m, j, dt);
    // quem ficou para trás ganha um fôlego, que some quando encosta
    const falta = pista.percurso - j.dist;
    j.embalo = m.fase === 'corrida' && falta > 500 ? 0.08 * limitar((lider - j.dist - 50) / 250, 0, 1) : 0;
    // robô não some na frente de gente nem fica para trás de vez
    if (j.robo && !m.espelho) j.embalo += folga(m, j);
    vacuo(m, j);
    voar(m, j, dt);
    if (j.estado !== 'voando') continue;
    j.folego = Math.min(FOLEGO, j.folego + FOLEGO / 1.5 * dt);
    queimar(m, j, dt);
    if (j.estado !== 'voando') continue;
    let andou = situar(m, j);
    if (pista.fechada) { if (andou < -pista.comprimento / 2) andou += pista.comprimento; else if (andou > pista.comprimento / 2) andou -= pista.comprimento; }
    j.dist += andou;
    if (!m.espelho) vigiar(m, j, dt);
    if (!m.espelho && !j.chegada && m.fase === 'corrida') acionar(m, j, dt);
    pegar(m, j);
  }
  trombar(m);
  moverTiros(m, dt);
  cair(m);
  for (const d of m.destrocos) rolar(pista, d, dt);
  puxarCabos(m, dt);
  if (m.espelho) { classificar(m); return; }
  resolverChao(m);
  contar(m);
}

function folga(m, j) {
  let melhor = -Infinity;
  for (const o of m.naves) if (!o.robo && !o.chegada) melhor = Math.max(melhor, o.dist);
  if (melhor === -Infinity) return 0;
  return limitar((melhor - j.dist) / 400, -0.13, 0.04);
}

// rente à lava a barriga cozinha
function queimar(m, j, dt) {
  if (j.altura > 2.5 || m.espelho || m.pista.liquidoEm(j.x, j.z) !== 2) return;
  if (!(j.queimou > m.tempo)) { j.queimou = m.tempo + 0.3; m.eventos.push({ t: 'queima', q: j.id }); }
  if (j.protegida > 0 || j.escudo > 0 || j.chegada) return;
  j.casco -= 9 * dt;
  if (j.casco <= 0) explodir(m, j, 'lava');
}

function vacuo(m, j) {
  const { f } = j.eixos;
  for (const o of m.naves) {
    if (o === j || o.estado !== 'voando') continue;
    const dx = o.x - j.x, dz = o.z - j.z, d = Math.hypot(dx, dz);
    if (d > 6 && d < 34 && (dx * f[0] + dz * f[2]) / d > 0.97 && o.vx * f[0] + o.vz * f[2] > 35) { j.vacuo = 0.3; return; }
  }
}

// nave virada, presa ou andando para trás: recomeça sem precisar pedir
function vigiar(m, j, dt) {
  j.virada = j.eixos.u[1] < 0.1 ? j.virada + dt : 0;
  if (j.dist > j.marco + 12) { j.marco = j.dist; j.marcoEm = m.tempo; }
  if (m.fase !== 'corrida' || j.chegada) return;
  if (j.virada > 1.3 || m.tempo - j.marcoEm > 4) { j.protegida = 0; explodir(m, j, 'presa'); }
}

function pegar(m, j) {
  const { pista } = m;
  for (const t of pista.turbos) {
    if (Math.abs(t.x - j.x) > 5 || Math.abs(t.z - j.z) > 5 || j.y - t.y > 6) continue;
    if (j.turbo < 1.1) m.eventos.push({ t: 'turbo', q: j.id });
    j.turbo = Math.max(j.turbo, 1.4);
  }
  if (m.espelho || j.chegada) return;
  for (const c of pista.caixas) {
    if (m.caixas[c.id] > m.tempo || Math.hypot(c.x - j.x, c.z - j.z) > 3.6 || Math.abs(j.y - c.y - c.alt) > 3) continue;
    if (j.perk) continue;
    m.caixas[c.id] = m.tempo + 3;
    j.perk = sortearPerk(m, j);
    m.eventos.push({ t: 'caixa', q: j.id, i: c.id, ate: m.caixas[c.id], perk: j.perk });
  }
  for (const o of pista.oficinas) {
    if (Math.abs((j.x - o.x) * o.dx + (j.z - o.z) * o.dz) > 2.5 || Math.hypot(j.x - o.x, j.z - o.z) > o.larga || m.tempo - (j.soldouEm ?? -9) < 3) continue;
    j.soldouEm = m.tempo;
    if (j.casco < j.dados.casco || j.vida.some((v, i) => v < j.dados.pecas[PECAS[i]].vida)) soldar(m, j, false);
  }
}

function sortearPerk(m, j) {
  const t = (j.lugar - 1) / Math.max(1, m.naves.length - 1);
  const pesos = PERKS.map((p) => p.frente * (1 - t) + p.atras * t);
  let r = m.sorte() * pesos.reduce((a, b) => a + b);
  return PERKS[pesos.findIndex((p) => (r -= p) <= 0)]?.id ?? 'nitro';
}

function contar(m) {
  const { pista } = m;
  if (m.fase === 'largada') return;
  for (const j of m.naves) {
    if (j.chegada) continue;
    const volta = pista.fechada ? Math.max(0, Math.floor(j.dist / pista.comprimento)) : 0;
    if (volta > j.volta) { j.volta = volta; sortearRota(m, j); if (volta < m.pista.voltas) m.eventos.push({ t: 'volta', q: j.id, n: volta + 1 }); }
    if (j.dist >= pista.percurso) {
      j.chegada = m.tempo;
      m.eventos.push({ t: 'chegou', q: j.id });
    }
  }
  classificar(m);
  if (m.fase !== 'corrida') return;
  // acaba quando toda gente chegou, ou 30 s depois da primeira pessoa (ou robô) cruzar
  const gente = m.naves.filter((j) => !j.robo);
  const primeira = Math.min(...m.naves.filter((j) => j.chegada).map((j) => j.chegada));
  const todos = (gente.length ? gente : m.naves).every((j) => j.chegada);
  if (todos || m.tempo - primeira > ESPERA_FINAL) { m.fase = 'fim'; m.fim = m.tempo; m.eventos.push({ t: 'fim' }); }
}

// quem saiu vira robô; quem voltou retoma a nave
export function entregar(m, id, robo) {
  const j = naveDe(m, id);
  if (!j) return;
  j.robo = robo;
  if (!robo) Object.assign(j.entrada, { d: 0, h: 0, a: false, b: false, p: false });
}
