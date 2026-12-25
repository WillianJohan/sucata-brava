// Oficina de formas da ilha: tudo sai com os mesmos atributos (posição, normal, cor, uv), num material só com um atlas
// de letreiros pintado na hora. Assim o que é parado vira poucos desenhos.
import { THREE, Tinta } from '../../base.js';
import { mergeGeometries } from '../../../../vendor/three/BufferGeometryUtils.js';
import { matriz } from '../comum.js';

const C = new THREE.Color(), V = new THREE.Vector3();
const BRANCO = [4 / 512, 1 - 4 / 512]; // canto liso do atlas: quem não tem desenho aponta para cá

// forma pronta: cor chapada (hex ou [r,g,b] linear, que pode passar de 1) e posição
export function f(geo, cor, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.applyMatrix4(matriz(x, y, z, ry, rx, rz, sx, sy, sz));
  const n = g.attributes.position.count;
  if (!g.attributes.normal) g.computeVertexNormals();
  pintarCor(g, cor);
  const uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { uv[i * 2] = BRANCO[0]; uv[i * 2 + 1] = BRANCO[1]; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
function pintarCor(g, cor) {
  if (Array.isArray(cor)) C.setRGB(...cor); else C.set(cor);
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) C.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
}
export const juntar = (l) => { const g = mergeGeometries(l); for (const a of l) a.dispose(); return g; };
export const comIndice = (g) => { g.setIndex([...Array(g.attributes.position.count).keys()]); return g; };

// formas base (não são desenhadas: `f` sempre copia)
const guardadas = new Map();
const base = (k, fazer) => { if (!guardadas.has(k)) guardadas.set(k, fazer()); return guardadas.get(k); };
export const cubo = () => base('cubo', () => new THREE.BoxGeometry(1, 1, 1));
export const cil = (lados = 8, topo = 1, aberto = false) => base(`cil${lados},${topo},${aberto}`, () => new THREE.CylinderGeometry(topo, 1, 1, lados, 1, aberto));
export const bola = (d = 0) => base(`bola${d}`, () => new THREE.IcosahedronGeometry(1, d));
export const cupula = (l = 10) => base(`cupula${l}`, () => new THREE.SphereGeometry(1, l, 3, 0, Math.PI * 2, 0, Math.PI / 2));
export const anel = (grosso = 0.35, a = 6, b = 12, arco = Math.PI * 2) => base(`anel${grosso},${a},${b},${arco}`, () => new THREE.TorusGeometry(1, grosso, a, b, arco));

// caixa de canto a canto
export const caixa = (l, a, p, cor, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) => f(cubo(), cor, x, y, z, ry, rx, rz, l, a, p);

// cano por uma linha de pontos, com o raio dado em cada ponta (afina ou engrossa)
export function cano(pontos, cor, r0, r1 = r0, lados = 6, passos = pontos.length * 3) {
  const curva = new THREE.CatmullRomCurve3(pontos.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curva, passos, 1, lados, false);
  const p = g.attributes.position;
  for (let i = 0; i <= passos; i++) {
    const c = curva.getPointAt(i / passos), r = r0 + (r1 - r0) * (i / passos);
    for (let j = 0; j <= lados; j++) {
      const k = i * (lados + 1) + j;
      V.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c);
      p.setXYZ(k, V.x, V.y, V.z);
    }
  }
  return f(g, cor);
}

