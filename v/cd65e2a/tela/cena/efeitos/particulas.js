// Billboards macios em dois desenhos: os que tapam (pré-multiplicados, do fundo para a frente) e os que somam luz.
// Tudo em vetores tipados de tamanho fixo; a partícula é uma linha de S números mais o índice do tipo.
import { THREE } from '../base.js';
import { atlas } from './atlas.js';

export const TETO = [250, 600, 1000];
const MAX = 1000, IMEDIATOS = 420, S = 18, D = 16;
const cor = new THREE.Color();
export const rgb = (hex, k = 1) => { cor.set(hex); return [cor.r * k, cor.g * k, cor.b * k]; };

const VERT = `
attribute vec3 iPos; attribute vec4 iCfg; attribute vec4 iEixo; attribute vec4 iCor;
uniform vec4 uEu;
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
  float alfa = iCor.a * smoothstep(0.7, 4.5, d);
  // o que tapa não esconde a nave de quem joga
  vec3 eu = (viewMatrix * vec4(uEu.xyz, 1.0)).xyz;
  if (uEu.w > 0.0 && eu.z < -1.0 && d < -eu.z - 0.5) {
    float longe = length(mv.xy / d - eu.xy / -eu.z), lim = uEu.w / -eu.z + s * 0.35 / d;
    alfa *= mix(0.22, 1.0, smoothstep(lim * 0.45, lim * 1.1, longe));
  }
  mv.xy += q;
  gl_Position = projectionMatrix * mv;
  vec3 mundo = transpose(mat3(viewMatrix)) * mv.xyz + cameraPosition;
  vAlto = mundo.y - iEixo.w;
  vMacio = max(0.12, s * 0.14);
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
  float a = t.a * vCor.a * clamp(vAlto / vMacio + 0.15, 0.0, 1.0);
  if (a < 0.004) discard;
  float nev = 1.0 - exp(-uDenso * uDenso * vFundo * vFundo);
#ifdef SOMA
  gl_FragColor = vec4(vCor.rgb * (0.55 + 0.45 * t.r) * (1.0 - nev), 1.0);
#else
  vec3 n = vec3(vN, sqrt(max(0.0, 1.0 - dot(vN, vN))));
  vec3 uSolV = normalize(mat3(viewMatrix) * uSolDir);
  float lado = max(0.0, dot(n, uSolV) * 0.75 + 0.3);
  vec3 luz = uAmb * (0.85 + 0.3 * vN.y) + uSol * lado;
  vec3 c = vCor.rgb * mix(vec3(0.25 + 1.3 * t.r * t.r), luz * (0.6 + 0.7 * t.r), vLuz);
  gl_FragColor = vec4(mix(c, uNevoa, nev), 1.0);
#endif
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a);
}`;

