// Palco 3D: renderizador, céu e luz de cada bioma, texturas, o material de chapa, e a câmera de perseguição.
import * as THREE from '../../vendor/three/three.module.js';
import { mergeGeometries } from '../../vendor/three/BufferGeometryUtils.js';
import { AR } from './ar.js';
import { criarPos } from './pos.js';

export { THREE };

// ---------- texturas ----------
const carregador = new THREE.TextureLoader();
const texturas = new Map();
const vindo = new Set();
// textura('deserto/chao_d', { cor: true }): a mesma imagem é carregada uma vez só
export function textura(nome, { cor = false, repete = true, nitida = 4 } = {}) {
  if (texturas.has(nome)) return texturas.get(nome);
  let pronta;
  const espera = new Promise((ok) => { pronta = ok; });
  vindo.add(espera);
  const fim = () => { vindo.delete(espera); pronta(); };
  const t = carregador.load(new URL(`../../arte/${nome}.webp`, import.meta.url).href, fim, undefined, fim);
  if (cor) t.colorSpace = THREE.SRGBColorSpace;
  if (repete) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = nitida;
  texturas.set(nome, t);
  return t;
}
// larga da memória as imagens de um bioma que saiu de cena
export function soltarTexturas(bioma) { for (const [n, t] of texturas) if (n.startsWith(`${bioma}/`)) { t.dispose(); texturas.delete(n); } }
export const tudoCarregado = async () => { while (vindo.size) await Promise.all(vindo); };

// ---------- formas de metal ----------
// Atlas de metais (arte/nave/metal_*): 8 ladrilhos. `pintura` diz quanto da cor cobre o metal nu dos três primeiros.
export const METAL = { xadrez: 0, placas: 1, ondulado: 2, ferrugem: 3, telha: 4, pintado: 5, rebitado: 6, gasto: 7, luz: 8, vidro: 9 };
// peça pronta para o material de metal: cor, ladrilho e uv em metros (projeção de caixa), já posicionada
export function peca(geometria, cor, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, metal = METAL.pintado, pintura = 0.6, fuligem = 0, escala = 1.6, liso = false } = {}) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
  const g = geometria.index ? geometria.toNonIndexed() : geometria.clone();
  if (!liso) g.computeVertexNormals();
  g.applyMatrix4(m);
  if (sx * sy * sz < 0) virar(g);
  const p = g.attributes.position, n = p.count, c = new THREE.Color(cor);
  const uv = new Float32Array(n * 2), cores = new Float32Array(n * 3), estado = new Float32Array(n * 3);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
  const du = Math.abs(Math.sin(x * 12.9 + z * 7.1 + y * 3.3)), dv = Math.abs(Math.sin(x * 4.7 + z * 9.2 + metal));
  for (let i = 0; i < n; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); d.fromBufferAttribute(p, i + 2).sub(a);
    b.cross(d);
    const [ax, ay, az] = [Math.abs(b.x), Math.abs(b.y), Math.abs(b.z)];
    for (let k = i; k < i + 3; k++) {
      const [u, v] = ay >= ax && ay >= az ? [p.getX(k), p.getZ(k)] : az >= ax ? [p.getX(k), p.getY(k)] : [p.getZ(k), p.getY(k)];
      uv[k * 2] = u / escala + du; uv[k * 2 + 1] = v / escala + dv;
      c.toArray(cores, k * 3);
      estado[k * 3] = metal; estado[k * 3 + 1] = pintura; estado[k * 3 + 2] = fuligem;
    }
  }
  for (const nome of Object.keys(g.attributes)) if (nome !== 'position' && nome !== 'normal') g.deleteAttribute(nome);
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(cores, 3));
  g.setAttribute('estado', new THREE.BufferAttribute(estado, 3));
  return g;
}
function virar(g) {
  for (const at of Object.values(g.attributes)) for (let i = 0; i < at.count; i += 3) for (let e = 0; e < at.itemSize; e++) {
    const k = at.getComponent(i + 1, e); at.setComponent(i + 1, e, at.getComponent(i + 2, e)); at.setComponent(i + 2, e, k);
  }
  return g;
}
export const juntar = (pecas) => mergeGeometries(pecas);
export const caixa = (l, a, p, cor, pos) => peca(new THREE.BoxGeometry(l, a, p), cor, pos);
export const tubo = (r1, r2, comp, cor, pos = {}, lados = 14) => peca(new THREE.CylinderGeometry(r1, r2, comp, lados).rotateZ(-Math.PI / 2), cor, { liso: true, ...pos }); // deitado em x, r1 na frente

