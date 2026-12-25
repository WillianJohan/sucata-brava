// As cinco naves. Medidas em metros, no espaço da nave: x para a frente, y para cima, z para a direita.
import { PECAS } from '../../../nucleo/dados/naves.js';
import * as THREE from '../../../vendor/three/three.module.js';
import { M, Obra, anel, gomo, luz, mais, perfil } from './pecas.js';
import { DADOS, INDICE } from './sombra.js';

const LADOS = [-1, 1], peca = (s, nome) => `${nome}${s < 0 ? 'E' : 'D'}`;
// reflete um anel para o lado `s`
const lado = (s, aneis) => aneis.map((a) => a.map(([x, y, z]) => [x, y, z * s]));
// aleta em pé: seções por altura, cada uma [y, z, bordo de ataque, bordo de fuga, meia espessura]
const aleta = (s, secoes) => secoes.map(([y, z, xa, xf, e]) => {
  const c = xa - xf;
  return [[xa, y, s * z], [xa - c * 0.18, y, s * (z + e)], [xf + c * 0.3, y, s * (z + e * 0.8)], [xf, y, s * (z + e * 0.1)], [xf, y, s * (z - e * 0.15)], [xf + c * 0.3, y, s * (z - e * 0.6)], [xa - c * 0.18, y, s * (z - e * 0.7)]];
});

// traseira do casco: grelha, dois escapes, lanternas e cabos; é o que se vê o tempo todo
function rabo(o, x, y, larga, alta) {
  const g = o.partes.casco;
  o.grade('casco', [x - 0.02, y + alta * 0.08, 0], larga * 1.25, alta * 0.95, { n: 8, quente: 0.5 });
  for (const s of LADOS) {
    g.torno([0, y - alta * 0.56, s * larga * 0.5], [[x - 0.34, 0.085, M.queimado], [x - 0.3, 0.098, M.chumbo], [x + 0.1, 0.08]], o.det ? 9 : 6, M.chumbo);
    g.torno([0, y - alta * 0.56, s * larga * 0.5], [[x - 0.2, 0.001], [x - 0.34, 0.082]], o.det ? 9 : 6, M.piche);
    g.bloco([x - 0.08, y + alta * 0.7, s * larga * 0.72], [0.07, 0.07, larga * 0.28], M.chumbo, 0.015);
    g.bloco([x - 0.125, y + alta * 0.7, s * larga * 0.72], [0.02, 0.035, larga * 0.2], luz('#ff1c0c', 5), 0);
  }
  if (!o.det) return;
  g.cano([[x + 0.2, y + alta * 0.8, -larga * 0.5], [x - 0.22, y + alta * 0.75, -larga * 0.3], [x - 0.16, y - alta * 0.45, -larga * 0.15], [x + 0.1, y - alta * 0.7, 0]], 0.035, M.mangueira);
  g.cano([[x + 0.15, y + alta * 0.6, larga * 0.7], [x - 0.2, y + alta * 0.2, larga * 0.82], [x - 0.05, y - alta * 0.5, larga * 0.85]], 0.025, M.cobre);
  for (let i = -2; i <= 2; i++) g.bloco([x - 0.11, y - alta * 0.5, i * larga * 0.1], [0.09, 0.09, 0.06], i % 2 ? M.ocre : M.ferro, 0.015);
}

// nacele facetada com turbina: boca na frente, bocal atrás, chapas no meio
function nacele(o, parte, { x0, x1, y, z, w, h, r, ch = 0.4, pinta, numero = '' }) {
  const c = x1 - x0, A = (x, k) => anel(x, w * k, h * k, Math.min(w, h) * ch * k, y, z);
  const aneis = [A(x0 + 0.3, 0.92), A(x0 + c * 0.34, 1.02), A(x0 + c * 0.72, 1.08), A(x1 - 0.06, 0.96)];
  o.corpo(parte, aneis, (i, k) => ({ comp: c * 0.34, larg: 0.6, alto: 0.03, pintada: pinta?.(i, k), numero: numero && i === 1 && k === 0 ? numero : '' }), { casca: false, tripas: 0.3 });
  // o motor por dentro: câmara em gomos, canos em volta e o anel que fecha as pontas
  const g = o.partes[parte], R = Math.min(w, h) * 0.68, l = o.det ? 12 : 8;
  g.torno([0, y, z], [[x0 + 0.46, R * 0.62, M.queimado], [x0 + c * 0.3, R * 1.02, M.chumbo], [x0 + c * 0.34, R * 0.8, M.cobre], [x0 + c * 0.44, R * 0.84, M.ferro], [x0 + c * 0.6, R * 0.66, M.chumbo], [x0 + c * 0.66, R, M.ferro], [x1 - 0.34, R * 0.94]], l, M.ferro);
  if (o.det) for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 + 0.3, P = (px, k) => [px, y + Math.cos(a) * R * k, z + Math.sin(a) * R * k];
    g.cano([P(x0 + 0.5, 0.8), P(x0 + c * 0.3, 1.18), P(x0 + c * 0.55, 0.95), P(x1 - 0.45, 1.12)], 0.026, i % 3 ? M.cobre : M.mangueira, 4, 8);
    g.bloco(P(x0 + c * 0.3, 1.06), [0.09, 0.07, 0.07], M.chumbo, 0.014, [a, 0, 0]);
  }
  for (const [i, sentido, raio] of [[0, -1, r * 1.02], [3, 1, r * 0.98]]) for (let k = 0; k < 8; k++) {
    const A = aneis[i][k], B = aneis[i][(k + 1) % 8], no = (p) => { const d = Math.hypot(p[1] - y, p[2] - z) / raio; return [p[0], y + (p[1] - y) / d, z + (p[2] - z) / d]; };
    g.quad(A, B, no(B), no(A), M.chumbo, 0.3, [sentido, 0, 0]);
  }
  for (const i of [1, 2]) for (let k = 0; k < 8; k++) g.cil(aneis[i][k], aneis[i][(k + 1) % 8], 0.028, 0.028, M.chumbo, o.det ? 5 : 3, false);
  o.entrada(parte, x1 + 0.02, y, z, r * 0.98);
  o.bocal(parte, x0, y, z, r);
  o.bocas.push({ x: x0 - 0.05, y, z, r: r * 0.7 });
}

