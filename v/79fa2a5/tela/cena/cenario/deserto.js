// Cânion no fim da tarde: rocha em camadas, sucata grande nas beiras, postes com cabo e mato seco.
import { ruido } from '../../../nucleo/aleatorio.js';
import { THREE, Tinta, METAL, peca, caixa, tubo, juntar, criarMetal, textura } from '../base.js';
import { malha } from '../malha.js';
import { texturaRuido } from './terreno.js';
import { aoLongo, cabe, cartao, comSombra, mapaSombra, matriz, materialFolha, pintar, prender, rumo } from './comum.js';
import { AMBAR, barra, trelica, no, local } from './pecas.js';

// o laranja vem pintado nas texturas; `parede` leva o paredão do terreno ao mesmo tom das pedras escaneadas
export const CFG = {
  chao: [1.1, 0.98, 0.85], trilha: [1.1, 1.0, 0.88], parede: [1.15, 1.05, 1.0], escChao: 7, escTrilha: 9, escParede: 13,
  rastro: 0.3, pe: 0.36, paredeMin: 1, estratos: true, vista: 400,
};

// lugar de cada modelo no atlas rochas_d/_n (o mesmo de arte/deserto/atlas.mjs): x, y e lado em pixels de 2048
const LUGAR = {
  penhasco1: [0, 0, 1024], penhasco2: [1024, 0, 1024], penhasco3: [0, 1024, 1024], bloco1: [1024, 1024, 512], bloco2: [1536, 1024, 512],
  tronco: [1024, 1536, 512], galho: [1536, 1536, 256], pneu: [1792, 1536, 256], tambor: [1536, 1792, 256],
};
export const MALHAS = Object.keys(LUGAR).map((n) => `deserto/${n}`);
function noAtlas(g, nome) {
  const [x, y, l] = LUGAR[nome], uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + 4 + prender(uv.getX(i), 0, 1) * (l - 8)) / 2048, (y + 4 + prender(uv.getY(i), 0, 1) * (l - 8)) / 2048);
  return g;
}
const forma = (nome, nivel) => noAtlas(malha(`deserto/${nome}`, nivel), nome);
// para o horizonte nem a versão menor serve: junta os vértices vizinhos numa grade grossa
function ralear(g, partes = 4) {
  g.computeBoundingBox();
  const t = g.boundingBox.getSize(new THREE.Vector3()), cela = Math.max(t.x, t.y, t.z) / partes;
  const p = g.attributes.position, grupos = new Map(), de = [], somas = [];
  for (let i = 0; i < p.count; i++) {
    const k = `${Math.round(p.getX(i) / cela)},${Math.round(p.getY(i) / cela)},${Math.round(p.getZ(i) / cela)}`;
    let n = grupos.get(k);
    if (n === undefined) { grupos.set(k, (n = somas.length)); somas.push({ i, v: new THREE.Vector3(), n: 0 }); }
    somas[n].v.x += p.getX(i); somas[n].v.y += p.getY(i); somas[n].v.z += p.getZ(i); somas[n].n++;
    de[i] = n;
  }
  const ind = [], a = g.index.array;
  for (let i = 0; i < a.length; i += 3) { const [x, y, z] = [de[a[i]], de[a[i + 1]], de[a[i + 2]]]; if (x !== y && y !== z && x !== z) ind.push(x, y, z); }
  const r = new THREE.BufferGeometry();
  for (const [nome, at] of Object.entries(g.attributes)) {
    const v = new Float32Array(somas.length * at.itemSize);
    somas.forEach((s, n) => { for (let e = 0; e < at.itemSize; e++) v[n * at.itemSize + e] = at.getComponent(s.i, e); if (nome === 'position') s.v.divideScalar(s.n).toArray(v, n * 3); });
    r.setAttribute(nome, new THREE.BufferAttribute(v, at.itemSize));
  }
  r.setIndex(ind);
  g.dispose();
  return r;
}

// Um material para tudo o que é escaneado: o atlas dá a forma da pedra; por cima entram o grão e as camadas do paredão
// (em metros do mundo, para peça grande não borrar) e a areia no pé e nas quinas de cima, a mesma do chão.
function materialEscaneado(mapa, uRuido) {
  const atlas = (n, cor) => { const t = textura(`deserto/${n}`, { cor, repete: false }); t.flipY = false; return t; };
  const m = new Tinta({ map: atlas('rochas_d', true), side: THREE.DoubleSide }); // o escaneado é uma casca sem as costas
  const u = {
    tGrao: { value: textura('deserto/parede_d', { cor: true }) }, tAreia: { value: textura('deserto/chao_d', { cor: true }) }, tRuido: uRuido,
    cAreia: { value: new THREE.Color(...CFG.chao) },
  };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vM;\nvarying vec3 vN;')
      .replace('#include <fog_vertex>', `#include <fog_vertex>
{ vec4 pm = vec4(transformed, 1.); vec3 nm = objectNormal;
#ifdef USE_BATCHING
mat3 bt = mat3(batchingMatrix);
nm = bt * (nm / vec3(dot(bt[0], bt[0]), dot(bt[1], bt[1]), dot(bt[2], bt[2]))); pm = batchingMatrix * pm;
#endif
vM = (modelMatrix * pm).xyz; vN = normalize(mat3(modelMatrix) * nm); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D tGrao, tAreia, tRuido; uniform vec3 cAreia;
varying vec3 vM; varying vec3 vN;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
vec3 wn = normalize(vN) * (gl_FrontFacing ? 1. : -1.);
float px = wn.x * wn.x / max(wn.x * wn.x + wn.z * wn.z, 1e-3);
px = smoothstep(0.2, 0.8, px);
vec3 grao = mix(texture2D(tGrao, vM.xy / 6.5).rgb, texture2D(tGrao, vM.zy / 6.5).rgb, px);
float g = dot(grao, vec3(0.3, 0.59, 0.11)) / 0.115;
float perto = 1. - smoothstep(60., 220., length(vViewPosition));
diffuseColor.rgb *= mix(1., clamp(g, 0.35, 1.9), 0.55 * perto);
vec4 macro = texture2D(tRuido, vM.xz / 190.), miudo = texture2D(tRuido, vM.xz / 23. + vM.y / 31.);
float camada = texture2D(tRuido, vec2(vM.y / 41. + macro.a * 0.12, (vM.x + vM.z) / 2100.)).a;
diffuseColor.rgb *= mix(vec3(0.78, 0.68, 0.62), vec3(1.22, 1.15, 1.03), smoothstep(0.34, 0.64, camada)) * (0.72 + 0.56 * macro.b);
float alto = vM.y - chaoDoMapa(vM) + (miudo.b - 0.5) * 1.8;
float areia = max(1. - smoothstep(0., 1.5, alto), smoothstep(0.7, 0.95, wn.y) * smoothstep(0.34, 0.66, miudo.a) * 0.8);
diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(tAreia, vec2(vM.x, -vM.z) / 7.).rgb * cAreia * (0.72 + 0.56 * macro.b), areia);
diffuseColor.rgb *= 0.68 + 0.32 * smoothstep(0., 3.5, alto);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
// o grão vira relevo pela derivada de tela
{ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
  float det = dot(sx, r1), a = g * 0.09 * perto * (1. - areia);
  normal = normalize(abs(det) * normal - sign(det) * (dFdx(a) * r1 + dFdy(a) * r2));
  normal = normalize(mix(normal, normalize(mat3(viewMatrix) * mix(wn, vec3(0., 1., 0.), 0.5)), areia * 0.8)); }`);
  };
  m.customProgramCacheKey = () => 'escaneado';
  return comSombra(m, mapa, 'pedra');
}

