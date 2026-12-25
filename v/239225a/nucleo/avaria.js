// O que quebra: dano nas peças, peça que cai, explosão, conserto e volta à pista.
import { PECAS } from './dados/naves.js';

export const FORA = 1.7; // segundos entre explodir e voltar
const GRACA = 1.5; // depois de perder uma peça, nenhuma outra cai por este tempo
export const FOLEGO = 40; // o casco não perde mais que isto em 1,5 s, por mais gente que atire
export const PROTECAO = 2;

export const limitar = (v, a, b) => (v < a ? a : v > b ? b : v);
export const temPeca = (j, p) => j.vida[PECAS.indexOf(p)] > 0;

// a que altura estoura o que cai em cima de alguém: no chão, ou no ar quando na ilha o alvo voa alto
export function ondeEstoura(m, x, z, alvo, t = 0) {
  const chao = m.pista.superficie(x, z, alvo?.y);
  return m.pista.arena && alvo?.altura > 9 ? Math.max(chao, alvo.y + limitar((alvo.vy ?? 0) * t, -14, 14)) : chao;
}

// a massa e a força saem do que ainda está preso
export function pesar(j) {
  j.massa = j.dados.massa;
  PECAS.forEach((p, i) => { if (j.vida[i] > 0) j.massa += j.dados.pecas[p].massa; });
}
export function inteira(j) {
  j.casco = j.dados.casco;
  j.folego = FOLEGO;
  PECAS.forEach((p, i) => { j.vida[i] = j.dados.pecas[p].vida; j.forca[i] = 1; });
  pesar(j);
}

// a peça mais próxima de um ponto, no eixo do corpo; conta também a que já caiu (aí quem apanha é o casco)
export function pecaNoPonto(j, x, y, z) {
  const px = x - j.x, py = y - j.y, pz = z - j.z;
  const { f, r } = j.eixos;
  const a = px * f[0] + py * f[1] + pz * f[2], c = px * r[0] + py * r[1] + pz * r[2];
  let melhor = 0, d = Infinity;
  PECAS.forEach((p, i) => { const q = j.dados.pecas[p]; const e = (a - q.x) ** 2 + ((c - q.z) * 1.3) ** 2; if (e < d) { d = e; melhor = i; } });
  return melhor;
}

// pancada num ponto: muda a velocidade e faz a nave girar em volta do próprio centro
export function empurrar(j, x, y, z, ix, iy, iz) {
  const { f, u, r } = j.eixos;
  j.vx += ix / j.massa * 6; j.vy += iy / j.massa * 6; j.vz += iz / j.massa * 6;
  const px = x - j.x, py = y - j.y, pz = z - j.z;
  const tx = py * iz - pz * iy, ty = pz * ix - px * iz, tz = px * iy - py * ix;
  const k = 1.6 / j.massa;
  j.wx = limitar(j.wx + (tx * f[0] + ty * f[1] + tz * f[2]) * k, -5, 5);
  j.wy = limitar(j.wy + (tx * u[0] + ty * u[1] + tz * u[2]) * k, -3, 3);
  j.wz = limitar(j.wz + (tx * r[0] + ty * r[1] + tz * r[2]) * k, -4, 4);
}

export const intocavel = (m, j) => m.espelho || (m.pista.arena && m.fase === 'fim') || j.estado !== 'voando' || j.protegida > 0 || j.chegada > 0;

export function ferir(m, j, i, dano, autor = 0) {
  if (intocavel(m, j) || dano <= 0) return;
  if (j.acido > 0) dano *= 1.35;
  if (m.pista.arena && autor) dano *= 1.5; // sem pista é mais difícil acertar: cada tiro vale mais
  if (j.escudo > 0) { m.eventos.push({ t: 'escudo', q: j.id }); return; }
  if (autor && autor !== j.id) { j.autor = autor; j.autorEm = m.tempo; }
  m.eventos.push({ t: 'dano', q: j.id, p: i, d: Math.round(dano), a: autor });
  const resto = j.vida[i] - dano;
  const antes = j.casco;
  if (j.vida[i] > 0) {
    j.casco -= dano * 0.22;
    if (resto > 0) j.vida[i] = resto;
    else if (j.graca > 0) j.vida[i] = 1;
    else { soltar(m, j, i); j.casco += Math.max(resto, -30) * 0.5; }
  } else j.casco -= j.graca > 0 ? dano * 0.4 : dano * 0.85;
  const levou = Math.min(j.folego, antes - j.casco);
  j.casco = antes - levou; j.folego -= levou;
  if (j.casco <= 0) explodir(m, j, 'tiro');
}

