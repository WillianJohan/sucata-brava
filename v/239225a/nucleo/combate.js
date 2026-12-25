// Tiros, bombas, óleo e perks. Só quem manda na simulação roda isto; o convidado recebe pronto.
import { empurrar, ferir, intocavel, limitar, ondeEstoura, pecaNoPonto, soldar, temPeca } from './avaria.js';
import { ELEMENTOS, RARIDADES, armaPorId, tiroPorId } from './dados/armas.js';
import { ferirBicho } from './bichos.js';

const INGREME = 0.9; // até quanto a arma levanta o cano, em altura por metro de distância
const RENTE = 0.7; // tiro nenhum corre mais baixo que isto

// nave ou bicho com este número
export const acharAlvo = (m, id) => m.naves.find((o) => o.id === id) ?? m.bichos.find((o) => o.id === id);
export const armaPronta = (j, i) => j.estado === 'voando' && j.recarga[i] <= 0 && armaPresa(j, i);
export const armaPresa = (j, i) => { const e = j.dados.encaixes[i]; return !e.peca || temPeca(j, e.peca); };

// quem este encaixe acertaria agora: o mais centrado e perto dentro do cone
export function mirar(m, j, i) {
  const e = j.dados.encaixes[i], arma = armaPorId(j.armas[i]);
  const { f } = j.eixos;
  const h = Math.hypot(f[0], f[2]) || 1;
  const s = e.dir === 'tras' ? -1 : 1;
  const fx = s * f[0] / h, fz = s * f[2] / h;
  // na ilha vale para onde o bico aponta também na altura, com um cone mais folgado
  const { arena } = m.pista, cone = arma.cone * (arena ? 1.2 : 1);
  const fora = (dx, dy, dz, chato) => Math.acos(limitar(arena ? (dx * f[0] + dy * f[1] + dz * f[2]) * s / (Math.hypot(dx, dy, dz) || 1) : (dx * fx + dz * fz) / chato, -1, 1));
  const alcance = e.dir === 'torre' ? Math.min(75, arma.alcance) : arma.alcance;
  let melhor = null, nota = Infinity;
  for (const o of m.naves) {
    if (o === j || o.estado !== 'voando' || o.protegida > 0 || o.chegada) continue;
    const dx = o.x - j.x, dz = o.z - j.z, d = Math.hypot(dx, dz);
    if (d > alcance || d < 1 || m.pista.arena && Math.abs(o.y - j.y) > d * INGREME + 6) continue;
    const ang = fora(dx, o.y - j.y, dz, d);
    if (e.dir !== 'torre' && ang > cone) continue;
    const v = d / alcance + ang * (e.dir === 'torre' ? 0.4 : 2);
    if (v < nota) { nota = v; melhor = o; }
  }
  // bicho na mira vale mais que nave: é ele que precisa cair
  for (const o of m.bichos) {
    const dx = o.x - j.x, dz = o.z - j.z, d = Math.max(1, Math.hypot(dx, dz) - o.raio);
    if (d > alcance || m.pista.arena && Math.abs(o.y - j.y) > d * INGREME + 6 + o.raio) continue;
    const ang = Math.max(0, fora(dx, o.y - j.y, dz, d + o.raio) - Math.atan(o.raio * 0.6 / d));
    if (e.dir !== 'torre' && ang > cone) continue;
    const v = (d / alcance + ang * (e.dir === 'torre' ? 0.4 : 2)) * 0.6;
    if (v < nota) { nota = v; melhor = o; }
  }
  return melhor;
}

function boca(j, e) {
  const { f, u, r } = j.eixos;
  return [0, 1, 2].map((k) => [j.x, j.y, j.z][k] + f[k] * e.x + u[k] * e.y + r[k] * e.z);
}
// direção do tiro: no alvo, contando com o caminho que ele ainda anda; `sobe` é a diferença de altura por segundo
function direcao(m, j, e, arma, alvo, p) {
  const { f } = j.eixos;
  const s = e.dir === 'tras' ? -1 : 1;
  let dx = f[0] * s, dz = f[2] * s, sobe = m.pista.arena ? j.vy + arma.rapidez * f[1] * s / (Math.hypot(f[0], f[2]) || 1) : 0; // sem alvo, reto pela mira
  if (alvo) {
    const t = Math.hypot(alvo.x - p[0], alvo.z - p[2]) / arma.rapidez;
    dx = alvo.x + (alvo.vx - j.vx) * t - p[0]; dz = alvo.z + (alvo.vz - j.vz) * t - p[2];
    // no mundo aberto o tiro voa reto pelo ar; na pista ele acompanha as ladeiras
    sobe = m.pista.arena ? limitar((alvo.y + (alvo.vy ?? 0) * t - p[1]) / Math.max(0.12, t), -150, 150) : limitar((alvo.altura - (p[1] - m.pista.superficie(p[0], p[2]))) / Math.max(0.12, t), -40, 40);
  }
  const h = Math.hypot(dx, dz) || 1;
  return [dx / h, dz / h, sobe];
}
const vagaDe = (j, e) => j.dados.encaixes.indexOf(e);
const raroDe = (j, e) => RARIDADES[j.raro[vagaDe(j, e)]] ?? RARIDADES[0];
const forca = (j, e) => (e.dir === 'torre' ? 0.7 : 1) * (j.robo ? 0.6 : 1) * raroDe(j, e).dano;
// `alt` é a altura sobre a superfície: o tiro acompanha as ladeiras como as naves
function lancar(m, j, e, arma, p, [dx, dz, sobe], extra = {}) {
  m.tiros.push({
    id: m.proximo++, tipo: arma.id, dono: j.id, x: p[0], y: p[1], z: p[2], vx: j.vx + dx * arma.rapidez, vy: sobe, vz: j.vz + dz * arma.rapidez,
    alt: Math.max(RENTE, p[1] - m.pista.superficie(p[0], p[2], p[1])), ate: m.tempo + arma.vida, dano: arma.dano * forca(j, e), alvo: 0, elem: j.elem[vagaDe(j, e)], raro: j.raro[vagaDe(j, e)], quica: arma.quica ?? 0, ...extra,
  });
}

