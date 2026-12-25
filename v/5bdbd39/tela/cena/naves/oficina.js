// A bancada: sólidos chanfrados, lofts, tornos e canos que vão todos para o mesmo molde. Cada vértice leva tipo de
// material, desgaste de quina, sombra de fresta (assada por scripts/arte/nave-sombra.mjs) e fuligem. Sem DOM: o Node também usa.
import * as THREE from '../../../vendor/three/three.module.js';

export const TIPO = { aco: 0, ferro: 1, piloto: 2, tinta: 3, borracha: 4, luz: 5, vidro: 6, pano: 7, cobre: 8, queimado: 9 };
const VIVO = 32; // somado ao tipo: é do piloto, mexe no shader

export const soma = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const menos = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const vezes = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const mais = (a, d, k) => [a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k];
export const mistura = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const ponto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const centro = (l) => { const c = [0, 0, 0]; for (const p of l) { c[0] += p[0]; c[1] += p[1]; c[2] += p[2]; } return vezes(c, 1 / l.length); };
export const bilinear = (q, u, v) => mistura(mistura(q[0], q[1], u), mistura(q[3], q[2], u), v);

const cores = new Map();
const linear = (hex) => { let c = cores.get(hex); if (!c) cores.set(hex, (c = new THREE.Color(hex).toArray())); return c; };