// ---------- letreiros ----------
// cada um é [x, y, largura, altura] no atlas de 512
const LETREIROS = {
  caverna: [8, 8, 496, 96], lava: [8, 112, 248, 80], sopa: [264, 112, 240, 128], cola: [8, 200, 248, 128],
  etiqueta: [264, 248, 240, 128], navio: [8, 336, 496, 72], farol: [8, 416, 248, 88], ilha: [264, 416, 240, 88],
};
export function atlas() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 512, 512);
  const quadro = (k, fundo, desenho) => {
    const [a, b, l, h] = LETREIROS[k];
    x.save(); x.translate(a, b); x.fillStyle = fundo; x.fillRect(0, 0, l, h);
    x.strokeStyle = '#140c10'; x.lineWidth = 8; x.strokeRect(4, 4, l - 8, h - 8);
    desenho(l, h); x.restore();
  };
  const letra = (t, cx, cy, tam, cor, larg) => {
    x.font = `900 ${tam}px Estencil, Saira, sans-serif`;
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    x.strokeStyle = '#140c10'; x.lineWidth = tam / 6; x.strokeText(t, cx, cy, larg);
    x.fillStyle = cor; x.fillText(t, cx, cy, larg);
  };
  quadro('caverna', '#8a4a20', (l, h) => { x.fillStyle = '#6a3414'; for (let i = 20; i < h; i += 24) x.fillRect(8, i, l - 16, 4); letra('CAVERNA', l / 2, h / 2 + 4, 76, '#ffe14a', l - 40); });
  quadro('lava', '#ffd21e', (l, h) => { letra('NÃO NADE', l / 2, h * 0.33, 36, '#e8321a', l - 24); letra('NA SOPA', l / 2, h * 0.72, 36, '#ffd21e', l - 24); });
  quadro('sopa', '#e8321a', (l, h) => { x.fillStyle = '#fff4d8'; x.fillRect(8, h * 0.55, l - 16, h * 0.45 - 8); letra('BOLOTA', l / 2, h * 0.32, 60, '#fff', l - 30); letra('sopa de parafuso', l / 2, h * 0.76, 28, '#e8321a', l - 30); });
  quadro('cola', '#1a8ad8', (l, h) => { x.fillStyle = '#fff'; for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(20 + i * 27, 100 + (i % 3) * 8, 5 + (i % 4) * 2, 0, 7); x.fill(); } letra('GLUB!', l / 2, h * 0.4, 68, '#ffe14a', l - 30); letra('óleo gaseificado', l / 2, h * 0.68, 24, '#fff', l - 30); });
  quadro('etiqueta', '#f4f0e0', (l, h) => { letra('TAM. GGGGG', l / 2, h * 0.25, 34, '#fff', l - 30); letra('100% TRAPO', l / 2, h * 0.52, 34, '#e8321a', l - 30); letra('NÃO LAVAR', l / 2, h * 0.79, 34, '#1a8ad8', l - 30); });
  quadro('navio', '#f4f0e0', (l, h) => letra('FRETE VOADOR TONHÃO', l / 2, h / 2 + 3, 46, '#e8321a', l - 30));
  quadro('farol', '#2fb84a', (l, h) => letra('PATO →', l / 2, h / 2 + 3, 52, '#fff', l - 30));
  quadro('ilha', '#7a3ad0', (l, h) => letra('← VARAL', l / 2, h / 2 + 3, 46, '#ffe14a', l - 30));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
// recorta o letreiro `nome` pela uv original da forma (plano ou volta de cilindro)
export function letreiro(geo, nome, x = 0, y = 0, z = 0, ry = 0, sx = 1, sy = sx, sz = sx, voltas = 1) {
  const g = f(geo, '#ffffff', x, y, z, ry, 0, 0, sx, sy, sz);
  const origem = (geo.index ? geo.toNonIndexed() : geo).attributes.uv, uv = g.attributes.uv;
  const [a, b, l, h] = LETREIROS[nome];
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (a + ((origem.getX(i) * voltas) % 1.0001) * l) / 512, 1 - (b + (1 - origem.getY(i)) * h) / 512);
  return g;
}
export const materialAtlas = (of) => of.dono(new Tinta({ name: 'ilha', map: of.dono(atlas()), vertexColors: true, flatShading: true, side: THREE.DoubleSide }));

// ---------- um desenho só ----------
// muitas formas num material: corte por cópia e nível de detalhe pela distância (o `ver` da oficina cuida disso)
export function lotear(of, material, itens, op = {}) {
  const formas = [...new Set(itens.flatMap((o) => o.formas))];
  const m = new THREE.BatchedMesh(itens.length, formas.reduce((t, g) => t + g.attributes.position.count, 0), formas.reduce((t, g) => t + g.index.count, 0), material);
  const ids = new Map(formas.map((g) => [g, m.addGeometry(of.dono(g))]));
  for (const o of itens) {
    o.ids = [0, 1, 2].map((n) => ids.get(o.formas[Math.min(n, o.formas.length - 1)]));
    o.n = 2; o.visto = true;
    o.i = m.addInstance(o.ids[2]);
    m.setMatrixAt(o.i, o.m);
  }
  of.guardar(of.dono(m), op);
  m.userData.itens = itens;
  return m;
}
// um item do lote: `formas` = [perto, meio, longe]
export function item(formas, x, y, z, { ry = 0, rx = 0, rz = 0, s = 1, sx = s, sy = s, sz = s, ate = [60, 160], some = 1e9, ralo = false } = {}) {
  const g = formas[0];
  if (!g.boundingSphere) g.computeBoundingSphere();
  return { formas, m: matriz(x, y, z, ry, rx, rz, sx, sy, sz).clone(), x, z, raio: (g.boundingSphere.radius + g.boundingSphere.center.length() * 0.5) * Math.max(sx, sy, sz), d0: ate[0], d1: ate[1], some, ralo };
}
// coisa única, já no lugar do mundo: entra no mesmo lote e é cortada sozinha pela câmera
export function fixo(g, some = 1e9) {
  g.computeBoundingSphere();
  const { center: c, radius } = g.boundingSphere;
  return { formas: [comIndice(g)], m: new THREE.Matrix4(), x: c.x, z: c.z, raio: radius, d0: 0, d1: 0, some, ralo: false };
}
