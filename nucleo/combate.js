// Tiros, bombas, óleo e perks. Só quem manda na simulação roda isto; o convidado recebe pronto.
import { empurrar, explodir, ferir, intocavel, limitar, pecaNoPonto, soldar, temPeca } from './avaria.js';
import { armaPorId } from './dados/armas.js';

const ALTO = 1.5; // os tiros correm a esta altura do chão

export const armaPronta = (j, i) => j.estado === 'voando' && j.recarga[i] <= 0 && armaPresa(j, i);
export const armaPresa = (j, i) => { const e = j.dados.encaixes[i]; return !e.peca || temPeca(j, e.peca); };

// quem este encaixe acertaria agora: o mais centrado e perto dentro do cone
export function mirar(m, j, i) {
  const e = j.dados.encaixes[i], arma = armaPorId(j.armas[i]);
  const { f } = j.eixos;
  const h = Math.hypot(f[0], f[2]) || 1;
  const s = e.dir === 'tras' ? -1 : 1;
  const fx = s * f[0] / h, fz = s * f[2] / h;
  const alcance = e.dir === 'torre' ? Math.min(75, arma.alcance) : arma.alcance;
  let melhor = null, nota = Infinity;
  for (const o of m.naves) {
    if (o === j || o.estado !== 'voando' || o.protegida > 0 || o.chegada) continue;
    const dx = o.x - j.x, dz = o.z - j.z, d = Math.hypot(dx, dz);
    if (d > alcance || d < 1) continue;
    const ang = Math.acos(limitar((dx * fx + dz * fz) / d, -1, 1));
    if (e.dir !== 'torre' && ang > arma.cone) continue;
    const v = d / alcance + ang * (e.dir === 'torre' ? 0.4 : 2);
    if (v < nota) { nota = v; melhor = o; }
  }
  return melhor;
}

function boca(j, e) {
  const { f, u, r } = j.eixos;
  return [0, 1, 2].map((k) => [j.x, j.y, j.z][k] + f[k] * e.x + u[k] * e.y + r[k] * e.z);
}
// direção do tiro: no alvo, contando com o caminho que ele ainda anda
function direcao(m, j, e, arma, alvo, p) {
  const { f } = j.eixos;
  const s = e.dir === 'tras' ? -1 : 1;
  let dx = f[0] * s, dz = f[2] * s;
  if (alvo) {
    const t = Math.hypot(alvo.x - p[0], alvo.z - p[2]) / arma.rapidez;
    dx = alvo.x + (alvo.vx - j.vx) * t - p[0]; dz = alvo.z + (alvo.vz - j.vz) * t - p[2];
  }
  const h = Math.hypot(dx, dz) || 1;
  return [dx / h, dz / h];
}
function lancar(m, j, e, arma, p, dx, dz, extra = {}) {
  const fator = (e.dir === 'torre' ? 0.68 : 1) * (j.robo ? 0.8 : 1);
  m.tiros.push({ id: m.proximo++, tipo: arma.id, dono: j.id, x: p[0], y: p[1], z: p[2], vx: j.vx + dx * arma.rapidez, vz: j.vz + dz * arma.rapidez, ate: m.tempo + arma.vida, dano: arma.dano * fator, alvo: 0, ...extra });
}

function atirar(m, j, i) {
  const e = j.dados.encaixes[i], arma = armaPorId(j.armas[i]);
  const alvo = mirar(m, j, i);
  const p = boca(j, e);
  j.recarga[i] = j.recargaMax[i] = arma.recarga * e.recarga;
  m.eventos.push({ t: 'tiro', q: j.id, i, arma: arma.id, x: p[0], y: p[1], z: p[2] });
  if (arma.id === 'rebitadora') { j.rajada[i] = arma.tiros; j.rajadaEm[i] = 0; return; }
  const [dx, dz] = direcao(m, j, e, arma, alvo, p);
  if (arma.id === 'bacamarte') {
    for (let k = -4; k <= 4; k++) { const a = k * 0.035; lancar(m, j, e, arma, p, dx * Math.cos(a) - dz * Math.sin(a), dx * Math.sin(a) + dz * Math.cos(a)); }
    empurrar(j, p[0], p[1], p[2], -dx * 1.5, 0, -dz * 1.5); // o coice
  } else if (arma.id === 'arco') {
    if (alvo && !intocavel(m, alvo)) {
      ferir(m, alvo, pecaNoPonto(alvo, p[0], p[1], p[2]), arma.dano, j.id);
      if (!alvo.escudo && !alvo.imune) { alvo.fraca = 0.9; alvo.imune = 4; }
      m.eventos.push({ t: 'arco', q: j.id, em: alvo.id, x: p[0], y: p[1], z: p[2] });
    } else m.eventos.push({ t: 'arco', q: j.id, em: 0, x: p[0], y: p[1], z: p[2], dx, dz });
  } else lancar(m, j, e, arma, p, dx, dz, { alvo: alvo?.id ?? 0, quiques: 6, cortes: 0 });
}

