// Água e lava: uma malha por trecho, na altura do espelho e, na lava, bolhas e respingos.
import { CELA } from '../../../nucleo/pista.js';
import { ruido } from '../../../nucleo/aleatorio.js';
import { THREE, Tinta } from '../base.js';

// Distância até a divisa da célula mais próxima, numa imagem que se repete a cada 8 células: calcular as células por ponto da tela
// pesaria demais no celular quando o mar enche a imagem
const LADO = 8, PIXELS = 256;
let celulas = null;
function imagemCelulas() {
  if (celulas) return celulas;
  const d = new Uint8Array(PIXELS * PIXELS * 4), x = [], z = [];
  for (let i = 0; i < LADO * LADO; i++) { x.push(0.12 + 0.76 * ruido(i * 3.7 + 0.5, 11.3)); z.push(0.12 + 0.76 * ruido(i * 5.3 + 0.5, 47.9)); }
  for (let l = 0, o = 0; l < PIXELS; l++) for (let c = 0; c < PIXELS; c++, o += 4) {
    const u = c / PIXELS * LADO, v = l / PIXELS * LADO, i = Math.floor(u), k = Math.floor(v);
    let a = 9, b = 9;
    for (let dk = -1; dk <= 1; dk++) for (let di = -1; di <= 1; di++) {
      const q = ((k + dk + LADO) % LADO) * LADO + (i + di + LADO) % LADO, e = Math.hypot(i + di + x[q] - u, k + dk + z[q] - v);
      if (e < a) { b = a; a = e; } else if (e < b) b = e;
    }
    d[o] = Math.min(255, (b - a) * 255); d[o + 3] = 255;
  }
  celulas = new THREE.DataTexture(d, PIXELS, PIXELS);
  celulas.wrapS = celulas.wrapT = THREE.RepeatWrapping;
  celulas.magFilter = THREE.LinearFilter; celulas.minFilter = THREE.LinearMipmapLinearFilter; celulas.generateMipmaps = true;
  celulas.needsUpdate = true;
  return celulas;
}
// `q` em células; a parede entre elas ondula com `anda`
const CELULAS = `
uniform sampler2D tCelulas;
float divisa(vec2 q, float anda) { return texture2D(tCelulas, (q + 0.16 * vec2(sin(anda + q.y * 1.7), cos(anda * 0.8 + q.x * 1.9))) / 8.).r; }
float corte(float e, float x) { float w = max(fwidth(x), 0.003); return smoothstep(e - w, e + w, x); }`;

export function criarLiquidos(of, p, uRuido, uT) {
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

  const liquido = (cor, chave) => {
    const m = of.dono(new Tinta({ color: '#ffffff', liso: true }));
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { tRuido: uRuido, uT, tCelulas: { value: imagemCelulas() } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float funda; varying float vFunda; varying vec3 vMundo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFunda = funda; vMundo = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D tRuido; uniform float uT; varying float vFunda; varying vec3 vMundo;\n${CELULAS}`)
        .replace('#include <emissivemap_fragment>', `vec2 w = vMundo.xz; float longe = length(vViewPosition); vec4 n = texture2D(tRuido, w / 37. + uT * 0.008);\n${cor}`);
    };
    m.customProgramCacheKey = () => chave;
    return m;
  };
  // água: do azul fundo ao claro da beira, desenho de luz nas células e espuma branca na margem
  const [fundoC, rasoC] = caverna ? ['0.03, 0.13, 0.32', '0.08, 0.42, 0.56'] : p.dados.bioma === 'floresta' ? ['0.05, 0.30, 0.36', '0.16, 0.58, 0.52'] : ['0.02, 0.25, 0.40', '0.06, 0.52, 0.56'];
  const agua = liquido(`
float raso = 1. - smoothstep(0.3, 3.5, vFunda + (n.b - 0.5) * 2.);
vec3 cor = mix(vec3(${fundoC}), vec3(${rasoC}), raso);
float rede = divisa(w / 5.5 + (n.rg - 0.5) * 1.5, uT * 0.9);
cor += vec3(0.16, 0.26, 0.26) * (1. - smoothstep(0.04, 0.09, rede)) * (1. - smoothstep(60., 220., longe));
float onda = fract(vFunda * 0.9 - uT * 0.22 + n.a * 0.8);
float espuma = max(1. - corte(0.32, vFunda + (n.a - 0.5) * 0.5), smoothstep(0.82, 0.88, onda) * (1. - smoothstep(0.6, 1.5, vFunda)));
diffuseColor.rgb = mix(cor, vec3(0.85, 0.95, 0.92), espuma);`, `agua${p.dados.bioma}`);
  // lava: placas escuras de casca e fendas em três tintas
  const lava = liquido(`
vec2 anda = vec2(uT * 0.21, uT * 0.09);
float fenda = divisa((w + anda + (n.rg - 0.5) * 7.) / 6.2, uT * 0.12) + (n.a - 0.5) * 0.22;
float beira = 1. - smoothstep(0.2, 0.7, vFunda);
fenda -= beira * 0.14;
vec3 cor = mix(mix(mix(vec3(1., 0.8, 0.24), vec3(1., 0.36, 0.02), corte(0.05, fenda)), vec3(0.75, 0.08, 0.01), corte(0.13, fenda)), vec3(0.), corte(0.22, fenda));
diffuseColor.rgb = mix(vec3(0.02), vec3(0.13, 0.05, 0.09), corte(0.24, fenda));
totalEmissiveRadiance += cor * (0.92 + 0.1 * sin(uT * 2. + n.b * 20.));`, 'lava');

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
      of.guardar(new THREE.Mesh(of.dono(g), tipo === 1 ? agua : lava));
    }
    if (tipo === 2) for (const c of celas) {
      const i = c % p.nx, k = Math.floor(c / p.nx), x = p.x0 + i * CELA, z = p.z0 + k * CELA;
      if (ruido(i * 7.13, k * 3.71) > 0.74 && y - p.altura[c] > 0.5) pontos.push({ x: x + (ruido(i * 1.9, k) - 0.5) * 3, y, z: z + (ruido(i, k * 2.3) - 0.5) * 3, s: ruido(i * 5.1, k * 9.7) });
    }
  }
  if (pontos.length) ferver(of, pontos, uT);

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
  for (const b of pontos) of.copia('bolha', cupula, bolha, { x: b.x, y: b.y, z: b.z, s: 0.25 + b.s ** 3 * 0.9 }, { alcance: 150, regiao: 200, ralo: true });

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
    for (const b of l) for (let i = 0; i < 5; i++) { P.push(b.x, b.y + 0.2, b.z); S.push(ruido(b.x + i * 7.7, b.z), ruido(b.x, b.z + i * 3.3), ruido(b.x * 0.3 + i, b.z * 0.7), i / 5); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('sorte', new THREE.Float32BufferAttribute(S, 4));
    of.guardar(new THREE.Points(of.dono(g), faisca), { alcance: 180, ordem: 3 });
  }
}
