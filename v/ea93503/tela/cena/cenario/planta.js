// A mata em cor lisa: abeto de cones, árvore de copa redonda, tronco, tora, samambaia, capim e cogumelo, e o bosque que as desenha.
import { ruido } from '../../../nucleo/aleatorio.js';
import { THREE, juntar } from '../base.js';
import { amassar, matriz, materialCor, pintar, rocha, ruido3 } from './comum.js';

// folha e copa: a mesma cor lisa, balançando de leve
export function materialFolha(uT, vento) {
  const m = materialCor({ side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = uT;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
transformed.x += sin(uT * 1.4 + instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.53 + position.y * 0.15) * ${vento.toFixed(3)} * position.y;
#endif`);
  };
  m.customProgramCacheKey = () => `folha${vento}`;
  return m;
}

// ---------- formas ----------
// copa de abeto: saias de cone empilhadas, cada uma um pouco mais clara que a de baixo
export function abeto({ de, ate, raio, saias = 4, lados = 7 }) {
  const l = [], h = (ate - de) / saias, tons = ['#2f8f5b', '#3aa562', '#4bb869', '#63c971', '#7dd67c'];
  for (let i = 0; i < saias; i++) {
    const r = raio * (1 - i / (saias + 0.6)), alto = h * 1.75;
    const g = new THREE.ConeGeometry(r, alto, lados, 1, false, i * 0.9), p = g.attributes.position;
    // a barra da saia sobe e desce: não é um cone de festa
    for (let k = 0; k < p.count; k++) if (p.getY(k) < 0 && Math.hypot(p.getX(k), p.getZ(k)) > 0.1) { const a = Math.atan2(p.getZ(k), p.getX(k)); p.setY(k, p.getY(k) + Math.sin(a * 3 + i) * alto * 0.09); }
    l.push(pintar(g.toNonIndexed().translate(0, de + i * h + alto / 2, 0), tons[Math.min(4, i + (saias < 4 ? 1 : 0))]));
  }
  return semUv(juntar(l));
}
const semUv = (g) => { g.deleteAttribute('uv'); return g; };
// copa redonda: três bolotas facetadas
export function redonda(alto, raio) {
  const l = [[0, 0, 0, 1, '#58b862'], [0.62, -0.3, 0.25, 0.7, '#45a65c'], [-0.5, -0.15, -0.4, 0.78, '#6fca6c']].map(([x, y, z, s, cor], i) => rocha(i * 2.3 + 1, 1, { aspero: 0.35, cor }).scale(raio * s, raio * s * 0.85, raio * s).translate(x * raio, alto + y * raio, z * raio));
  return juntar(l);
}
// tronco de raio 1 no pé, com as raízes abertas
export function tronco(semente, { lados = 8, alto = 48, gomos = 5, raiz = 0.8, afina = 0.5, cor = '#8a5a3c' } = {}) {
  const g = new THREE.CylinderGeometry(1, 1, alto, lados, gomos, true).translate(0, alto / 2, 0);
  return pintar(amassar(g, (v) => {
    const t = v.y / alto, y = t * t * alto * 0.7 + t * alto * 0.3, a = Math.atan2(v.z, v.x);
    const r = (1 - afina * t) * (1 + raiz * Math.exp(-y / 1.6) * (0.4 + 0.9 * Math.max(0, Math.sin(a * 4 + semente))) + (ruido3(v.x * 2 + semente, y * 0.3, v.z * 2) - 0.5) * 0.25);
    v.set(Math.cos(a) * r, y - (y < 0.1 ? 1.5 : 0), Math.sin(a) * r);
  }), cor);
}
// tronco deitado ao longo de z, de miolo claro
export function tora(raio, comp, semente, { lados = 9, cor = '#a06a45' } = {}) {
  const g = new THREE.CylinderGeometry(raio, raio, comp, lados, Math.max(2, Math.round(comp / 5)), true);
  const l = [pintar(amassar(g, (v) => { const k = 1 + (ruido(v.y * 0.4 + semente, v.x + v.z) - 0.5) * 0.22; v.x *= k; v.z *= k; }), cor)];
  for (const s of [-1, 1]) for (const [r, c, d] of [[1.02, '#e8c48a', 0], [0.6, '#cf9f62', 0.05]]) l.push(semUv(pintar(new THREE.CylinderGeometry(raio * r, raio * r, 0.1, lados).toNonIndexed().translate(0, s * (comp / 2 + d), 0), c)));
  return juntar(l).rotateX(Math.PI / 2);
}
// lâminas em leque: samambaia e capim
export function leque(n, comp, larg, sobe, cores) {
  const P = [], C = [], c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2 + (i % 2) * 0.3, k = 0.8 + 0.35 * (i % 3) / 2, d = [Math.cos(a), Math.sin(a)], l = [-d[1] * larg, d[0] * larg];
    const meio = [d[0] * comp * 0.5 * k, sobe * k, d[1] * comp * 0.5 * k], fim = [d[0] * comp * k, sobe * k * (sobe > comp ? 1.7 : 0.55), d[1] * comp * k];
    P.push(0, 0, 0, meio[0] + l[0], meio[1], meio[2] + l[1], meio[0] - l[0], meio[1], meio[2] - l[1], ...fim, meio[0] - l[0], meio[1], meio[2] - l[1], meio[0] + l[0], meio[1], meio[2] + l[1]);
    for (let v = 0; v < 6; v++) C.push(...c.set(cores[(i + (v > 2 ? 1 : 0)) % cores.length]).toArray());
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.computeVertexNormals();
  return g;
}
export function cogumelos() {
  const l = [];
  for (const [x, z, s, cor] of [[0, 0, 1, '#ff5a4a'], [0.75, 0.3, 0.6, '#ff8a4a'], [-0.35, 0.65, 0.45, '#ff5a4a']]) l.push(
    pintar(new THREE.CylinderGeometry(0.16, 0.24, 0.8, 6).toNonIndexed().scale(s, s, s).translate(x, 0.4 * s, z), '#fff1d8'),
    pintar(new THREE.SphereGeometry(0.55, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed().scale(s, s * 0.8, s).translate(x, 0.72 * s, z), cor),
    pintar(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 6).toNonIndexed().scale(s, s, s).translate(x, 1.17 * s, z), '#fff1d8'));
  return semUv(juntar(l));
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
