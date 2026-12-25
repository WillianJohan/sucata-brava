// A mata por dentro: folha fotografada (arte/floresta/plantas_*), troca de detalhe por distância, névoa, réstias e sombra da copa.
import { ruido } from '../../../nucleo/aleatorio.js';
import { THREE, Tinta, textura, juntar } from '../base.js';
import { liso, matriz, pintar } from './comum.js';

// onde cada foto está no atlas de 2048: [x0, y0, x1, y1]
export const FOTO = {
  ramo0: [6, 411, 506, 1018], ramo1: [518, 440, 1018, 1018], ramo2: [1030, 304, 1530, 1018], ramo3: [1542, 583, 2042, 1018],
  arvore0: [6, 1087, 506, 2042], arvore1: [518, 1083, 1018, 2042], topo: [1030, 1054, 1530, 1506], arbusto: [1564, 1030, 2020, 1530],
  moita_s: [1030, 1777, 1530, 2042], capim: [1542, 1585, 2042, 1786], seco: [1579, 1798, 2005, 2042],
};

// ---------- folha ----------
export function materialPlanta(uT, dirSol, { cor = '#ffffff', vento = 0.1, atravessa = 1 } = {}) {
  const atlas = (n, c) => textura(`floresta/plantas_${n}`, { cor: c, repete: false, nitida: 8 });
  const m = new Tinta({ map: atlas('d', true), alphaMap: atlas('a'), color: cor, vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = uT;
    s.uniforms.uSol = { value: dirSol };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
float fase = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.53 + position.x * 0.3 + position.z * 0.4;
float solto = min(1., length(position.xz) * 0.25 + position.y * 0.1);
transformed.y += sin(uT * 1.6 + fase) * ${vento.toFixed(3)} * solto;
transformed.x += sin(uT * 1.1 + fase * 1.3) * ${(vento * 0.6).toFixed(3)} * solto;
#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSol;')
      // ao longe o mipmap come as agulhas: devolve a cobertura conforme o nível usado
      .replace('#include <alphatest_fragment>', `
vec2 tx = vAlphaMapUv * 2048.;
float mip = max(0., 0.5 * log2(max(dot(dFdx(tx), dFdx(tx)), dot(dFdy(tx), dFdy(tx)))));
diffuseColor.a *= 1. + mip * 0.3;
if (diffuseColor.a < 0.42) discard;
diffuseColor.a = 1.;`)
      // a normal é a do volume da copa, igual dos dois lados do cartão
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal *= faceDirection;')
      // o sol atravessa a folha: forte contra a luz, fraco de resto
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
float contra = pow(max(0., dot(-normalize(vViewPosition), normalize((viewMatrix * vec4(uSol, 0.)).xyz))), 4.);
totalEmissiveRadiance += diffuseColor.rgb * vec3(1.5, 1.45, 0.55) * (0.06 + 1.3 * contra) * vColor.g * ${atravessa.toFixed(2)};`);
  };
  m.customProgramCacheKey = () => `planta${vento}${atravessa}`;
  return m;
}

// ---------- cartões ----------
// grade de cartão: `f(u, v)` dá o ponto, `n(p)` a normal e `c(u, v)` a claridade
function grade([x0, y0, x1, y1], nu, nv, f, n, c) {
  const P = [], N = [], U = [], C = [], I = [], a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv;
    a.set(...f(u, v)); b.set(...n(a, u, v)).normalize();
    P.push(a.x, a.y, a.z); N.push(b.x, b.y, b.z);
    U.push((x0 + u * (x1 - x0)) / 2048, 1 - (y1 - v * (y1 - y0)) / 2048);
    const k = c(u, v); C.push(k, k, k);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = j * (nu + 1) + i; I.push(q, q + 1, q + nu + 1, q + 1, q + nu + 2, q + nu + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setIndex(I);
  return g;
}
const proporcao = ([x0, y0, x1, y1]) => (x1 - x0) / (y1 - y0);
// galho ao longo de +x, caindo na ponta e com as beiras dobradas para baixo
export function galho(nome, comp, { nu = 2, nv = 3, cai = 0.3, larg = 1, gira = 0, alto = 0, escuro = 0.3 } = {}) {
  const r = FOTO[nome], w = comp * proporcao(r) * larg;
  const g = grade(r, nu, nv, (u, v) => [v * comp, -cai * v * v * comp + v * (1 - v) * comp * 0.22 - Math.abs(u - 0.5) * w * 0.28, (u - 0.5) * w],
    (p) => [p.x / comp * 0.7, 1, p.z / w * 0.9], (u, v) => escuro + (1 - escuro) * liso(v * 1.15));
  return g.rotateY(gira).translate(0, alto, 0);
}
// cartão em pé com o pé na origem
export function emPe(nome, alt, { nv = 1, verga = 0, gira = 0, escuro = 0.45, fora = 0.45 } = {}) {
  const r = FOTO[nome], w = alt * proporcao(r);
  return grade(r, 1, nv, (u, v) => [(u - 0.5) * w, v * alt * (1 - verga * v * 0.4), verga * v * v * alt],
    (p) => [p.x / w * fora * 2, 0.8, fora], (u, v) => escuro + (1 - escuro) * liso(v * 1.3)).rotateY(gira);
}
export const cruzado = (nome, alt, n = 2, op = {}) => juntar(Array.from({ length: n }, (_, i) => emPe(nome, alt, { ...op, gira: i * Math.PI / n })));
// a árvore inteira em dois cartões, para longe
export function impostora(nome, alt) {
  const r = FOTO[nome], w = alt * proporcao(r);
  return juntar([0, 1].map((i) => grade(r, 1, 2, (u, v) => [(u - 0.5) * w, v * alt - 0.5, 0], (p) => [p.x / w * 1.4, 0.8, 0.7],
    (u, v) => 0.3 + 0.7 * liso(v * 1.4 - 0.1)).rotateY(i * Math.PI / 2)));
}
// samambaia vista de cima, arqueada como uma taça virada
export function roseta(raio, alto, n = 4) {
  const r = FOTO.topo, rz = raio / proporcao(r);
  return grade(r, n, n, (u, v) => { const x = u * 2 - 1, z = v * 2 - 1; return [x * raio, alto * (1.15 - 0.85 * (x * x + z * z)) + 0.05, -z * rz]; },
    (p) => [p.x / raio * 0.8, 1, p.z / raio * 0.8], (u, v) => 0.4 + 0.6 * liso(Math.hypot(u - 0.5, v - 0.5) * 2.4));
}
// copa de galhos em volta do fuste, de `de` até `ate` metros
export function copa(sorte, { n, de, ate, comp, nu = 2, nv = 3, fuste = 0.8, larg = 1 }) {
  const l = [];
  for (let i = 0; i < n; i++) {
    const t = (i + sorte()) / n, c = comp * (1 - 0.7 * t ** 1.3) * (0.65 + sorte() * 0.55), a = i * 2.39996 + sorte() * 0.8;
    const g = galho(`ramo${Math.floor(sorte() * 4)}`, c, { nu, nv, larg, cai: 0.18 + sorte() * 0.3 - t * 0.2, escuro: 0.25 + 0.3 * t });
    g.rotateX((sorte() - 0.5) * 0.5).translate(fuste * (1 - 0.7 * t), 0, 0).rotateY(a).translate(0, de + (ate - de) * t, 0);
    l.push(g);
  }
  // o topo
  for (let i = 0; i < 3; i++) l.push(emPe(`ramo${i}`, comp * 0.6, { escuro: 0.6 }).rotateY(i * 1.05).translate(0, ate - comp * 0.2, 0));
  return juntar(l);
}

// ---------- o bosque ----------
// Cada espécie é uma lista de lugares e, por faixa de distância, um InstancedMesh: um desenho por faixa, refeito quando a
// câmera anda. `atras`: quanto ainda se desenha nas costas da câmera.
export function criarBosque(of, nivel) {
  const especies = [];
  const olho = new THREE.Vector3(), rumoA = new THREE.Vector3(), rumo = new THREE.Vector3();
  let visto = false, nivelVisto = -1;
  function atualizar(camera) {
    camera.getWorldDirection(rumo);
    const n = nivel();
    if (visto && n === nivelVisto && camera.position.distanceToSquared(olho) < 36 && rumo.dot(rumoA) > 0.97) return;
    visto = true; nivelVisto = n; olho.copy(camera.position); rumoA.copy(rumo);
    const h = Math.hypot(rumo.x, rumo.z) || 1, fx = rumo.x / h, fz = rumo.z / h;
    // tela deitada ou em pé: quanto abre para cada lado
    const meio = Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect) + 0.2;
    const sen = Math.sin(meio), cos = Math.cos(meio), longe = n ? 1 : 0.72;
    for (const e of especies) {
      for (const f of e.faixas) f.n = 0;
      for (let i = 0; i < e.n; i++) {
        if (!n && e.ralo && i & 1) continue;
        const x = e.x[i] - olho.x, z = e.z[i] - olho.z, d = Math.hypot(x, z);
        const frente = x * fx + z * fz, lado = Math.abs(x * fz - z * fx);
        if (d > e.atras && (frente < -e.folga || lado * cos - frente * sen > e.folga)) continue;
        for (const f of e.faixas) if (d >= f.de * longe && d < f.ate * longe) {
          for (const m of f.malhas) { m.instanceMatrix.array.set(e.m.subarray(i * 16, i * 16 + 16), f.n * 16); m.instanceColor?.array.set(e.cor.subarray(i * 3, i * 3 + 3), f.n * 3); }
          f.n++;
        }
      }
      for (const f of e.faixas) for (const m of f.malhas) {
        m.count = f.n;
        // manda à placa só as que se veem: a lista inteira são 3 MB
        for (const [b, por] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) if (b) { b.clearUpdateRanges(); if (f.n) { b.addUpdateRange(0, f.n * por); b.needsUpdate = true; } }
      }
    }
  }
  return {
    // `itens`: {x,y,z,ry,rx,rz,s,sx,sy,sz,cor}; `faixas`: [{de, ate, malhas: [[geo, material]]}]
    especie(itens, faixas, { ralo = false, atras = 0, folga = 14 } = {}) {
      if (!itens.length) return;
      const n = itens.length, m = new Float32Array(n * 16), cor = new Float32Array(n * 3), c = new THREE.Color();
      const e = { n, m, cor, ralo, atras, folga, x: new Float32Array(n), z: new Float32Array(n) };
      // embaralhado: tirar metade no nível baixo não deixa buraco num lado só
      const ordem = itens.map((_, i) => i).sort((a, b) => ((a * 7919) % 101) - ((b * 7919) % 101));
      ordem.forEach((de, i) => {
        const o = itens[de], s = o.s ?? 1;
        matriz(o.x, o.y, o.z, o.ry, o.rx, o.rz, o.sx ?? s, o.sy ?? s, o.sz ?? s).toArray(m, i * 16);
        c.set(o.cor ?? '#ffffff').toArray(cor, i * 3);
        e.x[i] = o.x; e.z[i] = o.z;
      });
      const pintado = itens.some((o) => o.cor);
      e.faixas = faixas.map(({ de = 0, ate, malhas }) => ({ de, ate, n: 0, malhas: malhas.map(([geo, material]) => {
        const inst = new THREE.InstancedMesh(of.dono(geo), material, n);
        if (pintado) inst.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
        of.guardar(inst, { alcance: 1e9 });
        inst.userData.bola = { center: new THREE.Vector3(), radius: 1e9 };
        inst.frustumCulled = false; inst.count = 0;
        return inst;
      }) }));
      especies.push(e);
    },
    atualizar,
  };
}

// cogumelos em touceira, sem arte: chapéu e pé
export function cogumelos(sorte) {
  const l = [];
  for (let i = 0; i < 4; i++) {
    const r = 0.1 + sorte() * 0.12, h = 0.1 + sorte() * 0.2, x = (sorte() - 0.5) * 0.8, z = (sorte() - 0.5) * 0.8;
    l.push(pintar(new THREE.SphereGeometry(r, 6, 2, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1).translate(x, h, z), sorte() < 0.5 ? '#a8622a' : '#c9b088'));
    l.push(pintar(new THREE.CylinderGeometry(r * 0.2, r * 0.28, h, 4, 1, true).translate(x, h / 2, z), '#b7a88a'));
  }
  return juntar(l);
}
