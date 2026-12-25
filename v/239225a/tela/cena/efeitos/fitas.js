// Faixas viradas para a câmera: traçantes, feixes, raios, cabos e fachos. Primeiro todo o nanquim, depois as cores:
// um raio em zigue-zague fica com um contorno só, sem traço cortando o meio. Um desenho.
import { THREE } from '../base.js';
import { rgb } from './bolotas.js';

const S = 9;
export function criarFitas(cena, { max = 280 } = {}) {
  const pos = new Float32Array(max * 2 * 12), lado = new Float32Array(max * 2 * 4), cor = new Float32Array(max * 2 * 12), miolo = new Float32Array(max * 2 * 12);
  const indice = new Uint16Array(max * 2 * 6);
  for (let i = 0; i < max * 2; i++) for (let k = 0; k < 6; k++) indice[i * 6 + k] = i * 4 + [0, 1, 2, 2, 1, 3][k];
  const g = new THREE.BufferGeometry();
  const at = (a, n) => new THREE.BufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', at(pos, 3)); g.setAttribute('lado', at(lado, 1)); g.setAttribute('cor', at(cor, 3)); g.setAttribute('miolo', at(miolo, 3));
  g.setIndex(new THREE.BufferAttribute(indice, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'attribute float lado; attribute vec3 cor, miolo; varying float vL; varying vec3 vC, vM; void main() { vL = lado; vC = cor; vM = miolo; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
varying float vL; varying vec3 vC, vM;
void main() {
  float w = fwidth(vL);
  gl_FragColor = vec4(mix(vM, vC, smoothstep(0.42 - w, 0.42 + w, abs(vL))), 1.0);
  #include <colorspace_fragment>
}`,
  });
  const malha = new THREE.Mesh(g, material);
  malha.name = 'efeito'; malha.frustumCulled = false; malha.visible = false; malha.renderOrder = 10;
  cena.add(malha);
  const seg = new Float32Array(max * S), cores = new Array(max);
  const NANQUIM = rgb('#100a18');
  let n = 0;
  const olho = new THREE.Vector3();

  function quadrado(o, ax, ay, az, bx, by, bz, la, lb, c, m) {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    for (let e = 0; e < 2; e++) {
      const x = e ? bx : ax, y = e ? by : ay, z = e ? bz : az, l = (e ? lb : la) / 2;
      const tx = olho.x - x, ty = olho.y - y, tz = olho.z - z;
      let sx = dy * tz - dz * ty, sy = dz * tx - dx * tz, sz = dx * ty - dy * tx;
      const s = Math.hypot(sx, sy, sz) || 1;
      sx *= l / s; sy *= l / s; sz *= l / s;
      for (let q = 0; q < 2; q++) {
        const i = o * 4 + e * 2 + q, sinal = q ? 1 : -1;
        pos[i * 3] = x + sx * sinal; pos[i * 3 + 1] = y + sy * sinal; pos[i * 3 + 2] = z + sz * sinal;
        lado[i] = sinal;
        cor[i * 3] = c[0]; cor[i * 3 + 1] = c[1]; cor[i * 3 + 2] = c[2];
        miolo[i * 3] = m[0]; miolo[i * 3 + 1] = m[1]; miolo[i * 3 + 2] = m[2];
      }
    }
  }

  return {
    comecar(camera) { n = 0; olho.copy(camera.position); },
    // de a até b; `la`,`lb` larguras, `c` = [miolo, borda], `traco` grossura do nanquim (0 sem)
    trecho(ax, ay, az, bx, by, bz, la, lb, c, traco = 0.07) {
      if (n >= max) return;
      const o = n * S;
      seg[o] = ax; seg[o + 1] = ay; seg[o + 2] = az; seg[o + 3] = bx; seg[o + 4] = by; seg[o + 5] = bz; seg[o + 6] = la; seg[o + 7] = lb; seg[o + 8] = traco;
      cores[n++] = c;
    },
    fim() {
      let q = 0;
      for (let i = 0; i < n; i++) {
        const o = i * S, t = seg[o + 8];
        if (!t) continue;
        const ax = seg[o], ay = seg[o + 1], az = seg[o + 2], bx = seg[o + 3], by = seg[o + 4], bz = seg[o + 5];
        const k = t / (Math.hypot(bx - ax, by - ay, bz - az) || 1), ex = (bx - ax) * k, ey = (by - ay) * k, ez = (bz - az) * k;
        quadrado(q++, ax - ex, ay - ey, az - ez, bx + ex, by + ey, bz + ez, seg[o + 6] + t * 2, seg[o + 7] + t * 2, NANQUIM, NANQUIM);
      }
      for (let i = 0; i < n; i++) {
        const o = i * S;
        quadrado(q++, seg[o], seg[o + 1], seg[o + 2], seg[o + 3], seg[o + 4], seg[o + 5], seg[o + 6], seg[o + 7], cores[i][1], cores[i][0]);
      }
      malha.visible = q > 0;
      g.setDrawRange(0, q * 6);
      if (!q) return;
      for (const [nome, t] of [['position', 12], ['lado', 4], ['cor', 12], ['miolo', 12]]) { const a = g.attributes[nome]; a.clearUpdateRanges(); a.addUpdateRange(0, q * t); a.needsUpdate = true; }
    },
    limpar() { n = 0; malha.visible = false; },
  };
}
