// Ferramentas do cenário: formas, lotes juntados por região, cópias instanciadas e os materiais próprios.
import { ruido } from '../../../nucleo/aleatorio.js';
import { THREE, Tinta, METAL_COMUM, casca, materialTraco } from '../base.js';
import { mergeGeometries, mergeVertices } from '../../../vendor/three/BufferGeometryUtils.js';

export const liso = (t) => { const u = t < 0 ? 0 : t > 1 ? 1 : t; return u * u * (3 - 2 * u); };
export const prender = (v, a, b) => (v < a ? a : v > b ? b : v);
const REGIAO = 520;
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
export const matriz = (x, y, z, ry = 0, rx = 0, rz = 0, sx = 1, sy = sx, sz = sx) => M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(sx, sy, sz));
// rumo da pista como giro em y: o +x da forma aponta para a frente
export const rumo = (dx, dz) => -Math.atan2(dz, dx);

export function pintar(g, cor = '#ffffff', sombraEm = null) {
  const p = g.attributes.position, c = new THREE.Color(cor), a = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const s = sombraEm ? sombraEm(p.getX(i), p.getY(i), p.getZ(i)) : 1;
    a[i * 3] = c.r * s; a[i * 3 + 1] = c.g * s; a[i * 3 + 2] = c.b * s;
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
const soltar = (g) => (g.index ? g.toNonIndexed() : g);
// ruído em 3D barato, o bastante para amassar pedra e tronco
export const ruido3 = (x, y, z) => (ruido(x + y * 0.71, z - y * 0.37) + ruido(z * 1.13 + 31, y * 0.93 - x * 0.29)) / 2;
// desloca cada vértice por `f` e devolve a forma facetada
export function amassar(geo, f) {
  geo.deleteAttribute('uv'); geo.deleteAttribute('normal');
  const g = mergeVertices(geo, 1e-3), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); f(V); p.setXYZ(i, V.x, V.y, V.z); }
  const r = g.toNonIndexed();
  r.computeVertexNormals();
  return r;
}
export function rocha(semente, detalhe = 1, { sx = 1, sy = 1, sz = 1, aspero = 0.7, cor = '#ffffff' } = {}) {
  const g = amassar(new THREE.IcosahedronGeometry(1, detalhe), (v) => {
    const r = 1 + (ruido3(v.x * 1.7 + semente, v.y * 1.7, v.z * 1.7) - 0.5) * 1.4 * aspero + (ruido3(v.x * 4 + semente, v.y * 4, v.z * 4) - 0.5) * 0.45 * aspero;
    v.multiplyScalar(r); v.x *= sx; v.y *= sy; v.z *= sz;
    if (v.y < -0.55 * sy) v.y = -0.55 * sy;
  });
  return pintar(g, cor);
}

// ---------- materiais ----------
// cor lisa, facetada, com a cor no vértice e na cópia: pedra, tronco e tudo o que não é metal
export const materialCor = (o = {}) => new Tinta({ vertexColors: true, flatShading: true, ...o });
export const materialLuz = () => new THREE.MeshBasicMaterial({ vertexColors: true });

// lampejo de quadrinho: estrela de quatro pontas, de borda dura
function estrela() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  const ponta = (r, dentro, cor) => {
    x.fillStyle = cor; x.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, d = i % 2 ? dentro : r; x.lineTo(32 + Math.cos(a) * d, 32 + Math.sin(a) * d); }
    x.fill();
  };
  ponta(32, 9, '#aaa'); ponta(21, 6, '#fff');
  return new THREE.CanvasTexture(c);
}

