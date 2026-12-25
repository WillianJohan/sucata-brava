// O que as cinco naves têm em comum: casco revestido de chapas, turbinas, piloto e miudezas.
// A obra é feita duas vezes (perto e longe). `sorte` só decide chapa, para as duas terem as mesmas; `enfeite` decide o resto.
import { criarSorteio } from '../../../nucleo/aleatorio.js';
import { PECAS } from '../../../nucleo/dados/naves.js';
import * as THREE from '../../../vendor/three/three.module.js';
import { Molde, TIPO, anel, bilinear, centro, cruz, mais, menos, mistura, perfil, ponto, soma, unit, vezes } from './oficina.js';

// `azul` é a lataria na cor da nave; `ferro` é o que fica por baixo das chapas, quase nanquim
export const M = {
  aco: { t: TIPO.aco, c: '#dfe6f2' }, azul: { t: TIPO.piloto, c: '#ffffff' }, claro: { t: TIPO.aco, c: '#ffffff' }, chumbo: { t: TIPO.aco, c: '#6c6880' },
  ferro: { t: TIPO.ferro, c: '#ffffff' }, osso: { t: TIPO.aco, c: '#8a86a0' }, preto: { t: TIPO.borracha, c: '#1c1824' }, mangueira: { t: TIPO.borracha, c: '#453a52' },
  cobre: { t: TIPO.cobre, c: '#e07a35' }, latao: { t: TIPO.cobre, c: '#f0b830' }, queimado: { t: TIPO.queimado, c: '#6b5a8a' }, piche: { t: TIPO.ferro, c: '#ffffff', ao: 0.2 },
  piloto: { t: TIPO.piloto, c: '#ffffff' }, faixa: { t: TIPO.faixa, c: '#ffffff' }, branco: { t: TIPO.tinta, c: '#fff4d8' }, escrito: { t: TIPO.tinta, c: '#140f1c' }, ocre: { t: TIPO.tinta, c: '#ffb51c' },
  velha: { t: TIPO.tinta, c: '#b8541f' }, oliva: { t: TIPO.tinta, c: '#7c9a2e' }, vidro: { t: TIPO.vidro, c: '#7fe4ff' }, pano: { t: TIPO.pano, c: '#66583f' }, couro: { t: TIPO.pano, c: '#5a3320' },
};
export const luz = (c, forca) => ({ t: TIPO.luz, c, f: forca / 16 });

export const rodela = (y, rx, rz, n = 10, x = 0, z = 0) => Array.from({ length: n }, (_, k) => { const g = (k + 0.5) / n * Math.PI * 2; return [x + Math.cos(g) * rx, y, z + Math.sin(g) * rz]; });
export const gomo = (x, ry, rz, n = 10, y = 0, z = 0) => Array.from({ length: n }, (_, k) => { const g = (k - 0.5) / n * Math.PI * 2; return [x, y + Math.cos(g) * ry, z + Math.sin(g) * rz]; });

export class Obra {
  constructor(id, det) {
    this.det = det;
    this.sorte = criarSorteio(id.charCodeAt(0) * 977 + id.length);
    this.enfeite = criarSorteio(id.charCodeAt(1) * 613 + id.length * 7);
    this.partes = Object.fromEntries(['casco', ...PECAS].map((p) => [p, new Molde(det)]));
    this.chapas = []; this.bocas = []; this.pivo = [0, 0, 0];
  }