// aperta o gatilho: ou atira já, ou começa a carregar
function apertar(m, j, i) {
  const e = j.dados.encaixes[i], arma = armaPorId(j.armas[i]);
  const p = boca(j, e);
  j.recarga[i] = j.recargaMax[i] = arma.recarga * e.recarga * raroDe(j, e).recarga;
  const alvo = mirar(m, j, i);
  j.visa[i] = alvo?.id ?? 0;
  if (alvo) { alvo.visado = m.tempo; alvo.visadoPor = j.id; }
  if (arma.id === 'morteiro') return morteiro(m, j, i, e, arma, alvo, p);
  if (arma.aviso) {
    j.carga[i] = arma.aviso;
    j.mira[i] = rumoDe(j, e, alvo, p);
    m.eventos.push({ t: 'carga', q: j.id, i, arma: arma.id, x: p[0], y: p[1], z: p[2] });
  } else disparar(m, j, i, e, arma, alvo);
}
const rumoDe = (j, e, alvo, p) => (alvo ? Math.atan2(alvo.z - p[2], alvo.x - p[0]) : Math.atan2(j.eixos.f[2], j.eixos.f[0]) + (e.dir === 'tras' ? Math.PI : 0));

function disparar(m, j, i, e, arma, alvo) {
  const p = boca(j, e);
  m.eventos.push({ t: 'tiro', q: j.id, i, arma: arma.id, x: p[0], y: p[1], z: p[2] });
  if (arma.tiros) { j.rajada[i] = tirosDe(j, i, arma); j.rajadaEm[i] = 0; } // metralhadora e mísseis saem um a um
  else if (arma.id === 'laser') j.feixe[i] = arma.dura;
  else if (arma.id === 'canhao') riscar(m, j, i, e, arma, p);
  else if (arma.id === 'pulso') descarregar(m, j, i, e, arma, p);
  else {
    const d = direcao(m, j, e, arma, alvo, p), mais = { alvo: arma.id === 'galinha' ? alvo?.id ?? 0 : 0 };
    // estilhaços em leque; a lendária de um tiro só cospe três
    const n = arma.estilhas ? arma.estilhas + (j.raro[i] > 3 ? 3 : 0) : j.raro[i] > 3 ? 3 : 1, abre = arma.estilhas ? 0.07 : 0.13;
    for (let k = 0; k < n; k++) {
      const a = (k - (n - 1) / 2) * abre, c = Math.cos(a), s = Math.sin(a);
      lancar(m, j, e, arma, p, [d[0] * c - d[1] * s, d[0] * s + d[1] * c, d[2]], n === 3 && !arma.estilhas ? { ...mais, dano: arma.dano * forca(j, e) * 0.5 } : mais);
    }
  }
}
const tirosDe = (j, i, arma) => Math.round(arma.tiros * (j.raro[i] > 3 ? 1.6 : 1));

// três bombas no caminho de quem está na mira; sem ninguém, à frente
function morteiro(m, j, i, e, arma, alvo, p) {
  const { pista } = m;
  m.eventos.push({ t: 'tiro', q: j.id, i, arma: arma.id, x: p[0], y: p[1], z: p[2] });
  const quem = alvo ?? j, voa = arma.aviso, agora = Math.hypot(quem.vx, quem.vz);
  const v = agora + (quem.bicho ? 0 : limitar((quem.dados.vmax * (pista.arena ? 0.62 : 1) - agora) * 0.5, 0, 14)); // quem está acelerando chega mais longe
  const vl = quem.vz * quem.dx - quem.vx * quem.dz;
  const solto = pista.arena || quem.bicho; // sem pista para seguir: cai onde o alvo vai estar em linha reta
  const frente = alvo ? 0 : e.dir === 'tras' ? -v - 25 : 70;
  for (let k = 0; k < tirosDe(j, i, arma); k++) {
    const t = voa + k * 0.16, f = j.eixos.f, s = alvo ? 0 : e.dir === 'tras' ? -25 : 45;
    const q = solto ? { x: quem.x + quem.vx * t + f[0] * s + (m.sorte() - 0.5) * 12, z: quem.z + quem.vz * t + f[2] * s + (m.sorte() - 0.5) * 12 } : pista.ponto(quem.fita, quem.m + v * t + frente + (k - 1) * 9, limitar(quem.lado + vl * t * 0.6 + (m.sorte() - 0.5) * 9, -quem.larga + 2, quem.larga - 2));
    m.quedas.push({ id: m.proximo++, dono: j.id, x: q.x, y: ondeEstoura(m, q.x, q.z, quem, t), z: q.z, x0: p[0], y0: p[1], z0: p[2], sai: m.tempo, cai: m.tempo + t, dano: arma.dano * forca(j, e), raio: arma.raio, tipo: 'morteiro' });
  }
}
export function cair(m) {
  if (!m.quedas.length) return;
  m.quedas = m.quedas.filter((b) => {
    if (m.tempo < b.cai) return true;
    if (!m.espelho) estouro(m, b.x, b.y + 0.8, b.z, b.raio, b.dano, b.dono, 0, b.tipo === 'lava' ? 'fogo' : '');
    return false;
  });
}

