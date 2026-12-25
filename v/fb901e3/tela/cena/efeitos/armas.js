// O que se vê de cada arma: clarão de cano, tiro, feixe, raio, bomba caindo, mina, cabo e o ralo. Lê o mundo; não
// muda nada nele. O elemento pinta o miolo do tiro; a raridade pinta o rastro, e a lendária sai mais grossa.
import { RARIDADES, armaPorId } from '../../../nucleo/dados/armas.js';
import { CEL } from './atlas.js';
import { T, TINTAS, par, rgb } from './bolotas.js';
import { MARCA } from './chao.js';
import { ELEM, PO } from './explosoes.js';

const az = (n) => (Math.random() - 0.5) * 2 * n;
// sorteio que se repete: o raio treme aos pulos, como desenho animado
const sorte = (n) => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s) - 0.5; };
const BASE = { metralhadora: TINTAS.ouro, laser: TINTAS.brasa, plasma: TINTAS.verde, misseis: TINTAS.brasa, canhao: TINTAS.azul, morteiro: TINTAS.brasa, arpao: TINTAS.metal, pulso: TINTAS.raio, serra: TINTAS.metal, galinha: TINTAS.pena, geladeira: TINTAS.gelo, ralo: TINTAS.roxo, cuspe: TINTAS.fogo };
const RARO = RARIDADES.map((r) => [rgb(r.cor), rgb(r.cor)]);
const CABO = par('#d8c8a0', '#8a6a4a'), MIRA = par('#ffd0c0', '#ff2418'), MIRA_AZUL = par('#dff8ff', '#2a8cff'), FACHO = par('#fff6c0', '#ff6a10');
const a = {};
const TIPO_QUEDA = { morteiro: MARCA.morteiro, garra: MARCA.garra, pixel: MARCA.pixel, lava: MARCA.lava };

