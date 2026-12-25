// Pele de uma nave: um corpo é uma lista de seções ao longo de x. Dele saem o esqueleto (casco escuro por dentro,
// anéis e longarinas) e as chapas, cada uma um retalho torto da superfície.
import { THREE, METAL, peca } from '../base.js';

// seção: [x, y, z, meia altura, meia largura, quina (2 = redonda, 6 = quadrada)]
const entre = (a, b, t) => a + (b - a) * t;
export function ponto(secoes, u, v, saida = new THREE.Vector3(), folga = 0) {
  const w = Math.min(0.99999, Math.max(0, u)) * (secoes.length - 1), i = w | 0, t = w - i;
  const [a, b] = [secoes[i], secoes[i + 1]];
  const k = 2 / entre(a[5], b[5], t), g = v * Math.PI * 2, c = Math.cos(g), s = Math.sin(g);
  return saida.set(entre(a[0], b[0], t), entre(a[1], b[1], t) + (entre(a[3], b[3], t) + folga) * Math.sign(s) * Math.abs(s) ** k, entre(a[2], b[2], t) + (entre(a[4], b[4], t) + folga) * Math.sign(c) * Math.abs(c) ** k);
}
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3();
export function normal(secoes, u, v, saida = new THREE.Vector3()) {
  const e = 0.012;
  ponto(secoes, u + e, v, A); ponto(secoes, u - e, v, B); ponto(secoes, u, v + e, C); ponto(secoes, u, v - e, D);
  return saida.crossVectors(A.sub(B), C.sub(D)).normalize().multiplyScalar(secoes[0][0] > secoes[secoes.length - 1][0] ? 1 : -1);
}
// malha fechada do corpo
export function corpo(secoes, lados = 14, folga = 0) {
  const n = secoes.length, pos = [], idx = [];
  for (let i = 0; i < n; i++) for (let k = 0; k < lados; k++) { ponto(secoes, i / (n - 1), k / lados, A, folga); pos.push(A.x, A.y, A.z); }
  const vira = secoes[0][0] < secoes[n - 1][0];
  const tri = (a, b, c) => (vira ? idx.push(a, c, b) : idx.push(a, b, c));
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < lados; k++) { const q = (k + 1) % lados, a = i * lados + k, b = i * lados + q, c = a + lados, d = b + lados; tri(a, b, c); tri(b, d, c); }
  for (const [i, s] of [[0, 1], [n - 1, -1]]) { const m = pos.length / 3; pos.push(secoes[i][0], secoes[i][1], secoes[i][2]); for (let k = 0; k < lados; k++) { const a = i * lados + k, b = i * lados + (k + 1) % lados; if (s > 0) tri(m, b, a); else tri(m, a, b); } }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
export function cano(pontos, raio, cor, op = {}, lados = 5) {
  const c = new THREE.CatmullRomCurve3(pontos.map((p) => new THREE.Vector3(...p)));
  return peca(new THREE.TubeGeometry(c, Math.max(3, pontos.length * 2), raio, lados), cor, { liso: true, metal: METAL.gasto, pintura: 0.8, ...op });
}
// o que se vê por baixo das chapas: casco escuro, cavernas e longarinas
export function estrutura(secoes, { lados = 14, aneis = 5, escuro = '#2b2a28', osso = '#6d6a64' } = {}) {
  const l = [peca(corpo(secoes, lados, -0.07), escuro, { liso: true, metal: METAL.placas, pintura: 0.75, fuligem: 0.55 })];
  l[0].userData.corpo = true; // de longe só isto aparece
  for (let i = 0; i < aneis; i++) {
    const u = (i + 0.5) / aneis, p = Array.from({ length: 10 }, (_, k) => ponto(secoes, u, k / 10, new THREE.Vector3(), -0.035));
    l.push(peca(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p, true), 10, 0.032, 3, true), osso, { metal: METAL.gasto, fuligem: 0.25 }));
  }
  for (const v of [0.06, 0.19, 0.31, 0.44, 0.56, 0.69, 0.81, 0.94]) {
    const p = [0.02, 0.5, 0.98].map((u) => ponto(secoes, u, v, new THREE.Vector3(), -0.04));
    l.push(peca(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 3, 0.026, 3), osso, { metal: METAL.gasto, fuligem: 0.25 }));
  }
  return l;
}

