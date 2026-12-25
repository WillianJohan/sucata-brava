// Faixas viradas para a câmera: feixes, traçantes, raios (somam luz) e cabos (tapam).
import { THREE } from '../base.js';

export function criarFitas(cena, { max = 320, soma = true } = {}) {
  const pos = new Float32Array(max * 12), uv = new Float32Array(max * 8), cor = new Float32Array(max * 16);
  const indice = new Uint16Array(max * 6);
  for (let i = 0; i < max; i++) indice.set([0, 1, 2, 2, 1, 3].map((k) => i * 4 + k), i * 6);
  const g = new THREE.BufferGeometry();
  const at = (a, n) => new THREE.BufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', at(pos, 3)); g.setAttribute('uv', at(uv, 2)); g.setAttribute('cor', at(cor, 4));
  g.setIndex(new THREE.BufferAttribute(indice, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 } }, transparent: soma, depthWrite: !soma, side: THREE.DoubleSide, blending: soma ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: 'attribute vec4 cor; varying vec4 vCor; varying vec2 vUv; void main() { vCor = cor; vUv = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: soma ? `
uniform float uT; varying vec4 vCor; varying vec2 vUv;
void main() {
  float u = vUv.x * vUv.x;
  float tremor = 0.82 + 0.18 * sin(vUv.y * 2.3 - uT * 90.0) * sin(vUv.y * 0.71 + uT * 37.0);
  vec3 c = vCor.rgb * (exp(-u * 5.0) - 0.0067) * tremor + vec3(1.0, 0.97, 0.94) * exp(-u * 45.0) * vCor.a;
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` : `
varying vec4 vCor; varying vec2 vUv;
void main() {
  float torcido = 0.75 + 0.35 * step(0.5, fract(vUv.y * 2.0 + vUv.x * 0.6));
  gl_FragColor = vec4(vCor.rgb * (1.0 - 0.6 * vUv.x * vUv.x) * torcido, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
  const malha = new THREE.Mesh(g, material);
  malha.frustumCulled = false; malha.visible = false; malha.renderOrder = 11;
  cena.add(malha);
  let n = 0;
  const olho = new THREE.Vector3();
  return {
    comecar(camera, t) { n = 0; olho.copy(camera.position); material.uniforms.uT.value = t % 100; },
    // trecho de a até b; `la`,`lb` larguras, `c` cor, `ka`,`kb` força em cada ponta, `nucleo` branco, `v` metros já percorridos
    trecho(ax, ay, az, bx, by, bz, la, lb, c, ka = 1, kb = ka, nucleo = 0, v = 0) {
      if (n >= max) return;
      const dx = bx - ax, dy = by - ay, dz = bz - az, comp = Math.hypot(dx, dy, dz);
      if (comp < 1e-3) return;
      for (let e = 0; e < 2; e++) {
        const x = e ? bx : ax, y = e ? by : ay, z = e ? bz : az, l = (e ? lb : la) / 2, k = e ? kb : ka;
        const tx = olho.x - x, ty = olho.y - y, tz = olho.z - z;
        let sx = dy * tz - dz * ty, sy = dz * tx - dx * tz, sz = dx * ty - dy * tx;
        const s = Math.hypot(sx, sy, sz) || 1;
        sx *= l / s; sy *= l / s; sz *= l / s;
        for (let q = 0; q < 2; q++) {
          const i = n * 4 + e * 2 + q, lado = q ? 1 : -1;
          pos[i * 3] = x + sx * lado; pos[i * 3 + 1] = y + sy * lado; pos[i * 3 + 2] = z + sz * lado;
          uv[i * 2] = lado; uv[i * 2 + 1] = v + (e ? comp : 0);
          cor[i * 4] = c[0] * k; cor[i * 4 + 1] = c[1] * k; cor[i * 4 + 2] = c[2] * k; cor[i * 4 + 3] = soma ? nucleo * k : 1;
        }
      }
      n++;
    },
    fim() {
      malha.visible = n > 0;
      g.setDrawRange(0, n * 6);
      if (!n) return;
      for (const [nome, t] of [['position', 12], ['uv', 8], ['cor', 16]]) { const a = g.attributes[nome]; a.clearUpdateRanges(); a.addUpdateRange(0, n * t); a.needsUpdate = true; }
    },
    limpar() { n = 0; malha.visible = false; },
  };
}
