// O que vem para cima de todo mundo: o Papa-Ferro, que só cai se muita gente atirar nele, e os Invasores, fileiras de lata que
// marcham de lado e descem um passo por vez. Quem não derruba a tempo leva o bote.
import { empurrar, ferir, intocavel, limitar, ondeEstoura, pecaNoPonto } from './avaria.js';
import { premiar } from './tesouro.js';

export const TIPOS = ['papaferro', 'invasor', 'mae']; // a rede manda a posição
export const QUEDAS = ['morteiro', 'garra', 'pixel', 'lava'];
export const BICHOS = {
  papaferro: { nome: 'Papa-Ferro', raio: 8, vida: 1300, maisPorPessoa: 50, dura: 26 },
  invasores: { nome: 'Invasores', dura: 24 },
  invasor: { raio: 2.6, vida: 26 },
  mae: { raio: 5, vida: 170 },
};
const COLUNAS = 5, FILAS = 3;
const NA_CORRIDA = [[0.26, 'invasores'], [0.6, 'papaferro']]; // em que parte da corrida cada um chega
const NA_ARENA = { primeiro: 40, cada: 62 };

const bicho = (m, tipo, vida, mais) => ({ id: m.proximo++, bicho: true, tipo, estado: 'voando', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, altura: 8, rumo: 0, raio: BICHOS[tipo].raio, vida, max: vida, bate: 0, ...mais });
const gente = (m) => m.naves.filter((j) => !j.robo).length;

export function ferirBicho(m, b, dano, autor, x, y, z, arma) {
  if (m.espelho || b.estado !== 'voando') return;
  b.vida -= dano;
  b.bate = m.tempo;
  const a = m.ameaca;
  if (a) a.danos[autor] = (a.danos[autor] ?? 0) + Math.min(dano, dano + b.vida);
  m.eventos.push({ t: 'bicho', i: b.id, d: Math.max(1, Math.round(dano)), a: autor, x, y, z, arma });
  if (b.vida > 0) return;
  b.estado = 'fora';
  m.eventos.push({ t: 'bichoCai', i: b.id, tipo: TIPOS.indexOf(b.tipo), a: autor, x: b.x, y: b.y, z: b.z, raio: b.raio });
  if (b.tipo === 'mae') { const j = m.naves.find((o) => o.id === autor); if (j) premiar(m, j, 2); }
}

function chamar(m, tipo) {
  const quem = guia(m);
  if (!quem) return;
  const { dura } = BICHOS[tipo];
  m.ameaca = { tipo, desde: m.tempo, ate: m.tempo + dura, danos: {}, golpe: m.tempo + 3, passo: 0, lado: 1, anda: 0, frente: 0 };
  if (tipo === 'papaferro') m.bichos.push(bicho(m, tipo, (BICHOS.papaferro.vida + BICHOS.papaferro.maisPorPessoa * Math.max(0, gente(m) - 1)) * (m.pista.arena ? 0.48 : 1)));
  else {
    for (let f = 0; f < FILAS; f++) for (let c = 0; c < COLUNAS; c++) m.bichos.push(bicho(m, 'invasor', BICHOS.invasor.vida, { f, c }));
    m.bichos.push(bicho(m, 'mae', BICHOS.mae.vida, { f: FILAS, c: 2 }));
  }
  // nasce longe e alto, e desce
  por(m, m.ameaca, quem, 0);
  for (const b of m.bichos) b.y += 40;
  m.eventos.push({ t: 'ameaca', tipo, fase: 'vem' });
}

// atrás de quem ele vai: a pessoa mais à frente que ainda corre; na arena, a de mais abates. Quem explodiu continua sendo o
// guia: volta em instantes, e o bicho espera ali
function guia(m) {
  const l = m.naves.filter((j) => !j.chegada), so = l.filter((j) => !j.robo);
  const valor = (j) => (m.pista.arena ? j.abates : j.dist);
  return (so.length ? so : l).sort((a, b) => valor(b) - valor(a))[0];
}

// onde fica o meio da formação: na corrida à frente do pelotão, na arena num ponto do mapa que persegue a gente
function meio(m, a, quem, dt) {
  const t = limitar((m.tempo - a.desde) / (a.ate - a.desde), 0, 1);
  if (!m.pista.arena) {
    const quer = a.tipo === 'papaferro' ? 78 - 44 * t : 92 - 58 * t;
    if (!quem) return m.pista.ponto(0, a.em ?? 0, 0);
    // na volta fechada, a diferença mais curta entre dois pontos da pista
    const curta = (e) => { const c = m.pista.comprimento; return m.pista.fechada ? ((e + c / 2) % c + c) % c - c / 2 : e; };
    a.em ??= quem.prog + quer;
    a.em += curta(quem.prog + quer - a.em) * (dt ? 1 - Math.exp(-dt * 6) : 1);
    // quem entrou no atalho leva o bicho junto
    return m.pista.adiante(quem.fita, quem.m, curta(a.em - quem.prog), quem.robo ? quem.rota : []);
  }
  a.x ??= quem.x + (quem.x > 0 ? -90 : 90); a.z ??= quem.z + (quem.z > 0 ? -60 : 60);
  a.dx ??= 1; a.dz ??= 0;
  if (quem) {
    const dx = quem.x - a.x, dz = quem.z - a.z, d = Math.hypot(dx, dz) || 1, anda = Math.min(24, Math.max(0, d - 28)) * dt;
    a.x += dx / d * anda; a.z += dz / d * anda;
    const k = dt ? Math.min(1, dt * 2) : 1; a.dx += (-dx / d - a.dx) * k; a.dz += (-dz / d - a.dz) * k;
    const h = Math.hypot(a.dx, a.dz) || 1; a.dx /= h; a.dz /= h;
  }
  return { x: a.x, z: a.z, dx: a.dx, dz: a.dz, larga: 24 };
}

