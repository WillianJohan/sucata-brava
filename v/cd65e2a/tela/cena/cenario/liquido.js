// Água e lava: uma malha por trecho, na altura do espelho.
import { CELA } from '../../../nucleo/pista.js';
import { THREE, textura } from '../base.js';

export function criarLiquidos(of, p, uRuido, uT) {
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
  const agua = of.dono(new THREE.MeshStandardMaterial({ color: p.dados.bioma === 'caverna' ? '#061a1c' : '#0c1a12', roughness: 0.06, metalness: 0.1, transparent: true, envMapIntensity: p.dados.bioma === 'caverna' ? 2.4 : 0.55 }));
  const lava = of.dono(new THREE.MeshStandardMaterial({ roughness: 0.97, envMapIntensity: 0.12 }));
  const crosta = { value: textura('caverna/parede_d', { cor: true }) };
  const corpo = (m, frag, emissivo) => {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { tRuido: uRuido, uT, tCrosta: crosta });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float funda; varying float vFunda; varying vec3 vMundo;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFunda = funda; vMundo = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tRuido, tCrosta; uniform float uT; varying float vFunda; varying vec3 vMundo;').replace('#include <color_fragment>', frag);
      if (emissivo) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${emissivo}`);
      else s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `
vec2 n1 = texture2D(tRuido, vMundo.xz / 19. + vec2(uT * 0.021, uT * 0.013)).rg - 0.5, n2 = texture2D(tRuido, vMundo.xz / 7.3 - vec2(uT * 0.033, -uT * 0.027)).rg - 0.5;
vec2 on = (n1 + n2) * 0.34;
normal = normalize(mat3(viewMatrix) * normalize(vec3(-on.x, 1., -on.y)));`);
    };
    m.customProgramCacheKey = () => `liquido${emissivo ? 2 : 1}`;
  };
  corpo(agua, `
float margem = 1. - smoothstep(0.05, 1.1, vFunda);
float renda = texture2D(tRuido, vMundo.xz / 6. + uT * 0.04).b + texture2D(tRuido, vMundo.xz / 2.7 - uT * 0.06).a;
float espuma = smoothstep(0.95, 1.2, renda + margem * 0.55) * margem;
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.36, 0.34), espuma);
diffuseColor.a = clamp(0.62 + vFunda * 0.2 + espuma, 0., 0.96) * smoothstep(-0.2, 0.25, vFunda);`);
  // crosta escura que boia devagar sobre o que ferve; as fendas seguem as curvas de nível do ruído
  corpo(lava, '', `
vec2 w = vMundo.xz;
vec2 torce = texture2D(tRuido, w / 47. + uT * 0.006).rg - 0.5;
float a = texture2D(tRuido, w / 31. + torce * 0.35 + vec2(uT * 0.008, 0.)).b;
float b = texture2D(tRuido, w / 11. - torce * 0.5 - vec2(uT * 0.015, uT * 0.01)).a;
float fenda = 1. - smoothstep(0., 0.03, abs(a - 0.5));
float fina = (1. - smoothstep(0., 0.018, abs(b - 0.5))) * smoothstep(0.4, 0.62, a);
float poca = smoothstep(0.68, 0.79, a + (b - 0.5) * 0.3);
float calor = max(max(fenda, fina * 0.75), poca);
calor = max(calor, (1. - smoothstep(0., 1.3, vFunda)) * smoothstep(0.35, 0.65, b));
float pulsa = 0.85 + 0.3 * sin(uT * 1.7 + a * 40.);
totalEmissiveRadiance = mix(vec3(0.045, 0.005, 0.) * smoothstep(0.3, 0.7, b), vec3(1.5, 0.22, 0.01), calor) * pulsa + vec3(0.9, 0.42, 0.05) * pow(calor, 8.) * smoothstep(0.55, 0.75, b);
// crosta: a pedra da parede, queimada
diffuseColor.rgb = texture2D(tCrosta, w / 9. + torce * 0.12).rgb * (0.12 + 1.1 * b * b) * (1. - calor);`);
  for (const { tipo, y, celas } of manchas) {
    // uma cela de folga em volta: a margem é onde o chão atravessa o espelho
    const todas = new Set();
    for (const c of celas) for (let a = -2; a <= 1; a++) for (let b = -2; b <= 1; b++) { const i = (c % p.nx) + a, k = Math.floor(c / p.nx) + b; if (i >= 0 && k >= 0 && i < p.nx - 1 && k < p.nz - 1) todas.add(k * p.nx + i); }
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
    for (const c of todas) { const i = c % p.nx, k = Math.floor(c / p.nx); ind.push(v(i, k), v(i, k + 1), v(i + 1, k), v(i + 1, k), v(i, k + 1), v(i + 1, k + 1)); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('funda', new THREE.Float32BufferAttribute(F, 1));
    g.setIndex(ind);
    of.guardar(new THREE.Mesh(of.dono(g), tipo === 1 ? agua : lava), { recebe: tipo === 1, ordem: tipo === 1 ? 1 : 0 });
  }
}