// ---------- o conjunto ----------
// tudo o que o cenário cria passa por aqui: é o que garante que `remover` não deixa nada para trás
export function criarOficina(cena) {
  const grupo = new THREE.Group(), meus = new Set(), lotes = new Map(), copias = new Map(), lampejos = [[], []], malhas = [];
  let visto = null, vistoN = -1, quadros = 0;
  const dono = (x) => (meus.add(x), x);
  const metal = METAL_COMUM();
  function guardar(o, { detalhe = 0, alcance = 0, ordem = 0, ralo = false } = {}) {
    o.renderOrder = ordem;
    o.userData = { detalhe, alcance, ralo };
    o.matrixAutoUpdate = false;
    if (o.isInstancedMesh) { o.computeBoundingSphere(); o.userData.total = o.count; o.userData.bola = o.boundingSphere; }
    else { o.geometry.computeBoundingSphere(); o.userData.bola = o.geometry.boundingSphere; }
    grupo.add(o); malhas.push(o);
    return o;
  }
  const chave = (x, z, r = REGIAO) => `${Math.floor(x / r)},${Math.floor(z / r)}`;
  return {
    grupo, metal, dono, guardar, malhas,
    // forma já posta no mundo; as do mesmo material e da mesma região viram um desenho só. `op.traco`: grossura do contorno
    lote(material, geo, x, z, op = {}) {
      const k = `${material.id}|${chave(x, z, op.regiao)}|${op.detalhe ?? 0}|${op.alcance ?? 0}|${op.traco ?? 0}`;
      if (!lotes.has(k)) lotes.set(k, { material, op, l: [] });
      lotes.get(k).l.push(geo);
    },
    // cópia de uma forma: `o` = {x,y,z,ry,rx,rz,s,sx,sy,sz,cor}
    copia(nome, geo, material, o, op = {}) {
      dono(geo);
      const k = `${nome}|${chave(o.x, o.z, op.regiao)}`;
      if (!copias.has(k)) copias.set(k, { geo, material, op, l: [] });
      const c = copias.get(k);
      c.l.push(o);
      return [c, c.l.length - 1];
    },
    // lampejo de lâmpada ou farol: só a cor conta, o tamanho é um só
    halo(x, y, z, cor) {
      C.set(cor);
      const k = 1 / Math.max(C.r, C.g, C.b, 1e-3);
      lampejos[0].push(x, y, z); lampejos[1].push(C.r * k, C.g * k, C.b * k);
    },
    fechar() {
      for (const { material, op, l } of lotes.values()) {
        const soltas = l.map(soltar);
        const g = mergeGeometries(soltas);
        for (const a of new Set([...l, ...soltas])) a.dispose();
        guardar(new THREE.Mesh(dono(g), material), op);
        if (op.traco) guardar(new THREE.Mesh(casca(g), materialTraco(op.traco)), op);
      }
      for (const c of copias.values()) {
        const m = new THREE.InstancedMesh(c.geo, c.material, c.l.length);
        // ordem embaralhada: o nível baixo desenha só a primeira metade
        const ordem = c.l.map((_, i) => i).sort((a, b) => ((a * 7919) % 101) - ((b * 7919) % 101));
        ordem.forEach((de, i) => {
          const o = c.l[de], s = o.s ?? 1;
          m.setMatrixAt(i, matriz(o.x, o.y, o.z, o.ry, o.rx, o.rz, o.sx ?? s, o.sy ?? s, o.sz ?? s));
          if (o.cor) m.setColorAt(i, C.set(o.cor));
          o.i = i;
        });
        c.malha = guardar(dono(m), c.op);
        if (!c.op.traco) continue;
        // o contorno divide a lista de lugares com a forma: some e anda junto
        const t = new THREE.InstancedMesh(casca(c.geo), materialTraco(c.op.traco), 0);
        t.instanceMatrix = m.instanceMatrix; t.count = c.l.length;
        guardar(dono(t), c.op);
      }
      if (lampejos[0].length) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(lampejos[0], 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(lampejos[1], 3));
        const m = dono(new THREE.PointsMaterial({ map: dono(estrela()), size: 1.7, vertexColors: true, alphaTest: 0.5 }));
        guardar(new THREE.Points(dono(g), m), { alcance: 1e9 });
      }
      cena.add(grupo);
    },
    // esconde o que está além da névoa e, no nível baixo, o enfeite. Só refaz a conta quando a câmera andou ou de tempos em tempos
    ver(c, vista, nivel) {
      if (visto && nivel === vistoN && ++quadros < 10 && visto.distanceToSquared(c) < 25) return;
      (visto ??= new THREE.Vector3()).copy(c); vistoN = nivel; quadros = 0;
      const curto = nivel ? 1 : 0.65;
      for (const o of malhas) {
        const e = o.userData.bola, d = o.userData.detalhe;
        const longe = Math.hypot(e.center.x - c.x, e.center.z - c.z) - e.radius;
        o.visible = longe < (o.userData.alcance || vista) * curto && !(d > nivel);
        if (o.isInstancedMesh && o.userData.ralo) o.count = nivel ? o.userData.total : Math.ceil(o.userData.total / 2);
      }
    },
    remover() {
      cena.remove(grupo);
      for (const o of malhas) if (o.isInstancedMesh) o.dispose();
      for (const x of meus) x.dispose();
      meus.clear(); malhas.length = 0; grupo.clear();
    },
  };
}