export function soltar(m, j, i) {
  const q = j.dados.pecas[PECAS[i]];
  const { f, u, r } = j.eixos;
  const lado = q.z ? Math.sign(q.z) : 0;
  const em = (k) => f[k] * q.x + u[k] * q.y + r[k] * q.z;
  const d = {
    id: m.proximo++, dono: j.id, p: i, ate: m.tempo + 8, livre: m.tempo + 0.8,
    x: j.x + em(0), y: j.y + em(1), z: j.z + em(2),
    vx: j.vx * 0.62 + r[0] * lado * 9, vy: 9, vz: j.vz * 0.62 + r[2] * lado * 9,
  };
  j.vida[i] = 0;
  j.graca = GRACA;
  pesar(j);
  // o tranco da peça arrancada
  empurrar(j, d.x, d.y, d.z, 0, -2.5, 0);
  m.destrocos.push(d);
  if (m.destrocos.length > 12) m.destrocos.shift();
  m.eventos.push({ t: 'solta', q: j.id, p: i, x: d.x, y: d.y, z: d.z, vx: d.vx, vy: d.vy, vz: d.vz });
}

export function explodir(m, j, motivo) {
  if (m.espelho || j.estado !== 'voando') return;
  if (j.chegada > 0 || (m.pista.arena && m.fase === 'fim')) { j.casco = Math.max(j.casco, 1); return; }
  const por = m.tempo - j.autorEm < 4 ? j.autor : 0;
  j.estado = 'fora';
  j.espera = FORA;
  j.quedas++;
  const autor = por && m.naves.find((o) => o.id === por);
  if (autor) { autor.abates++; if (m.pista.arena) autor.casco = Math.min(autor.dados.casco, autor.casco + 25); }
  m.eventos.push({ t: 'explode', q: j.id, por, motivo, x: j.x, y: j.y, z: j.z, vx: j.vx, vz: j.vz });
}

export function soldar(m, j, tudo) {
  let i = j.vida.findIndex((v) => v <= 0);
  j.fogo = j.acido = j.frio = 0;
  if (tudo) inteira(j);
  else {
    if (i < 0) i = j.vida.reduce((a, v, k) => (v / j.dados.pecas[PECAS[k]].vida < j.vida[a] / j.dados.pecas[PECAS[a]].vida ? k : a), 0);
    j.vida[i] = j.dados.pecas[PECAS[i]].vida;
    j.casco = Math.min(j.dados.casco, j.casco + j.dados.casco * 0.35);
    pesar(j);
  }
  m.eventos.push({ t: 'solda', q: j.id });
}

