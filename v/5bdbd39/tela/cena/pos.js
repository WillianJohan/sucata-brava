// A câmera: a cena sai em luz linear para uma imagem de ponto flutuante e passa por oclusão, fumaça em meia resolução, borrão de
// movimento, feixes de sol, brilho, exposição automática, curva de filme e grão, como a imagem de uma câmera de verdade.
import * as THREE from '../../vendor/three/three.module.js';

export const VOLUME = 1, CALOR = 2; // camadas: gás e fogo em meia resolução; ondas de calor (rg = desvio da imagem)
// para quem desenha em VOLUME: some junto do que está na frente e amacia onde encosta. Sempre com depthTest desligado
export const uFundo = { uProf: { value: null }, uProfTela: { value: new THREE.Vector2(1, 1) }, uCorte: { value: new THREE.Vector2(0.4, 1200) } };
export const GLSL_FUNDO = `
uniform highp sampler2D uProf; uniform vec2 uProfTela, uCorte;
// metros da câmera (ao longo do olhar) até a primeira coisa sólida neste pixel
float fundoDaCena() { float z = texture2D(uProf, gl_FragCoord.xy * uProfTela).r * 2. - 1.; return 2. * uCorte.x * uCorte.y / (uCorte.y + uCorte.x - z * (uCorte.y - uCorte.x)); }`;

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const LUMA = 'float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }';
const RECONSTROI = `
uniform highp sampler2D uProf; uniform mat4 uInvProj; uniform vec2 uCorte;
float linear(float z) { z = z * 2. - 1.; return 2. * uCorte.x * uCorte.y / (uCorte.y + uCorte.x - z * (uCorte.y - uCorte.x)); }
vec3 daVista(vec2 uv, float z) { vec4 p = uInvProj * vec4(vec3(uv, z) * 2. - 1., 1.); return p.xyz / p.w; }`;

