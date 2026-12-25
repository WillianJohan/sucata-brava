// Galeria funda: paredões escaneados e molhados, lâmpadas de mineração que ainda acendem, fendas de luz e lava.
import { ruido } from '../../../nucleo/aleatorio.js';
import { THREE, Tinta, METAL, textura, peca, caixa, tubo, juntar } from '../base.js';
import { malha } from '../malha.js';
import { amassar, aoLongo, liso, matriz, materialRocha, pintar, rocha, ruido3, rumo } from './comum.js';
import { barra, trelica, no, local, tamborAceso, ruidoDe, viva } from './pecas.js';

const ROCHAS = ['face1', 'face2', 'bloco'];
export const MALHAS = ROCHAS.map((n) => `caverna/${n}`);

export const CFG = {
  chao: [1.05, 0.95, 1.2], trilha: [1.8, 1.4, 1.4], parede: [1.35, 1.1, 1.65], escChao: 6, escTrilha: 9, escParede: 11,
  rastro: 0.3, pe: 0.22, paredeMin: 0.9, vista: 280,
};
const QUENTE = [1.7, 1.05, 0.5], AZUL = [0.35, 0.65, 0.95];
const CRISTAIS = ['#ff3fd0', '#25f0ff', '#8dff3a', '#ffd21a'];

// lâmpadas em postes pelos dois lados, alternadas: mostram por onde a pista vai; a luz delas fica gravada na pedra
export function lampadas({ p, sorte }) {
  const l = [];
  p.fitas.forEach((f, k) => {
    let lado = 1;
    for (let m = 14; m < f.comprimento; m += 30) {
      lado = -lado;
      const meia = p.ponto(k, m).larga, q = p.ponto(k, m, lado * (meia + 0.7));
      if (p.parede(q.x, q.z) < 0.3 || p.abismoEm(k, m, 4)) continue;
      const pe = p.ponto(k, m, lado * (meia - 1)), y = p.superficie(pe.x, pe.z);
      l.push({ x: q.x, y: y + 6.4, z: q.z, pe: y, cor: QUENTE, poste: true, dx: q.dx, dz: q.dz, lado });
    }
  });
  // clarões frios que caem de fendas no teto
  for (let m = 130; m < p.comprimento; m += 260 + sorte() * 90) {
    const q = p.ponto(0, m, (sorte() - 0.5) * p.ponto(0, m).larga);
    l.push({ x: q.x, y: p.superficie(q.x, q.z) + 3, z: q.z, cor: AZUL, fenda: true });
  }
  return l;
}

function colunaDePedra(raio, alto, semente) {
  const g = new THREE.CylinderGeometry(1, 1, alto, 10, Math.round(alto / 2.6), false).translate(0, alto / 2, 0);
  return pintar(amassar(g, (v) => {
    const a = Math.atan2(v.z, v.x), y = v.y;
    // estrias de escorrido e nós
    let r = raio * (0.95 + Math.sin(a * 6 + semente + Math.sin(y * 0.3)) * 0.09 + (ruido3(v.x * 1.8 + semente, y * 0.45, v.z * 1.8) - 0.5) * 0.55);
    r = Math.min(r, raio + 0.4);
    if (y < 3) r *= 1 + 0.06 * (1 - y / 3);
    if (y > 15) r *= 1 + 2 * liso((y - 15) / 14) ** 2;
    const h = Math.hypot(v.x, v.z);
    if (h > 0.4) { v.x *= r / h; v.z *= r / h; }
  }, 0.5), '#ffffff', (x, y) => 0.6 + 0.4 * liso(y / 4));
}
// ponta para baixo, raiz em y = 0: estalactite; virada serve de estalagmite
function agulha(semente, raio, comp, lados = 6) {
  const g = new THREE.CylinderGeometry(1, 0, comp, lados, 3, true).translate(0, -comp / 2, 0);
  return pintar(amassar(g, (v) => {
    const t = 1 + v.y / comp, r = raio * (0.06 + 0.94 * t ** 0.8) * (1 + (ruido3(v.x * 3 + semente, v.y * 0.7, v.z * 3) - 0.5) * 0.7);
    const h = Math.hypot(v.x, v.z);
    if (h > 1e-3) { v.x *= r / h; v.z *= r / h; }
  }, 0.45), '#ffffff', (x, y) => 0.6 + 0.6 * liso(-y / comp));
}

