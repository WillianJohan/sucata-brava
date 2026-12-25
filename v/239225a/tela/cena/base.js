// Palco 3D: renderizador, céu e luz de cada bioma, o material de chapa e a câmera de perseguição.
import * as THREE from '../../vendor/three/three.module.js';
import { mergeGeometries } from '../../vendor/three/BufferGeometryUtils.js';
import { guardar, ler } from '../memoria.js';
import { AR } from './ar.js';
import { criarPos } from './pos.js';
import { criarCeu, soltarCeu } from './ceu.js';
import { Tinta, casca, materialTraco } from './tinta.js';

export { THREE, Tinta, casca, materialTraco };

// ---------- formas de metal ----------
// de que é feita a peça: só `luz` (acende) e `vidro` mudam o desenho; os outros são só o nome do material
export const METAL = { xadrez: 0, placas: 1, ondulado: 2, ferrugem: 3, telha: 4, pintado: 5, rebitado: 6, gasto: 7, luz: 8, vidro: 9 };
// peça pronta para o material de metal, já posicionada
export function peca(geometria, cor, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, metal = METAL.pintado, pintura = 0.6, fuligem = 0, liso = false } = {}) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
  const g = geometria.index ? geometria.toNonIndexed() : geometria.clone();
  if (!liso) g.computeVertexNormals();
  g.applyMatrix4(m);
  if (sx * sy * sz < 0) virar(g);
  const n = g.attributes.position.count, c = new THREE.Color(cor);
  const cores = new Float32Array(n * 3), estado = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i += 3) { c.toArray(cores, i); estado[i] = metal; estado[i + 1] = pintura; estado[i + 2] = fuligem; }
  for (const nome of Object.keys(g.attributes)) if (nome !== 'position' && nome !== 'normal') g.deleteAttribute(nome);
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

// O metal: cor chapada, com a luz e o vidro que a peça pedir. Um material só para todo o ferro do cenário.
export function criarMetal() {
  const m = new Tinta({ vertexColors: true, flatShading: true });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 estado;\nvarying vec3 vEstado;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEstado = estado;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vEstado;')
      .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb *= 1. - 0.6 * clamp(vEstado.z, 0., 1.);
if (vEstado.x > 8.5) diffuseColor.rgb = vec3(0.1, 0.42, 0.5);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (vEstado.x > 7.5 && vEstado.x < 8.5) totalEmissiveRadiance += diffuseColor.rgb * (0.8 + vEstado.y);');
  };
  m.customProgramCacheKey = () => 'metal';
  return m;
}
let metal = null;
export const METAL_COMUM = () => (metal ??= criarMetal());

