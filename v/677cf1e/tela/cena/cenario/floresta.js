// Mata velha na neblina: troncos gigantes com raiz, copa fechando lá em cima, samambaia, musgo e sucata engolida.
import { ruido } from '../../../nucleo/aleatorio.js';
import { THREE, Tinta, METAL, textura, peca, juntar } from '../base.js';
import { malha } from '../malha.js';
import { aoLongo, cabe, liso, matriz, pintar, ruido3, rumo } from './comum.js';
import { materialPlanta, emPe, cruzado, impostora, roseta, copa, criarBosque, cogumelos } from './planta.js';
import { AMBAR, barra, no, local } from './pecas.js';
import { carcacas } from './deserto.js';

export const MALHAS = ['pedra1', 'pedra2', 'toco', 'caido', 'raizes'].map((n) => `floresta/${n}`);

export const CFG = {
  chao: [0.95, 1.05, 0.7], trilha: [1.15, 0.9, 0.62], parede: [0.95, 0.95, 0.8], escChao: 6, escTrilha: 8, escParede: 11,
  rastro: 0.3, pe: 0.35, paredeMin: 0, vista: 300, semSombra: true,
};

// casca ou pedra escaneada, com musgo no que olha para cima e do lado da sombra
function materialCasca({ tex = 'floresta/casca', cor = '#d6c6ae', escaneado = false, musgo: quanto = 0.22 } = {}) {
  const t = (n, c) => { const x = textura(`${tex}_${n}`, { cor: c }); if (escaneado) x.flipY = false; return x; };
  const m = new Tinta({ map: t('d', true), vertexColors: true, color: cor });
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
vec3 verde = texture2D(tMusgo, vec2(vMundo.x + vMundo.z, vMundo.y * 0.7 + vMundo.z) / 3.1).rgb;
float manha = texture2D(tMusgo, vec2(vMundo.x - vMundo.z, vMundo.y) / 17.).g;
float musgo = smoothstep(${quanto.toFixed(2)}, ${(quanto + 0.16).toFixed(2)}, manha * 0.7 + max(vNm.y, 0.) * 0.45 + max(-vNm.z, 0.) * 0.16);
diffuseColor.rgb = mix(diffuseColor.rgb, verde * vec3(0.5, 0.95, 0.2) * vColor.g, musgo * 0.9);`);
  };
  m.customProgramCacheKey = () => `casca${quanto}`;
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
    const r = (1 - afina * y / alto) * (1 + raiz * Math.exp(-y / 1.3) * (0.25 + lobo * 1.3) + (ruido3(Math.cos(a) * 2 + semente, y * 0.3, Math.sin(a) * 2) - 0.5) * 0.3 - Math.abs(Math.sin(a * 6 + y * 0.13 + semente + ruido3(a * 2, y * 0.2, semente) * 4)) * 0.11);
    p.setXYZ(i, Math.cos(a) * r + Math.sin(y * 0.09 + semente) * 0.25, y - (y < 0.1 ? 1.5 : 0), Math.sin(a) * r);
    uv.setXY(i, uv.getX(i) * 3, y / 8);
    sombra.fill(0.5 + 0.5 * liso(y / 6), i * 3, i * 3 + 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(sombra, 3));
  g.computeVertexNormals();
  return g;
}
// o fuste com os tocos dos galhos que caíram
function fuste(sorte, semente, op, tocos = 3) {
  const l = [tronco(semente, op)], alto = op.alto ?? 48;
  for (let i = 0; i < tocos; i++) {
    const y = 4 + sorte() * alto * 0.45, lg = 0.5 + sorte() * sorte() * 2.6, r = 1 - (op.afina ?? 0.5) * y / alto;
    const g = pintar(new THREE.CylinderGeometry(0.03, 0.15 + sorte() * 0.1, lg, 3, 1, true).translate(0, lg / 2, 0), '#b8b0a2');
    l.push(g.rotateZ(-1.35 - sorte() * 0.5).translate(r * 0.85, y, 0).rotateY(sorte() * 6.3));
  }
  return juntar(l);
}
// tronco deitado ou galho ao longo de z, com as pontas quebradas em lascas
function tora(raio, comp, semente, lados = 16) {
  const n = Math.max(3, Math.round(comp / 4));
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

export function criar(ctx) {
  const { of, p, sorte, solo, brilha } = ctx, metal = of.metal, nivel = () => ctx.palco.nivel;
  const casca = of.dono(materialCasca());
  const agulha = of.dono(materialPlanta(ctx.uT, ctx.palco.dirSol, { cor: '#c2d0a4', vento: 0.11 }));
  const erva = of.dono(materialPlanta(ctx.uT, ctx.palco.dirSol, { cor: '#ffffff', vento: 0.05, atravessa: 0.8 }));
  const longe = of.dono(materialPlanta(ctx.uT, ctx.palco.dirSol, { cor: '#8c9e80', vento: 0, atravessa: 0.15 }));
  // nos obstáculos a casca é mais clara e tem menos musgo: saltam aos olhos
  const lenho = of.dono(materialCasca({ cor: '#fff0da', musgo: 0.5 }));
  const bosque = criarBosque(of, nivel);
  // as copas dos troncos da pista entram no mesmo bosque das árvores
  const altas = [];
  const lamina = (g) => { g.computeVertexNormals(); return g; };
  const poe = (mat, g, o, y = o.y) => of.lote(mat, no(g, o, y), o.x, o.z);
  function faroisEm(o, raio, y) {
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4, w = local(o, Math.cos(a) * raio, y, Math.sin(a) * raio);
      of.lote(brilha, pintar(new THREE.BoxGeometry(0.34, 0.65, 0.34).translate(...w), new THREE.Color(...AMBAR)), o.x, o.z);
      of.halo(...w, new THREE.Color(0.45, 0.22, 0.03), 5);
    }
  }
  function pilar(o) {
    const chao = p.chao(o.x, o.z), r = o.raio * 0.98;
    poe(lenho, tronco(o.id * 1.3, { lados: 16, alto: 46, gomos: 9, raiz: 0.22, afina: 0.25 }).scale(r, 1, r), o, chao - 0.3);
    altas.push({ x: o.x, y: chao - 0.3, z: o.z, ry: o.id, sx: 1.1, sz: 1.1, sy: 1 });
    // cinta de ferro com farol: o que diz de longe que aquele tronco está na pista
    of.lote(metal, no(peca(new THREE.CylinderGeometry(r * 1.12, r * 1.14, 0.55, 12, 1, true), '#4a3426', { y: 4.2, metal: METAL.ferrugem }), o, chao), o.x, o.z);
    faroisEm(o, r * 1.2, chao + 4.2);
  }
  function muro(o) {
    const s = Math.sign(o.lado), comp = o.meioLarg * 2 + 5;
    poe(lenho, tora(1.95, comp, o.id, 11).scale(1, 1.02, 1), { ...o, ...coords(o, 0, s * 2.5) }, o.y + 1.8);
    // cotocos de galho e a placa de raiz no pé da parede
    for (let i = 0; i < 3; i++) poe(lenho, tora(0.36, 1.4, i + o.id, 8).rotateX(-Math.PI / 2 + (i - 1) * 0.5).rotateZ((i - 1) * 0.4), { ...o, ...coords(o, (i - 1) * 0.6, s * (i * 6 - 4)) }, o.y + 3.2);
    poe(lenho, tronco(o.id, { lados: 12, alto: 4, gomos: 6, raiz: 1.1, afina: 0.3 }).scale(2.2, 1, 2.2).rotateX(-s * Math.PI / 2), { ...o, ...coords(o, 0, s * (o.meioLarg + 2)) }, o.y + 1.8);
  }
  const coords = (o, x, z) => { const [a, , b] = local(o, x, 0, z); return { x: a, z: b }; };
  function viga(o) {
    const s = Math.sign(o.lado), meio = o.y0 + 1.3, comp = o.meioLarg * 2 + 6;
    const g = tora(1.28, comp, o.id * 3, 10);
    const v = g.attributes.position;
    for (let i = 0; i < v.count; i++) {
      const t = (v.getZ(i) * s + comp / 2) / comp; // 0 na ponta livre, 1 na parede
      v.setX(i, v.getX(i) * (0.8 + 0.3 * t)); v.setY(i, v.getY(i) * (0.8 + 0.3 * t) + Math.sin(t * 9 + o.id) * 0.14);
    }
    poe(lenho, lamina(g), { ...o, ...coords(o, 0, s * 3) }, meio);
    // barbas de musgo por baixo, sem passar do que a colisão cobre
    for (let d = 2; d < o.meioLarg * 2 - 2; d += 4.5 + sorte() * 4) {
      const h = 0.5 + sorte() * 0.55;
      poe(erva, emPe('capim', h * 0.8, { escuro: 0.8 }).rotateZ(Math.PI).rotateY(Math.PI / 2), { ...o, ...coords(o, (sorte() - 0.5), s * (d - o.meioLarg)) }, o.y0 + h * 0.6);
    }
    // o tronco de onde o galho sai
    const w = coords(o, 0, s * (o.meioLarg + 3.5));
    of.lote(casca, tronco(o.id, { lados: 9, alto: 30, gomos: 5, raiz: 0.5 }).scale(2.4, 1, 2.4).translate(w.x, o.y - 1, w.z), o.x, o.z);
  }

  // raízes grossas descendo o barranco até a beira da pista
  function raizes(q, r) {
    let gx = p.parede(q.x + 3, q.z) - p.parede(q.x - 3, q.z), gz = p.parede(q.x, q.z + 3) - p.parede(q.x, q.z - 3);
    const g = Math.hypot(gx, gz);
    if (g < 0.5 || p.parede(q.x, q.z) > 10) return;
    gx /= g; gz /= g;
    for (const giro of [-0.55, 0.7]) {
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
      const curva = new THREE.CatmullRomCurve3(pontos), t = new THREE.TubeGeometry(curva, 5, r * 0.28, 4);
      const pos = t.attributes.position, c = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        const u = Math.floor(i / 5) / 5;
        curva.getPointAt(u, c);
        pos.setXYZ(i, c.x + (pos.getX(i) - c.x) * (1 - 0.75 * u), c.y + (pos.getY(i) - c.y) * (1 - 0.75 * u), c.z + (pos.getZ(i) - c.z) * (1 - 0.75 * u));
      }
      of.lote(casca, pintar(t, '#c8c0b0'), q.x, q.z, { alcance: 130 });
    }
  }
  function decorar() {
    const alea = (a, b) => a + sorte() * (b - a);
    const TONS = ['#ffffff', '#d8ccbc', '#f4ece0', '#bcb2a6'];
    const jovens = [], samambaias = [], capins = [], raizes3 = [], pedras = [], tocos = [], caidos = [], fungos = [], fustes = [], copas = [];
    const chaoEm = (x, z) => Math.min(solo(x, z), p.chao(x, z));
    const item = (q, y, s, extra) => ({ x: q.x, y, z: q.z, ry: sorte() * 6.3, s, ...extra });
    // as árvores velhas da beira
    aoLongo(p, sorte, 15, [3, 15], 3, (q) => {
      const r = 0.9 + sorte() ** 1.6 * 2.1;
      if (p.parede(q.x, q.z) < r * 1.9 + 1) return;
      const sy = alea(0.85, 1.2), y = chaoEm(q.x, q.z) - 0.5, ry = sorte() * 6.3, e = 0.8 + r * 0.13;
      fustes.push({ x: q.x, y, z: q.z, ry, sx: r, sz: r, sy, cor: TONS[Math.floor(sorte() * 4)] });
      copas.push({ x: q.x, y, z: q.z, ry, sx: e, sz: e, sy });
      if (sorte() < 0.4) raizes3.push({ x: q.x, y: y + 0.35, z: q.z, ry: sorte() * 6.3, s: r * 0.85 });
      for (let i = 0; i < 2; i++) {
        const a = sorte() * 6.3, x = q.x + Math.cos(a) * r * 1.5, z = q.z + Math.sin(a) * r * 1.5;
        if (p.parede(x, z) > 0.6) (i ? samambaias : fungos).push({ x, y: solo(x, z), z, ry: sorte() * 6.3, s: i ? alea(0.8, 1.4) : alea(0.8, 1.6) });
      }
      raizes(q, r);
    });
    // abetos novos preenchem o vão entre os troncos
    aoLongo(p, sorte, 28, [7, 32], 4, (q) => {
      const s = alea(0.55, 1.15);
      if (p.parede(q.x, q.z) >= s * 4.5) jovens.push(item(q, chaoEm(q.x, q.z) - 0.3, s));
    });
    // fundo: o miolo dos circuitos e o que fica além da beira
    for (let k = 2; k < p.nz - 2; k += 4) for (let i = 2; i < p.nx - 2; i += 4) {
      const b = p.borda[k * p.nx + i];
      if (b < 17 || sorte() < (b < 60 ? 0.55 : 0.75)) continue;
      const q = { x: p.x0 + (i + alea(-1.6, 1.6)) * 4, z: p.z0 + (k + alea(-1.6, 1.6)) * 4 }, e = alea(0.9, 1.5);
      const arvore = { x: q.x, y: chaoEm(q.x, q.z) - 1.5, z: q.z, ry: sorte() * 6.3, sx: e, sz: e, sy: alea(0.6, 1.2) };
      fustes.push(arvore); copas.push(arvore);
    }
    // chão da mata, denso na beira
    // deita a planta no barranco, senão metade dela fica enterrada
    const noChao = (x, z, ry) => {
      const gx = (solo(x + 0.8, z) - solo(x - 0.8, z)) / 1.6, gz = (solo(x, z + 0.8) - solo(x, z - 0.8)) / 1.6, c = Math.cos(ry), sn = Math.sin(ry);
      return { rz: Math.atan(gx * c - gz * sn) * 0.85, rx: -Math.atan(gx * sn + gz * c) * 0.85 };
    };
    const samambaia = (q) => {
      const s = alea(0.8, 2.1);
      if (p.parede(q.x, q.z) < s * 0.8) return;
      const ry = sorte() * 6.3;
      samambaias.push({ x: q.x, y: solo(q.x, q.z) + 0.05, z: q.z, ry, s, sy: s * alea(0.8, 1.4), ...noChao(q.x, q.z, ry) });
    };
    aoLongo(p, sorte, 4, [0.5, 8], 0.7, samambaia);
    aoLongo(p, sorte, 7, [6, 24], 2, samambaia);
    aoLongo(p, sorte, 4, [0, 3.5], 0.5, (q) => capins.push(item(q, p.chao(q.x, q.z) - 0.08, alea(0.9, 1.8))));
    aoLongo(p, sorte, 11, [1, 11], 1, (q) => {
      const s = 0.3 + sorte() ** 2 * 1.1;
      if (p.parede(q.x, q.z) >= s * 1.8 + 0.3) pedras.push(item(q, chaoEm(q.x, q.z) - s * 0.45, s, { rx: alea(-0.2, 0.2), rz: alea(-0.2, 0.2) }));
    });
    aoLongo(p, sorte, 40, [2.5, 12], 2.5, (q) => tocos.push(item(q, chaoEm(q.x, q.z) - 0.15, alea(1, 2.2))));
    // troncos caídos ao longo da beira
    aoLongo(p, sorte, 46, [3, 12], 2.6, (q) => {
      const s = alea(1.3, 2.4);
      if (!cabe(p, q, q.dx, q.dz, s * 2.2)) return;
      caidos.push(item(q, chaoEm(q.x, q.z) - 0.15, s, { ry: rumo(q.dx, q.dz) + alea(-0.35, 0.35), rz: alea(-0.08, 0.08) }));
      fungos.push(item(q, chaoEm(q.x, q.z) + s * 0.9, alea(0.8, 1.4)));
    });
    // ---------- espécies e faixas de detalhe ----------
    const perto = fuste(sorte, 1, { lados: 11, gomos: 7 }), meio = tronco(1, { lados: 6, gomos: 3, raiz: 0.5 });
    const copaPerto = copa(sorte, { n: 34, de: 19, ate: 47, comp: 10, nu: 2, nv: 2, larg: 1.3 });
    const copaMeio = copa(sorte, { n: 13, de: 21, ate: 47, comp: 12, nu: 1, nv: 1, larg: 1.7 });
    bosque.especie(fustes, [{ ate: 55, malhas: [[perto, casca]] }, { de: 55, ate: 140, malhas: [[meio, casca]] }], { atras: 30, folga: 20 });
    // longe, a árvore inteira é uma foto em dois cartões
    bosque.especie([...copas, ...altas], [{ ate: 50, malhas: [[copaPerto, agulha]] }, { de: 50, ate: 140, malhas: [[copaMeio, agulha]] }, { de: 140, ate: 300, malhas: [[impostora('arvore0', 47), longe]] }], { folga: 20 });
    const novo = juntar([copa(sorte, { n: 16, de: 0.8, ate: 13, comp: 5.4, nu: 1, nv: 2, fuste: 0.1 })]);
    bosque.especie(jovens, [{ ate: 40, malhas: [[novo, agulha]] }, { de: 40, ate: 170, malhas: [[cruzado('ramo2', 13.5, 2, { escuro: 0.35 }), agulha]] }]);
    bosque.especie(samambaias, [{ ate: 40, malhas: [[roseta(1.3, 0.6, 2), erva]] }, { de: 40, ate: 90, malhas: [[cruzado('moita_s', 1.2), erva]] }], { ralo: true });
    bosque.especie(capins, [{ ate: 50, malhas: [[cruzado('capim', 0.85), erva]] }], { ralo: true });
    const escaneado = (n, op) => of.dono(materialCasca({ tex: `floresta/${n}`, escaneado: true, cor: '#d0ccc0', ...op }));
    const forma = (n, nivelDe) => pintar(malha(`floresta/${n}`, nivelDe), '#ffffff', (x, y) => 0.5 + 0.5 * liso(y * 1.5 + 0.2));
    // a versão de 200 a 400 triângulos basta até bem perto
    const lod = (n, ate) => [{ ate, malhas: [[forma(n, 1), mats[n]]] }];
    const mats = { pedra1: escaneado('pedra1', { musgo: 0.3 }), toco: escaneado('toco'), caido: escaneado('caido'), raizes: escaneado('raizes', { cor: '#b0a494' }) };
    bosque.especie(pedras, lod('pedra1', 90), { atras: 20 });
    bosque.especie(tocos, lod('toco', 80));
    bosque.especie(caidos, lod('caido', 130), { atras: 20 });
    bosque.especie(raizes3, lod('raizes', 45));
    const fungo = of.dono(new Tinta({ vertexColors: true }));
    bosque.especie(fungos, [{ ate: 40, malhas: [[cogumelos(sorte), fungo]] }]);
    ctx.aoDesenhar.push(bosque.atualizar);

    // o ferro-velho que a mata engoliu
    const sucata = carcacas();
    aoLongo(p, sorte, 300, [3, 5], 2.6, (q, lado, k, m) => {
      if (!cabe(p, q, q.dx, q.dz, 8)) return;
      const i = Math.floor(sorte() * sucata.length), pe = p.ponto(k, m, lado * (p.ponto(k, m).larga - 1));
      of.lote(metal, sucata[i].clone().applyMatrix4(matriz(q.x, p.chao(pe.x, pe.z) - 0.7, q.z, rumo(q.dx, q.dz) + (sorte() - 0.5) * 0.6, 0, (sorte() - 0.5) * 0.25, 0.8)), q.x, q.z, { alcance: 280 });
    });
    sucata.forEach((g) => g.dispose());
    // estacas com refletor
    const estaca = juntar([barra([0, -0.5, 0], [0, 2.1, 0], 0.26, '#2c241c', { pintura: 0.95 }), peca(new THREE.BoxGeometry(0.4, 0.4, 0.4), '#2a2622', { y: 2.2, metal: METAL.gasto })]);
    const olho = pintar(new THREE.BoxGeometry(0.46, 0.2, 0.46).translate(0, 2.22, 0).toNonIndexed(), new THREE.Color(...AMBAR));
    p.fitas.forEach((fita, k) => {
      for (let m = 6; m < fita.comprimento; m += 36) for (const s of [-1, 1]) {
        const q = p.ponto(k, m, s * (p.ponto(k, m).larga + 0.9));
        if (p.parede(q.x, q.z) < 0.4 || p.abismoEm(k, m, 4)) continue;
        const t = matriz(q.x, p.chao(q.x, q.z) - 0.1, q.z, rumo(q.dx, q.dz));
        of.lote(metal, estaca.clone().applyMatrix4(t), q.x, q.z, { alcance: 280 });
        of.lote(brilha, olho.clone().applyMatrix4(t), q.x, q.z);
      }
    });
    estaca.dispose(); olho.dispose();
  }
  return { pilar, muro, viga, decorar };
}
