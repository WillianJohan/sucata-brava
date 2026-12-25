// Mata velha na neblina: troncos gigantes com raiz, copa fechando lá em cima, samambaia, musgo e sucata engolida.
import { ruido } from '../../../nucleo/aleatorio.js';
import { THREE, METAL, textura, peca, juntar } from '../base.js';
import { aoLongo, cabe, cartao, liso, matriz, materialFolha, materialRocha, pintar, rocha, ruido3, rumo } from './comum.js';
import { AMBAR, barra, no, local } from './pecas.js';
import { carcacas } from './deserto.js';

export const CFG = {
  chao: [0.62, 0.72, 0.5], trilha: [2, 1.7, 1.4], parede: [0.85, 0.9, 0.78], escChao: 6, escTrilha: 8, escParede: 11,
  fChao: 1, fParede: 1, rastro: 0.45, rugoso: 0.8, pe: 0.35, paredeMin: 0, faceta: 0.45, vista: 330, semSombra: true,
};

// casca nas costas, musgo no que olha para cima e no pé
function materialCasca(cor = '#e8dccb') {
  const m = new THREE.MeshStandardMaterial({ map: textura('floresta/casca_d', { cor: true }), normalMap: textura('floresta/casca_n'), normalScale: new THREE.Vector2(1.6, 1.6), vertexColors: true, roughness: 0.95, color: cor });
  const musgo = { value: textura('floresta/parede_d', { cor: true }) };
  m.onBeforeCompile = (s) => {
    s.uniforms.tMusgo = musgo;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo; varying vec3 vNm;')
      .replace('#include <fog_vertex>', `#include <fog_vertex>
vec4 pm = vec4(transformed, 1.); vec3 nm = objectNormal;
#ifdef USE_INSTANCING
pm = instanceMatrix * pm; nm = mat3(instanceMatrix) * nm;
#endif
vMundo = (modelMatrix * pm).xyz; vNm = normalize(mat3(modelMatrix) * nm);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tMusgo; varying vec3 vMundo; varying vec3 vNm;')
      .replace('#include <map_fragment>', `#include <map_fragment>
vec3 verde = texture2D(tMusgo, vec2(vMundo.x + vMundo.z, vMundo.y * 0.7 + vMundo.z) / 7.).rgb;
float manha = texture2D(tMusgo, vec2(vMundo.x - vMundo.z, vMundo.y) / 23.).g;
float musgo = smoothstep(0.22, 0.42, manha * 0.7 + max(vNm.y, 0.) * 0.5 + max(-vNm.z, 0.) * 0.12) ;
diffuseColor.rgb = mix(diffuseColor.rgb, verde * vec3(0.45, 0.85, 0.22) * vColor.g, musgo * 0.85);`);
  };
  m.customProgramCacheKey = () => 'casca';
  return m;
}

// tronco de raio 1 no pé; `raiz` é o quanto as raízes passam disso
function tronco(semente, { lados = 14, alto = 48, gomos = 12, raiz = 0.75, afina = 0.5 } = {}) {
  const g = new THREE.CylinderGeometry(1, 1, alto, lados, gomos, true).translate(0, alto / 2, 0);
  const p = g.attributes.position, uv = g.attributes.uv;
  const sombra = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / alto, y = t * t * alto * 0.65 + t * alto * 0.35; // mais anéis no pé
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const lobo = Math.max(0, Math.sin(a * 5 + semente) * 0.6 + Math.sin(a * 3 - semente * 2) * 0.4);
    const r = (1 - afina * y / alto) * (1 + raiz * Math.exp(-y / 1.3) * (0.25 + lobo * 1.3) + (ruido3(Math.cos(a) * 2 + semente, y * 0.3, Math.sin(a) * 2) - 0.5) * 0.3 + Math.sin(a * 11 + y * 0.2) * 0.025);
    p.setXYZ(i, Math.cos(a) * r + Math.sin(y * 0.09 + semente) * 0.25, y - (y < 0.1 ? 1.5 : 0), Math.sin(a) * r);
    uv.setXY(i, uv.getX(i) * 3, y / 8);
    sombra.fill(0.5 + 0.5 * liso(y / 6), i * 3, i * 3 + 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(sombra, 3));
  g.computeVertexNormals();
  return g;
}
// tronco deitado ou galho ao longo de z, com as pontas quebradas em lascas
function tora(raio, comp, semente, lados = 16) {
  const n = Math.max(4, Math.round(comp / 2.4));
  const g = new THREE.CylinderGeometry(raio, raio, comp, lados, n, false);
  const p = g.attributes.position, uv = g.attributes.uv;
  const cores = new Float32Array(p.count * 3).fill(0.85);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), h = Math.hypot(x, z);
    const ponta = Math.abs(y) > comp / 2 - 0.01;
    const r = 1 + (ruido3(x * 0.8 + semente, y * 0.35, z * 0.8) - 0.5) * 0.24 + Math.sin(a * 9 + y * 0.3) * 0.025;
    const lasca = ponta && h > 0.1 ? (ruido(a * 4 + semente, y) - 0.5) * raio * 1.1 * Math.sign(y) : 0;
    p.setXYZ(i, x * r, y + lasca, z * r);
    uv.setXY(i, uv.getX(i) * 3, (y + comp / 2) / 7);
    if (ponta && h < 0.1) cores.set([1.5, 1.05, 0.62], i * 3); // o miolo claro
  }
  g.setAttribute('color', new THREE.BufferAttribute(cores, 3));
  g.computeVertexNormals();
  return g.rotateX(Math.PI / 2);
}

// ---------- folhagem ----------
const ABETO = [[155, 200, 330, 402], [325, 232, 492, 427]];
const FRONDE = [[538, 55, 648, 470], [672, 12, 748, 392], [872, 55, 942, 462]];
const FOLHA = [[735, 515, 865, 715], [615, 720, 756, 922], [874, 715, 996, 905], [520, 815, 640, 985]];
const tons = (g, baixo, alto) => pintar(g, '#ffffff', (x, y) => baixo + (1 - baixo) * liso(y / alto));
function formas(sorte) {
  const copa = [0, 1].map((v) => {
    const l = [];
    for (let i = 0; i < 11; i++) {
      const comp = 7 + sorte() * 4;
      const g = pintar(cartao(comp * 1.05, comp, ABETO[(i + v) % 2], { dobras: 2, curva: -0.12 }));
      g.rotateX(-Math.PI / 2 + 0.2 + sorte() * 0.25).rotateZ((sorte() - 0.5) * 0.7).rotateY(i * 2.4 + v).translate(0, (sorte() - 0.5) * 5, 0);
      l.push(g);
    }
    return juntar(l);
  });
  const samambaia = [0, 1].map((v) => juntar([0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
    const alt = 2 + sorte() * 1.4;
    return tons(cartao(alt * 0.42, alt, FRONDE[(i + v) % 3], { dobras: 3, curva: 0.55 }).rotateX(0.25 + sorte() * 0.6).rotateY(i * 0.83 + sorte() * 0.4 + v), 0.35, 1.4);
  })));
  const capim = juntar([0, 1, 2].map((i) => tons(cartao(1.7, 0.85, [105, 892, 245, 975]).rotateY(i * 1.05), 0.4, 0.7)));
  const moita = juntar(Array.from({ length: 22 }, (_, i) => {
    const a = i * 2.4, h = sorte(), r = 0.3 + sorte() * 1.1;
    const g = cartao(0.55, 0.85, FOLHA[i % 4]).rotateX(-1 + sorte() * 0.7).rotateY(-a + Math.PI / 2);
    return tons(g.translate(Math.cos(a) * r, 0.2 + h * 1.5 * (1.4 - r), Math.sin(a) * r), 0.35, 1.5);
  }));
  return { copa, samambaia, capim, moita };
}

export function criar(ctx) {
  const { of, p, sorte, solo, brilha } = ctx, metal = of.metal;
  const casca = of.dono(materialCasca());
  const pedra = of.dono(materialRocha('floresta/parede_d', 'floresta/parede_n', { escala: 8, cor: '#aab09a' }));
  const galho = of.dono(materialFolha(ctx.uT, '#5f7c4e', { luz: 0.05, vento: 0.14 }));
  const verde = of.dono(materialFolha(ctx.uT, '#d8ee9c', { luz: 0.28, vento: 0.07 }));
  const poe = (mat, g, o, y = o.y, sombra = true) => of.lote(mat, no(g, o, y), o.x, o.z, { sombra });
  const lamina = (g) => { g.computeVertexNormals(); return g; };

  function faroisEm(o, raio, y) {
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4, w = local(o, Math.cos(a) * raio, y, Math.sin(a) * raio);
      of.lote(brilha, pintar(new THREE.BoxGeometry(0.34, 0.65, 0.34).translate(...w), new THREE.Color(...AMBAR)), o.x, o.z);
      of.halo(...w, new THREE.Color(0.45, 0.22, 0.03), 5);
    }
  }
  function pilar(o) {
    const chao = p.chao(o.x, o.z), r = o.raio * 0.98;
    poe(casca, tronco(o.id * 1.3, { lados: 20, alto: 46, gomos: 16, raiz: 0.22, afina: 0.25 }).scale(r, 1, r), o, chao - 0.3);
    // cinta de ferro com farol: o que diz de longe que aquele tronco está na pista
    of.lote(metal, no(peca(new THREE.CylinderGeometry(r * 1.12, r * 1.14, 0.55, 18, 1, true), '#4a3426', { y: 4.2, metal: METAL.ferrugem }), o, chao), o.x, o.z);
    faroisEm(o, r * 1.2, chao + 4.2);
  }
  function muro(o) {
    const s = Math.sign(o.lado), comp = o.meioLarg * 2 + 5;
    poe(casca, tora(1.95, comp, o.id).scale(1, 1.02, 1), { ...o, ...coords(o, 0, s * 2.5) }, o.y + 1.8);
    // cotocos de galho e a placa de raiz no pé da parede
    for (let i = 0; i < 3; i++) poe(casca, tora(0.36, 1.4, i + o.id, 8).rotateX(-Math.PI / 2 + (i - 1) * 0.5).rotateZ((i - 1) * 0.4), { ...o, ...coords(o, (i - 1) * 0.6, s * (i * 6 - 4)) }, o.y + 3.2);
    poe(casca, tronco(o.id, { lados: 12, alto: 4, gomos: 6, raiz: 1.1, afina: 0.3 }).scale(2.2, 1, 2.2).rotateX(-s * Math.PI / 2), { ...o, ...coords(o, 0, s * (o.meioLarg + 2)) }, o.y + 1.8);
  }
  const coords = (o, x, z) => { const [a, , b] = local(o, x, 0, z); return { x: a, z: b }; };
  function viga(o) {
    const s = Math.sign(o.lado), meio = o.y0 + 1.3, comp = o.meioLarg * 2 + 6;
    const g = tora(1.28, comp, o.id * 3, 14);
    const v = g.attributes.position;
    for (let i = 0; i < v.count; i++) {
      const t = (v.getZ(i) * s + comp / 2) / comp; // 0 na ponta livre, 1 na parede
      v.setX(i, v.getX(i) * (0.8 + 0.3 * t)); v.setY(i, v.getY(i) * (0.8 + 0.3 * t) + Math.sin(t * 9 + o.id) * 0.14);
    }
    poe(casca, lamina(g), { ...o, ...coords(o, 0, s * 3) }, meio);
    // barbas de musgo por baixo, sem passar do que a colisão cobre
    for (let d = 2; d < o.meioLarg * 2 - 2; d += 2.6 + sorte() * 3) {
      const h = 0.5 + sorte() * 0.55;
      poe(verde, tons(cartao(0.9, h, [105, 892, 245, 975]).rotateZ(Math.PI).rotateY(Math.PI / 2), -1, 1), { ...o, ...coords(o, (sorte() - 0.5), s * (d - o.meioLarg)) }, o.y0 + h * 0.75, false);
    }
    // o tronco de onde o galho sai
    const w = coords(o, 0, s * (o.meioLarg + 3.5));
    of.lote(casca, tronco(o.id, { lados: 14, alto: 30, raiz: 0.5 }).scale(2.4, 1, 2.4).translate(w.x, o.y - 1, w.z), o.x, o.z, { sombra: true });
  }

  // raízes grossas descendo o barranco até a beira da pista
  function raizes(q, r) {
    let gx = p.parede(q.x + 3, q.z) - p.parede(q.x - 3, q.z), gz = p.parede(q.x, q.z + 3) - p.parede(q.x, q.z - 3);
    const g = Math.hypot(gx, gz);
    if (g < 0.5 || p.parede(q.x, q.z) > 10) return;
    gx /= g; gz /= g;
    for (const giro of [-0.55, 0.1, 0.7]) {
      if (sorte() < 0.25) continue;
      const a = giro + (sorte() - 0.5) * 0.4, dx = -gx * Math.cos(a) + gz * Math.sin(a), dz = -gz * Math.cos(a) - gx * Math.sin(a);
      const pontos = [];
      for (let i = 0; i < 6; i++) {
        const d = r * 0.7 + i * (r * 0.7 + 0.5), vira = Math.sin(i * 1.7 + giro * 9) * 0.6;
        const x = q.x + dx * d - dz * vira, z = q.z + dz * d + dx * vira;
        if (p.parede(x, z) < 1) break;
        pontos.push(new THREE.Vector3(x, solo(x, z) + (i ? 0.12 : r), z));
      }
      if (pontos.length < 3) continue;
      const curva = new THREE.CatmullRomCurve3(pontos), t = new THREE.TubeGeometry(curva, 10, r * 0.24, 5);
      const pos = t.attributes.position, c = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        const u = Math.floor(i / 6) / 10;
        curva.getPointAt(u, c);
        pos.setXYZ(i, c.x + (pos.getX(i) - c.x) * (1 - 0.75 * u), c.y + (pos.getY(i) - c.y) * (1 - 0.75 * u), c.z + (pos.getZ(i) - c.z) * (1 - 0.75 * u));
      }
      of.lote(casca, pintar(t, '#c8c0b0'), q.x, q.z, { alcance: 170 });
    }
  }
  function decorar() {
    const f = formas(sorte);
    const tons3 = ['#ffffff', '#d8ccbc', '#f4ece0', '#beb4a8'];
    const perto = [0, 1].map((i) => tronco(i * 5.1 + 1, { lados: 13, gomos: 9 }));
    const longe = tronco(3.3, { lados: 7, gomos: 4, raiz: 0.5, afina: 0.7 });
    const pousa = (nome, g, mat, q, o, op, y = solo(q.x, q.z)) => of.copia(nome, g, mat, { x: q.x, y, z: q.z, ry: sorte() * 6.3, ...o }, op);
    const copaEm = (q, y, alt, r) => {
      for (const [h, s] of [[18 + sorte() * 5, 0.9 + sorte() * 0.4], [27 + sorte() * 7, 1.3 + sorte() * 0.5], [39 + sorte() * 6, 1.8 + sorte() * 0.5]]) {
        if (h > alt) continue;
        const i = Math.floor(sorte() * 2);
        of.copia(`copa${i}`, f.copa[i], galho, { x: q.x, y: y + h, z: q.z, ry: sorte() * 6.3, s: s * (0.8 + r * 0.12) }, { alcance: 290, regiao: 360, ralo: true });
      }
    };
    aoLongo(p, sorte, 19, [4, 14], 3, (q) => {
      const r = 1.35 + sorte() ** 1.4 * 1.8;
      if (p.parede(q.x, q.z) < r * 1.9 + 1) return;
      const i = Math.floor(sorte() * 2), sy = 0.85 + sorte() * 0.35, y = p.chao(q.x, q.z) - 0.4;
      const base = Math.min(y, solo(q.x, q.z)) - 0.3;
      of.copia(`tronco${i}`, perto[i], casca, { x: q.x, y: base, z: q.z, ry: sorte() * 6.3, sx: r, sz: r, sy, cor: tons3[Math.floor(sorte() * 4)] }, { sombra: true, alcance: 270 });
      copaEm(q, base, 48 * sy, r);
      raizes(q, r);
    });
    aoLongo(p, sorte, 16, [16, 33], 14, (q) => {
      const r = 1.2 + sorte() * 1.4, y = solo(q.x, q.z) - 1;
      of.copia('longe', longe, casca, { x: q.x, y, z: q.z, ry: sorte() * 6.3, sx: r, sz: r, sy: 0.8 + sorte() * 0.5, cor: '#a49e94' }, { regiao: 360, ralo: true });
      if (sorte() < 0.6) copaEm(q, y, 40, r);
    });
    // o miolo dos circuitos e o fundo: troncos ralos para a névoa ter o que esconder
    for (let k = 3; k < p.nz - 3; k += 7) for (let i = 3; i < p.nx - 3; i += 7) {
      if (p.borda[k * p.nx + i] < 33 || sorte() < 0.65) continue;
      const q = { x: p.x0 + (i + sorte() * 4 - 2) * 4, z: p.z0 + (k + sorte() * 4 - 2) * 4 }, r = 1.4 + sorte() * 1.6;
      of.copia('longe', longe, casca, { x: q.x, y: p.chao(q.x, q.z) - 3, z: q.z, ry: sorte() * 6.3, rz: (sorte() - 0.5) * 0.12, sx: r, sz: r, sy: 1, cor: '#8c8880' }, { regiao: 360 });
    }
    // chão da mata
    aoLongo(p, sorte, 5.5, [1, 8], 1.3, (q) => {
      const i = Math.floor(sorte() * 2), s = 0.8 + sorte() * 1.1;
      if (p.parede(q.x, q.z) < s * 1.2) return; // as folhas não passam da beira
      pousa(`samambaia${i}`, f.samambaia[i], verde, q, { s }, { alcance: 130, regiao: 220, ralo: true });
    });
    aoLongo(p, sorte, 4, [0.7, 4], 0.9, (q) => pousa('capim', f.capim, verde, q, { s: 0.6 + sorte() * 0.8 }, { detalhe: 1, alcance: 90, regiao: 220 }, p.chao(q.x, q.z) - 0.05));
    aoLongo(p, sorte, 11, [2, 14], 2.6, (q) => {
      const s = 0.8 + sorte() * 1.3;
      if (p.parede(q.x, q.z) >= s * 1.6) pousa('moita', f.moita, verde, q, { s }, { alcance: 180, ralo: true });
    });
    const pedras = [1, 2].map((i) => rocha(i * 9.7, 1, { sx: 1.2, sy: 0.8 }));
    aoLongo(p, sorte, 11, [1.5, 9], 2, (q) => {
      const s = 0.7 + sorte() ** 2 * 2.8, i = Math.floor(sorte() * 2);
      if (p.parede(q.x, q.z) < s * 1.45 + 0.5) return;
      pousa(`pedra${i}`, pedras[i], pedra, q, { s }, { sombra: true, alcance: 260, ralo: true }, Math.min(solo(q.x, q.z), p.chao(q.x, q.z)) - s * 0.3);
    });
    // troncos caídos ao longo da beira
    aoLongo(p, sorte, 64, [3, 8], 2.6, (q, lado) => {
      if (sorte() < 0.3 || !cabe(p, q, q.dx, q.dz, 9)) return;
      const r = 0.7 + sorte() * 0.8;
      const g = tora(r, 8 + sorte() * 8, sorte() * 40, 11).rotateX((sorte() - 0.5) * 0.14).applyMatrix4(matriz(q.x, p.chao(q.x, q.z) + r * 0.7, q.z, rumo(q.dx, q.dz) + Math.PI / 2 + (sorte() - 0.5) * 0.3));
      of.lote(casca, g, q.x, q.z, { sombra: true, alcance: 250 });
    });
    // o ferro-velho que a mata engoliu
    const sucata = carcacas();
    aoLongo(p, sorte, 260, [3, 5], 2.6, (q, lado, k, m) => {
      if (!cabe(p, q, q.dx, q.dz, 8)) return;
      const i = Math.floor(sorte() * sucata.length), pe = p.ponto(k, m, lado * (p.ponto(k, m).larga - 1));
      of.lote(metal, sucata[i].clone().applyMatrix4(matriz(q.x, p.chao(pe.x, pe.z) - 0.7, q.z, rumo(q.dx, q.dz) + (sorte() - 0.5) * 0.6, 0, (sorte() - 0.5) * 0.25, 0.8)), q.x, q.z, { sombra: true, alcance: 250 });
    });
    sucata.forEach((g) => g.dispose());
    // estacas com refletor
    const estaca = juntar([barra([0, -0.5, 0], [0, 2.1, 0], 0.26, '#2c241c', { pintura: 0.95 }), peca(new THREE.BoxGeometry(0.4, 0.4, 0.4), '#2a2622', { y: 2.2, metal: METAL.gasto })]);
    const olho = pintar(new THREE.BoxGeometry(0.46, 0.2, 0.46).translate(0, 2.22, 0).toNonIndexed(), new THREE.Color(...AMBAR));
    p.fitas.forEach((fita, k) => {
      for (let m = 6; m < fita.comprimento; m += 22) for (const s of [-1, 1]) {
        const q = p.ponto(k, m, s * (p.ponto(k, m).larga + 0.9));
        if (p.parede(q.x, q.z) < 0.4 || p.abismoEm(k, m, 4)) continue;
        const t = matriz(q.x, p.chao(q.x, q.z) - 0.1, q.z, rumo(q.dx, q.dz));
        of.lote(metal, estaca.clone().applyMatrix4(t), q.x, q.z, { alcance: 220 });
        of.lote(brilha, olho.clone().applyMatrix4(t), q.x, q.z);
      }
    });
    estaca.dispose(); olho.dispose();
    feixes();
  }
  // réstias de sol descendo pela neblina
  function feixes() {
    const luz = of.dono(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    const P = [], C = [], ind = [];
    const perfil = [0, 0.55, 1, 0.55, 0];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) {
      const t = j / 3, x = (i / 4 - 0.5) * (13 + t * 4), forca = perfil[i] * [0, 1, 0.7, 0][j] * 0.045;
      P.push(x, t * 46, 0); C.push(forca, forca * 1.02, forca * 0.86);
    }
    for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) { const a = j * 5 + i; ind.push(a, a + 1, a + 5, a + 1, a + 6, a + 5); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.setIndex(ind);
    const d = ctx.palco.dirSol, incl = Math.acos(d.y), az = Math.atan2(d.x, d.z);
    aoLongo(p, sorte, 100, [-14, 12], -40, (q) => {
      if (sorte() < 0.45) return;
      of.copia('feixe', g, luz, { x: q.x, y: p.chao(q.x, q.z) - 2, z: q.z, ry: az, rx: incl * 0.8, s: 0.7 + sorte() * 0.8 }, { alcance: 160, regiao: 400, ralo: true });
    });
  }
  return { pilar, muro, viga, decorar };
}
