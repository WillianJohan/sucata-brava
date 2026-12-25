// O que se desenha por cima da cena: as linhas de velocidade do nitro e o vermelho de quem está quase caindo. A cena vai direto
// para a tela, na resolução cheia e com a borda alisada pela placa; este véu só existe enquanto tem o que mostrar.
import * as THREE from '../../vendor/three/three.module.js';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const FRAG = `
varying vec2 vUv;
uniform float uCorre, uT, uGolpe;
void main() {
  vec2 q = vUv - 0.5;
  float raio = length(q) * 1.41, linha = 0.;
  if (uCorre > 0.01) {
    float a = atan(q.y, q.x) * 23., i = floor(a), h = fract(sin(i * 91.7 + floor(uT * 14.) * 17.3) * 4375.5);
    linha = smoothstep(0.32 * h, 0., abs(fract(a) - 0.5)) * step(0.55, h) * smoothstep(1. - 0.55 * h, 1.05, raio) * uCorre * 0.75;
  }
  float dor = uGolpe * smoothstep(0.55, 1.1, raio);
  gl_FragColor = vec4(mix(vec3(1., 0.97, 0.88), vec3(0.75, 0.02, 0.02), dor / max(1e-3, dor + linha)), 1. - (1. - linha) * (1. - dor));
  #include <colorspace_fragment>
}`;

export function criarPos(r) {
  const u = { uCorre: { value: 0 }, uT: { value: 0 }, uGolpe: { value: 0 } };
  const material = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, depthTest: false, depthWrite: false, transparent: true });
  const folha = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)).setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)), material);
  folha.frustumCulled = false;
  const palco = new THREE.Scene(), olho = new THREE.Camera();
  palco.add(folha);
  const veu = () => { r.autoClear = false; r.render(palco, olho); r.autoClear = true; };
  return {
    correr(v) { u.uCorre.value = v; },
    golpe(v) { u.uGolpe.value = v; },
    // compila e desenha tudo uma vez, com o véu junto
    aquecer(cena, camera) { r.compile(cena, camera); r.render(cena, camera); veu(); },
    desenhar(cena, camera) {
      r.render(cena, camera);
      if (u.uCorre.value <= 0.01 && u.uGolpe.value <= 0.01) return;
      u.uT.value = performance.now() / 1000 % 100;
      veu();
    },
  };
}