// ---------- luz de cada bioma ----------
// `sol`: direção de onde vem a luz; `ar`: névoa (ar.js); `abobada`: o céu (ceu.js)
export const AMBIENTES = {
  deserto: {
    sol: [0.64, 0.58, -0.51], corSol: '#ffe6b8', forca: 2.3, ceu: '#fff3df', terra: '#b06a45', hemi: 1.75, nevoa: '#f2c195', denso: 0.0032,
    ar: { contraSol: '#ffe0a8', forca: 0.5, afina: 0.012, chao: 0 },
    abobada: {
      faixas: [[-1, '#f2c195'], [0.02, '#f2c195'], [0.13, '#f6d9ae'], [0.3, '#8fd3cf'], [0.6, '#3fa3b8'], [1, '#2b7f9e']],
      sois: [{ dir: [600, 190, -480], raio: 46, cor: '#fff6da' }, { dir: [690, 120, -330], raio: 24, cor: '#ffdca0' }],
      horizonte: { cores: ['#d6906f', '#e2a27c', '#e2a27c'], n: 26, larg: 100, alto: 88, topo: 0.72, lados: 7 },
    },
  },
  floresta: {
    sol: [0.35, 0.62, -0.7], corSol: '#fff2bc', forca: 2.4, ceu: '#f2ffe8', terra: '#5c8a4a', hemi: 1.8, nevoa: '#c4ead0', denso: 0.004,
    ar: { contraSol: '#fff6c4', forca: 0.5, afina: 0.014, chao: 0 },
    abobada: {
      faixas: [[-1, '#c4ead0'], [0.03, '#c4ead0'], [0.16, '#dff3cc'], [0.36, '#8fdccb'], [0.65, '#46b2c0'], [1, '#2c86a6']],
      sois: [{ dir: [350, 330, -700], raio: 44, cor: '#fffbe0' }],
      horizonte: { cores: ['#7fbf9c', '#93cda8', '#6fb393'], n: 30, larg: 120, alto: 150, topo: 0.25, lados: 6 },
    },
  },
  caverna: {
    sol: [-0.3, 0.9, 0.3], corSol: '#a8e4ff', forca: 1.7, ceu: '#b8b0ff', terra: '#b4543a', hemi: 1.9, nevoa: '#33245c', denso: 0.0042,
    ar: { contraSol: '#4a3f8c', forca: 0.3, afina: 0.014, chao: 0 },
    abobada: { faixas: [[-1, '#33245c'], [0.1, '#33245c'], [0.6, '#241a48'], [1, '#1b1338']] },
  },
  arena: {
    sol: [0.5, 0.62, 0.45], corSol: '#fff0c4', forca: 2.4, ceu: '#f4fbff', terra: '#c09a64', hemi: 1.75, nevoa: '#bfe8ee', denso: 0.0016,
    ar: { contraSol: '#fff2c8', forca: 0.4, afina: 0.012, chao: 0 },
    abobada: {
      faixas: [[-1, '#bfe8ee'], [0.02, '#bfe8ee'], [0.14, '#dff4e6'], [0.34, '#7fd4dc'], [0.62, '#3fa6c8'], [1, '#2a7fae']],
      sois: [{ dir: [500, 330, 450], raio: 44, cor: '#fffbe0' }], nuvens: { n: 11, cor: '#ffffff', sombra: '#d3eef0' },
    },
  },
};
// `densidade`: pontos da imagem por ponto da tela. Resolução é a última coisa a cair: borda nítida é a cara do jogo
const NIVEIS = [{ densidade: 1.75 }, { densidade: 2.25 }, { densidade: 2.25 }], PISO = 1;

const CALMO = matchMedia('(prefers-reduced-motion: reduce)'); // quem pede menos movimento

