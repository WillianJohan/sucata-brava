// O céu: gradiente liso, sóis com auréola e a silhueta do horizonte, tudo em cor chapada e preso à câmera.
import * as THREE from '../../vendor/three/three.module.js';
import { mergeGeometries } from '../../vendor/three/BufferGeometryUtils.js';

const RAIO = 900;
// tudo na fila dos transparentes: sai na ordem certa, e só onde a cena não tapou
const semNevoa = (o) => new THREE.MeshBasicMaterial({ fog: false, depthWrite: false, transparent: true, ...o });
function tingir(g, corEm) {
  const s = g.index ? g.toNonIndexed() : g, p = s.attributes.position, a = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) corEm(c, p.getX(i), p.getY(i), p.getZ(i)).toArray(a, i * 3);
  for (const n of Object.keys(s.attributes)) if (n !== 'position') s.deleteAttribute(n);
  return s.setAttribute('color', new THREE.BufferAttribute(a, 3));
}

// `faixas`: [altura de -1 a 1, cor]; `sois`: {dir, raio, cor}; `horizonte`: {cores, n, larg, alto, topo (quanto afina), lados}
export function criarCeu({ faixas, sois = [], horizonte = null, nuvens = null }) {
  const grupo = new THREE.Group();
  const f = faixas.map(([a, c]) => [a, new THREE.Color(c)]);
  const abobada = tingir(new THREE.SphereGeometry(RAIO, 24, 20), (c, x, y) => {
    const a = y / RAIO;
    let k = 0;
    while (k < f.length - 2 && f[k + 1][0] < a) k++;
    return c.lerpColors(f[k][1], f[k + 1][1], Math.min(1, Math.max(0, (a - f[k][0]) / (f[k + 1][0] - f[k][0]))));
  });
  grupo.add(new THREE.Mesh(abobada, semNevoa({ vertexColors: true, side: THREE.BackSide })));
  for (const { dir, raio, cor } of sois) for (const [r, opacity] of [[raio * 1.45, 0.3], [raio, 1]]) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 36), semNevoa({ color: cor, opacity }));
    m.position.set(...dir).normalize().multiplyScalar(790); m.lookAt(0, 0, 0);
    grupo.add(m);
  }
  if (nuvens) {
    const l = [];
    for (let i = 0; i < nuvens.n; i++) {
      const a = i / nuvens.n * Math.PI * 2 + Math.sin(i * 5), y = 150 + 190 * Math.abs(Math.sin(i * 2.7));
      for (let k = 0; k < 4; k++) {
        const r = 34 + 30 * Math.abs(Math.sin(i * 3.1 + k * 1.9));
        l.push(tingir(new THREE.IcosahedronGeometry(r, 1).scale(1.7, 0.5, 1.7).translate(740, y + Math.sin(k * 2) * 8, (k - 1.5) * 46).rotateY(a), (c, x, h) => c.set(h > y ? nuvens.cor : nuvens.sombra)));
      }
    }
    grupo.add(new THREE.Mesh(mergeGeometries(l), semNevoa({ vertexColors: true })));
  }
  if (horizonte) {
    const l = [], { n, larg, alto, topo, lados, cores } = horizonte;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + Math.sin(i * 7) * 0.1, r = larg * (0.45 + 0.55 * Math.abs(Math.sin(i * 3.7))), h = alto * (0.3 + 0.7 * Math.abs(Math.sin(i * 5.3)));
      l.push(tingir(new THREE.CylinderGeometry(r * topo, r, h, lados).translate(Math.cos(a) * 780, h / 2 - 12, Math.sin(a) * 780), (c) => c.set(cores[i % cores.length])));
    }
    grupo.add(new THREE.Mesh(mergeGeometries(l), semNevoa({ vertexColors: true })));
  }
  grupo.children.forEach((m, i) => { m.renderOrder = -20 + i; m.frustumCulled = false; });
  return grupo;
}
export function soltarCeu(grupo) { grupo.removeFromParent(); for (const m of grupo.children) { m.geometry.dispose(); m.material.dispose(); } }
