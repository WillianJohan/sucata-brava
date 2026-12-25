// Partículas em quatro desenhos: VOLUME (fumaça, poeira e fogo animados, do fundo para a frente, meia resolução), somadas e
// sólidas (faísca, lasca, folha: nítidas, camada 0) e CALOR (ar que treme). Tudo em vetores tipados de tamanho fixo.
import { THREE, textura } from '../base.js';
import { AR, GLSL_AR } from '../ar.js';
import { CALOR, GLSL_FUNDO, VOLUME, uFundo } from '../pos.js';
import { atlas } from './atlas.js';

export const TETO = [280, 650, 1000];
export const LUZES = 4;
const MAX = 1000, IMEDIATOS = 420, VIMED = 80, CIMED = 48, S = 22, D = 16, DV = 22, DC = 8;
const cor = new THREE.Color();
export const rgb = (hex, k = 1) => { cor.set(hex); return [cor.r * k, cor.g * k, cor.b * k]; };

// ---------- volume ----------
const V_VOL = `
attribute vec4 iPos, iCfg, iQ, iCor; attribute vec3 iEixo; attribute vec3 iR;
uniform vec4 uEu; uniform vec3 uSolDir, uSol, uNevoa; uniform float uDenso; uniform vec4 uLuzP[${LUZES}]; uniform vec3 uLuzC[${LUZES}];
varying vec4 vUv, vCor, vAr; varying vec3 vN, vFogo, vSolV; varying vec2 vR, vSol; varying vec4 vD;
${GLSL_AR}
void main() {
  vec4 mv = viewMatrix * vec4(iPos.xyz, 1.0);
  vec2 c = position.xy, q, n = c * 2.0;
  float s = iPos.w, d = -mv.z;
  vec2 tam = vec2(s * abs(iR.x) / iR.y, s);
  vSolV = normalize(mat3(viewMatrix) * uSolDir);
  vSol = vSolV.xy;
  if (dot(iEixo, iEixo) > 0.0) {
    vec3 b = mv.xyz + mat3(viewMatrix) * iEixo;
    b.z = min(b.z, -0.5);
    vec2 a = (b.xy / -b.z - mv.xy / max(d, 0.5)) * d;
    float l = length(a);
    vec2 dir = l > 1e-4 ? a / l : vec2(1.0, 0.0);
    q = dir * c.x * (l + tam.x) + vec2(-dir.y, dir.x) * c.y * tam.y;
    mv.xy += dir * l * 0.5;
    vSol = vec2(dot(vSol, dir), dot(vSol, vec2(-dir.y, dir.x)));
  } else {
    float cs = cos(iCfg.x), sn = sin(iCfg.x);
    mat2 R = mat2(cs, sn, -sn, cs);
    q = R * (c * tam);
    q.y += iR.z * s;
    n = R * n;
    vSol = vSol * R;
  }
  // abre perto da câmera
  float alfa = iCor.a * smoothstep(1.0, 4.0 + s * 0.55, d);
  // e não esconde a nave de quem joga
  if (uEu.w > 0.0) {
    vec3 eu = (viewMatrix * vec4(uEu.xyz, 1.0)).xyz;
    if (eu.z < -1.0 && d < -eu.z + 0.5) {
      float longe = length(mv.xy / d - eu.xy / -eu.z), lim = uEu.w / -eu.z + s * 0.3 / d;
      alfa *= mix(0.2, 1.0, smoothstep(lim * 0.45, lim * 1.15, longe));
    }
  }
  mv.xy += q;
  gl_Position = projectionMatrix * mv;
  vec3 raio = transpose(mat3(viewMatrix)) * mv.xyz, mundo = raio + cameraPosition;
  vD = vec4(-mv.z, max(0.35, s * 0.3), iCfg.z, iCfg.w);
  vUv = vec4(iQ.xy + (c + 0.5) * iR.xy, iQ.zw + (c + 0.5) * iR.xy);
  vR = iR.xy;
  vN = vec3(n * 0.8, iCfg.y);
  vCor = vec4(iCor.rgb, alfa);
  vFogo = vec3(0.0);
  for (int i = 0; i < ${LUZES}; i++) { vec3 v = uLuzP[i].xyz - mundo; vFogo += uLuzC[i] / (6.0 + dot(v, v)); }
  // contra o sol a poeira acende
  float contra = max(0.0, dot(normalize(raio), uSolDir));
  vFogo += uSol * pow(contra, 9.0) * 1.1;
  vAr = oAr(raio, uNevoa, uDenso);
  if (alfa < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
const F_VOL = `
uniform sampler2D uAtlas, uFluxo; uniform vec3 uSol, uAmb;
varying vec4 vUv, vCor, vAr; varying vec3 vN, vFogo, vSolV; varying vec2 vR, vSol; varying vec4 vD;
${GLSL_FUNDO}
void main() {
  float macio = clamp((fundoDaCena() - vD.x) / vD.y, 0.0, 1.0);
  float alfa = vCor.a * macio;
  if (alfa < 0.004) discard;
  float f = vN.z;
  // os dois quadros vizinhos andam um para o outro pelo fluxo medido, em vez de só trocar de opacidade
  vec2 fl = (texture2D(uFluxo, vUv.xy).rg - 0.502) * vec2(0.3, -0.3) * vR;
  vec2 ua = vUv.xy - fl * f;
  vec4 t = mix(texture2D(uAtlas, ua), texture2D(uAtlas, vUv.zw + fl * (1.0 - f)), f);
  float cobre = t.a * alfa;
  if (cobre < 0.004) discard;
  // lado claro e lado escuro: a normal de bola mais a sombra que a própria matéria faz no rumo do sol
  vec3 n = vec3(vN.xy, sqrt(max(0.05, 1.0 - dot(vN.xy, vN.xy))));
  float frente = texture2D(uAtlas, ua + vSol * vR * 0.09).a;
  float lado = clamp(dot(normalize(n), vSolV) * 0.65 + 0.4, 0.0, 1.0) * clamp(1.0 + (t.a - frente) * 1.6 - frente * 0.35, 0.15, 1.7);
  vec3 luz = uAmb * (0.8 + 0.35 * vN.y) + uSol * lado + vFogo * (1.0 + 1.5 * (1.0 - t.a));
  float h = t.r, h2 = h * h;
  vec3 c = vCor.rgb * luz * (0.35 + 1.35 * t.g) * (1.0 - 0.8 * h2 * step(0.01, vD.z));
  vec3 tom = vD.w < 0.5 ? vec3(1.0, 0.1 + 0.62 * h2, 0.008 + 0.4 * h2 * h2 * h)
    : vD.w < 1.5 ? vec3(0.22 + 0.6 * h2 * h2 * h2, 0.05 + 0.75 * h2 * h2 * h2, 1.0) : vec3(0.1 + 0.6 * h2, 0.55 + 0.4 * h, 1.0);
  vec3 fogo = tom * vD.z * h2 * h * 1.5;
  c = mix(c + fogo, vAr.rgb, vAr.a);
  gl_FragColor = vec4(c * cobre, cobre);
}`;

// ---------- faíscas, lascas, folhas (camada 0) ----------
const VERT = `
attribute vec3 iPos; attribute vec4 iCfg; attribute vec4 iEixo; attribute vec4 iCor;
varying vec2 vUv, vN; varying vec4 vCor; varying float vLuz, vAlto, vMacio, vFundo;
void main() {
  vec4 mv = viewMatrix * vec4(iPos, 1.0);
  vec2 c = position.xy, q;
  float s = iCfg.x, d = -mv.z;
  if (dot(iEixo.xyz, iEixo.xyz) > 0.0) {
    vec3 b = mv.xyz + (viewMatrix * vec4(iEixo.xyz, 0.0)).xyz;
    b.z = min(b.z, -0.5);
    vec2 a = (b.xy / -b.z - mv.xy / max(d, 0.5)) * d;
    float l = length(a);
    vec2 dir = l > 1e-4 ? a / l : vec2(1.0, 0.0);
    q = dir * c.x * (l + s) + vec2(-dir.y, dir.x) * c.y * s;
    mv.xy += dir * l * 0.5;
    vN = vec2(0.0);
  } else {
    float cs = cos(iCfg.y), sn = sin(iCfg.y);
    q = mat2(cs, sn, -sn, cs) * c * s;
    vN = q / s * 2.0;
  }
  float alfa = iCor.a * smoothstep(0.7, 2.5, d);
  mv.xy += q;
  gl_Position = projectionMatrix * mv;
  vec3 mundo = transpose(mat3(viewMatrix)) * mv.xyz + cameraPosition;
  vAlto = mundo.y - iEixo.w;
  vMacio = max(0.08, s * 0.1);
  vFundo = -mv.z;
  float f = iCfg.z;
  vUv = (vec2(mod(f, 4.0), floor(f / 4.0)) + c + 0.5) * 0.25;
  vCor = vec4(iCor.rgb, alfa);
  vLuz = iCfg.w;
  if (alfa < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
const FRAG = `
uniform sampler2D uAtlas; uniform vec3 uSol, uAmb, uSolDir, uNevoa; uniform float uDenso;
varying vec2 vUv, vN; varying vec4 vCor; varying float vLuz, vAlto, vMacio, vFundo;
void main() {
  vec4 t = texture2D(uAtlas, vUv);
  float a = t.a * vCor.a * clamp(vAlto / vMacio + 0.5, 0.0, 1.0);
  if (a < 0.004) discard;
  float nev = 1.0 - exp(-uDenso * uDenso * vFundo * vFundo);
#ifdef SOMA
  gl_FragColor = vec4(vCor.rgb * (0.55 + 0.45 * t.r) * (1.0 - nev) * a, a);
#else
  vec3 n = vec3(vN, sqrt(max(0.0, 1.0 - dot(vN, vN))));
  vec3 uSolV = normalize(mat3(viewMatrix) * uSolDir);
  float lado = max(0.0, dot(n, uSolV) * 0.75 + 0.3);
  vec3 luz = uAmb * (0.85 + 0.3 * vN.y) + uSol * lado;
  vec3 c = vCor.rgb * mix(vec3(0.25 + 1.3 * t.r * t.r), luz * (0.6 + 0.7 * t.r), vLuz);
  gl_FragColor = vec4(mix(c, uNevoa, nev) * a, a);
#endif
}`;

// ---------- ar quente e onda de choque ----------
const V_CALOR = `
attribute vec4 iPos, iCfg; varying vec2 vP; varying vec4 vC; varying float vFundo;
void main() {
  vec4 mv = viewMatrix * vec4(iPos.xyz, 1.0);
  mv.xy += position.xy * iPos.w;
  gl_Position = projectionMatrix * mv;
  vP = position.xy * 2.0; vC = iCfg; vFundo = -mv.z - iPos.w * 0.3;
}`;
const F_CALOR = `
uniform float uT; varying vec2 vP; varying vec4 vC; varying float vFundo;
${GLSL_FUNDO}
void main() {
  float r = length(vP);
  if (r > 1.0 || fundoDaCena() < vFundo) discard;
  vec2 v;
  if (vC.y < 0.5) {
    vec2 p = vP * 3.0 + vC.z;
    v = vec2(sin(p.y * 4.3 - uT * 31.0 + sin(p.x * 3.1 + uT * 7.0) * 2.0), sin(p.x * 3.7 + uT * 23.0 + sin(p.y * 5.3 - uT * 11.0) * 2.0)) * (1.0 - r) * (1.0 - r);
  } else {
    float a = exp(-pow((r - 0.78) / 0.1, 2.0));
    v = -vP / max(r, 0.001) * a * (0.8 + 0.2 * sin(atan(vP.y, vP.x) * 23.0 + vC.z));
  }
  gl_FragColor = vec4(v * vC.x, 0.0, 0.0);
}`;

export function criarParticulas(cena) {
  const solta_ = () => new THREE.Vector4();
  const comum = {
    uSol: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() }, uSolDir: { value: new THREE.Vector3(0, 1, 0) },
    uNevoa: { value: new THREE.Color() }, uDenso: { value: 0.003 },
  };
  const luzP = Array.from({ length: LUZES }, solta_), luzC = Array.from({ length: LUZES }, () => new THREE.Vector3());
  const imagem = (nome) => { const t = textura(`efeitos/${nome}`, { repete: false, nitida: 1 }); t.premultiplyAlpha = false; return t; };
  const uVol = {
    ...comum, ...uFundo, uAtlas: { value: imagem('atlas') }, uFluxo: { value: imagem('fluxo') }, uAr: { value: AR }, uEu: { value: new THREE.Vector4() },
    uLuzP: { value: luzP }, uLuzC: { value: luzC },
  };
  const uNit = { ...comum, uAtlas: { value: atlas() } }, uCal = { ...uFundo, uT: { value: 0 } };

  function desenho(cap, campos, passo, vs, fs, uniforms, { defines = {}, ordem = 10, camada = 0, soma = false, fundo = true } = {}) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const b = new THREE.InstancedInterleavedBuffer(new Float32Array(cap * passo), passo);
    b.setUsage(THREE.DynamicDrawUsage);
    for (const [n, t, de] of campos) g.setAttribute(n, new THREE.InterleavedBufferAttribute(b, t, de));
    g.instanceCount = 0;
    const material = new THREE.ShaderMaterial({
      uniforms, vertexShader: vs, fragmentShader: fs, defines, transparent: true, depthWrite: false, depthTest: fundo,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: soma ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor,
    });
    const m = new THREE.Mesh(g, material);
    m.frustumCulled = false; m.renderOrder = ordem; m.layers.set(camada);
    cena.add(m);
    return { g, b, v: b.array, n: 0, cap };
  }
  const CAMPOS = [['iPos', 3, 0], ['iCfg', 4, 3], ['iEixo', 4, 7], ['iCor', 4, 11]];
  const vol = desenho(MAX + VIMED, [['iPos', 4, 0], ['iCfg', 4, 4], ['iQ', 4, 8], ['iCor', 4, 12], ['iEixo', 3, 16], ['iR', 3, 19]], DV, V_VOL, F_VOL, uVol, { camada: VOLUME, fundo: false });
  const solido = desenho(MAX, CAMPOS, D, VERT, FRAG, uNit, { ordem: 10 });
  const soma = desenho(MAX + IMEDIATOS, CAMPOS, D, VERT, FRAG, uNit, { ordem: 12, soma: true, defines: { SOMA: 1 } });
  const calorD = desenho(CIMED + 64, [['iPos', 4, 0], ['iCfg', 4, 4]], DC, V_CALOR, F_CALOR, uCal, { camada: CALOR, soma: true, fundo: false });

  const F = new Float32Array(MAX * S), tipos = [], qual = new Uint16Array(MAX);
  const chave = new Uint16Array(MAX), ordem = new Uint16Array(MAX), lista = new Uint16Array(MAX), baldes = new Int32Array(512);
  let n = 0, teto = TETO[1], roda = 0, descartadas = 0;
  // os imediatos (brilho de arma, corpo do plasma, ar do motor) valem um quadro só
  const agora = new Float32Array(IMEDIATOS * D), vagora = new Float32Array(VIMED * DV), cagora = new Float32Array(CIMED * DC);
  let na = 0, nv = 0, nc = 0;

  // prio 0 ambiente, 1 rastro, 2 arma e faísca, 3 corpo de explosão: cada uma só enche o teto até um ponto
  function vaga(prio) {
    const lim = prio === 0 ? teto * 0.5 : prio === 1 ? teto * 0.8 : teto;
    if (n < lim) return n++;
    descartadas++;
    if (prio < 2 || !n) return -1;
    for (let k = 0; k < 16; k++) { roda = (roda + 37) % n; if (tipos[qual[roda]].prio < 2) return roda; }
    // as camadas grandes de uma explosão (3) só saem para dar lugar a outra
    for (let k = 0; k < 16; k++) { roda = (roda + 37) % n; if (tipos[qual[roda]].prio < 3) return roda; }
    return prio > 2 ? (roda = (roda + 1) % n) : -1;
  }
  const indices = new Map();
  function registrar(t) {
    let i = indices.get(t);
    if (i === undefined) { indices.set(t, (i = tipos.length)); tipos.push(t); }
    return i;
  }

  function solta(t, x, y, z, vx = 0, vy = 0, vz = 0, escala = 1, alfa = 1, dura = 1) {
    const i = vaga(t.prio);
    if (i < 0) return -1;
    const k = i * S, r = Math.random();
    qual[i] = registrar(t);
    F[k] = x; F[k + 1] = y; F[k + 2] = z; F[k + 3] = vx; F[k + 4] = vy; F[k + 5] = vz;
    F[k + 6] = 0; F[k + 7] = t.vida * dura * (0.8 + 0.4 * r);
    const e = escala * (0.8 + 0.4 * Math.random());
    F[k + 8] = t.t0 * e; F[k + 9] = t.t1 * e;
    F[k + 10] = t.reto ? 0 : t.tombo ? (Math.random() - 0.5) * 2 * t.tombo : Math.random() * 6.283; F[k + 11] = t.giro * (Math.random() - 0.5) * 2;
    F[k + 12] = t.alfa * alfa;
    // volume: quadro de partida e passo variados, espelhado metade das vezes
    F[k + 13] = t.ar ? 0 : !t.clipe ? t.quadros[(Math.random() * t.quadros.length) | 0] : t.fps ? Math.random() * t.clipe.quadros : Math.random() * t.ini;
    F[k + 14] = -1e4;
    F[k + 15] = F[k + 16] = F[k + 17] = 1;
    F[k + 18] = 0.8 + 0.4 * Math.random(); F[k + 19] = Math.random();
    F[k + 20] = 0.82 + 0.36 * Math.random(); F[k + 21] = Math.random() < 0.5 ? -1 : 1;
    return i;
  }
  // tinge a partícula recém-solta
  function tinge(i, c) { if (i >= 0) { F[i * S + 15] = c[0]; F[i * S + 16] = c[1]; F[i * S + 17] = c[2]; } }

  function escreve(v, o, x, y, z, tam, rot, quadro, luz, ex, ey, ez, chao, r, g, b, a) {
    v[o] = x; v[o + 1] = y; v[o + 2] = z; v[o + 3] = tam; v[o + 4] = rot; v[o + 5] = quadro; v[o + 6] = luz;
    v[o + 7] = ex; v[o + 8] = ey; v[o + 9] = ez; v[o + 10] = chao; v[o + 11] = r; v[o + 12] = g; v[o + 13] = b; v[o + 14] = a;
  }
  // brilho de um quadro; (ex,ey,ez) estica até lá
  function imediato(x, y, z, tam, quadro, c, k = 1, ex = 0, ey = 0, ez = 0, rot = 0) {
    if (na >= IMEDIATOS) return;
    escreve(agora, na++ * D, x, y, z, tam, rot, quadro, 0, ex, ey, ez, -1e4, c[0] * k, c[1] * k, c[2] * k, 1);
  }
  function escreveVol(v, o, clipe, x, y, z, tam, rot, quadro, espelho, emite, paleta, r, g, b, a, ex, ey, ez, sobe) {
    const N = clipe.quadros;
    let i = Math.floor(quadro), f = quadro - i, j = i + 1;
    if (clipe.laco) { i %= N; j %= N; } else if (i >= N - 1) { i = j = N - 1; f = 0; }
    const rw = clipe.rw * espelho, d = espelho < 0 ? clipe.rw : 0;
    v[o] = x; v[o + 1] = y; v[o + 2] = z; v[o + 3] = tam; v[o + 4] = rot; v[o + 5] = f; v[o + 6] = emite; v[o + 7] = paleta;
    v[o + 8] = clipe.uv[i * 2] + d; v[o + 9] = clipe.uv[i * 2 + 1]; v[o + 10] = clipe.uv[j * 2] + d; v[o + 11] = clipe.uv[j * 2 + 1];
    v[o + 12] = r; v[o + 13] = g; v[o + 14] = b; v[o + 15] = a; v[o + 16] = ex; v[o + 17] = ey; v[o + 18] = ez;
    v[o + 19] = rw; v[o + 20] = clipe.rh; v[o + 21] = sobe;
  }
  // um quadro só de fogo ou gás animado (corpo do plasma, jato do míssil)
  function nuvem(clipe, x, y, z, tam, quadro, emite, paleta = 0, alfa = 1, rot = 0) {
    if (nv >= VIMED) return;
    escreveVol(vagora, nv++ * DV, clipe, x, y, z, tam, rot, quadro, 1, emite, paleta, 0, 0, 0, alfa, 0, 0, 0, 0);
  }
  // ar que treme (modo 0) ou anel que dobra a imagem (modo 1); força em fração da tela
  function calor(x, y, z, tam, forca, modo = 0, fase = 0) {
    if (nc >= CIMED) return;
    const o = nc++ * DC, v = cagora;
    v[o] = x; v[o + 1] = y; v[o + 2] = z; v[o + 3] = tam; v[o + 4] = forca; v[o + 5] = modo; v[o + 6] = fase; v[o + 7] = 0;
  }

  let pista = null;
  function mover(dt) {
    for (let i = 0; i < n; i++) {
      const k = i * S, t = tipos[qual[i]];
      if ((F[k + 6] += dt) >= F[k + 7]) {
        if (i !== --n) { F.copyWithin(k, n * S, (n + 1) * S); qual[i] = qual[n]; i--; }
        continue;
      }
      const freio = t.freio ? Math.exp(-t.freio * dt) : 1;
      F[k + 3] = F[k + 3] * freio + t.vento * (1 - freio); F[k + 5] *= freio; F[k + 4] = F[k + 4] * freio - t.peso * dt;
      F[k] += F[k + 3] * dt; F[k + 1] += F[k + 4] * dt; F[k + 2] += F[k + 5] * dt;
      F[k + 10] += F[k + 11] * dt;
      if (t.quica && pista && F[k + 4] < 0) {
        const c = pista.superficie(F[k], F[k + 2]) + 0.04;
        if (F[k + 1] < c) {
          F[k + 1] = c; F[k + 4] *= -t.quica; F[k + 3] *= 0.6; F[k + 5] *= 0.6;
          if (t.assenta) F[k + 3] = F[k + 4] = F[k + 5] = F[k + 11] = 0; // folha e cápsula assentam
        }
      }
      // pedaço em brasa vai largando fumaça
      if (t.rastro && (F[k + 19] += dt) > t.cada) {
        F[k + 19] = 0;
        solta(t.rastro, F[k], F[k + 1], F[k + 2], F[k + 3] * 0.12, F[k + 4] * 0.08 + 0.6, F[k + 5] * 0.12, F[k + 18] * (1 - 0.5 * F[k + 6] / F[k + 7]));
      }
    }
  }

  const olho = new THREE.Vector3(), frente = new THREE.Vector3();
  let dens = 1, tempoCheio = 0, cobre = 0, relogio = 0;
  const velBase = { x: 0, z: 0 }; // velocidade da câmera: o risco é o que se move em relação a ela
  // `naveEu` é a posição da nave de quem joga, ou null
  function desenhar(dt, camera, naveEu) {
    camera.updateMatrixWorld();
    const M = camera.matrixWorldInverse.elements;
    olho.copy(camera.position); frente.set(-M[2], -M[6], -M[10]);
    if (naveEu) uVol.uEu.value.set(naveEu.x, naveEu.y, naveEu.z, 2.8);
    else uVol.uEu.value.w = 0;
    uCal.uT.value = relogio = (relogio + dt) % 100;

    // ordena o volume em baldes de distância; quanto da tela está coberto diz se precisa ralear
    const tela = 4 * Math.tan(camera.fov * Math.PI / 360) ** 2 * camera.aspect;
    let m = 0;
    cobre = 0;
    baldes.fill(0);
    for (let i = 0; i < n; i++) {
      const k = i * S, t = tipos[qual[i]];
      if (!t.clipe) continue;
      const fundo = (F[k] - olho.x) * frente.x + (F[k + 1] - olho.y) * frente.y + (F[k + 2] - olho.z) * frente.z;
      if (fundo < 0.7) continue;
      if (fundo < 45) { const tam = F[k + 8]; cobre += Math.min(0.5, 0.35 * tam * tam / (fundo * fundo * tela)) * F[k + 12] * Math.min(1, (fundo - 0.7) / 4); }
      const b = 511 - Math.min(511, (Math.sqrt(fundo) * 30) | 0);
      lista[m] = i; chave[m++] = b; baldes[b]++;
    }
    for (let b = 0, soma_ = 0; b < 512; b++) { const q = baldes[b]; baldes[b] = soma_; soma_ += q; }
    for (let j = 0; j < m; j++) ordem[baldes[chave[j]]++] = lista[j];
    tempoCheio = cobre > 0.8 ? tempoCheio + dt : Math.max(0, tempoCheio - dt * 2);
    const quer = Math.max(0.3, Math.min(1, (tempoCheio > 1.5 ? 0.7 : 1.1) / Math.max(0.01, cobre)));
    dens += (quer - dens) * Math.min(1, dt * (quer < dens ? 10 : 2));

    for (let j = 0; j < m; j++) escreveParticulaVol(j * DV, ordem[j]);
    for (let j = 0; j < nv * DV; j++) vol.v[m * DV + j] = vagora[j];
    let ns = na, nt = 0, ncal = nc;
    for (let j = 0; j < na * D; j++) soma.v[j] = agora[j];
    for (let j = 0; j < nc * DC; j++) calorD.v[j] = cagora[j];
    for (let i = 0; i < n; i++) {
      const t = tipos[qual[i]];
      if (t.clipe) continue;
      if (t.ar) {
        const k = i * S, a = F[k + 6] / F[k + 7], g = 1 - (1 - a) * (1 - a), o = ncal * DC;
        if (ncal >= calorD.cap) continue;
        calorD.v[o] = F[k]; calorD.v[o + 1] = F[k + 1]; calorD.v[o + 2] = F[k + 2]; calorD.v[o + 3] = F[k + 8] + (F[k + 9] - F[k + 8]) * g;
        calorD.v[o + 4] = t.forca * F[k + 12] * (1 - a); calorD.v[o + 5] = t.modo; calorD.v[o + 6] = F[k + 19] * 6; calorD.v[o + 7] = 0; ncal++;
      } else if (t.soma) { if (ns < soma.cap) escreveParticula(soma.v, ns++ * D, i); }
      else escreveParticula(solido.v, nt++ * D, i);
    }
    envia(vol, m + nv, DV); envia(soma, ns, D); envia(solido, nt, D); envia(calorD, ncal, DC);
    na = nv = nc = 0;
  }
  function envia(d, q, passo) {
    d.g.instanceCount = q; d.n = q;
    if (!q) return;
    d.b.clearUpdateRanges(); d.b.addUpdateRange(0, q * passo); d.b.needsUpdate = true;
  }
  function escreveParticulaVol(o, i) {
    const k = i * S, t = tipos[qual[i]], a = F[k + 6] / F[k + 7], clipe = t.clipe;
    const g = 1 - (1 - a) * (1 - a), tam = F[k + 8] + (F[k + 9] - F[k + 8]) * g;
    const quadro = t.fps ? F[k + 13] + F[k + 6] * t.fps * F[k + 20] : F[k + 13] + (clipe.quadros - 1 - F[k + 13]) * Math.pow(a, t.curva);
    let alfa = F[k + 12] * (t.entra ? Math.min(1, a / t.entra) : 1) * (a > t.sai ? 1 - (a - t.sai) / (1 - t.sai) : 1);
    if (!t.e0) alfa *= dens;
    const h = t.troca ? Math.min(1, a / t.troca) : a;
    const c0 = t.c0, c1 = t.c1, esfria = 1 - h;
    const emite = (t.e1 + (t.e0 - t.e1) * esfria * esfria) * F[k + 18];
    let ex = 0, ey = 0, ez = 0;
    if (t.risco) {
      const vx = F[k + 3] - t.base * velBase.x, vz = F[k + 5] - t.base * velBase.z, vy = F[k + 4], v = Math.hypot(vx, vy, vz) || 1, l = Math.min(t.max, v * t.risco) / v;
      ex = -vx * l; ey = -vy * l; ez = -vz * l;
    }
    escreveVol(vol.v, o, clipe, F[k], F[k + 1], F[k + 2], tam, F[k + 10], quadro, F[k + 21], emite, t.paleta,
      (c0[0] + (c1[0] - c0[0]) * h) * F[k + 15], (c0[1] + (c1[1] - c0[1]) * h) * F[k + 16], (c0[2] + (c1[2] - c0[2]) * h) * F[k + 17], alfa, ex, ey, ez, t.sobe);
  }
  function escreveParticula(v, o, i) {
    const k = i * S, t = tipos[qual[i]], a = F[k + 6] / F[k + 7];
    const g = 1 - (1 - a) * (1 - a), tam = F[k + 8] + (F[k + 9] - F[k + 8]) * g;
    // esfria depressa no começo: do branco ao amarelo, e o vermelho fica
    const h = t.troca ? Math.min(1, a / t.troca) : g;
    const c0 = t.c0, c1 = t.c1;
    const alfa = F[k + 12] * (t.entra ? Math.min(1, a / t.entra) : 1) * (t.pisca ? (Math.sin(F[k + 6] * 40 + i) > -0.3 ? 1 : 0.25) : 1) * (a > t.sai ? 1 - (a - t.sai) / (1 - t.sai) : 1);
    let ex = 0, ey = 0, ez = 0;
    if (t.risco) {
      const vx = F[k + 3] - t.base * velBase.x, vz = F[k + 5] - t.base * velBase.z, vy = F[k + 4], vv = Math.hypot(vx, vy, vz) || 1, l = Math.min(t.max, vv * t.risco) / vv;
      ex = -vx * l; ey = -vy * l; ez = -vz * l;
    }
    if (pista && !t.solto && (F[k + 14] < -9999 || (i & 3) === 0)) F[k + 14] = pista.superficie(F[k], F[k + 2]);
    const mul = t.soma ? alfa : 1;
    escreve(v, o, F[k], F[k + 1], F[k + 2], tam, F[k + 10], F[k + 13], t.luz0 + (t.luz1 - t.luz0) * h, ex, ey, ez, t.solto ? -9000 : F[k + 14],
      (c0[0] + (c1[0] - c0[0]) * h) * F[k + 15] * mul, (c0[1] + (c1[1] - c0[1]) * h) * F[k + 16] * mul, (c0[2] + (c1[2] - c0[2]) * h) * F[k + 17] * mul, t.soma ? 1 : alfa);
  }

  return {
    solta, tinge, imediato, nuvem, calor, velBase,
    mover(dt, p) { pista = p; mover(dt); },
    desenhar,
    luzes(solC, ambC, solDir, nevoa) {
      comum.uSol.value.copy(solC); comum.uAmb.value.copy(ambC); comum.uSolDir.value.copy(solDir);
      if (nevoa) { comum.uNevoa.value.copy(nevoa.color); comum.uDenso.value = nevoa.density; }
    },
    // luz de fogo que acende a fumaça por dentro
    fogo(i, l) { luzP[i].set(l.position.x, l.position.y, l.position.z, 0); luzC[i].set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.intensity * 0.05); },
    set nivel(v) { teto = TETO[v]; if (n > teto) n = teto; },
    limpar() { n = na = nv = nc = 0; for (const d of [vol, soma, solido, calorD]) d.g.instanceCount = 0; dens = 1; tempoCheio = 0; for (const c of luzC) c.set(0, 0, 0); },
    get vivas() { return n; },
    get medida() { return { vivas: n, teto, cobre, dens, descartadas, volume: vol.n, somadas: soma.n, solidas: solido.n, calor: calorD.n }; },
  };
}