// O metal: um material só para nave, chapa, arma e ferro do cenário. A tinta cobre onde a imagem diz que há tinta.
// `calor` (uniforme) acende a borda queimada das chapas; em malha instanciada, `estado` e cor vêm por instância.
export function criarMetal({ calor = false, instancia = false, ...resto } = {}) {
  const m = new THREE.MeshStandardMaterial({
    map: textura('nave/metal_d', { cor: true }), normalMap: textura('nave/metal_n'), metalnessMap: textura('nave/metal_m'), roughnessMap: textura('nave/metal_m'),
    vertexColors: true, metalness: 1, roughness: 1, normalScale: new THREE.Vector2(0.9, 0.9), envMapIntensity: 1, ...resto,
  });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 estado;\nvarying vec3 vEstado;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEstado = estado;');
    // chapa solta: cada uma recorta um pedaço diferente do metal, na escala certa
    if (instancia) s.vertexShader = s.vertexShader.replace('attribute vec3 estado;', 'attribute vec3 estado;\nattribute vec4 recorte;').replace('vEstado = estado;', 'vEstado = estado;\nvMapUv = uv * recorte.zw + recorte.xy;\nvNormalMapUv = vMapUv;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vEstado;
vec2 cela(vec2 q, float l) { return (vec2(mod(l, 4.), 1. - floor(l / 4.)) + 0.012 + fract(q) * 0.976) / vec2(4., 2.); }`)
      .replace('#include <map_fragment>', `
float lad = floor(vEstado.x + 0.5);
vec2 q = vMapUv, uvA = cela(q, lad), gx = dFdx(q) * vec2(0.244, 0.488), gy = dFdy(q) * vec2(0.244, 0.488);
vec3 chapa = textureGrad(map, uvA, gx, gy).rgb;
vec3 dadosM = textureGrad(metalnessMap, uvA, gx, gy).rgb;
float claro = dot(chapa, vec3(0.3, 0.59, 0.11));
float media = lad < 0.5 ? 0.075 : lad < 1.5 ? 0.115 : lad < 2.5 ? 0.24 : lad < 5.5 ? 0.075 : 0.05;
float nu = lad < 2.5 ? 1. : 0.;
float tinta = nu > 0.5 ? vEstado.y : smoothstep(0.35, 0.75, dadosM.r) * step(4.5, lad) * step(lad, 6.5);
vec3 pintada = vColor.rgb * clamp(0.35 + 0.65 * claro / media, 0.25, 1.4);
if (nu < 0.5 && tinta > 0.) {
  // tinta velha: desbota em manchas largas e lasca até a ferrugem
  vec2 q2 = q * 0.61 + 0.37;
  vec3 gasta = textureGrad(map, cela(q2, 7.), gx * 0.61, gy * 0.61).rgb;
  float lasca = smoothstep(0.02, 0.16, gasta.r - gasta.b);
  pintada = mix(pintada, vec3(dot(pintada, vec3(0.333))), 0.22) * (0.55 + 0.5 * smoothstep(0.02, 0.3, gasta.g));
  tinta *= 1. - lasca * 0.8;
  chapa = mix(chapa, gasta, lasca);
}
diffuseColor.rgb = mix(chapa, pintada, tinta);
float suja = clamp(vEstado.z, 0., 1.);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.016, 0.014, 0.012), suja * (0.55 + 0.4 * (1. - claro)));
bool luz = lad > 7.5 && lad < 8.5, vidro = lad > 8.5;
if (luz) diffuseColor.rgb = vec3(0.01);
if (vidro) diffuseColor.rgb = vec3(0.012, 0.016, 0.02);`)
      .replace('#include <color_fragment>', '')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mix(dadosM.g * (nu > 0.5 ? 0.78 : 1.), 0.9, suja * 0.7), 0.22, 1.);\nif (vidro) roughnessFactor = 0.08;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(nu > 0.5 ? max(dadosM.b, 0.82) : dadosM.b, 0.1, suja * 0.7);\nif (vidro) metalnessFactor = 0.75;')
      .replace('#include <normal_fragment_maps>', 'vec3 mapN = textureGrad(normalMap, uvA, gx, gy).xyz * 2. - 1.;\nmapN.xy *= normalScale;\nif (!luz && !vidro) normal = normalize(tbn * mapN);')
      .replace('#include <emissivemap_fragment>', 'if (luz) totalEmissiveRadiance += vColor.rgb * (1. + vEstado.y * 6.);\n#include <emissivemap_fragment>');
    if (calor) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(3., 0.7, 0.1) * max(0., vEstado.z - 1.) * (0.4 + claro * 4.);');
  };
  m.customProgramCacheKey = () => `metal${calor}${instancia}`;
  return m;
}
let metal = null;
export const METAL_COMUM = () => (metal ??= criarMetal());

// ---------- luz de cada bioma ----------
// `sol`: direção de onde vem a luz (no deserto, onde o sol está na foto do céu)
// `ar`: névoa (ar.js). `filme`: exposição, faixa do olho [alvo, mín, máx], curva e cor (pos.js)
export const AMBIENTES = {
  deserto: {
    sol: [0.76, 0.4, 0.51], corSol: '#ffc48a', forca: 7, ceu: '#8fb2dc', terra: '#a87c56', hemi: 0.3, env: 0.6, nevoa: '#bba388', denso: 0.002, fundo: 1.2,
    ar: { contraSol: '#ffe2c0', forca: 1, afina: 0.016, chao: 0 },
    filme: { exposicao: 1, faixa: [0.19, 0.6, 1.3], brilho: 0.09, contraste: 1.24, saturacao: 1.02, sombras: '#eaf0ff', luzes: '#fff3e2', corRaios: '#7a5c3c' },
  },
  floresta: {
    sol: [0.35, 0.62, -0.7], corSol: '#ffe6b8', forca: 11, ceu: '#b4cce0', terra: '#4c462a', hemi: 0.7, env: 0.62, nevoa: '#84949a', denso: 0.0036, fundo: 0,
    ar: { contraSol: '#efe9da', forca: 0.7, afina: 0.04, chao: 0 },
    filme: { exposicao: 1.08, faixa: [0.17, 0.62, 1.8], brilho: 0.09, contraste: 1.28, saturacao: 1.06, sombras: '#e8f0fa', luzes: '#fffaf2', corRaios: '#8a8068' },
  },
  caverna: {
    sol: [-0.3, 0.9, 0.3], corSol: '#8fb4c8', forca: 1.5, ceu: '#6a8c9c', terra: '#5a3420', hemi: 0.85, env: 0.55, nevoa: '#162026', denso: 0.004, fundo: 0,
    ar: { contraSol: '#2a4450', forca: 0.4, afina: 0.02, chao: 0 },
    filme: { exposicao: 1.7, faixa: [0.12, 0.7, 1.6], brilho: 0.1, contraste: 1.16, saturacao: 1.1, sombras: '#e8f2ff', luzes: '#fff4e6' },
  },
};
const NIVEIS = [
  { densidade: 0.85, sombra: 0, camera: { amostras: 0, oclusao: 0, borrao: 0, raios: 0 } },
  { densidade: 1.35, sombra: 1024, camera: { amostras: 4, oclusao: 7, borrao: 1, raios: 1 } },
  { densidade: 1.75, sombra: 2048, camera: { amostras: 4, oclusao: 14, borrao: 1, raios: 1 } },
];

export function criarPalco(canvas) {
  const renderizador = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, powerPreference: 'high-performance' });
  renderizador.toneMapping = THREE.NoToneMapping; // a curva de filme é da câmera (pos.js)
  renderizador.info.autoReset = false;
  const pos = criarPos(renderizador);
  renderizador.shadowMap.enabled = true;
  renderizador.shadowMap.type = THREE.PCFShadowMap;
  const cena = new THREE.Scene();
  cena.fog = new THREE.FogExp2('#b9a388', 0.003);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.4, 1200);
  const hemisferio = new THREE.HemisphereLight('#fff', '#a07850', 0.3);
  const sol = new THREE.DirectionalLight('#fff', 3);
  sol.castShadow = true;
  sol.shadow.camera.near = 1; sol.shadow.camera.far = 170;
  sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.06;
  cena.add(hemisferio, sol, sol.target);

  let nivel = matchMedia?.('(pointer: coarse)').matches ? 1 : 2;
  let largura = 1, alturaTela = 1, densidade = 1, quadros = 0, lentas = 0, soma = 0, semGanho = 0, descanso = 0, longo = false, melhor = null, parado = false, bioma = '', mapaCeu = null, vez = 0;
  const dirSol = new THREE.Vector3(0.7, 0.5, 0.5).normalize();
  const trocas = new Set();
  function usarNivel(n) {
    nivel = n;
    densidade = Math.min(devicePixelRatio || 1, NIVEIS[n].densidade);
    const s = NIVEIS[n].sombra;
    // desligar a luz com sombra recompilaria todos os materiais no meio da corrida: no nível simples ela só para de escurecer
    sol.shadow.autoUpdate = s > 0; sol.shadow.intensity = s ? 1 : 0;
    if (s && sol.shadow.mapSize.x !== s) { sol.shadow.mapSize.set(s, s); sol.shadow.map?.dispose(); sol.shadow.map = null; }
    const m = n === 2 ? 48 : 34;
    Object.assign(sol.shadow.camera, { left: -m, right: m, top: m, bottom: -m }); sol.shadow.camera.updateProjectionMatrix();
    pos.usar(NIVEIS[n].camera);
    ajustar();
    for (const f of trocas) f(n);
  }

  // céu e mapa de reflexo saem da mesma foto
  function ambiente(qual) {
    if (qual === bioma) return;
    const antes = bioma;
    bioma = qual;
    const a = AMBIENTES[qual];
    dirSol.set(...a.sol).normalize();
    sol.color.set(a.corSol); sol.intensity = a.forca;
    hemisferio.color.set(a.ceu); hemisferio.groundColor.set(a.terra); hemisferio.intensity = a.hemi;
    pos.filme(a.filme);
    AR.set([...dirSol.toArray(), a.ar.afina, ...new THREE.Color(a.ar.contraSol).toArray(), a.ar.forca, a.ar.chao]);
    cena.fog.color.set(a.nevoa); cena.fog.density = a.denso;
    cena.background = new THREE.Color(a.nevoa);
    cena.environmentIntensity = a.env;
    if (antes) soltarTexturas(antes);
    const minha = ++vez;
    const t = textura(`${qual}/ceu`, { cor: true, repete: false });
    t.mapping = THREE.EquirectangularReflectionMapping;
    const por = () => {
      if (minha !== vez) return;
      const pm = new THREE.PMREMGenerator(renderizador);
      mapaCeu?.dispose();
      mapaCeu = pm.fromEquirectangular(t);
      pm.dispose();
      cena.environment = mapaCeu.texture;
      if (a.fundo) { cena.background = t; cena.backgroundIntensity = a.fundo; }
    };
    if (t.image?.complete) por(); else tudoCarregado().then(por);
  }
  // sem isto, voltar de uma perda da placa deixaria o metal sem reflexo
  canvas.addEventListener('webglcontextrestored', () => { const b = bioma; bioma = ''; mapaCeu = null; setTimeout(() => ambiente(b), 0); });

  const estado = { tremor: 0, abre: 0, giro: 0.9, onde: new THREE.Vector3(), rumo: 0, rola: 0, lado: 0, novo: true, bateu: 0 };
  function ajustar() {
    const { clientWidth: l, clientHeight: a } = canvas;
    if (!l || !a) return;
    largura = l; alturaTela = a; // ler do documento a cada etiqueta obrigaria o navegador a refazer a página
    renderizador.setPixelRatio(densidade);
    renderizador.setSize(l, a, false);
    pos.medir(Math.floor(l * densidade), Math.floor(a * densidade));
    camera.aspect = l / a;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(ajustar).observe(canvas);
  usarNivel(nivel);
  const abertura = (graus) => { if (Math.abs(camera.fov - graus) > 0.05) { camera.fov = graus; camera.updateProjectionMatrix(); } };
  const v = new THREE.Vector3();
  // a sombra acompanha a nave, andando de texel em texel para não tremer
  function seguirSol(x, y, z) {
    const passo = (sol.shadow.camera.right * 2) / sol.shadow.mapSize.x * 4;
    sol.target.position.set(Math.round(x / passo) * passo, Math.round(y / passo) * passo, Math.round(z / passo) * passo);
    sol.position.copy(sol.target.position).addScaledVector(dirSol, 85);
  }

  return {
    renderizador, parados: pos.parados,
    compilar() { pos.compilar(cena, camera); }, cena, camera, sol, dirSol, ambiente,
    get bioma() { return bioma; },
    get nivel() { return nivel; }, // 0 simples, 1 médio, 2 bonito
    set nivel(n) { usarNivel(n); },
    aoTrocarNivel(f) { trocas.add(f); return () => trocas.delete(f); },
    tremer(f) { if (Number.isFinite(f)) estado.tremor = Math.min(1.4, Math.max(estado.tremor, f)); },
    cortar() { estado.novo = true; pos.cortar(); estado.tremor = 0; },
    // garagem e chegada: gira em volta da nave. No retrato o painel fica embaixo, então a nave sobe na tela
    rodear(p, dt, { perto = 9.5, alto = 2.6, painel = false } = {}) {
      estado.giro += dt * 0.22;
      const retrato = camera.aspect < 1;
      const d = perto * (retrato ? 1.5 : 1);
      abertura(retrato ? 52 : 42);
      camera.position.set(p.x + Math.cos(estado.giro) * d, p.y + alto, p.z + Math.sin(estado.giro) * d);
      camera.up.set(0, 1, 0);
      camera.lookAt(p.x, p.y + 0.2, p.z);
      const { clientWidth: l, clientHeight: a } = canvas;
      if (painel) camera.setViewOffset(l, a, retrato ? 0 : -l * 0.2, retrato ? a * 0.27 : 0, l, a); else camera.clearViewOffset();
      seguirSol(p.x, p.y, p.z);
      estado.novo = true;
    },
    // atrás da nave, olhando adiante. A nave sai um pouco do meio da tela antes de a câmera ir junto: é o que faz
    // o desvio aparecer
    seguir(p, eixos, dt, { turbo = false, chao, teto, vl = 0 }) {
      if (camera.view?.enabled) camera.clearViewOffset();
      const retrato = camera.aspect < 1;
      const { f, r } = eixos;
      let rumo = Math.atan2(f[2], f[0]);
      if (estado.novo) { estado.rumo = rumo; estado.rola = estado.lado = 0; }
      let e = rumo - estado.rumo;
      e = Math.atan2(Math.sin(e), Math.cos(e));
      estado.rumo += e * (1 - Math.exp(-dt * 6.5));
      estado.rola += (Math.asin(Math.max(-1, Math.min(1, r[1]))) * 0.16 - estado.rola) * (1 - Math.exp(-dt * 6));
      estado.abre += ((turbo ? 1 : 0) - estado.abre) * (1 - Math.exp(-dt * 6));
      estado.lado += (Math.max(-2, Math.min(2, vl * 0.12)) - estado.lado) * (1 - Math.exp(-dt * 8));
      rumo = estado.rumo;
      const c = Math.cos(rumo), s = Math.sin(rumo);
      const atras = (retrato ? 12 : 9.6) + estado.abre * 1.6, alto = retrato ? 4.6 : 3.1;
      const px = p.x + s * estado.lado, pz = p.z - c * estado.lado;
      v.set(px - c * atras, p.y + alto, pz - s * atras);
      v.y = Math.max(v.y, chao(v.x, v.z) + 1.5);
      if (teto) v.y = Math.min(v.y, teto(v.x, v.z) - 1.5);
      if (estado.novo) estado.onde.copy(v);
      estado.onde.set(v.x, estado.onde.y + (v.y - estado.onde.y) * (1 - Math.exp(-dt * 8)), v.z);
      estado.novo = false;
      const treme = estado.tremor;
      estado.tremor *= Math.exp(-dt * 7);
      const t = performance.now() / 1000;
      camera.position.copy(estado.onde);
      camera.position.y += (Math.sin(t * 71) + Math.sin(t * 43)) * treme * 0.22;
      camera.position.x += (Math.sin(t * 57) + Math.sin(t * 37)) * treme * 0.22;
      camera.up.set(s * Math.sin(estado.rola), Math.cos(estado.rola), -c * Math.sin(estado.rola));
      camera.lookAt(px + c * 24, estado.onde.y - alto + (retrato ? -1 : 0.9), pz + s * 24);
      abertura((retrato ? 78 : 63) + estado.abre * 12);
      seguirSol(p.x + c * 16, p.y, p.z + s * 16);
    },
    // aparelho que não acompanha desce de nível e depois perde resolução; nunca perde fluidez
    medir(dt) {
      if (parado) return;
      if ((descanso -= dt) > 0) return;
      // engasgo solto não conta; quadro longo atrás de quadro longo é o aparelho pedindo ajuda
      const solto = dt > 0.09 && !longo; longo = dt > 0.09;
      if (solto) return;
      quadros++; soma += dt;
      if (soma < 1.2) return;
      const media = soma / quadros;
      quadros = soma = 0;
      if (media < 1 / 42) { lentas = 0; return; }
      if (++lentas < 2 && media < 0.05) return;
      lentas = 0;
      if (!melhor || media < melhor.media * 0.93) { melhor = { nivel, densidade, media }; semGanho = 0; } else semGanho++;
      descanso = 1; // a troca engasga: não medir isso
      // duas descidas à toa: quem segura é o aparelho (economia de energia a 30), não o desenho. Volta ao mais bonito dos que renderam
      const fundo = nivel === 0 && densidade <= 0.62;
      if (semGanho > 1 || fundo) { parado = true; if (melhor.nivel !== nivel || melhor.densidade !== densidade) { const m = melhor; if (m.nivel !== nivel) usarNivel(m.nivel); densidade = m.densidade; ajustar(); } return; }
      if (nivel > 0) usarNivel(nivel - 1); else { densidade -= 0.12; ajustar(); }
    },
    desenhar(dt = 1 / 60) { renderizador.info.reset(); pos.desenhar(cena, camera, dirSol, Math.min(0.1, Math.max(0.004, dt))); },
    // ponto do mundo em pixels; `z` > 1 quer dizer atrás da câmera
    naTela(x, y, z, saida) {
      v.set(x, y, z).project(camera);
      saida.x = (v.x + 1) / 2 * largura; saida.y = (1 - v.y) / 2 * alturaTela; saida.z = v.z;
      return saida;
    },
  };
}
