// Palco 3D: renderizador, céu e luz de cada bioma, texturas, o material de chapa e a câmera de perseguição.
import * as THREE from '../../vendor/three/three.module.js';
import { mergeGeometries } from '../../vendor/three/BufferGeometryUtils.js';
import { guardar, ler } from '../memoria.js';
import { AR } from './ar.js';
import { criarPos } from './pos.js';
import { Tinta } from './tinta.js';

export { THREE, Tinta };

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
  const m = new Tinta({ map: textura('nave/metal_d', { cor: true }), vertexColors: true, borda: 0.5, ...resto });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 estado;\nvarying vec3 vEstado;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEstado = estado;');
    // chapa solta: cada uma recorta um pedaço diferente do metal, na escala certa
    if (instancia) s.vertexShader = s.vertexShader.replace('attribute vec3 estado;', 'attribute vec3 estado;\nattribute vec4 recorte;').replace('vEstado = estado;', 'vEstado = estado;\nvMapUv = uv * recorte.zw + recorte.xy;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vEstado;
vec2 cela(vec2 q, float l) { return (vec2(mod(l, 4.), 1. - floor(l / 4.)) + 0.012 + fract(q) * 0.976) / vec2(4., 2.); }`)
      .replace('#include <map_fragment>', `
float lad = floor(vEstado.x + 0.5);
bool luz = lad > 7.5 && lad < 8.5, vidro = lad > 8.5;
vec2 q = vMapUv, gx = dFdx(q) * vec2(0.244, 0.488), gy = dFdy(q) * vec2(0.244, 0.488);
vec3 chapa = textureGrad(map, cela(q, min(lad, 7.)), gx, gy).rgb;
float claro = dot(chapa, vec3(0.3, 0.59, 0.11));
float media = lad < 0.5 ? 0.1 : lad < 1.5 ? 0.14 : lad < 2.5 ? 0.35 : lad < 5.5 ? 0.12 : 0.1;
// a cor vai na tinta; o desenho da chapa (rebite, nervura, ferrugem) vem da imagem
float tinta = lad < 2.5 ? vEstado.y : lad > 4.5 && lad < 6.5 ? 1. - smoothstep(0.03, 0.12, chapa.r - chapa.b - 0.04) * 0.7 : 0.;
vec3 pintada = vColor.rgb * clamp(0.45 + 0.6 * claro / media, 0.35, 1.5);
diffuseColor.rgb = mix(chapa * 1.3, pintada, tinta);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.025, 0.035), clamp(vEstado.z, 0., 1.) * 0.75);
if (luz) diffuseColor.rgb = vec3(0.01);
if (vidro) diffuseColor.rgb = vec3(0.05, 0.11, 0.16);`)
      .replace('#include <color_fragment>', '')
      .replace('#include <emissivemap_fragment>', 'if (luz) totalEmissiveRadiance += vColor.rgb * (1. + vEstado.y * 3.);\nif (vidro) totalEmissiveRadiance += vec3(0.25, 0.4, 0.5) * step(0.7, fract((vMapUv.x + vMapUv.y) * 0.7));\n#include <emissivemap_fragment>');
    if (calor) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1., 0.35, 0.05) * max(0., vEstado.z - 1.) * (0.4 + claro * 2.);');
  };
  m.customProgramCacheKey = () => `metal${calor}${instancia}`;
  return m;
}
let metal = null;
export const METAL_COMUM = () => (metal ??= criarMetal());

// ---------- luz de cada bioma ----------
// `sol`: direção de onde vem a luz (no deserto, onde o sol está na foto do céu)
// `ar`: névoa (ar.js). `filme`: contraste e cor (pos.js).
export const AMBIENTES = {
  deserto: {
    sol: [0.76, 0.5, 0.51], corSol: '#ffd9a0', forca: 3.4, ceu: '#8fa8ff', terra: '#b06a48', hemi: 1.5, nevoa: '#f0b070', denso: 0.0017, fundo: 1,
    ar: { contraSol: '#ffe0a0', forca: 0.8, afina: 0.016, chao: 0 }, filme: { contraste: 0.35, saturacao: 1.14, sombras: '#e6e4ff', luzes: '#fffaf0' },
  },
  floresta: {
    sol: [0.35, 0.62, -0.7], corSol: '#fff0b0', forca: 3.3, ceu: '#9cc4ff', terra: '#54682c', hemi: 1.6, nevoa: '#a8d8c8', denso: 0.003, fundo: 0,
    ar: { contraSol: '#fff4c0', forca: 0.7, afina: 0.03, chao: 0 }, filme: { contraste: 0.35, saturacao: 1.14, sombras: '#dfe8ff', luzes: '#fffdf0' },
  },
  caverna: {
    sol: [-0.3, 0.9, 0.3], corSol: '#8fd8ff', forca: 2.2, ceu: '#6a7cff', terra: '#a04428', hemi: 1.7, nevoa: '#241a44', denso: 0.0034, fundo: 0,
    ar: { contraSol: '#3a3a80', forca: 0.4, afina: 0.02, chao: 0 }, filme: { contraste: 0.3, saturacao: 1.2, sombras: '#e4dcff', luzes: '#fff8ec' },
  },
  arena: {
    sol: [0.5, 0.62, 0.45], corSol: '#fff0c4', forca: 3.4, ceu: '#8cb8ff', terra: '#b08a58', hemi: 1.5, nevoa: '#a8dcf0', denso: 0.0013, fundo: 0,
    ar: { contraSol: '#fff2c8', forca: 0.7, afina: 0.012, chao: 0 }, filme: { contraste: 0.35, saturacao: 1.16, sombras: '#e2e6ff', luzes: '#fffcf0' },
  },
};
// `densidade`: pontos da imagem por ponto da tela; `traco`: grossura do nanquim em pontos da tela
const NIVEIS = [
  { densidade: 1, amostras: 0, traco: 1 },
  { densidade: 1.5, amostras: 0, traco: 1 },
  { densidade: 2, amostras: 4, traco: 1.1 },
];

export function criarPalco(canvas) {
  const renderizador = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, powerPreference: 'high-performance' });
  renderizador.toneMapping = THREE.NoToneMapping; // a curva de filme é da câmera (pos.js)
  renderizador.info.autoReset = false;
  const pos = criarPos(renderizador);
  const cena = new THREE.Scene();
  cena.fog = new THREE.FogExp2('#b9a388', 0.003);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.4, 1200);
  const hemisferio = new THREE.HemisphereLight('#fff', '#a07850', 0.3);
  const sol = new THREE.DirectionalLight('#fff', 3);
  cena.add(hemisferio, sol, sol.target);

  const toque = matchMedia?.('(pointer: coarse)').matches ?? false;
  // o que este aparelho aguentou da última vez; uma vez por dia tenta de novo o mais bonito
  const lembrado = ler('desenho', null), vale = lembrado && Date.now() - lembrado.em < 864e5, teto = toque ? 1 : 2;
  let nivel = vale && [0, 1, 2].includes(lembrado.nivel) ? lembrado.nivel : teto;
  let largura = 1, alturaTela = 1, densidade = 1, quadros = 0, lentas = 0, soma = 0, semGanho = 0, descanso = 0, longo = false, melhor = null, parado = false, folgado = 0, tentou = 0, bioma = '', vez = 0;
  const dirSol = new THREE.Vector3(0.7, 0.5, 0.5).normalize();
  const trocas = new Set();
  function usarNivel(n) {
    nivel = n;
    densidade = Math.min(devicePixelRatio || 1, NIVEIS[n].densidade);
    pos.usar(NIVEIS[n]);
    ajustar();
    for (const f of trocas) f(n);
  }

  function ambiente(qual) {
    if (qual === bioma) return;
    const antes = bioma;
    bioma = qual;
    const a = AMBIENTES[qual];
    dirSol.set(...a.sol).normalize();
    sol.color.set(a.corSol); sol.intensity = a.forca;
    sol.position.copy(dirSol); // o alvo fica na origem: só a direção conta
    hemisferio.color.set(a.ceu); hemisferio.groundColor.set(a.terra); hemisferio.intensity = a.hemi;
    pos.filme(a.filme);
    AR.set([...dirSol.toArray(), a.ar.afina, ...new THREE.Color(a.ar.contraSol).toArray(), a.ar.forca, a.ar.chao]);
    cena.fog.color.set(a.nevoa); cena.fog.density = a.denso;
    cena.background = new THREE.Color(a.nevoa);
    if (antes) soltarTexturas(antes);
    if (!a.fundo) return;
    const minha = ++vez, t = textura(`${qual}/ceu`, { cor: true, repete: false });
    t.mapping = THREE.EquirectangularReflectionMapping;
    const por = () => { if (minha === vez && bioma === qual) { cena.background = t; cena.backgroundIntensity = a.fundo; } };
    if (t.image?.complete) por(); else tudoCarregado().then(por);
  }

  const estado = { tremor: 0, abre: 0, giro: 0.9, onde: new THREE.Vector3(), rumo: 0, rola: 0, lado: 0, novo: true, longe: 9 };
  function ajustar() {
    const { clientWidth: l, clientHeight: a } = canvas;
    if (!l || !a) return;
    largura = l; alturaTela = a; // ler do documento a cada etiqueta obrigaria o navegador a refazer a página
    renderizador.setPixelRatio(densidade);
    renderizador.setSize(l, a, false);
    pos.medir(Math.floor(l * densidade), Math.floor(a * densidade), Math.max(1, NIVEIS[nivel].traco * densidade));
    camera.aspect = l / a;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(ajustar).observe(canvas);
  usarNivel(nivel);
  if (vale && lembrado.densidade >= 0.6 && lembrado.densidade < densidade) { densidade = lembrado.densidade; ajustar(); }
  const lembrar = () => guardar('desenho', { nivel, densidade, em: Date.now() });
  const abertura = (graus) => { if (Math.abs(camera.fov - graus) > 0.05) { camera.fov = graus; camera.updateProjectionMatrix(); } };
  const v = new THREE.Vector3(), P = new THREE.Vector3();
  // até onde a câmera pode ir a partir da nave sem entrar na rocha: encolhe depressa e volta devagar
  function livre(p, c, s, quer, parede, dt) {
    let d = quer;
    while (d > quer * 0.45 && parede(p.x + c * d, p.z + s * d) > -1.2) d -= 0.8;
    const antes = estado.novo ? d : estado.longe;
    return (estado.longe = antes + (d - antes) * (1 - Math.exp(-dt * (d < antes ? 14 : 3))));
  }
  return {
    renderizador, golpe: pos.golpe, get densidade() { return densidade; },
    // desenha uma vez tudo o que a prova tem, com a tela coberta: programa, imagem e forma que só aparecem no meio da corrida
    // engasgariam no primeiro uso
    aquecer() {
      const antes = [];
      cena.traverse((o) => {
        antes.push([o, o.visible, o.frustumCulled, o.count]);
        o.visible = true; o.frustumCulled = false;
        if (o.isInstancedMesh && !o.count) o.count = 1;
      });
      try { pos.compilar(cena, camera); pos.desenhar(cena, camera); } finally {
        for (const [o, vis, corta, n] of antes) { o.visible = vis; o.frustumCulled = corta; if (o.isInstancedMesh) o.count = n; }
      }
    },
    // entre uma partida e outra, quem baixou por um aperto passageiro e depois rodou folgado sobe um degrau
    aliviar() {
      if (parado || tentou > 1 || folgado < 20) return;
      const cheia = Math.min(devicePixelRatio || 1, NIVEIS[nivel].densidade);
      if (densidade < cheia - 0.01) { densidade = Math.min(cheia, densidade + 0.24); ajustar(); } else if (nivel < teto) usarNivel(nivel + 1); else return;
      tentou++; folgado = lentas = semGanho = 0; melhor = null; descanso = 1;
      lembrar();
    }, cena, camera, sol, dirSol, ambiente,
    get bioma() { return bioma; },
    get nivel() { return nivel; }, // 0 simples, 1 médio, 2 bonito
    set nivel(n) { usarNivel(n); },
    aoTrocarNivel(f) { trocas.add(f); return () => trocas.delete(f); },
    tremer(f) { if (Number.isFinite(f)) estado.tremor = Math.min(1.4, Math.max(estado.tremor, f)); },
    cortar() { estado.novo = true; estado.tremor = 0; pos.golpe(0); },
    // garagem e chegada: gira em volta da nave. No retrato o painel fica embaixo, então a nave sobe na tela
    rodear(p, dt, { perto = 9.5, alto = 2.6, painel = false, pista = null } = {}) {
      estado.giro += dt * 0.22;
      pos.correr(0);
      const retrato = camera.aspect < 1;
      const c = Math.cos(estado.giro), s = Math.sin(estado.giro), quer = perto * (retrato ? 1.5 : 1), d = pista ? livre(p, c, s, quer, pista.parede, dt) : quer;
      abertura(retrato ? 52 : 42);
      camera.position.set(p.x + c * d, p.y + alto, p.z + s * d);
      if (pista) { const { x, z } = camera.position; camera.position.y = Math.min(Math.max(camera.position.y, pista.superficie(x, z) + 1.5), (pista.tetos ? pista.teto(x, z) : Infinity) - 1.5); }
      camera.up.set(0, 1, 0);
      camera.lookAt(p.x, p.y + 0.2, p.z);
      const { clientWidth: l, clientHeight: a } = canvas;
      if (painel) camera.setViewOffset(l, a, retrato ? 0 : -l * 0.2, retrato ? a * 0.27 : 0, l, a); else camera.clearViewOffset();
      estado.novo = true;
    },
    // atrás da nave, olhando adiante. A nave sai um pouco do meio da tela antes de a câmera ir junto: é o que faz
    // o desvio aparecer
    seguir(p, eixos, dt, { turbo = false, chao, teto, parede, vl = 0 }) {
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
      const alto = retrato ? 4.6 : 3.1, px = p.x + s * estado.lado, pz = p.z - c * estado.lado;
      P.set(px, 0, pz);
      const atras = livre(P, -c, -s, (retrato ? 12 : 9.6) + estado.abre * 1.6, parede, dt);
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
      pos.correr(estado.abre);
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
      if (media < 1 / 42) { lentas = 0; folgado = media < 1 / 54 ? folgado + 1.2 : 0; return; }
      folgado = 0;
      if (++lentas < 2 && media < 0.05) return;
      lentas = 0;
      if (!melhor || media < melhor.media * 0.93) { melhor = { nivel, densidade, media }; semGanho = 0; } else semGanho++;
      descanso = 1; // a troca engasga: não medir isso
      // duas descidas à toa: quem segura é o aparelho (economia de energia a 30), não o desenho. Volta ao mais bonito dos que renderam
      const fundo = nivel === 0 && densidade <= 0.66;
      if (semGanho > 1 || fundo) { parado = true; if (melhor.nivel !== nivel || melhor.densidade !== densidade) { const m = melhor; if (m.nivel !== nivel) usarNivel(m.nivel); densidade = m.densidade; ajustar(); } lembrar(); return; }
      if (nivel > 0) usarNivel(nivel - 1); else { densidade -= 0.12; ajustar(); }
      lembrar();
    },
    desenhar() { renderizador.info.reset(); pos.desenhar(cena, camera); },
    // ponto do mundo em pixels; `z` > 1 quer dizer atrás da câmera
    naTela(x, y, z, saida) {
      v.set(x, y, z).project(camera);
      saida.x = (v.x + 1) / 2 * largura; saida.y = (1 - v.y) / 2 * alturaTela; saida.z = v.z;
      return saida;
    },
  };
}
