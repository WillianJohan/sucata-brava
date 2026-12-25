// O metal das naves: um sombreador só para esqueleto, chapas presas, chapas soltas e armas. O vértice diz de que é feito
// (aço nu, tinta, borracha, vidro, luz...), se é quina, quanto de céu vê (sombra de fresta) e quanta fuligem tem.
import * as THREE from '../../../vendor/three/three.module.js';
import { textura } from '../base.js';

// o que vale para todas: relógio e a poeira do lugar
const RELOGIO = { value: 0 }, POEIRA = { value: new THREE.Color() }, REBATE = { value: new THREE.Color() };
// luz rebatida que chega por trás da câmera: sem ela a nave vira um vulto quando corre contra o sol
const RE = { deserto: [1.05, 0.92, 0.8], floresta: [0.75, 0.85, 0.75], caverna: [0.42, 0.44, 0.5] };
const PO = { deserto: '#a8825a', floresta: '#635c42', caverna: '#4a403a' };
export function ambientar(bioma, t) { RELOGIO.value = t; POEIRA.value.set(PO[bioma] ?? PO.deserto); REBATE.value.setRGB(...(RE[bioma] ?? RE.deserto)); }

const VERTICE = `
attribute vec4 dados;
varying vec4 vDados;
uniform float uTempo;
uniform vec4 uPiloto;
#ifdef CHAPAS
attribute float chapa;
attribute vec3 gonzo, eixoG;
uniform sampler2D uEstado;
#endif
vec3 roda(vec3 v, vec3 e, float a) { return v * cos(a) + cross(e, v) * sin(a) + e * dot(e, v) * (1.0 - cos(a)); }`;

// gira o piloto na curva e empena (ou some com) a chapa
const MEXE = `
vDados = dados;
vec3 objectNormal = vec3(normal), mexido = vec3(position);
if (vDados.x > 31.5) {
  float h = clamp((position.y - uPiloto.y) / 0.6, 0.0, 1.0), a = uPiloto.w * h;
  mexido = uPiloto.xyz + roda(mexido - uPiloto.xyz, vec3(1.0, 0.0, 0.0), a) + objectNormal * sin(uTempo * 2.1) * 0.006 * h;
  objectNormal = roda(objectNormal, vec3(1.0, 0.0, 0.0), a);
}
#ifdef CHAPAS
vec4 situa = texelFetch(uEstado, ivec2(int(chapa + 0.5), 0), 0);
vDados.w = max(vDados.w, situa.z);
if (situa.x < 0.5) mexido = vec3(0.0);
else if (situa.y > 0.01) {
  float a = -situa.y * (0.3 + 0.14 * sin(uTempo * 47.0 + chapa * 1.7));
  mexido = gonzo + roda(mexido - gonzo, eixoG, a);
  objectNormal = roda(objectNormal, eixoG, a);
}
#endif`;

const PINTA = `
varying vec4 vDados;
uniform sampler2D uMetal;
uniform vec3 uCor, uPoeira, uRebate;
vec3 cela(vec2 q, float l) { return texture2D(uMetal, (vec2(mod(l, 4.), 1. - floor(l / 4.)) + 0.02 + fract(q) * 0.96) / vec2(4., 2.)).rgb; }`;