export function criarArmas(c, ex) {
  const { P, fitas, marcas, corpos } = c;
  const tiros = new Map();
  const clarões = Array.from({ length: 12 }, () => ({ resta: 0, j: 0, i: 0, tipo: '', x: 0, y: 0, z: 0 }));
  const riscos = Array.from({ length: 4 }, () => ({ idade: 9, x: 0, y: 0, z: 0, x1: 0, y1: 0, z1: 0, cor: TINTAS.azul }));
  const raios = Array.from({ length: 6 }, () => ({ idade: 9, q: 0, em: 0, x: 0, y: 0, z: 0, x1: 0, y1: 0, z1: 0 }));
  // as últimas quedas vistas: quando o estouro chega, o mundo já tirou a bomba
  const quedas = Array.from({ length: 16 }, () => ({ x: 1e9, z: 0, tipo: '', t: -9 }));
  const faixas = new Map();
  let quadro = 0, vezClarao = 0, vezRisco = 0, vezRaio = 0, vezQueda = 0, galinha = { x: 1e9, z: 0, t: -9 };

  // [miolo, borda] de uma faixa: elemento (ou a cor da arma) no miolo, raridade na borda
  function faixa(tipo, elem, raro) {
    const base = ELEM[elem] ?? BASE[tipo] ?? TINTAS.ouro;
    let porRaro = faixas.get(base);
    if (!porRaro) faixas.set(base, (porRaro = RARO.map((r, i) => [base[0], i ? r[0] : base[1]])));
    return porRaro[raro] ?? porRaro[0];
  }
  const naveDe = (m, id) => { for (const n of m.naves) if (n.id === id) return n; return null; };
  const faiscaria = (x, y, z, n, vx = 0, vz = 0, cor = null) => { for (let i = 0; i < n; i++) P.solta(T.faisca, x, y, z, vx * 0.75 + az(13), 1 + Math.random() * 11, vz * 0.75 + az(13), 1, cor); };

  function disparo(j, i, tipo) {
    const p = c.boca(j, i);
    if (!p || c.longe(p.x, p.z) > 140) return;
    let s = null;
    for (const k of clarões) if (k.resta > 0 && k.j === j.id && k.i === i) { s = k; break; }
    s ??= clarões[vezClarao = (vezClarao + 1) % clarões.length];
    s.resta = 0.09; s.j = j.id; s.i = i; s.tipo = tipo;
    const { x, y, z } = p, { f, r } = j.eixos, dir = j.dados.encaixes[i].dir === 'tras' ? -1 : 1;
    if (tipo === 'metralhadora') {
      const lado = j.dados.encaixes[i].z < 0 ? -1 : 1;
      P.solta(T.lasca, x - f[0] * dir * 1.2, y, z - f[2] * dir * 1.2, j.vx * 0.93 + r[0] * lado * 5 + az(1), 4 + Math.random() * 2, j.vz * 0.93 + r[2] * lado * 5 + az(1), 0.55, TINTAS.ouro);
    } else if (tipo === 'misseis' || tipo === 'morteiro') {
      for (let k = 0; k < 3; k++) P.solta(T.fumoClaro, x - f[0] * dir, y, z - f[2] * dir, j.vx * 0.55 + az(5), az(3) + 1, j.vz * 0.55 + az(5), 0.8);
    } else if (tipo === 'geladeira') {
      for (let k = 0; k < 4; k++) P.solta(T.fumoClaro, x, y, z, j.vx * 0.9 + f[0] * dir * 16 + az(6), az(4), j.vz * 0.9 + f[2] * dir * 16 + az(6), 0.9, TINTAS.gelo);
    } else if (tipo === 'galinha') {
      for (let k = 0; k < 5; k++) P.solta(T.pena, x, y, z, j.vx * 0.7 + az(6), 2 + az(4), j.vz * 0.7 + az(6));
      c.palavra('CÓÓÓ!', x, y + 1.5, z, 0.8);
    } else if (tipo === 'plasma' || tipo === 'ralo') {
      for (let k = 0; k < 4; k++) P.solta(T.bolha, x, y, z, j.vx * 0.9 + az(5), az(5), j.vz * 0.9 + az(5), 0.8, tipo === 'ralo' ? TINTAS.roxo : null);
    }
  }

  function clarao(m, dt, t) {
    for (const s of clarões) {
      if (s.resta <= 0) continue;
      s.resta -= dt;
      const j = naveDe(m, s.j), p = j && c.boca(j, s.i);
      if (!p) continue;
      const e = j.dados.encaixes[s.i], dir = e.dir === 'tras' ? -1 : 1, { f } = j.eixos, raro = j.raro[s.i];
      const tam = (s.tipo === 'metralhadora' ? 0.8 + 0.35 * (Math.floor(t * 30) % 2) : s.tipo === 'canhao' ? 2.6 : 1.6) * (raro > 3 ? 1.35 : 1);
      const l = tam * 0.9, x = p.x + f[0] * dir * tam * 0.3, y = p.y, z = p.z + f[2] * dir * tam * 0.3;
      const cor = ELEM[j.elem[s.i]] ?? (s.tipo === 'metralhadora' || s.tipo === 'misseis' || s.tipo === 'morteiro' || s.tipo === 'serra' || s.tipo === 'arpao' ? TINTAS.brasa : BASE[s.tipo]);
      P.miudo(CEL.cano, x, y, z, tam, cor, 0, 0.3, f[0] * dir * l, f[1] * dir * l, f[2] * dir * l);
      // de trás o clarão deitado some: uma estrela virada para a câmera
      P.miudo(CEL.estrela, p.x, p.y + 0.1, p.z, tam * 0.75, cor, Math.floor(t * 20) * 1.3, 0.35);
    }
  }

  // solta um rastro a cada `passo` metros andados, para não depender da fluidez
  function rastro(s, x, y, z, passo, tipo, espalha, escala, cor = null) {
    const dx = x - s.x, dy = y - s.y, dz = z - s.z, d = Math.hypot(dx, dy, dz);
    if (d > 40) { s.x = x; s.y = y; s.z = z; return; }
    if (d < passo) return;
    const n = Math.floor(d / passo);
    for (let i = 1; i <= n; i++) P.solta(tipo, s.x + dx * i * passo / d + az(espalha), s.y + dy * i * passo / d + az(espalha), s.z + dz * i * passo / d + az(espalha), az(1), az(1), az(1), escala, cor);
    s.x += dx * n * passo / d; s.y += dy * n * passo / d; s.z += dz * n * passo / d;
  }
  function linhaCabo(ax, ay, az_, bx, by, bz, barriga) {
    let px = ax, py = ay, pz = az_;
    for (let i = 1; i <= 8; i++) {
      const k = i / 8, x = ax + (bx - ax) * k, y = ay + (by - ay) * k - 4 * barriga * k * (1 - k), z = az_ + (bz - az_) * k;
      fitas.trecho(px, py, pz, x, y, z, 0.16, 0.16, CABO, 0.08);
      px = x; py = y; pz = z;
    }
  }

  const sumiu = (s, id) => { if (s.visto !== quadro) tiros.delete(id); };

  function voando(m, t) {
    quadro++;
    for (const p of m.tiros) {
      const x = p.x + (p.ex ?? 0), y = p.y, z = p.z + (p.ez ?? 0);
      let s = tiros.get(p.id);
      if (!s) {
        tiros.set(p.id, (s = { x, y, z, visto: quadro }));
        const j = naveDe(m, p.dono), i = j ? j.armas.indexOf(p.tipo) : -1;
        if (i >= 0) disparo(j, i, p.tipo);
      }
      s.visto = quadro;
      if (p.tipo === 'galinha') { galinha.x = x; galinha.z = z; galinha.t = m.tempo; }
      if (c.longe(x, z) > 220) { s.x = x; s.y = y; s.z = z; continue; }
      const v = Math.hypot(p.vx, p.vy, p.vz) || 1, dx = p.vx / v, dy = p.vy / v, dz = p.vz / v;
      const elem = p.elem ?? '', raro = p.raro ?? 0, lenda = raro > 3, g = lenda ? 1.35 : 1;
      const cor = ELEM[elem] ?? BASE[p.tipo] ?? TINTAS.ouro, f = faixa(p.tipo, elem, raro);
      // o rastro da raridade; a traçante já é ela mesma um rastro
      if (raro && p.tipo !== 'metralhadora') fitas.trecho(x - dx * (lenda ? 7 : 3.5), y - dy * (lenda ? 7 : 3.5), z - dz * (lenda ? 7 : 3.5), x - dx * 0.6, y - dy * 0.6, z - dz * 0.6, 0.02, lenda ? 0.6 : 0.28, f, 0.05);
      if (lenda && quadro % 4 === 0) P.solta(T.brilho, x + az(0.6), y + az(0.6), z + az(0.6), 0, 0, 0, 0.8, RARO[raro]);
      const giro = p.id * 1.7;
      switch (p.tipo) {
        case 'metralhadora':
          fitas.trecho(x - dx * 6 * g, y - dy * 6 * g, z - dz * 6 * g, x, y, z, 0.05, 0.45 * g, f, 0.08);
          break;
        case 'plasma': {
          const pulsa = Math.floor(t * 14 + p.id) % 2;
          for (let i = 3; i > 0; i--) P.miudo(CEL.ponto, x - dx * i * 1.05, y - dy * i * 1.05 - i * 0.08 + sorte(Math.floor(t * 12) + i) * 0.4, z - dz * i * 1.05, (1.1 - i * 0.24) * g, cor);
          P.miudo(CEL.bolha, x, y, z, (2.1 + pulsa * 0.25) * g, cor, giro + t * 3);
          if (quadro % 5 === 0) P.solta(T.gota, x, y, z, p.vx * 0.5 + az(3), -1, p.vz * 0.5 + az(3), 1, cor);
          break;
        }
        case 'cuspe':
          P.miudo(CEL.fogo, x - dx * 1.3, y - dy * 1.3, z - dz * 1.3, 2.2, TINTAS.fogo, t * 9 + giro);
          P.miudo(CEL.bolha, x, y, z, 2.3, TINTAS.brasa, t * 4 + giro);
          rastro(s, x, y, z, 5, T.fumo, 0.3, 0.45);
          break;
        case 'misseis': {
          corpos.por('foguete', x, y, z, dx, dy, dz, t * 12 + giro, 1.8 * g);
          const l = 1.1 + 0.5 * (Math.floor(t * 20 + p.id) % 2);
          P.miudo(CEL.chama, x - dx * 1.4 * g, y - dy * 1.4 * g, z - dz * 1.4 * g, 1.05 * g, cor, 0, 0, -dx * l, -dy * l, -dz * l);
          rastro(s, x - dx * 2.2, y - dy * 2.2, z - dz * 2.2, [6, 4, 3.2][c.nivel], T.fumoClaro, 0.2, 0.75);
          break;
        }
        case 'arpao': {
          corpos.por('arpao', x, y, z, dx, dy, dz, t * 6, 1.2 * g);
          const j = naveDe(m, p.dono), i = j ? j.armas.indexOf('arpao') : -1, q = i >= 0 ? c.boca(j, i) : null;
          if (q) linhaCabo(q.x, q.y, q.z, x - dx, y - dy, z - dz, 0.6);
          break;
        }
        case 'serra':
          corpos.por('serra', x, y, z, dx, 0, dz, t * 24 + giro, 1.4 * g);
          P.miudo(CEL.aro, x, y, z, 2.9 * g, cor, t * 17);
          if (raro || elem) P.miudo(CEL.brilho, x + Math.cos(t * 24) * 1.2, y + Math.sin(t * 24) * 1.2, z, 0.8, cor);
          break;
        case 'galinha': {
          const corre = t * 17 + p.id, sobe = Math.abs(Math.sin(corre)) * 0.45, k = 2.4 * g;
          corpos.por('galinha', x, y + sobe, z, dx, 0, dz, Math.sin(corre) * 0.22, k, null, Math.sin(corre * 2) * 0.18);
          if (elem) P.miudo(CEL.fogo, x - dx * 1.4, y + 0.3, z - dz * 1.4, 1.2, cor, t * 11);
          rastro(s, x, y, z, 4.5, T.pena, 0.4, 0.85);
          break;
        }
        case 'geladeira':
          corpos.por('gelo', x, y, z, dx, dy, dz, t * 9 + giro, 1.3 * g);
          if ((p.id + quadro) % 7 === 0) P.solta(T.fumoClaro, x, y, z, p.vx * 0.2, 0, p.vz * 0.2, 0.6, TINTAS.gelo);
          break;
        case 'ralo':
          P.miudo(CEL.espiral, x, y, z, 2.8 * g, cor, t * 14);
          P.miudo(CEL.ponto, x, y, z, 0.9, TINTAS.fumo, 0, 0.2);
          rastro(s, x, y, z, 5, T.bolha, 0.5, 1.2, TINTAS.roxo);
          break;
      }
    }
    tiros.forEach(sumiu);
  }

  // linha de aviso (forte 0) e o Maçarico cortando (forte 1)
  function feixes(m, t, dt) {
    for (const f of m.feixes) {
      const j = naveDe(m, f.de);
      if (!j) continue;
      const p = c.boca(j, f.i), e = j.dados.encaixes[f.i], eixos = j.eixos;
      if (!p) continue;
      // o núcleo mede a partir do encaixe; o desenho sai da ponta do cano
      const x = j.x + (j.erroX ?? 0) + eixos.f[0] * e.x + eixos.u[0] * e.y + eixos.r[0] * e.z + f.dx * f.comp,
        y = j.y + eixos.f[1] * e.x + eixos.u[1] * e.y + eixos.r[1] * e.z + f.dy * f.comp,
        z = j.z + (j.erroZ ?? 0) + eixos.f[2] * e.x + eixos.u[2] * e.y + eixos.r[2] * e.z + f.dz * f.comp;
      const ax = p.x, ay = p.y, az_ = p.z, d = Math.hypot(x - ax, y - ay, z - az_) || 1, ux = (x - ax) / d, uy = (y - ay) / d, uz = (z - az_) / d;
      const canhao = j.armas[f.i] === 'canhao';
      if (!f.forte) {
        // tracejado que anda na direção de quem vai levar
        const anda = (t * 26) % 6, cor = canhao ? MIRA_AZUL : MIRA;
        for (let s = anda; s < Math.min(d, 90); s += 6) fitas.trecho(ax + ux * s, ay + uy * s, az_ + uz * s, ax + ux * (s + 2.6), ay + uy * (s + 2.6), az_ + uz * (s + 2.6), 0.14, 0.14, cor, 0.05);
        P.miudo(CEL.aro, x, y, z, 2.2, cor, 0);
        continue;
      }
      const raro = j.raro[f.i], cores = faixa('laser', j.elem[f.i] || 'fogo', raro), pulo = Math.floor(t * 18), g = raro > 3 ? 1.45 : 1;
      const l = (0.5 + 0.16 * (pulo % 2)) * g;
      fitas.trecho(ax, ay, az_, x, y, z, l * 0.7, l, cores, 0.1);
      // labaredas presas ao feixe, correndo para a ponta
      for (let s = 2.5 + (t * 30) % 6, i = 0; s < d - 2 && i < 9; s += 6, i++) {
        P.miudo(CEL.fogo, ax + ux * s, ay + uy * s + sorte(pulo + i) * 0.5, az_ + uz * s, (1.15 + sorte(pulo * 3 + i) * 0.6) * g, ELEM[j.elem[f.i]] ?? TINTAS.fogo, pulo + i * 2);
      }
      P.miudo(CEL.estrela, ax, ay, az_, 1.3 * g, ELEM[j.elem[f.i]] ?? TINTAS.brasa, pulo * 1.1, 0.4);
      // passou da distância máxima: não cortou nada
      if (c.longe(x, z) > 160 || f.comp >= 108) continue;
      P.grande(CEL.estrela, x, y, z, (3.1 + 0.7 * (pulo % 2)) * g, TINTAS.ouro, pulo * 0.8, 1);
      P.grande(CEL.fogo, x, y, z, 2.2 * g, ELEM[j.elem[f.i]] ?? TINTAS.fogo, -pulo * 1.3, 0.6);
      if (Math.random() < dt * 30) faiscaria(x, y, z, 2, j.vx * 0.7, j.vz * 0.7);
      if (Math.random() < dt * 9) {
        P.solta(T.fumo, x, y + 0.5, z, j.vx * 0.2, 2, j.vz * 0.2, 0.45);
        if (y - c.pista.superficie(x, z, y) < 1.5) marcas.por(MARCA.queimado, x, z, 1.1, 5);
      }
    }
  }

  // energia juntando na ponta da arma enquanto ela carrega
  function carregando(m, t) {
    for (const j of m.naves) {
      if (j.estado !== 'voando') continue;
      for (let i = 0; i < 2; i++) {
        if (!(j.carga[i] > 0)) continue;
        const arma = armaPorId(j.armas[i]), p = c.boca(j, i);
        if (!p || c.longe(p.x, p.z) > 120 || arma.id === 'morteiro') continue;
        const k = 1 - j.carga[i] / (arma.aviso || 1), { x, y, z } = p, cor = ELEM[j.elem[i]] ?? BASE[arma.id], pulo = Math.floor(t * 16);
        P.miudo(CEL.ponto, x, y, z, 0.35 + k * 0.8, cor, 0, 0.3);
        P.miudo(CEL.aro, x, y, z, 0.6 + (1 - (t * 3.2) % 1) * 2.2, cor);
        for (let s = 0; s < 3; s++) {
          const g = pulo * 2.4 + s * 2.1, r = 1.5 - k * 0.5;
          P.miudo(arma.id === 'pulso' ? CEL.zap : CEL.risco, x + Math.cos(g) * r, y + Math.sin(g) * r, z, 0.5 + k * 0.3, cor, arma.id === 'pulso' ? sorte(g) : g + Math.PI, 0.3);
        }
      }
    }
  }

  // zigue-zague de `a` até `b`, sorteado de novo 16 vezes por segundo
  function zigue(ax, ay, az_, bx, by, bz, n, torto, grosso, cor, semente) {
    let px = ax, py = ay, pz = az_;
    for (let i = 1; i <= n; i++) {
      const k = i / n, s = i < n ? torto * (i % 2 ? 1 : -1) : 0;
      const x = ax + (bx - ax) * k + sorte(semente + i) * s * 2, y = ay + (by - ay) * k + s * (0.5 + sorte(semente + i * 7)), z = az_ + (bz - az_) * k + sorte(semente + i * 13) * s * 2;
      fitas.trecho(px, py, pz, x, y, z, grosso, grosso, cor, 0.09);
      px = x; py = y; pz = z;
    }
  }

  function efemeros(m, dt, t) {
    for (const r of riscos) {
      if ((r.idade += dt) > 0.55) continue;
      const k = 1 - r.idade / 0.55, dx = r.x1 - r.x, dy = r.y1 - r.y, dz = r.z1 - r.z, d = Math.hypot(dx, dy, dz) || 1;
      // o risco reto fica um instante e afina; anéis pelo caminho
      const l = 0.2 + 0.9 * Math.min(1, k * 1.6);
      fitas.trecho(r.x, r.y, r.z, r.x1, r.y1, r.z1, l * 0.6, l, r.cor, 0.14);
      for (let s = 7, i = 0; s < d - 3 && i < 6; s += 12, i++) P.miudo(CEL.aro, r.x + dx / d * s, r.y + dy / d * s, r.z + dz / d * s, (1.2 + r.idade * 7) * k, r.cor);
      if (r.idade < 0.2) P.grande(CEL.estrela, r.x1, r.y1, r.z1, 5 * k, TINTAS.ouro, Math.floor(t * 15) * 0.9, 1);
    }
    for (const r of raios) {
      if ((r.idade += dt) > 0.36) continue;
      const de = naveDe(m, r.q), para = naveDe(m, r.em);
      const o = de ? c.pos(de) : r, ox = o.x, oy = o.y + 0.5, oz = o.z;
      const d = para ? c.pos(para) : null, x = d ? d.x : r.x1, y = d ? d.y : r.y1, z = d ? d.z : r.z1;
      const k = 1 - r.idade / 0.36, pulo = Math.floor(t * 16) * 31;
      zigue(ox, oy, oz, x, y, z, 9, 1.1, 0.34 * k + 0.1, TINTAS.raio, pulo);
      zigue(ox, oy, oz, x, y, z, 6, 1.9, 0.14, TINTAS.azul, pulo + 500);
      P.grande(CEL.estrela, x, y, z, 3.6 * k + 1, TINTAS.raio, pulo, 1);
      for (let i = 0; i < 3; i++) P.miudo(CEL.zap, x + sorte(pulo + i) * 4, y + sorte(pulo + i + 9) * 3, z + sorte(pulo + i + 5) * 4, 1.1 * k + 0.3, TINTAS.ouro, sorte(pulo + i) * 3);
    }
  }

  function chao(m, t) {
    for (const q of m.quedas) {
      const k = Math.min(1, Math.max(0, (m.tempo - q.sai) / (q.cai - q.sai)));
      let s = null;
      for (const w of quedas) if (w.x === q.x && w.z === q.z) { s = w; break; }
      s ??= quedas[vezQueda = (vezQueda + 1) % quedas.length];
      s.x = q.x; s.z = q.z; s.tipo = q.tipo; s.t = m.tempo;
      if (c.longe(q.x, q.z) > 230) continue;
      marcas.por(TIPO_QUEDA[q.tipo] ?? MARCA.morteiro, q.x, q.z, q.raio, 1, q.id, k);
      // poste de aviso: a marca deitada some quando vista rente
      if (k > 0.45 && Math.floor(t * 10) % 2) fitas.trecho(q.x, q.y, q.z, q.x, q.y + 4.5, q.z, 0.3, 0.06, FACHO, 0.08);
      // vai estourar no ar: o aviso é um anel fechando lá em cima
      if (q.y > c.pista.superficie(q.x, q.z, q.y) + 6) P.miudo(CEL.aro, q.x, q.y, q.z, q.raio * (3.4 - 1.6 * k), TINTAS.vermelho, 0, 0.8);
      if (k <= 0 || q.tipo === 'garra') continue; // a garra quem desenha é o Papa-Ferro
      const alto = q.tipo === 'pixel' ? 4 : 12 + Math.hypot(q.x - q.x0, q.z - q.z0) * 0.08;
      // o pixel desce aos trancos, como no fliperama
      const u = q.tipo === 'pixel' ? Math.floor(k * 11) / 11 : k;
      const x = q.x0 + (q.x - q.x0) * u, y = q.y0 + (q.y - q.y0) * u + 4 * alto * u * (1 - u), z = q.z0 + (q.z - q.z0) * u;
      const w = Math.max(0, u - 0.04), vx = x - (q.x0 + (q.x - q.x0) * w), vy = y - (q.y0 + (q.y - q.y0) * w + 4 * alto * w * (1 - w)), vz = z - (q.z0 + (q.z - q.z0) * w);
      const v = Math.hypot(vx, vy, vz) || 1;
      if (q.tipo === 'pixel') corpos.por('pixel', x, y + 1, z, 1, 0, 0, 0, 2.5);
      else if (q.tipo === 'lava') {
        corpos.por('pedra', x, y, z, 1, 0.3, 0, t * 6 + q.id, 1.8);
        P.miudo(CEL.chama, x, y, z, 3, TINTAS.fogo, 0, -0.5, -vx / v * 4.5, -vy / v * 4.5, -vz / v * 4.5);
        if (Math.floor(t * 30 + q.id) % 3 === 0) P.solta(T.fumo, x - vx / v * 3, y - vy / v * 3, z - vz / v * 3, 0, 1, 0, 0.5);
      } else {
        corpos.por('bigorna', x, y, z, Math.cos(t * 5 + q.id), Math.sin(t * 5 + q.id) * 0.5, Math.sin(t * 5 + q.id), 0, 1.8);
        for (const lado of [-0.7, 0.7]) P.miudo(CEL.risco, x + lado, y + 1.6, z, 0.4, TINTAS.branco, 0, 0, -vx / v * 2.6, -vy / v * 2.6 + 0.5, -vz / v * 2.6);
      }
    }
    for (const n of m.minas) {
      if (c.longe(n.x, n.z) > 200) continue;
      if (n.tipo === 'oleo') { marcas.por(MARCA.oleo, n.x, n.z, 4.6, 1, n.id, 0.3); continue; }
      const y = n.y + 0.35;
      corpos.por('mina', n.x, y, n.z);
      if ((t * 2.4 + n.id * 0.37) % 1 < 0.35) P.miudo(CEL.brilho, n.x, y + 0.9, n.z, 1.7, TINTAS.vermelho, 0, 0.4);
    }
    for (const cb of m.cabos) {
      const de = naveDe(m, cb.de), para = naveDe(m, cb.para);
      if (!de || !para) continue;
      const i = de.armas.indexOf('arpao'), p = (i >= 0 && c.boca(de, i)) || c.pos(de);
      const ax = p.x, ay = p.y, az_ = p.z, q = c.pos(para);
      linhaCabo(ax, ay, az_, q.x, q.y + 0.3, q.z, Math.min(2, Math.hypot(q.x - ax, q.z - az_) * 0.035));
      P.miudo(CEL.estrela, q.x, q.y + 0.6, q.z, 0.9, TINTAS.ouro, Math.floor(t * 12));
    }
  }

  // o buraco: espiral escura, anéis fechando e ciscos descendo para o meio
  function ralos(m, t) {
    for (const r of m.ralos ?? []) {
      const resta = r.ate - m.tempo;
      if (resta < 0 || c.longe(r.x, r.z) > 220) continue;
      const k = Math.min(1, (1.7 - resta) * 4, 0.3 + resta * 4);
      marcas.por(MARCA.ralo, r.x, r.z, 11 * k, 1, r.id, 1);
      P.grande(CEL.espiral, r.x, r.y, r.z, 7.5 * k, TINTAS.roxo, t * 9);
      P.grande(CEL.ponto, r.x, r.y, r.z, 2.2 * k, TINTAS.oleo, 0, 0.6);
      for (let i = 0; i < 3; i++) {
        const u = (t * 1.5 + i / 3) % 1;
        P.miudo(CEL.aro, r.x, r.y, r.z, (1 - u) * 16 * k + 1, i % 2 ? TINTAS.rosa : TINTAS.roxo, 0, 0.8);
      }
      for (let i = 0, n = [8, 14, 18][c.nivel]; i < n; i++) {
        const u = (t * (0.9 + (i % 3) * 0.25) + i * 0.317) % 1, g = i * 2.4 + u * 5.5, d = (1 - u) * 12 + 1;
        const x = r.x + Math.cos(g) * d, y = r.y + sorte(i) * 5 * (1 - u), z = r.z + Math.sin(g) * d, g2 = g - 0.45, d2 = d + 1.6;
        P.miudo(CEL.risco, x, y, z, 0.5, i % 3 ? TINTAS.roxo : TINTAS.branco, 0, 0, r.x + Math.cos(g2) * d2 - x, 0, r.z + Math.sin(g2) * d2 - z);
      }
    }
  }

  const eventos = {
    tiro(e, m, j) { if (j && e.arma === 'morteiro') disparo(j, e.i, 'morteiro'); },
    acerto(e, m, j) {
      const q = [0.5, 0.8, 1][c.nivel], vx = j?.vx ?? 0, vz = j?.vz ?? 0, { x, y, z } = e;
      const de = naveDe(m, e.a), i = de ? de.armas.indexOf(e.arma) : -1, elem = i >= 0 ? de.elem[i] : armaPorId(e.arma)?.elem, cor = ELEM[elem];
      if (e.arma === 'laser') { faiscaria(x, y, z, 2, vx, vz, cor); return; }
      if (e.arma === 'plasma') {
        P.solta(T.respingo, x, y, z, vx, 0, vz, 1, cor ?? TINTAS.verde);
        for (let k = 0; k < 9 * q; k++) P.solta(T.gota, x, y, z, vx * 0.85 + az(9), 2 + Math.random() * 9, vz * 0.85 + az(9), 1.3, cor ?? TINTAS.verde);
        for (let k = 0; k < 3; k++) P.solta(T.bolha, x + az(1), y + az(1), z + az(1), vx * 0.9 + az(3), az(3), vz * 0.9 + az(3), 1.4, cor ?? TINTAS.verde);
        return;
      }
      if (e.arma === 'geladeira') {
        P.solta(T.impacto, x, y, z, vx, 0, vz, 1.1, TINTAS.gelo);
        for (let k = 0; k < 3 * q; k++) P.solta(T.cristal, x, y, z, vx * 0.8 + az(8), 2 + Math.random() * 6, vz * 0.8 + az(8), 0.9);
        return;
      }
      const pesado = e.arma === 'canhao' || e.arma === 'arpao';
      P.solta(T.impacto, x, y, z, vx, 0, vz, e.arma === 'canhao' ? 2.6 : pesado || e.arma === 'serra' ? 1.7 : 0.9, cor ?? null);
      faiscaria(x, y, z, Math.round((pesado ? 10 : 3) * q), vx, vz, cor);
      for (let k = 0; k < (pesado ? 4 : 1) * q; k++) P.solta(T.lasca, x, y, z, vx * 0.7 + az(9), 3 + Math.random() * 6, vz * 0.7 + az(9), 0.8);
      if (e.arma === 'canhao') { P.solta(T.choque, x, y, z, vx * 0.5, 0, vz * 0.5, 0.8); c.palavra('CRÁS!', x, y + 1.5, z); }
      else if (e.arma === 'arpao') c.palavra('POU!', x, y + 1.5, z);
    },
    bate(e) {
      if (c.longe(e.x, e.z) > 160) return;
      const { x, y, z } = e;
      if (e.arma === 'laser') return;
      if (e.arma === 'geladeira') { for (let k = 0; k < 2; k++) P.solta(T.cristal, x, y, z, az(7), 3 + Math.random() * 5, az(7), 0.8); return; }
      P.solta(T.impacto, x, y, z, 0, 0, 0, e.arma === 'canhao' ? 2.8 : 0.9);
      faiscaria(x, y, z, e.arma === 'canhao' ? 10 : 2);
      for (let i = 0; i < (e.arma === 'canhao' ? 5 : 1); i++) P.solta(T.poeira, x + az(0.5), y, z + az(0.5), az(5), 1 + Math.random() * 3, az(5), e.arma === 'canhao' ? 1.4 : 0.7, PO[c.bioma]);
    },
    canhao(e, m, j) {
      const i = j ? j.armas.indexOf('canhao') : -1, p = (i >= 0 && c.boca(j, i)) || e;
      const r = riscos[vezRisco = (vezRisco + 1) % riscos.length];
      r.x = p.x; r.y = p.y; r.z = p.z; r.x1 = e.x1; r.y1 = e.y1; r.z1 = e.z1; r.idade = 0;
      r.cor = faixa('canhao', i >= 0 ? j.elem[i] : '', i >= 0 ? j.raro[i] : 0);
      if (i >= 0) disparo(j, i, 'canhao');
      P.solta(T.choque, r.x, r.y, r.z, (j?.vx ?? 0) * 0.7, 0, (j?.vz ?? 0) * 0.7, 0.6, TINTAS.azul);
      faiscaria(e.x1, e.y1, e.z1, 8, 0, 0, TINTAS.azul);
      if (j === c.eu) c.palco.tremer(0.55); else c.tremor(e.x1, e.z1, 0.5, 30);
    },
    // Choque de Gerador, e o salto do elemento de uma nave para outra
    pulso(e, para = e.em) {
      const r = raios[vezRaio = (vezRaio + 1) % raios.length];
      r.q = e.t === 'salto' ? 0 : e.q; r.em = para; r.x = e.x; r.y = e.y; r.z = e.z; r.x1 = e.x1; r.y1 = e.y1; r.z1 = e.z1; r.idade = 0;
      faiscaria(e.x1, e.y1, e.z1, 5, 0, 0, TINTAS.raio);
      c.palavra('ZAP!', e.x1, e.y1 + 3.5, e.z1);
    },
    quica(e) {
      P.solta(T.impacto, e.x, e.y, e.z, 0, 0, 0, 1.6);
      faiscaria(e.x, e.y, e.z, 8);
      if (c.longe(e.x, e.z) < 45) c.palavra('TÓIN!', e.x, e.y + 1.5, e.z, 0.75);
    },
    ralo(e) {
      P.solta(T.choque, e.x, e.y, e.z, 0, 0, 0, 1.4, TINTAS.roxo);
      for (let i = 0; i < 10; i++) P.solta(T.bolha, e.x + az(2), e.y + az(2), e.z + az(2), az(14), az(10), az(14), 1.4, TINTAS.roxo);
    },
  };

  return {
    eventos,
    // o que o estouro neste lugar foi: 'morteiro', 'lava', 'pixel', 'garra', 'galinha' ou ''
    origem(x, z, tempo) {
      for (const q of quedas) if (Math.abs(q.x - x) < 0.6 && Math.abs(q.z - z) < 0.6 && tempo - q.t < 0.4) return q.tipo;
      return tempo - galinha.t < 0.3 && Math.hypot(x - galinha.x, z - galinha.z) < 7 ? 'galinha' : '';
    },
    atualizar(m, dt, t) { voando(m, t); clarao(m, dt, t); feixes(m, t, dt); carregando(m, t); efemeros(m, dt, t); chao(m, t); ralos(m, t); },
    limpar() {
      tiros.clear(); galinha.t = -9;
      for (const s of clarões) s.resta = 0;
      for (const r of [...riscos, ...raios]) r.idade = 9;
      for (const q of quedas) q.x = 1e9;
    },
  };
}