// rocha escaneada em cópias: cada uma leva a luz que chega nela e o quanto está perto da água ou da lava
function materialEscaneado(nome) {
  const d = textura(`caverna/${nome}_d`, { cor: true, repete: true });
  d.flipY = false;
  const m = new Tinta({ map: d, color: '#b9a4e6' });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aLuz; attribute vec3 aEstado; varying vec3 vLuz, vEstado; varying vec3 vMundo; varying float vCima;')
      .replace('#include <fog_vertex>', `#include <fog_vertex>
vLuz = aLuz; vEstado = aEstado;
vMundo = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz; vCima = normalize(mat3(instanceMatrix) * objectNormal).y;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLuz, vEstado; varying vec3 vMundo; varying float vCima;')
      .replace('#include <map_fragment>', `#include <map_fragment>
float alto = vMundo.y - vEstado.y;
float escorre = texture2D(map, vec2((vMundo.x + vMundo.z) / 9., vMundo.y / 47.)).g;
float molhado = max(vEstado.z * (1. - smoothstep(0.4, 3.2 + escorre * 6., alto)), smoothstep(0.2, 0.34, escorre) * 0.45);
float queimado = clamp(vEstado.x * 2., 0., 1.) * (1. - smoothstep(1.5, 9., alto));
diffuseColor.rgb *= mix(1., 0.4, molhado) * mix(vec3(1.), vec3(0.6, 0.52, 0.48), queimado);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += (diffuseColor.rgb * 0.9 + 0.008) * (vLuz + vec3(1.2, 0.18, 0.02) * vEstado.x * exp(-max(0., alto) / 6.) * (0.7 - 0.5 * vCima));`);
  };
  m.customProgramCacheKey = () => 'escaneada';
  return m;
}

// feixe que cai do buraco do teto: soma a poeira que o olhar atravessa dentro de um cone
const V_FEIXE = 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const F_FEIXE = 'uniform vec3 uPe; uniform float uAlto; varying vec3 vW; void main() { float y = (vW.y - uPe.y) / uAlto; gl_FragColor = vec4(vec3(0.1, 0.17, 0.24) * smoothstep(0., 0.35, y), 1.); }';

// de longe basta uma pedra facetada na mesma medida da escaneada
function pedraLonge(tam, semente) {
  const g = rocha(semente, 0, { sx: tam.x * 0.52, sy: tam.y * 0.58, sz: tam.z * 0.5, aspero: 0.45 }).translate(0, tam.y * 0.34, 0);
  g.deleteAttribute('color');
  const p = g.attributes.position;
  g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from({ length: p.count * 2 }, (_, i) => (i % 2 ? p.getY(i >> 1) / tam.y : (p.getX(i >> 1) + p.getZ(i >> 1)) / tam.x)), 2));
  return g;
}

export function criar(ctx) {
  const { of, p, sorte, solo, brilha, palco } = ctx, metal = of.metal;
  const pedra = of.dono(materialRocha('caverna/parede_d', { escala: 7 }));
  pedra.color.setRGB(1.3, 1.1, 1.6);
  // o que está na pista é de pedra mais clara que a parede: tem de saltar aos olhos no escuro
  const marco = of.dono(materialRocha('caverna/parede_d', { escala: 5 }));
  marco.color.setRGB(2.8, 2.3, 2.9);
  const poe = (mat, g, o, y = o.y) => of.lote(mat, no(g, o, y), o.x, o.z);
  const coords = (o, x, z) => { const [a, , b] = local(o, x, 0, z); return { x: a, z: b }; };

  // ---------- rocha escaneada ----------
  const nivelMalha = palco.nivel >= 2 ? 0 : 1;
  const formas = Object.fromEntries(ROCHAS.map((n) => {
    const g = malha(`caverna/${n}`, nivelMalha);
    g.computeBoundingBox();
    const b = g.boundingBox;
    g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
    g.computeBoundingBox();
    const tam = g.boundingBox.getSize(new THREE.Vector3());
    return [n, { g: of.dono(g), longe: of.dono(pedraLonge(tam, n.length)), tam, mat: of.dono(materialEscaneado(n)) }];
  }));
  const postas = new Map();
  const lampadasPostes = ctx.lampadas.filter((l) => l.poste);
  const nivelPerto = (x, z) => {
    const c = Math.max(0, Math.min(p.nz - 1, Math.round((z - p.z0) / 4))) * p.nx + Math.max(0, Math.min(p.nx - 1, Math.round((x - p.x0) / 4)));
    for (const d of [0, 2, -2, 2 * p.nx, -2 * p.nx, 4, -4, 4 * p.nx, -4 * p.nx]) if (p.liquido[c + d]) return [p.nivel[c + d], p.liquido[c + d]];
    return null;
  };
  // guarda uma cópia já com a luz que ela recebe
  function escaneada(nome, matrizDela, luzExtra = 0) {
    const e = matrizDela.elements, alto = formas[nome].tam.y * Math.hypot(e[4], e[5], e[6]);
    const x = e[12] + e[4] * formas[nome].tam.y * 0.5, y = e[13] + e[5] * formas[nome].tam.y * 0.5, z = e[14] + e[6] * formas[nome].tam.y * 0.5;
    const luz = [luzExtra, luzExtra, luzExtra];
    for (const l of lampadasPostes) {
      const d = Math.hypot(x - l.x, y - l.y, z - l.z);
      if (d < 22) { const g = (1 - d / 22) ** 2 * 0.8; luz[0] += g * l.cor[0]; luz[1] += g * l.cor[1]; luz[2] += g * l.cor[2]; }
    }
    let lava = 0;
    for (const f of ctx.focos) { const h = Math.hypot(x - f.x, z - f.z); if (h < 60) lava += Math.exp(-h / 17) * f.forca * 0.55; }
    const agua = nivelPerto(x, z);
    const base = agua ? agua[0] : Math.min(e[13], p.superficie(x, z));
    const k = `${nome}|${Math.floor(x / 120)},${Math.floor(z / 120)}`;
    if (!postas.has(k)) postas.set(k, { nome, l: [] });
    postas.get(k).l.push({ m: matrizDela.clone(), luz, estado: [Math.min(0.75, lava * 0.45), base, agua?.[1] === 1 ? 1 : 0], alto });
  }
  // não invade a pista abaixo da altura de voo: empurra para fora, e desiste se não couber
  const P = new THREE.Vector3();
  function caber(nome, M, fx, fz, teto = 13) {
    const v = formas[nome].g.attributes.position;
    let empurra = 0;
    for (let volta = 0; volta < 3; volta++) {
      let pior = 0;
      for (let i = 0; i < v.count; i += 5) {
        P.fromBufferAttribute(v, i).applyMatrix4(M);
        const b = p.parede(P.x, P.z);
        if (b + 0.3 < pior && P.y < p.superficie(P.x, P.z) + teto) pior = b + 0.3;
      }
      if (pior >= -0.05) return true;
      const d = -pior + 0.2;
      empurra += d;
      if (empurra > 9) return false;
      M.elements[12] += fx * d; M.elements[14] += fz * d;
    }
    return false;
  }
  function paredes() {
    const M = new THREE.Matrix4();
    // [o que, passo, altura sobre o chão, escala, variação, afundado]
    const camadas = [
      { nomes: ['face1', 'face2'], passo: 17, y: () => -0.8, s: () => 2 + sorte() * 1.1, sy: 1.3, fundo: -0.22 },
      { nomes: ['face1', 'face2'], passo: 27, y: () => 3 + sorte() * 3.5, s: () => 3 + sorte() * 1.8, sy: 1.4, fundo: -0.25 },
      { nomes: ['bloco'], passo: 30, y: () => -0.7, s: () => 1.2 + sorte() ** 2 * 2.6, sy: 1, fundo: 0.05 },
    ];
    p.fitas.forEach((f, k) => {
      for (const c of camadas) for (const lado of [-1, 1]) {
        for (let m = sorte() * c.passo; m < f.comprimento; m += c.passo * (0.75 + sorte() * 0.5)) {
          if (p.abismoEm(k, m, 3)) continue;
          const meia = p.ponto(k, m).larga;
          const nome = c.nomes[Math.floor(sorte() * c.nomes.length)], s = c.s(), t = formas[nome].tam;
          const borda = p.ponto(k, m, lado * meia), y = p.superficie(borda.x, borda.z) + c.y();
          // anda para fora até o paredão chegar à altura da pedra: antes disso ela ficaria solta no ar
          const quer = y + t.y * s * c.sy * 0.4;
          let d = meia * 0.6, q = null;
          for (; d < meia + 24; d += 1) { q = p.ponto(k, m, lado * d); if (p.parede(q.x, q.z) > 0.2 && solo(q.x, q.z) > quer) break; }
          if (d >= meia + 24) continue;
          const fora = [-q.dz * lado, q.dx * lado];
          const rec = t.z * s * c.fundo;
          const x = q.x + fora[0] * rec, z = q.z + fora[1] * rec;
          if (y > p.teto(q.x, q.z) - 2) continue;
          // a frente do escaneado (+z) olha para a pista
          const ry = Math.atan2(-fora[0], -fora[1]) + (nome === 'bloco' ? sorte() * 6 : (sorte() - 0.5) * 0.5);
          M.copy(matriz(x, y, z, ry, 0, (sorte() - 0.5) * 0.24, s, s * c.sy * (0.8 + sorte() * 0.4), s));
          if (caber(nome, M, fora[0], fora[1])) escaneada(nome, M);
        }
      }
    });
    // teto: blocos virados para baixo, onde sobra altura
    p.fitas.forEach((f, k) => {
      for (let m = 6; m < f.comprimento; m += 28) {
        const meia = p.ponto(k, m).larga;
        for (let lado = -meia - 6 + sorte() * 8; lado < meia + 6; lado += 18 + sorte() * 8) {
          const q = p.ponto(k, m + (sorte() - 0.5) * 8, lado), teto = p.teto(q.x, q.z);
          if (p.parede(q.x, q.z) > 7) continue;
          const nome = sorte() < 0.5 ? 'face1' : 'face2', t = formas[nome].tam, s = 2.8 + sorte() * 2.2;
          const chao = p.superficie(q.x, q.z), min = chao + (p.parede(q.x, q.z) < 1.5 ? 15 : 4);
          const pendura = Math.min(teto + 1.5 - min, t.y * s * (0.45 + sorte() * 0.5));
          if (pendura < 1.5) continue;
          if (ctx.lampadas.some((l) => l.fenda && (l.x - q.x) ** 2 + (l.z - q.z) ** 2 < 120)) continue;
          escaneada(nome, matriz(q.x, teto + 2.2, q.z, sorte() * 6.3, Math.PI + (sorte() - 0.5) * 0.3, (sorte() - 0.5) * 0.3, s, (pendura + 0.7) / t.y, s));
        }
      }
    });
  }
  function fecharRochas() {
    for (const { nome, l } of postas.values()) {
      const { g: forma, longe, mat } = formas[nome];
      const luz = new Float32Array(l.length * 3), estado = new Float32Array(l.length * 3);
      // embaralhado: o nível baixo desenha só a primeira metade
      l.sort((a, b) => ((a.m.elements[12] * 7919) % 101) - ((b.m.elements[12] * 7919) % 101));
      l.forEach((c, i) => { luz.set(c.luz, i * 3); estado.set(c.estado, i * 3); });
      const aLuz = new THREE.InstancedBufferAttribute(luz, 3), aEstado = new THREE.InstancedBufferAttribute(estado, 3);
      // as duas versões dividem os atributos da cópia; `ver` troca conforme a distância
      const lods = [forma, longe].map((de) => {
        const g = new THREE.BufferGeometry();
        for (const a of ['position', 'normal', 'uv']) g.setAttribute(a, de.attributes[a]);
        g.setIndex(de.index);
        g.setAttribute('aLuz', aLuz); g.setAttribute('aEstado', aEstado);
        return of.dono(g);
      });
      const im = new THREE.InstancedMesh(lods[0], mat, l.length);
      l.forEach((c, i) => im.setMatrixAt(i, c.m));
      of.guardar(of.dono(im), { alcance: nome === 'bloco' ? 110 : 170, ralo: nome === 'bloco' });
      // mede com a forma inteira: a troca não muda o que está à vista
      im.userData.lods = lods;
    }
    postas.clear();
  }

  function pilar(o) {
    const chao = p.chao(o.x, o.z), teto = p.teto(o.x, o.z);
    poe(marco, colunaDePedra(o.raio, teto - chao + 5, o.id * 2.3), o, chao - 1);
    // rocha no pé, dentro do raio que a colisão cobre
    for (let i = 0; i < 3; i++) {
      const s = o.raio * (0.95 - i * 0.12), t = formas.bloco.tam;
      escaneada('bloco', matriz(o.x, chao - 0.8 + i * 1.7, o.z, i * 2.1 + o.id, 0, 0, s * 1.9 / t.x, 2.6 / t.y, s * 1.9 / t.z));
    }
    // cinta de cabo com lâmpadas de obra
    of.lote(metal, no(peca(new THREE.TorusGeometry(o.raio + 0.22, 0.12, 4, 12).rotateX(Math.PI / 2), '#141312', { y: 4.4, metal: METAL.gasto }), o, chao), o.x, o.z);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4, cx = Math.cos(a), cz = Math.sin(a);
      const w = local(o, cx * (o.raio + 0.45), chao + 4.2, cz * (o.raio + 0.45));
      of.lote(metal, juntar([caixa(0.5, 0.12, 0.5, '#2a2622', { x: w[0], y: w[1] + 0.4, z: w[2], metal: METAL.gasto }), caixa(0.5, 0.1, 0.5, '#2a2622', { x: w[0], y: w[1] - 0.4, z: w[2], metal: METAL.gasto })]), o.x, o.z);
      of.lote(brilha, pintar(new THREE.BoxGeometry(0.28, 0.66, 0.28).translate(...w), new THREE.Color(9, 4.2, 0.9)), o.x, o.z);
      of.halo(...w, new THREE.Color(0.45, 0.22, 0.04), 4);
    }
  }
  // crista de rocha: blocos escaneados em pé, lado a lado, na medida da colisão
  function muro(o) {
    const s = Math.sign(o.lado), M = new THREE.Matrix4(), alto = o.y1 - o.y;
    const gira = rumo(o.dx, o.dz), fundo = (o.meioComp ?? 1.2) * 2 + 0.5;
    for (let z = -o.meioLarg + 1.5, i = 0; z < o.meioLarg + 6; z += 2.8, i++) {
      const nome = i % 2 ? 'face2' : 'face1', t = formas[nome].tam, w = local(o, 0, 0, s * z);
      const h = alto + 0.2 + (i ? ruido(i * 3.1, o.id) * 0.5 : 0);
      // frente do bloco para quem chega
      M.copy(matriz(w[0], o.y - 0.7, w[2], gira - Math.PI / 2 + (ruido(i, o.id) - 0.5) * 0.25, 0, 0, 3.6 / t.x, (h + 0.7) / t.y, fundo / t.z));
      escaneada(nome, M, 0.22);
    }
    for (let i = 0; i < 6; i++) {
      const w = local(o, (i % 2 ? 1 : -1) * fundo * 0.55, 0, s * (i / 6 - 0.4) * o.meioLarg * 2), r = 0.5 + ruido(i, o.id * 3) * 0.5;
      escaneada('bloco', matriz(w[0], o.y - 0.3, w[2], i * 1.9, 0, 0, r), 0.2);
    }
  }
  // alternam a ponte de pedra e a passarela de ferro caindo aos pedaços
  function viga(o) {
    const s = Math.sign(o.lado), meio = o.y0 - o.y + 1.3, comp = o.meioLarg * 2 + 8;
    const parede = s * (o.meioLarg + 4);
    if (o.id % 2) {
      const g = new THREE.BoxGeometry(2.3, 2, comp, 2, 2, Math.round(comp / 2.2));
      poe(marco, pintar(amassar(g, (v) => {
        const h = ruido3(v.x * 0.9 + o.id, v.y * 0.9, v.z * 0.55) - 0.5, t = (v.z * s + comp / 2) / comp;
        v.x += h * 0.9; v.y += (ruido3(v.z * 0.7, v.x, v.y + 9) - 0.5) * 1.1;
        // arco: engrossa por baixo junto da parede
        if (v.y < 0) v.y *= 1 + Math.max(0, t - 0.86) * 7;
      }, 0.75)), o, o.y + meio);
      const gira = rumo(o.dx, o.dz);
      for (let z = -o.meioLarg + 1, i = 0; z < o.meioLarg + 4; z += 3.2, i++) {
        const w = local(o, 0, 0, s * z), t = formas.face2.tam;
        escaneada('face2', matriz(w[0], o.y + meio - 1.15, w[2], gira + (i % 2 ? Math.PI / 2 : -Math.PI / 2), 0, 0, 3.6 / t.x, 2.3 / t.y, 2.7 / t.z), 0.25);
      }
    } else {
      const de = -s * o.meioLarg, l = [
        trelica([0, meio - 0.55, de], [0, meio - 0.55, parede], 1.5, '#5a3822', 0.26, 2.2),
        caixa(2.6, 0.22, o.meioLarg * 2 + 4, '#4d4238', { y: meio + 0.4, z: s * 2, metal: METAL.xadrez, pintura: 0.3, escala: 2 }),
        tubo(0.4, 0.4, o.meioLarg * 2 + 4, '#4a3e32', { x: 0.7, y: meio - 1, z: s * 2, ry: Math.PI / 2, metal: METAL.ferrugem }),
      ];
      for (let z = -o.meioLarg + 0.4; z < o.meioLarg + 2; z += 2.8) for (const x of [-1.2, 1.2]) {
        if (ruido(z * 3.1, x + o.id) > 0.72) continue;
        l.push(barra([x, meio + 0.4, s * z], [x, meio + 1.3, s * z + Math.sin(z) * 0.3], 0.09, '#5a3e26'), barra([x, meio + 1.25, s * z], [x, meio + 1.2 - ruido(z, x) * 0.3, s * (z + 2.6)], 0.08, '#5a3e26'));
      }
      of.lote(metal, no(juntar(l), o), o.x, o.z);
    }
    // apoio do lado da parede
    const w = coords(o, 0, s * (o.meioLarg + 4));
    if (p.parede(w.x, w.z) > -1) poe(marco, colunaDePedra(2.2, o.y1 - o.y + 4, o.id), { ...o, ...w }, o.y - 3);
  }
  function estalactite(o) {
    const chao = o.y0, teto = o.y1, comp = teto - chao + 1;
    const g = pintar(amassar(new THREE.CylinderGeometry(1, 1, comp, 11, Math.round(comp / 1.6), false).translate(0, comp / 2, 0), (v) => {
      // raio cheio quase até a ponta: é o que a colisão cobra
      const t = v.y / comp, a = Math.atan2(v.z, v.x);
      const caneluras = Math.abs(Math.sin(a * 4.5 + o.id + Math.sin(v.y * 0.4))) * 0.16, gota = Math.sin(v.y * 2.3 + ruido(o.id, v.y * 0.2) * 6) * 0.06;
      let r = o.raio * Math.min(1.12, 0.2 + 1.1 * liso(v.y / 3.8)) * (0.86 + caneluras + gota + (ruido3(v.x * 2 + o.id, v.y * 0.6, v.z * 2) - 0.5) * 0.5);
      r = Math.min(r, o.raio + 0.5) * (1 + 1.3 * liso((t - 0.7) / 0.3));
      const h = Math.hypot(v.x, v.z);
      if (h > 0.3) { v.x *= r / h; v.z *= r / h; }
    }, 0.4), '#ffffff', (x, y) => 1.45 - 0.7 * liso(y / 6));
    poe(marco, g, o, chao);
    // canudos em volta, mais acima
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26 + o.id, r = o.raio * 1.05, c = 1.6 + ruido(i, o.id) * 3;
      poe(marco, agulha(o.id + i, 0.32 + ruido(o.id, i) * 0.25, c, 5).translate(Math.cos(a) * r, 0, Math.sin(a) * r), o, teto - 2.6);
    }
    // ponta acesa por um lampião preso nela
    of.lote(metal, no(juntar([barra([0, chao + 0.3, 0], [0, chao - 0.3, 0], 0.07, '#111'), caixa(0.55, 0.1, 0.55, '#25211d', { y: chao - 0.3, metal: METAL.gasto }), caixa(0.45, 0.08, 0.45, '#25211d', { y: chao - 0.92, metal: METAL.gasto })]), o, 0), o.x, o.z);
    of.lote(brilha, no(pintar(new THREE.BoxGeometry(0.3, 0.54, 0.3), new THREE.Color(10, 4.6, 0.8)), o, chao - 0.6), o.x, o.z);
    of.halo(o.x, chao - 0.6, o.z, new THREE.Color(0.55, 0.28, 0.04), 6);
  }

  // ---------- fendas no teto ----------
  function fendas() {
    const uRuido = ruidoDe(of);
    const ceu = of.dono(new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 5, 6.6), fog: false, side: THREE.DoubleSide }));
    const poeira = of.dono(new THREE.ShaderMaterial({
      uniforms: { uT: ctx.uT }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `
uniform float uT; attribute vec4 sorte; varying float vForca;
void main() {
  vec3 q = position; float s = fract(sorte.y - uT * (0.008 + sorte.z * 0.012));
  float raio = mix(6., 2.8, s) * sqrt(sorte.x), a = sorte.w * 6.2832 + uT * 0.06 * (sorte.z - 0.5);
  q += vec3(cos(a) * raio + sin(uT * 0.6 + a * 7.) * 0.5, sin(uT * 0.3 + a * 3.) * 0.6, sin(a) * raio + cos(uT * 0.5 + a * 5.) * 0.5);
  vec4 mv = modelViewMatrix * vec4(q, 1.);
  gl_Position = projectionMatrix * mv;
  float px = (0.025 + sorte.z * 0.04) * projectionMatrix[1][1] * 450. / -mv.z;
  vForca = min(1., px) * (0.5 + 0.5 * sin(uT * (1. + sorte.x * 2.) + a * 9.));
  gl_PointSize = clamp(px, 1., 5.);
}`,
      fragmentShader: 'varying float vForca; void main() { vec2 q = gl_PointCoord - 0.5; gl_FragColor = vec4(vec3(0.9, 1.35, 1.8) * vForca * max(0., 1. - dot(q, q) * 4.), 1.); }',
    }));
    for (const l of ctx.lampadas) {
      if (!l.fenda) continue;
      const pe = l.y - 3, alto = p.teto(l.x, l.z) - 3 - pe;
      // o buraco: recorte irregular de céu, emoldurado por pedra
      const forma = new THREE.Shape();
      for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI * 2, r = 2.3 + ruido(i % 14, l.x) * 2.2; forma[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
      of.lote(ceu, new THREE.ShapeGeometry(forma).rotateX(Math.PI / 2).translate(l.x, pe + alto, l.z), l.x, l.z, { alcance: 400 });
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2 + sorte(), s = 1.3 + sorte() * 1.2;
        escaneada('bloco', matriz(l.x + Math.cos(a) * 4.6, pe + alto + 1.2, l.z + Math.sin(a) * 4.6, sorte() * 6, Math.PI, 0, s));
      }
      const cone = of.dono(new THREE.CylinderGeometry(3, 6, alto, 9, 1, true).translate(0, alto / 2, 0));
      const feixe = new THREE.Mesh(cone, of.dono(new THREE.ShaderMaterial({
        vertexShader: V_FEIXE, fragmentShader: F_FEIXE, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { uAlto: { value: alto }, uPe: { value: new THREE.Vector3(l.x, pe, l.z) } },
      })));
      feixe.position.set(l.x, pe, l.z); feixe.updateMatrix();
      of.guardar(feixe, { alcance: 260 });
      feixe.userData.bola = new THREE.Sphere(feixe.position, 8);
      const P = [], S = [];
      for (let i = 0; i < 90; i++) { P.push(l.x, pe + sorte() ** 1.4 * alto, l.z); S.push(sorte(), sorte(), sorte(), sorte()); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('sorte', new THREE.Float32BufferAttribute(S, 4));
      of.guardar(new THREE.Points(of.dono(g), poeira), { alcance: 110, ordem: 3 });
    }
  }

  // cachos de cristal aceso nas paredes: é a cor que a caverna tem de sobra
  function cristais() {
    const ponta = (r, h, dx, dz, rx, rz) => {
      const fuste = new THREE.CylinderGeometry(r, r * 0.8, h, 5, 1, true).translate(0, h / 2, 0);
      const bico = new THREE.ConeGeometry(r, r * 2.2, 5, 1, true).translate(0, h + r * 1.1, 0);
      return [fuste, bico].map((g) => pintar(g.toNonIndexed(), '#ffffff', (x, y) => 0.55 + 0.55 * liso(y / (h + r))).rotateX(rx).rotateZ(rz).translate(dx, 0, dz));
    };
    const cacho = juntar([ponta(0.5, 2.6, 0, 0, 0, 0), ponta(0.36, 1.7, 0.7, 0.2, 0.2, -0.6), ponta(0.3, 1.4, -0.65, 0.3, 0.4, 0.55), ponta(0.24, 1, 0.1, -0.7, -0.7, 0)].flat());
    const vivo = viva(of);
    const poeCacho = (q, y, s, cor, deCima) => of.copia('cristal', cacho, vivo, { x: q.x, y, z: q.z, ry: sorte() * 6.3, rx: (deCima ? Math.PI : 0) + (sorte() - 0.5) * 0.7, rz: (sorte() - 0.5) * 0.7, s, cor }, { alcance: 230, regiao: 360 });
    aoLongo(p, sorte, 24, [0.4, 4], 0.3, (q) => {
      const cor = CRISTAIS[Math.floor(sorte() * sorte() * 4)], s = 0.7 + sorte() ** 2 * 1.8;
      if (p.liquidoEm(q.x, q.z)) return;
      poeCacho(q, solo(q.x, q.z) - 0.3, s, cor);
      // e um menor agarrado mais acima na parede
      if (sorte() < 0.4) poeCacho(q, solo(q.x, q.z) + 1.5 + sorte() * 4, s * 0.6, cor);
      if (sorte() < 0.35) of.halo(q.x, solo(q.x, q.z) + s * 3.4, q.z, cor);
    });
  }

  function decorar() {
    paredes();
    fendas();
    // ---------- lâmpadas ----------
    const poste = juntar([
      tubo(0.1, 0.16, 7.6, '#3a2c22', { y: 2.8, rz: Math.PI / 2, metal: METAL.ferrugem }, 5), caixa(0.7, 0.25, 0.7, '#2c2824', { y: -0.9, metal: METAL.rebitado }),
      barra([0, 6.3, 0], [0, 6.95, 0.9], 0.1, '#3a2e24'), 
      tubo(0.12, 0.42, 0.24, '#26221e', { y: 6.62, z: 0.9, rz: Math.PI / 2, metal: METAL.gasto }, 6),
    ]);
    const bulbo = pintar(new THREE.CylinderGeometry(0.2, 0.14, 0.5, 6).translate(0, 6.26, 0.9).toNonIndexed(), new THREE.Color(14, 7, 2));
    const fio = new Map();
    for (const l of ctx.lampadas) {
      if (!l.poste) continue;
      // o braço do poste aponta para dentro da pista
      const t = matriz(l.x, l.pe - 0.2, l.z, rumo(l.dx, l.dz) + (l.lado > 0 ? Math.PI : 0));
      of.lote(metal, poste.clone().applyMatrix4(t), l.x, l.z, { alcance: 260 });
      of.lote(brilha, bulbo.clone().applyMatrix4(t), l.x, l.z);
      of.halo(l.x + l.dz * l.lado * 0.9, l.pe + 6.1, l.z - l.dx * l.lado * 0.9, new THREE.Color(0.42, 0.24, 0.09), 5);
      // fio bambo de um poste ao outro do mesmo lado, onde não atravessa a pista
      const a = fio.get(l.lado);
      fio.set(l.lado, l);
      if (!a || Math.hypot(l.x - a.x, l.z - a.z) > 75) continue;
      const pt = (u) => [a.x + (l.x - a.x) * u, a.pe + 5.9 + (l.pe - a.pe) * u - Math.sin(u * Math.PI) * 1.4, a.z + (l.z - a.z) * u];
      const trechos = Array.from({ length: 4 }, (_, i) => [pt(i / 4), pt((i + 1) / 4)]);
      if (trechos.every(([, b]) => p.parede(b[0], b[2]) > 0.3)) of.lote(metal, juntar(trechos.map(([u, v]) => barra(u, v, 0.06, '#0c0b0a'))), l.x, l.z, { alcance: 130 });
    }
    poste.dispose(); bulbo.dispose();
    // ---------- tambores com fogo na beira ----------
    p.fitas.forEach((f, k) => {
      for (let m = 75; m < f.comprimento; m += 150 + sorte() * 60) {
        const lado = sorte() < 0.5 ? -1 : 1, q = p.ponto(k, m, lado * (p.ponto(k, m).larga + 0.2));
        // a beira do atalho às vezes cai no meio da pista principal
        if (p.abismoEm(k, m, 5) || p.liquidoEm(q.x, q.z) || p.parede(q.x, q.z) < -0.5) continue;
        tamborAceso(ctx, q.x, p.superficie(q.x, q.z) - 0.1, q.z, m);
      }
    });
    // ---------- pedra ----------
    const pingos = [1, 2].map((i) => agulha(i * 3.7, 1, 6));
    // estalactites do teto: fora da pista descem à vontade, por cima dela param alto
    aoLongo(p, sorte, 13, [-24, 9], -40, (q) => {
      const teto = p.teto(q.x, q.z), sobra = teto - p.superficie(q.x, q.z) - (p.parede(q.x, q.z) < 1.5 ? 15 : 3);
      if (sobra < 2 || p.parede(q.x, q.z) > 12) return;
      const comp = Math.min(sobra, 2 + sorte() ** 2 * 10), i = Math.floor(sorte() * 2);
      of.copia(`pingo${i}`, pingos[i], pedra, { x: q.x, y: teto + 2.4, z: q.z, ry: sorte() * 6, sx: 0.4 + sorte() * 1.1, sz: 0.4 + sorte() * 1.1, sy: (comp + 2) / 6, cor: '#cfcac4' }, { alcance: 210, regiao: 200, ralo: true });
    });
    aoLongo(p, sorte, 19, [1.2, 5], 1.4, (q) => {
      const i = Math.floor(sorte() * 2), s = 0.3 + sorte() ** 2 * 1.1;
      if (p.parede(q.x, q.z) < s * 1.3 + 0.4) return;
      if (sorte() < 0.5) of.copia(`estalagmite${i}`, pingos[i], pedra, { x: q.x, y: solo(q.x, q.z) - 0.8, z: q.z, ry: sorte() * 6, rx: Math.PI, sx: s * 0.8, sz: s * 0.8, sy: s * (0.6 + sorte() * 0.7) }, { alcance: 170, ralo: true });
      else escaneada('bloco', matriz(q.x, solo(q.x, q.z) - s * 0.4, q.z, sorte() * 6, 0, 0, s * 1.3));
    });
    // balizas rentes ao chão: lanterna de obra num toco de cano
    const olho = pintar(new THREE.BoxGeometry(0.22, 0.2, 0.22).translate(0, 0.52, 0).toNonIndexed(), new THREE.Color(7, 2.8, 0.25));
    const toco = juntar([tubo(0.1, 0.15, 0.8, '#1c1815', { y: 0.05, rz: Math.PI / 2 }, 6), caixa(0.34, 0.07, 0.34, '#1c1815', { y: 0.66 })]);
    p.fitas.forEach((f, k) => {
      for (let m = 4; m < f.comprimento; m += 30) for (const s of [-1, 1]) {
        const q = p.ponto(k, m, s * (p.ponto(k, m).larga + 0.6));
        if (p.parede(q.x, q.z) < 0.2 || p.abismoEm(k, m, 4)) continue;
        const t = matriz(q.x, p.superficie(q.x, q.z) - 0.05, q.z, rumo(q.dx, q.dz));
        of.lote(metal, toco.clone().applyMatrix4(t), q.x, q.z, { alcance: 150 });
        of.lote(brilha, olho.clone().applyMatrix4(t), q.x, q.z);
      }
    });
    olho.dispose(); toco.dispose();
    cristais();
    fecharRochas();
  }
  return { pilar, muro, viga, estalactite, decorar };
}