const FAZER = {
  // pinças: casco baixo, dois motores juntos e dois pontões com garras, largos, com radiador atrás
  caranguejo(o) {
    const casco = o.partes.casco, A = anel;
    o.corpo('casco', [A(-2.2, 0.5, 0.25, 0.13, 0.12), A(-1.3, 0.68, 0.34, 0.16, 0.12), A(-0.35, 0.72, 0.36, 0.17, 0.1), A(0.95, 0.64, 0.31, 0.15, 0.07), A(2.0, 0.42, 0.2, 0.1, 0.02)],
      (i, k) => (i === 2 && k === 0 ? false : { comp: 0.8, larg: 0.56, pintada: i === 3 && (k === 0 || k === 1 || k === 7), numero: i === 3 && k === 0 ? '37' : '' }));
    // poço do piloto: bordas, para-brisa baixo e arco de proteção
    for (const s of LADOS) {
      casco.bloco([0.3, 0.47, s * 0.47], [1.35, 0.16, 0.17], M.chumbo, 0.05);
      casco.cil([-0.35, 0.45, s * 0.42], [-0.55, 1.12, s * 0.27], 0.045, 0.045, M.ferro, 7);
      casco.cil([-0.55, 1.12, s * 0.27], [-1.15, 0.5, s * 0.3], 0.035, 0.035, M.ferro, 6);
      casco.laje([[1.05, 0.4, s * 0.52], [0.72, 0.72, s * 0.34], [0.5, 0.72, s * 0.4], [0.5, 0.45, s * 0.55]], [0.2, 0.3, s], 0.05, 0.015, M.azul);
    }
    casco.cil([-0.55, 1.12, -0.27], [-0.55, 1.12, 0.27], 0.045, 0.045, M.ferro, 7);
    casco.laje([[1.07, 0.42, -0.42], [1.07, 0.42, 0.42], [0.78, 0.72, 0.3], [0.78, 0.72, -0.3]], [0.7, 0.7, 0], 0.035, 0.012, M.chumbo);
    casco.laje([[0.99, 0.51, -0.3], [0.99, 0.51, 0.3], [0.84, 0.66, 0.23], [0.84, 0.66, -0.23]].map((p) => mais(p, [0.71, 0.71, 0], 0.012)), [0.7, 0.7, 0], 0.01, 0, M.vidro);
    o.piloto([0.12, 0.34, 0], 0.12);
    // dorso: tampas, radiador em persiana e tralha
    for (let i = 0; i < 5; i++) casco.bloco([-1.0 - i * 0.16, 0.52, 0], [0.07, 0.07, 0.5], M.chumbo, 0.018, [0, 0, -0.4]);
    o.tralha('casco', 16, (t) => [-0.6 - t * 1.4, 0.45, (o.enfeite() - 0.5) * 0.7]);
    for (const s of LADOS) casco.cano([[1.6, 0.1, s * 0.55], [0.7, 0.28, s * 0.72], [-0.5, 0.12, s * 0.66], [-1.4, 0.42, s * 0.5], [-2.15, 0.3, s * 0.35]], 0.04, s < 0 ? M.cobre : M.mangueira);
    o.antena('casco', [-1.75, 0.45, 0.3], 1.2);
    rabo(o, -2.24, 0.12, 0.5, 0.26);
    for (const s of LADOS) {
      nacele(o, peca(s, 'motor'), { x0: -3.25, x1: -0.55, y: 0.34, z: s * 1.02, w: 0.38, h: 0.4, r: 0.35, numero: s > 0 ? '37' : '', pinta: (i, k) => i === 1 && (k === 0 || k === 1 || k === 7) });
      // asa curta e grossa, e o pontão da pinça
      const p = peca(s, 'asa');
      o.asa(p, lado(s, [perfil(0.66, 0.75, -0.95, 0, 0.14), perfil(1.3, 0.62, -0.85, -0.04, 0.1), perfil(1.92, 0.8, -1.0, -0.1, 0.12)]), { pintada: (i) => i === 1 && s > 0 });
      o.corpo(p, lado(s, [A(-1.25, 0.34, 0.27, 0.11, -0.08, 2.17), A(-0.3, 0.4, 0.33, 0.14, -0.06, 2.2), A(0.75, 0.38, 0.31, 0.13, -0.06, 2.2), A(1.5, 0.26, 0.22, 0.09, -0.08, 2.16)]),
        (i, k) => ({ comp: 0.66, larg: 0.5, pintada: i <= 1 && (k === 0 || (i === 0 && (k === 1 || k === 7))) }), { tripas: 0.6 });
      o.grade(p, [-1.34, -0.08, s * 2.17], 0.56, 0.4, { n: 6, quente: 0.22 });
      // as duas garras, curvadas uma para a outra
      const garra = (zs, y) => lado(s, [A(1.35, 0.13, 0.14, 0.05, y, zs[0]), A(2.15, 0.11, 0.13, 0.05, y, zs[1]), A(2.75, 0.08, 0.09, 0.035, y, zs[2]), A(3.2, 0.015, 0.02, 0.008, y - 0.04, zs[3])]);
      o.corpo(p, garra([2.38, 2.55, 2.4, 2.02], -0.06), () => ({ comp: 0.7, larg: 0.25 }), { fundo: 0.035, tripas: 0, ossos: false });
      o.corpo(p, garra([1.95, 1.78, 1.82, 1.98], -0.13), () => ({ comp: 0.7, larg: 0.25 }), { fundo: 0.035, tripas: 0, ossos: false });
      o.pistao(p, [0.6, 0.28, s * 2.05], [2.1, 0.08, s * 2.47]);
      o.pistao(p, [0.3, 0.08, s * 0.75], [0.9, 0.0, s * 1.9], 0.045);
      o.partes[p].cano([[1.0, 0.28, s * 2.3], [0.2, 0.34, s * 1.9], [-0.3, 0.2, s * 1.3], [-0.9, 0.55, s * 1.05]], 0.032, M.mangueira);
      o.tralha(p, 6, (t) => [-0.9 + t * 1.8, 0.27, s * (2.05 + o.enfeite() * 0.3)]);
      o.partes[p].torno([0, -0.42, s * 2.19], [[-0.5, 0.001], [-0.35, 0.13], [0.35, 0.13], [0.5, 0.001]], 8, M.ferro);
      // aletas em V
      o.asa('cauda', aleta(s, [[0.46, 0.42, -1.35, -2.45, 0.075], [0.95, 0.6, -1.85, -2.72, 0.055], [1.55, 0.8, -2.45, -3.02, 0.03]]), { pintada: (i) => i === 1, comp: 0.7, larg: 0.45 });
      o.partes.cauda.bloco([-2.72, 1.58, s * 0.81], [0.6, 0.07, 0.11], M.chumbo, 0.025);
      o.pistao('cauda', [-1.75, 0.42, s * 0.25], [-2.2, 0.86, s * 0.56], 0.035);
    }
    o.partes.cauda.cil([-2.35, 0.95, -0.62], [-2.35, 0.95, 0.62], 0.04, 0.04, M.ferro, 7);
    // mandíbula: cunha larga com faróis e dentes
    o.corpo('bico', [A(2.02, 0.56, 0.19, 0.09, 0.0), A(2.6, 0.64, 0.17, 0.08, -0.06), A(3.12, 0.48, 0.09, 0.045, -0.14)], (i, k) => ({ comp: 0.6, larg: 0.42, pintada: i === 1 && k === 0 }), { tripas: 0.4, tampasChapa: [false, true] });
    for (const s of LADOS) { o.farol('bico', [3.0, -0.02, s * 0.4], 0.075); o.pistao('bico', [1.7, -0.2, s * 0.45], [2.7, -0.22, s * 0.5], 0.045); }
    for (let i = -4; i <= 4; i++) o.partes.bico.bloco([3.16, -0.17, i * 0.095], [0.16, 0.06, 0.035], M.chumbo, 0.012, [0, 0, -0.3]);
    o.sapata(1.3, -0.4, 0, 0.34); o.sapata(-1.2, -0.4, 0, 0.36);
  },

  // flecha: fuselagem fina, motores compridos colados e uma barbatana enorme
  agulha(o) {
    const casco = o.partes.casco, A = anel;
    o.corpo('casco', [A(-2.62, 0.2, 0.2, 0.09, 0.14), A(-1.75, 0.34, 0.29, 0.14, 0.1), A(-0.65, 0.43, 0.34, 0.17, 0.07), A(0.65, 0.37, 0.29, 0.15, 0.04), A(2.2, 0.23, 0.2, 0.09, 0.0)],
      (i, k) => (i === 2 && k === 0 ? false : { comp: 0.85, larg: 0.34, pintada: i === 3 && (k <= 1 || k === 7), numero: i === 1 && k === 0 ? '8' : '' }), { tripas: 0.5 });
    for (const s of LADOS) {
      casco.bloco([0.0, 0.42, s * 0.31], [1.35, 0.12, 0.12], M.chumbo, 0.04);
      casco.cano([[0.85, 0.34, s * 0.3], [0.45, 0.92, s * 0.22], [-0.35, 1.08, s * 0.2], [-0.95, 0.42, s * 0.26]], 0.028, M.ferro, 6, 10);
      casco.laje([[0.95, 0.33, s * 0.3], [0.55, 0.62, s * 0.27], [0.2, 0.55, s * 0.36], [0.2, 0.4, s * 0.38]], [0.2, 0.3, s], 0.035, 0.012, M.azul);
      casco.cano([[1.9, 0.0, s * 0.3], [0.7, -0.05, s * 0.45], [-0.6, 0.12, s * 0.5], [-1.6, 0.26, s * 0.42]], 0.035, M.cobre);
    }
    casco.laje([[0.97, 0.34, -0.26], [0.97, 0.34, 0.26], [0.56, 0.7, 0.19], [0.56, 0.7, -0.19]], [0.66, 0.75, 0], 0.03, 0.01, M.vidro);
    for (const z of LADOS) casco.cil([0.97, 0.33, z * 0.27], [0.55, 0.71, z * 0.2], 0.022, 0.022, M.chumbo, 6);
    casco.cil([0.55, 0.71, -0.2], [0.55, 0.71, 0.2], 0.022, 0.022, M.chumbo, 6);
    o.piloto([0.05, 0.22, 0], 0.42);
    o.tralha('casco', 10, (t) => [-0.8 - t * 1.5, 0.42, (o.enfeite() - 0.5) * 0.34]);
    o.antena('casco', [-1.2, 0.42, 0.18], 1.0);
    rabo(o, -2.66, 0.14, 0.24, 0.2);
    for (const s of LADOS) {
      nacele(o, peca(s, 'motor'), { x0: -3.3, x1: -0.2, y: 0.3, z: s * 0.86, w: 0.3, h: 0.31, r: 0.28, ch: 0.55, pinta: (i, k) => i === 1 && (k <= 1 || k === 7) });
      for (const x of [-2.2, -0.9]) o.pistao(peca(s, 'motor'), [x + 0.2, 0.1, s * 0.3], [x, 0.28, s * 0.62], 0.05);
      const p = peca(s, 'asa');
      o.asa(p, lado(s, [perfil(0.42, 0.55, -1.35, -0.04, 0.085), perfil(1.3, -0.45, -1.6, -0.08, 0.06), perfil(2.12, -1.15, -1.9, -0.12, 0.05)]), { pintada: (i) => i === 1, comp: 0.7, larg: 0.5, numero: s < 0 ? '8' : '' });
      o.corpo(p, lado(s, [A(-2.15, 0.07, 0.08, 0.035, -0.12, 2.17), A(-1.3, 0.13, 0.14, 0.06, -0.12, 2.17), A(-0.55, 0.1, 0.11, 0.05, -0.12, 2.17), A(0.15, 0.012, 0.012, 0.005, -0.12, 2.17)]), () => ({ comp: 0.7, larg: 0.2 }), { fundo: 0.03, tripas: 0, ossos: false });
      o.grade(p, [-2.2, -0.12, s * 2.17], 0.13, 0.13, { n: 3, quente: 0.3 });
      o.partes[p].cano([[-0.2, 0.08, s * 0.5], [-0.8, 0.03, s * 1.2], [-1.4, 0.0, s * 2.0]], 0.02, M.mangueira);
      o.asa('cauda', lado(s, [perfil(0.24, -2.0, -2.75, 0.14, 0.04), perfil(0.95, -2.75, -3.15, 0.34, 0.02)]), { comp: 0.6, larg: 0.4 });
      o.pistao('cauda', [-1.7, 0.4, s * 0.14], [-2.45, 0.98, s * 0.07], 0.03);
    }
    // barbatana
    o.asa('cauda', aleta(1, [[0.34, 0, -1.25, -2.85, 0.085], [1.05, 0, -2.15, -3.15, 0.065], [2.05, 0, -3.05, -3.5, 0.03]]), { pintada: (i) => i === 1, comp: 0.75, larg: 0.55, numero: '8' });
    o.partes.cauda.cil([-3.0, 2.05, 0], [-3.75, 2.12, 0], 0.03, 0.008, M.chumbo, 6);
    o.partes.cauda.bloco([-3.25, 2.05, 0], [0.12, 0.05, 0.08], luz('#ff1c0c', 5), 0);
    // agulha
    o.corpo('bico', [A(2.22, 0.21, 0.19, 0.085, 0.0), A(3.1, 0.13, 0.12, 0.055, -0.05), A(4.0, 0.06, 0.055, 0.025, -0.09), A(4.7, 0.012, 0.012, 0.005, -0.11)], () => ({ comp: 0.65, larg: 0.2 }), { fundo: 0.04, tripas: 0.3 });
    for (const s of LADOS) {
      o.partes.bico.cil([2.3, -0.12, s * 0.27], [4.15, -0.16, s * 0.1], 0.03, 0.018, M.claro, 6);
      o.partes.bico.laje([[2.35, -0.02, s * 0.2], [2.9, -0.04, s * 0.15], [2.5, -0.06, s * 0.66], [2.3, -0.06, s * 0.66]], [0, 1, 0], 0.035, 0.012, M.chumbo, { fundo: true });
      o.pistao('bico', [2.0, 0.18, s * 0.12], [2.45, 0.36, s * 0.06], 0.035);
    }
    o.farol('bico', [2.75, 0.14, 0], 0.055);
    // suporte das armas
    casco.bloco([-2.6, 0.52, 0], [0.34, 0.34, 0.14], M.ferro, 0.04);
    casco.cil([-2.6, 0.62, 0], [-2.9, 0.76, 0], 0.055, 0.05, M.ferro, 7);
    o.partes.bico.bloco([2.4, 0.3, 0], [0.36, 0.26, 0.14], M.ferro, 0.035);
    o.sapata(1.2, -0.3, 0, 0.23); o.sapata(-1.4, -0.3, 0, 0.27);
  },

  // bigorna: bloco largo em degraus, lâmina de trator e motores quadrados de radiador enorme
  bigorna(o) {
    const casco = o.partes.casco, A = anel;
    o.corpo('casco', [A(-2.2, 0.86, 0.5, 0.2, 0.14), A(-1.15, 1.02, 0.62, 0.24, 0.12), A(-0.1, 1.06, 0.64, 0.26, 0.1), A(1.0, 1.0, 0.56, 0.24, 0.06), A(2.05, 0.86, 0.4, 0.18, -0.02)],
      (i, k) => ({ comp: 0.8, larg: 0.62, alto: 0.035, pintada: i === 3 && (k === 0 || k === 1 || k === 7), numero: i === 3 && k === 0 ? '52' : '' }), { fundo: 0.09 });
    // segundo andar, onde senta a torre
    o.corpo('casco', [A(-1.55, 0.5, 0.11, 0.07, 0.82), A(-0.65, 0.62, 0.15, 0.09, 0.84), A(0.3, 0.55, 0.12, 0.08, 0.8)], () => ({ comp: 0.6, larg: 0.45 }), { fundo: 0.04, tripas: 0, ossos: false });
    casco.cil([-0.4, 0.9, 0], [-0.4, 1.02, 0], 0.46, 0.42, M.ferro, 12);
    // cúpula blindada com o piloto de cabeça de fora
    for (let i = 0; i < 9; i++) {
      const a = (i - 4) * 0.62, c = Math.cos(a), s = Math.sin(a);
      casco.bloco([0.95 + c * 0.46, 0.83, s * 0.46], [0.09, 0.3, 0.27], i % 3 ? M.chumbo : M.piloto, 0.03, [0, -a, -0.2]);
    }
    for (const s of LADOS) casco.laje([[1.62, 0.66, s * 0.1], [1.62, 0.66, s * 0.56], [1.4, 0.94, s * 0.44], [1.4, 0.94, s * 0.08]], [0.78, 0.62, 0], 0.05, 0.015, M.azul);
    for (const s of LADOS) casco.cil([0.45, 0.75, s * 0.5], [0.45, 1.3, s * 0.42], 0.04, 0.04, M.ferro, 7);
    casco.cil([0.45, 1.3, -0.44], [0.45, 1.3, 0.44], 0.04, 0.04, M.ferro, 7);
    o.piloto([0.85, 0.47, 0], 0.06);
    // chaminés, tanques e canos no dorso
    for (const s of LADOS) {
      casco.cil([-1.6, 0.66, s * 0.66], [-1.95, 1.35, s * 0.7], 0.13, 0.11, M.queimado, 10); casco.cil([-1.95, 1.35, s * 0.7], [-2.02, 1.48, s * 0.71], 0.14, 0.14, M.chumbo, 10, false); casco.cil([-1.95, 1.34, s * 0.7], [-1.99, 1.43, s * 0.705], 0.001, 0.1, M.piche, 10, false);
      casco.torno([-0.55, 0.8, s * 0.8], [[-0.55, 0.001], [-0.5, 0.14, M.oliva], [-0.3, 0.165, M.chumbo], [-0.24, 0.165, M.oliva], [0.3, 0.165, M.chumbo], [0.36, 0.165, M.oliva], [0.55, 0.14], [0.6, 0.001]], o.det ? 10 : 6, M.oliva);
      casco.cano([[1.7, 0.3, s * 0.9], [0.8, 0.62, s * 0.95], [-0.2, 0.66, s * 1.02], [-1.0, 0.5, s * 1.08], [-1.9, 0.6, s * 0.85]], 0.055, M.mangueira);
      casco.cano([[1.6, 0.52, s * 0.6], [0.4, 0.8, s * 0.62], [-1.4, 0.85, s * 0.42]], 0.03, M.cobre);
    }
    o.tralha('casco', 20, (t) => [-1.8 + t * 2.6, 0.8, (o.enfeite() < 0.5 ? -1 : 1) * (0.55 + o.enfeite() * 0.3)], 1.2);
    o.antena('casco', [-1.7, 0.75, -0.55], 1.5); o.antena('casco', [-1.55, 0.75, -0.72], 0.95);
    rabo(o, -2.26, 0.14, 0.86, 0.48);
    for (const s of LADOS) {
      nacele(o, peca(s, 'motor'), { x0: -3.3, x1: -0.35, y: 0.32, z: s * 1.62, w: 0.53, h: 0.54, r: 0.46, ch: 0.26, numero: s < 0 ? '52' : '', pinta: (i, k) => i === 1 && (k === 0 || k === 1 || k === 7) });
      // ombreira: laje grossa com saia blindada
      const p = peca(s, 'asa');
      o.corpo(p, lado(s, [A(-0.55, 0.3, 0.3, 0.1, -0.14, 2.2), A(0.3, 0.38, 0.36, 0.13, -0.12, 2.22), A(1.35, 0.36, 0.33, 0.12, -0.12, 2.2), A(1.95, 0.24, 0.2, 0.08, -0.18, 2.12)]),
        (i, k) => ({ comp: 0.66, larg: 0.5, alto: 0.035, pintada: i === 1 && (k <= 2 || k >= 6) }), { tripas: 0.5 });
      o.grade(p, [-0.64, -0.14, s * 2.2], 0.5, 0.44, { n: 5 });
      o.asa(p, lado(s, [perfil(0.95, 1.55, -0.25, -0.28, 0.16), perfil(1.95, 1.4, -0.3, -0.24, 0.14)]), { comp: 0.7, larg: 0.5 });
      o.pistao(p, [1.6, 0.02, s * 1.2], [1.4, 0.24, s * 2.1], 0.06);
      o.partes[p].cano([[0.8, 0.26, s * 2.25], [0.0, 0.4, s * 2.3], [-0.5, 0.2, s * 2.05]], 0.05, M.mangueira);
      o.tralha(p, 6, (t) => [-0.2 + t * 1.4, 0.27, s * (2.05 + o.enfeite() * 0.3)]);
      // cauda em H
      o.asa('cauda', aleta(s, [[0.55, 0.82, -1.3, -2.45, 0.09], [1.15, 0.9, -1.95, -2.75, 0.07], [1.62, 0.96, -2.35, -3.0, 0.05]]), { pintada: (i) => i === 1, comp: 0.6, larg: 0.45 });
      o.pistao('cauda', [-1.5, 0.75, s * 0.6], [-2.2, 1.2, s * 0.9], 0.05);
    }
    o.asa('cauda', [perfil(-0.98, -2.35, -2.95, 1.58, 0.065), perfil(0, -2.45, -3.02, 1.6, 0.065), perfil(0.98, -2.35, -2.95, 1.58, 0.065)], { comp: 0.6, larg: 0.5 });
    // lâmina
    o.corpo('bico', [A(2.42, 1.3, 0.33, 0.1, -0.12), A(2.82, 1.52, 0.42, 0.14, -0.14), A(3.14, 1.48, 0.24, 0.09, -0.3)], (i, k) => ({ comp: 0.6, larg: 0.55, alto: 0.035, pintada: i === 0 && k === 0 }), { tripas: 0.5, tampasChapa: [false, true] });
    for (let i = -5; i <= 5; i++) o.partes.bico.bloco([3.2, -0.5, i * 0.26], [0.34, 0.09, 0.11], M.chumbo, 0.028, [0, 0, -0.35]);
    for (const s of LADOS) {
      o.pistao('bico', [1.7, 0.28, s * 0.62], [2.62, 0.2, s * 0.95], 0.09); o.pistao('bico', [1.6, -0.3, s * 0.75], [2.55, -0.32, s * 1.0], 0.07);
      o.farol('bico', [2.95, 0.36, s * 1.05], 0.1); o.farol('bico', [2.95, 0.36, s * 0.76], 0.065);
    }
    casco.bloco([2.2, 0.36, 0], [0.5, 0.2, 0.34], M.ferro, 0.05);
    for (const x of [1.2, -1.3]) for (const s of LADOS) o.sapata(x, -0.58, s * 0.55, 0.34);
  },

  // vespa: tórax, cintura fina, abdômen listrado com ferrão e asas puxadas para a frente
  vespa(o) {
    const casco = o.partes.casco, A = (x, ry, rz, y) => gomo(x, ry, rz, 10, y);
    o.corpo('casco', [A(-0.55, 0.15, 0.16, 0.2), A(0.05, 0.31, 0.37, 0.12), A(0.95, 0.33, 0.45, 0.09), A(1.65, 0.25, 0.33, 0.05), A(2.2, 0.16, 0.2, 0.0)],
      (i, k) => (i === 1 && (k === 0 || k === 1) ? false : { comp: 0.6, larg: 0.36, pintada: i === 2 && (k <= 1 || k >= 8), numero: i === 2 && k === 0 ? '6' : '' }), { fundo: 0.06 });
    for (const s of LADOS) {
      casco.bloco([0.45, 0.4, s * 0.29], [1.0, 0.11, 0.1], M.chumbo, 0.035);
      casco.laje([[1.45, 0.3, s * 0.32], [1.05, 0.62, s * 0.25], [0.85, 0.6, s * 0.31], [0.85, 0.36, s * 0.42]], [0.3, 0.3, s], 0.04, 0.012, M.azul);
      casco.cano([[1.9, 0.05, s * 0.28], [1.0, -0.12, s * 0.5], [0.0, 0.0, s * 0.4], [-0.6, 0.22, s * 0.18], [-1.2, 0.24, s * 0.34]], 0.035, s < 0 ? M.cobre : M.mangueira);
    }
    casco.laje([[1.45, 0.31, -0.28], [1.45, 0.31, 0.28], [1.05, 0.66, 0.21], [1.05, 0.66, -0.21]], [0.66, 0.75, 0], 0.03, 0.01, M.vidro);
    for (const s of LADOS) casco.cil([1.45, 0.3, s * 0.29], [1.04, 0.67, s * 0.22], 0.025, 0.025, M.chumbo, 6);
    casco.cil([1.04, 0.67, -0.22], [1.04, 0.67, 0.22], 0.025, 0.025, M.chumbo, 6);
    o.piloto([0.32, 0.3, 0], -0.42);
    // mastro da torre
    casco.cil([-0.4, 0.2, 0], [-0.4, 0.82, 0], 0.13, 0.11, M.ferro, 8);
    for (const s of LADOS) casco.cil([-0.05, 0.28, s * 0.26], [-0.4, 0.72, s * 0.05], 0.04, 0.035, M.chumbo, 6);
    // cintura: anéis como segmentos
    for (const x of [-0.6, -0.74, -0.88]) casco.torno([0, 0.24, 0], [[x - 0.05, 0.13], [x - 0.02, 0.2], [x + 0.03, 0.2], [x + 0.05, 0.13]], o.det ? 10 : 6, M.chumbo);
    casco.cil([-0.45, 0.22, 0], [-1.15, 0.34, 0], 0.11, 0.11, M.ferro, 8, false);
    o.tralha('casco', 8, (t) => [1.2 + t * 0.6, 0.34, (o.enfeite() - 0.5) * 0.4], 0.8);
    o.antena('casco', [0.0, 0.4, 0.24], 0.85);
    for (const s of LADOS) {
      nacele(o, peca(s, 'motor'), { x0: -2.9, x1: -0.4, y: 0.42, z: s * 0.86, w: 0.33, h: 0.33, r: 0.29, ch: 0.56, pinta: (i, k) => i === 1 && (k <= 1 || k === 7) });
      for (const x of [-1.5, -0.9]) o.pistao(peca(s, 'motor'), [x + 0.5, 0.2, s * 0.25], [x, 0.4, s * 0.58], 0.055);
      const p = peca(s, 'asa');
      o.asa(p, lado(s, [perfil(0.4, 0.5, -0.75, 0.04, 0.09), perfil(1.4, 0.95, -0.05, 0.02, 0.065), perfil(2.35, 1.5, 0.7, 0.0, 0.05)]), { pintada: (i) => i === 1, comp: 0.6, larg: 0.45, numero: s > 0 ? '6' : '' });
      o.asa(p, aleta(s, [[-0.65, 2.45, 0.85, 0.3, 0.025], [0.04, 2.36, 1.55, 0.55, 0.055], [0.42, 2.34, 1.0, 0.6, 0.025]]), { comp: 0.5, larg: 0.4 });
      o.partes[p].torno([0, 0.02, s * 2.36], [[0.45, 0.001], [0.6, 0.1], [1.4, 0.11], [1.75, 0.05], [1.95, 0.001]], o.det ? 9 : 6, M.chumbo);
      o.partes[p].cano([[1.2, 0.1, s * 2.2], [0.3, 0.16, s * 1.3], [-0.1, 0.22, s * 0.5]], 0.028, M.mangueira);
      o.pistao(p, [0.5, -0.08, s * 0.4], [0.55, -0.06, s * 1.5], 0.04);
      // asinhas de trás, na cauda
      o.asa('cauda', lado(s, [perfil(0.3, -1.7, -2.5, 0.55, 0.045), perfil(1.2, -2.4, -2.9, 1.02, 0.025)]), { pintada: (i) => i === 0, comp: 0.55, larg: 0.4 });
      o.grade('cauda', [-2.95, 0.42, s * 0.3], 0.16, 0.2, { n: 3, quente: 0.3 });
    }
    // abdômen: gomos pintados, listrados
    o.corpo('cauda', [A(-1.1, 0.15, 0.16, 0.34), A(-1.6, 0.36, 0.38, 0.4), A(-2.1, 0.41, 0.43, 0.43), A(-2.62, 0.33, 0.35, 0.45), A(-3.1, 0.17, 0.18, 0.47)],
      (i, k) => ({ comp: 0.6, larg: 0.34, alto: 0.032, pintada: i === 1 || i === 3 }), { fundo: 0.06 });
    o.partes.cauda.torno([0, 0.47, 0], [[-3.75, 0.001], [-3.35, 0.07, M.latao], [-3.22, 0.13, M.chumbo], [-3.08, 0.17]], o.det ? 9 : 6, M.chumbo);
    o.partes.cauda.bloco([-3.18, 0.63, 0], [0.09, 0.05, 0.1], luz('#ff1c0c', 5), 0);
    o.asa('cauda', aleta(1, [[0.7, 0, -1.85, -2.85, 0.05], [1.45, 0, -2.8, -3.3, 0.022]]), { comp: 0.55, larg: 0.4 });
    // ferrão da frente, caído
    const B = (x, ry, rz, y) => gomo(x, ry, rz, 8, y);
    o.corpo('bico', [B(2.18, 0.17, 0.22, 0.0), B(2.75, 0.12, 0.15, -0.1), B(3.25, 0.065, 0.075, -0.2), B(3.72, 0.012, 0.012, -0.32)], () => ({ comp: 0.55, larg: 0.18 }), { fundo: 0.03, tripas: 0.2, ossos: false });
    for (const s of LADOS) { o.farol('bico', [2.55, 0.04, s * 0.17], 0.05); o.partes.bico.cano([[2.2, -0.12, s * 0.2], [2.9, -0.28, s * 0.22], [3.45, -0.34, s * 0.06]], 0.025, M.cobre); }
    casco.bloco([2.15, 0.28, 0], [0.55, 0.14, 0.12], M.ferro, 0.03);
    o.sapata(1.1, -0.3, 0, 0.28); o.sapata(-0.55, -0.18, 0, 0.22);
  },

  // gêmea: dois motorzões na frente, a trave entre eles e a cabine a reboque
  gemea(o) {
    const casco = o.partes.casco, A = anel;
    o.corpo('casco', [A(-2.7, 0.36, 0.24, 0.11, 0.12), A(-1.85, 0.6, 0.36, 0.17, 0.1), A(-0.75, 0.66, 0.35, 0.17, 0.07), A(-0.05, 0.48, 0.25, 0.12, 0.02), A(0.45, 0.16, 0.12, 0.06, -0.02)],
      (i, k) => (i === 1 && k === 0 ? false : { comp: 0.6, larg: 0.45, pintada: i === 2 && (k <= 1 || k === 7), numero: i === 2 && k === 0 ? '24' : '' }));
    for (const s of LADOS) {
      casco.bloco([-1.25, 0.46, s * 0.46], [1.15, 0.2, 0.18], M.chumbo, 0.055);
      casco.laje([[-0.45, 0.42, s * 0.52], [-0.72, 0.76, s * 0.4], [-1.05, 0.7, s * 0.52], [-1.05, 0.5, s * 0.56]], [0.3, 0.2, s], 0.045, 0.014, M.azul);
      casco.cil([-1.45, 0.45, s * 0.42], [-1.6, 1.22, s * 0.28], 0.045, 0.045, M.ferro, 7);
      casco.cil([-1.6, 1.22, s * 0.28], [-2.2, 0.45, s * 0.34], 0.035, 0.035, M.ferro, 6);
    }
    casco.cil([-1.6, 1.22, -0.28], [-1.6, 1.22, 0.28], 0.045, 0.045, M.ferro, 7);
    casco.laje([[-0.4, 0.4, -0.42], [-0.4, 0.4, 0.42], [-0.66, 0.74, 0.3], [-0.66, 0.74, -0.3]], [0.75, 0.66, 0], 0.035, 0.012, M.chumbo);
    casco.laje([[-0.47, 0.5, -0.3], [-0.47, 0.5, 0.3], [-0.6, 0.67, 0.23], [-0.6, 0.67, -0.23]].map((p) => mais(p, [0.8, 0.6, 0], 0.012)), [0.75, 0.66, 0], 0.01, 0, M.vidro);
    o.piloto([-1.22, 0.33, 0], 0.16);
    o.tralha('casco', 10, (t) => [-1.9 - t * 0.6, 0.47, (o.enfeite() - 0.5) * 0.7]);
    o.antena('casco', [-2.3, 0.4, 0.3], 1.15);
    rabo(o, -2.74, 0.12, 0.34, 0.22);
    // braço da arma da cabine e suporte da de trás
    casco.cil([-0.8, 0.3, -0.55], [-0.6, 0.38, -1.15], 0.07, 0.06, M.ferro, 8); casco.bloco([-0.6, 0.36, -1.2], [0.34, 0.14, 0.24], M.chumbo, 0.035);
    casco.cil([-2.65, 0.3, 0], [-2.9, 0.76, 0], 0.075, 0.055, M.ferro, 8);
    for (const s of LADOS) {
      const p = peca(s, 'motor');
      nacele(o, p, { x0: 0.65, x1: 4.45, y: 0.3, z: s * 1.75, w: 0.56, h: 0.58, r: 0.5, ch: 0.5, numero: s > 0 ? '24' : '', pinta: (i, k) => i === 1 && (k <= 2 || k >= 6) });
      // freios do motorzão
      for (const a of [0.55, -0.55, Math.PI]) o.partes[p].sob([2.1, 0.3, s * 1.75], [a * s, 0, 0], () => {
        o.partes[p].laje([[0.55, 0.62, 0], [-0.45, 0.93, 0], [-1.05, 0.93, 0], [-0.95, 0.55, 0]], [0, 0, 1], 0.05, 0.014, a === Math.PI ? M.chumbo : M.azul, { fundo: true });
      });
      o.tralha(p, 8, (t) => [1.4 + t * 2, 0.91, s * (1.75 + (o.enfeite() - 0.5) * 0.25)]);
      for (const [y, k] of [[0.48, 0.12], [-0.02, -0.18]]) casco.cano([[1.3, y, s * 1.22], [0.6, y + k, s * 0.95], [0.0, y * 0.5 + 0.1 + k * 0.4, s * 0.66], [-0.7, 0.18, s * 0.55]], k > 0 ? 0.05 : 0.075, k > 0 ? M.cobre : M.mangueira, 7, 14);
      casco.cil([2.0, 0.3, s * 1.2], [-0.1, 0.1, s * 0.42], 0.028, 0.028, M.claro, 6, false);
      casco.cil([1.5, 0.0, s * 1.22], [-0.9, -0.05, s * 0.55], 0.022, 0.022, M.ferro, 5, false);
      o.asa(peca(s, 'asa'), lado(s, [perfil(0.55, -1.05, -2.35, 0.02, 0.09), perfil(1.85, -1.85, -2.55, -0.12, 0.045)]), { pintada: (i, k) => k > 0, comp: 0.55, larg: 0.45 });
      o.grade(peca(s, 'asa'), [-2.42, -0.06, s * 1.0], 0.34, 0.18, { n: 4 });
      o.asa('cauda', aleta(s, [[0.38, 0.28, -1.8, -2.75, 0.07], [0.85, 0.46, -2.35, -3.0, 0.045], [1.38, 0.66, -2.9, -3.3, 0.025]]), { pintada: (i) => i === 1, comp: 0.6, larg: 0.4 });
    }
    // trave com treliça e o núcleo no meio
    const b = o.partes.bico;
    o.corpo('bico', [-1.22, -0.45, 0.45, 1.22].map((z) => [[2.75, 0.48, z], [2.45, 0.53, z], [2.17, 0.45, z], [2.17, 0.33, z], [2.45, 0.27, z], [2.78, 0.33, z]]), () => ({ comp: 0.5, larg: 0.3 }), { fundo: 0.03, tripas: 0.3, ossos: false });
    b.cil([2.75, 0.06, -1.3], [2.75, 0.06, 1.3], 0.075, 0.075, M.ferro, 8, false);
    b.cil([2.25, 0.0, -1.3], [2.25, 0.0, 1.3], 0.05, 0.05, M.chumbo, 7, false);
    for (let i = -3; i < 3; i++) { b.cil([2.75, 0.06, i * 0.4], [2.25, 0.0, i * 0.4 + 0.4], 0.028, 0.028, M.claro, 5, false); b.cil([2.75, 0.06, i * 0.4], [2.6, 0.38, i * 0.4], 0.024, 0.024, M.ferro, 5, false); }
    for (const s of LADOS) b.bloco([2.48, 0.3, s * 1.2], [0.8, 0.46, 0.14], M.chumbo, 0.04);
    b.bloco([2.5, 0.62, 0], [0.44, 0.2, 0.5], M.piloto, 0.06); b.bloco([2.26, 0.62, 0], [0.04, 0.06, 0.34], luz('#ff8a20', 4), 0);
    o.farol('bico', [2.85, 0.6, 0], 0.1);
    o.sapata(-0.6, -0.34, 0, 0.3); o.sapata(-2.0, -0.28, 0, 0.26);
  },
};

