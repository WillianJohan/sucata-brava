// A lataria em quadrinho: um sombreador só para naves, armas, chapas soltas e tiros. Tinta chapada, aço claro onde a
// quina riscou, nanquim nas frestas e hachura na sombra. O vértice diz de que é feito (dados.x), e uma única imagem de
// riscos, desenhada aqui mesmo, faz o resto: nada para baixar.
import { criarSorteio } from '../../../nucleo/aleatorio.js';
import * as THREE from '../../../vendor/three/three.module.js';
import { Tinta } from '../tinta.js';

const RELOGIO = { value: 0 };
export function ambientar(t) { RELOGIO.value = t; }

// r: riscos de traço; g: manchas grandes; b: granulado da borda. Repete sem emenda.
function riscos() {
  const N = 128, d = new Uint8Array(N * N * 4), sorte = criarSorteio(41);
  const ruido = (passos) => {
    const g = Array.from({ length: passos * passos }, sorte), em = (x, y) => g[(y % passos) * passos + (x % passos)], suave = (t) => t * t * (3 - 2 * t);
    return (x, y) => {
      const u = x / N * passos, v = y / N * passos, i = u | 0, j = v | 0, a = suave(u - i), b = suave(v - j);
      return (em(i, j) * (1 - a) + em(i + 1, j) * a) * (1 - b) + (em(i, j + 1) * (1 - a) + em(i + 1, j + 1) * a) * b;
    };
  };
  const grande = ruido(5), medio = ruido(13), fino = ruido(32);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4;
    d[i + 1] = 255 * Math.min(1, Math.max(0, (grande(x, y) * 0.65 + medio(x, y) * 0.35 - 0.5) * 1.5 + 0.5));
    d[i + 2] = 255 * (fino(x, y) * 0.6 + medio(x, y) * 0.4);
    d[i + 3] = 255;
  }
  // riscos curtos, quase todos na mesma direção, afinando nas pontas
  for (let k = 0; k < 34; k++) {
    const x = sorte() * N, y = sorte() * N, a = 0.5 + (sorte() - 0.5) * 0.5, l = 5 + sorte() * 16;
    for (let p = 0; p <= l; p += 0.5) {
      const px = Math.round(x + Math.cos(a) * p + N) % N, py = Math.round(y + Math.sin(a) * p + N) % N;
      d[(py * N + px) * 4] = 255 * Math.min(1, Math.sin(p / l * Math.PI) * 1.6);
    }
  }
  const t = new THREE.DataTexture(d, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
let imagem = null;

const VERTICE = `
attribute vec4 dados;
varying vec4 vDados;
varying vec3 vObj;
uniform float uTempo;
uniform vec4 uPiloto;
#ifdef FROTA
attribute float vaga;
attribute vec3 gonzo, eixoG;
uniform sampler2D uEstado;
#endif
vec3 roda(vec3 v, vec3 e, float a) { return v * cos(a) + cross(e, v) * sin(a) + e * dot(e, v) * (1.0 - cos(a)); }`;

// gira o piloto na curva; some, treme, gira ou empena o que a textura de estado mandar (x: está lá, y: empeno, z: fuligem, w: giro da torre)
const MEXE = `
vDados = dados;
vec3 objectNormal = vec3(normal), mexido = vec3(position);
vObj = position;
if (vDados.x > 31.5) {
  float h = clamp((position.y - uPiloto.y) / 0.6, 0.0, 1.0), a = uPiloto.w * h;
  mexido = uPiloto.xyz + roda(mexido - uPiloto.xyz, vec3(1.0, 0.0, 0.0), a);
  objectNormal = roda(objectNormal, vec3(1.0, 0.0, 0.0), a);
}
#ifdef FROTA
vec4 situa = texelFetch(uEstado, ivec2(int(vaga + 0.5), 0), 0);
if (situa.x < 0.5) mexido = vec3(0.0);
else if (vaga < 6.5) {
  if (situa.y > 0.001) mexido = gonzo + roda(mexido - gonzo, eixoG, situa.y * sin(uTempo * 37.0 + vaga));
} else if (vaga < 8.5) {
  mexido = gonzo + roda(mexido - gonzo, vec3(0.0, 1.0, 0.0), situa.w);
  objectNormal = roda(objectNormal, vec3(0.0, 1.0, 0.0), situa.w);
} else {
  vDados.w = max(vDados.w, situa.z);
  if (situa.y > 0.01) {
    float a = -situa.y * (0.35 + 0.15 * sin(uTempo * 47.0 + vaga * 1.7));
    mexido = gonzo + roda(mexido - gonzo, eixoG, a);
    objectNormal = roda(objectNormal, eixoG, a);
  }
}
#endif`;

const PINTA = `
varying vec4 vDados;
varying vec3 vObj;
uniform sampler2D uRisco;
uniform vec3 uCor, uEfeito;
uniform float uTempo;`;

const COR = `
float tipo = floor(vDados.x + 0.5); if (tipo > 31.5) tipo -= 32.0;
float quina = vDados.y, ao = vDados.z, fuligem = vDados.w;
vec3 msk = texture2D(uRisco, (vObj.xz + vObj.y * vec2(0.73, 0.57)) * 0.55).rgb;
vec3 base = vColor.rgb, brilho = vec3(0.0);
const vec3 NANQUIM = vec3(0.008, 0.005, 0.016), ACO = vec3(0.62, 0.72, 0.86);
bool pintado = (tipo > 1.5 && tipo < 2.5) || (tipo > 9.5 && tipo < 10.5);
if (pintado) base *= uCor;
// faixa dupla de corrida no dorso
if (tipo > 9.5 && tipo < 10.5 && abs(abs(vObj.z) - 0.15) < 0.055) base = vec3(1.0, 0.9, 0.68);
if (tipo > 0.5 && tipo < 1.5) base *= vec3(0.045, 0.032, 0.075);
bool lata = tipo < 0.5 || pintado || (tipo > 2.5 && tipo < 3.5) || (tipo > 7.5 && tipo < 9.5);
if (tipo > 4.5 && tipo < 5.5) { brilho = base * min(fuligem * 16.0, 1.6); base = vec3(0.0); }
else if (lata) {
  float gasto = step(0.93, quina + (msk.b - 0.5) * 0.36);
  base = mix(base, ACO, max(gasto * 0.85, step(0.6, msk.r) * 0.75));
  // manchas de outra mão de tinta, chapadas
  base *= 1.0 - 0.2 * step(msk.g, 0.3);
  // fuligem vira borrão de nanquim
  base = mix(base, NANQUIM, step(1.03 - fuligem * 0.75, msk.g * 0.75 + msk.b * 0.25));
}
base = mix(NANQUIM, base, ao);
brilho += base * 0.24;
if (uEfeito.x > 0.0) {
  float lambe = step(0.62, msk.g * 0.6 + msk.b * 0.4 + 0.22 * sin(uTempo * 9.0 + vObj.x * 4.0 + vObj.y * 6.0));
  base = mix(base, vec3(1.0, 0.16, 0.0), uEfeito.x * (0.4 + 0.45 * lambe));
  brilho += vec3(1.0, 0.45, 0.02) * lambe * uEfeito.x * 0.8;
}
if (uEfeito.y > 0.0) {
  float gosma = step(0.52, msk.g + 0.06 * sin(uTempo * 4.0 + vObj.y * 9.0));
  base = mix(base, gosma > 0.5 ? vec3(0.36, 0.85, 0.02) : vec3(0.08, 0.3, 0.02), uEfeito.y * (0.45 + 0.45 * gosma));
}
if (uEfeito.z > 0.0) {
  base = mix(base, vec3(0.34, 0.66, 1.0), uEfeito.z * 0.65);
  base = mix(base, vec3(0.92, 0.97, 1.0), uEfeito.z * step(0.6, msk.b * 0.6 + msk.g * 0.4));
  brilho += vec3(0.05, 0.14, 0.26) * uEfeito.z;
}
diffuseColor.rgb = base;`;

// hachura onde o sol não bate
const HACHURA = `
#if NUM_DIR_LIGHTS > 0
if (dot(normal, directionalLights[0].direction) < 0.0 && fract((gl_FragCoord.x + gl_FragCoord.y) / 7.0) < 0.36) { reflectedLight.indirectDiffuse *= 0.45; totalEmissiveRadiance *= 0.5; }
#endif`;

// `estado`: a textura que liga peças, armas e chapas (só a malha das naves tem). Sem ela serve chapa solta, sucata e tiro.
export function criarMetalNave({ estado = null, cor = '#ffffff', pivo = [0, 0, 0] } = {}) {
  const m = new Tinta({ vertexColors: true, borda: 0.55 });
  const u = { uCor: { value: new THREE.Color(cor) }, uEfeito: { value: new THREE.Vector3() }, uPiloto: { value: new THREE.Vector4(...pivo, 0) }, uEstado: { value: estado }, uRisco: { value: (imagem ??= riscos()) }, uTempo: RELOGIO };
  m.userData.uniformes = u;
  if (estado) m.defines = { ...m.defines, FROTA: '' };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${VERTICE}`)
      .replace('#include <beginnormal_vertex>', MEXE)
      .replace('#include <begin_vertex>', 'vec3 transformed = mexido;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>${PINTA}`)
      .replace('#include <map_fragment>', COR)
      .replace('#include <color_fragment>', '')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += brilho;')
      .replace('#include <aomap_fragment>', HACHURA);
  };
  m.customProgramCacheKey = () => `nave${!!estado}`;
  return m;
}