// ---------- sucata ----------
const fosco = { metal: METAL.gasto, pintura: 0.95, fuligem: 0.25 };
export { carcacas };
const ferr = { metal: METAL.ferrugem, pintura: 0.55 }, ond = { metal: METAL.ondulado, pintura: 0.45 }, placas = { metal: METAL.placas, pintura: 0.5 };
const roda = (x, y, z, rx = Math.PI / 2, r = 1.1) => peca(new THREE.TorusGeometry(r, r * 0.34, 4, 8), '#1c1a18', { x, y, z, rx: rx - Math.PI / 2, metal: METAL.gasto, pintura: 0.95, liso: true });
// casco: anéis e chapas faltando deixam ver as cavernas
function casco(raio, comp, lados = 11, fatias = 5, semente = 1, falha = 0.66) {
  const l = [], cores = ['#807a6e', '#77706a', '#827a6c', '#6e4632', '#7a7468'];
  const passo = comp / fatias;
  for (let i = 0; i < fatias; i++) for (let j = 0; j < lados; j++) {
    const h = ruido(i * 3.3 + semente, j * 2.7 + semente * 5);
    if (h > falha) continue;
    const g = new THREE.CylinderGeometry(raio * (1 + (h - 0.4) * 0.07), raio * (1 + (h - 0.4) * 0.07), passo * 0.97, 2, 1, true, (j / lados) * Math.PI * 2, (Math.PI * 2 / lados) * 0.96);
    g.rotateZ(Math.PI / 2).translate(-comp / 2 + (i + 0.5) * passo, 0, 0);
    l.push(peca(g, cores[(i + j * 3 + semente) % 5], h > 0.45 ? ferr : placas));
  }
  for (let i = 0; i <= fatias; i += 2) l.push(peca(new THREE.TorusGeometry(raio * 0.95, 0.14, 3, lados), '#4a3b30', { x: -comp / 2 + i * passo, ry: Math.PI / 2, ...ferr }));
  for (const a of [0.4, 1.9, 3.6, 5.1]) l.push(caixa(comp, 0.16, 0.16, '#3f352c', { y: Math.sin(a) * raio * 0.93, z: Math.cos(a) * raio * 0.93, ...ferr }));
  return l;
}
// cano torto, mangueira, chapa solta e rebite: o que dá escala a uma carcaça
function miudeza(semente, l, a, p) {
  const h = (i) => ruido(semente * 3.7 + i * 1.91, i * 0.73 + semente) * 2 - 0.5;
  const s = [];
  for (let i = 0; i < 3; i++) {
    const x = (h(i) - 0.5) * l, z = (h(i + 9) - 0.5) * p, y = 0.3 + Math.abs(h(i + 5)) * a;
    s.push(barra([x, y, z], [x + (h(i + 2) - 0.5) * 3, y * 0.3 + (h(i + 3) - 0.5), z + (h(i + 4) - 0.5) * 2], 0.07 + Math.abs(h(i + 7)) * 0.09, ['#171412', '#5a3a28', '#77706a'][i % 3], ferr));
    s.push(caixa(0.3 + Math.abs(h(i + 11)), 0.05, 0.3 + Math.abs(h(i + 13)) * 0.8, ['#6d6a66', '#7a3f24', '#827a6c'][i % 3], { x: x * 1.2, z: z * 1.5, y: 0.08 + Math.abs(h(i + 15)) * 0.3, rx: h(i + 1) * 0.7, ry: h(i + 6) * 5, ...placas }));
  }
  return s;
}
function carcacas() {
  const F = '#7a3f24', C = '#8a8880', E = '#3a332e', V = '#5a6b60', O = '#a57a28';
  return [
    // fuselagem partida, meio enterrada
    [...casco(2.6, 11, 12, 5, 2).map((g) => g.applyMatrix4(matriz(0, 1.3, 0, 0, 0.2, 0.12))),
      tubo(1.3, 1.7, 2.6, E, { x: -6.4, y: 0.7, rz: -0.1, ...ferr }), tubo(0.9, 0.9, 2.8, '#201c1a', { x: -6.7, y: 0.7, rz: -0.1 }),
      caixa(5, 0.14, 2.4, C, { x: 1, y: 3.5, z: -3.2, rx: 0.5, ry: 0.3, ...placas }), caixa(3, 0.2, 0.3, E, { x: 2, y: 3.2, z: -2.4, rx: 0.5 })],
    // cavalo de caminhão com a carroceria
    [caixa(2.6, 2.3, 2.7, V, { x: 3.4, y: 2.1, rz: 0.05, ...placas }), caixa(2.62, 0.8, 2.3, '#11161a', { x: 3.45, y: 2.6, pintura: 0.9 }), caixa(1.6, 1.2, 2.4, V, { x: 5.2, y: 1.4, rz: -0.12, ...ferr }),
      caixa(8.5, 0.35, 0.3, E, { x: -1, y: 0.9, z: -0.8, ...ferr }), caixa(8.5, 0.35, 0.3, E, { x: -1, y: 0.9, z: 0.8, ...ferr }), caixa(5.6, 2.2, 2.6, F, { x: -2.6, y: 2.2, rz: 0.07, ...ond }),
      roda(4.6, 0.7, 1.5), roda(4.6, 0.7, -1.5), roda(-3.4, 0.6, 1.5), roda(-4.9, 0.4, -1.4, 0.2), tubo(0.18, 0.18, 2.4, '#55504a', { x: 1.9, y: 3.2, z: 1.2, rz: Math.PI / 2 }, 8)],
    // pilha de vigas e tubos
    [barra([-5, 0.3, -1], [4, 1.4, 0.4], 0.55, F, ferr), barra([-4, 1.1, 0.8], [5, 0.4, -0.6], 0.5, '#5a3a28', ferr), barra([-2, 0.2, 2], [0.5, 6.2, 0.2], 0.55, F, ferr), barra([1, 0.4, -2], [-0.8, 3.8, -0.4], 0.4, E, ferr),
      tubo(0.75, 0.75, 8, C, { y: 0.6, z: 1.9, ry: 0.12, ...ferr }), tubo(0.75, 0.75, 7, F, { x: -0.5, y: 0.6, z: 3.4, ry: -0.05, ...ferr }), tubo(0.75, 0.75, 6, '#77706a', { x: 0.4, y: 1.85, z: 2.6, ry: 0.2, rz: 0.04, ...ferr }),
      tubo(0.62, 0.62, 8.05, '#15120f', { y: 0.6, z: 1.9, ry: 0.12 }), caixa(2.4, 2.4, 0.2, O, { x: 3.6, y: 1, z: -1.8, rx: -0.3, ry: 0.5, ...ond })],
    // nacele de motor tombada
    [tubo(2.1, 1.7, 4.6, C, { y: 1.5, rz: -0.22, ...placas }), tubo(2.2, 2.2, 0.5, F, { x: 2.2, y: 1, rz: -0.22, ...ferr }), tubo(1.75, 1.75, 0.6, '#161412', { x: 2.35, y: 0.97, rz: -0.22 }), tubo(0.5, 0.12, 1.2, '#8a847a', { x: 2.7, y: 0.9, rz: -0.22 }),
      tubo(1, 1.4, 2.2, E, { x: -3, y: 2.3, rz: -0.22, ...ferr }), caixa(3, 2.6, 0.18, '#736c60', { x: -1, y: 3, z: 1.4, rx: 0.5, ry: 0.2, ...placas }), barra([-1, 0, 2.6], [0.4, 2.4, 1.2], 0.25, E),
      ...[0, 1, 2, 3, 4, 5, 6].map((i) => caixa(0.1, 3.1, 0.34, '#4a453f', { x: 2.5, y: 0.95, rx: i * 0.45, ry: 0.3 }))],
    // cerca caída com placa de zinco
    [...[0, 1, 2, 3, 4].map((i) => barra([-6 + i * 3, -0.3, 0], [-6 + i * 3 + Math.sin(i * 2) * 0.7, 2.6 - (i % 3) * 0.4, Math.cos(i * 3) * 0.5], 0.22, '#4a3424', ferr)),
      barra([-6, 2, 0], [0, 1.9, 0], 0.09, E), barra([0, 1.9, 0], [6, 1.2, 0.3], 0.09, E), barra([-6, 1.1, 0], [3, 0.8, 0], 0.09, E),
      caixa(2.8, 1.7, 0.1, '#6d6a66', { x: -3, y: 1.1, z: 0.2, rx: -0.2, rz: 0.1, ...ond }), caixa(2.4, 1.6, 0.1, F, { x: 2.4, y: 0.5, z: 0.7, rx: -1.1, rz: -0.2, ...ond })],
  ].map((l, i) => juntar([...l, ...miudeza(i + 1, 11, 2.4, 4)]));
}
// cargueiro inteiro encalhado, ao longe
function cargueiro() {
  return juntar([
    ...casco(9, 46, 16, 8, 3), ...casco(6.5, 16, 12, 3, 5).map((g) => g.translate(33, -1.5, 0)),
    tubo(8.4, 8.4, 45, '#1a1512', { pintura: 0.95 }, 16), tubo(3.5, 5, 9, '#4a3c32', { x: -27, y: 2, z: 4.5, ...ferr }, 12), tubo(3.5, 5, 9, '#4a3c32', { x: -27, y: 2, z: -4.5, ...ferr }, 12),
    caixa(12, 6, 9, '#77706a', { x: -12, y: 11, ...placas }), caixa(6, 3, 7, '#8a8070', { x: -9, y: 15.5, ...placas }), caixa(0.4, 1.3, 6, '#101820', { x: -5.8, y: 15.8 }),
    caixa(18, 0.8, 30, '#7a4a32', { x: -8, y: -1, rx: 0.3, ...ferr }), barra([-14, 15, 0], [-19, 29, 2], 0.6, '#55453a'), barra([-12, 15, 0], [-4, 24, -2], 0.35, '#55453a'),
  ]);
}