const COR = `
float tipo = floor(vDados.x + 0.5); if (tipo > 31.5) tipo -= 32.0;
float quina = vDados.y, ao = vDados.z, fuligem = vDados.w;
vec2 q = vMapUv;
vec3 msk = texture2D(map, q).rgb, largo = texture2D(map, q * 0.31 + vec2(0.31, 0.57)).rgb;
vec3 foto = cela(q * 0.9, 6.0);
float grao = clamp(foto.g / 0.047, 0.55, 1.7);
float gasto = smoothstep(0.5, 0.8, quina + (msk.b - 0.5) * 1.5 + (largo.b - 0.5) * 0.8);
float risco = msk.r;
vec3 mundoN = inverseTransformDirection(normalize(vNormal), viewMatrix);
vec3 base = vColor.rgb;
float aspero = 0.5, metal = 1.0;
vec3 aco = vec3(0.56, 0.6, 0.66);
if (tipo < 0.5) {
  base *= vec3(0.3, 0.345, 0.42) * mix(1.0, grao, 0.65) * (0.72 + 0.56 * largo.g);
  base = mix(base, aco, max(gasto, risco * 0.75));
  aspero = 0.44 + (largo.b - 0.5) * 0.45 - risco * 0.2 - gasto * 0.14;
} else if (tipo < 1.5) {
  base *= vec3(0.082, 0.088, 0.1) * grao;
  base = mix(base, vec3(0.3), gasto * 0.7);
  aspero = 0.56; metal = 0.85;
} else if (tipo < 3.5) {
  vec3 p = base * (tipo < 2.5 ? uCor : vec3(1.0));
  p = mix(p, vec3(dot(p, vec3(0.333))), 0.04 + largo.g * 0.16) * (0.86 + 0.46 * largo.g) * mix(1.0, grao, 0.2);
  float lasca = smoothstep(0.67, 0.73, msk.b * 0.55 + largo.b * 0.45 + quina * 0.3 + risco * 0.12);
  float fundo = smoothstep(0.62, 0.69, msk.b * 0.55 + largo.b * 0.45 + quina * 0.3 + risco * 0.12);
  base = mix(p, vec3(0.13, 0.07, 0.045), fundo * 0.8);
  base = mix(base, aco * 0.7 * grao, max(lasca, risco * 0.45));
  metal = max(lasca, risco * 0.45);
  aspero = mix(0.4 + largo.r * 0.2 + msk.g * 0.15, 0.34, metal);
} else if (tipo < 4.5) { aspero = 0.6 + msk.g * 0.2; metal = 0.0;
} else if (tipo < 5.5) { base = vec3(0.01); aspero = 0.5; metal = 0.0;
} else if (tipo < 6.5) { base *= 0.2; aspero = 0.07 + msk.g * msk.g * 0.25; metal = 0.85;
} else if (tipo < 7.5) { base *= 0.75 + 0.5 * largo.g; aspero = 0.92; metal = 0.0;
} else if (tipo < 8.5) { base = mix(base * grao, vec3(0.05, 0.07, 0.05), smoothstep(0.5, 0.85, msk.g) * 0.7); base = mix(base, vec3(0.8, 0.55, 0.4), gasto * 0.6); aspero = 0.36 + msk.g * 0.2;
} else {
  // titânio queimado: o calor deixa faixas de palha, roxo e azul
  float f = largo.g * 1.6 + msk.g * 0.35 - 0.35;
  base *= mix(mix(vec3(0.3, 0.22, 0.12), vec3(0.17, 0.09, 0.15), smoothstep(0.3, 0.5, f)), vec3(0.08, 0.13, 0.25), smoothstep(0.55, 0.75, f)) * grao;
  base = mix(base, aco * 0.6, gasto * 0.5);
  aspero = 0.3 + msk.g * 0.2;
}
if (tipo < 4.5 || tipo > 6.5) {
  // graxa nas frestas, óleo escorrido nas paredes, poeira por cima e fuligem perto do fogo
  float suja = clamp((1.0 - ao) * 0.85 + smoothstep(0.58, 0.9, msk.g) * 0.45 - gasto * 0.8, 0.0, 1.0);
  base = mix(base, vec3(0.028, 0.024, 0.022), suja * 0.66);
  aspero = mix(aspero, 0.8, suja); metal *= 1.0 - suja * 0.6;
  float oleo = (1.0 - smoothstep(0.35, 0.7, abs(mundoN.y))) * smoothstep(0.6, 0.82, texture2D(map, vec2(q.x * 2.6, q.y * 0.17 + 0.2)).g);
  base *= 1.0 - oleo * 0.45; aspero = mix(aspero, 0.22, oleo);
  float po = smoothstep(0.55, 1.0, mundoN.y) * smoothstep(0.25, 0.85, largo.g * 0.7 + msk.g * 0.5) * (tipo > 0.5 && tipo < 1.5 ? 0.3 : 1.0);
  base = mix(base, uPoeira * 0.55, po * 0.55); aspero = mix(aspero, 0.95, po * 0.8); metal *= 1.0 - po * 0.75;
  float preto = clamp(fuligem * (0.6 + msk.g), 0.0, 1.0);
  base = mix(base, vec3(0.012, 0.01, 0.009), preto * 0.88); aspero = mix(aspero, 0.88, preto); metal *= 1.0 - preto * 0.6;
}
diffuseColor.rgb = base;`;

export function criarMetalNave({ chapas = false, estado = null, cor = '#ffffff', pivo = [0, 0, 0] } = {}) {
  const atlas = textura('nave/metal_d', { cor: true, nitida: 8 });
  const m = new THREE.MeshStandardMaterial({ map: textura('nave/foto_m', { nitida: 8 }), normalMap: textura('nave/foto_n', { nitida: 8 }), vertexColors: true, metalness: 1, roughness: 1, envMapIntensity: 1.6 });
  const u = { uCor: { value: new THREE.Color(cor) }, uPiloto: { value: new THREE.Vector4(...pivo, 0) }, uEstado: { value: estado }, uMetal: { value: atlas }, uTempo: RELOGIO, uPoeira: POEIRA, uRebate: REBATE };
  m.userData.uniformes = u;
  if (chapas) m.defines = { CHAPAS: '' };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${VERTICE}`)
      .replace('#include <beginnormal_vertex>', `${MEXE}\n#ifdef USE_TANGENT\nvec3 objectTangent = vec3(tangent.xyz);\n#endif`)
      .replace('#include <begin_vertex>', 'vec3 transformed = mexido;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>${PINTA}`)
      .replace('#include <map_fragment>', COR)
      .replace('#include <color_fragment>', '')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(aspero, 0.06, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = clamp(metal, 0.0, 1.0);')
      .replace('#include <emissivemap_fragment>', 'if (tipo > 4.5 && tipo < 5.5) totalEmissiveRadiance += vColor.rgb * fuligem * 16.0;')
      // a sombra de fresta tira o céu e o reflexo, e um pouco do sol
      .replace('#include <aomap_fragment>', `float ceu = ao * ao * 0.92 + 0.08, sol = mix(0.5, 1.0, ao);
reflectedLight.indirectDiffuse *= ceu; reflectedLight.indirectSpecular *= ceu;
reflectedLight.directDiffuse *= sol; reflectedLight.directSpecular *= sol;
float deTras = max(0.0, dot(normal, normalize(vViewPosition + vec3(0.0, 3.0, 0.0))));
reflectedLight.indirectDiffuse += uRebate * ceu * base * (0.2 + 0.8 * deTras * deTras) * (0.6 + 0.9 * metal * (1.0 - aspero));`);
  };
  m.customProgramCacheKey = () => `nave${chapas}`;
  return m;
}
// a sombra das chapas precisa sumir junto com elas
export function profundidade(material) {
  const m = new THREE.MeshDepthMaterial();
  m.defines = { CHAPAS: '' };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, material.userData.uniformes);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${VERTICE}`)
      .replace('#include <begin_vertex>', `${MEXE}\nvec3 transformed = mexido;`);
  };
  m.customProgramCacheKey = () => 'naveSombra';
  return m;
}