function por(m, a, quem, dt) {
  const q = meio(m, a, quem, dt), { pista } = m;
  if (a.tipo === 'invasores' && dt && (a.anda += dt) > 0.42) {
    // o passo de fliperama: anda de lado aos trancos; na beira, desce e volta
    a.anda = 0; a.passo++;
    const lim = Math.max(3, q.larga - (COLUNAS - 1) * 3.2);
    a.frente += a.lado * 3.4;
    if (Math.abs(a.frente) > lim) { a.lado = -a.lado; a.frente = limitar(a.frente, -lim, lim); }
  }
  for (const b of m.bichos) {
    let lado = 0, atras = 0, alto = 9;
    if (b.tipo === 'papaferro') { lado = Math.sin((m.tempo - a.desde) * 0.9) * Math.max(4, q.larga * 0.45); alto = 10 + Math.sin(m.tempo * 2.1) * 1.6; }
    else if (b.tipo === 'mae') { lado = Math.sin(m.tempo * 0.7) * q.larga * 0.8; atras = 26; alto = 17; }
    else { lado = a.frente + (b.c - (COLUNAS - 1) / 2) * 6.6; atras = b.f * 8; alto = 5.5 + b.f * 3.4; }
    // +dx é para a frente da corrida: as filas de trás ficam mais longe
    const x = q.x + q.dx * atras - q.dz * lado, z = q.z + q.dz * atras + q.dx * lado, y = pista.superficie(x, z, quem?.y) + alto + (pista.arena && quem ? Math.max(0, quem.altura - 9) : 0); // na ilha ele sobe atrás de quem foge pelo céu
    const tx = Math.min(y, pista.teto(x, z, quem?.y) - b.raio - 1);
    if (!dt) { b.x = x; b.y = tx; b.z = z; b.rumo = Math.atan2(-q.dz, -q.dx); continue; }
    const k = 1 - Math.exp(-dt * (b.tipo === 'invasor' ? 14 : 5)), ax = b.x, ay = b.y, az = b.z;
    b.x += (x - b.x) * k; b.y += (tx - b.y) * (1 - Math.exp(-dt * 3)); b.z += (z - b.z) * k;
    b.vx += ((b.x - ax) / dt - b.vx) * 0.3; b.vy = (b.y - ay) / dt; b.vz += ((b.z - az) / dt - b.vz) * 0.3;
    b.rumo = Math.atan2(-q.dz, -q.dx); b.altura = b.y - pista.superficie(b.x, b.z);
  }
}

const cai = (m, tipo, b, x, z, alvo, espera, dano, raio) => m.quedas.push({ id: m.proximo++, dono: 0, tipo, x, y: ondeEstoura(m, x, z, alvo, espera), z, x0: b.x, y0: b.y, z0: b.z, sai: m.tempo, cai: m.tempo + espera, dano, raio });
const previsto = (m, j, t) => (m.pista.arena ? { x: j.x + j.vx * t, z: j.z + j.vz * t } : m.pista.ponto(j.fita, j.m + Math.hypot(j.vx, j.vz) * t, limitar(j.lado, 3 - j.larga, j.larga - 3)));

