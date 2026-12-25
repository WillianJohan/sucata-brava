// A lataria: um sombreador só para naves, armas, chapas soltas e tiros. Cor chapada em três tons de luz; o vértice diz de que
// é feito (dados.x) e quanto está de fuligem. Fogo, ácido e gelo cobrem a nave por cima.
import * as THREE from '../../../vendor/three/three.module.js';
import { Tinta, virarTraco } from '../tinta.js';

const RELOGIO = { value: 0 };
export function ambientar(t) { RELOGIO.value = t; }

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
uniform vec3 uCor, uEfeito;
uniform float uTempo;`;

const COR = `
float tipo = floor(vDados.x + 0.5); if (tipo > 31.5) tipo -= 32.0;
float ao = vDados.z, fuligem = vDados.w;
vec3 base = vColor.rgb, brilho = vec3(0.0);
bool pintado = (tipo > 1.5 && tipo < 2.5) || (tipo > 9.5 && tipo < 10.5);
if (pintado) base *= uCor;
// faixa dupla de corrida no dorso
if (tipo > 9.5 && tipo < 10.5) { float f = abs(abs(vObj.z) - 0.15); base = mix(vec3(1.0, 0.88, 0.69), base, smoothstep(0.055, 0.055 + max(fwidth(f), 0.0005), f)); }
if (tipo > 0.5 && tipo < 1.5) base *= vec3(0.12, 0.09, 0.11);
if (tipo > 4.5 && tipo < 5.5) { brilho = base * min(fuligem * 16.0, 1.6); base = vec3(0.0); }
else base *= 1.0 - 0.72 * clamp(fuligem, 0.0, 1.0);
base *= mix(0.5, 1.0, ao);
if (uEfeito.x + uEfeito.y + uEfeito.z > 0.0) {
  // manchas largas que andam pela lataria
  float m = 0.5 + 0.25 * (sin(vObj.x * 3.1 + sin(vObj.z * 2.3)) + sin(vObj.y * 4.2 + vObj.x * 1.7 - vObj.z * 2.9));
  float lambe = smoothstep(0.55, 0.65, m + 0.22 * sin(uTempo * 9.0 + vObj.x * 4.0 + vObj.y * 6.0));
  base = mix(base, vec3(1.0, 0.16, 0.0), uEfeito.x * (0.35 + 0.45 * lambe));
  brilho += vec3(1.0, 0.45, 0.02) * lambe * uEfeito.x * 0.8;
  float gosma = smoothstep(0.48, 0.54, m + 0.06 * sin(uTempo * 4.0 + vObj.y * 9.0));
  base = mix(base, mix(vec3(0.08, 0.3, 0.02), vec3(0.36, 0.85, 0.02), gosma), uEfeito.y * (0.45 + 0.45 * gosma));
  base = mix(base, mix(vec3(0.34, 0.66, 1.0), vec3(0.92, 0.97, 1.0), smoothstep(0.6, 0.66, m)), uEfeito.z * 0.7);
  brilho += vec3(0.05, 0.14, 0.26) * uEfeito.z;
}
diffuseColor.rgb = base;`;

// `estado`: a textura que liga peças, armas e chapas (só a malha das naves tem). Sem ela serve chapa solta, sucata e tiro.
// `traco`: o contorno dela, para vestir a malha estufada
export function criarMetalNave({ estado = null, cor = '#ffffff', pivo = [0, 0, 0], traco = false } = {}) {
  const m = new Tinta({ vertexColors: true });
  const u = { uCor: { value: new THREE.Color(cor) }, uEfeito: { value: new THREE.Vector3() }, uPiloto: { value: new THREE.Vector4(...pivo, 0) }, uEstado: { value: estado }, uTempo: RELOGIO };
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
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += brilho;');
  };
  m.customProgramCacheKey = () => `nave${!!estado}`;
  return traco ? virarTraco(m) : m;
}