export class Molde {
  constructor(detalhe = 1) { this.det = detalhe; this.p = []; this.n = []; this.u = []; this.c = []; this.d = []; this.m = null; this.vivo = 0; }
  // tudo o que for feito dentro de `f` sai girado e deslocado
  sob(pos, rot, f) {
    const antes = this.m, m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot, 'YZX')).setPosition(...pos);
    this.m = antes ? antes.clone().multiply(m) : m;
    f(); this.m = antes;
  }
  leva(p) { if (!this.m) return p; const e = this.m.elements; return [e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + e[12], e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13], e[2] * p[0] + e[6] * p[1] + e[10] * p[2] + e[14]]; }
  gira(v) { if (!this.m) return v; const e = this.m.elements; return [e[0] * v[0] + e[4] * v[1] + e[8] * v[2], e[1] * v[0] + e[5] * v[1] + e[9] * v[2], e[2] * v[0] + e[6] * v[1] + e[10] * v[2]]; }
  // triângulo; `fora` diz para que lado é a frente dele, `q` o desgaste de cada vértice, `ns` as normais lisas
  tri(a, b, c, o, q, fora, ns) {
    a = this.leva(a); b = this.leva(b); c = this.leva(c);
    // sem vetores novos: isto roda cem mil vezes por nave, no começo da corrida
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (l < 1e-9) return;
    nx /= l; ny /= l; nz /= l;
    const f = fora && this.gira(fora), troca = !!f && nx * f[0] + ny * f[1] + nz * f[2] < 0;
    if (troca) { nx = -nx; ny = -ny; nz = -nz; }
    const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz), cor = linear(o.c ?? '#ffffff'), tipo = (o.t ?? 0) + this.vivo;
    for (let j = 0; j < 3; j++) {
      const i = troca && j ? 3 - j : j, p = i === 0 ? a : i === 1 ? b : c;
      this.p.push(p[0], p[1], p[2]);
      if (ns) { const n = this.gira(ns[i]), t = Math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]) || 1; this.n.push(n[0] / t, n[1] / t, n[2] / t); } else this.n.push(nx, ny, nz);
      // uv em metros, pelo eixo que a face mais encara
      if (ay >= ax && ay >= az) this.u.push(p[0] / 1.5, p[2] / 1.5); else if (az >= ax) this.u.push(p[0] / 1.5, p[1] / 1.5); else this.u.push(p[2] / 1.5, p[1] / 1.5);
      this.c.push(cor[0], cor[1], cor[2]);
      this.d.push(tipo, typeof q === 'number' ? q : q ? q[i] : o.q ?? 0, 1, o.f ?? 0);
    }
  }
  quad(a, b, c, d, o, q, fora) {
    const g = (i) => (Array.isArray(q) ? q[i] : q);
    this.tri(a, b, c, o, Array.isArray(q) ? [g(0), g(1), g(2)] : q, fora);
    this.tri(a, c, d, o, Array.isArray(q) ? [g(0), g(2), g(3)] : q, fora);
  }
  // casca entre anéis com o mesmo número de pontos. Devolve as faces para revestir.
  loft(aneis, o, { tampas = [true, true], quina = () => 0, pula, pinta } = {}) {
    const faces = [], n = aneis[0].length;
    for (let i = 0; i + 1 < aneis.length; i++) {
      const A = aneis[i], B = aneis[i + 1], meio = centro([...A, ...B]);
      for (let k = 0; k < n; k++) {
        const j = (k + 1) % n, q = [A[k], B[k], B[j], A[j]];
        if (pula?.(i, k)) continue;
        const c = centro(q);
        let fora = cruz(menos(q[2], q[0]), menos(q[3], q[1]));
        if (Math.hypot(...fora) < 1e-9) continue;
        fora = unit(fora);
        if (ponto(fora, menos(c, meio)) < 0) fora = vezes(fora, -1);
        this.quad(...q, pinta?.(i, k) ?? o, quina(i, k), fora);
        faces.push({ q, n: fora, i, k });
      }
    }
    [0, aneis.length - 1].forEach((i, t) => {
      if (!tampas[t]) return;
      const A = aneis[i], c = centro(A), fora = unit(menos(c, centro(aneis[i ? i - 1 : 1])));
      for (let k = 0; k < n; k++) this.tri(c, A[k], A[(k + 1) % n], o, [0, 0.4, 0.4], fora);
    });
    return faces;
  }
  // placa de contorno convexo, com quina chanfrada: `pts` é o contorno de cima, `n` para onde olha
  laje(pts, n, esp, ch, o, { fundo = false, borda = o } = {}) {
    n = unit(n);
    const L = pts.length, gira = cruz(menos(pts[1], pts[0]), menos(pts[2], pts[1]));
    if (ponto(gira, n) < 0) pts = [...pts].reverse();
    const dentro = pts.map((p, i) => {
      const a = unit(cruz(n, unit(menos(p, pts[(i + L - 1) % L])))), b = unit(cruz(n, unit(menos(pts[(i + 1) % L], p))));
      return mais(p, soma(a, b), ch / Math.max(0.3, 1 + ponto(a, b)));
    });
    const fora = ch ? pts.map((p) => mais(p, n, -ch)) : pts, baixo = pts.map((p) => mais(p, n, -esp)), c = centro(dentro), meio = centro(pts);
    for (let i = 0; i < L; i++) {
      const j = (i + 1) % L, lado = menos(mistura(pts[i], pts[j], 0.5), meio);
      this.tri(c, dentro[i], dentro[j], o, [0, ch ? 0.5 : 0.3, ch ? 0.5 : 0.3], n);
      if (ch) this.quad(dentro[i], dentro[j], fora[j], fora[i], o, 1, soma(n, unit(lado)));
      if (esp > ch) this.quad(fora[i], fora[j], baixo[j], baixo[i], borda, 0.55, lado);
    }
    if (fundo) for (let i = 1; i + 1 < L; i++) this.tri(baixo[0], baixo[i], baixo[i + 1], { t: TIPO.ferro, c: '#8a8580', f: 0.3 }, 0, vezes(n, -1));
  }
  // caixa com as doze quinas chanfradas
  bloco(pos, [l, a, p], o, ch = 0.025, rot = [0, 0, 0]) {
    this.sob(pos, rot, () => {
      const h = a / 2, w = p / 2, x = l / 2;
      ch = this.det ? Math.min(ch, h * 0.6, w * 0.6, x * 0.6) : 0;
      if (!ch) return this.loft([retangulo(-x, w, h), retangulo(x, w, h)], o, { quina: () => 0.3 });
      this.loft([anel(-x, w - ch, h - ch, ch * 0.4), anel(-x + ch, w, h, ch), anel(x - ch, w, h, ch), anel(x, w - ch, h - ch, ch * 0.4)], o, { quina: (i, k) => (i !== 1 || k % 2 ? 1 : 0.2) });
    });
  }
  // torno em volta de um eixo paralelo a x: perfil [[x, raio, opções], ...]; cada trecho tem a quina viva
  torno([cx, cy, cz], perfil, lados, o) {
    for (let i = 0; i + 1 < perfil.length; i++) {
      const [x0, r0, op = o, q = 0] = perfil[i], [x1, r1] = perfil[i + 1], dx = x1 - x0, dr = r1 - r0, l = Math.hypot(dx, dr) || 1;
      for (let k = 0; k < lados; k++) {
        const a = k / lados * Math.PI * 2, b = (k + 1) / lados * Math.PI * 2;
        const P = (x, r, g) => [cx + x, cy + Math.cos(g) * r, cz + Math.sin(g) * r];
        // perfil que avança em x olha para fora; que volta, para dentro
        const N = (g) => [-dr / l, Math.cos(g) * dx / l, Math.sin(g) * dx / l];
        const p = [P(x0, r0, a), P(x1, r1, a), P(x1, r1, b), P(x0, r0, b)], ns = [N(a), N(a), N(b), N(b)], f = N((a + b) / 2);
        this.tri(p[0], p[1], p[2], op, q, f, [ns[0], ns[1], ns[2]]);
        this.tri(p[0], p[2], p[3], op, q, f, [ns[0], ns[2], ns[3]]);
      }
    }
  }
  // cilindro de `a` até `b`
  cil(a, b, r1, r2, o, lados = 8, tampas = true) {
    const d = unit(menos(b, a)), u = unit(cruz(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], d)), v = cruz(d, u);
    const dir = (k) => { const g = k / lados * Math.PI * 2; return soma(vezes(u, Math.cos(g)), vezes(v, Math.sin(g))); };
    for (let k = 0; k < lados; k++) {
      const A = dir(k), B = dir(k + 1), p = [mais(a, A, r1), mais(b, A, r2), mais(b, B, r2), mais(a, B, r1)], f = soma(A, B);
      this.tri(p[0], p[1], p[2], o, 0, f, [A, A, B]);
      this.tri(p[0], p[2], p[3], o, 0, f, [A, B, B]);
      if (tampas) { this.tri(a, p[0], p[3], o, 0.8, vezes(d, -1)); this.tri(b, p[1], p[2], o, 0.8, d); }
    }
  }
  // mangueira ou cabo por uma linha de pontos
  cano(pts, raio, o, lados = 6, passos = pts.length * 3) {
    if (!this.det) { lados = 3; passos = pts.length - 1; }
    const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), f = c.computeFrenetFrames(passos, false);
    const roda = Array.from({ length: passos + 1 }, (_, i) => {
      const p = c.getPointAt(i / passos).toArray();
      return Array.from({ length: lados }, (_, k) => {
        const g = k / lados * Math.PI * 2, n = soma(vezes(f.normals[i].toArray(), Math.cos(g)), vezes(f.binormals[i].toArray(), Math.sin(g)));
        return [mais(p, n, raio), n];
      });
    });
    for (let i = 0; i < passos; i++) for (let k = 0; k < lados; k++) {
      const j = (k + 1) % lados, [a, b, d, e] = [roda[i][k], roda[i + 1][k], roda[i + 1][j], roda[i][j]], fora = soma(a[1], d[1]);
      this.tri(a[0], b[0], d[0], o, 0, fora, [a[1], b[1], d[1]]);
      this.tri(a[0], d[0], e[0], o, 0, fora, [a[1], d[1], e[1]]);
    }
  }
  rebite(p, n, r, o) {
    if (!this.det) return;
    const u = unit(cruz(Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], n)), v = cruz(n, u), topo = mais(p, n, r * 0.7);
    const l = [mais(p, u, r), mais(p, v, r), mais(p, u, -r), mais(p, v, -r)];
    for (let i = 0; i < 4; i++) this.tri(topo, l[i], l[(i + 1) % 4], o, 0.9, n);
  }
  // número pintado em estêncil: letra 3x5, cada casa um quadrinho; `u` é a direita e `v` é para cima de quem lê
  numero(texto, origem, u, v, alt, o) {
    if (!this.det) return;
    const n = unit(cruz(u, v)), c = alt / 5;
    [...texto].forEach((d, i) => {
      const bits = DIGITOS[+d];
      for (let lin = 0; lin < 5; lin++) for (let col = 0; col < 3; col++) {
        if (!(bits[lin] & (4 >> col))) continue;
        const x = (i * 4 + col - (texto.length * 4 - 1) / 2) * c, y = (2 - lin) * c;
        // a ponte do estêncil: o quadrinho do meio das hastes fica partido
        const P = (dx, dy) => mais(mais(mais(origem, u, x + dx * c), v, y + dy * c), n, 0.004);
        this.quad(P(-0.52, -0.42), P(0.52, -0.42), P(0.52, 0.42), P(-0.52, 0.42), o, 0.25, n);
      }
    });
  }
  geometria() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('dados', new THREE.Float32BufferAttribute(this.d, 4));
    g.computeBoundingSphere();
    return g;
  }
  comoVivo(f) { const a = this.vivo; this.vivo = VIVO; f(); this.vivo = a; }
}
const DIGITOS = [[7, 5, 5, 5, 7], [2, 6, 2, 2, 7], [7, 1, 7, 4, 7], [7, 1, 3, 1, 7], [5, 5, 7, 1, 1], [7, 4, 7, 1, 7], [7, 4, 7, 5, 7], [7, 1, 2, 2, 2], [7, 5, 7, 5, 7], [7, 5, 7, 1, 7]];

// ---------- anéis ----------
// retângulo de quinas cortadas no plano yz
export function anel(x, w, h, ch, y = 0, z = 0) {
  return [[x, y + h, z - w + ch], [x, y + h, z + w - ch], [x, y + h - ch, z + w], [x, y - h + ch, z + w], [x, y - h, z + w - ch], [x, y - h, z - w + ch], [x, y - h + ch, z - w], [x, y + h - ch, z - w]];
}
const retangulo = (x, w, h) => [[x, h, -w], [x, h, w], [x, -h, w], [x, -h, -w]];
// perfil de asa no plano xy, na posição z: bordo de ataque em `xa`, de fuga em `xf`
export function perfil(z, xa, xf, y, e) {
  const c = xa - xf;
  return [[xa, y, z], [xa - c * 0.18, y + e, z], [xf + c * 0.3, y + e * 0.8, z], [xf, y + e * 0.1, z], [xf, y - e * 0.15, z], [xf + c * 0.3, y - e * 0.6, z], [xa - c * 0.18, y - e * 0.7, z]];
}