// ---------- espalhar ----------
// percorre as duas beiras de todas as pistas; `d` metros além da borda, só onde sobra `folga` até qualquer pista
export function aoLongo(p, sorte, passo, [de, ate], folga, fn, fitas = null) {
  p.fitas.forEach((f, k) => {
    if (fitas && !fitas.includes(k)) return;
    for (let m = sorte() * passo; m < f.comprimento; m += passo * (0.6 + sorte() * 0.8)) for (const lado of [-1, 1]) {
      const meia = p.ponto(k, m).larga, d = de + sorte() * (ate - de);
      const q = p.ponto(k, m + (sorte() - 0.5) * passo * 0.7, lado * (meia + d));
      if (p.parede(q.x, q.z) >= folga) fn(q, lado, k, m, d);
    }
  });
}
// quanto o chão sobe por metro num ponto: o que é solto não se pendura em paredão
export const ladeira = (solo, x, z, d = 2) => Math.hypot(solo(x + d, z) - solo(x - d, z), solo(x, z + d) - solo(x, z - d)) / (2 * d);
// coisa comprida ao longo de (dx, dz): o centro e as duas pontas fora de todas as pistas
// o ferro-velho das beiras deita ao longo da pista, inteiro do lado de fora e só onde o chão é quase plano
export function porMonte(ctx, montes, q, s, op) {
  const { of, p, sorte, solo } = ctx, gira = (sorte() - 0.5) * 0.7, ry = rumo(q.dx, q.dz) + gira, dx = Math.cos(ry), dz = -Math.sin(ry);
  if (ladeira(solo, q.x, q.z, 3) > 0.45 || !cabe(p, q, dx, dz, 5.6 * s, 2.6 * s) || !cabe(p, q, dz, -dx, 2.6 * s, 0.4)) return false;
  const i = Math.floor(sorte() * montes.length);
  // assenta no ponto mais baixo embaixo dele: nada de roda no ar
  const y = Math.min(...[-3, 0, 3].flatMap((a) => [-1.4, 1.4].map((b) => solo(q.x + (dx * a - dz * b) * s, q.z + (dz * a + dx * b) * s))));
  of.copia(`monte${i}`, montes[i], of.metal, { x: q.x, y: y - 0.3, z: q.z, ry: ry + (sorte() < 0.5 ? Math.PI : 0), rx: (sorte() - 0.5) * 0.2, s }, op);
  return true;
}
export const cabe = (p, q, dx, dz, meio, folga = 1.2) => [-1, -0.5, 0, 0.5, 1].every((t) => p.parede(q.x + dx * meio * t, q.z + dz * meio * t) >= folga);