const reta = { d: 0, x: 0, y: 0, z: 0 };
// até onde uma linha vai antes de bater no cenário, e quem ela cruza no caminho
function linha(m, j, p, dx, dy, dz, comp, quantos) {
  const { pista } = m;
  const pegos = [];
  let fim = comp;
  for (let d = 3; d < comp; d += 3) {
    const x = p[0] + dx * d, y = p[1] + dy * d, z = p[2] + dz * d;
    if (pista.parede(x, z, y) > 0.5 || y < pista.superficie(x, z, y)) { fim = d; break; }
  }
  for (const o of pista.obstaculos) {
    const a = (o.x - p[0]) * dx + (o.z - p[2]) * dz;
    if (a < 0 || a > fim + 12 || m.barris[o.id] > m.tempo) continue;
    const y = p[1] + dy * a;
    if (y < o.y0 || y > o.y1) continue;
    if (o.forma === 'cilindro') { if (Math.abs(-(o.x - p[0]) * dz + (o.z - p[2]) * dx) < o.raio) fim = Math.min(fim, Math.max(1, a - o.raio)); continue; }
    // caixa: onde a linha cruza o plano do meio dela
    const de = dx * o.dx + dz * o.dz;
    if (Math.abs(de) < 0.05) continue;
    const t = ((o.x - p[0]) * o.dx + (o.z - p[2]) * o.dz) / de;
    if (t > 0 && t < fim && Math.abs(-(p[0] + dx * t - o.x) * o.dz + (p[2] + dz * t - o.z) * o.dx) < o.meioLarg) fim = Math.max(1, t - o.meioComp);
  }
  for (const o of m.naves) {
    if (o === j || o.estado !== 'voando' || o.protegida > 0 || o.chegada) continue;
    const a = (o.x - p[0]) * dx + (o.y - p[1]) * dy + (o.z - p[2]) * dz;
    if (a < 0 || a > fim) continue;
    if (Math.hypot(p[0] + dx * a - o.x, (p[1] + dy * a - o.y) * 1.2, p[2] + dz * a - o.z) < 2.3) pegos.push([a, o]);
  }
  for (const o of m.bichos) {
    const a = (o.x - p[0]) * dx + (o.y - p[1]) * dy + (o.z - p[2]) * dz;
    if (a > 0 && a - o.raio < fim && Math.hypot(p[0] + dx * a - o.x, p[1] + dy * a - o.y, p[2] + dz * a - o.z) < o.raio + 0.8) pegos.push([Math.max(1, a - o.raio * 0.8), o]);
  }
  pegos.sort((a, b) => a[0] - b[0]);
  pegos.length = Math.min(pegos.length, quantos);
  reta.d = pegos.length === quantos ? pegos[quantos - 1][0] : fim;
  reta.x = p[0] + dx * reta.d; reta.y = p[1] + dy * reta.d; reta.z = p[2] + dz * reta.d;
  return pegos;
}
// para onde a arma que carrega (ou corta) está virada agora: gira devagar atrás do alvo
function apontarArma(m, j, i, e, arma, p, dt) {
  const achado = acharAlvo(m, j.visa[i]), alvo = achado?.estado === 'voando' ? achado : null;
  const travada = arma.trava && j.carga[i] < arma.trava;
  if (!travada) {
    const quer = rumoDe(j, e, alvo, p);
    let falta = quer - j.mira[i];
    falta = Math.atan2(Math.sin(falta), Math.cos(falta));
    j.mira[i] += limitar(falta, -arma.giro * dt, arma.giro * dt);
    const d = alvo ? Math.hypot(alvo.x - p[0], alvo.z - p[2]) : 60;
    const cai = m.pista.arena ? 0 : m.pista.superficie(p[0] + Math.cos(j.mira[i]) * 40, p[2] + Math.sin(j.mira[i]) * 40) - m.pista.superficie(p[0], p[2]);
    j.inclina = alvo ? limitar((alvo.y - p[1]) / Math.max(6, m.pista.arena ? Math.hypot(d, alvo.y - p[1]) : d), m.pista.arena ? -0.7 : -0.45, m.pista.arena ? 0.7 : 0.45) : m.pista.arena ? limitar(j.eixos.f[1] * (e.dir === 'tras' ? -1 : 1), -0.75, 0.75) : limitar(cai / 40, -0.3, 0.3);
  }
  const h = Math.sqrt(1 - j.inclina * j.inclina);
  return [Math.cos(j.mira[i]) * h, j.inclina, Math.sin(j.mira[i]) * h];
}
function riscar(m, j, i, e, arma, p) {
  const h = Math.sqrt(1 - j.inclina * j.inclina), d = [Math.cos(j.mira[i]) * h, j.inclina, Math.sin(j.mira[i]) * h];
  const pegos = linha(m, j, p, ...d, arma.alcance, 2);
  m.eventos.push({ t: 'canhao', q: j.id, x: p[0], y: p[1], z: p[2], x1: reta.x, y1: reta.y, z1: reta.z });
  if (pegos.length < 2) m.eventos.push({ t: 'bate', x: reta.x, y: reta.y, z: reta.z, arma: arma.id });
  pegos.forEach(([a, o], k) => {
    const x = p[0] + d[0] * (a - 1.5), y = p[1] + d[1] * a, z = p[2] + d[2] * (a - 1.5);
    if (o.bicho) { ferirBicho(m, o, (k ? arma.segundo : arma.dano) * forca(j, e), j.id, x, y, z, arma.id); return; }
    m.eventos.push({ t: 'acerto', q: o.id, a: j.id, x, y, z, arma: arma.id });
    contagiar(m, o, j.elem[i], j.id, arma.dano * forca(j, e));
    if (!o.escudo && !intocavel(m, o)) empurrar(o, x, y, z, d[0] * arma.impulso, 1.5, d[2] * arma.impulso);
    ferir(m, o, pecaNoPonto(o, x, y, z), (k ? arma.segundo : arma.dano) * forca(j, e), j.id);
  });
  empurrar(j, p[0], p[1], p[2], -d[0] * 3, 0, -d[2] * 3); // o coice
}
function descarregar(m, j, i, e, arma, p) {
  const alvo = mirar(m, j, i);
  const { f } = j.eixos, s = e.dir === 'tras' ? -1 : 1;
  const fim = alvo ? [alvo.x, alvo.y, alvo.z] : [p[0] + f[0] * s * 18, p[1] + (m.pista.arena ? f[1] * s * 18 : 0), p[2] + f[2] * s * 18];
  m.eventos.push({ t: 'pulso', q: j.id, em: alvo?.id ?? 0, x: p[0], y: p[1], z: p[2], x1: fim[0], y1: fim[1], z1: fim[2] });
  if (alvo?.bicho) { ferirBicho(m, alvo, arma.dano * 3 * forca(j, e), j.id, alvo.x, alvo.y, alvo.z, arma.id); return; }
  if (!alvo || intocavel(m, alvo)) return;
  contagiar(m, alvo, j.elem[i], j.id, arma.dano * forca(j, e));
  ferir(m, alvo, pecaNoPonto(alvo, ...p), arma.dano * forca(j, e), j.id);
  if (!alvo.escudo && !alvo.imune) { alvo.fraca = 0.9; alvo.imune = 4; }
}
function cortar(m, j, i, e, arma, dt) {
  const p = boca(j, e);
  const d = apontarArma(m, j, i, e, arma, p, dt);
  const pegos = linha(m, j, p, ...d, arma.alcance, 1);
  m.feixes.push({ de: j.id, i, dx: d[0], dy: d[1], dz: d[2], comp: reta.d, forte: 1 });
  j.pulsa = (j.pulsa ?? 0) + dt;
  if (j.pulsa < 0.1) return;
  j.pulsa -= 0.1;
  const [x, y, z] = [reta.x - d[0], reta.y, reta.z - d[2]];
  if (!pegos.length) { if (reta.d < arma.alcance) m.eventos.push({ t: 'bate', x, y, z, arma: arma.id }); return; }
  const o = pegos[0][1];
  if (o.bicho) { ferirBicho(m, o, arma.dano * 0.1 / arma.dura * forca(j, e), j.id, x, y, z, arma.id); return; }
  m.eventos.push({ t: 'acerto', q: o.id, a: j.id, x, y, z, arma: arma.id });
  ferir(m, o, pecaNoPonto(o, x, y, z), arma.dano * 0.1 / arma.dura * forca(j, e), j.id);
  contagiar(m, o, j.elem[i], j.id, 4);
}

