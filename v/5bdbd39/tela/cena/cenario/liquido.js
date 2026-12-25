// Água e lava: uma malha por trecho, na altura do espelho; por cima, névoa rente, ar quente, bolhas e respingos.
import { CELA } from '../../../nucleo/pista.js';
import { ruido } from '../../../nucleo/aleatorio.js';
import { THREE, textura } from '../base.js';
import { VOLUME, CALOR, uFundo, GLSL_FUNDO } from '../pos.js';

const NL = 10; // lâmpadas que a água reflete de cada vez
let pendentes = [];
// o bioma entrega as luzes antes de os líquidos serem criados: {x, y, z, cor: [r, g, b]}
export const luzesNaAgua = (l) => { pendentes = l; };

const LAVA_COMUM = `
vec2 sorte2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.103, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
// placas: distância até a fenda mais próxima e um número por placa
vec2 placas(vec2 q) {
  vec2 i = floor(q), f = fract(q); float a = 8., b = 8., id = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = vec2(x, y), s = sorte2(i + c); float d = length(c + s - f);
    if (d < a) { b = a; a = d; id = s.x; } else if (d < b) b = d;
  }
  return vec2(b - a, id);
}`;

const VERT_PLANO = `
attribute float funda; varying float vFunda; varying vec3 vW;
void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vFunda = funda; gl_Position = projectionMatrix * viewMatrix * w; }`;
// névoa rente ao líquido: a espessura que o olhar atravessa entre o alto da camada e o espelho (ou o que estiver antes)
const F_NEVOA = `
uniform sampler2D tRuido; uniform float uT, uDenso, uAlto; uniform vec3 uCor, uCorBaixo; varying float vFunda; varying vec3 vW; ${GLSL_FUNDO}
void main() {
  vec3 raio = vW - cameraPosition; float t0 = length(raio); vec3 rd = raio / t0;
  float cena = fundoDaCena() / max(0.2, dot(rd, -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2])));
  if (rd.y > -0.002 || cena < t0) discard;
  float t1 = min(cena, t0 + uAlto / -rd.y), esp = min(t1 - t0, 55.);
  vec3 m = vW + rd * esp * 0.45;
  float a = texture2D(tRuido, m.xz / 43. + vec2(uT * 0.012, uT * 0.006)).b, b = texture2D(tRuido, m.xz / 13. - vec2(uT * 0.031, -uT * 0.017)).a;
  float n = smoothstep(0.34, 0.72, a * 0.65 + b * 0.35);
  float cobre = (1. - exp(-esp * uDenso * n * 1.6)) * smoothstep(-0.1, 1.4, vFunda) * smoothstep(5., 22., t0) * (1. - smoothstep(150., 260., t0));
  gl_FragColor = vec4(mix(uCorBaixo, uCor, b) * cobre, cobre);
}`;
const F_CALOR = `
uniform sampler2D tRuido; uniform float uT; varying float vFunda; varying vec3 vW; ${GLSL_FUNDO}
void main() {
  float d = length(vW - cameraPosition), cena = fundoDaCena();
  float forca = smoothstep(0., 2., vFunda) * smoothstep(4., 16., d) * (1. - smoothstep(60., 190., d)) * smoothstep(0., 6., cena - d * 0.7);
  if (forca <= 0.) discard;
  vec2 n = texture2D(tRuido, vW.xz / 5.3 + vec2(uT * 0.11, -uT * 0.27)).rg + texture2D(tRuido, vW.xz / 2.3 - vec2(uT * 0.19, uT * 0.41)).rg - 1.;
  gl_FragColor = vec4(n * 0.012 * forca, 0., 1.);
}`;