const F_OCLUSAO = `
varying vec2 vUv; uniform vec2 uPasso; uniform float uEscala; ${RECONSTROI}
void main() {
  float z = texture2D(uProf, vUv).r;
  if (z >= 1.) { gl_FragColor = vec4(1., 1., 0., 1.); return; }
  vec3 p = daVista(vUv, z);
  // a normal sai dos vizinhos mais próximos em profundidade: não vaza nas quinas
  vec3 dx1 = daVista(vUv + vec2(uPasso.x, 0.), texture2D(uProf, vUv + vec2(uPasso.x, 0.)).r) - p, dx2 = p - daVista(vUv - vec2(uPasso.x, 0.), texture2D(uProf, vUv - vec2(uPasso.x, 0.)).r);
  vec3 dy1 = daVista(vUv + vec2(0., uPasso.y), texture2D(uProf, vUv + vec2(0., uPasso.y)).r) - p, dy2 = p - daVista(vUv - vec2(0., uPasso.y), texture2D(uProf, vUv - vec2(0., uPasso.y)).r);
  vec3 n = normalize(cross(abs(dx1.z) < abs(dx2.z) ? dx1 : dx2, abs(dy1.z) < abs(dy2.z) ? dy1 : dy2));
  float giro = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832;
  float soma = 0., raio = 1.7;
  for (int i = 0; i < AMOSTRAS; i++) {
    float t = (float(i) + 0.5) / float(AMOSTRAS), a = giro + t * 6.2832 * 3.;
    // raio pequeno para o contato, grande para a massa
    float r = mix(0.12, raio, t * t);
    vec2 uv = vUv + vec2(cos(a), sin(a)) * vec2(uEscala, 1.) * min(0.12, r / -p.z);
    vec3 v = daVista(uv, texture2D(uProf, uv).r) - p;
    float d = dot(v, v);
    soma += max(0., dot(v, n) - 0.02 - 0.0012 * -p.z) / (d + 0.02) * sqrt(r) * max(0., 1. - d / (raio * raio * 1.6));
  }
  float o = max(0., 1. - soma * 2.3 / float(AMOSTRAS));
  gl_FragColor = vec4(mix(o, 1., smoothstep(70., 160., -p.z)), -p.z / uCorte.y, 0., 1.);
}`;
const F_ALISA = `
varying vec2 vUv; uniform sampler2D uTex; uniform vec2 uPasso;
void main() {
  vec2 c = texture2D(uTex, vUv).rg; float s = 0., w = 0.;
  for (int i = -2; i < 2; i++) for (int k = -2; k < 2; k++) {
    vec2 v = texture2D(uTex, vUv + (vec2(i, k) + 0.5) * uPasso).rg; float q = max(0.001, 1. - abs(v.g - c.g) / (0.02 * c.g + 2e-4));
    s += v.r * q; w += q;
  }
  gl_FragColor = vec4(s / w, c.g, 0., 1.);
}`;
// desce de tamanho sem piscar: no primeiro degrau, ponto isolado muito claro pesa menos
const F_DESCE = `
varying vec2 vUv; uniform sampler2D uTex; uniform vec2 uPasso; uniform float uPrimeiro; ${LUMA}
vec3 p(float x, float y) { vec3 c = min(texture2D(uTex, vUv + vec2(x, y) * uPasso).rgb, vec3(60.)); return c; }
void main() {
  vec3 a = p(-1., -1.), b = p(1., -1.), c = p(-1., 1.), d = p(1., 1.), e = p(0., 0.);
  if (uPrimeiro > 0.5) {
    float wa = 1. / (1. + luma(a)), wb = 1. / (1. + luma(b)), wc = 1. / (1. + luma(c)), wd = 1. / (1. + luma(d)), we = 2. / (1. + luma(e));
    vec3 s = (a * wa + b * wb + c * wc + d * wd + e * we) / (wa + wb + wc + wd + we);
    gl_FragColor = vec4(max(s, 0.), 1.);
  } else gl_FragColor = vec4((a + b + c + d) * 0.17 + e * 0.32, 1.);
}`;
const F_SOBE = `
varying vec2 vUv; uniform sampler2D uTex; uniform vec2 uPasso; uniform float uPeso;
void main() {
  vec3 s = texture2D(uTex, vUv).rgb * 4.;
  s += (texture2D(uTex, vUv + vec2(uPasso.x, 0.)).rgb + texture2D(uTex, vUv - vec2(uPasso.x, 0.)).rgb + texture2D(uTex, vUv + vec2(0., uPasso.y)).rgb + texture2D(uTex, vUv - vec2(0., uPasso.y)).rgb) * 2.;
  s += texture2D(uTex, vUv + uPasso).rgb + texture2D(uTex, vUv - uPasso).rgb + texture2D(uTex, vUv + vec2(uPasso.x, -uPasso.y)).rgb + texture2D(uTex, vUv + vec2(-uPasso.x, uPasso.y)).rgb;
  gl_FragColor = vec4(s / 16., uPeso);
}`;
const F_OLHO = `
varying vec2 vUv; uniform sampler2D uTex, uAntes; uniform float uDt; uniform vec3 uFaixa; ${LUMA}
void main() {
  float s = 0., w = 0.;
  for (int i = 0; i < 6; i++) for (int k = 0; k < 6; k++) { vec2 q = (vec2(i, k) + 0.5) / 6.; float peso = 1.2 - length(q - vec2(0.5, 0.42)); s += log(luma(texture2D(uTex, q).rgb) + 0.004) * peso; w += peso; }
  float quer = clamp(uFaixa.x / exp(s / w), uFaixa.y, uFaixa.z), antes = texture2D(uAntes, vec2(0.5)).r;
  // o olho fecha depressa e abre devagar
  if (!(antes > 0.)) antes = quer;
  gl_FragColor = vec4(mix(antes, quer, 1. - exp(-uDt * (quer < antes ? 3. : 1.2))), 0., 0., 1.);
}`;
// feixes: só o céu claro perto do sol, arrastado para longe dele
const F_RAIOS = `
varying vec2 vUv; uniform sampler2D uTex; uniform highp sampler2D uProf; uniform vec2 uSolTela; uniform float uPrimeiro, uProporcao; ${LUMA}
void main() {
  vec2 passo = (uSolTela - vUv) * (uPrimeiro > 0.5 ? 0.045 : 0.0075) * min(1., 0.9 / max(0.001, length(uSolTela - vUv)));
  vec2 uv = vUv + passo * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec3 s = vec3(0.); float w = 0., p = 1.;
  for (int i = 0; i < 8; i++) {
    vec3 c = texture2D(uTex, uv).rgb;
    if (uPrimeiro > 0.5) { vec2 d = (uv - uSolTela) * vec2(uProporcao, 1.); c = min(c, vec3(12.)) * step(0.99999, texture2D(uProf, uv).r) * exp(-dot(d, d) * 7.); }
    s += c * p; w += p; p *= 0.93; uv += passo;
  }
  gl_FragColor = vec4(s / w, 1.);
}`;
const V_FILME = 'varying vec2 vUv; varying float vOlho; uniform sampler2D uOlho; void main() { vUv = uv; vOlho = texture2D(uOlho, vec2(0.5)).r; gl_Position = vec4(position.xy, 0., 1.); }';
const F_FILME = `
varying vec2 vUv; varying float vOlho;
uniform sampler2D uCena, uVolume, uCalor, uOclusao, uBrilho, uRaios; uniform highp sampler2D uProfB;
uniform mat4 uVolta; uniform mat4 uInvVP; uniform vec4 uParados[8]; uniform vec2 uTela; uniform vec3 uCorRaios, uSombras, uLuzes;
uniform float uTempo, uExpo, uForcaBrilho, uForcaOclusao, uContraste, uSaturacao, uGrao, uVinheta, uBorrao, uSujeira; ${LUMA}
float sorte(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// curva AgX (Troy Sobotka; aproximação de Benjamin Wrensch): luz forte desbota para o branco como em filme
vec3 agx(vec3 c) {
  c = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104) * c;
  c = clamp((log2(max(c, 1e-10)) + 12.47393) / 16.5, 0., 1.);
  vec3 x2 = c * c, x4 = x2 * x2;
  return 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + 0.4298 * x2 + 0.1191 * c - 0.00232;
}
vec3 agxFim(vec3 c) { return mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116) * c; }
void main() {
  vec2 uv = vUv;
#ifdef COM_CALOR
  uv += texture2D(uCalor, vUv).rg;
#endif
  vec2 meio = uv - 0.5;
  vec3 cor;
#ifdef COM_BORRAO
  float z = texture2D(uProfB, uv).r;
  vec4 m = uInvVP * vec4(vec3(uv, z) * 2. - 1., 1.); m.xyz /= m.w;
  float parado = 1.;
  for (int i = 0; i < 8; i++) parado = min(parado, smoothstep(uParados[i].w, uParados[i].w * 1.35, distance(m.xyz, uParados[i].xyz)));
  vec4 a = uVolta * vec4(m.xyz, 1.);
  vec2 v = (uv - (a.xy / a.w * 0.5 + 0.5)) * uBorrao * parado * step(0., a.w);
  v *= min(1., 0.026 / max(1e-5, length(v)));
  // a lente separa um pouco as cores no canto
  vec2 franja = meio * dot(meio, meio) * 0.006;
  float j = sorte(gl_FragCoord.xy + uTempo * 61.) - 0.5;
  vec3 s = vec3(0.), w = vec3(0.);
  for (int i = 0; i < 6; i++) {
    float t = (float(i) + 0.5 + j) / 6. - 0.5;
    vec3 peso = vec3(clamp(0.7 - t * 1.4, 0., 1.), 1. - abs(t), clamp(0.7 + t * 1.4, 0., 1.));
    s += min(texture2D(uCena, uv + v * t + franja * t).rgb, vec3(80.)) * peso; w += peso;
  }
  cor = s / w;
  // devolve o corte fino que a suavização come
  float quieto = 1. - smoothstep(0.0015, 0.006, length(v));
  if (quieto > 0.) { vec2 q = 1. / uTela;
    vec3 viz = (texture2D(uCena, uv + vec2(q.x, 0.)).rgb + texture2D(uCena, uv - vec2(q.x, 0.)).rgb + texture2D(uCena, uv + vec2(0., q.y)).rgb + texture2D(uCena, uv - vec2(0., q.y)).rgb) * 0.25;
    vec3 c0 = texture2D(uCena, uv).rgb; float d = (luma(c0) - luma(viz)) / (0.15 + luma(viz)); cor *= 1. + clamp(d, -0.35, 0.35) * 0.55 * quieto; }
#else
  cor = min(texture2D(uCena, uv).rgb, vec3(80.));
#endif
#ifdef COM_OCLUSAO
  float o = texture2D(uOclusao, uv).r;
  o = mix(1., o, uForcaOclusao * (1. - smoothstep(1.5, 5., luma(cor))));
  cor *= mix(vec3(o), vec3(1.), 0.25 * cor / (cor + 0.5));
#endif
  vec4 vol = texture2D(uVolume, uv);
  cor = cor * (1. - clamp(vol.a, 0., 1.)) + vol.rgb;
  vec3 brilho = texture2D(uBrilho, uv).rgb, raios = texture2D(uRaios, uv).rgb;
  cor = mix(cor, brilho, uForcaBrilho) + raios * uCorRaios;
  // poeira na lente, que só aparece quando a luz bate nela
  if (uSujeira > 0.) { vec2 q = vUv * vec2(uTela.x / uTela.y, 1.) * 9.; vec2 c = floor(q); float r = sorte(c), d = length(fract(q) - 0.3 - 0.4 * vec2(sorte(c + 3.), sorte(c + 7.)));
    cor += (brilho + raios * uCorRaios * 2.) * uSujeira * smoothstep(0.05 + 0.22 * r, 0.02 + 0.1 * r, d) * step(0.55, r) * 0.35; }
  cor *= uExpo * vOlho;
  cor *= 1. - uVinheta * smoothstep(0.12, 0.62, dot(meio, meio) * 1.25);
  cor = agx(cor);
  float l = luma(cor);
  cor = mix(vec3(l), cor, uSaturacao);
  cor = (cor - 0.5) * uContraste + 0.5;
  cor *= mix(uSombras, uLuzes, smoothstep(0.1, 0.75, l));
  cor = agxFim(max(cor, 0.));
  float g = sorte(gl_FragCoord.xy + fract(uTempo) * vec2(913., 571.)) - 0.5;
  cor += g * (uGrao * (1. - 0.7 * l) + 1. / 255.);
  gl_FragColor = vec4(clamp(cor, 0., 1.), 1.);
}`;