// ---------- chapas ----------
// Quatro formas: reta, curva, muito curva e rasgada. Um metro por um metro, com a borda dobrada; y é para fora.
const forma = (arco, corta, rasga, leve) => {
  const nz = arco ? (leve ? 4 : 5) : 2, nx = leve ? 1 : 2, pos = [], uv = [], idx = [];
  const contorno = (a, b) => {
    let x = a, z = b;
    if (corta && Math.abs(a) > 0.49 && Math.abs(b) > 0.49 && a * b > 0) { x *= 0.7; }
    if (rasga && a > 0.49) x += [-0.16, 0.05, -0.09, 0.02, -0.2, 0.04][Math.round((b + 0.5) * nz)] ?? 0;
    return [x, z];
  };
  const altura = (b) => -arco * b * b * 4;
  const camadas = leve ? [[0, 0.985], [-0.04, 1]] : [[0, 0.975], [-0.022, 1], [-0.045, 0.985]];
  for (const [desce, encolhe] of camadas) for (let i = 0; i <= nx; i++) for (let k = 0; k <= nz; k++) {
    const [x, z] = contorno(i / nx - 0.5, k / nz - 0.5);
    pos.push(x * encolhe, altura(z) + desce, z * encolhe); uv.push(x, z);
  }
  const por = (nx + 1) * (nz + 1), id = (c, i, k) => c * por + i * (nz + 1) + k;
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    idx.push(id(0, i, k), id(0, i, k + 1), id(0, i + 1, k), id(0, i, k + 1), id(0, i + 1, k + 1), id(0, i + 1, k));
    if (!leve) idx.push(id(2, i, k), id(2, i + 1, k), id(2, i, k + 1), id(2, i, k + 1), id(2, i + 1, k), id(2, i + 1, k + 1));
  }
  const borda = [];
  for (let k = 0; k < nz; k++) borda.push([0, k]);
  for (let i = 0; i < nx; i++) borda.push([i, nz]);
  for (let k = nz; k > 0; k--) borda.push([nx, k]);
  for (let i = nx; i > 0; i--) borda.push([i, 0]);
  borda.forEach(([i, k], q) => { const [a, b] = borda[(q + 1) % borda.length]; for (const c of leve ? [0] : [0, 1]) idx.push(id(c, i, k), id(c + 1, i, k), id(c, a, b), id(c, a, b), id(c + 1, i, k), id(c + 1, a, b)); });
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g = g.toNonIndexed(); g.computeVertexNormals();
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
  return g;
};
const cada = (leve) => [[0, true, false], [0.12, false, false], [0.26, false, false], [0.03, true, true]].map((f) => forma(...f, leve));
export const FORMAS = cada(false), FORMAS_LEVES = cada(true); // presa na nave ninguém vê o avesso

