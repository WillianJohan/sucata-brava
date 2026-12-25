// Roupa de gigante: um recorte (comprimento U e largura V, de -1 a 1) posto no chão ou pendurado, com estampa em cor chapada.
import { THREE } from '../../base.js';
import { f, juntar, cano, letreiro, fixo } from './formas.js';

// cada recorte dá, em cada altura U, os dois trechos de largura: [v0, v1, v2, v3]
const entre = (u, tabela) => {
  let i = 1;
  while (i < tabela.length - 1 && u > tabela[i][0]) i++;
  const [a, b] = [tabela[i - 1], tabela[i]], t = Math.min(1, Math.max(0, (u - a[0]) / (b[0] - a[0])));
  return a.slice(1).map((v, k) => v + (b[k + 1] - v) * t);
};
const par = (tabela) => (u) => { const [w, g] = entre(u, tabela); return [-w, -g, g, w]; };
export const RECORTES = {
  // gola em U = 1, mangas perto do alto
  camiseta: { de: -0.92, ate: 0.92, corte: par([[-0.92, 0.56, 0], [0.1, 0.52, 0], [0.26, 0.98, 0], [0.62, 0.98, 0], [0.76, 0.86, 0.04], [0.82, 0.62, 0.2], [0.92, 0.46, 0.26]]) },
  // cintura em U = -1
  calca: { de: -0.95, ate: 0.95, corte: par([[-0.95, 0.82, 0], [-0.5, 0.86, 0], [-0.3, 0.84, 0.08], [0.2, 0.8, 0.14], [0.95, 0.66, 0.2]]) },
  // cano em U = -1, o pé dobra para o lado
  meia: { de: -0.95, ate: 0.95, corte: (u) => { const [c, w] = entre(u, [[-0.95, -0.35, 0.56], [0.2, -0.3, 0.5], [0.5, 0.08, 0.68], [0.76, 0.6, 0.68], [0.95, 0.85, 0.36]]); return [c - w, c, c, c + w]; } },
  // elástico em U = 1
  cueca: { de: -0.8, ate: 0.8, corte: par([[-0.8, 0.82, 0.5], [-0.35, 0.8, 0.16], [-0.1, 0.82, 0], [0.8, 0.98, 0]]) },
};

// malha do recorte: `onde(U, V)` diz o ponto no mundo, `cor(U, V)` a tinta de cada quadrado
export function pano(recorte, onde, cor, { linhas = 24, colunas = 6, saia = null } = {}) {
  const { de, ate, corte } = RECORTES[recorte], P = [], K = [], C = new THREE.Color();
  const tri = (a, b, c, tinta) => { C.set(tinta); for (const q of [a, b, c]) { P.push(...q); K.push(C.r, C.g, C.b); } };
  const quad = (a, b, c, d, tinta) => { tri(a, b, c, tinta); tri(c, b, d, tinta); };
  for (let i = 0; i < linhas; i++) {
    const u0 = de + (ate - de) * i / linhas, u1 = de + (ate - de) * (i + 1) / linhas, a = corte(u0), b = corte(u1), u = (u0 + u1) / 2;
    for (const t of [0, 2]) for (let j = 0; j < colunas; j++) {
      const v = (l, k) => l[t] + (l[t + 1] - l[t]) * k / colunas;
      const [p0, p1, p2, p3] = [onde(u0, v(a, j)), onde(u0, v(a, j + 1)), onde(u1, v(b, j)), onde(u1, v(b, j + 1))];
      const beira = (t === 0 && j === 0) || (t === 2 && j === colunas - 1);
      const tinta = cor(u, (v(a, j) + v(a, j + 1) + v(b, j) + v(b, j + 1)) / 4, beira);
      quad(p0, p1, p2, p3, tinta);
      // a espessura do pano na beira: é onde o nanquim pega
      if (saia && beira) { const [q0, q2] = t === 0 ? [p0, p2] : [p1, p3]; quad(q0, q2, saia(q0), saia(q2), '#3a2438'); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2).map((_, i) => (i % 2 ? 1 - 4 / 512 : 4 / 512)), 2));
  g.computeVertexNormals();
  return g;
}

// figura chapada (bolinha, coração, remendo) colada no pano: `pontos` em metros ao redor de (U, V)
export function figura(onde, U, V, meioC, meioL, pontos, cor) {
  const P = [];
  const em = (a, b) => onde(U + a / meioC, V + b / meioL);
  for (let i = 0; i < pontos.length; i++) P.push(...em(0, 0), ...em(...pontos[(i + 1) % pontos.length]), ...em(...pontos[i]));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.computeVertexNormals();
  const l = f(g, cor);
  g.dispose();
  return l;
}
export const redondo = (r, n = 8) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * 6.283) * r, Math.sin(i / n * 6.283) * r]);
export const coracao = (r) => Array.from({ length: 14 }, (_, i) => { const t = i / 14 * 6.283; return [(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t)) * r / 16, 16 * Math.sin(t) ** 3 * r / 16]; });
export const quadrado = (a, b = a) => [[-a, -b], [a, -b], [a, b], [-a, b]];