// sombra de fresta assada (scripts/arte/nave-sombra.mjs): um byte por vértice, na ordem em que a oficina os faz
let assada = null;
function sombrear(g, chave) {
  if (!assada) { const t = atob(DADOS); assada = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) assada[i] = t.charCodeAt(i); }
  const [de, n] = INDICE[chave] ?? [0, -1], d = g.getAttribute('dados');
  if (n === d.count) for (let i = 0; i < n; i++) d.array[i * 4 + 2] = assada[de + i] / 255;
  return g;
}

export function fabricar(id, det) {
  const o = new Obra(id, det);
  FAZER[id](o);
  return o;
}
const prontos = new Map();
// { formas e simples: {casco, ...PECAS}, tudo, longe, chapas: [{ p: -1..5, m, limiar, area, pintada, geo, geoLonge }], chapeado, chapeadoLonge, bocas, pivo }
export function modeloDe(id) {
  if (prontos.has(id)) return prontos.get(id);
  const perto = fabricar(id, 1), longe = fabricar(id, 0);
  const formas = {}, simples = {};
  for (const nome of ['casco', ...PECAS]) { formas[nome] = sombrear(perto.partes[nome].geometria(), `${id}/1/${nome}`); simples[nome] = sombrear(longe.partes[nome].geometria(), `${id}/0/${nome}`); }
  const chapas = perto.chapas.map((c, i) => ({ p: c.p, m: c.m, area: c.area, pintada: c.pintada, geo: sombrear(c.molde.geometria(), `${id}/1/${i}`), geoLonge: sombrear(longe.chapas[i].molde.geometria(), `${id}/0/${i}`) }));
  // ordem de queda, espalhada pela vida de cada peça: da primeira raspada ao último fio
  const sorte = perto.sorte;
  for (let p = -1; p < 6; p++) {
    const l = chapas.filter((c) => c.p === p).map((c) => [sorte(), c]).sort((a, b) => a[0] - b[0]);
    l.forEach(([, c], i) => { c.limiar = 0.93 - 0.85 * (i / Math.max(1, l.length)); });
  }
  const o = { formas, simples, tudo: juntar(Object.values(formas)), longe: juntar(Object.values(simples)), chapas, chapeado: chapear(chapas, 'geo'), chapeadoLonge: chapear(chapas, 'geoLonge'), bocas: perto.bocas.sort((a, b) => a.z - b.z), pivo: perto.pivo };
  prontos.set(id, o);
  return o;
}