export function criarLiquidos(of, p, uRuido, uT) {
  const lamps = pendentes; pendentes = [];
  const caverna = p.dados.bioma === 'caverna';
  const vale = (i, k) => i >= 0 && k >= 0 && i < p.nx && k < p.nz && p.liquido[k * p.nx + i] > 0;
  // trechos: manchas de celas vizinhas do mesmo líquido e altura
  const visto = new Uint8Array(p.nx * p.nz), manchas = [];
  for (let c = 0; c < p.nx * p.nz; c++) {
    if (!p.liquido[c] || visto[c]) continue;
    const fila = [c], tipo = p.liquido[c], y = p.nivel[c];
    visto[c] = 1;
    for (let j = 0; j < fila.length; j++) for (const d of [1, -1, p.nx, -p.nx]) {
      const v = fila[j] + d;
      if (v >= 0 && v < p.nx * p.nz && !visto[v] && p.liquido[v] === tipo && p.nivel[v] === y) { visto[v] = 1; fila.push(v); }
    }
    manchas.push({ tipo, y, celas: fila });
  }
  if (!manchas.length) return;

  const uLuz = { value: Array.from({ length: NL }, () => new THREE.Vector3(0, -999, 0)) }, uCorLuz = { value: Array.from({ length: NL }, () => new THREE.Vector3()) };
  const crosta = { value: textura('caverna/parede_d', { cor: true }) };
  const agua = of.dono(new THREE.MeshStandardMaterial({ color: caverna ? '#02080a' : '#0b140d', roughness: 0.07, metalness: 0, transparent: true, envMapIntensity: caverna ? 0.8 : 0.7 }));
  const lava = of.dono(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.78, envMapIntensity: 0.25 }));
  const injeta = (m, comum, cor, rugoso, normal, emissivo, chave) => {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { tRuido: uRuido, uT, tCrosta: crosta, uLuz, uCorLuz });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float funda; varying float vFunda; varying vec3 vMundo;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFunda = funda; vMundo = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D tRuido, tCrosta; uniform float uT; uniform vec3 uLuz[${NL}], uCorLuz[${NL}]; varying float vFunda; varying vec3 vMundo;
