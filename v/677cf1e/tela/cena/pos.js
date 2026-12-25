// A página do quadrinho: a cena vai para uma imagem e um passo só põe nanquim no contorno (pela profundidade), acerta a cor e
// risca as linhas de velocidade. Um passo, imagem de 8 bits: é o que mantém o celular fluido.
import * as THREE from '../../vendor/three/three.module.js';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const FRAG = `
varying vec2 vUv;
uniform sampler2D uCena; uniform highp sampler2D uProf;
uniform vec2 uPasso, uCorte; uniform vec4 uGrade; uniform vec3 uSombras, uLuzes, uNanquim; uniform float uTraco, uCorre, uT, uGolpe;
float luma(vec3 c) { return dot(c, vec3(0.3, 0.59, 0.11)); }
void main() {
  vec3 cor = texture2D(uCena, vUv).rgb;
  // num plano a profundidade gravada é linear na tela: a segunda diferença só aparece em quina e contorno
  vec2 px = uPasso * uTraco;
  float d = texture2D(uProf, vUv).r;
  float e = texture2D(uProf, vUv + vec2(px.x, 0.)).r, o = texture2D(uProf, vUv - vec2(px.x, 0.)).r, n = texture2D(uProf, vUv + vec2(0., px.y)).r, s = texture2D(uProf, vUv - vec2(0., px.y)).r;
  float perto = min(d, min(min(e, o), min(n, s)));
  float z = uCorte.x * uCorte.y / (uCorte.y - perto * (uCorte.y - uCorte.x));
  float quebra = max(abs(e + o - 2. * d), abs(n + s - 2. * d)) * z / uCorte.x;
  float tinta = smoothstep(0.035, 0.09, quebra) * (1. - smoothstep(90., 380., z));
#ifdef SUAVE
  // serrilhado: onde a claridade quebra, mistura ao longo da borda
  vec3 ce = texture2D(uCena, vUv + vec2(uPasso.x, 0.)).rgb, co = texture2D(uCena, vUv - vec2(uPasso.x, 0.)).rgb, cn = texture2D(uCena, vUv + vec2(0., uPasso.y)).rgb, cs = texture2D(uCena, vUv - vec2(0., uPasso.y)).rgb;
  float gx = abs(luma(ce) - luma(co)), gy = abs(luma(cn) - luma(cs));
  cor = mix(cor, gx > gy ? (cn + cs) * 0.5 : (ce + co) * 0.5, smoothstep(0.08, 0.3, max(gx, gy)) * 0.6);
#endif
  float y = luma(cor);
  cor = mix(vec3(y), cor, uGrade.z);
  cor = mix(cor, cor * cor * (3. - 2. * cor), uGrade.y) * uGrade.x;
  cor *= mix(uSombras, uLuzes, smoothstep(0.05, 0.6, y));
  cor = mix(cor, uNanquim, tinta * 0.94);
  vec2 q = vUv - 0.5;
  float raio = length(q) * 1.41;
  if (uCorre > 0.01) {
    float a = atan(q.y, q.x) * 23., i = floor(a), h = fract(sin(i * 91.7 + floor(uT * 14.) * 17.3) * 4375.5);
    float linha = smoothstep(0.32 * h, 0., abs(fract(a) - 0.5)) * step(0.55, h) * smoothstep(1. - 0.55 * h, 1.05, raio);
    cor = mix(cor, vec3(1., 0.97, 0.88), linha * uCorre * 0.75);
  }
  cor *= 1. - uGrade.w * raio * raio * raio;
  cor = mix(cor, vec3(0.75, 0.02, 0.02), uGolpe * smoothstep(0.55, 1.1, raio));
  gl_FragColor = vec4(cor, 1.);
  #include <colorspace_fragment>
}`;

export function criarPos(r) {
  const alvo = new THREE.WebGLRenderTarget(4, 4, { samples: 0, type: THREE.UnsignedByteType, colorSpace: THREE.SRGBColorSpace, generateMipmaps: false, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
  const u = {
    uCena: { value: alvo.texture }, uProf: { value: alvo.depthTexture }, uPasso: { value: new THREE.Vector2() }, uCorte: { value: new THREE.Vector2() }, uGrade: { value: new THREE.Vector4(1, 0.2, 1, 0.3) },
    uSombras: { value: new THREE.Color('#fff') }, uLuzes: { value: new THREE.Color('#fff') }, uNanquim: { value: new THREE.Color('#0d0a12') }, uTraco: { value: 1 }, uCorre: { value: 0 }, uT: { value: 0 }, uGolpe: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, depthTest: false, depthWrite: false, defines: { SUAVE: '' } });
  const folha = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)).setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)), material);
  folha.frustumCulled = false;
  const palco = new THREE.Scene(), olho = new THREE.Camera();
  palco.add(folha);
  return {
    correr(v) { u.uCorre.value = v; },
    golpe(v) { u.uGolpe.value = v; },
    usar({ amostras }) {
      if (alvo.samples !== amostras) { alvo.samples = amostras; alvo.dispose(); }
      const suave = !amostras;
      if (suave !== ('SUAVE' in material.defines)) { if (suave) material.defines.SUAVE = ''; else delete material.defines.SUAVE; material.needsUpdate = true; }
    },
    // `traco`: grossura do nanquim em pontos da imagem
    medir(l, a, traco) { alvo.setSize(Math.max(1, l), Math.max(1, a)); u.uPasso.value.set(1 / l, 1 / a); u.uTraco.value = traco; },
    filme({ brilho = 1, contraste = 0.25, saturacao = 1.1, canto = 0.3, sombras = '#ffffff', luzes = '#ffffff' }) {
      u.uGrade.value.set(brilho, contraste, saturacao, canto); u.uSombras.value.set(sombras); u.uLuzes.value.set(luzes);
    },
    compilar(cena, camera) { r.setRenderTarget(alvo); r.compile(cena, camera); r.setRenderTarget(null); r.compile(palco, olho); },
    desenhar(cena, camera) {
      u.uCorte.value.set(camera.near, camera.far); u.uT.value = performance.now() / 1000 % 100;
      r.setRenderTarget(alvo); r.render(cena, camera);
      r.setRenderTarget(null); r.render(palco, olho);
    },
  };
}