export function criarPos(r) {
  // aparelho que não desenha em ponto flutuante fica com 8 bits: a luz forte corta, mas há imagem
  const FLUT = r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float');
  const flut = (s = {}) => ({ type: FLUT ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...s });
  const alvo = (op) => new THREE.WebGLRenderTarget(1, 1, flut(op));
  const cenaCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), cenaQ = new THREE.Scene();
  const forma = new THREE.BufferGeometry();
  forma.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); forma.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const quadro = new THREE.Mesh(forma); quadro.frustumCulled = false; cenaQ.add(quadro);
  const mat = (fragmentShader, uniforms, o = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...o });
  const u = (v) => ({ value: v }), v2 = () => u(new THREE.Vector2());
  const NB = 6;
  let cenaRT = null, amostras = -1, opcao = { oclusao: 0, borrao: 0, amostras: 0, raios: 1 };
  const volume = alvo(), calor = alvo(), oc = [alvo(), alvo()], raios = [alvo(), alvo()], degraus = Array.from({ length: NB }, () => alvo()), olho = [alvo(), alvo()];
  const nitido = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
  Object.assign(oc[0].texture, nitido); for (const o of olho) Object.assign(o.texture, nitido);
  const uInvProj = u(new THREE.Matrix4()), uProf = u(null);
  const mOc = mat(F_OCLUSAO, { uProf, uInvProj, uCorte: uFundo.uCorte, uPasso: v2(), uEscala: u(1) }, { defines: { AMOSTRAS: 10 } });
  const mAlisa = mat(F_ALISA, { uTex: u(null), uPasso: v2() });
  const mDesce = mat(F_DESCE, { uTex: u(null), uPasso: v2(), uPrimeiro: u(0) });
  const mSobe = mat(F_SOBE, { uTex: u(null), uPasso: v2(), uPeso: u(0.6) }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const mOlho = mat(F_OLHO, { uTex: u(null), uAntes: u(null), uDt: u(0.016), uFaixa: u(new THREE.Vector3(0.18, 0.7, 1.5)) });
  const mRaios = mat(F_RAIOS, { uTex: u(null), uProf, uSolTela: v2(), uPrimeiro: u(1), uProporcao: u(1) });
  const mFilme = mat(F_FILME, {
    uCena: u(null), uVolume: u(volume.texture), uCalor: u(calor.texture), uOclusao: u(oc[1].texture), uBrilho: u(degraus[0].texture), uRaios: u(raios[1].texture), uProfB: uProf, uOlho: u(null),
    uVolta: u(new THREE.Matrix4()), uInvVP: u(new THREE.Matrix4()), uParados: u(Array.from({ length: 8 }, () => new THREE.Vector4(0, -9999, 0, 1))), uTela: v2(), uCorRaios: u(new THREE.Color()), uSombras: u(new THREE.Color(1, 1, 1)), uLuzes: u(new THREE.Color(1, 1, 1)),
    uTempo: u(0), uExpo: u(1), uForcaBrilho: u(0.06), uForcaOclusao: u(0.9), uContraste: u(1.1), uSaturacao: u(1.1), uGrao: u(0.035), uVinheta: u(0.45), uBorrao: u(0), uSujeira: u(0.5),
  }, { vertexShader: V_FILME });
  // o fogo entra no brilho por cima da cena já reduzida
  const mSoma = mat('varying vec2 vUv; uniform sampler2D uTex; void main() { gl_FragColor = min(texture2D(uTex, vUv), vec4(60., 60., 60., 1.)); }', { uTex: u(null) }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const passaSem = (m, destino) => { r.autoClear = false; passa(m, destino); r.autoClear = true; };
  const passa = (m, destino) => { quadro.material = m; r.setRenderTarget(destino); r.render(cenaQ, cenaCam); };
  const limpa = new THREE.Color(), agoraVP = new THREE.Matrix4(), antesVP = new THREE.Matrix4(), sol = new THREE.Vector3();
  let W = 1, H = 1, novo = true, vez = 0, tempo = 0;

  function medidas() {
    const n = opcao.amostras;
    if (n !== amostras || !cenaRT) {
      cenaRT?.dispose(); cenaRT?.depthTexture?.dispose();
      cenaRT = new THREE.WebGLRenderTarget(W, H, flut({ depthBuffer: true, samples: n }));
      cenaRT.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
      amostras = n;
    }
    cenaRT.setSize(W, H);
    const s = (t, d) => t.setSize(Math.max(1, Math.round(W / d)), Math.max(1, Math.round(H / d)));
    s(volume, 2); s(calor, 4); s(oc[0], 2); s(oc[1], 2); s(raios[0], 4); s(raios[1], 4);
    degraus.forEach((t, i) => s(t, 2 ** (i + 1)));
    novo = true;
  }
  const temAlgo = (cena, camada) => { let ha = false; cena.traverseVisible((o) => { if (!ha && (o.layers.mask & (1 << camada)) && (o.isMesh || o.isPoints) && (o.geometry.instanceCount ?? 1) > 0 && (o.count ?? 1) > 0) ha = true; }); return ha; };

  return {
    // esferas {x,y,z,r} que andam com a câmera e não borram: as naves
    parados: mFilme.uniforms.uParados.value,
    medir(w, h) { W = Math.max(2, w); H = Math.max(2, h); medidas(); },
    usar(o) { if (!FLUT) o = { ...o, oclusao: 0 }; opcao = { ...opcao, ...o }; mFilme.defines = { ...(o.oclusao && { COM_OCLUSAO: 1 }), ...(o.borrao && { COM_BORRAO: 1 }), COM_CALOR: 1 }; mFilme.needsUpdate = true; mOc.defines.AMOSTRAS = o.oclusao || 6; mOc.needsUpdate = true; medidas(); },
    filme({ exposicao = 1, faixa = [0.18, 0.7, 1.5], brilho = 0.06, contraste = 1.1, saturacao = 1.1, sombras = '#ffffff', luzes = '#ffffff', grao = 0.028, vinheta = 0.45, oclusao = 0.9, corRaios = '#000', sujeira = 0.12 }) {
      const f = mFilme.uniforms;
      f.uExpo.value = exposicao; f.uForcaBrilho.value = brilho; f.uContraste.value = contraste; f.uSaturacao.value = saturacao; f.uGrao.value = grao; f.uVinheta.value = vinheta; f.uForcaOclusao.value = oclusao; f.uSujeira.value = sujeira;
      // tinge sem mudar a claridade
      for (const [n, c] of [['uSombras', sombras], ['uLuzes', luzes]]) { const k = f[n].value.set(c); k.multiplyScalar(1 / (k.r * 0.2126 + k.g * 0.7152 + k.b * 0.0722)); }
      f.uCorRaios.value.set(corRaios); mOlho.uniforms.uFaixa.value.set(...faixa); novo = true;
    },
    cortar() { novo = true; },
    compilar(cena, camera) { medidas(); r.setRenderTarget(cenaRT); try { r.compile(cena, camera); } finally { r.setRenderTarget(null); } },
    desenhar(cena, camera, dirSol, dt) {
      if (!cenaRT) medidas();
      tempo = (tempo + dt) % 100;
      const autoLimpa = r.autoClear, fundo = cena.background;
      r.autoClear = true; r.setClearColor(limpa.set(0), 0);
      uFundo.uCorte.value.set(camera.near, camera.far); uFundo.uProf.value = uProf.value = null;
      r.setRenderTarget(cenaRT); camera.layers.set(0); r.render(cena, camera);
      const prof = cenaRT.depthTexture; uProf.value = uFundo.uProf.value = prof;
      const sombra = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; cena.background = null;
      uFundo.uProfTela.value.set(1 / volume.width, 1 / volume.height);
      camera.layers.set(VOLUME); r.setRenderTarget(volume); r.render(cena, camera);
      r.setRenderTarget(calor);
      if (temAlgo(cena, CALOR)) { uFundo.uProfTela.value.set(1 / calor.width, 1 / calor.height); camera.layers.set(CALOR); r.render(cena, camera); } else r.clear();
      camera.layers.set(0); cena.background = fundo; r.shadowMap.autoUpdate = sombra;

      uInvProj.value.copy(camera.projectionMatrixInverse);
      if (opcao.oclusao) {
        mOc.uniforms.uPasso.value.set(1 / oc[0].width, 1 / oc[0].height); mOc.uniforms.uEscala.value = H / W; passa(mOc, oc[0]);
        mAlisa.uniforms.uTex.value = oc[0].texture; mAlisa.uniforms.uPasso.value.set(1 / oc[0].width, 1 / oc[0].height); passa(mAlisa, oc[1]);
      }
      // feixes de sol, se ele está à frente
      sol.copy(dirSol).multiplyScalar(500).add(camera.position).project(camera);
      const f = mFilme.uniforms, frente = sol.z < 1 && Math.abs(sol.x) < 1.6 && Math.abs(sol.y) < 1.9 && opcao.raios && f.uCorRaios.value.r > 0;
      if (frente) {
        const m = mRaios.uniforms; m.uSolTela.value.set(sol.x * 0.5 + 0.5, sol.y * 0.5 + 0.5); m.uProporcao.value = W / H;
        m.uTex.value = cenaRT.texture; m.uPrimeiro.value = 1; passa(mRaios, raios[0]); m.uTex.value = raios[0].texture; m.uPrimeiro.value = 0; passa(mRaios, raios[1]);
      } else { r.setRenderTarget(raios[1]); r.clear(); }
      // brilho: a cena e o fogo juntos, que é de onde ele mais sai
      let de = cenaRT;
      degraus.forEach((t, i) => { const m = mDesce.uniforms; m.uTex.value = de.texture; m.uPasso.value.set(1 / de.width, 1 / de.height); m.uPrimeiro.value = i ? 0 : 1; passa(mDesce, t); if (!i) { mSoma.uniforms.uTex.value = volume.texture; passaSem(mSoma, t); } de = t; });
      const m = mOlho.uniforms, a = olho[vez], b = olho[vez ^= 1];
      m.uTex.value = degraus[NB - 2].texture; m.uAntes.value = a.texture; m.uDt.value = novo ? 100 : dt; passa(mOlho, b); f.uOlho.value = b.texture;
      for (let i = NB - 1; i > 0; i--) { mSobe.uniforms.uTex.value = degraus[i].texture; mSobe.uniforms.uPasso.value.set(1 / degraus[i].width, 1 / degraus[i].height); passaSem(mSobe, degraus[i - 1]); }

      agoraVP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      if (novo) antesVP.copy(agoraVP);
      f.uInvVP.value.copy(agoraVP).invert(); f.uVolta.value.copy(antesVP); antesVP.copy(agoraVP);
      // obturador de 1/2 quadro a 60: o borrão não depende de quantos quadros o aparelho faz
      f.uBorrao.value = novo ? 0 : Math.min(1.2, 0.0075 / Math.max(0.004, dt));
      f.uCena.value = cenaRT.texture; f.uTela.value.set(W, H); f.uTempo.value = tempo;
      passa(mFilme, null);
      r.autoClear = autoLimpa; novo = false;
    },
  };
}