${comum}`)
        .replace('#include <color_fragment>', cor)
        .replace('#include <roughnessmap_fragment>', `float roughnessFactor = ${rugoso};`)
        .replace('#include <normal_fragment_maps>', normal)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${emissivo}`);
    };
    m.customProgramCacheKey = () => chave;
  };

  injeta(agua, '', `
vec3 olho = vMundo - cameraPosition; float longe = length(olho); olho /= longe;
// ondulação grande (três trens de onda) e ondinha miúda por cima
vec2 w = vMundo.xz, inc = vec2(0.);
inc += vec2(0.86, 0.5) * cos(dot(w, vec2(0.86, 0.5)) * 0.42 + uT * 1.5 + texture2D(tRuido, w / 73.).a * 8.) * 0.045;
inc += vec2(-0.34, 0.94) * cos(dot(w, vec2(-0.34, 0.94)) * 0.71 + uT * 2.1 + texture2D(tRuido, w / 49.).b * 8.) * 0.035;
inc += vec2(0.98, -0.2) * cos(dot(w, vec2(0.98, -0.2)) * 1.33 + uT * 2.9 + texture2D(tRuido, w / 61.).b * 9.) * 0.025;
vec2 n1 = texture2D(tRuido, w / 17. + vec2(uT * 0.026, uT * 0.017)).rg - 0.5, n2 = texture2D(tRuido, w / 5.7 - vec2(uT * 0.052, -uT * 0.041)).rg - 0.5, n3 = texture2D(tRuido, w.yx / 2.1 + vec2(uT * 0.11, uT * 0.07)).rg - 0.5;
float calma = 0.45 + 1.1 * smoothstep(0.35, 0.65, texture2D(tRuido, w / 97. + uT * 0.003).a);
inc += (n1 * 0.2 + n2 * 0.12 + n3 * 0.06 * (1. - smoothstep(20., 70., longe))) * calma;
vec3 wn = normalize(vec3(-inc.x, 1., -inc.y));
float fresnel = 0.02 + 0.98 * pow(1. - clamp(dot(-olho, wn), 0., 1.), 5.);
float margem = 1. - smoothstep(0.0, 1.0, vFunda);
float renda = texture2D(tRuido, w / 4.3 + uT * 0.03).b + texture2D(tRuido, w / 1.7 - uT * 0.05).a;
float vaivem = 0.5 + 0.5 * sin(vFunda * 9. + uT * 1.9 + renda * 5.);
float espuma = smoothstep(1.08, 1.36, renda * 0.85 + margem * (0.3 + 0.3 * vaivem)) * margem;
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.2, 0.2), espuma);
// raso deixa ver o fundo; fundo é escuro e fechado; rasante, vira espelho
diffuseColor.a = clamp(max(0.62 + 0.35 * smoothstep(0., 1.4, vFunda), fresnel * 1.5) + espuma, 0., 0.98) * smoothstep(-0.25, 0.3, vFunda);`,
  'mix(0.06, 0.6, espuma) + smoothstep(40., 200., longe) * 0.12',
  'normal = normalize(mat3(viewMatrix) * wn);',
  `{
  vec3 r = reflect(olho, wn);
  for (int i = 0; i < ${NL}; i++) {
    vec3 l = uLuz[i] - vMundo; float d = length(l), c = max(dot(r, l / d), 0.);
    totalEmissiveRadiance += uCorLuz[i] * (pow(c, 420.) * 5. + pow(c, 80.) * 0.09) * (0.2 + fresnel) * (1. - espuma) / (1. + d * d / 2500.);
  }
}`, 'agua');

  // crosta grossa em placas que boiam; o calor aparece nas fendas, na margem e onde a corrente arrebenta a casca
  injeta(lava, LAVA_COMUM, `
vec2 w = vMundo.xz;
vec2 torce = (texture2D(tRuido, w / 59. + uT * 0.0016).ba - 0.5) * 11. + (texture2D(tRuido, w / 14.).rg - 0.5) * 1.5;
float corrente = smoothstep(0.5, 0.63, texture2D(tRuido, (w + torce * 2.6) / 170. + 0.31).b);
corrente = max(corrente * 0.9, (1. - smoothstep(0.0, 0.5, vFunda)) * 0.45);
vec2 anda = vec2(uT * 0.21, uT * 0.09);
vec2 grande = placas((w + torce + anda) / 7.4), miuda = placas((w + torce * 0.6 + anda * 1.7) / 2.1 + 17.);
float n = texture2D(tRuido, (w + anda * 1.3) / 8.3).a, n2 = texture2D(tRuido, (w + torce * 0.4 + anda) / 2.9).b;
float liso_ = fwidth(grande.x);
// largura da fenda: casca grossa quase fechada, corrente aberta
float larga = mix(0.012, 0.24, corrente * corrente) * (0.3 + 1.5 * n);
float borda = grande.x + (n2 - 0.5) * 0.09;
float fenda = 1. - smoothstep(larga * 0.25, larga + liso_, borda);
float fina = (1. - smoothstep(0.0, 0.05 + 0.1 * corrente + fwidth(miuda.x), miuda.x)) * smoothstep(0.46 - 0.2 * corrente, 0.66, n + (grande.y - 0.5) * 0.25);
float beira = exp(-max(0., borda - larga * 0.4) * mix(22., 9., corrente));
// cordas da lava enrugada, atravessadas na correnteza
float cordas = sin((w.x + torce.x * 1.7 + n2 * 2.4) * 5.2 + uT * 0.4) * smoothstep(0.45, 0.7, n2) * (1. - smoothstep(14., 55., length(vViewPosition)));
float relevo = smoothstep(larga * 0.3, larga + 0.22, borda) * (0.5 + 0.34 * grande.y) + n2 * 0.3 + cordas * 0.028 - fina * 0.12;
float fluxo = texture2D(tRuido, (w + torce * 0.7) / 5.1 - vec2(uT * 0.09, uT * 0.035)).a;
float temp = max(fenda * (0.64 + 0.45 * corrente), fina * (0.42 + 0.3 * corrente)) * (0.45 + 1.1 * fluxo);
// placa nova, de casca fina, ainda em brasa
temp = max(temp, smoothstep(0.86, 0.99, grande.y + corrente * 0.2) * (0.16 + 0.3 * smoothstep(0.5, 0.7, n2)));
temp = max(temp, beira * (0.2 + 0.2 * corrente));
vec3 pedra = texture2D(tCrosta, (w + torce + anda) / 7.).rgb;
float cinza = smoothstep(0.52, 0.75, n2 + (grande.y - 0.5) * 0.3) * smoothstep(0.1, 0.35, borda);
diffuseColor.rgb = (vec3(0.022, 0.019, 0.018) * (0.5 + 1.4 * pedra.g) + vec3(0.05, 0.045, 0.043) * cinza) * (1. - smoothstep(0.25, 0.7, temp));`,
  'mix(0.82, 0.5, smoothstep(0.55, 0.75, grande.y) * (1. - cinza))',
  `{
  float alto = relevo * 0.55;
  vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx);
  float det = dot(dx, r1);
  normal = normalize(abs(det) * normal - sign(det) * (dFdx(alto) * r1 + dFdy(alto) * r2));
}`, `{
  float t = clamp(temp, 0., 1.2), pulsa = 0.92 + 0.16 * sin(uT * 1.3 + grande.y * 30. + n * 11.);
  vec3 c = mix(vec3(0.), vec3(0.09, 0.003, 0.), smoothstep(0.08, 0.34, t));
  c = mix(c, vec3(0.8, 0.055, 0.002), smoothstep(0.34, 0.64, t));
  c = mix(c, vec3(2.8, 0.48, 0.015), smoothstep(0.64, 0.94, t));
  c = mix(c, vec3(6., 2.1, 0.24), smoothstep(0.95, 1.22, t));
  // longe, o desenho fino vira um brilho médio em vez de pontilhado
  c = mix(c, vec3(0.3, 0.035, 0.002) * (0.4 + 2. * corrente), smoothstep(0.25, 0.8, liso_ * 3.));
  totalEmissiveRadiance += c * pulsa;
}`, 'lava');

  const fundo = { uProf: uFundo.uProf, uProfTela: uFundo.uProfTela, uCorte: uFundo.uCorte };
  const nevoa = (cor, baixo, denso, alto) => of.dono(new THREE.ShaderMaterial({
    vertexShader: VERT_PLANO, fragmentShader: F_NEVOA, transparent: true, depthTest: false, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { ...fundo, tRuido: uRuido, uT, uCor: { value: new THREE.Vector3(...cor) }, uCorBaixo: { value: new THREE.Vector3(...baixo) }, uDenso: { value: denso }, uAlto: { value: alto } },
  }));
  const nevoas = { 1: caverna ? nevoa([0.035, 0.055, 0.07], [0.008, 0.016, 0.022], 0.014, 1.8) : nevoa([0.36, 0.42, 0.38], [0.2, 0.25, 0.22], 0.022, 2), 2: nevoa([0.26, 0.065, 0.012], [0.04, 0.018, 0.014], 0.022, 3.2) };
  const ar = of.dono(new THREE.ShaderMaterial({ vertexShader: VERT_PLANO, fragmentShader: F_CALOR, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, transparent: true, uniforms: { ...fundo, tRuido: uRuido, uT } }));
  const camada = (g, y, mat, qual) => {
    const m = new THREE.Mesh(g, mat);
    m.position.y = y; m.updateMatrix(); m.layers.set(qual);
    of.guardar(m, { recebe: false, alcance: 260 });
  };

  const pontos = []; // onde a lava borbulha
  for (const { tipo, y, celas } of manchas) {
    // uma cela de folga em volta: a margem é onde o chão atravessa o espelho
    const todas = new Set();
    for (const c of celas) for (let a = -2; a <= 1; a++) for (let b = -2; b <= 1; b++) { const i = (c % p.nx) + a, k = Math.floor(c / p.nx) + b; if (i >= 0 && k >= 0 && i < p.nx - 1 && k < p.nz - 1) todas.add(k * p.nx + i); }
    // em pedaços de 200 m, para o que está longe não ser desenhado
    const pedacos = new Map();
    for (const c of todas) { const k = `${Math.floor((c % p.nx) / 50)},${Math.floor(c / p.nx / 50)}`; if (!pedacos.has(k)) pedacos.set(k, []); pedacos.get(k).push(c); }
    for (const lista of pedacos.values()) {
      const P = [], N = [], F = [], ind = [], idx = new Map();
      const v = (i, k) => {
        const key = k * p.nx + i;
        let n = idx.get(key);
        if (n === undefined) {
          n = F.length; idx.set(key, n);
          const perto = vale(i, k) || vale(i + 1, k) || vale(i - 1, k) || vale(i, k + 1) || vale(i, k - 1);
          P.push(p.x0 + i * CELA, y + (tipo === 1 ? 0.04 : 0), p.z0 + k * CELA); N.push(0, 1, 0);
          F.push(perto ? y - p.altura[key] : -2);
        }
        return n;
      };
      for (const c of lista) { const i = c % p.nx, k = Math.floor(c / p.nx); ind.push(v(i, k), v(i, k + 1), v(i + 1, k), v(i + 1, k), v(i, k + 1), v(i + 1, k + 1)); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('funda', new THREE.Float32BufferAttribute(F, 1));
      g.setIndex(ind);
      const malha = of.guardar(new THREE.Mesh(of.dono(g), tipo === 1 ? agua : lava), { recebe: tipo === 1, ordem: tipo === 1 ? 1 : 0 });
      camada(g, tipo === 1 ? 2.2 : 3.2, nevoas[tipo], VOLUME);
      if (tipo === 2) camada(g, 1.3, ar, CALOR);
      else if (lamps.length) malha.onBeforeRender = perto;
    }
    if (tipo === 2) for (const c of celas) {
      const i = c % p.nx, k = Math.floor(c / p.nx), x = p.x0 + i * CELA, z = p.z0 + k * CELA;
      if (ruido(i * 7.13, k * 3.71) > 0.74 && y - p.altura[c] > 0.5) pontos.push({ x: x + (ruido(i * 1.9, k) - 0.5) * 3, y, z: z + (ruido(i, k * 2.3) - 0.5) * 3, s: ruido(i * 5.1, k * 9.7) });
    }
  }
  if (pontos.length) ferver(of, pontos, uT);

  // as lâmpadas mais próximas, um pouco à frente da câmera, passam para o reflexo
  let quadro = -1;
  const frente = new THREE.Vector3(), alvo = new THREE.Vector3();
  function perto(r, cena, camera) {
    if (r.info.render.frame === quadro) return;
    quadro = r.info.render.frame;
    camera.getWorldDirection(frente);
    alvo.copy(camera.position).addScaledVector(frente, 45);
    const l = lamps.map((a) => [(a.x - alvo.x) ** 2 + (a.z - alvo.z) ** 2, a]).sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < NL; i++) {
      const a = l[i]?.[1];
      if (a) { uLuz.value[i].set(a.x, a.y, a.z); uCorLuz.value[i].set(...a.cor); } else uCorLuz.value[i].set(0, 0, 0);
    }
  }
}

