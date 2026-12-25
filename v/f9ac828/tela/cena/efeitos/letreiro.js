// Onomatopeias e números de dano. Ficam presos a um ponto do mundo, mas têm tamanho de tela e nunca saem dela; a
// palavra que cairia em cima da nave de quem joga sobe. Um desenho, por cima de tudo.
import { THREE } from '../base.js';
import { PALAVRAS, RET_DIGITO, RET_ESTOURO, RET_PALAVRA, atlasLetras } from './atlas.js';
import { TINTAS, rgb } from './bolotas.js';

const D = 14, MAX = 64, PALAVRAS_MAX = 4, NUMEROS_MAX = 12;
// [letra, estouro]
const CORES = [
  [rgb('#ffe21f'), rgb('#e8341c')], [rgb('#ffffff'), rgb('#ff8a14')], [rgb('#ffffff'), rgb('#e8341c')],
  [rgb('#ffe21f'), rgb('#2478e8')], [rgb('#e8fdff'), rgb('#2458e8')], [rgb('#ffffff'), rgb('#ff5ac8')],
];

export function criarLetreiro(cena) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const b = new THREE.InstancedInterleavedBuffer(new Float32Array(MAX * D), D).setUsage(THREE.DynamicDrawUsage);
  for (const [nome, t, de] of [['iPos', 3, 0], ['iCfg', 4, 3], ['iUv', 4, 7], ['iCor', 3, 11]]) g.setAttribute(nome, new THREE.InterleavedBufferAttribute(b, t, de));
  g.instanceCount = 0;
  const material = new THREE.ShaderMaterial({
    uniforms: { uAtlas: { value: atlasLetras() }, uEu: { value: new THREE.Vector4() } },
    transparent: true, depthTest: false, depthWrite: false,
    // iCfg: deslocamento (em alturas de tela / 2), altura, giro (|giro| >= 1 marca o que desvia da nave)
    vertexShader: `
attribute vec3 iPos, iCor; attribute vec4 iCfg, iUv;
uniform vec4 uEu;
varying vec2 vUv; varying vec3 vCor;
void main() {
  vec4 p = projectionMatrix * viewMatrix * vec4(iPos, 1.0);
  float largo = projectionMatrix[1][1] / projectionMatrix[0][0];
  vec2 n = p.xy / max(p.w, 0.001);
  bool desvia = abs(iCfg.w) >= 1.0;
  if (desvia && uEu.w > 0.0) {
    vec4 e = projectionMatrix * viewMatrix * vec4(uEu.xyz, 1.0);
    vec2 eu = e.xy / max(e.w, 0.001), d = vec2((n.x - eu.x) * largo, n.y - eu.y);
    if (abs(d.x) < 0.55 && d.y < 0.46 && d.y > -0.55) n.y = eu.y + 0.46;
  }
  n = clamp(n, vec2(-0.68, -0.5), vec2(0.68, 0.46));
  float giro = desvia ? iCfg.w - sign(iCfg.w) : iCfg.w, cs = cos(giro), sn = sin(giro);
  vec2 q = mat2(cs, sn, -sn, cs) * (position.xy * vec2(iCfg.z * iUv.z * 2.0 / iUv.w, iCfg.z)) + iCfg.xy;
  gl_Position = p.w > 0.5 ? vec4(n + vec2(q.x / largo, q.y), 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
  vUv = iUv.xy + (position.xy + 0.5) * iUv.zw;
  vCor = iCor;
}`,
    fragmentShader: `
uniform sampler2D uAtlas; varying vec2 vUv; varying vec3 vCor;
void main() {
  vec4 t = texture2D(uAtlas, vUv);
  float a = clamp((t.a - 0.5) / max(fwidth(t.a), 0.01) + 0.5, 0.0, 1.0);
  if (a < 0.02) discard;
  gl_FragColor = vec4(mix(vec3(0.018, 0.008, 0.01), vCor, t.r), a);
  #include <colorspace_fragment>
}`,
  });
  const malha = new THREE.Mesh(g, material);
  malha.name = 'efeito'; malha.frustumCulled = false; malha.visible = false; malha.renderOrder = 30;
  cena.add(malha);
  const v = b.array;
  let n = 0;
  function quad(x, y, z, ox, oy, alto, giro, ret, cor) {
    if (n >= MAX) return;
    const o = n++ * D;
    v[o] = x; v[o + 1] = y; v[o + 2] = z; v[o + 3] = ox; v[o + 4] = oy; v[o + 5] = alto; v[o + 6] = giro;
    v[o + 7] = ret[0]; v[o + 8] = ret[1]; v[o + 9] = ret[2]; v[o + 10] = ret[3];
    v[o + 11] = cor[0]; v[o + 12] = cor[1]; v[o + 13] = cor[2];
  }

  const palavras = Array.from({ length: PALAVRAS_MAX }, () => ({ viva: false, p: 0, x: 0, y: 0, z: 0, idade: 0, giro: 1, escala: 1 }));
  const numeros = Array.from({ length: NUMEROS_MAX }, () => ({ viva: false, alvo: 0, total: 0, x: 0, y: 0, z: 0, pulo: 0, cor: TINTAS.ouro[0], lado: 0 }));
  const algarismos = new Uint8Array(5);
  const ultima = new Float32Array(PALAVRAS.length).fill(-9);
  let relogio = 0;
  const VIDA = 0.75;

  return {
    numeros,
    palavra(nome, x, y, z, escala = 1) {
      const p = PALAVRAS.indexOf(nome);
      if (p < 0 || relogio - ultima[p] < 0.7) return;
      ultima[p] = relogio;
      let s = palavras.find((w) => !w.viva);
      if (!s) { s = palavras[0]; for (const w of palavras) if (w.idade > s.idade) s = w; }
      s.viva = true; s.p = p; s.x = x; s.y = y; s.z = z; s.idade = 0; s.escala = escala; s.giro = (Math.random() < 0.5 ? -1 : 1) * (1.04 + Math.random() * 0.13);
    },
    // golpes seguidos no mesmo alvo somam num número só, que cresce
    dano(alvo, d, x, y, z, cor) {
      let s = numeros.find((w) => w.viva && w.alvo === alvo);
      if (!s) {
        s = numeros.find((w) => !w.viva);
        if (!s) { s = numeros[0]; for (const w of numeros) if (w.pulo > s.pulo) s = w; }
        // ao lado do alvo: em cima dele fica a etiqueta com o nome
        s.viva = true; s.alvo = alvo; s.total = 0; s.lado = (Math.random() < 0.5 ? -1 : 1) * (0.2 + Math.random() * 0.1);
      }
      s.total += d; s.pulo = 0; s.x = x; s.y = y; s.z = z; s.cor = cor ?? TINTAS.ouro[0];
    },
    atualizar(dt, eu) {
      relogio += dt;
      n = 0;
      for (const s of numeros) {
        if (!s.viva) continue;
        if ((s.pulo += dt) > 1) { s.viva = false; continue; }
        const salta = s.pulo < 0.1 ? 1.55 - s.pulo * 5.5 : 1, fim = s.pulo > 0.85 ? (1 - s.pulo) / 0.15 : 1;
        const alto = (0.1 + Math.min(0.09, s.total / 1000)) * salta * fim;
        let total = Math.min(9999, Math.round(s.total)), m = 0;
        do { algarismos[m++] = total % 10; total = Math.floor(total / 10); } while (total);
        const passo = alto * 0.46, sobe = -0.02 + Math.min(0.09, s.pulo * 0.5);
        for (let i = m - 1; i >= 0; i--) quad(s.x, s.y, s.z, s.lado + ((m - 1) / 2 - i) * passo, sobe, alto, 0, RET_DIGITO[algarismos[i]], s.cor);
      }
      for (const s of palavras) {
        if (!s.viva) continue;
        if ((s.idade += dt) > VIDA) { s.viva = false; continue; }
        const k = s.idade < 0.07 ? 0.4 + s.idade / 0.07 * 0.85 : s.idade < 0.14 ? 1.25 - (s.idade - 0.07) / 0.07 * 0.25 : s.idade > VIDA - 0.1 ? (VIDA - s.idade) / 0.1 : 1;
        const alto = 0.2 * s.escala * k, cor = CORES[s.p];
        quad(s.x, s.y, s.z, 0, 0, alto * 2, s.giro, RET_ESTOURO, cor[1]);
        quad(s.x, s.y, s.z, 0, 0, alto, s.giro, RET_PALAVRA[s.p], cor[0]);
      }
      material.uniforms.uEu.value.set(eu ? eu.x : 0, eu ? eu.y : 0, eu ? eu.z : 0, eu ? 1 : 0);
      g.instanceCount = n; malha.visible = n > 0;
      if (n) { b.clearUpdateRanges(); b.addUpdateRange(0, n * D); b.needsUpdate = true; }
    },
    limpar() { for (const s of palavras) s.viva = false; for (const s of numeros) s.viva = false; ultima.fill(-9); g.instanceCount = 0; malha.visible = false; },
  };
}
