// Jatos de motor: uma faixa por bocal, virada para a câmera em torno do eixo do jato, com núcleo quase branco, envelope azul,
// cauda alaranjada que treme e, no turbo, os losangos de choque. Vale um quadro.
import { THREE } from '../base.js';

export function criarChamas(cena, max = 40) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const b = new THREE.InstancedInterleavedBuffer(new Float32Array(max * 12), 12);
  b.setUsage(THREE.DynamicDrawUsage);
  [['iBase', 0], ['iEixo', 4], ['iCfg', 8]].forEach(([nome, de]) => g.setAttribute(nome, new THREE.InterleavedBufferAttribute(b, 4, de)));
  g.instanceCount = 0;
  const material = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `
attribute vec4 iBase, iEixo, iCfg; varying vec2 vP; varying vec3 vC;
void main() {
  vec3 a = (viewMatrix * vec4(iBase.xyz, 1.0)).xyz, e = mat3(viewMatrix) * iEixo.xyz;
  vec3 lado = normalize(cross(e, -a));
  float u = position.x * 1.16 - 0.16;
  vec3 p = a + e * u + lado * position.y * iBase.w;
  gl_Position = projectionMatrix * vec4(p, 1.0);
  vP = vec2(u, position.y); vC = vec3(iCfg.x, iCfg.y, iEixo.w);
}`,
    fragmentShader: `
uniform float uT; varying vec2 vP; varying vec3 vC;
float sorte(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ruido(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f); return mix(mix(sorte(i), sorte(i + vec2(1, 0)), f.x), mix(sorte(i + vec2(0, 1)), sorte(i + 1.0), f.x), f.y); }
void main() {
  float u = max(0.0, vP.x), nasce = smoothstep(-0.16, 0.02, vP.x), turbo = vC.z;
  float n = ruido(vec2(vP.x * 7.0 - uT * 38.0, vP.y * 2.5 + vC.y)), n2 = ruido(vec2(vP.x * 17.0 - uT * 71.0, vP.y * 5.0 - vC.y));
  // o jato ondula mais quanto mais longe do bocal
  float v = abs(vP.y + (n - 0.5) * 0.28 * u);
  float r = v / max(0.08, 0.62 - 0.34 * u);
  float fim = max(0.0, 1.0 - u);
  vec3 c = vec3(1.0, 0.95, 0.9) * exp(-r * r * 9.0) * exp(-u * 7.0) * 9.0;
  c += mix(vec3(0.3, 0.5, 1.0), vec3(0.45, 0.4, 1.0), u) * exp(-r * r * 2.6) * fim * fim * (1.0 + 0.6 * n2);
  c += vec3(1.0, 0.36, 0.07) * exp(-r * r * 1.7) * smoothstep(0.1, 0.45, u) * pow(fim, 2.0) * (0.3 + 0.8 * n * n2);
  if (turbo > 0.0) {
    float d = abs(cos((u * 4.4 - 0.2) * 3.14159));
    c += vec3(1.0, 0.72, 0.5) * pow(d, 10.0) * exp(-r * r * 9.0) * fim * fim * step(0.1, u) * 10.0 * turbo;
  }
  gl_FragColor = vec4(c * nasce * vC.x * smoothstep(1.0, 0.75, abs(vP.y)), 1.0);
}`,
  });
  const malha = new THREE.Mesh(g, material);
  malha.frustumCulled = false; malha.renderOrder = 12;
  cena.add(malha);
  const v = b.array;
  let n = 0;
  return {
    comecar(t) { n = 0; material.uniforms.uT.value = t % 100; },
    // do bocal (x,y,z) até onde o eixo (ex,ey,ez) leva; `raio` de meia largura
    por(x, y, z, ex, ey, ez, raio, turbo, forca, semente) {
      if (n >= max) return;
      const o = n++ * 12;
      v[o] = x; v[o + 1] = y; v[o + 2] = z; v[o + 3] = raio; v[o + 4] = ex; v[o + 5] = ey; v[o + 6] = ez; v[o + 7] = turbo;
      v[o + 8] = forca; v[o + 9] = semente;
    },
    fim() { g.instanceCount = n; if (n) { b.clearUpdateRanges(); b.addUpdateRange(0, n * 12); b.needsUpdate = true; } },
    limpar() { n = 0; g.instanceCount = 0; },
  };
}
