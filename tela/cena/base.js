// Palco 3D: renderizador, céu, luz, câmera de perseguição e o jeito único de fazer peças cartunescas.
import * as THREE from '../../vendor/three/three.module.js';
import { mergeGeometries, mergeVertices } from '../../vendor/three/BufferGeometryUtils.js';

export { THREE };
export const NEVOA = '#f2c195';

const tons = new THREE.DataTexture(new Uint8Array([105, 180, 255]), 3, 1, THREE.RedFormat);
tons.minFilter = tons.magFilter = THREE.NearestFilter;
tons.needsUpdate = true;
export const toon = (opcoes = {}) => new THREE.MeshToonMaterial({ gradientMap: tons, vertexColors: true, ...opcoes });
export const TOON = toon();

export function pintar(geometria, cor) {
  const g = geometria.index ? geometria.toNonIndexed() : geometria;
  g.deleteAttribute('uv');
  const c = new THREE.Color(cor);
  const n = g.attributes.position.count;
  const cores = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(cores, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(cores, 3));
  return g;
}
// peça pintada e posicionada: peca(new BoxGeometry(..), '#fff', {x,y,z,rx,ry,rz,sx,sy,sz})
export function peca(geometria, cor, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
  return pintar(geometria, cor).applyMatrix4(m);
}
export function juntar(pecas) {
  const g = mergeGeometries(pecas);
  g.computeVertexNormals();
  return g;
}
// atalhos de forma: caixa e cilindro (deitado no eixo x)
export const caixa = (l, a, p, cor, pos) => peca(new THREE.BoxGeometry(l, a, p), cor, pos);
export const tubo = (r1, r2, comp, cor, pos = {}, lados = 9) => peca(new THREE.CylinderGeometry(r1, r2, comp, lados).rotateZ(-Math.PI / 2), cor, pos); // r1 na frente