export function acionar(m, j, dt) {
  for (let i = 0; i < j.armas.length; i++) {
    j.recarga[i] = Math.max(0, j.recarga[i] - dt);
    const e = j.dados.encaixes[i], arma = armaPorId(j.armas[i]);
    if (!armaPresa(j, i)) j.rajada[i] = j.carga[i] = j.feixe[i] = 0;
    if (j.carga[i] > 0) {
      j.carga[i] = Math.max(0, j.carga[i] - dt);
      if (arma.giro) {
        const p = boca(j, e), d = apontarArma(m, j, i, e, arma, p, dt);
        linha(m, j, p, ...d, arma.alcance, 1);
        m.feixes.push({ de: j.id, i, dx: d[0], dy: d[1], dz: d[2], comp: reta.d, forte: 0 });
      }
      if (!j.carga[i]) disparar(m, j, i, e, arma, mirar(m, j, i));
    }
    if (j.feixe[i] > 0) { j.feixe[i] -= dt; cortar(m, j, i, e, arma, dt); }
    if (j.rajada[i] > 0 && (j.rajadaEm[i] -= dt) <= 0) {
      const alvo = mirar(m, j, i), p = boca(j, e);
      const d = direcao(m, j, e, arma, alvo, p);
      const k = tirosDe(j, i, arma) - j.rajada[i];
      // as três primeiras balas saem abertas: é o aviso; os mísseis saem em leque
      const abre = arma.id === 'misseis' ? (k - 1) * 0.16 : arma.id === 'serra' ? (k % 3 - 1) * 0.09 : k < 3 ? (k - 1) * 0.05 : (m.sorte() - 0.5) * 0.02;
      const c = Math.cos(abre), s = Math.sin(abre);
      lancar(m, j, e, arma, p, [d[0] * c - d[1] * s, d[0] * s + d[1] * c, arma.id === 'misseis' ? 5 + k * 2 : d[2]], { alvo: arma.id === 'misseis' ? alvo?.id ?? j.visa[i] : 0 });
      j.rajada[i]--; j.rajadaEm[i] = arma.cada;
    }
    const pede = i ? j.entrada.b || j.toque.b : j.entrada.a || j.toque.a;
    if (pede && armaPronta(j, i)) apertar(m, j, i);
  }
  if ((j.toque.p || (j.entrada.p && !j.segurava)) && j.perk) usarPerk(m, j);
  j.segurava = j.entrada.p;
  j.toque.a = j.toque.b = j.toque.p = false;
}