export function criarPalco(canvas) {
  const renderizador = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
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
  const lembrado = ler('desenho5', null), vale = lembrado && Date.now() - lembrado.em < 864e5, teto = toque ? 1 : 2;
  let nivel = vale && [0, 1, 2].includes(lembrado.nivel) ? lembrado.nivel : teto;
  let largura = 1, alturaTela = 1, densidade = 1, quadros = 0, lentas = 0, soma = 0, semGanho = 0, descanso = 0, longo = false, melhor = null, parado = false, folgado = 0, tentou = 0, bioma = '', ceu = null;
  const dirSol = new THREE.Vector3(0.7, 0.5, 0.5).normalize();
  const trocas = new Set();
  function usarNivel(n) {
    nivel = n;
    densidade = Math.min(devicePixelRatio || 1, NIVEIS[n].densidade);
    ajustar();
    for (const f of trocas) f(n);
  }

  function ambiente(qual) {
    if (qual === bioma) return;
    bioma = qual;
    const a = AMBIENTES[qual];
    dirSol.set(...a.sol).normalize();
    sol.color.set(a.corSol); sol.intensity = a.forca;
    sol.position.copy(dirSol); // o alvo fica na origem: só a direção conta
    hemisferio.color.set(a.ceu); hemisferio.groundColor.set(a.terra); hemisferio.intensity = a.hemi;
    AR.set([...dirSol.toArray(), a.ar.afina, ...new THREE.Color(a.ar.contraSol).toArray(), a.ar.forca, a.ar.chao]);
    cena.fog.color.set(a.nevoa); cena.fog.density = a.denso;
    if (ceu) soltarCeu(ceu);
    ceu = criarCeu(a.abobada);
    cena.add(ceu);
  }

  const estado = { tremor: 0, abre: 0, giro: 0.9, onde: new THREE.Vector3(), rumo: 0, rola: 0, lado: 0, novo: true, longe: 9, olha: 0, nariz: 0, ritmo: 1, tranco: 0, espia: 0 };
  function ajustar() {
    const { clientWidth: l, clientHeight: a } = canvas;
    if (!l || !a) return;
    largura = l; alturaTela = a; // ler do documento a cada etiqueta obrigaria o navegador a refazer a página
    renderizador.setPixelRatio(densidade);
    renderizador.setSize(l, a, false);
    camera.aspect = l / a;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(ajustar).observe(canvas);
  usarNivel(nivel);
  if (vale && lembrado.densidade >= PISO && lembrado.densidade < densidade) { densidade = lembrado.densidade; ajustar(); }
  const lembrar = () => guardar('desenho5', { nivel, densidade, em: Date.now() });
  const abertura = (graus) => { if (Math.abs(camera.fov - graus) > 0.05) { camera.fov = graus; camera.updateProjectionMatrix(); } };
  const v = new THREE.Vector3(), P = new THREE.Vector3();
  // até onde a câmera pode ir a partir da nave sem entrar na rocha: encolhe depressa e volta devagar
  function livre(p, c, s, quer, parede, dt) {
    let d = quer;
    while (d > quer * 0.45 && parede(p.x + c * d, p.z + s * d, p.y) > -1.2) d -= 0.8;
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
      try { pos.aquecer(cena, camera); } finally {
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
    // garagem e chegada: gira em volta da nave. No retrato o painel fica embaixo, então a nave sobe na tela: `painel` é quanto, em alturas de tela
    rodear(p, dt, { perto = 9.5, alto = 2.6, painel = 0, pista = null } = {}) {
      estado.giro += dt * 0.22;
      pos.correr(0);
      const retrato = camera.aspect < 1;
      const c = Math.cos(estado.giro), s = Math.sin(estado.giro), quer = perto * (retrato ? 1.5 : 1), d = pista ? livre(p, c, s, quer, pista.parede, dt) : quer;
      abertura(retrato ? 52 : 42);
      camera.position.set(p.x + c * d, p.y + alto, p.z + s * d);
      if (pista) { const { x, z } = camera.position; camera.position.y = Math.min(Math.max(camera.position.y, pista.superficie(x, z, p.y) + 1.5), (pista.tetos ? pista.teto(x, z, p.y) : Infinity) - 1.5); }
      camera.up.set(0, 1, 0);
      camera.lookAt(p.x, p.y + 0.2, p.z);
      const { clientWidth: l, clientHeight: a } = canvas;
      if (painel) camera.setViewOffset(l, a, retrato ? 0 : -l * 0.2, retrato ? a * painel : 0, l, a); else camera.clearViewOffset();
      estado.novo = true;
      camera.updateMatrixWorld();
    },
    // atrás da nave, olhando adiante. A nave sai um pouco do meio da tela antes de a câmera ir junto: é o que faz
    // o desvio aparecer
    seguir(p, eixos, dt, { turbo = false, chao, teto, parede, vl = 0, solta = false, nariz = 0, leme = 0, ritmo = 1 }) {
      if (camera.view?.enabled) camera.clearViewOffset();
      const retrato = camera.aspect < 1;
      const { f, r } = eixos;
      let rumo = Math.atan2(f[2], f[0]);
      if (estado.novo) { estado.rumo = rumo; estado.rola = estado.lado = 0; }
      let e = rumo - estado.rumo;
      e = Math.atan2(Math.sin(e), Math.cos(e));
      estado.rumo += e * (1 - Math.exp(-dt * 6.5));
      estado.rola += (Math.asin(Math.max(-1, Math.min(1, r[1]))) * 0.16 - estado.rola) * (1 - Math.exp(-dt * 6));
      // depressa a câmera fica para trás, abre e treme; freando, encosta na nave. O tranco é a diferença do momento
      if (estado.novo) { estado.ritmo = ritmo; estado.tranco = 0; estado.nariz = nariz; estado.espia = 0; }
      if (CALMO.matches) { ritmo = 0.95 + (ritmo - 0.95) * 0.3; leme = 0; }
      const muda = (ritmo - estado.ritmo) * (1 - Math.exp(-dt * 3.2));
      estado.ritmo += muda; estado.tranco += (Math.max(-1, Math.min(1, (ritmo - estado.ritmo) * 3)) - estado.tranco) * (1 - Math.exp(-dt * 5));
      const pressa = Math.max(-0.6, Math.min(0.5, estado.ritmo - 0.95));
      estado.nariz += (nariz - estado.nariz) * (1 - Math.exp(-dt * 4.5));
      estado.espia += (leme - estado.espia) * (1 - Math.exp(-dt * 3.5)); // olha para dentro da curva
      const mergulha = Math.sin(estado.nariz * 0.8);
      estado.abre += ((turbo ? 1 : 0) - estado.abre) * (1 - Math.exp(-dt * 6));
      estado.lado += (Math.max(-2, Math.min(2, vl * 0.12)) - estado.lado) * (1 - Math.exp(-dt * 8));
      rumo = estado.rumo;
      const c = Math.cos(rumo), s = Math.sin(rumo);
      const alto = retrato ? 4.6 : 3.1, px = p.x + s * estado.lado, pz = p.z - c * estado.lado;
      P.set(px, p.y, pz);
      // de alto olha mais para baixo, para a ilha aparecer
      const alta = p.y - chao(p.x, p.z, p.y);
      estado.olha += (Math.min(1, Math.max(0, alta - 10) / 45) - estado.olha) * (estado.novo ? 1 : 1 - Math.exp(-dt * 3));
      const atras = livre(P, -c, -s, (retrato ? 12 : 9.6) + estado.abre * 1.6 + pressa * 5 + estado.tranco * 1.8, parede, dt);
      v.set(px - c * atras, p.y + alto + pressa * 1.2 + estado.olha * 1.4 - mergulha * atras, pz - s * atras);
      v.y = Math.max(v.y, chao(v.x, v.z, p.y) + 1.5);
      if (teto) v.y = Math.min(v.y, teto(v.x, v.z, p.y) - 1.5);
      if (estado.novo) estado.onde.copy(v);
      estado.onde.set(v.x, estado.onde.y + (v.y - estado.onde.y) * (1 - Math.exp(-dt * 8)), v.z);
      if (solta) estado.onde.y = Math.min(v.y + 1.3, Math.max(v.y - 1.3, estado.onde.y)); // na ilha sobe e desce depressa: a câmera não pode ficar para trás
      estado.novo = false;
      const treme = estado.tremor;
      estado.tremor *= Math.exp(-dt * 7);
      const t = performance.now() / 1000, tremida = CALMO.matches ? 0 : treme + Math.max(0, pressa - 0.12) * 0.35;
      camera.position.copy(estado.onde);
      camera.position.y += (Math.sin(t * 71) + Math.sin(t * 43)) * tremida * 0.22;
      camera.position.x += (Math.sin(t * 57) + Math.sin(t * 37)) * tremida * 0.22;
      camera.up.set(s * Math.sin(estado.rola), Math.cos(estado.rola), -c * Math.sin(estado.rola));
      const e2 = estado.espia * 3.4;
      camera.lookAt(px + c * 24 - s * e2, estado.onde.y - alto + (retrato ? -1 : 0.9) - estado.olha * 3 + mergulha * (24 + atras), pz + s * 24 + c * e2);
      abertura((retrato ? 78 : 63) + estado.abre * 10 + pressa * 22);
      camera.updateMatrixWorld(); // a mira projeta antes de desenhar: sem isto usa o giro do quadro anterior
      pos.correr(Math.max(estado.abre, Math.min(0.5, (pressa - 0.1) * 1.8)));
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
      const fundo = nivel === 0 && densidade <= PISO;
      if (semGanho > 1 || fundo) { parado = true; if (melhor.nivel !== nivel || melhor.densidade !== densidade) { const m = melhor; if (m.nivel !== nivel) usarNivel(m.nivel); densidade = m.densidade; ajustar(); } lembrar(); return; }
      if (nivel > 0) usarNivel(nivel - 1); else { densidade = Math.max(PISO, densidade - 0.12); ajustar(); }
      lembrar();
    },
    desenhar() { renderizador.info.reset(); ceu?.position.copy(camera.position); pos.desenhar(cena, camera); },
    // ponto do mundo em pixels; `z` > 1 quer dizer atrás da câmera
    naTela(x, y, z, saida) {
      v.set(x, y, z).project(camera);
      saida.x = (v.x + 1) / 2 * largura; saida.y = (1 - v.y) / 2 * alturaTela; saida.z = v.z;
      return saida;
    },
  };
}
