// Os corpos sólidos pequenos (foguete, bigorna, galinha, serra, blocos...), todos numa malha só: cada quadro as cópias
// são escritas viradas para onde vão. Um desenho, mais um para o contorno.
import { mergeGeometries } from '../../../vendor/three/BufferGeometryUtils.js';
import { THREE } from '../base.js';
import { corpoDe } from '../naves/armas.js';
import { criarMetalNave } from '../naves/material.js';
import { estufar } from '../tinta.js';
import { TIPO } from '../naves/oficina.js';

const pintada = (g, cor) => {
  const c = new THREE.Color(cor), q = g.index ? g.toNonIndexed() : g;
  const a = new Float32Array(q.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
  q.setAttribute('color', new THREE.BufferAttribute(a, 3));
  q.deleteAttribute('uv');
  return q;
};
// deitado em x, r1 na frente
const cil = (r1, r2, l, cor, x = 0, lados = 8) => pintada(new THREE.CylinderGeometry(r1, r2, l, lados).rotateZ(-Math.PI / 2).translate(x, 0, 0), cor);
const cx = (l, a, p, cor, x = 0, y = 0, z = 0) => pintada(new THREE.BoxGeometry(l, a, p).translate(x, y, z), cor);
const bola = (r, cor, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, fino = 1) => pintada(new THREE.IcosahedronGeometry(r, fino).scale(sx, sy, sz).translate(x, y, z), cor);

function pedra() {
  const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 0.75 + 0.5 * Math.abs(Math.sin(p.getX(i) * 12.3 + p.getY(i) * 7.7 + p.getZ(i) * 3.1));
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  const q = pintada(g, '#3a2030'), c = q.attributes.color, quente = new THREE.Color('#ff8a10');
  // faces em brasa
  for (let i = 0; i < c.count; i += 3) if (Math.sin(i * 7.3) > -0.1) for (let k = 0; k < 3; k++) c.setXYZ(i + k, quente.r * 2, quente.g * (1 + i % 2), quente.b);
  return q;
}
// os tiros que têm forma vêm do mesmo molde das armas (naves/armas.js); aqui só o que é do efeito. Frente em +x
const FORMAS = {
  mina: () => [pintada(new THREE.CylinderGeometry(0.95, 1.2, 0.36, 10), '#4a5a3c'), pintada(new THREE.CylinderGeometry(0.55, 0.72, 0.22, 10).translate(0, 0.28, 0), '#ffc21a'),
    bola(0.24, '#e8281c', 0, 0.46, 0, 1, 1, 1, 0), ...Array.from({ length: 4 }, (_, i) => cx(0.34, 0.2, 0.22, '#2d2a34', 1.14).rotateY(i * Math.PI / 2))],
  pixel: () => [cx(0.92, 0.92, 0.92, '#ff3cb4'), cx(0.34, 0.34, 0.96, '#ffe23c', -0.29, 0.29), cx(0.96, 0.34, 0.34, '#3ce0ff', 0, -0.29, 0.29), cx(0.34, 0.96, 0.34, '#2a1050', 0.29, 0, -0.29)],
  bloco: () => [cx(1, 1, 1, '#ffffff')],
  pedra: () => [pedra()],
  gelo: () => [pintada(new THREE.OctahedronGeometry(0.5).scale(1.7, 0.7, 0.7), '#bfeaff'), pintada(new THREE.OctahedronGeometry(0.3).scale(1.6, 0.7, 0.7).rotateZ(0.7).translate(-0.3, 0.16, 0), '#eaffff')],
};

const DO_TIRO = { foguete: 'misseis', bigorna: 'morteiro', galinha: 'galinha', serra: 'serra', arpao: 'arpao' };
const MAX = 9000; // vértices: 3 mil triângulos
export function criarCorpos(cena) {
  const moldes = {};
  const molde = (nome, g, dados) => { moldes[nome] = { p: g.attributes.position.array, n: g.attributes.normal.array, c: g.attributes.color.array, d: dados ?? g.attributes.dados.array }; };
  // o material das naves quer saber de que é feito cada vértice: aqui é tudo tinta lisa
  const lisa = (n) => { const d = new Float32Array(n * 4); for (let i = 0; i < n; i++) { d[i * 4] = TIPO.tinta; d[i * 4 + 2] = 1; } return d; };
  for (const [nome, f] of Object.entries(FORMAS)) {
    const g = mergeGeometries(f());
    molde(nome, g, lisa(g.attributes.position.count));
    g.dispose();
  }
  for (const [nome, tiro] of Object.entries(DO_TIRO)) {
    const g = corpoDe(tiro);
    // o disco do tiro é deitado; voando ele mostra a cara a quem atirou
    if (nome === 'serra') { const c = g.clone().rotateZ(Math.PI / 2); molde(nome, c); c.dispose(); } else molde(nome, g);
  }
  const pos = new Float32Array(MAX * 3), nor = new Float32Array(MAX * 3), cor = new Float32Array(MAX * 3), dados = new Float32Array(MAX * 4);
  const g = new THREE.BufferGeometry();
  const ATRIBUTOS = [['position', pos, 3], ['normal', nor, 3], ['color', cor, 3], ['dados', dados, 4]];
  for (const m of Object.values(moldes)) m.fora = estufar(m.p, 0.05);
  const gordo = new Float32Array(MAX * 3), gt = new THREE.BufferGeometry();
  for (const [nome, a, k] of ATRIBUTOS) g.setAttribute(nome, new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage));
  const malha = new THREE.Mesh(g, criarMetalNave());
  malha.name = 'efeito'; malha.frustumCulled = false; malha.visible = false;
  // o contorno anda com o tiro: os mesmos atributos, com a posição estufada
  for (const [nome] of ATRIBUTOS) gt.setAttribute(nome, g.attributes[nome]);
  gt.setAttribute('position', new THREE.BufferAttribute(gordo, 3).setUsage(THREE.DynamicDrawUsage));
  const traco = new THREE.Mesh(gt, criarMetalNave({ traco: true }));
  traco.frustumCulled = false;
  malha.add(traco);
  cena.add(malha);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), giroQ = new THREE.Quaternion(), eixo = new THREE.Vector3(1, 0, 0), dir = new THREE.Vector3(), lado = new THREE.Vector3(), cima = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  let v = 0;
  return {
    comecar() { v = 0; },
    // aponta +x para (dx,dy,dz), sem tombar de lado; `giro` roda no próprio eixo, `tomba` no eixo lateral; `tom` = [r,g,b] multiplica
    por(tipo, x, y, z, dx = 1, dy = 0, dz = 0, giro = 0, escala = 1, tom = null, tomba = 0) {
      const f = moldes[tipo], n = f.p.length / 3;
      if (v + n > MAX) return;
      dir.set(dx, dy, dz).normalize();
      if (Math.abs(dir.y) > 0.99) q.setFromUnitVectors(eixo, dir);
      else {
        lado.set(-dir.z, 0, dir.x).normalize();
        cima.crossVectors(lado, dir);
        q.setFromRotationMatrix(m.makeBasis(dir, cima, lado));
      }
      if (giro) q.multiply(giroQ.setFromAxisAngle(eixo, giro));
      if (tomba) q.multiply(giroQ.setFromAxisAngle(Z, tomba));
      const e = m.makeRotationFromQuaternion(q).elements;
      const p = f.p, fora = f.fora, nn = f.n, c = f.c, r = tom ? tom[0] : 1, gg = tom ? tom[1] : 1, b = tom ? tom[2] : 1;
      for (let i = 0, o = v * 3; i < n * 3; i += 3, o += 3) {
        const a0 = p[i], a1 = p[i + 1], a2 = p[i + 2], b0 = nn[i], b1 = nn[i + 1], b2 = nn[i + 2];
        pos[o] = x + (e[0] * a0 + e[4] * a1 + e[8] * a2) * escala; pos[o + 1] = y + (e[1] * a0 + e[5] * a1 + e[9] * a2) * escala; pos[o + 2] = z + (e[2] * a0 + e[6] * a1 + e[10] * a2) * escala;
        const f0 = fora[i], f1 = fora[i + 1], f2 = fora[i + 2];
        gordo[o] = x + (e[0] * f0 + e[4] * f1 + e[8] * f2) * escala; gordo[o + 1] = y + (e[1] * f0 + e[5] * f1 + e[9] * f2) * escala; gordo[o + 2] = z + (e[2] * f0 + e[6] * f1 + e[10] * f2) * escala;
        nor[o] = e[0] * b0 + e[4] * b1 + e[8] * b2; nor[o + 1] = e[1] * b0 + e[5] * b1 + e[9] * b2; nor[o + 2] = e[2] * b0 + e[6] * b1 + e[10] * b2;
        cor[o] = c[i] * r; cor[o + 1] = c[i + 1] * gg; cor[o + 2] = c[i + 2] * b;
      }
      dados.set(f.d, v * 4);
      v += n;
    },
    fim() {
      malha.visible = v > 0;
      g.setDrawRange(0, v); gt.setDrawRange(0, v);
      if (!v) return;
      for (const [a, k] of [...ATRIBUTOS.map(([nome, , k]) => [g.attributes[nome], k]), [gt.attributes.position, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, v * k); a.needsUpdate = true; }
    },
    limpar() { v = 0; malha.visible = false; },
    get triangulos() { return v / 3; },
  };
}