export function acionar(m, j, dt) {
  for (let i = 0; i < j.armas.length; i++) {
    j.recarga[i] = Math.max(0, j.recarga[i] - dt);
    if (j.rajada[i] > 0) {
      if (!armaPresa(j, i)) j.rajada[i] = 0;
      else if ((j.rajadaEm[i] -= dt) <= 0) {
        const e = j.dados.encaixes[i], arma = armaPorId(j.armas[i]);
        const p = boca(j, e);
        const [dx, dz] = direcao(m, j, e, arma, mirar(m, j, i), p);
        lancar(m, j, e, arma, p, dx, dz);
        j.rajada[i]--; j.rajadaEm[i] = arma.cada;
      }
    }
    const pede = i ? j.entrada.b || j.toque.b : j.entrada.a || j.toque.a;
    if (pede && armaPronta(j, i)) atirar(m, j, i);
  }
  if ((j.toque.p || (j.entrada.p && !j.segurava)) && j.perk) usarPerk(m, j);
  j.segurava = j.entrada.p;
  j.toque.a = j.toque.b = j.toque.p = false;
}

function usarPerk(m, j) {
  const { f } = j.eixos;
  const tras = (d, lado = 0) => {
    const x = j.x - f[0] * d - f[2] * lado, z = j.z - f[2] * d + f[0] * lado;
    return { id: m.proximo++, dono: j.id, x, y: m.pista.chao(x, z), z };
  };
  const perk = j.perk;
  j.perk = '';
  if (perk === 'nitro') j.turbo = Math.max(j.turbo, 2);
  else if (perk === 'bomba') m.minas.push({ ...tras(5), tipo: 'bomba', arma: m.tempo + 0.4, ate: m.tempo + 40 });
  else if (perk === 'oleo') for (let i = 0; i < 3; i++) m.minas.push({ ...tras(6 + i * 7, (i % 2 ? 3 : -3) * (i > 0)), tipo: 'oleo', arma: m.tempo + 0.3, ate: m.tempo + 25 });
  else if (perk === 'escudo') j.escudo = 3;
  else if (perk === 'solda') soldar(m, j, true);
  else if (perk === 'pulso') {
    for (const o of m.naves) {
      if (o === j || intocavel(m, o)) continue;
      const dx = o.x - j.x, dz = o.z - j.z, d = Math.hypot(dx, dz) || 1;
      if (d > 26) continue;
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
export function estouro(m, x, y, z, raio, dano, autor, menos = 0) {
  m.eventos.push({ t: 'boom', x, y, z, raio });
  for (const o of m.naves) {
    if (o.id === menos || intocavel(m, o)) continue;
    const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, o.y - y, dz);
    if (d > raio + 1.5) continue;
    const k = 1 - 0.6 * d / (raio + 1.5);
    const i = pecaNoPonto(o, x, y, z);
    if (!o.escudo) empurrar(o, x + dx * 0.4, o.y - 0.4, z + dz * 0.4, dx / (d || 1) * 9 * k, 6 * k, dz / (d || 1) * 9 * k);
    ferir(m, o, i, dano * k, autor);
  }
}

export function moverTiros(m, dt) {
  const { pista } = m;
  const ficam = [];
  for (const t of m.tiros) {
    if (m.tempo > t.ate) { if (t.tipo === 'missil') estouro(m, t.x, t.y, t.z, 4, t.dano * 0.5, t.dono); continue; }
    guiar(m, t, dt);
    const px = t.x, pz = t.z;
    andar(m, t, dt);
    if (m.espelho) { ficam.push(t); continue; }
    let some = false;
    // parede
    if (pista.parede(t.x, t.z) > -0.3) {
      if (t.tipo === 'serra' && t.quiques-- > 0) {
        let nx = pista.parede(t.x + 2, t.z) - pista.parede(t.x - 2, t.z), nz = pista.parede(t.x, t.z + 2) - pista.parede(t.x, t.z - 2);
        const h = Math.hypot(nx, nz) || 1; nx /= h; nz /= h;
        const vn = t.vx * nx + t.vz * nz;
        if (vn > 0) { t.vx -= 2 * vn * nx; t.vz -= 2 * vn * nz; }
        t.x = px; t.z = pz; t.livre = 1; // depois de quicar, corta até quem lançou
        m.eventos.push({ t: 'raspa', q: 0, x: t.x, y: t.y, z: t.z, f: 0.4 });
      } else { some = true; m.eventos.push({ t: 'bate', x: px, y: t.y, z: pz, arma: t.tipo }); if (t.tipo === 'missil') estouro(m, px, t.y, pz, 4, t.dano * 0.5, t.dono); }
    }
    for (const o of pista.obstaculos) {
      if (some || Math.abs(o.x - t.x) > 9 || Math.abs(o.z - t.z) > 9 || m.barris[o.id] > m.tempo) continue;
      if (doSegmento(o.x, o.z, px, pz, t.x, t.z) > o.raio + 0.4) continue;
      some = true;
      if (o.tipo === 'barril') m.estourar.push([o.id, 0, t.dono]);
      m.eventos.push({ t: 'bate', x: t.x, y: t.y, z: t.z, arma: t.tipo });
    }
    for (const j of m.naves) {
      if (some) break;
      if (j.estado !== 'voando' || j.protegida > 0 || j.chegada || (j.id === t.dono && !t.livre) || t.cortou === j.id) continue;
      if (Math.abs(j.y - t.y) > 3.2 || doSegmento(j.x, j.z, px, pz, t.x, t.z) > (t.tipo === 'missil' ? 2.6 : 2.3)) continue;
      some = acertar(m, t, j, px, pz);
    }
    if (!some) ficam.push(t);
  }
  m.tiros = ficam;
}

// o míssil vira para o alvo até um limite: curva fechada na hora certa despista
export function guiar(m, t, dt) {
  if (t.tipo !== 'missil') return;
  const alvo = m.naves.find((o) => o.id === t.alvo);
  const v = Math.min(112, Math.hypot(t.vx, t.vz) + 40 * dt);
  let rumo = Math.atan2(t.vz, t.vx);
  let quer = null;
  const q = m.pista.localizar(t.x, t.z, guia);
  if (alvo?.estado === 'voando') {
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
  rumo += limitar(e, -2.1 * dt, 2.1 * dt);
  t.vx = Math.cos(rumo) * v; t.vz = Math.sin(rumo) * v;
}
const guia = {}, guia2 = {};

export function andar(m, t, dt) {
  t.x += t.vx * dt; t.z += t.vz * dt;
  const chao = m.pista.chao(t.x, t.z) + ALTO;
  if (chao > t.y - 8) t.y += limitar((chao - t.y) * 12 * dt, -14 * dt, 60 * dt); // sobre o abismo, segue reto
}

const doSegmento = (x, z, ax, az, bx, bz) => {
  const dx = bx - ax, dz = bz - az;
  const t = limitar(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(ax + dx * t - x, az + dz * t - z);
};

function acertar(m, t, j, px, pz) {
  const arma = armaPorId(t.tipo);
  const v = Math.hypot(t.vx - j.vx, t.vz - j.vz) || 1;
  const dx = (t.vx - j.vx) / v, dz = (t.vz - j.vz) / v;
  // ponto de contato: onde o tiro cruza a nave
  const longe = Math.max(0, (j.x - px) * dx + (j.z - pz) * dz - 1.6);
  const x = px + dx * longe, z = pz + dz * longe;
  m.eventos.push({ t: 'acerto', q: j.id, a: t.dono, x, y: t.y, z, arma: t.tipo });
  if (t.tipo === 'missil') { estouro(m, x, t.y, z, 4.5, t.dano, t.dono); return true; }
  if (!j.escudo && !intocavel(m, j)) empurrar(j, x, t.y, z, dx * arma.impulso, 0.4, dz * arma.impulso);
  let i = pecaNoPonto(j, x, t.y, z);
  if (t.tipo === 'serra') i = j.vida[0] > 0 && (i === 0 || i === 2 || j.vida[1] <= 0) ? 0 : j.vida[1] > 0 ? 1 : i;
  ferir(m, j, i, t.dano, t.dono);
  if (t.tipo === 'arpao' && !j.escudo && j.estado === 'voando') {
    const dono = m.naves.find((o) => o.id === t.dono);
    if (dono) m.cabos.push({ id: m.proximo++, de: dono.id, para: j.id, ate: m.tempo + 1.7 });
  }
  if (t.tipo === 'serra' && ++t.cortes < 3) { t.cortou = j.id; return false; }
  return true;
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
    if (j && !intocavel(m, j)) { if (j.escudo > 0) j.escudo = 0.01; else explodir(m, j, 'barril'); }
  }
  // bombas e óleo
  m.minas = m.minas.filter((b) => {
    if (m.tempo > b.ate) return false;
    if (m.tempo < b.arma) return true;
    for (const j of m.naves) {
      if (intocavel(m, j) || Math.hypot(j.x - b.x, j.z - b.z) > (b.tipo === 'oleo' ? 4.2 : 3.6) || Math.abs(j.y - b.y) > 5) continue;
      if (b.tipo === 'oleo') { if (!(j.escudo > 0) && !(j.escorrega > 0)) { j.escorrega = 1.3; m.eventos.push({ t: 'escorrega', q: j.id }); } continue; }
      estouro(m, b.x, b.y + 0.4, b.z, 8, 58, b.dono);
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
  const chao = pista.chao(d.x, d.z) + 0.35;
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