const VELHAS = ['#6e4a35', '#7d6a45', '#4f5a4a', '#46525c', '#6b3a32', '#57534c'];
const NUAS = ['#b9bcbe', '#a4a7a8', '#8f9294', '#c6c4bd', '#7f8284'];
const eixo = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), torce = new THREE.Quaternion();
// cobre o corpo com `nu` fileiras de `nv` chapas. Devolve a lista de chapas da peça `p`, já no lugar delas na nave.
export function cobrir(secoes, nu, nv, { sorte, p, cor, onde = null, de = 0.03, ate = 0.97, pinta = 0.3, pula = () => false, fuligem = () => 0, folga = 0.02, plano = 0 }) {
  const l = [], du = (ate - de) / nu, dv = 1 / nv;
  const por = (u, longa, larga, dobra, v) => {
    const qual = dobra > 1.25 ? 2 : dobra > 0.5 ? 1 : sorte() < 0.3 ? 3 : 0;
    Q.setFromRotationMatrix(eixo.makeBasis(X, Y, Z));
    torce.setFromAxisAngle(Y, (sorte() - 0.5) * 0.09); Q.premultiply(torce);
    torce.setFromAxisAngle(X, (sorte() - 0.5) * 0.05); Q.premultiply(torce);
    const m = new THREE.Matrix4().compose(P, Q, new THREE.Vector3(longa, qual === 1 || qual === 2 ? larga : 1, larga));
    if (onde) m.premultiply(onde);
    // de que é feita: tinta da nave, tinta de outra máquina, metal nu ou ferrugem
    const r = sorte();
    const c = r < pinta ? { cor, metal: sorte() < 0.5 ? METAL.pintado : METAL.rebitado, pintura: 1 }
      : r < pinta + 0.13 ? { cor: VELHAS[Math.floor(sorte() * VELHAS.length)], metal: sorte() < 0.5 ? METAL.pintado : METAL.rebitado, pintura: 1 }
        : r < pinta + 0.25 ? { cor: '#ffffff', metal: [METAL.ferrugem, METAL.gasto, METAL.telha][Math.floor(sorte() * 3)], pintura: 0 }
          : { cor: NUAS[Math.floor(sorte() * NUAS.length)], metal: [METAL.placas, METAL.placas, METAL.ondulado, METAL.xadrez][Math.floor(sorte() * 4)], pintura: 0.55 + sorte() * 0.3 };
    l.push({ p, m, forma: qual, tam: [longa, larga], recorte: [sorte(), sorte(), longa / 1.5, larga / 1.5], fuligem: Math.min(1, fuligem(u, v) + sorte() * 0.22), ...c });
  };
  // corpo chato (asa, aleta): `plano` chapas por face, deitadas em cima e embaixo
  if (plano) {
    for (let i = 0; i < nu; i++) for (const s of [1, -1]) for (let k = 0; k < plano; k++) {
      const u = de + (i + 0.5) * du, w = u * (secoes.length - 1), q = Math.min(secoes.length - 2, w | 0), t = w - q;
      const [a, b] = [secoes[q], secoes[q + 1]], e = (i0) => entre(a[i0], b[i0], t);
      const meia = e(4), longa = Math.abs(secoes[secoes.length - 1][0] - secoes[0][0]) * du * (1.04 + sorte() * 0.12);
      P.set(e(0), e(1) + s * (e(3) + folga + sorte() * 0.02), e(2) + meia * (-1 + (2 * k + 1) / plano + (sorte() - 0.5) * 0.06));
      X.set(1, 0, 0); Y.set(0, s, 0); Z.crossVectors(X, Y);
      por(u, longa, 2 * meia / plano * (1.03 + sorte() * 0.1), 0, 0.25);
    }
    return l;
  }
  for (let i = 0; i < nu; i++) for (let k = 0; k < nv; k++) {
    const u = de + (i + 0.5) * du, v = (k + (i % 2) * 0.5 + 0.08 * (sorte() - 0.5)) * dv;
    const vv = ((v % 1) + 1) % 1;
    if (pula(u, vv)) continue;
    ponto(secoes, u, v, P, folga + sorte() * 0.02); normal(secoes, u, v, Y);
    const larga = ponto(secoes, u, v + dv / 2, A).distanceTo(ponto(secoes, u, v - dv / 2, B)) * (1.02 + sorte() * 0.1);
    const longa = ponto(secoes, u + du / 2, v, C).distanceTo(ponto(secoes, u - du / 2, v, D)) * (1.04 + sorte() * 0.13);
    X.copy(ponto(secoes, u - 0.02, v, A).sub(ponto(secoes, u + 0.02, v, B))).multiplyScalar(-1).normalize();
    X.addScaledVector(Y, -X.dot(Y)).normalize(); Z.crossVectors(X, Y);
    const dobra = Math.acos(Math.min(1, Math.max(-1, normal(secoes, u, v + dv * 0.4, new THREE.Vector3()).dot(normal(secoes, u, v - dv * 0.4, new THREE.Vector3())))));
    por(u, longa, larga, dobra, vv);
  }
  return l;
}