// volta um pouco antes de onde caiu, na mesma rota, já andando
const RECUO = 34; // antes da rampa
export function voltar(m, j) {
  const { pista } = m;
  if (pista.arena) { renascer(m, j); return; }
  const f = pista.fitas[j.fita];
  let metros = j.m - 14;
  const a = pista.abismoEm(j.fita, j.m, 30);
  // quem já estava sobre o buraco volta do lado de lá; quem explodiu na subida volta antes da rampa
  if (a) metros = j.m >= a.em ? Math.max(metros, a.fim + 12) : Math.min(metros, a.em - RECUO);
  if (j.fita || !pista.fechada) metros = limitar(metros, 2, f.comprimento - 2);
  // nem de cara com um obstáculo
  const livreAdiante = (k) => !pista.obstaculos.some((o) => o.fita === j.fita && o.tipo !== 'estalactite' && o.m - k > -8 && o.m - k < 60);
  // primeiro mais para trás; para a frente só se não houver vaga
  const fora = (k) => j.fita && (k < 2 || k > f.comprimento - 2);
  const dentro = (o, q) => { const x = q.x - o.x, z = q.z - o.z; return o.forma === 'caixa' ? Math.abs(x * o.dx + z * o.dz) < o.meioComp + 6 && Math.abs(-x * o.dz + z * o.dx) < o.meioLarg + 3 : Math.hypot(x, z) < o.raio + 6; };
  const livre = (q) => pista.parede(q.x, q.z) < -4 && !pista.obstaculos.some((o) => o.tipo !== 'estalactite' && dentro(o, q)) && !m.naves.some((o) => o !== j && o.estado === 'voando' && Math.hypot(o.x - q.x, o.z - q.z) < 6);
  // procura um lugar sem obstáculo nem nave
  const vaga = (d, exige) => {
    const k = metros + d;
    if (exige && (!livreAdiante(k) || fora(k) || pista.abismoEm(j.fita, k, RECUO - 1))) return null;
    for (const lado of [0, 7, -7, 13, -13, 19, -19]) { const p = pista.ponto(j.fita, k, lado); if (Math.abs(lado) < p.larga - 4 && livre(p)) return p; }
    return null;
  };
  let q = null;
  for (const d of [0, -14, -28, -42, 14, 28]) if ((q = vaga(d, true))) break;
  if (!q) for (const d of [0, 14, 28]) if ((q = vaga(d, false))) break;
  q ??= pista.ponto(j.fita, metros, 0);
  j.x = q.x; j.z = q.z; j.y = pista.superficie(q.x, q.z) + 3.2;
  apontar(j, q.dx, q.dz);
  recomecar(m, j, q, j.dados.vmax * 0.6);
}
function recomecar(m, j, q, v) {
  j.vx = q.dx * v; j.vy = 0; j.vz = q.dz * v;
  j.estado = 'voando';
  j.protegida = PROTECAO;
  j.graca = j.escudo = j.turbo = j.fraca = j.fogo = j.acido = j.frio = j.escorrega = j.preso = j.virada = j.leme = j.sobe = 0;
  j.nivel = 3.2; j.taxa = j.nariz = j.gas = j.rolo = 0; j.base = undefined;
  j.toque.a = j.toque.b = j.toque.p = false; // o que apertou enquanto estava fora não vale
  j.carga = [0, 0]; j.rajada = [0, 0]; j.feixe = [0, 0];
  j.marcoEm = m.tempo; j.marco = -Infinity;
  inteira(j);
  m.eventos.push({ t: 'voltou', q: j.id });
}

// na arena volta no canto mais longe de quem está vivo
function renascer(m, j) {
  const longe = (q) => Math.min(...m.naves.map((o) => (o === j || o.estado !== 'voando' ? 400 : Math.hypot(o.x - q.x, o.z - q.z)))) + m.sorte() * 60;
  const q = m.pista.nascer.map((n) => [longe(n), n]).sort((a, b) => b[0] - a[0])[0][1];
  j.x = q.x; j.z = q.z; j.y = m.pista.superficie(q.x, q.z) + 3.2;
  apontar(j, q.dx, q.dz);
  recomecar(m, j, q, 25);
}

export function apontar(j, dx, dz) {
  const rumo = Math.atan2(-dz, dx); // giro em volta de y que leva x até (dx, dz)
  j.qx = 0; j.qz = 0; j.qy = Math.sin(rumo / 2); j.qw = Math.cos(rumo / 2);
  j.wx = j.wy = j.wz = 0;
  calcularEixos(j);
}
export function calcularEixos(j) {
  const { qx: x, qy: y, qz: z, qw: w, eixos: { f, u, r } } = j;
  f[0] = 1 - 2 * (y * y + z * z); f[1] = 2 * (x * y + w * z); f[2] = 2 * (x * z - w * y);
  u[0] = 2 * (x * y - w * z); u[1] = 1 - 2 * (x * x + z * z); u[2] = 2 * (y * z + w * x);
  r[0] = 2 * (x * z + w * y); r[1] = 2 * (y * z - w * x); r[2] = 1 - 2 * (x * x + y * y);
}
