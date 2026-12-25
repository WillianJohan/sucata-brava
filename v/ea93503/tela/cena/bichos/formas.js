// Peças dos bichos: forma de cor chapada, com o brilho e o osso de cada vértice.
import { THREE } from '../base.js';
import { mergeGeometries } from '../../../vendor/three/BufferGeometryUtils.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
export function forma(geo, cor, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, q = null, osso = 0, brilho = 0 } = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.applyMatrix4(M.compose(P.set(x, y, z), q ?? Q.setFromEuler(E.set(rx, ry, rz)), S.set(1, 1, 1)));
  g.computeVertexNormals(); // face chapada: o degrau de luz marca cada lado
  g.deleteAttribute('uv');
  const n = g.attributes.position.count, cores = new Float32Array(n * 3);
  C.set(cor);
  for (let i = 0; i < n; i++) C.toArray(cores, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(cores, 3));
  g.setAttribute('osso', new THREE.BufferAttribute(new Float32Array(n).fill(osso), 1));
  g.setAttribute('brilho', new THREE.BufferAttribute(new Float32Array(n).fill(brilho), 1));
  return g;
}
export const juntar = (l) => { const g = mergeGeometries(l); for (const p of l) p.dispose(); return g; };
export const caixa = (l, a, p, cor, o) => forma(new THREE.BoxGeometry(l, a, p), cor, o);
export const cilindro = (r1, r2, h, lados, cor, o) => forma(new THREE.CylinderGeometry(r1, r2, h, lados), cor, o);
// perfil visto de lado (x, y), com a largura em z
export function prisma(pontos, largura, cor, o = {}) {
  const s = new THREE.Shape();
  pontos.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: largura, bevelEnabled: false });
  g.translate(0, 0, -largura / 2);
  return forma(g, cor, o);
}
const Y = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3(), QV = new THREE.Quaternion();
// barra de um ponto a outro
export function viga(a, b, grossura, cor, o = {}, lados = 4) {
  D.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const h = D.length();
  QV.setFromUnitVectors(Y, D.normalize());
  return forma(new THREE.CylinderGeometry(grossura, grossura, h, lados), cor, { ...o, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: (a[2] + b[2]) / 2, q: QV });
}
// engrenagem deitada no plano xy
export function engrenagem(raio, dentes, grossura, cor, o) {
  const pts = [];
  for (let i = 0; i < dentes; i++) for (const [f, r] of [[0, 0.74], [0.18, 1], [0.48, 1], [0.66, 0.74]]) {
    const a = (i + f) / dentes * Math.PI * 2;
    pts.push([Math.cos(a) * raio * r, Math.sin(a) * raio * r]);
  }
  return prisma(pts, grossura, cor, o);
}