  // uma chapa presa na peça `parte`: contorno em cima de 3 ou mais cantos, olhando para `n`
  placa(parte, cantos, n, mat, { rebites = true, dupla = false, frestas = false, numero = '' } = {}) {
    const c = centro(cantos), Y = unit(n);
    let X = menos([1, 0, 0], vezes(Y, Y[0]));
    X = Math.hypot(...X) < 0.3 ? unit(menos([0, 0, 1], vezes(Y, Y[2]))) : unit(X);
    const Z = cruz(X, Y), local = cantos.map((p) => { const d = menos(p, c); return [ponto(d, X), ponto(d, Y), ponto(d, Z)]; });
    const g = new Molde(this.det), cima = [0, 1, 0];
    g.laje(local, cima, 0, mat, { risco: 1 }); // sem beirada: a fresta escura já separa
    let larga = 0, funda = 0, area = 0;
    for (const p of local) { larga = Math.max(larga, Math.abs(p[0]) * 2); funda = Math.max(funda, Math.abs(p[2]) * 2); }
    for (let i = 1; i + 1 < local.length; i++) area += Math.hypot(...cruz(menos(local[i], local[0]), menos(local[i + 1], local[0]))) / 2;
    const meio = centro(local), dentro = (p, k) => mistura(meio, p, k);
    if (dupla) {
      // remendo: um reforço menor por cima
      const l = local.map((p) => mais(dentro(p, 0.6), cima, 0.028));
      g.laje(l, cima, 0.03, mat === M.chumbo ? M.aco : M.chumbo);
      for (const p of l) g.rebite(mais(mistura(p, centro(l), 0.16), cima, 0.001), cima, 0.026, M.claro);
    } else if (frestas && this.det && larga > 0.3 && funda > 0.16) {
      for (let i = -1; i <= 1; i++) g.laje([[-0.04, -1], [0, -1], [0.04, 1], [0, 1]].map(([dx, dz]) => [meio[0] + (dx + i * 0.14) * larga, meio[1] + 0.006, meio[2] + dz * funda * 0.27]), cima, 0, M.escrito);
    }
    if (rebites && !dupla && area > 0.22) for (const p of [local[0], local[2]]) { const q = mistura(p, meio, Math.min(0.3, 0.1 / (Math.hypot(...menos(p, meio)) || 1))); g.rebite(mais(q, cima, 0.001), cima, 0.024, M.escrito); }
    if (numero) {
      const alt = Math.min(funda * 0.7, larga * 0.85 / (numero.length * 0.8), 0.5);
      // o número se lê de trás, que é de onde o piloto olha
      g.numero(numero, mais(meio, cima, dupla ? 0.028 : 0.001), [0, 0, 1], [1, 0, 0], alt, mat === M.branco ? M.escrito : M.branco);
    }
    this.chapas.push({ p: parte === 'casco' ? -1 : PECAS.indexOf(parte), m: new THREE.Matrix4().makeBasis(new THREE.Vector3(...X), new THREE.Vector3(...Y), new THREE.Vector3(...Z)).setPosition(...c), molde: g, area, larga, funda, cor: mat.t === TIPO.piloto || mat.t === TIPO.faixa ? null : mat.c });
  }