const materiais = new Map();
const cascas = new WeakMap(); // forma -> espessura -> casca: a mesma forma usa sempre a mesma
export function contorno(geometria, espessura = 0.06, cor = '#24161a') {
  const id = `${espessura}${cor}`;
  let prontas = cascas.get(geometria);
  if (!prontas) cascas.set(geometria, (prontas = new Map()));
  if (!prontas.has(id)) prontas.set(id, casca(geometria));
  if (!materiais.has(id)) {
    const m = new THREE.MeshBasicMaterial({ color: cor, side: THREE.BackSide });
    m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal) * ${espessura.toFixed(3)};`); };
    m.customProgramCacheKey = () => id;
    materiais.set(id, m);
  }
  return new THREE.Mesh(prontas.get(id), materiais.get(id));
}
function casca(geometria) {
  const lisa = geometria.clone();
  for (const nome of Object.keys(lisa.attributes)) if (nome !== 'position') lisa.deleteAttribute(nome);
  const g = mergeVertices(lisa, 1e-3);
  g.computeVertexNormals();
  return g;
}

function criarCeu() {
  const g = new THREE.SphereGeometry(900, 24, 14);
  const p = g.attributes.position;
  const cores = new Float32Array(p.count * 3);
  const faixas = [[-1, NEVOA], [0.02, NEVOA], [0.13, '#f6d9ae'], [0.3, '#8fd3cf'], [0.6, '#3fa3b8'], [1, '#2b7f9e']].map(([a, c]) => [a, new THREE.Color(c)]);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const a = p.getY(i) / 900;
    let k = 0;
    while (k < faixas.length - 2 && faixas[k + 1][0] < a) k++;
    c.lerpColors(faixas[k][1], faixas[k + 1][1], Math.min(1, Math.max(0, (a - faixas[k][0]) / (faixas[k + 1][0] - faixas[k][0])))).toArray(cores, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(cores, 3));
  const ceu = new THREE.Group();
  const semNevoa = (o) => new THREE.MeshBasicMaterial({ fog: false, depthWrite: false, ...o });
  ceu.add(new THREE.Mesh(g, semNevoa({ vertexColors: true, side: THREE.BackSide })));
  // dois sóis e mesetas no horizonte
  for (const [x, y, z, r, cor] of [[600, 190, -480, 46, '#fff6da'], [690, 120, -330, 24, '#ffdca0']]) {
    const halo = new THREE.Mesh(new THREE.CircleGeometry(r * 1.45, 32), semNevoa({ color: cor, transparent: true, opacity: 0.3 }));
    const sol = new THREE.Mesh(new THREE.CircleGeometry(r, 32), semNevoa({ color: cor }));
    for (const m of [halo, sol]) { m.position.set(x, y, z); m.lookAt(0, 0, 0); ceu.add(m); }
  }
  const mesas = [];
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * Math.PI * 2 + Math.sin(i * 7) * 0.1, l = 45 + 55 * Math.abs(Math.sin(i * 3.7)), h = 26 + 62 * Math.abs(Math.sin(i * 5.3));
    mesas.push(peca(new THREE.CylinderGeometry(l * 0.72, l, h, 7), i % 3 ? '#e2a27c' : '#d6906f', { x: Math.cos(a) * 780, y: h / 2 - 12, z: Math.sin(a) * 780 }));
  }
  ceu.add(new THREE.Mesh(juntar(mesas), semNevoa({ vertexColors: true })));
  ceu.children.forEach((m, i) => { m.renderOrder = -10 + i; m.frustumCulled = false; });
  return ceu;
}

export function criarPalco(canvas) {
  const renderizador = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const cena = new THREE.Scene();
  cena.fog = new THREE.Fog(NEVOA, 110, 430);
  const ceu = criarCeu();
  cena.add(ceu);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.5, 1000);
  cena.add(new THREE.HemisphereLight('#fff3df', '#b06a45', 1.75));
  const sol = new THREE.DirectionalLight('#ffe6b8', 2.3);
  sol.position.set(60, 55, -48);
  cena.add(sol);

  const estado = { tremor: 0, abre: 0, giro: 0, onde: new THREE.Vector3(), olha: new THREE.Vector3(), rumo: 0, rola: 0, novo: true };
  let densidade = Math.min(devicePixelRatio || 1, 1.75);
  let lentos = 0;
  function ajustar() {
    const { clientWidth: l, clientHeight: a } = canvas;
    if (!l || !a) return;
    renderizador.setPixelRatio(densidade);
    renderizador.setSize(l, a, false);
    camera.aspect = l / a;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(ajustar).observe(canvas);
  ajustar();
  const abertura = (graus) => { if (Math.abs(camera.fov - graus) > 0.05) { camera.fov = graus; camera.updateProjectionMatrix(); } };
  const v = new THREE.Vector3();

  return {
    renderizador, cena, camera,
    tremer(f) { estado.tremor = Math.min(1.2, Math.max(estado.tremor, f)); },
    cortar() { estado.novo = true; },
    // garagem e chegada: gira em volta da nave. No retrato o painel fica embaixo, então a nave sobe na tela
    rodear(p, dt, { perto = 9.5, alto = 3.2, painel = false } = {}) {
      estado.giro += dt * 0.35;
      const retrato = camera.aspect < 1;
      const d = perto * (retrato ? 1.25 : 1);
      abertura(retrato ? 56 : 46);
      camera.position.set(p.x + Math.cos(estado.giro) * d, p.y + alto, p.z + Math.sin(estado.giro) * d);
      camera.up.set(0, 1, 0);
      camera.lookAt(p.x, p.y + 0.3, p.z);
      const { clientWidth: l, clientHeight: a } = canvas;
      if (painel) camera.setViewOffset(l, a, retrato ? 0 : l * 0.2, retrato ? a * 0.27 : 0, l, a); else camera.clearViewOffset();
      ceu.position.copy(camera.position);
      estado.novo = true;
    },
    // atrás da nave, olhando adiante; acompanha um quarto da inclinação para não enjoar
    seguir(p, eixos, dt, { turbo = false, chao }) {
      if (camera.view?.enabled) camera.clearViewOffset();
      const retrato = camera.aspect < 1;
      const { f, r } = eixos;
      let rumo = Math.atan2(f[2], f[0]);
      if (estado.novo) { estado.rumo = rumo; estado.rola = 0; }
      let e = rumo - estado.rumo;
      e = Math.atan2(Math.sin(e), Math.cos(e));
      estado.rumo += e * (1 - Math.exp(-dt * 7.5));
      estado.rola += (Math.asin(Math.max(-1, Math.min(1, r[1]))) * 0.25 - estado.rola) * (1 - Math.exp(-dt * 6));
      estado.abre += ((turbo ? 1 : 0) - estado.abre) * (1 - Math.exp(-dt * 6));
      rumo = estado.rumo;
      const c = Math.cos(rumo), s = Math.sin(rumo);
      const atras = (retrato ? 11.5 : 9.2) + estado.abre * 1.2, alto = retrato ? 5 : 3.5;
      v.set(p.x - c * atras, p.y + alto, p.z - s * atras);
      v.y = Math.max(v.y, chao(v.x, v.z) + 1.6);
      if (estado.novo) estado.onde.copy(v);
      estado.onde.set(v.x, estado.onde.y + (v.y - estado.onde.y) * (1 - Math.exp(-dt * 9)), v.z);
      estado.novo = false;
      const treme = estado.tremor;
      estado.tremor *= Math.exp(-dt * 8);
      const t = performance.now() / 1000;
      camera.position.copy(estado.onde);
      camera.position.y += Math.sin(t * 71) * treme * 0.4;
      camera.position.x += Math.sin(t * 57) * treme * 0.4;
      camera.up.set(s * Math.sin(estado.rola), Math.cos(estado.rola), -c * Math.sin(estado.rola));
      camera.lookAt(p.x + c * 22, p.y + (retrato ? -1.2 : 0.6), p.z + s * 22);
      abertura((retrato ? 80 : 64) + estado.abre * 11);
      ceu.position.copy(camera.position);
    },
    // aparelho que não acompanha perde resolução aos poucos, nunca fluidez
    medir(dt) {
      lentos = dt > 1 / 42 ? lentos + 1 : Math.max(0, lentos - 0.5);
      if (lentos > 60 && densidade > 0.7) { densidade = Math.max(0.7, densidade - 0.25); lentos = 0; ajustar(); }
    },
    desenhar() { renderizador.render(cena, camera); },
    // ponto do mundo em pixels; `z` > 1 quer dizer atrás da câmera
    naTela(x, y, z, saida) {
      v.set(x, y, z).project(camera);
      saida.x = (v.x + 1) / 2 * canvas.clientWidth; saida.y = (1 - v.y) / 2 * canvas.clientHeight; saida.z = v.z;
      return saida;
    },
  };
}