function atacar(m, a) {
  if (m.tempo < a.golpe) return;
  const perto = m.naves.filter((j) => j.estado === 'voando' && !j.chegada && j.protegida <= 0 && m.bichos.some((b) => Math.hypot(b.x - j.x, b.z - j.z) < 170));
  if (!perto.length) { a.golpe = m.tempo + 0.5; return; }
  const alvo = perto[Math.floor(m.sorte() * perto.length)];
  if (a.tipo === 'invasores') {
    const l = m.bichos.filter((b) => b.tipo === 'invasor'), b = l[Math.floor(m.sorte() * l.length)];
    a.golpe = m.tempo + 0.35 + 0.05 * l.length;
    if (!b) return;
    const q = previsto(m, alvo, 1.1);
    cai(m, 'pixel', b, q.x + (m.sorte() - 0.5) * 9, q.z + (m.sorte() - 0.5) * 9, alvo, 1.1, 17, 4.5);
    return;
  }
  const b = m.bichos[0], brabo = b.vida < b.max * 0.45;
  a.golpe = m.tempo + (brabo ? 1.5 : 2.2);
  a.vez = (a.vez ?? 0) + 1;
  if (a.vez % 2) { // garra: marca o chão e bate
    const q = previsto(m, alvo, 1.15);
    cai(m, 'garra', b, q.x, q.z, alvo, 1.15, 34, 8);
    m.eventos.push({ t: 'ruge', i: b.id });
    return;
  }
  // três cusparadas em leque
  const t = Math.hypot(alvo.x - b.x, alvo.z - b.z) / 60, dx = alvo.x + (alvo.vx - b.vx) * t - b.x, dz = alvo.z + (alvo.vz - b.vz) * t - b.z, r = Math.atan2(dz, dx);
  for (const k of [-0.2, 0, 0.2]) m.tiros.push({ id: m.proximo++, tipo: 'cuspe', dono: 0, deBicho: true, x: b.x, y: b.y, z: b.z, vx: b.vx + Math.cos(r + k) * 60, vy: (m.pista.arena ? alvo.y - b.y : -b.altura) / Math.max(0.5, t), vz: b.vz + Math.sin(r + k) * 60, alt: b.altura, ate: m.tempo + 2.4, dano: 20, alvo: 0, elem: 'fogo', raro: 0, quica: 0 });
}

// acabou o tempo e ele está vivo: agarra quem está por perto e arremessa para fora da pista
function bote(m, a) {
  const vivos = m.bichos.filter((b) => b.tipo !== 'mae');
  m.eventos.push({ t: 'ameaca', tipo: a.tipo, fase: 'bote' });
  const alvos = m.naves.filter((j) => !intocavel(m, j) && vivos.some((b) => Math.hypot(b.x - j.x, b.z - j.z) < 95));
  for (const [i, j] of alvos.entries()) {
    if (a.tipo === 'invasores' && i >= vivos.length) break; // cada invasor gruda em um
    m.eventos.push({ t: 'agarra', q: j.id, x: j.x, y: j.y, z: j.z });
    if (j.escudo > 0) { j.escudo = 0; continue; }
    if (a.tipo === 'invasores') { ferir(m, j, pecaNoPonto(j, j.x, j.y + 2, j.z), 14 + 3 * vivos.length); j.fraca = 1.6; continue; }
    const s = j.lado > 0 || (!j.lado && m.sorte() < 0.5) ? 1 : -1, { r } = j.eixos;
    j.vx += r[0] * s * 48; j.vz += r[2] * s * 48; j.vy = 17;
    empurrar(j, j.x, j.y + 1, j.z + 1, 0, 3, 0);
    j.escorrega = 1.4;
    ferir(m, j, s > 0 ? 1 : 0, 30);
  }
}

export function moverBichos(m, dt) {
  const { pista } = m;
  if (m.espelho) { for (const b of m.bichos) { b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.altura = b.y - pista.superficie(b.x, b.z); } return; }
  if (m.fase !== 'corrida') { if (m.fase === 'fim') { m.bichos.length = 0; m.ameaca = null; } return; }
  const a = m.ameaca;
  if (!a) {
    if (pista.arena) { if (m.tempo > (m.proximaAmeaca ??= NA_ARENA.primeiro)) { m.proximaAmeaca = m.tempo + NA_ARENA.cada; m.onda = (m.onda ?? 0) + 1; chamar(m, m.onda % 2 ? 'invasores' : 'papaferro'); } return; }
    const vez = NA_CORRIDA[m.onda ?? 0], g = vez && guia(m);
    if (g && g.dist > pista.percurso * vez[0]) { m.onda = (m.onda ?? 0) + 1; chamar(m, vez[1]); }
    return;
  }
  m.bichos = m.bichos.filter((b) => b.estado === 'voando');
  if (!m.bichos.some((b) => b.tipo !== 'mae')) {
    m.bichos.length = 0; m.ameaca = null;
    m.eventos.push({ t: 'ameaca', tipo: a.tipo, fase: 'venceu' });
    // quem ajudou leva; quem mais bateu leva o melhor
    const l = m.naves.filter((j) => a.danos[j.id] > 0).sort((x, y) => a.danos[y.id] - a.danos[x.id]);
    l.forEach((j, i) => { premiar(m, j, i ? (a.tipo === 'papaferro' ? 2 : 1) : a.tipo === 'papaferro' ? 4 : 2); j.turbo = Math.max(j.turbo, i ? 1.6 : 2.6); });
    return;
  }
  const quem = guia(m);
  // morrer na hora do bote não livra ninguém: ele espera um pouco
  if (!quem || (m.tempo > a.ate && !(m.tempo < a.ate + 5 && intocavel(m, quem)))) { if (quem) bote(m, a); m.bichos.length = 0; m.ameaca = null; return; }
  por(m, a, quem, dt);
  if (m.tempo > a.desde + 3) atacar(m, a);
}