function usarPerk(m, j) {
  const { f } = j.eixos;
  const tras = (d, lado = 0) => {
    const x = j.x - f[0] * d - f[2] * lado, z = j.z - f[2] * d + f[0] * lado;
    return { id: m.proximo++, dono: j.id, x, y: m.pista.superficie(x, z, j.y), z };
  };
  const perk = j.perk;
  j.perk = '';
  if (perk === 'nitro') j.turbo = Math.max(j.turbo, 2);
  else if (perk === 'bomba') m.minas.push({ ...tras(5), tipo: 'bomba', arma: m.tempo + 0.4, ate: m.tempo + 40 });
  else if (perk === 'oleo') for (let i = 0; i < 3; i++) m.minas.push({ ...tras(6 + i * 7, (i % 2 ? 3 : -3) * (i > 0)), tipo: 'oleo', arma: m.tempo + 0.3, ate: m.tempo + 25 });
  else if (perk === 'escudo') j.escudo = 3;
  else if (perk === 'solda') soldar(m, j, true);
  else if (perk === 'onda') {
    for (const o of m.naves) {
      if (o === j || intocavel(m, o)) continue;
      const dx = o.x - j.x, dz = o.z - j.z, d = Math.hypot(dx, dz) || 1;
      if (Math.hypot(d, m.pista.arena ? o.y - j.y : 0) > 26) continue;
      ferir(m, o, pecaNoPonto(o, j.x, j.y, j.z), 14, j.id);
      if (o.escudo > 0) continue;
      const k = (1 - d / 40) * 17 * o.massa / 6;
      empurrar(o, o.x - dx / d * 1.5, o.y, o.z - dz / d * 1.5, dx / d * k, k * 0.25, dz / d * k);
    }
    m.tiros = m.tiros.filter((t) => t.dono === j.id || Math.hypot(t.x - j.x, t.z - j.z) > 26);
  }
  m.eventos.push({ t: 'perk', q: j.id, perk, x: j.x, y: j.y, z: j.z });
}

// explosão: machuca e joga para longe quem está perto
export function estouro(m, x, y, z, raio, dano, autor, menos = 0, elem = '') {
  m.eventos.push({ t: 'boom', x, y, z, raio, elem });
  for (const o of m.bichos) if (autor && o.id !== menos && Math.hypot(o.x - x, o.y - y, o.z - z) < raio + o.raio) ferirBicho(m, o, dano * 0.8, autor, x, y, z, 'boom');
  for (const o of m.naves) {
    if (o.id === menos || intocavel(m, o)) continue;
    const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, o.y - y, dz);
    if (d > raio + 1.5) continue;
    const k = 1 - 0.6 * d / (raio + 1.5);
    const i = pecaNoPonto(o, x, y, z);
    if (!o.escudo) empurrar(o, x + dx * 0.4, o.y - 0.4, z + dz * 0.4, dx / (d || 1) * 9 * k, 6 * k, dz / (d || 1) * 9 * k);
    ferir(m, o, i, dano * k, autor);
    contagiar(m, o, elem, autor, dano * k);
  }
}