export function criarParticulas(cena) {
  const uniformes = {
    uAtlas: { value: atlas() }, uEu: { value: new THREE.Vector4() }, uSol: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() },
    uSolDir: { value: new THREE.Vector3(0, 1, 0) }, uNevoa: { value: new THREE.Color() }, uDenso: { value: 0.003 },
  };
  function desenho(cap, soma) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const b = new THREE.InstancedInterleavedBuffer(new Float32Array(cap * D), D);
    b.setUsage(THREE.DynamicDrawUsage);
    [['iPos', 3, 0], ['iCfg', 4, 3], ['iEixo', 4, 7], ['iCor', 4, 11]].forEach(([n, t, de]) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(b, t, de)));
    g.instanceCount = 0;
    const material = new THREE.ShaderMaterial({
      uniforms: soma ? { ...uniformes, uEu: { value: new THREE.Vector4() } } : uniformes, vertexShader: VERT, fragmentShader: FRAG, defines: soma ? { SOMA: 1 } : {},
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: soma ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor,
    });
    const m = new THREE.Mesh(g, material);
    m.frustumCulled = false; m.renderOrder = soma ? 12 : 10;
    cena.add(m);
    return { g, b, v: b.array, n: 0, cap };
  }
  const tapa = desenho(MAX, false), soma = desenho(MAX + IMEDIATOS, true);

  const F = new Float32Array(MAX * S), tipos = [], qual = new Uint16Array(MAX), ordem = new Float64Array(MAX);
  let n = 0, teto = TETO[1], roda = 0, descartadas = 0;
  // os imediatos (chama de motor, brilho de arma) valem um quadro só
  const agora = new Float32Array(IMEDIATOS * D);
  let na = 0;

  // prio 0 ambiente, 1 rastro, 2 arma e explosão: cada uma só enche o teto até um ponto
  function vaga(prio) {
    const lim = prio === 0 ? teto * 0.5 : prio === 1 ? teto * 0.8 : teto;
    if (n < lim) return n++;
    descartadas++;
    if (prio < 2 || !n) return -1;
    for (let k = 0; k < 8; k++) { roda = (roda + 37) % n; if (tipos[qual[roda]].prio < 2) return roda; }
    return (roda = (roda + 1) % n);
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
    F[k + 6] = 0; F[k + 7] = t.vida * dura * (0.75 + 0.5 * r);
    const e = escala * (0.8 + 0.4 * Math.random());
    F[k + 8] = t.t0 * e; F[k + 9] = t.t1 * e;
    F[k + 10] = t.reto ? 0 : Math.random() * 6.283; F[k + 11] = t.giro * (Math.random() - 0.5) * 2;
    F[k + 12] = t.alfa * alfa;
    F[k + 13] = t.quadros[(Math.random() * t.quadros.length) | 0];
    F[k + 14] = -1e4;
    F[k + 15] = F[k + 16] = F[k + 17] = 1;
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
          if (!t.quadros.includes(8)) { F[k + 3] = F[k + 4] = F[k + 5] = F[k + 11] = 0; } // folha e cápsula assentam
        }
      }
    }
  }

  const olho = new THREE.Vector3(), frente = new THREE.Vector3();
  let dens = 1, tempoCheio = 0, cobre = 0;
  // `naveEu` é a posição da nave de quem joga, ou null
  function desenhar(dt, camera, naveEu) {
    camera.updateMatrixWorld();
    const M = camera.matrixWorldInverse.elements;
    olho.copy(camera.position); frente.set(-M[2], -M[6], -M[10]);
    if (naveEu) uniformes.uEu.value.set(naveEu.x, naveEu.y, naveEu.z, 2.6);
    else uniformes.uEu.value.w = 0;

    // ordena só o que tapa; quanto da tela está coberto diz se precisa ralear
    const tela = 4 * Math.tan(camera.fov * Math.PI / 360) ** 2 * camera.aspect;
    let m = 0;
    cobre = 0;
    for (let i = 0; i < n; i++) {
      const k = i * S, t = tipos[qual[i]];
      if (pista && ((i + roda) & 3) === 0 || F[k + 14] < -9999) F[k + 14] = pista && !t.solto ? pista.superficie(F[k], F[k + 2]) : -9000;
      if (t.soma) continue;
      const fundo = (F[k] - olho.x) * frente.x + (F[k + 1] - olho.y) * frente.y + (F[k + 2] - olho.z) * frente.z;
      if (fundo < 0.7) continue;
      if (fundo < 45) { const tam = F[k + 8]; cobre += Math.min(0.5, 0.6 * tam * tam / (fundo * fundo * tela)) * F[k + 12] * Math.min(1, (fundo - 0.7) / 4); }
      ordem[m++] = (100000 - Math.min(99999, Math.round(fundo * 64))) * 2048 + i;
    }
    ordem.fill(Infinity, m);
    ordem.sort();
    tempoCheio = cobre > 0.7 ? tempoCheio + dt : Math.max(0, tempoCheio - dt * 2);
    const quer = Math.max(0.3, Math.min(1, (tempoCheio > 1.5 ? 0.6 : 0.95) / Math.max(0.01, cobre)));
    dens += (quer - dens) * Math.min(1, dt * (quer < dens ? 10 : 2));

    let nt = 0, ns = na;
    soma.v.set(agora.subarray(0, na * D));
    for (let j = 0; j < m; j++) escrevePart(tapa.v, nt++ * D, ordem[j] % 2048, camera);
    for (let i = 0; i < n; i++) if (tipos[qual[i]].soma && ns < soma.cap) escrevePart(soma.v, ns++ * D, i, camera);
    for (const [d, q] of [[tapa, nt], [soma, ns]]) {
      d.g.instanceCount = q; d.n = q;
      d.b.clearUpdateRanges(); d.b.addUpdateRange(0, q * D); d.b.needsUpdate = true;
    }
    na = 0;
  }
  function escrevePart(v, o, i) {
    const k = i * S, t = tipos[qual[i]], a = F[k + 6] / F[k + 7];
    // cresce depressa e vai parando, como gás que se solta
    const g = 1 - (1 - a) * (1 - a), tam = F[k + 8] + (F[k + 9] - F[k + 8]) * g;
    const h = t.troca ? Math.min(1, a / t.troca) : a;
    const c0 = t.c0, c1 = t.c1;
    let alfa = F[k + 12] * (t.entra ? Math.min(1, a / t.entra) : 1) * (t.pisca ? (Math.sin(F[k + 6] * 40 + i) > -0.3 ? 1 : 0.25) : 1) * (a > t.sai ? 1 - (a - t.sai) / (1 - t.sai) : 1);
    if (!t.soma && !t.duro) alfa *= dens;
    let ex = 0, ey = 0, ez = 0;
    if (t.risco) {
      const vx = F[k + 3] - t.base * velBase.x, vz = F[k + 5] - t.base * velBase.z, vy = F[k + 4], v = Math.hypot(vx, vy, vz) || 1, l = Math.min(t.max, v * t.risco) / v;
      ex = -vx * l; ey = -vy * l; ez = -vz * l;
    }
    const mul = t.soma ? alfa : 1;
    escreve(v, o, F[k], F[k + 1], F[k + 2], tam, F[k + 10], F[k + 13], t.luz0 + (t.luz1 - t.luz0) * h, ex, ey, ez, F[k + 14],
      (c0[0] + (c1[0] - c0[0]) * h) * F[k + 15] * mul, (c0[1] + (c1[1] - c0[1]) * h) * F[k + 16] * mul, (c0[2] + (c1[2] - c0[2]) * h) * F[k + 17] * mul, t.soma ? 1 : alfa);
  }
  const velBase = { x: 0, z: 0 }; // velocidade da câmera: o risco é o que se move em relação a ela

  return {
    solta, tinge, imediato, velBase,
    mover(dt, p) { pista = p; mover(dt); },
    desenhar,
    luzes(solC, ambC, solDir, nevoa) {
      uniformes.uSol.value.copy(solC); uniformes.uAmb.value.copy(ambC); uniformes.uSolDir.value.copy(solDir);
      if (nevoa) { uniformes.uNevoa.value.copy(nevoa.color); uniformes.uDenso.value = nevoa.density; }
    },
    set nivel(v) { teto = TETO[v]; if (n > teto) n = teto; },
    limpar() { n = na = 0; tapa.g.instanceCount = soma.g.instanceCount = 0; dens = 1; tempoCheio = 0; },
    get vivas() { return n; },
    get medida() { return { vivas: n, teto, cobre, dens, descartadas }; },
  };
}