  // reveste uma face de quatro cantos (a→b ao longo, b→c atravessado) com uma ou várias chapas
  revestir(parte, q, n, { comp = 0.95, larg = 0.75, folga = 0.016, alto = 0.014, mat, numero = '', pintada = false } = {}) {
    const [a, b, c, d] = q, L = (Math.hypot(...menos(b, a)) + Math.hypot(...menos(c, d))) / 2, W = (Math.hypot(...menos(d, a)) + Math.hypot(...menos(c, b))) / 2;
    if (L < 0.09 || W < 0.07) return;
    // chapas grandes: poucas, que se leem de longe
    const nu = Math.max(1, Math.round(L / comp / 2.4)), nv = Math.max(1, Math.round(W / larg / 2.2));
    for (let i = 0; i < nu; i++) for (let k = 0; k < nv; k++) {
      const u0 = i / nu + folga / 2 / L, u1 = (i + 1) / nu - folga / 2 / L, v0 = k / nv + folga / 2 / W, v1 = (k + 1) / nv - folga / 2 / W;
      const sobe = alto + this.sorte() * 0.01;
      let cantos = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => mais(bilinear(q, u, v), n, sobe));
      // um canto cortado em algumas, para não virar azulejo
      const corta = this.sorte(), qual = Math.floor(this.sorte() * 4);
      if (corta < 0.3 && L / nu > 0.2 && W / nv > 0.18) {
        const p = cantos[qual], antes = mistura(p, cantos[(qual + 3) % 4], 0.34), depois = mistura(p, cantos[(qual + 1) % 4], 0.34);
        cantos.splice(qual, 1, antes, depois);
      }
      const r = this.sorte(), tom = this.sorte();
      // quase tudo na cor da nave; os remendos de outra lata contam que é ferro-velho
        const m = pintada ? M.branco : mat ?? (r < 0.04 ? M.velha : r < 0.055 ? M.aco : r < 0.09 ? M.chumbo : parte === 'casco' ? M.faixa : M.piloto);
      const enfeita = this.sorte(), grande = L / nu > 0.3 && W / nv > 0.24, leva = numero && i === nu >> 1 && k === nv >> 1;
      this.placa(parte, cantos, n, m, { dupla: !leva && grande && enfeita < 0.22, frestas: !leva && grande && enfeita > 0.84, numero: leva ? numero : '' });
    }
  }

  // casco: esqueleto escuro por dentro (cavernas, longarinas e tripas) e as chapas por fora.
  // `opc(i, k)` devolve false para deixar o buraco, ou opções de revestir daquela face
  corpo(parte, aneis, opc = () => ({}), { fundo = 0.13, tampas = [true, true], tampasChapa = [false, false], tripas = 0.45, ossos = true, casca = true } = {}) {
    const g = this.partes[parte], n = aneis[0].length, meios = aneis.map(centro);
    const para = (p, c, d) => { const l = Math.hypot(...menos(p, c)); return mistura(p, c, Math.min(0.6, d / (l || 1))); };
    const dentro = aneis.map((a, i) => a.map((p) => para(p, meios[i], fundo)));
    const faces = [];
    for (let i = 0; i + 1 < aneis.length; i++) for (let k = 0; k < n; k++) {
      const j = (k + 1) % n, q = [aneis[i][k], aneis[i + 1][k], aneis[i + 1][j], aneis[i][j]];
      let fora = cruz(menos(q[2], q[0]), menos(q[3], q[1]));
      if (Math.hypot(...fora) < 1e-6) continue;
      fora = unit(fora);
      if (ponto(fora, menos(centro(q), mistura(meios[i], meios[i + 1], 0.5))) < 0) fora = vezes(fora, -1);
      faces.push({ q, n: fora, i, k });
    }
    const buraco = new Set(faces.filter((f) => opc(f.i, f.k, f) === false).map((f) => `${f.i},${f.k}`));
    if (casca) g.loft(dentro, M.ferro, { tampas, pula: (i, k) => buraco.has(`${i},${k}`) });
    for (const f of faces) {
      const op = opc(f.i, f.k, f);
      if (op !== false) this.revestir(parte, f.q, f.n, op);
    }
    [0, aneis.length - 1].forEach((i, t) => {
      if (!tampasChapa[t]) return;
      const A = aneis[i], fora = unit(menos(meios[i], meios[i ? i - 1 : 1]));
      this.placa(parte, A.map((p) => mais(para(p, meios[i], 0.03), fora, 0.035)), fora, M.chumbo);
    });
    if (!this.det) return faces;
    // cavernas e longarinas
    if (ossos) {
      const rente = aneis.map((a, i) => a.map((p) => para(p, meios[i], Math.min(0.038, fundo * 0.6))));
      for (let i = 0; i < aneis.length; i += 2) for (let k = 0; k < n; k++) g.cil(rente[i][k], rente[i][(k + 1) % n], 0.03, 0.03, M.osso, 3, false);
      for (let i = 0; i + 1 < aneis.length; i++) for (let k = 0; k < n; k += 4) g.cil(rente[i][k], rente[i + 1][k], 0.022, 0.022, M.osso, 3, false);
    }
    // o que aparece quando a chapa cai: canos, caixas e fios
    for (const f of faces) {
      const r = this.enfeite(), s = this.enfeite(), t = this.enfeite();
      if (r > tripas * 0.5) continue;
      const em = (u, v, h = 0) => mais(bilinear(f.q, u, v), f.n, h - fundo * 0.62);
      if (s < 0.34) g.cano([em(0.05, 0.2 + t * 0.3), em(0.4, 0.5 + t * 0.3, 0.02), em(0.7, 0.3 + t * 0.2), em(0.96, 0.5)], 0.02 + t * 0.018, t < 0.5 ? M.cobre : M.mangueira, 4, 6);
      else if (s < 0.6) g.cano([em(0.1, 0.8), em(0.5, 0.2 + t * 0.4, 0.015), em(0.9, 0.75)], 0.011, t < 0.5 ? M.velha : M.ocre, 3, 5);
      else {
        const c = em(0.3 + t * 0.4, 0.5, 0.005), l = Math.min(0.22, Math.hypot(...menos(f.q[1], f.q[0])) * 0.3), w = Math.min(0.2, Math.hypot(...menos(f.q[3], f.q[0])) * 0.45);
        if (w > 0.06) g.bloco(c, [l, 0.05 + t * 0.03, w], t < 0.5 ? M.ferro : M.chumbo, 0.012, [Math.atan2(f.n[2], f.n[1]), 0, 0]);
      }
    }
    return faces;
  }

  // asa ou aleta: anéis de perfil; as duas faces grandes levam chapas
  asa(parte, aneis, { pintada = () => false, comp = 0.8, larg = 0.6, numero = '' } = {}) {
    return this.corpo(parte, aneis, (i, k, f) => {
      const topo = Math.abs(f.n[1]) > 0.5 || Math.abs(f.n[2]) > 0.8;
      return { comp: larg, larg: comp, alto: 0.016, pintada: topo && pintada(i, k, f), numero: numero && i === 0 && k === 1 ? numero : '' };
    }, { fundo: 0.035, tripas: 0.35, ossos: false });
  }

  // grelha de radiador virada para trás (ou para a frente): moldura, aletas tortas e o calor no fundo
  grade(parte, [x, y, z], larga, alta, { n = 7, quente = 0, para = -1 } = {}) {
    const g = this.partes[parte], w = larga / 2, h = alta / 2;
    g.bloco([x - para * 0.1, y, z], [0.04, alta, larga], M.piche, 0);
    if (quente) g.bloco([x - para * 0.07, y, z], [0.02, alta * 0.55, larga * 0.86], luz('#ff5a14', quente), 0);
    if (!this.det) return;
    for (const s of [-1, 1]) {
      g.bloco([x, y + s * h, z], [0.16, 0.075, larga + 0.1], M.chumbo, 0.022);
      g.bloco([x, y, z + s * w], [0.16, alta - 0.04, 0.075], M.chumbo, 0.022);
          }
    const m = Math.ceil(n * 0.7);
    for (let i = 0; i < m; i++) g.bloco([x - para * 0.01, y, z - w + (i + 0.5) / m * larga], [0.14, alta - 0.08, 0.026], M.queimado, 0.007, [0, 0.42 * para, 0]);
  }

  // bocal de turbina: aro, pétalas soltas, o tubo de dentro em brasa, queimador em cruz
  bocal(parte, x, y, z, r) {
    const g = this.partes[parte], l = this.det ? 7 : 5;
    g.torno([0, y, z], [[x + 0.42, r * 1.06, M.chumbo], [x + 0.32, r * 1.12, M.queimado], [x + 0.24, r * 0.98]], l, M.ferro);
    for (let i = 0; this.det && i < l; i++) {
      const a = (i + 0.08) / l * Math.PI * 2, b = (i + 0.92) / l * Math.PI * 2, P = (px, pr, t) => [px, y + Math.cos(t) * pr, z + Math.sin(t) * pr];
      const q = [P(x + 0.3, r * 1.04, a), P(x - 0.02, r * 0.86, a + 0.03), P(x - 0.02, r * 0.86, b - 0.03), P(x + 0.3, r * 1.04, b)];
      const n = [0.45, Math.cos((a + b) / 2), Math.sin((a + b) / 2)];
      g.laje(q, n, 0.028, i % 2 ? M.queimado : M.chumbo);
    }
    // por dentro
    g.torno([0, y, z], [[x + 0.02, r * 0.82, { ...M.piche }], [x + 0.2, r * 0.76, luz('#ff3406', 0.3)], [x + 0.36, r * 0.66, luz('#ff5a12', 1.8)], [x + 0.46, r * 0.5]].reverse(), l, M.piche);
    g.torno([0, y, z], [[x + 0.459, 0.001], [x + 0.46, r * 0.52]], l, luz('#ffa040', 7));
    g.torno([0, y, z], [[x + 0.12, 0.001], [x + 0.3, r * 0.2], [x + 0.46, r * 0.24]], 8, M.queimado);
    const k = this.det ? 6 : 3;
    for (let i = 0; i < k; i++) { const a = i / k * Math.PI * 2; g.cil([x + 0.33, y + Math.cos(a) * r * 0.18, z + Math.sin(a) * r * 0.18], [x + 0.3, y + Math.cos(a) * r * 0.74, z + Math.sin(a) * r * 0.74], 0.02, 0.016, M.piche, 4, false); }
    if (this.det) g.torno([0, y, z], [[x + 0.27, r * 0.44], [x + 0.25, r * 0.47], [x + 0.29, r * 0.5]], l, M.piche);
  }

  // boca de ar na frente: lábio grosso, palhetas e cubo
  entrada(parte, x, y, z, r) {
    const g = this.partes[parte], l = this.det ? 14 : 8;
    g.torno([0, y, z], [[x - 0.1, r * 1.04, M.chumbo], [x + 0.02, r * 1.02, M.claro, 0.9], [x + 0.08, r * 0.9, M.aco, 0.9], [x + 0.03, r * 0.79, M.ferro], [x - 0.3, r * 0.72]], l, M.chumbo);
    g.torno([0, y, z], [[x - 0.3, r * 0.73], [x - 0.301, 0.001]], l, M.piche);
    g.torno([0, y, z], [[x - 0.28, r * 0.24], [x - 0.12, r * 0.18], [x + 0.06, 0.001]], 8, M.claro);
    const k = this.det ? 11 : 0;
    for (let i = 0; i < k; i++) {
      const a = i / k * Math.PI * 2, P = (pr, t, px) => [px, y + Math.cos(t) * pr, z + Math.sin(t) * pr];
      const q = [P(r * 0.22, a, x - 0.19), P(r * 0.73, a, x - 0.16), P(r * 0.73, a + 0.3, x - 0.27), P(r * 0.22, a + 0.3, x - 0.27)];
      g.quad(...q, M.chumbo, 0.6, [1, 0, 0]);
    }
  }

  pistao(parte, a, b, r = 0.055) {
    const g = this.partes[parte], m = mistura(a, b, 0.56);
    g.cil(a, m, r, r, M.chumbo, 6, false); g.cil(m, b, r * 0.55, r * 0.55, M.claro, 4, false);
    if (this.det) for (const p of [a, b]) g.bloco(p, [r * 2.6, r * 2.6, r * 2.6], M.chumbo, 0);
  }

  antena(parte, [x, y, z], h) {
    const g = this.partes[parte];
    g.cil([x, y, z], [x - 0.05, y + 0.1, z], 0.035, 0.03, M.ferro, 6);
    g.cil([x - 0.05, y + 0.1, z], [x - h * 0.28, y + h, z], 0.011, 0.005, M.preto, 4);
  }

  farol(parte, [x, y, z], r = 0.08) {
    const g = this.partes[parte];
    g.torno([0, y, z], [[x - 0.12, r * 1.05], [x - 0.02, r * 1.4], [x + 0.03, r * 1.25], [x + 0.02, r]], this.det ? 10 : 6, M.chumbo);
    g.torno([0, y, z], [[x + 0.02, r], [x + 0.021, 0.001]], this.det ? 10 : 6, luz('#ffe4b8', 5));
  }

  // o disco que segura a nave no ar
  sapata(x, y, z, r) {
    const g = this.partes.casco, l = this.det ? 14 : 8;
    const d = (perfil, op) => g.sob([x, y, z], [0, 0, Math.PI / 2], () => g.torno([0, 0, 0], perfil, l, op));
    d([[0.09, r * 0.6], [0.02, r], [-0.07, r * 0.95], [-0.085, r * 0.74]], M.chumbo);
    d([[-0.085, r * 0.74], [-0.055, r * 0.66], [-0.056, r * 0.4]], luz('#5aa8d8', 1.4));
    if (!this.det) return;
    d([[-0.056, r * 0.4], [-0.095, r * 0.3], [-0.096, 0.001]], M.ferro);
    g.cil([x, y + 0.02, z], [x, y + 0.26, z], r * 0.3, r * 0.22, M.ferro, 8, false);
  }

  // canos e caixas soltos num trecho: a miudeza que faz escala
  tralha(parte, n, onde, tam = 1) {
    if (!this.det) return;
    const g = this.partes[parte], e = this.enfeite;
    for (let i = 0; i < n * 0.6; i++) {
      const [x, y, z] = onde(e()), r = e(), s = tam * (0.6 + e() * 0.6);
      if (r < 0.34) g.bloco([x, y + 0.04 * s, z], [0.2 * s, 0.09 * s, 0.14 * s], e() < 0.5 ? M.chumbo : M.ferro, 0.018);
      else if (r < 0.55) { g.cil([x, y - 0.02, z], [x, y + 0.1 * s, z], 0.055 * s, 0.05 * s, M.aco, 8); g.cil([x, y + 0.1 * s, z], [x, y + 0.13 * s, z], 0.03 * s, 0.03 * s, M.latao, 6); }
      else if (r < 0.78) { for (let k = 0; k < 4; k++) g.bloco([x + k * 0.05 * s, y + 0.045 * s, z], [0.018, 0.09 * s, 0.17 * s], M.chumbo, 0); g.bloco([x + 0.075 * s, y + 0.005, z], [0.22 * s, 0.03, 0.2 * s], M.ferro, 0.008); }
      else g.cano([[x - 0.14 * s, y, z], [x - 0.08 * s, y + 0.1 * s, z + 0.03], [x + 0.1 * s, y + 0.09 * s, z - 0.02], [x + 0.17 * s, y - 0.01, z]], 0.018, e() < 0.5 ? M.mangueira : M.cobre, 5, 7);
    }
  }

  // piloto sentado em `pos`; `deita` inclina o tronco para trás (negativo: debruçado, de moto)
  piloto(pos, deita = 0.1) {
    const g = this.partes.casco, d = this.det, n = d ? 7 : 5;
    this.pivo = [...pos];
    g.comoVivo(() => {
      g.bloco([pos[0] - 0.01, pos[1], pos[2]], [0.3, 0.2, 0.34], M.pano, 0.07);
      g.sob(pos, [0, 0, deita], () => {
        g.loft([rodela(0.05, 0.13, 0.17, n), rodela(0.2, 0.125, 0.165, n), rodela(0.4, 0.17, 0.25, n), rodela(0.52, 0.14, 0.27, n), rodela(0.6, 0.07, 0.1, n)], M.pano, { quina: () => 0.2 });
        for (const s of [-1, 1]) {
          g.bloco([0, 0.51, s * 0.25], [0.24, 0.13, 0.17], M.piloto, 0.05, [s * 0.35, 0, 0]);
          g.cil([0.165, 0.08, s * 0.09], [0.12, 0.55, s * 0.15], 0.025, 0.025, M.couro, 5);
        }
        g.bloco([0.14, 0.34, 0], [0.08, 0.13, 0.2], M.ferro, 0.025);
        g.bloco([-0.21, 0.34, 0], [0.16, 0.36, 0.3], M.chumbo, 0.05);
        g.bloco([-0.3, 0.36, 0], [0.04, 0.22, 0.18], M.piloto, 0.012);
        if (d) for (const s of [-1, 1]) { g.cil([-0.24, 0.5, s * 0.1], [-0.24, 0.62, s * 0.1], 0.04, 0.04, M.latao, 8); g.cano([[-0.24, 0.6, s * 0.1], [-0.2, 0.74, s * 0.2], [-0.04, 0.68, s * 0.17], [0.11, 0.69, s * 0.06]], 0.022, M.preto, 5, 8); }
        // capacete: casco pintado, viseira, crista e bocal
        g.cil([0, 0.57, 0], [0.01, 0.66, 0], 0.065, 0.06, M.preto, 8, false);
        const cab = [rodela(0.63, 0.09, 0.085, n, 0.02), rodela(0.68, 0.155, 0.14, n, 0.015), rodela(0.77, 0.17, 0.155, n, 0), rodela(0.85, 0.145, 0.135, n, -0.01), rodela(0.905, 0.08, 0.075, n, -0.015)];
        g.loft(cab, M.piloto, { tampas: [true, true], quina: () => 0.15 });
        for (let i = -2; i < 2; i++) { const a = i * 0.45 + 0.22, b = a + 0.46, P = (t, y, r) => [Math.cos(t) * r + 0.012, y, Math.sin(t) * r * 0.92]; g.quad(P(a, 0.715, 0.178), P(a, 0.8, 0.178), P(b, 0.8, 0.178), P(b, 0.715, 0.178), M.vidro, 0, [Math.cos((a + b) / 2), 0.1, Math.sin((a + b) / 2)]); }
        g.bloco([0.135, 0.665, 0], [0.1, 0.075, 0.12], M.ferro, 0.025);
        g.bloco([-0.02, 0.915, 0], [0.24, 0.035, 0.045], M.branco, 0.012);
        for (const s of [-1, 1]) g.cil([0, 0.76, s * 0.14], [0, 0.76, s * 0.182], 0.05, 0.04, M.chumbo, 8);
        // braços até o manche
        for (const s of [-1, 1]) {
          const ombro = [0.02, 0.47, s * 0.27], cotovelo = [0.2, 0.24, s * 0.31], mao = [0.43, 0.3, s * 0.17];
          g.cil(ombro, cotovelo, 0.075, 0.06, M.pano, 7); g.cil(cotovelo, mao, 0.058, 0.045, M.pano, 7);
          g.bloco(mao, [0.11, 0.08, 0.09], M.couro, 0.025);
          g.cil([0.2, 0.0, s * 0.1], [0.5, 0.1, s * 0.15], 0.09, 0.065, M.pano, 7);
          g.cil([0.5, 0.1, s * 0.15], [0.68, -0.12, s * 0.15], 0.06, 0.05, M.couro, 7);
        }
      });
    });
    // manche e encosto não balançam
    g.sob(pos, [0, 0, deita], () => {
      g.cil([0.48, 0.04, 0], [0.44, 0.3, 0], 0.03, 0.025, M.ferro, 6);
      g.cil([0.44, 0.3, -0.21], [0.44, 0.3, 0.21], 0.018, 0.018, M.preto, 6);
      g.bloco([-0.33, 0.22, 0], [0.07, 0.52, 0.44], M.ferro, 0.025);
    });
  }
}

export { anel, perfil, mais };
