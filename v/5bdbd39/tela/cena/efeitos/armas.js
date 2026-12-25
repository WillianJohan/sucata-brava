// Tiros, feixes, bombas, minas e cabos: o que se vê de cada arma. Lê o mundo; não muda nada nele.
import { armaPorId } from '../../../nucleo/dados/armas.js';
import { Q } from './atlas.js';
import { C } from './clipes.js';
import { PO } from './explosoes.js';
import { rgb } from './particulas.js';
import { T } from './tipos.js';

const az = (n) => (Math.random() - 0.5) * 2 * n;
const TRACO = [11, 5, 1.2], QUENTE = rgb('#ffb060', 6), BRANCO = rgb('#fff4e0', 12);
const AZUL = rgb('#4a9cff', 6), CIANO = rgb('#cff0ff', 10), ELETRICO = [0.8, 2, 7];
const VERMELHO = [9, 0.55, 0.18], MIRA_CANHAO = [0.6, 2.4, 7], CABO = rgb('#8d8a84', 0.7);
const LUZ_MINA = [7, 0.1, 0.04];
const AMBAR = [5, 2.1, 0.1], PERIGO = [7, 0.6, 0.1];
const a = {}, b = {};

export function criarArmas(c, ex) {
  const { P, fitas, cabos, marcas, corpos } = c;
  const tiros = new Map(), cortes = new Map(), riscos = [], raios = [];
  let ultimoPlasma = { x: 1e9, z: 0, t: -9 }, quadro = 0;

  // direção do tiro vista no mundo
  const rumo = (p) => { const v = Math.hypot(p.vx, p.vy, p.vz) || 1; a.x = p.vx / v; a.y = p.vy / v; a.z = p.vz / v; return a; };

  function disparo(j, i, tipo) {
    const p = c.boca(j, i);
    if (!p || c.longe(p.x, p.z) > 180) return;
    const { x, y, z } = p, { f, r } = j.eixos, s = j.dados.encaixes[i].dir === 'tras' ? -1 : 1;
    if (tipo === 'metralhadora') {
      P.solta(T.clarao, x + f[0] * s * 0.3, y, z + f[2] * s * 0.3, j.vx, j.vy, j.vz, 0.8 + Math.random() * 0.6, 0.9, 0.7);
      const lado = j.dados.encaixes[i].z < 0 ? -1 : 1;
      P.solta(T.capsula, x - f[0] * s * 1.2, y, z - f[2] * s * 1.2, j.vx * 0.93 + r[0] * lado * 4 + az(1), 3 + Math.random() * 2, j.vz * 0.93 + r[2] * lado * 4 + az(1));
      if (Math.random() < 0.35) P.solta(T.fumoCinza, x, y, z, j.vx * 0.6, 1, j.vz * 0.6, 0.45, 0.5, 0.35);
      c.luz(x, y, z, '#ffb060', 18, 0.05);
    } else if (tipo === 'plasma') {
      P.solta(T.lampejo, x, y, z, j.vx, j.vy, j.vz, 1.8);
      P.solta(T.plasmaGas, x, y, z, j.vx * 0.8, j.vy, j.vz * 0.8, 0.7, 0.8, 0.5);
      c.luz(x, y, z, '#6aa8ff', 60, 0.12);
    } else if (tipo === 'misseis') {
      P.solta(T.clarao, x, y, z, j.vx, j.vy, j.vz, 1.8);
      for (let k = 0; k < 4; k++) P.solta(T.trilha, x - f[0] * s, y, z - f[2] * s, j.vx * 0.5 + az(5), az(3), j.vz * 0.5 + az(5), 1.2);
      c.luz(x, y, z, '#ff9440', 90, 0.2);
    } else {
      P.solta(T.clarao, x, y, z, j.vx, j.vy, j.vz, 1.8);
      P.solta(T.fumoCinza, x, y, z, j.vx * 0.6, 1.5, j.vz * 0.6, 0.6, 0.8, 0.5);
    }
  }

  function voando(m, dt) {
    quadro++;
    for (const p of m.tiros) {
      const x = p.x + (p.ex ?? 0), y = p.y, z = p.z + (p.ez ?? 0);
      let s = tiros.get(p.id);
      if (!s) {
        tiros.set(p.id, (s = { x, y, z, visto: quadro }));
        const j = m.naves.find((n) => n.id === p.dono), i = j ? j.armas.indexOf(p.tipo) : -1;
        if (i >= 0) disparo(j, i, p.tipo);
      }
      s.visto = quadro;
      if (c.longe(x, z) > 260) { s.x = x; s.y = y; s.z = z; continue; }
      const d = rumo(p);
      if (p.tipo === 'metralhadora') {
        fitas.trecho(x - d.x * 10, y - d.y * 10, z - d.z * 10, x, y, z, 0.04, 0.16, TRACO, 0, 1.2, 1.4);
      } else if (p.tipo === 'plasma') {
        // um nó de gás em brasa violeta que ferve, com descargas e o ar dobrado em volta
        P.nuvem(C.bola, x, y, z, 3, quadro * 0.55 + p.id * 3, 6, 1, 0.95, quadro * 0.21 + p.id);
        P.nuvem(C.lingua, x - d.x * 0.5, y - d.y * 0.5, z - d.z * 0.5, 1.9, quadro * 0.4 + p.id, 9, 1, 0.9, -quadro * 0.3);
        P.imediato(x, y, z, 0.4 + Math.random() * 0.25, Q.halo, CIANO, 1);
        P.calor(x, y, z, 3.2, 0.007, 0, p.id);
        for (let k = 0; k < 3; k++) fitas.trecho(x, y, z, x + az(1.4), y + az(1.4), z + az(1.4), 0.07, 0.01, ELETRICO, 0.8, 0.15, 1);
        rastro(s, x, y, z, 2.2, T.plasmaRastro, 0.3, 0, 1);
        if (c.longe(x, z) < 60) c.luz(x, y, z, '#6a78ff', 45, 0.05);
      } else if (p.tipo === 'misseis') {
        corpos.por('misseis', x, y, z, d.x, d.y, d.z, quadro * 0.25, 1.15);
        const bx = x - d.x * 0.9, by = y - d.y * 0.9, bz = z - d.z * 0.9, l = 2.2 + Math.random() * 0.8;
        c.chamas.por(bx, by, bz, -d.x * l, -d.y * l, -d.z * l, 0.32, 0.5, 1.2, p.id);
        P.imediato(bx, by, bz, 0.55, Q.halo, BRANCO, 1);
        P.calor(bx - d.x * 2, by - d.y * 2, bz - d.z * 2, 2, 0.006, 0, p.id);
        rastro(s, bx - d.x * l * 0.5, by - d.y * l * 0.5, bz - d.z * l * 0.5, [4, 2.6, 2][c.nivel], T.trilha, 0.2, 1, 1);
        if (c.longe(x, z) < 60) c.luz(bx, by, bz, '#ff9440', 50, 0.05);
      } else if (p.tipo === 'arpao') {
        corpos.por('arpao', x, y, z, d.x, d.y, d.z);
        // o cabo vem atrás desde a arma
        const j = m.naves.find((n) => n.id === p.dono), i = j ? j.armas.indexOf('arpao') : -1, q = i >= 0 ? c.boca(j, i) : null;
        if (q) linhaCabo(q.x, q.y, q.z, x - d.x, y - d.y, z - d.z, 0.6);
        rastro(s, x, y, z, 7, T.vapor, 0, 0, 0.7);
      }
    }
    for (const [id, s] of tiros) if (s.visto !== quadro) tiros.delete(id);
  }
  // solta um rastro a cada `passo` metros andados, para não depender da fluidez
  function rastro(s, x, y, z, passo, tipo, espalha, solto, escala) {
    const dx = x - s.x, dy = y - s.y, dz = z - s.z, d = Math.hypot(dx, dy, dz);
    if (d > 40) { s.x = x; s.y = y; s.z = z; return; }
    if (d < passo) return;
    const n = Math.floor(d / passo);
    for (let i = 1; i <= n; i++) P.solta(tipo, s.x + dx * i * passo / d + az(espalha), s.y + dy * i * passo / d + az(espalha), s.z + dz * i * passo / d + az(espalha), az(solto), az(solto), az(solto), escala);
    s.x += dx * n * passo / d; s.y += dy * n * passo / d; s.z += dz * n * passo / d;
  }
  function linhaCabo(ax, ay, az_, bx, by, bz, barriga) {
    let px = ax, py = ay, pz = az_, v = 0;
    for (let i = 1; i <= 12; i++) {
      const k = i / 12, x = ax + (bx - ax) * k, y = ay + (by - ay) * k - 4 * barriga * k * (1 - k), z = az_ + (bz - az_) * k;
      cabos.trecho(px, py, pz, x, y, z, 0.11, 0.11, CABO, 1, 1, 0, v);
      v += Math.hypot(x - px, y - py, z - pz); px = x; py = y; pz = z;
    }
  }

  // linha de aviso (forte 0) e laser cortando (forte 1)
  function feixes(m, t, dt) {
    for (const f of m.feixes) {
      const j = m.naves.find((n) => n.id === f.de);
      if (!j) continue;
      const p = c.boca(j, f.i), e = j.dados.encaixes[f.i], eixos = j.eixos;
      if (!p) continue;
      // o núcleo mede a partir do encaixe; o desenho sai da ponta do cano
      const x = j.x + (j.erroX ?? 0) + eixos.f[0] * e.x + eixos.u[0] * e.y + eixos.r[0] * e.z + f.dx * f.comp,
        y = j.y + eixos.f[1] * e.x + eixos.u[1] * e.y + eixos.r[1] * e.z + f.dy * f.comp,
        z = j.z + (j.erroZ ?? 0) + eixos.f[2] * e.x + eixos.u[2] * e.y + eixos.r[2] * e.z + f.dz * f.comp;
      const canhao = j.armas[f.i] === 'canhao';
      if (!f.forte) {
        const k = 0.55 + 0.45 * Math.sin(t * (canhao ? 34 : 26));
        fitas.trecho(p.x, p.y, p.z, x, y, z, 0.03, canhao ? 0.12 : 0.08, canhao ? MIRA_CANHAO : VERMELHO, 0.4 * k, 0.25 * k, 0.3);
        P.imediato(x, y, z, 0.35, Q.halo, canhao ? MIRA_CANHAO : VERMELHO, k);
        continue;
      }
      // o feixe é fino e muito forte: o halo é da câmera
      const tremor = 0.85 + Math.random() * 0.3;
      fitas.trecho(p.x, p.y, p.z, x, y, z, 0.26 * tremor, 0.22 * tremor, VERMELHO, 1.4, 1.4, 18);
      P.imediato(p.x, p.y, p.z, 0.7 * tremor, Q.clarao, VERMELHO, 1, 0, 0, 0, t * 37);
      P.imediato(p.x, p.y, p.z, 0.35, Q.halo, BRANCO, 1);
      for (let k = 1; k <= 3; k++) P.calor(p.x + (x - p.x) * k / 4, p.y + (y - p.y) * k / 4, p.z + (z - p.z) * k / 4, 1.8, 0.004, 0, k);
      let s = cortes.get(f.de * 8 + f.i);
      if (!s) cortes.set(f.de * 8 + f.i, (s = { x, y, z }));
      // passou da distância máxima: não cortou nada
      if (c.longe(x, z) > 180 || f.comp >= 108) { s.x = x; s.y = y; s.z = z; continue; }
      P.imediato(x, y, z, 1.3 * tremor, Q.clarao, QUENTE, 2, 0, 0, 0, t * 40);
      for (let k = 0; k < [2, 3, 5][c.nivel]; k++) P.solta(T.faisca, x, y, z, j.vx * 0.7 + az(14), 2 + Math.random() * 10, j.vz * 0.7 + az(14));
      if (Math.random() < dt * 30) P.solta(T.gota, x, y, z, j.vx * 0.8 + az(5), 2 + Math.random() * 4, j.vz * 0.8 + az(5));
      if (Math.random() < dt * 14) P.solta(T.fumoCinza, x, y, z, j.vx * 0.2, 2, j.vz * 0.2, 0.6, 0.6, 0.6);
      // o risco em brasa: pontos derretidos ao longo do caminho do corte
      const dx = x - s.x, dy = y - s.y, dz = z - s.z, andou = Math.hypot(dx, dy, dz);
      if (andou > 9) { s.x = x; s.y = y; s.z = z; }
      else if (andou > 0.25) {
        const n = Math.min(6, Math.ceil(andou / 0.3));
        for (let k = 1; k <= n; k++) P.solta(T.rescaldo, s.x + dx * k / n, s.y + dy * k / n, s.z + dz * k / n);
        s.x = x; s.y = y; s.z = z;
        if (y - c.pista.superficie(x, z) < 1.2) marcas.por(0, x, z, 0.8, 7);
      }
      c.luz(x, y + 0.6, z, '#ff5a28', 90, 0.09);
    }
  }

  // energia juntando na ponta da arma enquanto ela carrega
  function carregando(m, t, dt) {
    for (const j of m.naves) {
      if (j.estado !== 'voando') continue;
      for (let i = 0; i < 2; i++) {
        if (!(j.carga[i] > 0)) continue;
        const arma = armaPorId(j.armas[i]), p = c.boca(j, i);
        if (!p || c.longe(p.x, p.z) > 160) continue;
        const k = 1 - j.carga[i] / (arma.aviso || 1), { x, y, z } = p;
        if (arma.id === 'canhao') {
          P.imediato(x, y, z, 0.25 + k * 0.6, Q.halo, AZUL, 0.5 + k);
          P.calor(x, y, z, 1 + k * 2.4, 0.004 + k * 0.008, 0, 2);
          if (Math.random() < dt * 60 * k + 0.1) {
            const dx = az(1.6), dy = az(1.6), dz = az(1.6);
            fitas.trecho(x + dx, y + dy, z + dz, x + dx * 0.25, y + dy * 0.25, z + dz * 0.25, 0.01, 0.07, ELETRICO, 0, 1.3, 1.5);
          }
          if (k > 0.4) c.luz(x, y, z, '#8abfff', 40 * k, 0.05);
        } else if (arma.id === 'laser') {
          P.imediato(x, y, z, 0.2 + k * 0.5, Q.halo, VERMELHO, 0.4 + k);
        } else if (arma.id === 'pulso') {
          P.imediato(x, y, z, 0.4 + k * 0.6, Q.halo, ELETRICO, 0.5 + k * 0.5);
          arco(x, y, z, x + az(1.2), y + az(1.2), z + az(1.2), 4, 0.5, 0.05, 0.9);
        } else if (arma.id === 'misseis') P.imediato(x, y, z, 0.35, Q.halo, TRACO, Math.sin(t * 40) > 0 ? 0.8 : 0.2);
      }
    }
  }

  // raio: poligonal que treme, com galhos
  function arco(ax, ay, az_, bx, by, bz, n, torto, grosso, forca, galhos = 0) {
    let px = ax, py = ay, pz = az_;
    for (let i = 1; i <= n; i++) {
      const k = i / n, s = i < n ? torto * Math.sin(k * 3.1416) ** 0.5 : 0;
      const x = ax + (bx - ax) * k + az(s), y = ay + (by - ay) * k + az(s), z = az_ + (bz - az_) * k + az(s);
      fitas.trecho(px, py, pz, x, y, z, grosso, grosso, ELETRICO, forca * 0.7, forca * 0.7, 2.5 * forca);
      if (galhos && Math.random() < galhos && i < n) arco(x, y, z, x + az(torto * 3), y + az(torto * 2), z + az(torto * 3), 3, torto * 0.6, grosso * 0.55, forca * 0.6);
      px = x; py = y; pz = z;
    }
  }

  function efemeros(m, dt) {
    for (let i = riscos.length - 1; i >= 0; i--) {
      const r = riscos[i];
      if ((r.idade += dt) > 0.45) { riscos.splice(i, 1); continue; }
      const k = 1 - r.idade / 0.45, dx = r.x1 - r.x, dy = r.y1 - r.y, dz = r.z1 - r.z, d = Math.hypot(dx, dy, dz) || 1;
      fitas.trecho(r.x, r.y, r.z, r.x1, r.y1, r.z1, 0.08 + 0.3 * k, 0.08 + 0.3 * k, MIRA_CANHAO, k * k * k * 1.8, k * k * k * 1.8, 14 * k * k * k);
      // ar ionizado: fios que se enrolam no caminho e se abrem enquanto somem
      const hx = -dz / d, hz = dx / d, raio = 0.25 + r.idade * 2.6;
      for (let fio = 0; fio < 2; fio++) {
        let px = r.x, py = r.y, pz = r.z;
        for (let e = 1; e <= 22; e++) {
          const u = e / 22, g = e * 1.3 + fio * 3.14 + r.idade * 16, lado = Math.cos(g) * raio + az(0.25), sobe = Math.sin(g) * raio + az(0.25);
          const x = r.x + dx * u + hx * lado, y = r.y + dy * u + sobe, z = r.z + dz * u + hz * lado;
          fitas.trecho(px, py, pz, x, y, z, 0.05, 0.05, ELETRICO, k * k, k * k, k);
          px = x; py = y; pz = z;
        }
      }
      for (let e = 1; e < 8; e++) { const u = e / 8; if (d * u < 110) P.calor(r.x + dx * u, r.y + dy * u, r.z + dz * u, 3 + r.idade * 5, 0.014 * k, 0, e); }
    }
    for (let i = raios.length - 1; i >= 0; i--) {
      const r = raios[i];
      if ((r.idade += dt) > 0.36) { raios.splice(i, 1); continue; }
      const de = m.naves.find((n) => n.id === r.q), para = m.naves.find((n) => n.id === r.em);
      const o = de ? c.pos(de) : r, ox = o.x, oy = o.y + 0.5, oz = o.z;
      const d = para ? c.pos(para) : null, x = d ? d.x : r.x1, y = d ? d.y : r.y1, z = d ? d.z : r.z1;
      const k = 1 - r.idade / 0.36;
      arco(ox, oy, oz, x, y, z, 16, 0.8, 0.065, k * 1.2, 0.18);
      arco(ox, oy, oz, x, y, z, 12, 1.5, 0.025, k, 0.1);
      P.imediato(x, y, z, 1.6 * k, Q.clarao, ELETRICO, k, 0, 0, 0, r.idade * 50);
      P.calor(x, y, z, 5, 0.012 * k, 0, 3);
      c.luz(x, y + 0.5, z, '#7aa8ff', 160 * k, 0.05);
    }
  }

  function chao(m, t) {
    for (const q of m.quedas) {
      const k = Math.min(1, Math.max(0, (m.tempo - q.sai) / (q.cai - q.sai)));
      const alerta = marcas.por(2, q.x, q.z, q.raio, 1e9, `q${q.id}`);
      marcas.progresso(alerta, k);
      if (c.longe(q.x, q.z) > 220) continue;
      // o facho de aviso: o anel deitado some quando visto rente
      const pulso = 0.6 + 0.4 * Math.sin(t * (8 + 22 * k)), tom = k > 0.65 ? PERIGO : AMBAR;
      fitas.trecho(q.x, q.y - 0.6, q.z, q.x, q.y + 5, q.z, 0.45, 0.25, tom, (0.35 + 0.5 * k) * pulso, 0, 0.1);
      P.imediato(q.x, q.y - 0.4, q.z, 0.9, Q.halo, tom, (0.4 + 0.6 * k) * pulso);
      const alto = 12 + Math.hypot(q.x - q.x0, q.z - q.z0) * 0.08;
      const em = (s, o) => { o.x = q.x0 + (q.x - q.x0) * s; o.y = q.y0 + (q.y - q.y0) * s + 4 * alto * s * (1 - s); o.z = q.z0 + (q.z - q.z0) * s; };
      em(k, a); em(Math.max(0, k - 0.04), b);
      corpos.por('bomba', a.x, a.y, a.z, a.x - b.x || 0.01, a.y - b.y, a.z - b.z, t * 3, 1.9);
      P.imediato(a.x, a.y, a.z, 0.5, Q.halo, TRACO, 1);
      P.solta(T.trilha, a.x, a.y, a.z, 0, 0, 0, 0.55, 0.55, 0.5);
    }
    for (const n of m.minas) {
      if (n.tipo === 'oleo') { marcas.progresso(marcas.por(1, n.x, n.z, 4.4, 1e9, `m${n.id}`), 1); continue; }
      if (c.longe(n.x, n.z) > 220) continue;
      const y = n.y + 0.35;
      corpos.por('mina', n.x, y, n.z);
      const pisca = (t * 2.4 + n.id * 0.37) % 1 < 0.3;
      P.imediato(n.x, y + 0.55, n.z, pisca ? 2.2 : 0.5, Q.halo, LUZ_MINA, pisca ? 1 : 0.35);
      if (pisca) P.imediato(n.x, y + 0.55, n.z, 0.5, Q.brasa, LUZ_MINA, 1.6);
    }
    for (const cb of m.cabos) {
      const de = m.naves.find((n) => n.id === cb.de), para = m.naves.find((n) => n.id === cb.para);
      if (!de || !para) continue;
      const i = de.armas.indexOf('arpao'), p = (i >= 0 && c.boca(de, i)) || c.pos(de);
      const ax = p.x, ay = p.y, az_ = p.z, q = c.pos(para);
      linhaCabo(ax, ay, az_, q.x, q.y + 0.3, q.z, Math.min(2, Math.hypot(q.x - ax, q.z - az_) * 0.035));
      if (Math.random() < 0.15) P.solta(T.faisca, q.x, q.y + 0.3, q.z, para.vx * 0.8 + az(6), 2 + Math.random() * 4, para.vz * 0.8 + az(6));
    }
  }

  function faiscaria(x, y, z, n, vx, vz, tipo = T.faisca) {
    for (let i = 0; i < n; i++) P.solta(tipo, x, y, z, vx * 0.75 + az(13), 1 + Math.random() * 11, vz * 0.75 + az(13));
  }

  const eventos = {
    acerto(e, m, j) {
      const q = [0.5, 0.8, 1][c.nivel], vx = j?.vx ?? 0, vz = j?.vz ?? 0;
      if (e.arma === 'plasma') {
        ultimoPlasma = { x: e.x, z: e.z, t: m.tempo }; faiscaria(e.x, e.y, e.z, 10 * q, vx, vz, T.faiscaAzul);
        P.solta(T.lampejo, e.x, e.y, e.z, vx, 0, vz, 3);
        for (let i = 0; i < 4 * q; i++) P.solta(T.plasmaGas, e.x, e.y, e.z, vx * 0.85 + az(7), az(6), vz * 0.85 + az(7), 0.9);
        return;
      }
      if (e.arma === 'laser') {
        for (let i = 0; i < 4 * q; i++) P.solta(T.gota, e.x, e.y, e.z, vx * 0.8 + az(7), 2 + Math.random() * 6, vz * 0.8 + az(7), 1.3);
        P.solta(T.rescaldo, e.x, e.y, e.z, vx, 0, vz, 1.4, 1, 0.3);
        return;
      }
      const canhao = e.arma === 'canhao';
      faiscaria(e.x, e.y, e.z, Math.round((canhao ? 30 : 8) * q), vx, vz);
      P.solta(T.clarao, e.x, e.y, e.z, vx, 0, vz, canhao ? 4 : 1.1, 1, 0.8);
      for (let i = 0; i < (canhao ? 8 : 2) * q; i++) P.solta(canhao && i < 3 ? T.pedacoBrasa : T.estilhaco, e.x, e.y, e.z, vx * 0.7 + az(9), 3 + Math.random() * 6, vz * 0.7 + az(9), 0.8);
      P.solta(T.fumoCinza, e.x, e.y, e.z, vx * 0.5, 1.5, vz * 0.5, 0.6, 0.6, 0.4);
      if (canhao) { P.solta(T.estouro, e.x, e.y, e.z, vx * 0.7, 1, vz * 0.7, 1.1); P.solta(T.choque, e.x, e.y, e.z, vx * 0.5, 0, vz * 0.5, 0.5); c.luz(e.x, e.y + 1, e.z, '#ffa050', 300, 0.25); }
    },
    bate(e, m) {
      if (c.longe(e.x, e.z) > 180) return;
      if (e.arma === 'plasma') { ultimoPlasma = { x: e.x, z: e.z, t: m.tempo }; return; }
      const canhao = e.arma === 'canhao';
      faiscaria(e.x, e.y, e.z, canhao ? 30 : 5, 0, 0);
      const cor = PO[c.bioma];
      for (let i = 0; i < (canhao ? 9 : 2); i++) P.tinge(P.solta(T.areiaBaixa, e.x + az(0.5), e.y, e.z + az(0.5), az(5), 1 + Math.random() * 4, az(5), canhao ? 2 : 0.8), cor);
      P.solta(T.clarao, e.x, e.y, e.z, 0, 0, 0, canhao ? 5 : 0.8, 1, 0.8);
      if (canhao) c.luz(e.x, e.y + 1, e.z, '#ffa050', 300, 0.25);
    },
    canhao(e, m, j) {
      const p = (j && c.boca(j, j.armas.indexOf('canhao'))) || e;
      const r = { x: p.x, y: p.y, z: p.z, x1: e.x1, y1: e.y1, z1: e.z1, idade: 0 };
      if (riscos.length >= 4) riscos.shift();
      riscos.push(r);
      const dx = r.x1 - r.x, dy = r.y1 - r.y, dz = r.z1 - r.z, d = Math.hypot(dx, dy, dz);
      const passo = [11, 7, 5][c.nivel];
      for (let s = 3; s < Math.min(d, 150); s += passo) {
        const k = s / d;
        P.solta(T.ionizado, r.x + dx * k, r.y + dy * k, r.z + dz * k, az(2), az(2), az(2), 0.8 + k * 0.6, 1 - k * 0.4);
      }
      const vx = j?.vx ?? 0, vz = j?.vz ?? 0;
      P.solta(T.lampejo, r.x, r.y, r.z, vx, 0, vz, 5);
      P.solta(T.choque, r.x, r.y, r.z, vx * 0.6, 0, vz * 0.6, 0.55);
      faiscaria(r.x, r.y, r.z, 14, vx, vz, T.faiscaAzul);
      c.luz(r.x, r.y, r.z, '#8abfff', 600, 0.3);
      if (j === c.eu) c.palco.tremer(0.55); else c.tremor(e.x1, e.z1, 0.5, 30);
    },
    pulso(e) {
      if (raios.length >= 6) raios.shift();
      raios.push({ q: e.q, em: e.em, x: e.x, y: e.y, z: e.z, x1: e.x1, y1: e.y1, z1: e.z1, idade: 0 });
      faiscaria(e.x1, e.y1, e.z1, e.em ? 14 : 4, 0, 0, T.faiscaAzul);
      c.luz(e.x1, e.y1, e.z1, '#7aa8ff', 300, 0.3);
    },
  };

  return {
    eventos,
    // o boom do plasma é azul
    plasmaEm: (e, m) => m.tempo - ultimoPlasma.t < 0.2 && Math.hypot(e.x - ultimoPlasma.x, e.z - ultimoPlasma.z) < 3,
    atualizar(m, dt, t) { voando(m, dt); feixes(m, t, dt); carregando(m, t, dt); efemeros(m, dt); chao(m, t); },
    limpar() { tiros.clear(); cortes.clear(); riscos.length = raios.length = 0; },
  };
}