export function moverTiros(m, dt) {
  const { pista } = m;
  const ficam = [];
  for (const t of m.tiros) {
    const arma = tiroPorId(t.tipo), explode = t.tipo === 'misseis' || t.tipo === 'plasma' || t.tipo === 'galinha' || t.tipo === 'cuspe';
    if (m.tempo > t.ate) { if (t.tipo === 'ralo') abrirRalo(m, t); if (explode) estouro(m, t.x, t.y, t.z, 4, t.dano * 0.5, t.dono); continue; }
    guiar(m, t, dt);
    const px = t.x, py = t.y, pz = t.z;
    andar(m, t, dt);
    if (m.espelho) { ficam.push(t); continue; }
    let some = false;
    const parou = (x, z, parede = false) => {
      if (parede && t.quica > 0) { rebater(m, t, x, z); return; }
      some = true;
      if (t.tipo === 'ralo') { abrirRalo(m, { ...t, x, z }); return; }
      m.eventos.push({ t: 'bate', x, y: t.y, z, arma: t.tipo });
      if (explode) estouro(m, x, t.y, z, arma.raio ?? 4, arma.area ? arma.area * 0.7 : t.dano * 0.5, t.dono, 0, t.elem);
    };
    if (pista.parede(t.x, t.z, t.y) > 0.5) parou(px, pz, true);
    for (const o of pista.obstaculos) {
      const alcance = o.raio ?? o.meioLarg + o.meioComp;
      if (some || Math.abs(o.x - t.x) > alcance + 6 || Math.abs(o.z - t.z) > alcance + 6 || t.y < o.y0 - 0.3 || t.y > o.y1 + 0.3 || m.barris[o.id] > m.tempo) continue;
      if (o.forma === 'caixa' ? !cruzaCaixa(o, px, pz, t.x, t.z) : doSegmento(o.x, o.z, px, pz, t.x, t.z) > o.raio + 0.3) continue;
      if (o.tipo === 'barril') m.estourar.push([o.id, 0, t.dono]);
      parou(t.x, t.z);
    }
    for (const j of m.naves) {
      if (some) break;
      if (j.estado !== 'voando' || j.protegida > 0 || j.chegada || (j.id === t.dono && !t.solta)) continue;
      if (Math.abs(j.y - (t.y + py) / 2) > 2.3 || doSegmento(j.x, j.z, px, pz, t.x, t.z) > arma.tamanho) continue;
      acertar(m, t, j, px, pz);
      some = true;
    }
    if (!t.deBicho) for (const o of m.bichos) {
      if (some) break;
      if (Math.abs(o.y - (t.y + py) / 2) > o.raio + 3 || doSegmento(o.x, o.z, px, pz, t.x, t.z) > o.raio + arma.tamanho * 0.5) continue;
      some = true;
      if (t.tipo === 'ralo') { abrirRalo(m, t); break; }
      if (explode) estouro(m, t.x, t.y, t.z, arma.raio ?? 4, t.dano * 0.4, t.dono, o.id, t.elem);
      ferirBicho(m, o, t.dano, t.dono, t.x, t.y, t.z, t.tipo);
    }
    if (!some) ficam.push(t);
  }
  m.tiros = ficam;
}
function cruzaCaixa(o, ax, az, bx, bz) {
  const a0 = (ax - o.x) * o.dx + (az - o.z) * o.dz, a1 = (bx - o.x) * o.dx + (bz - o.z) * o.dz;
  if (Math.min(a0, a1) > o.meioComp || Math.max(a0, a1) < -o.meioComp) return false;
  const b = -((ax + bx) / 2 - o.x) * o.dz + ((az + bz) / 2 - o.z) * o.dx;
  return Math.abs(b) < o.meioLarg;
}

// o míssil vira para o alvo até um limite: curva fechada na hora certa despista
export function guiar(m, t, dt) {
  if (t.tipo !== 'misseis' && t.tipo !== 'galinha') return;
  const alvo = acharAlvo(m, t.alvo), corre = t.tipo === 'galinha';
  const v = Math.min(m.pista.arena ? 74 : corre ? 92 : 112, Math.hypot(t.vx, t.vz) + 40 * dt);
  let rumo = Math.atan2(t.vz, t.vx);
  let quer = null;
  const livre = m.pista.arena || alvo?.bicho;
  const q = livre ? null : m.pista.localizar(t.x, t.z, guia);
  if (livre) quer = alvo?.estado === 'voando' ? Math.atan2(alvo.z - t.z, alvo.x - t.x) : rumo;
  else if (alvo?.estado === 'voando') {
    const d = Math.hypot(alvo.x - t.x, alvo.z - t.z);
    if (d < 60) quer = Math.atan2(alvo.z - t.z, alvo.x - t.x);
    else { // longe, segue a pista na direção do alvo
      const s = (alvo.x - t.x) * q.dx + (alvo.z - t.z) * q.dz < 0 && Math.abs(alvo.dist - q.prog) < 1e9 && t.vx * q.dx + t.vz * q.dz < 0 ? -1 : 1;
      const a = m.pista.adiante(q.fita, q.m, 24 * s, alvo.rota, guia2);
      quer = Math.atan2(a.z - t.z, a.x - t.x);
    }
  } else { const a = m.pista.adiante(q.fita, q.m, 24, [], guia2); quer = Math.atan2(a.z - t.z, a.x - t.x); }
  let e = quer - rumo;
  e = Math.atan2(Math.sin(e), Math.cos(e));
  const vira = corre ? 2.6 : 1.7;
  rumo += limitar(e, -vira * dt, vira * dt);
  // sobe ou desce atrás do alvo
  if (m.pista.arena) { const falta = alvo?.estado === 'voando' ? alvo.y - t.y : 0, d = alvo ? Math.hypot(alvo.x - t.x, alvo.z - t.z) : 60; t.vy += limitar(limitar(falta / Math.max(0.35, d / v), -60, 60) - t.vy, -90 * dt, 90 * dt); t.vx = Math.cos(rumo) * v; t.vz = Math.sin(rumo) * v; return; }
  const alto = corre && !alvo?.bicho ? 0.7 : alvo?.estado === 'voando' ? alvo.altura ?? 3 : 3;
  t.vy += limitar((alto - t.alt) * 2.2 - t.vy, -30 * dt, 30 * dt);
  t.vx = Math.cos(rumo) * v; t.vz = Math.sin(rumo) * v;
}
const guia = {}, guia2 = {};

