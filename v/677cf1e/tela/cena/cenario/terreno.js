// O chão e os paredões: malha das grades da pista, com 2 m no pé da parede, 8 m onde é plano e 4 m no resto, amassada fora dela.
import { ruido } from '../../../nucleo/aleatorio.js';
import { CELA } from '../../../nucleo/pista.js';
import { THREE, Tinta, textura } from '../base.js';
import { liso, prender, ruido3 } from './comum.js';

const BLOCO = 56, MEIA = CELA / 2;

// ruído que se repete sem emenda: R,G = inclinação (normal da água), B e A = manchas
export function texturaRuido() {
  const n = 256, a = new Uint8Array(n * n * 4);
  const canto = (x, y, per, s) => { let h = Math.imul(((x % per) + per) % per + s * 57, 374761393) + Math.imul(((y % per) + per) % per, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const onda = (x, y, per, s) => {
    const i = Math.floor(x), k = Math.floor(y), u = liso(x - i), v = liso(y - k);
    return (canto(i, k, per, s) * (1 - u) + canto(i + 1, k, per, s) * u) * (1 - v) + (canto(i, k + 1, per, s) * (1 - u) + canto(i + 1, k + 1, per, s) * u) * v;
  };
  const soma = (x, y, s) => { let t = 0, f = 8, p = 0.53; for (let o = 0; o < 4; o++) { t += onda(x * f / n, y * f / n, f, s + o) * p; f *= 2; p *= 0.5; } return t; };
  const h = new Float32Array(n * n), h2 = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { h[y * n + x] = soma(x, y, 1); h2[y * n + x] = soma(x, y, 9); }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x;
    a[i * 4] = prender(128 + (h[y * n + ((x + 1) % n)] - h[y * n + ((x + n - 1) % n)]) * 900, 0, 255);
    a[i * 4 + 1] = prender(128 + (h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x]) * 900, 0, 255);
    a[i * 4 + 2] = h[i] * 255; a[i * 4 + 3] = h2[i] * 255;
  }
  const t = new THREE.DataTexture(a, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

// o mesmo material serve chão, parede e teto: o peso por vértice diz o que é cada coisa
function material(cfg, bioma, uRuido) {
  const m = new Tinta();
  const t = (n) => ({ value: textura(`${bioma}/${n}_d`, { cor: true }) });
  const u = { tChao: t('chao'), tTrilha: t('trilha'), tParede: t('parede'), tRuido: uRuido, cChao: { value: new THREE.Color(...cfg.chao) }, cTrilha: { value: new THREE.Color(...cfg.trilha) }, cParede: { value: new THREE.Color(...cfg.parede) } };
  const e = (v) => v.toFixed(2);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 pesos; attribute vec2 trilho; attribute vec3 brilho;
varying vec4 vPesos; varying vec2 vTrilho; varying vec3 vBrilho; varying vec3 vMundo; varying vec3 vNm;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPesos = pesos; vTrilho = trilho; vBrilho = brilho; vMundo = position; vNm = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D tChao, tTrilha, tParede, tRuido; uniform vec3 cChao, cTrilha, cParede;
varying vec4 vPesos; varying vec2 vTrilho; varying vec3 vBrilho; varying vec3 vMundo; varying vec3 vNm;
float faixa(float v, float n) { float d = v * n; return (floor(d) + smoothstep(0.8, 1., fract(d))) / n; }`)
      .replace('#include <map_fragment>', `
vec4 macro = texture2D(tRuido, vMundo.xz / 170.), miudo = texture2D(tRuido, vMundo.xz / 31. + vMundo.y / 53.);
vec2 chaoUv = vec2(vMundo.x, -vMundo.z);
float pT = smoothstep(0.42, 0.52, vPesos.x + (miudo.b - 0.5) * 0.7), pP = smoothstep(0.44, 0.56, vPesos.y + (miudo.a - 0.5) * 0.55);
vec3 cor;
if (pP < 0.999) {
  cor = pT > 0.5 ? texture2D(tTrilha, chaoUv / ${e(cfg.escTrilha)}).rgb * cTrilha : texture2D(tChao, chaoUv / ${e(cfg.escChao)}).rgb * cChao;
  // beira da trilha riscada a pincel
  cor *= 1. - 0.45 * (1. - smoothstep(0., 0.25, abs(pT - 0.5)));
  // marca de quem passou: riscos escuros ao longo da pista
  float risco = smoothstep(0.55, 0.6, texture2D(tRuido, vec2(vTrilho.x / 19., vTrilho.y / 700.)).b);
  cor *= 1. - ${e(cfg.rastro)} * risco * pT * step(0.42, miudo.b);
}
if (pP > 0.001) {
  float px = smoothstep(0.42, 0.58, abs(vNm.x) / (abs(vNm.x) + abs(vNm.z) + 1e-3));
  vec3 pedra = mix(texture2D(tParede, vMundo.xy / ${e(cfg.escParede)}).rgb, texture2D(tParede, vMundo.zy / ${e(cfg.escParede)}).rgb, px) * cParede;
  ${cfg.estratos ? `float camada = texture2D(tRuido, vec2(vMundo.y / 41. + macro.a * 0.12, (vMundo.x + vMundo.z) / 2100.)).a;
  pedra *= mix(vec3(0.78, 0.6, 0.6), vec3(1.2, 1.1, 0.95), faixa(smoothstep(0.34, 0.64, camada), 3.));` : ''}
  cor = pP > 0.999 ? pedra : mix(cor, pedra, pP);
}
cor *= 0.8 + 0.4 * faixa(smoothstep(0.3, 0.7, macro.b), 3.);
diffuseColor.rgb = cor * (0.25 + 0.75 * faixa(vPesos.z, 5.));`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += min(vBrilho, vec3(1.2)) * (diffuseColor.rgb + 0.03);');
  };
  m.customProgramCacheKey = () => `chao-${bioma}`;
  return m;
}

export function criarTerreno(of, p, cfg, palco, uRuido, lampadas = []) {
  const bioma = p.dados.bioma, deserto = bioma === 'deserto', caverna = bioma === 'caverna';
  const mat = of.dono(material(cfg, bioma, uRuido));
  const NI = 2 * (p.nx - 1) + 1, NK = 2 * (p.nz - 1) + 1;
  const pos = new Float32Array(NI * NK * 3), feito = new Uint8Array(NI * NK);
  const xDe = (I) => p.x0 + I * MEIA, zDe = (K) => p.z0 + K * MEIA;

  // a grade nos pontos da malha (metade das celas): média das duas ou quatro vizinhas, sem interpolar
  const naMalha = (g, I, K) => {
    const a = (K >> 1) * p.nx + (I >> 1), di = I & 1, dk = (K & 1) * p.nx;
    return (g[a] + g[a + di] + g[a + dk] + g[a + dk + di]) * 0.25;
  };
  // quanto o ponto de fora da pista se afasta do que a grade diz; dentro dela não se mexe
  function relevo(x, z, saida, b = p.parede(x, z), y = p.chao(x, z), gx, gz) {
    if (b <= 0.2) { saida[0] = x; saida[1] = y; saida[2] = z; return saida; }
    if (gx === undefined) { gx = p.parede(x + 2, z) - p.parede(x - 2, z); gz = p.parede(x, z + 2) - p.parede(x, z - 2); }
    const g = Math.hypot(gx, gz) || 1; gx /= g; gz /= g;
    const w = liso((b - 0.3) / 5);
    let fora = 0;
    if (deserto) {
      // o paredão visível são as pedras escaneadas (deserto.js): o terreno só dá o fundo, recuado, em degraus suaves
      const passo = 4.2, f = (y + ruido(x / 45, z / 45) * 4) / passo, i = Math.floor(f);
      y += (liso((f - i - 0.5) * 2.4 + 0.5) - (f - i)) * passo * 0.6 * w;
      fora = 8.5 * liso(b / 3) + (ruido(x / 11, z / 11) - 0.5) * 4 + (ruido(x / 4.2, z / 4.2) - 0.5) * 1.4 + Math.max(0, 0.09 - Math.abs(ruido(x / 14 + 90, z / 14) - 0.5)) * 30;
      y += (ruido(x / 4.3, z / 4.3) - 0.5) * 1.4 * w + Math.max(0, ruido(x / 9, z / 9) - 0.55) * 8 * liso((b - 7) / 6);
    } else if (caverna) {
      const quina = 1 - Math.abs(ruido3(x / 7.5, y / 11, z / 7.5) * 2 - 1);
      // contrafortes verticais e reentrâncias
      const coluna = 1 - Math.abs(ruido(x / 13 + 7, z / 13) * 2 - 1);
      fora = quina * quina * 8 - 3.5 + (ruido3(x / 3.1, y / 2.4, z / 3.1) - 0.5) * 3.6 - (liso((coluna - 0.7) * 4) * 5 - 1.5);
      y += (ruido(x / 4.1, z / 4.1) - 0.5) * 3.6 * w;
    } else {
      // barranco roído: lapas de pedra saindo da terra e valetas descendo
      const lapa = ruido3(x / 6.5, y / 3.2, z / 6.5);
      fora = (liso((lapa - 0.5) * 4 + 0.5) - 0.55) * 4.5 + (ruido(x / 3.3, z / 3.3) - 0.5) * 2 + Math.max(0, 0.12 - Math.abs(ruido(x / 12 + 50, z / 12) - 0.5)) * 30;
      y += ((ruido(x / 7, z / 7) - 0.5) * 4.5 + (ruido(x / 2.7, z / 2.7) - 0.5) * 1.2) * w;
    }
    fora = Math.max(fora * w, -Math.max(0, b - 0.8));
    saida[0] = x + gx * fora; saida[1] = y; saida[2] = z + gz * fora;
    return saida;
  }
  const tmp = [0, 0, 0];
  function vertice(I, K) {
    I = prender(I, 0, NI - 1); K = prender(K, 0, NK - 1);
    const n = K * NI + I;
    if (!feito[n]) {
      feito[n] = 1;
      relevo(xDe(I), zDe(K), tmp, naMalha(p.borda, I, K), naMalha(p.altura, I, K), naMalha(p.borda, Math.min(NI - 1, I + 1), K) - naMalha(p.borda, Math.max(0, I - 1), K), naMalha(p.borda, I, Math.min(NK - 1, K + 1)) - naMalha(p.borda, I, Math.max(0, K - 1)));
      pos[n * 3] = tmp[0]; pos[n * 3 + 1] = tmp[1]; pos[n * 3 + 2] = tmp[2];
    }
    return n * 3;
  }

  const bordaDe = (i, k) => p.borda[k * p.nx + i];
  const cantos = (i, k) => [bordaDe(i, k), bordaDe(i + 1, k), bordaDe(i, k + 1), bordaDe(i + 1, k + 1)];
  // 0 não desenha, 1 cela de 4 m, 2 quatro de 2 m
  const tipo = new Uint8Array(p.nx * p.nz);
  for (let k = 0; k < p.nz - 1; k++) for (let i = 0; i < p.nx - 1; i++) {
    const c = cantos(i, k), a = Math.min(...c), b = Math.max(...c);
    if (a >= (caverna ? 17 : 32)) continue;
    // a malha fina só no pé da parede; no deserto quem faz o pé são as pedras escaneadas
    tipo[k * p.nx + i] = !deserto && b > -1 && a < 5 ? 2 : 1;
  }
  const fina = (i, k) => i >= 0 && k >= 0 && i < p.nx - 1 && k < p.nz - 1 && tipo[k * p.nx + i] === 2;

  // o que se sabe de cada ponto: onde está na pista, para trilha, rastro e sombra
  const dirSol = new THREE.Vector3().copy(palco.dirSol);
  const passoSol = Math.hypot(dirSol.x, dirSol.z) || 1;
  function sombraSol(x, y, z) {
    if (caverna || cfg.semSombra) return 1;
    let s = 1;
    for (let d = 5; d < 90; d *= 1.32) {
      const sobra = p.chao(x + dirSol.x / passoSol * d, z + dirSol.z / passoSol * d) - (y + 1 + dirSol.y / passoSol * d);
      if (sobra > 0) s = Math.min(s, 1 - liso(sobra / 3));
      if (!s) break;
    }
    return s;
  }
  const porCela = new Float32Array(p.nx * p.nz).fill(-1);
  const sombraCela = (i, k) => {
    const c = k * p.nx + i;
    if (porCela[c] < 0) porCela[c] = sombraSol(p.x0 + i * CELA, p.altura[c], p.z0 + k * CELA);
    return porCela[c];
  };
  const sombraEm = (I, K) => {
    if (caverna || cfg.semSombra) return 1;
    const i = Math.min(p.nx - 1, I >> 1), k = Math.min(p.nz - 1, K >> 1), j = Math.min(p.nx - 1, i + (I & 1)), l = Math.min(p.nz - 1, k + (K & 1));
    return (sombraCela(i, k) + sombraCela(j, k) + sombraCela(i, l) + sombraCela(j, l)) / 4;
  };
  const lavas = new Map();
  if (caverna) for (let c = 0; c < p.nx * p.nz; c++) if (p.liquido[c] === 2 && p.nivel[c] > p.altura[c]) {
    const x = p.x0 + (c % p.nx) * CELA, z = p.z0 + Math.floor(c / p.nx) * CELA, k = `${Math.floor(x / 24)},${Math.floor(z / 24)}`;
    const v = lavas.get(k) ?? [0, 0, 0, 0];
    v[0] += x; v[1] += p.nivel[c]; v[2] += z; v[3]++;
    lavas.set(k, v);
  }
  const focos = [...lavas.values()].map((v) => ({ x: v[0] / v[3], y: v[1] / v[3], z: v[2] / v[3], forca: Math.min(1, v[3] / 18) }));
  const grade = new Map();
  const porEm = (lista, raio) => { for (const f of lista) for (let a = Math.floor((f.x - raio) / 32); a <= Math.floor((f.x + raio) / 32); a++) for (let b = Math.floor((f.z - raio) / 32); b <= Math.floor((f.z + raio) / 32); b++) { const k = `${a},${b}`; if (!grade.has(k)) grade.set(k, []); grade.get(k).push(f); } };
  porEm(focos.map((f) => ({ ...f, lava: true })), 55); porEm(lampadas, 26);
  function brilhoEm(x, y, z, saida) {
    saida[0] = saida[1] = saida[2] = 0;
    for (const f of grade.get(`${Math.floor(x / 32)},${Math.floor(z / 32)}`) ?? []) {
      const h = Math.hypot(x - f.x, z - f.z);
      if (f.lava) {
        const g = Math.exp(-h / 17) * Math.exp(-Math.max(0, y - f.y) / 11) * f.forca * (0.12 + 0.36 * ruido3(x / 5, y / 3, z / 5));
        saida[0] = Math.min(1.5, saida[0] + g * 2.2); saida[1] = Math.min(0.34, saida[1] + g * 0.45); saida[2] = Math.min(0.12, saida[2] + g * 0.08);
      } else {
        const d = Math.hypot(h, y - f.y), g = Math.max(0, 1 - d / 24) ** 2;
        saida[0] += g * f.cor[0]; saida[1] += g * f.cor[1]; saida[2] += g * f.cor[2];
      }
    }
    return saida;
  }
  const marcaDe = (x, z) => p.perto[prender(Math.round((z - p.z0) / CELA), 0, p.nz - 1) * p.nx + prender(Math.round((x - p.x0) / CELA), 0, p.nx - 1)];
  const br = [0, 0, 0], at = [0, 0, 0, 0, 0, 0];
  // peso da trilha, da parede, claridade e molhado
  function atributos(I, K, x, y, z, ny) {
    const x0 = xDe(I), z0 = zDe(K);
    const b = naMalha(p.borda, I, K), marca = marcaDe(x0, z0);
    let lado = 40, m = 0, larga = 28, fundo = 0;
    if (marca >= 0) {
      const f = p.fitas[marca >> 16], i = marca & 65535;
      const rx = x0 - f.x[i], rz = z0 - f.z[i], ao = rx * f.dx[i] + rz * f.dz[i];
      lado = -rx * f.dz[i] + rz * f.dx[i]; m = i * f.passo + ao; larga = f.larga[i];
      if (p.abismoEm(marca >> 16, m, 6)) fundo = liso((f.y[i] - y - 1) / 14);
    }
    const trilha = b < 2 ? 1 - liso((Math.abs(lado) / larga - 0.3 + (ruido(x0 / 13, z0 / 13) - 0.5) * 0.55) / 0.42) : 0;
    let parede = Math.max(liso((0.9 - ny) / 0.22), liso((b - 0.5) / 2.5) * cfg.paredeMin);
    if (fundo > 0.05) parede = 1;
    // o pé da parede junta sombra
    let luz = 1 - cfg.pe * Math.exp(-((b - 1.6) ** 2) / 9) - 0.93 * fundo;
    luz *= 0.45 + 0.55 * sombraEm(I, K);
    if (deserto) luz *= 1 + 0.18 * liso(1 - Math.abs(b + 4) / 4); // beira de areia clara: desenha a curva
    if (caverna) luz *= 1 - 0.45 * liso((y - p.teto(x0, z0) + 11) / 11);
    let molha = 0;
    if (p.rios.length) for (let a = -1; a <= 1; a++) { const c = marcaNivel(x0 + a * 3, z0 + a * 2); if (c > -900) molha = Math.max(molha, 1 - liso((y - c - 0.3) / 1.4)); }
    brilhoEm(x, y, z, br);
    at[0] = trilha; at[1] = parede; at[2] = Math.max(0.04, luz * (1 - 0.3 * molha)); at[3] = Math.max(molha, caverna ? 0.2 * trilha : 0); at[4] = lado; at[5] = m;
  }
  function marcaNivel(x, z) { return p.nivel[prender(Math.round((z - p.z0) / CELA), 0, p.nz - 1) * p.nx + prender(Math.round((x - p.x0) / CELA), 0, p.nx - 1)]; }

  // ---------- blocos ----------
  function malha(vs, ind) {
    const n = vs.length / 2;
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), W = new Float32Array(n * 4), T = new Float32Array(n * 2), B = new Float32Array(n * 3);
    for (let v = 0; v < n; v++) {
      const I = vs[v * 2], K = vs[v * 2 + 1], o = vertice(I, K);
      const x = pos[o], y = pos[o + 1], z = pos[o + 2];
      const e = vertice(I - 1, K), d = vertice(I + 1, K), c = vertice(I, K - 1), f = vertice(I, K + 1);
      const ax = pos[d] - pos[e], ay = pos[d + 1] - pos[e + 1], az = pos[d + 2] - pos[e + 2];
      const bx = pos[f] - pos[c], by = pos[f + 1] - pos[c + 1], bz = pos[f + 2] - pos[c + 2];
      let nx = by * az - bz * ay, ny = bz * ax - bx * az, nz = bx * ay - by * ax;
      const h = Math.hypot(nx, ny, nz) || 1; nx /= h; ny /= h; nz /= h;
      atributos(I, K, x, y, z, ny);
      const i3 = v * 3, i4 = v * 4;
      P[i3] = x; P[i3 + 1] = y; P[i3 + 2] = z; N[i3] = nx; N[i3 + 1] = ny; N[i3 + 2] = nz;
      W[i4] = at[0]; W[i4 + 1] = at[1]; W[i4 + 2] = at[2]; W[i4 + 3] = at[3]; T[v * 2] = at[4]; T[v * 2 + 1] = at[5]; B[i3] = br[0]; B[i3 + 1] = br[1]; B[i3 + 2] = br[2];
    }
    const g = new THREE.BufferGeometry();
    for (const [nome, a, t] of [['position', P, 3], ['normal', N, 3], ['pesos', W, 4], ['trilho', T, 2], ['brilho', B, 3]]) g.setAttribute(nome, new THREE.BufferAttribute(a, t));
    g.setIndex(ind);
    return of.guardar(new THREE.Mesh(of.dono(g), mat));
  }
  for (let bk = 0; bk < p.nz - 1; bk += BLOCO) for (let bi = 0; bi < p.nx - 1; bi += BLOCO) {
    const idx = new Map(), vs = [], ind = [];
    const v = (I, K) => { const k = K * NI + I; let n = idx.get(k); if (n === undefined) { n = vs.length / 2; idx.set(k, n); vs.push(I, K); } return n; };
    const quad = (I, K, d) => ind.push(v(I, K), v(I, K + d), v(I + d, K), v(I + d, K), v(I, K + d), v(I + d, K + d));
    // quatro celas planas viram uma só: no meio da pista não há o que detalhar
    const larga = (i, k) => {
      if (i < 0 || k < 0 || i + 2 > p.nx - 1 || k + 2 > p.nz - 1) return false;
      const h = [];
      let dentro = -99, fora = 99;
      for (let b = 0; b <= 2; b++) for (let a = 0; a <= 2; a++) {
        const c = (k + b) * p.nx + i + a;
        if (a < 2 && b < 2 && tipo[c] !== 1) return false;
        dentro = Math.max(dentro, p.borda[c]); fora = Math.min(fora, p.borda[c]);
        h.push(p.altura[c]);
      }
      // atrás das pedras do paredão o barranco pode ser grosso
      if (deserto && fora > 11 || caverna && fora > 12) return true;
      if (dentro > 0.2) return false;
      const reta = (x, m, y) => Math.abs(h[m] - (h[x] + h[y]) / 2) < 0.2;
      return reta(0, 1, 2) && reta(6, 7, 8) && reta(0, 3, 6) && reta(2, 5, 8) && reta(0, 4, 8) && reta(2, 4, 6);
    };
    const junta = (i, k) => (i - bi) % 2 === 0 && (k - bk) % 2 === 0 && i + 2 <= bi + BLOCO && k + 2 <= bk + BLOCO && larga(i, k);
    const unida = (i, k) => i >= bi && k >= bk && i < bi + BLOCO && k < bk + BLOCO && junta(i - ((i - bi) % 2), k - ((k - bk) % 2));
    // leque pelo meio: onde a vizinha é mais miúda entra o ponto do meio daquele lado, para não abrir fresta
    const leque = (I, K, d, lados) => {
      const volta = [[I, K], [I + d, K], [I + 2 * d, K], [I + 2 * d, K + d], [I + 2 * d, K + 2 * d], [I + d, K + 2 * d], [I, K + 2 * d], [I, K + d]]
        .filter((_, j) => j % 2 === 0 || lados[(j - 1) / 2]);
      const c = v(I + d, K + d);
      volta.forEach((a, j) => { const b = volta[(j + 1) % volta.length]; ind.push(c, v(...b), v(...a)); });
    };
    for (let k = bk; k < Math.min(p.nz - 1, bk + BLOCO); k++) for (let i = bi; i < Math.min(p.nx - 1, bi + BLOCO); i++) {
      const t = tipo[k * p.nx + i];
      if (!t) continue;
      if (unida(i, k)) {
        if ((i - bi) % 2 || (k - bk) % 2) continue;
        // na emenda de bloco o vizinho pode ser miúdo: leva o ponto do meio
        const solta = (a, b) => !unida(a, b) || a < bi || b < bk;
        const lados = [solta(i, k - 1), solta(i + 2, k), solta(i, k + 2), solta(i - 1, k)];
        if (lados.some(Boolean)) leque(i * 2, k * 2, 2, lados); else quad(i * 2, k * 2, 4);
        continue;
      }
      // na caverna o que passa do teto não se vê
      if (caverna && Math.min(p.altura[k * p.nx + i], p.altura[k * p.nx + i + 1], p.altura[(k + 1) * p.nx + i], p.altura[(k + 1) * p.nx + i + 1]) > Math.max(p.tetos[k * p.nx + i], p.tetos[(k + 1) * p.nx + i + 1]) + 6) continue;
      const I = i * 2, K = k * 2;
      if (t === 2) { for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) quad(I + a, K + b, 1); continue; }
      const lados = [fina(i, k - 1), fina(i + 1, k), fina(i, k + 1), fina(i - 1, k)];
      if (!lados.some(Boolean)) { quad(I, K, 2); continue; }
      leque(I, K, 1, lados);
    }
    if (ind.length) malha(vs, ind);
  }
  // o fundo ao longe: celas de 16 m, só a silhueta, e uma aba que some na névoa
  if (!caverna) {
    const G = 4;
    for (let bk = 0; bk < p.nz - 1; bk += BLOCO * 4) for (let bi = 0; bi < p.nx - 1; bi += BLOCO * 4) {
      const vs = [], ind = [], idx = new Map();
      const v = (i, k) => { const key = k * p.nx + i; let n = idx.get(key); if (n === undefined) { n = vs.length / 2; idx.set(key, n); vs.push(i * 2, k * 2); } return n; };
      for (let k = bk; k < Math.min(p.nz - 1, bk + BLOCO * 4); k += G) for (let i = bi; i < Math.min(p.nx - 1, bi + BLOCO * 4); i += G) {
        const i1 = Math.min(p.nx - 1, i + G), k1 = Math.min(p.nz - 1, k + G);
        let longe = 99;
        for (let a = i; a <= i1; a++) for (let b = k; b <= k1; b++) longe = Math.min(longe, bordaDe(a, b));
        if (longe < 24) continue;
        ind.push(v(i, k), v(i, k1), v(i1, k), v(i1, k), v(i, k1), v(i1, k1));
      }
      if (ind.length) { const m = malha(vs, ind); m.position.y = -1.2; m.updateMatrix(); }
    }
    const beira = [];
    for (let i = 0; i < p.nx - 1; i += 8) beira.push([i, 0]);
    for (let k = 0; k < p.nz - 1; k += 8) beira.push([p.nx - 1, k]);
    for (let i = p.nx - 1; i > 0; i -= 8) beira.push([i, p.nz - 1]);
    for (let k = p.nz - 1; k > 0; k -= 8) beira.push([0, k]);
    const P = [], cx = p.x0 + p.nx * MEIA, cz = p.z0 + p.nz * MEIA;
    for (const [i, k] of beira) {
      const x = p.x0 + i * CELA, z = p.z0 + k * CELA, y = p.altura[k * p.nx + i] - 1.5;
      const dx = i === 0 ? -1 : i === p.nx - 1 ? 1 : (x - cx) / (p.nx * MEIA) * 0.4, dz = k === 0 ? -1 : k === p.nz - 1 ? 1 : (z - cz) / (p.nz * MEIA) * 0.4;
      P.push(x, y, z, x + dx * 500, y - 6, z + dz * 500);
    }
    const n = beira.length, ind = [];
    for (let i = 0; i < n; i++) { const a = i * 2, b = ((i + 1) % n) * 2; ind.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    const q = P.length / 3;
    g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: q * 3 }, (_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    g.setAttribute('pesos', new THREE.Float32BufferAttribute(Array.from({ length: q * 4 }, (_, i) => (i % 4 === 1 ? 0.3 : i % 4 === 2 ? 0.9 : 0)), 4));
    g.setAttribute('trilho', new THREE.BufferAttribute(new Float32Array(q * 2), 2));
    g.setAttribute('brilho', new THREE.BufferAttribute(new Float32Array(q * 3), 3));
    g.setIndex(ind);
    mat.side = THREE.DoubleSide;
    of.guardar(new THREE.Mesh(of.dono(g), mat), { alcance: 5000 });
  }
  // ---------- teto da caverna ----------
  if (caverna) {
    const teto = (i, k) => {
      const x = p.x0 + i * CELA, z = p.z0 + k * CELA, c = k * p.nx + i;
      const quina = 1 - Math.abs(ruido(x / 9, z / 9) * 2 - 1);
      return [x + (ruido(z / 6, x / 9) - 0.5) * 2.5, p.tetos[c] + 2.6 - quina * quina * 4.5 + (ruido(x / 3.7, z / 3.7) - 0.5) * 2.2, z + (ruido(x / 7, z / 8) - 0.5) * 2.5];
    };
    for (let bk = 0; bk < p.nz - 1; bk += BLOCO) for (let bi = 0; bi < p.nx - 1; bi += BLOCO) {
      const P = [], W = [], B = [], idx = new Map(), ind = [];
      const v = (i, k) => {
        const key = k * p.nx + i;
        let n = idx.get(key);
        if (n === undefined) {
          n = P.length / 3; idx.set(key, n);
          const [x, y, z] = teto(i, k);
          P.push(x, y, z); brilhoEm(x, y, z, br); B.push(...br);
          W.push(0, 1, 0.34 + 0.4 * liso((y - p.altura[key] - 18) / 20), 0);
        }
        return n;
      };
      for (let k = bk; k < Math.min(p.nz - 1, bk + BLOCO); k += 2) for (let i = bi; i < Math.min(p.nx - 1, bi + BLOCO); i += 2) {
        const i1 = Math.min(p.nx - 1, i + 2), k1 = Math.min(p.nz - 1, k + 2);
        if (Math.min(bordaDe(i, k), bordaDe(i1, k), bordaDe(i, k1), bordaDe(i1, k1)) >= 13) continue;
        ind.push(v(i, k), v(i1, k), v(i, k1), v(i1, k), v(i1, k1), v(i, k1));
      }
      if (!ind.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('pesos', new THREE.Float32BufferAttribute(W, 4));
      g.setAttribute('brilho', new THREE.Float32BufferAttribute(B, 3));
      g.setAttribute('trilho', new THREE.BufferAttribute(new Float32Array((P.length / 3) * 2), 2));
      g.setIndex(ind);
      g.computeVertexNormals();
      of.guardar(new THREE.Mesh(of.dono(g), mat));
    }
  }
  // altura do que se vê num ponto, para pousar enfeite
  const q = [0, 0, 0];
  const solo = (x, z) => {
    relevo(x, z, q);
    const dx = q[0] - x, dz = q[2] - z;
    return dx || dz ? relevo(x - dx, z - dz, q)[1] : q[1];
  };
  return { solo, focos };
}