// junta geometrias com os mesmos atributos
export function juntar(lista) {
  const g = new THREE.BufferGeometry();
  for (const nome of Object.keys(lista[0].attributes)) {
    const a = new Float32Array(lista.reduce((s, x) => s + x.attributes[nome].array.length, 0));
    let de = 0;
    for (const x of lista) { a.set(x.attributes[nome].array, de); de += x.attributes[nome].array.length; }
    g.setAttribute(nome, new THREE.BufferAttribute(a, lista[0].attributes[nome].itemSize));
  }
  g.computeBoundingSphere();
  return g;
}
// todas as chapas num desenho só, cada vértice sabendo de qual é; o gonzo é a borda da frente, por onde empena
function chapear(chapas, qual) {
  const P = new THREE.Vector3(), E = new THREE.Vector3();
  return juntar(chapas.map((c, i) => {
    const g = c[qual].clone().applyMatrix4(c.m), n = g.attributes.position.count;
    const id = new Float32Array(n), gonzo = new Float32Array(n * 3), eixo = new Float32Array(n * 3);
    c.geo.computeBoundingBox();
    P.set(c.geo.boundingBox.max.x, 0, 0).applyMatrix4(c.m);
    E.setFromMatrixColumn(c.m, 2);
    for (let k = 0, a = 0; k < n; k++, a += 3) { id[k] = i; gonzo[a] = P.x; gonzo[a + 1] = P.y; gonzo[a + 2] = P.z; eixo[a] = E.x; eixo[a + 1] = E.y; eixo[a + 2] = E.z; }
    g.setAttribute('chapa', new THREE.BufferAttribute(id, 1)); g.setAttribute('gonzo', new THREE.BufferAttribute(gonzo, 3)); g.setAttribute('eixoG', new THREE.BufferAttribute(eixo, 3));
    return g;
  }));
}