export function andar(m, t, dt) {
  t.x += t.vx * dt; t.z += t.vz * dt;
  if (m.pista.arena) { t.y = Math.max(t.y + t.vy * dt, m.pista.superficie(t.x, t.z, t.y) + RENTE); return; }
  t.alt = Math.max(RENTE, t.alt + t.vy * dt);
  const alvo = m.pista.superficie(t.x, t.z) + t.alt;
  if (alvo > t.y - 9) t.y += limitar(alvo - t.y, -40 * dt, 70 * dt); // sobre o abismo, segue reto
}

const doSegmento = (x, z, ax, az, bx, bz) => {
  const dx = bx - ax, dz = bz - az;
  const t = limitar(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(ax + dx * t - x, az + dz * t - z);
};

function acertar(m, t, j, px, pz) {
  const arma = tiroPorId(t.tipo);
  const v = Math.hypot(t.vx - j.vx, t.vz - j.vz) || 1;
  const dx = (t.vx - j.vx) / v, dz = (t.vz - j.vz) / v;
  // ponto de contato: onde o tiro cruza a nave
  const longe = Math.max(0, (j.x - px) * dx + (j.z - pz) * dz - 1.6);
  const x = px + dx * longe, z = pz + dz * longe;
  m.eventos.push({ t: 'acerto', q: j.id, a: t.dono, x, y: t.y, z, arma: t.tipo });
  if (t.tipo === 'misseis' || t.tipo === 'cuspe') { estouro(m, x, t.y, z, 3.5, t.dano, t.dono, 0, t.elem); return; }
  if (t.tipo === 'galinha') { estouro(m, x, t.y, z, arma.raio, t.dano, t.dono, 0, t.elem); return; }
  if (t.tipo === 'ralo') { abrirRalo(m, t); return; }
  if (!j.escudo && !intocavel(m, j)) empurrar(j, x, t.y, z, dx * arma.impulso, 0.4, dz * arma.impulso);
  ferir(m, j, pecaNoPonto(j, x, t.y, z), t.dano, t.dono);
  contagiar(m, j, t.elem, t.dono, t.dano);
  if (t.tipo === 'plasma') estouro(m, x, t.y, z, arma.raio, arma.area * t.dano / arma.dano, t.dono, j.id, t.elem);
  if (t.tipo === 'arpao' && !j.escudo && j.estado === 'voando') {
    const dono = m.naves.find((o) => o.id === t.dono);
    if (dono) m.cabos.push({ id: m.proximo++, de: dono.id, para: j.id, ate: m.tempo + 1.5 });
  }
}

// ---------- elementos ----------
// o que a arma deixa em quem acertou. O choque pula para a nave mais próxima e morre ali
export function contagiar(m, o, elem, autor, dano) {
  const q = ELEMENTOS[elem];
  if (!q || o.escudo > 0 || intocavel(m, o)) return;
  if (elem === 'choque') {
    if (o.saltou > m.tempo) return;
    o.saltou = m.tempo + 0.6;
    let perto = null, d = 24;
    for (const k of m.naves) { if (k === o || k.id === autor || intocavel(m, k)) continue; const e = Math.hypot(k.x - o.x, m.pista.arena ? k.y - o.y : 0, k.z - o.z); if (e < d) { d = e; perto = k; } }
    if (!perto) return;
    perto.saltou = m.tempo + 0.6;
    m.eventos.push({ t: 'salto', q: perto.id, x: o.x, y: o.y, z: o.z, x1: perto.x, y1: perto.y, z1: perto.z });
    ferir(m, perto, pecaNoPonto(perto, o.x, o.y, o.z), Math.min(18, dano * 0.6 + 4), autor);
    return;
  }
  if (!(o[CAMPO[elem]] > 0.3)) m.eventos.push({ t: 'elemento', q: o.id, elem });
  o[CAMPO[elem]] = q.dura;
}
const CAMPO = { fogo: 'fogo', acido: 'acido', gelo: 'frio' };

function rebater(m, t, x, z) {
  const { pista } = m;
  let nx = pista.parede(x - 2, z) - pista.parede(x + 2, z), nz = pista.parede(x, z - 2) - pista.parede(x, z + 2);
  const h = Math.hypot(nx, nz) || 1; nx /= h; nz /= h;
  const v = t.vx * nx + t.vz * nz;
  if (v < 0) { t.vx -= 2 * v * nx; t.vz -= 2 * v * nz; }
  t.x = x; t.z = z; t.quica--; t.solta = t.quica < 3; // depois de rodar, corta até quem atirou
  m.eventos.push({ t: 'quica', x, y: t.y, z });
}

// ---------- ralo ----------
const SUGA = 1.7;
function abrirRalo(m, t) {
  m.ralos.push({ id: m.proximo++, dono: t.dono, x: t.x, y: t.y, z: t.z, vx: t.vx * 0.35, vz: t.vz * 0.35, ate: m.tempo + SUGA, dano: t.dano, raio: armaPorId('ralo').raio });
  m.eventos.push({ t: 'ralo', x: t.x, y: t.y, z: t.z });
}
export function sugar(m, dt) {
  m.ralos = m.ralos.filter((r) => {
    // na corrida o buraco vai atrás do pelotão
    r.x += r.vx * dt; r.z += r.vz * dt; r.y = m.pista.arena ? Math.max(r.y, m.pista.superficie(r.x, r.z, r.y) + 3) : m.pista.superficie(r.x, r.z) + 3;
    if (m.pista.parede(r.x, r.z, r.y) > -2) r.vx = r.vz = 0;
    if (m.tempo > r.ate) { if (!m.espelho) estouro(m, r.x, r.y, r.z, 9, r.dano, r.dono); return m.espelho && m.tempo < r.ate + 0.3; }
    for (const o of m.naves) {
      if (o.id === r.dono || o.estado !== 'voando' || o.protegida > 0 || o.escudo > 0 || o.chegada) continue;
      const dx = r.x - o.x, dz = r.z - o.z, d = Math.hypot(dx, dz);
      if (d > r.raio || d < 1 || m.pista.arena && Math.abs(r.y - o.y) > r.raio) continue;
      const k = 62 * (1 - 0.5 * d / r.raio) * dt / d;
      o.vx += dx * k; o.vz += dz * k;
    }
    return true;
  });
}

export function resolverChao(m) {
  // barris
  for (const [i, bateu, autor = 0] of m.estourar.splice(0)) {
    if (m.barris[i] > m.tempo) continue;
    m.barris[i] = m.tempo + 14;
    const o = m.pista.obstaculos[i];
    m.eventos.push({ t: 'barril', i, ate: m.barris[i] });
    const j = bateu && m.naves.find((k) => k.id === bateu);
    estouro(m, o.x, o.y + 1, o.z, 8, 46, autor, bateu);
    if (j && !intocavel(m, j)) { if (j.escudo > 0) j.escudo = 0.01; else { empurrar(j, o.x, o.y, o.z, 0, 9, 0); ferir(m, j, pecaNoPonto(j, o.x, o.y, o.z), 40); } }
  }
  // bombas e óleo
  m.minas = m.minas.filter((b) => {
    if (m.tempo > b.ate) return false;
    if (m.tempo < b.arma) return true;
    for (const j of m.naves) {
      if (intocavel(m, j) || Math.hypot(j.x - b.x, j.z - b.z) > (b.tipo === 'oleo' ? 4.2 : 3.6) || j.y - b.y > (b.tipo === 'oleo' ? 4.5 : 5)) continue;
      if (b.tipo === 'oleo') { if (!(j.escudo > 0) && !(j.escorrega > 0)) { j.escorrega = 1.3; m.eventos.push({ t: 'escorrega', q: j.id }); } continue; }
      estouro(m, b.x, b.y + 0.4, b.z, 8, 46, b.dono);
      return false;
    }
    return true;
  });
  // peças caídas atrapalham quem passa por cima
  m.destrocos = m.destrocos.filter((d) => {
    if (m.tempo > d.ate) return false;
    if (m.tempo < d.livre) return true;
    for (const j of m.naves) {
      if (intocavel(m, j) || Math.hypot(j.x - d.x, j.y - d.y - 0.6, j.z - d.z) > 2.6) continue;
      empurrar(j, d.x, d.y, d.z, 0, 2.2, 0);
      ferir(m, j, pecaNoPonto(j, d.x, d.y, d.z), 13, d.dono === j.id ? 0 : d.dono);
      m.eventos.push({ t: 'chuta', i: d.id, x: d.x, y: d.y, z: d.z });
      return false;
    }
    return true;
  });
}

// a sucata solta quica e arrasta até parar
export function rolar(pista, d, dt) {
  d.vy -= 26 * dt;
  d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
  const chao = pista.superficie(d.x, d.z) + 0.35;
  if (d.y > chao) return;
  d.y = chao;
  if (d.vy < 0) d.vy = d.vy < -4 ? -d.vy * 0.42 : 0;
  const k = Math.exp(-1.7 * dt);
  d.vx *= k; d.vz *= k;
}

export function puxarCabos(m, dt) {
  m.cabos = m.cabos.filter((c) => {
    const a = m.naves.find((j) => j.id === c.de), b = m.naves.find((j) => j.id === c.para);
    if (m.tempo > c.ate || a?.estado !== 'voando' || b?.estado !== 'voando' || b.protegida > 0) return false;
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    if (d > 110) return false;
    a.vx += a.eixos.f[0] * 13 * dt; a.vz += a.eixos.f[2] * 13 * dt;
    const k = 17 * Math.min(1.5, 6 / b.massa);
    b.vx -= b.eixos.f[0] * k * dt; b.vz -= b.eixos.f[2] * k * dt;
    // o cabo também puxa de lado, e a nave fisgada entorta
    b.wy += limitar(((a.x - b.x) * b.eixos.r[0] + (a.z - b.z) * b.eixos.r[2]) / (d || 1), -1, 1) * 1.6 * dt;
    return true;
  });
}