// ---------- as quatro largadas no chão ----------
export function largadas(ctx, soltos) {
  const { p } = ctx;
  for (const m of p.dados.roupas) {
    const c = Math.cos(m.gira), s = Math.sin(m.gira);
    const em = (U, V, alto = 0.75) => {
      const u = U * m.meioComp, v = V * m.meioLarg, x = m.x + c * u - s * v, z = m.z + s * u + c * v;
      return [x, p.chao(x, z) + alto + 0.12 * Math.sin(u * 0.55 + v * 0.3) * Math.sin(v * 0.6), z];
    };
    const l = [];
    const chapado = (U, V, pontos, cor, alto = 1.05) => l.push(figura((a, b) => em(a, b, alto), U, V, m.meioComp, m.meioLarg, pontos, cor));
    const rolo = (lista, cor, raio) => l.push(cano(lista.map(([U, V]) => em(U, V, 0.85)), cor, raio, raio, 5, lista.length * 2));
    const saia = (q) => [q[0], p.chao(q[0], q[2]) - 0.3, q[2]];
    // as dobras escurecem em faixas, no mesmo compasso do monte
    const dobra = (U, V, a, b) => (Math.sin(U * 7 + V * 3) < -0.55 ? b : a);
    const linhas = Math.round(m.meioComp * 0.65), colunas = Math.max(3, Math.round(m.meioLarg / 3.6));
    let cor;
    if (m.peca === 'camiseta') {
      cor = (U, V, beira) => (beira ? '#8c1f2c' : Math.floor((U + 2) * 5.5) % 2 ? dobra(U, V, '#ff3f4f', '#c92c40') : dobra(U, V, '#fff1d6', '#d8c4b8'));
      rolo([[0.92, -0.27], [0.82, -0.2], [0.72, 0], [0.82, 0.2], [0.92, 0.27]], '#ffd21e', 1.3);
      for (const s2 of [-1, 1]) rolo([[0.28, 0.97 * s2], [0.45, 0.97 * s2], [0.62, 0.97 * s2]], '#ffd21e', 1.1);
      chapado(0.3, 0, redondo(8, 14), '#ffd21e'); chapado(0.3, 0, coracao(5.5), '#d5203c', 1.15);
      l.push(remendo(em, m, -0.45, 0.2, 5, '#2b8fe0'));
      l.push(rotulo(em, m, -0.84, -0.3, 9, 4.8));
    } else if (m.peca === 'calca') {
      cor = (U, V, beira) => (beira ? '#10285c' : U < -0.78 ? '#173a82' : dobra(U, V, '#2f6fd6', '#2250a8'));
      rolo([[-0.95, -0.8], [-0.95, 0], [-0.95, 0.8]], '#7a4a22', 1.4);
      chapado(-0.93, 0, quadrado(2.4, 2.8), '#ffd21e', 2.4);
      for (const s2 of [-1, 1]) {
        rolo([[0.95, 0.66 * s2], [0.95, 0.2 * s2]], '#8fb8ff', 1);
        for (let U = -0.7; U < 0.9; U += 0.07) chapado(U, 0.55 * s2, quadrado(0.9, 0.22), '#ffc44a', 0.95);
      }
      l.push(remendo(em, m, 0.35, -0.45, 4, '#e8452e'));
      chapado(-0.55, 0.45, quadrado(5, 3.6), '#2250a8', 0.95); chapado(-0.5, 0.45, quadrado(0.4, 3.6), '#ffc44a', 1.05);
    } else if (m.peca === 'meia') {
      cor = (U, V, beira) => (beira ? '#1d5a2c' : U > 0.72 || (U > 0.32 && U < 0.52 && V < -0.45) ? '#ffd21e' : U < -0.72 ? '#f4f4f4' : Math.floor((U + 2) * 7) % 2 ? dobra(U, V, '#3fc04a', '#2e9438') : '#a24ad0');
      for (const U of [-0.95, -0.86, -0.77]) rolo([[U, -0.9], [U, -0.35], [U, 0.2]], '#ffffff', 0.9);
      l.push(rotulo(em, m, -0.55, -0.3, 6, 3.2));
    } else {
      cor = (U, V, beira) => (beira ? '#a8a0b0' : dobra(U, V, '#fdfbff', '#cfc6dc'));
      rolo([[0.8, -0.98], [0.8, 0], [0.8, 0.98]], '#2f6fd6', 1.5);
      rolo([[0.68, -0.96], [0.68, 0], [0.68, 0.96]], '#e8321a', 0.7);
      for (let i = 0; i < 16; i++) { const U = -0.6 + (i % 5) * 0.27 + (i % 2) * 0.05, V = -0.62 + Math.floor(i / 5) * 0.42 + (i % 3) * 0.08; if (Math.abs(V) > 0.12 || U > 0) chapado(U, V, coracao(2.3), '#ff3f6f'); }
      l.push(rotulo(em, m, 0.52, 0.45, 7, 3.8));
    }
    l.push(pano(m.peca, em, cor, { linhas, colunas, saia }));
    soltos.push(fixo(juntar(l)));
  }
}
function remendo(em, m, U, V, a, cor) {
  const l = [figura((x, y) => em(x, y, 1.05), U, V, m.meioComp, m.meioLarg, quadrado(a), cor)];
  for (let i = -3; i <= 3; i += 2) for (const [x, y, lx, ly] of [[i / 3 * a * 0.8, a, 0.35, 1], [i / 3 * a * 0.8, -a, 0.35, 1], [a, i / 3 * a * 0.8, 1, 0.35], [-a, i / 3 * a * 0.8, 1, 0.35]])
    l.push(figura((q, r) => em(q, r, 1.2), U + x / m.meioComp, V + y / m.meioLarg, m.meioComp, m.meioLarg, quadrado(lx, ly), '#1c1018'));
  return juntar(l);
}
// a etiqueta com letreiro, deitada no pano
function rotulo(em, m, U, V, larg, alt) {
  const plano = new THREE.PlaneGeometry(larg, alt, 4, 2).rotateX(-Math.PI / 2);
  const g = letreiro(plano, 'etiqueta'), p = g.attributes.position;
  // a letra corre pela largura da roupa
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...em(U - p.getZ(i) / m.meioComp, V + p.getX(i) / m.meioLarg, 1.3));
  plano.dispose();
  return g;
}