// bolhas que incham e estouram, o respingo de cada estouro e brasas subindo: tudo animado na placa de vídeo
function ferver(of, pontos, uT) {
  const bolha = of.dono(new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  bolha.onBeforeCompile = (s) => {
    s.uniforms.uT = uT;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT; varying float vAlto, vVida;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
float fase = fract(instanceMatrix[3].x * 0.137 + instanceMatrix[3].z * 0.291);
vVida = fract(uT * (0.16 + fase * 0.2) + fase * 7.);
float incha = smoothstep(0.35, 0.86, vVida), estoura = smoothstep(0.86, 0.9, vVida);
vAlto = position.y;
transformed *= vec3(incha + estoura * 0.6, incha * (1. - estoura) * 0.75, incha + estoura * 0.6);
transformed.y -= 0.05;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAlto, vVida;').replace('#include <color_fragment>', `
diffuseColor.rgb = mix(vec3(2.6, 0.38, 0.012), vec3(0.025, 0.006, 0.003), smoothstep(0.0, 0.3, vAlto)) + vec3(2.6, 0.6, 0.03) * smoothstep(0.74, 0.88, vVida) * smoothstep(0.7, 1., vAlto);`);
  };
  bolha.customProgramCacheKey = () => 'bolha';
  const cupula = new THREE.SphereGeometry(1, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2);
  for (const b of pontos) of.copia('bolha', cupula, bolha, { x: b.x, y: b.y, z: b.z, s: 0.25 + b.s ** 3 * 0.9 }, { alcance: 150, regiao: 200, recebe: false, ralo: true });

  const faisca = of.dono(new THREE.ShaderMaterial({
    uniforms: { uT }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
uniform float uT; attribute vec4 sorte; varying vec3 vCor;
void main() {
  vec3 p = position; float a = sorte.x * 6.2832, tam;
  float fase = fract(position.x * 0.137 + position.z * 0.291), ritmo = 0.16 + fase * 0.2, vida = fract(uT * ritmo + fase * 7.);
  if (sorte.w < 0.62) {
    float t = (vida - 0.87) / ritmo, v0 = 3. + sorte.y * 6.;
    p.xz += vec2(cos(a), sin(a)) * sorte.z * 2.8 * t; p.y += v0 * t - 7. * t * t;
    float viva = step(0., t) * step(0., v0 * t - 7. * t * t);
    tam = (0.09 + sorte.z * 0.14) * viva; vCor = vec3(9., 2.4, 0.18) * max(0., 1. - t);
  } else {
    float s = fract(uT * (0.05 + sorte.y * 0.08) + sorte.x);
    p.y += s * (7. + sorte.z * 9.); p.x += sin(uT * 1.3 + a * 3. + s * 9.) * s * 2.6 + (sorte.z - 0.5) * 4.; p.z += cos(uT + a * 5. + s * 7.) * s * 2.6 + (sorte.y - 0.5) * 4.;
    tam = 0.07 * (1. - s); vCor = vec3(6., 1.3, 0.08) * (1. - s) * (0.6 + 0.4 * sin(uT * 17. + a * 9.));
  }
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mv;
  float px = tam * projectionMatrix[1][1] * 450. / -mv.z;
  vCor *= min(1., px); gl_PointSize = tam > 0. ? clamp(px, 1.2, 14.) : 0.;
  if (tam <= 0.) gl_Position = vec4(2., 2., 2., 1.);
}`,
    fragmentShader: 'varying vec3 vCor; void main() { vec2 q = gl_PointCoord - 0.5; float d = max(0., 1. - dot(q, q) * 4.); gl_FragColor = vec4(vCor * d, 1.); }',
  }));
  const grupos = new Map();
  for (const b of pontos) { const k = `${Math.floor(b.x / 160)},${Math.floor(b.z / 160)}`; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(b); }
  for (const l of grupos.values()) {
    const P = [], S = [];
    for (const b of l) for (let i = 0; i < 9; i++) { P.push(b.x, b.y + 0.2, b.z); S.push(ruido(b.x + i * 7.7, b.z), ruido(b.x, b.z + i * 3.3), ruido(b.x * 0.3 + i, b.z * 0.7), i / 9); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('sorte', new THREE.Float32BufferAttribute(S, 4));
    of.guardar(new THREE.Points(of.dono(g), faisca), { recebe: false, alcance: 180, ordem: 3 });
  }
}