export function criar(ctx) {
  const { of, p, palco, sorte, solo, brilha } = ctx;
  const mapa = mapaSombra(p, palco.dirSol);
  of.dono(mapa.textura);
  const matPedra = of.dono(materialEscaneado(mapa, { value: of.dono(texturaRuido()) }));
  // o ferro do cenário é um material à parte para receber a sombra ao longe (o das naves não pode)
  const metal = of.dono(comSombra(criarMetal(), mapa, 'ferro'));
  const mato = of.dono(comSombra(materialFolha(ctx.uT, '#c9a878', { luz: 0.05, vento: 0.08 }), mapa, 'mato'));

  // ---------- acervo escaneado ----------
  const nomes = Object.keys(LUGAR);
  const niveis = () => Object.fromEntries(nomes.map((n) => [n, [forma(n, 1), forma(n, 2), ralear(forma(n, 2))]]));
  const paredao = of.acervo(matPedra, niveis(), { regiao: 640 });
  const miudo = of.acervo(matPedra, niveis(), { regiao: 640, alcance: 260 });
  const longe = of.acervo(matPedra, niveis(), { regiao: 4000, alcance: 750 });
  // medidas e vértices de cada forma, para encaixar sem invadir a pista
  const medida = Object.fromEntries(nomes.map((n) => {
    const g = malha(`deserto/${n}`, 0);
    g.computeBoundingBox();
    const t = g.boundingBox.getSize(new THREE.Vector3()), v = g.attributes.position.array;
    g.dispose();
    return [n, { l: t.x, a: t.y, p: t.z, v }];
  }));
  const grad = (x, z, s = 3) => {
    const gx = p.parede(x + s, z) - p.parede(x - s, z), gz = p.parede(x, z + s) - p.parede(x, z - s), h = Math.hypot(gx, gz) || 1;
    return [gx / h, gz / h];
  };
  // o vértice da forma `v` que mais entra na pista, na faixa em que se voa (o avental rente ao chão pode sobrar)
  function invade(v, m, alvo) {
    const e = m.elements;
    let pior = alvo, px = 0, pz = 0, achou = false;
    for (let i = 0; i < v.length; i += 3) {
      const x = e[0] * v[i] + e[4] * v[i + 1] + e[8] * v[i + 2] + e[12], z = e[2] * v[i] + e[6] * v[i + 1] + e[10] * v[i + 2] + e[14], b = p.parede(x, z);
      if (b >= pior) continue;
      const h = e[1] * v[i] + e[5] * v[i + 1] + e[9] * v[i + 2] + e[13] - p.chao(x, z);
      if (h < 1.1 || h > 18) continue;
      pior = b; px = x; pz = z; achou = true;
    }
    return achou ? { pior, px, pz } : null;
  }
  // empurra a peça para fora até nada ficar mais de `alvo` para dentro da pista; devolve a matriz ou null
  function encaixar(nome, o, alvo = -0.35) {
    for (let volta = 0; volta < 8; volta++) {
      const m = matriz(o.x, o.y, o.z, o.ry, o.rx, o.rz, o.sx, o.sy, o.sz), ruim = invade(medida[nome].v, m, alvo - 0.1);
      if (!ruim) return matriz(o.x, o.y, o.z, o.ry, o.rx, o.rz, o.sx, o.sy, o.sz);
      const [gx, gz] = grad(ruim.px, ruim.pz, 2);
      o.x += gx * (alvo - ruim.pior + 0.1); o.z += gz * (alvo - ruim.pior + 0.1);
    }
    return null;
  }
  // põe no acervo só o que não invade a pista
  const semInvadir = (acervo) => (nome, m, cor, op) => { if (!invade(medida[nome].v, m, -0.45)) acervo.por(nome, m, cor, op); };
  const noParedao = semInvadir(paredao), noMiudo = semInvadir(miudo);
  const tom = new THREE.Color();
  const variar = (forca = 0.16) => { const v = 1 + (sorte() - 0.5) * forca * 2, q = (sorte() - 0.5) * forca * 0.5; return tom.setRGB(v + q, v, v - q); };

  // malha solta (lote) com o material escaneado: precisa dos mesmos atributos em todas
  const poe = (g, x, z) => of.lote(matPedra, g, x, z);
  // pedra escaneada espremida dentro da caixa de colisão de um obstáculo (no referencial dele)
  function pedraPresa(nome, o, pos, medidas, giro, limite) {
    const g = forma(nome, 1), m = medida[nome];
    g.applyMatrix4(matriz(pos[0], pos[1], pos[2], giro, (sorte() - 0.5) * 0.25, (sorte() - 0.5) * 0.25, medidas[0] / m.l, medidas[1] / m.a, medidas[2] / m.p));
    const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) { const w = limite(a.getX(i), a.getY(i), a.getZ(i)); a.setXYZ(i, w[0], w[1], w[2]); }
    return g;
  }

  function pilar(o) {
    const chao = p.chao(o.x, o.z), topo = 14 + (o.id % 3) * 1.5;
    // miolo que garante o cilindro da colisão cheio; em volta, lascas de paredão em pé e blocos, tudo preso nele
    const miolo = noAtlas(new THREE.CylinderGeometry(o.raio * 0.7, o.raio * 0.95, topo, 9, 5).translate(0, topo / 2 - 1.5, 0), 'penhasco1');
    poe(no(miolo, o, chao), o.x, o.z);
    const raio = o.raio + 0.4;
    const dentro = (x, y, z) => { const h = Math.hypot(x, z), k = h > raio ? raio / h : 1; return [x * k, y, z * k]; };
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26 + o.id, alto = topo * (0.55 + sorte() * 0.5), d = raio * 0.5;
      poe(no(pedraPresa(i % 2 ? 'penhasco2' : 'penhasco3', o, [Math.sin(a) * d, -1.5, Math.cos(a) * d], [raio * 1.9, alto, raio * 1.3], a, dentro), o, chao), o.x, o.z);
    }
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4 + o.id, alto = i < 3 ? 2 + sorte() * 2 : 3 + sorte() * 3, d = raio * (1.1 + sorte() * 0.5);
      poe(no(pedraPresa(i % 2 ? 'bloco1' : 'bloco2', o, [Math.sin(a) * raio * 0.45, i < 3 ? -0.6 : topo - 6 + (i - 3) * 1.7, Math.cos(a) * raio * 0.45], [d, alto, d], a, dentro), o, chao), o.x, o.z);
    }
    // torre de ferro torta cravada no alto, com antena e cabos
    const alta = o.raio * 1.1, ponta = [1.6, topo + 17, -0.8];
    of.lote(metal, no(juntar([
      trelica([0, topo - 3, 0], ponta, alta, '#6a3c22', 0.22, alta * 1.4),
      caixa(alta * 1.9, 0.18, alta * 1.9, '#4a3426', { x: 0.7, y: topo + 7, z: -0.3, rz: 0.08, ...ferr }),
      barra(ponta, [ponta[0] + 0.3, ponta[1] + 5, ponta[2]], 0.14, '#2a241e'), barra(ponta, [ponta[0] - 3, ponta[1] - 1.5, ponta[2] + 2], 0.16, '#4a3426'),
      tubo(1.3, 0.2, 0.5, '#8a8880', { x: ponta[0] - 1.1, y: ponta[1] - 3, z: ponta[2] + 0.4, ry: 0.5, rz: 0.3, ...placas }),
      ...[[1, 1], [-1, 0.4], [0.2, -1]].map(([x, z]) => barra([ponta[0], ponta[1] - 2, ponta[2]], [x * o.raio, topo - 1.5, z * o.raio], 0.05, '#171412')),
    ]), o, chao), o.x, o.z);
    of.halo(...local(o, ponta[0], chao + ponta[1] + 5, ponta[2]), new THREE.Color(0.9, 0.06, 0.02), 7);
    const r = o.raio + 0.44, l = [];
    // sucata amarrada: cintas, chapas, pneus e uma viga encostada
    for (const y of [2.2, 3.1, 8.4]) l.push(peca(new THREE.CylinderGeometry(r, r, 0.35, 10, 1, true), '#4a3426', { y, ...ferr, rz: Math.sin(y + o.id) * 0.04 }));
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4 + o.id, y = 1.2 + (i % 4) * 2.1;
      l.push(caixa(0.14, 1.7 + (i % 3) * 0.5, 1.2, ['#7a3f24', '#8a8578', '#a57a28'][i % 3], { x: Math.cos(a) * r, z: Math.sin(a) * r, y, ry: -a, rx: Math.sin(a * 5) * 0.3, ...ond }));
    }
    l.push(barra([r * 0.7, 0, r * 0.7], [-r * 0.2, 11, r], 0.45, '#6a3a22', ferr), roda(0, 0.5, 0, Math.PI / 2, o.raio * 0.85), roda(0.1, 1.2, 0.1, 1.45, o.raio * 0.78));
    of.lote(metal, no(juntar(l), o, chao), o.x, o.z);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4;
      const w = local(o, Math.cos(a) * (r + 0.1), chao + 5, Math.sin(a) * (r + 0.1));
      of.lote(brilha, pintar(new THREE.BoxGeometry(0.34, 0.6, 0.34).translate(...w), new THREE.Color(...AMBAR)), o.x, o.z);
      of.halo(...w, new THREE.Color(0.5, 0.25, 0.03), 5);
    }
  }
  // fuselagem de cargueiro atravessada e meio enterrada: o bico fica do lado livre
  function muro(o) {
    const s = Math.sign(o.lado), comp = o.meioLarg * 2, ponta = -s * (o.meioLarg - 3);
    const corpo = juntar([...casco(2.2, comp - 3, 10, Math.max(3, Math.round(comp / 5)), o.id, 0.82), tubo(1.9, 1.9, comp - 3.2, '#241c16', { ...ferr }, 8)]);
    corpo.rotateY(Math.PI / 2).scale(0.82, 1, 1).translate(0, 1.55, s * 1.5);
    of.lote(metal, no(corpo, o), o.x, o.z);
    const l = [
      // bico amassado, com a cabine sem vidro
      tubo(1.25, 1.85, 2, '#8a8578', { y: 1.5, z: ponta - s, ry: s * Math.PI / 2, ...placas }), tubo(0.45, 1.25, 1.2, '#6e4632', { y: 1.4, z: ponta - s * 2.55, ry: s * Math.PI / 2, ...ferr }),
      caixa(2.9, 0.5, 1.1, '#0d1216', { y: 2.75, z: ponta - s * 0.7, rx: -s * 0.3, pintura: 0.95 }),
      // cintas e o toco da asa, que sobe torto
      ...[0.18, 0.47, 0.76].map((t) => tubo(2.27, 2.27, 0.4, '#54362a', { y: 1.55, z: s * (t * comp - o.meioLarg), ry: Math.PI / 2, sz: 0.82, ...ferr }, 10)),
      caixa(3.4, 0.22, 2.8, '#77706a', { y: 3.75, z: s * 3, rx: s * 0.05, rz: 0.04, ...placas }), caixa(0.2, 0.9, 1.9, '#6e4632', { x: 0.4, y: 3.7, z: s * 3.6, rz: 0.55, ...ferr }),
      roda(-1.6, 0.35, ponta + s * 1.5, 0.3, 0.9),
    ];
    for (let z = 4; z < comp - 5; z += 1.5) if (ruido(z * 2.3, o.id) > 0.3) l.push(caixa(0.12, 0.45, 0.7, '#0b0f12', { x: -1.79, y: 2.15, z: s * (z - o.meioLarg), pintura: 0.95 }));
    of.lote(metal, no(juntar(l), o), o.x, o.z);
    // a rocha e o entulho que o seguraram, dentro da caixa de colisão
    const cabeNela = (x, y, z) => [prender(x, -o.meioComp - 0.4, o.meioComp + 0.4), Math.min(y, o.y1 - o.y), prender(z, -o.meioLarg, o.meioLarg)];
    for (let i = 0; i < 9; i++) {
      const z = s * (i / 8 - 0.45) * comp * 0.95;
      poe(no(pedraPresa(i % 2 ? 'bloco1' : 'bloco2', o, [i % 2 ? 1.1 : -1.1, -0.5, z], [2.6, 1.5 + (i % 3) * 0.6, 3.6], i * 1.9 + o.id, cabeNela), o), o.x, o.z);
    }
  }
  // viga de treliça com tubo, saindo da parede
  function viga(o) {
    const s = Math.sign(o.lado), meio = o.y0 - o.y + 1.3, de = -s * o.meioLarg, ate = s * (o.meioLarg + 5);
    of.lote(metal, no(juntar([
      trelica([0, meio, de], [0, meio, ate], 2.3, '#8a4a28', 0.34, 2.6),
      tubo(0.72, 0.72, o.meioLarg * 2 + 4, '#6e665c', { y: meio - 0.2, z: s * 2, ry: Math.PI / 2, ...ferr }),
      caixa(2.7, 2.7, 0.35, '#3c2c20', { y: meio, z: de + s * 0.2, ...ferr }), caixa(2.7, 0.18, o.meioLarg * 0.9, '#54402c', { y: meio + 1.3, z: s * o.meioLarg * 0.3, ...ond }),
      barra([0, meio - 1, de + s * 2.5], [0.4, meio - 1.25, de + s * 7], 0.12, '#222'),
    ]), o), o.x, o.z);
    // o apoio do lado da parede, calçado de pedra
    const w = local(o, 0, 0, s * (o.meioLarg + 3)), y = solo(w[0], w[2]);
    of.lote(metal, trelica([w[0], y - 3, w[2]], [w[0], o.y1 + 0.3, w[2]], 2, '#6a3c22', 0.36), o.x, o.z);
    for (let i = 0; i < 4; i++) {
      const d = 2 + sorte() * 2.6, q = local(o, (sorte() - 0.5) * 5, 0, s * (o.meioLarg + 4 + sorte() * 2.5)), nome = i % 2 ? 'bloco1' : 'bloco2';
      const m = encaixar(nome, { x: q[0], y: solo(q[0], q[2]) - 0.3, z: q[2], ry: sorte() * 6.3, sx: d / medida[nome].l, sy: d / medida[nome].l, sz: d / medida[nome].l });
      if (m) noParedao(nome, m, variar(), { ate: [26, 90], some: 280 });
    }
  }

  const junta = (g, x, y, z, ry = 0, rx = 0, rz = 0, s = 1, op = {}, mat = metal) => of.lote(mat, g.clone().applyMatrix4(matriz(x, y, z, ry, rx, rz, s)), x, z, op);
  // onde o paredão tem de abrir lugar: {x, z, r, alvo (recuo da parede), alto (fração da altura)}
  const reservas = [];
  const reserva = (x, z) => reservas.find((r) => (x - r.x) ** 2 + (z - r.z) ** 2 < r.r * r.r);
  function decorar() {
    // ---------- sucata grande ----------
    const formas = carcacas();
    let vez = 0;
    aoLongo(p, sorte, 140, [2.6, 4.5], 2.4, (q, lado, k, m) => {
      if (sorte() < 0.25 || !cabe(p, q, q.dx, q.dz, 8)) return;
      const i = vez++ % formas.length;
      // deitada ao longo da pista e encostada no pé do paredão: a metade de trás fica enterrada
      // na altura do chão da pista, não na do paredão onde encosta: assim não fica pendurada
      const pe = p.ponto(k, m, lado * (p.ponto(k, m).larga - 1));
      reservas.push({ x: q.x, z: q.z, r: 15, alvo: 6.5, alto: 1 });
      const lixo = [['pneu', 1.9, 3], ['tambor', 1.3, 3], ['pneu', 1.6, 2]];
      for (const [nome, esc, n] of lixo) for (let j = 0; j < n; j++) entulho(nome, q.x + q.dx * (sorte() - 0.5) * 17 + (sorte() - 0.5) * 3, q.z + q.dz * (sorte() - 0.5) * 17 + (sorte() - 0.5) * 3, esc);
      junta(formas[i], q.x, p.chao(pe.x, pe.z) - 0.3, q.z, rumo(q.dx, q.dz) + (sorte() - 0.5) * 0.4 + (lado > 0 ? Math.PI : 0), 0, (sorte() - 0.5) * 0.12, 0.85 + sorte() * 0.3, { alcance: 200, regiao: 380 });
    }, null);
    formas.forEach((g) => g.dispose());
    const grande = cargueiro();
    p.fitas.forEach((f, k) => {
      if (k) return;
      let lado = 1;
      for (let m = 260; m < f.comprimento; m += 430) {
        lado = -lado;
        for (const d of [30, 24, 18]) {
          const meia = p.ponto(0, m).larga, q = p.ponto(0, m, lado * (meia + d));
          if (p.parede(q.x, q.z) < d - 5) continue;
          reservas.push({ x: q.x, z: q.z, r: 36, alvo: -0.35, alto: 0.4 });
          of.copia('cargueiro', grande, metal, { x: q.x, y: solo(q.x, q.z) - 1, z: q.z, ry: rumo(q.dx, q.dz) + lado * 0.45, rz: 0.14, rx: -lado * 0.22 }, { alcance: 620 });
          break;
        }
      }
    });
    // ---------- postes e cabos ----------
    const poste = juntar([
      barra([0, -1.5, 0], [0, 11, 0], 0.34, '#2e241c', fosco), 
      caixa(0.2, 0.18, 3.4, '#2e241c', { y: 10.2, ...fosco }), caixa(0.18, 0.16, 2.2, '#2e241c', { y: 9.2, ...fosco }),
      ...[-1.5, 1.5].map((z) => tubo(0.14, 0.18, 0.4, '#19c3d8', { y: 10.45, z, rz: Math.PI / 2 }, 5)),
      tubo(0.4, 0.4, 1.1, '#5a5a54', { x: 0.42, y: 8.2, rz: Math.PI / 2, ...ferr }, 9), caixa(0.3, 0.8, 0.5, '#4a5248', { x: 0.25, y: 3.4, ...ferr }),
      barra([0, 8.6, 0], [0, -0.6, 3.2], 0.04, '#1c1814'),
    ]);
    let lado = 1;
    p.fitas.forEach((f, k) => {
      let antes = null;
      lado = -lado;
      for (let m = 20; m < f.comprimento; m += 68) {
        const q = { ...p.ponto(k, m, lado * (p.ponto(k, m).larga + 1.1)) };
        if (p.parede(q.x, q.z) < 0.5 || sorte() < 0.07) { antes = null; continue; }
        const y = solo(q.x, q.z), rz = (sorte() - 0.5) * 0.22;
        junta(poste, q.x, y, q.z, rumo(q.dx, q.dz), rz, 0, 1, { alcance: 200, regiao: 380 });
        const topo = [q.x, y + 10.4, q.z];
        if (antes && Math.hypot(antes[0] - q.x, antes[2] - q.z) < 100) {
          const meio = [(antes[0] + topo[0]) / 2, (antes[1] + topo[1]) / 2 - 2.2, (antes[2] + topo[2]) / 2];
          of.lote(metal, juntar([barra(antes, meio, 0.07, '#171412'), barra(meio, topo, 0.07, '#171412')]), q.x, q.z, { detalhe: 1, alcance: 280 });
        }
        antes = topo;
      }
    });
    // balizas tortas na beira: passam rápido e desenham a curva
    const baliza = juntar([tubo(0.14, 0.18, 2.4, '#6a3c22', { y: 1, rz: Math.PI / 2, ...ferr }, 6), caixa(0.55, 0.5, 0.55, '#3a302a', { y: 2.2 })]);
    const olho = pintar(new THREE.BoxGeometry(0.62, 0.22, 0.62).translate(0, 2.25, 0).toNonIndexed(), new THREE.Color(...AMBAR));
    p.fitas.forEach((f, k) => {
      for (let m = 6; m < f.comprimento; m += 52) for (const s of [-1, 1]) {
        const q = p.ponto(k, m, s * (p.ponto(k, m).larga + 0.9));
        const b = p.parede(q.x, q.z);
        if (b < 0.4 || p.abismoEm(k, m, 4)) continue;
        const o = { x: q.x, y: p.chao(q.x, q.z) - 0.2, z: q.z, ry: rumo(q.dx, q.dz), rx: Math.sin(m * 3.1) * 0.12 };
        junta(baliza, o.x, o.y, o.z, o.ry, o.rx, 0, 1, { alcance: 200, regiao: 380 });
        junta(olho, o.x, o.y, o.z, o.ry, o.rx, 0, 1, {}, brilha);
      }
    });
    vestir();
  }

  // um objeto largado no chão: pneu deitado ou em pé, tambor em pé ou tombado
  function entulho(nome, x, z, escala) {
    if (p.parede(x, z) < 0.2) return;
    const s = escala * (0.8 + sorte() * 0.4), deitado = sorte() < (nome === 'pneu' ? 0.7 : 0.35), m = medida[nome];
    const y = solo(x, z) + (deitado ? s * m.p * 0.45 : -0.08);
    noMiudo(nome, matriz(x, y, z, sorte() * 6.3, deitado ? Math.PI / 2 : (sorte() - 0.5) * 0.2, (sorte() - 0.5) * 0.3, s), variar(0.25), { ate: [0, 30], some: 120 });
  }

  // o paredão, o pé dele, o alto e o fundo
  function vestir() {
    for (const c of [...p.oficinas, p.ponto(0, p.largada)]) reservas.push({ x: c.x, z: c.z, r: (c.larga ?? 25) + 6, alvo: 3, alto: 1 });
    // a boca dos atalhos fica livre: é onde as placas moram
    const naBoca = (k, m, lado) => k === 0 && p.fitas.some((f, i) => i && lado === (f.lado || 1) && m > f.sai - 25 && m < f.sai + 120);
    // pé da parede num ponto da fita, com o rumo para fora; null onde não há parede
    const pe = (k, m, lado) => {
      if (p.abismoEm(k, m, 8)) return null;
      const q = { ...p.ponto(k, m, lado * p.ponto(k, m).larga) };
      let [gx, gz] = grad(q.x, q.z);
      if (gx * gx + gz * gz < 0.5) { gx = -q.dz * lado; gz = q.dx * lado; }
      if (p.parede(q.x + gx * 8, q.z + gz * 8) < 3) return null;
      return { x: q.x, z: q.z, dx: q.dx, dz: q.dz, gx, gz, y: p.chao(q.x, q.z), frente: Math.atan2(-gx, -gz) };
    };
    function penhasco(nome, q, recuo, y, comp, alto, fundo, alvo, giro = 0.3) {
      const md = medida[nome];
      const m = encaixar(nome, { x: q.x + q.gx * recuo, y, z: q.z + q.gz * recuo, ry: q.frente + (sorte() - 0.5) * giro, rz: (sorte() - 0.5) * 0.08, sx: comp / md.l, sy: alto / md.a, sz: fundo / md.p }, alvo);
      if (m) noParedao(nome, m, variar(0.13), { ate: [26, 90], some: 300 });
    }
    p.fitas.forEach((f, k) => {
      for (const lado of [-1, 1]) {
        // o paredão: peças que se sobrepõem, e uma segunda fiada por cima onde o barranco é alto
        for (let m = sorte() * 10; m < f.comprimento;) {
          const nome = ['penhasco1', 'penhasco1', 'penhasco2', 'penhasco3'][Math.floor(sorte() * 4)];
          const comp = nome === 'penhasco1' ? 28 + sorte() * 12 : 17 + sorte() * 8;
          const onde = m + comp * 0.4;
          m += comp * 0.76;
          if (onde > f.comprimento || naBoca(k, onde, lado)) continue;
          const q = pe(k, onde, lado);
          if (!q) continue;
          const r = reserva(q.x, q.z);
          const sobe = prender(p.chao(q.x + q.gx * 11, q.z + q.gz * 11) - q.y, 4, 34) * (0.72 + sorte() * 0.6) * (r?.alto ?? 1);
          const baixo = Math.min(sobe + 1, 8 + sorte() * 6), fundo = prender(baixo * 0.55, 3.5, 7.5);
          penhasco(nome, q, fundo * 0.45, q.y - 1 - baixo * 0.14, comp, baixo * 1.14 + 1, fundo, r?.alvo ?? -0.35);
          if (sobe > 18) penhasco(sorte() < 0.5 ? 'penhasco2' : 'penhasco3', q, fundo * 0.9 + 1.5 + (r?.alvo > 0 ? r.alvo : 0), q.y + baixo * 0.55, comp * (0.6 + sorte() * 0.3), sobe - baixo * 0.4, fundo, -0.35, 0.8);
        }
        // blocos tombados no pé
        for (let m = sorte() * 6; m < f.comprimento; m += 10 + sorte() * 13) {
          const q = pe(k, m, lado);
          if (!q) continue;
          const r = reserva(q.x, q.z), tam = 0.7 + sorte() ** 2.4 * (naBoca(k, m, lado) || r ? 0.8 : 4);
          const nome = sorte() < 0.55 ? 'bloco1' : sorte() < 0.6 ? 'bloco2' : 'penhasco3', e = tam / medida[nome].l, d = sorte() * 2.4 + (r && r.alvo > 0 ? r.alvo : 0);
          const x = q.x + q.gx * d, z = q.z + q.gz * d;
          const mt = encaixar(nome, { x, y: solo(x, z) - tam * 0.12, z, ry: nome === 'penhasco3' ? q.frente + (sorte() - 0.5) : sorte() * 6.3, rx: (sorte() - 0.5) * 0.4, rz: (sorte() - 0.5) * 0.4, sx: e, sy: e * (0.8 + sorte() * 0.6), sz: e });
          if (mt) noParedao(nome, mt, variar(), { ate: [0, 55], some: tam < 1.6 ? 90 : 240, ralo: tam < 2 });
        }
        // madeira seca e mato ralo
        for (let m = sorte() * 20; m < f.comprimento; m += 14 + sorte() * 26) {
          const q = pe(k, m, lado);
          if (!q || reserva(q.x, q.z)) continue;
          const d = 0.8 + sorte() * 1.6, x = q.x + q.gx * d, z = q.z + q.gz * d;
          if (p.parede(x, z) < 0.6) continue;
          const caido = sorte() < 0.4, e = 1.3 + sorte() * 1.7;
          noMiudo('tronco', matriz(x, solo(x, z) + (caido ? 0.15 * e : -0.15), z, sorte() * 6.3, caido ? Math.PI / 2 - 0.08 : (sorte() - 0.5) * 0.35, (sorte() - 0.5) * 0.3, e), variar(0.2), { ate: [0, 40], some: 190 });
          for (let j = 0; j < 2; j++) {
            const gx = x + (sorte() - 0.5) * 5, gz = z + (sorte() - 0.5) * 5, s = 1.4 + sorte() * 2.6;
            if (p.parede(gx, gz) > 0.3) noMiudo('galho', matriz(gx, solo(gx, gz) - 0.1 * s, gz, sorte() * 6.3, (sorte() - 0.5) * 1.4, (sorte() - 0.5) * 1.4, s), variar(0.2), { ate: [0, 30], some: 80, ralo: true });
          }
        }
        // a crista: blocos grandes no alto, que recortam o céu
        for (let m = sorte() * 30; m < f.comprimento; m += 26 + sorte() * 30) {
          const q = pe(k, m, lado);
          if (!q) continue;
          const d = 12 + sorte() * 15, x = q.x + q.gx * d, z = q.z + q.gz * d;
          if (reserva(x, z) || naBoca(k, m, lado)) continue;
          const nome = ['penhasco2', 'penhasco3', 'penhasco1', 'bloco1'][Math.floor(sorte() * 4)], tam = 6 + sorte() ** 2 * 13, e = tam / medida[nome].l;
          if (p.parede(x, z) < tam * 0.65 + 2) continue;
          noParedao(nome, matriz(x, solo(x, z) - tam * 0.12, z, nome === 'bloco1' ? sorte() * 6.3 : q.frente + (sorte() - 0.5) * 0.9, (sorte() - 0.5) * 0.25, (sorte() - 0.5) * 0.25, e, e * (nome === 'penhasco1' ? 1.6 : 0.8 + sorte() * 0.8), e), variar(0.13), { ate: [0, 90], some: 360 });
        }
      }
    });
    // mesas ao fundo: a camada de trás do horizonte
    const fimX = p.x0 + (p.nx - 1) * 4, fimZ = p.z0 + (p.nz - 1) * 4;
    for (let z = p.z0 - 200; z < fimZ + 200; z += 130) for (let x = p.x0 - 200; x < fimX + 200; x += 130) {
      const cx = x + (sorte() - 0.5) * 70, cz = z + (sorte() - 0.5) * 70, fora = cx < p.x0 || cx > fimX || cz < p.z0 || cz > fimZ;
      if (sorte() < 0.45 || (!fora && p.parede(cx, cz) < 62)) continue;
      const raio = 10 + sorte() * 20, alto = 16 + sorte() ** 1.5 * 34, y = p.chao(cx, cz) - 6;
      for (let i = 0; i < 2; i++) {
        const a = i * 2.2 + sorte() * 0.8, nome = i % 2 ? 'penhasco2' : 'penhasco3', md = medida[nome];
        longe.por(nome, matriz(cx + Math.sin(a) * raio * 0.6, y, cz + Math.cos(a) * raio * 0.6, a, 0, 0, raio * 2.6 / md.l, alto * (0.75 + sorte() * 0.35) / md.a, raio * 1.6 / md.p), variar(0.12), { ate: [0, 0] });
      }
    }
    // mato seco na beira
    const tufo = juntar([0, 1, 2].map((i) => pintar(cartao(1.8, 1.1, [105, 890, 245, 975]).rotateY(i * 1.05))));
    aoLongo(p, sorte, 11, [0.4, 2.4], 0.4, (q) => {
      if (ruido(q.x / 23, q.z / 23) < 0.45) return;
      of.copia('tufo', tufo, mato, { x: q.x, y: solo(q.x, q.z) - 0.05, z: q.z, ry: sorte() * 6.3, s: 0.8 + sorte() * 1.2 }, { detalhe: 1, alcance: 120, regiao: 520 });
    });
  }
  return { pilar, muro, viga, decorar };
}
