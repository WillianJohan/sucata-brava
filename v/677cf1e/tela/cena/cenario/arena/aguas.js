// Mar, lava, fumaça do vulcão e céu: o que se mexe na ilha.
import { CELA } from '../../../../nucleo/pista.js';
import { THREE, Tinta } from '../../base.js';
import { prender, matriz } from '../comum.js';

const lin = (h) => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)})`; };

// um disco só: a fundura vem da grade do chão, e dela saem as três águas e a espuma da costa
function mar(of, p, uRuido, uT) {
  const d = new Uint8Array(p.nx * p.nz);
  for (let c = 0; c < d.length; c++) d[c] = prender((p.altura[c] + 9) / 12 * 255, 0, 255);
  const t = of.dono(new THREE.DataTexture(d, p.nx, p.nz, THREE.RedFormat));
  t.unpackAlignment = 1; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  const m = of.dono(new Tinta({ color: '#ffffff' }));
  const u = { tFundo: { value: t }, tRuido: uRuido, uT, uArea: { value: new THREE.Vector4(p.x0 - CELA / 2, p.z0 - CELA / 2, 1 / (p.nx * CELA), 1 / (p.nz * CELA)) } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tFundo, tRuido; uniform vec4 uArea; uniform float uT; varying vec3 vMundo;')
      .replace('#include <map_fragment>', `
vec2 w = vMundo.xz, q = (w - uArea.xy) * uArea.zw;
float h = q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1. ? texture2D(tFundo, q).r * 12. - 9. : -9.;
vec4 n = texture2D(tRuido, w / 41. + uT * 0.011);
float fundo = -h + (n.b - 0.5) * 1.6;
vec3 c = fundo < 2.2 ? ${lin('#2fd6c8')} : fundo < 5.5 ? ${lin('#1a9fe0')} : ${lin('#1168cc')};
// riscos de onda desenhados, sumindo ao longe
float longe = length(vViewPosition);
vec4 o = texture2D(tRuido, vec2(w.x / 130., w.y / 37.) + vec2(uT * 0.006, 0.));
c = mix(c, ${lin('#8fe4ff')}, step(abs(o.b - 0.5), 0.018) * step(0.55, n.a) * (1. - smoothstep(250., 600., longe)));
float onda = fract(fundo * 0.55 - uT * 0.3 + n.a);
float espuma = max(step(-h, 0.55 + 0.35 * sin(uT * 1.6 + n.b * 14.)), step(0.78, onda) * step(fundo, 2.4));
diffuseColor.rgb = mix(c, vec3(0.93, 0.98, 1.), espuma);`);
  };
  m.customProgramCacheKey = () => 'ilha-mar';
  const g = of.dono(new THREE.CircleGeometry(1300, 40).rotateX(-Math.PI / 2).translate(0, p.dados.mar.y, 0));
  of.guardar(new THREE.Mesh(g, m), { alcance: 3000 });
}

// lava na boca e no rio: casca escura e veios acesos que escorrem
function lava(of, p, uRuido, uT) {
  const { vulcao } = p.dados;
  const P = [], B = [], ind = [];
  const ponto = (x, y, z, beira) => { P.push(x, y, z); B.push(beira); return B.length - 1; };
  // a boca
  const meio = ponto(vulcao.x, vulcao.lava + 0.2, vulcao.z, 0), N = 28;
  for (let i = 0; i <= N; i++) { const a = i / N * 6.2832, r = vulcao.boca + 2.5; ponto(vulcao.x + Math.cos(a) * r, vulcao.lava + 0.2, vulcao.z + Math.sin(a) * r, 1); }
  for (let i = 0; i < N; i++) ind.push(meio, meio + 2 + i, meio + 1 + i);
  // o rio segue o que a colisão chama de superfície
  const faixas = [-10, -7, -3.5, 0, 3.5, 7, 10];
  let antes = null;
  for (let s = 1; s < vulcao.rio.length; s++) {
    const [ax, az] = vulcao.rio[s - 1], [bx, bz] = vulcao.rio[s], comp = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / comp, dz = (bz - az) / comp;
    for (let d = 0; d <= comp + 0.1; d += 4) {
      const x = ax + dx * d, z = az + dz * d;
      if (Math.hypot(x - vulcao.x, z - vulcao.z) < vulcao.boca + 4 || p.chao(x, z) < -1.5) { antes = null; continue; }
      const linha = faixas.map((o) => { const qx = x - dz * o, qz = z + dx * o; return ponto(qx, Math.max(0.1, p.superficie(qx, qz)) + 0.2, qz, Math.abs(o) / 10); });
      if (antes) for (let i = 0; i < faixas.length - 1; i++) ind.push(antes[i], antes[i + 1], linha[i], linha[i], antes[i + 1], linha[i + 1]);
      antes = linha;
    }
  }
  // escorridos pela encosta: é o que acende o vulcão visto de qualquer lado
  for (const [a0, ate, larg] of [[1.7, 96, 12], [2.5, 76, 9], [3.45, 108, 13], [0.6, 80, 9], [-0.35, 62, 8], [4.3, 70, 9]]) {
    let antes = null;
    for (let r = vulcao.boca + 1; r <= ate; r += 4) {
      const t = (r - vulcao.boca) / (ate - vulcao.boca), a = a0 + Math.sin(r * 0.11 + a0 * 3) * 0.09, w = larg * (1 - t * t * 0.8);
      const linha = [-1, -0.4, 0.4, 1].map((o) => { const g = a + o * w / 2 / r, x = vulcao.x + Math.cos(g) * r, z = vulcao.z + Math.sin(g) * r; return ponto(x, p.chao(x, z) + 0.9, z, Math.abs(o) * 0.95 + t * 0.2); });
      if (antes) for (let i = 0; i < 3; i++) ind.push(antes[i], antes[i + 1], linha[i], linha[i], antes[i + 1], linha[i + 1]);
      antes = linha;
    }
  }
  const g = of.dono(new THREE.BufferGeometry());
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('beira', new THREE.Float32BufferAttribute(B, 1));
  g.setIndex(ind);
  const m = of.dono(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tRuido: uRuido, uT });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float beira; varying float vBeira; varying vec3 vMundo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBeira = beira; vMundo = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tRuido; uniform float uT; varying float vBeira; varying vec3 vMundo;')
      .replace('#include <color_fragment>', `
vec2 w = vMundo.xz;
vec4 n = texture2D(tRuido, w / 61. + vec2(-uT * 0.006, uT * 0.011));
float v = texture2D(tRuido, w / 29. + (n.rg - 0.5) * 0.35 + vec2(0., uT * 0.016)).b;
float veio = abs(v - 0.5) + max(0., vBeira - 0.75) * 0.3;
diffuseColor.rgb = veio < 0.035 ? vec3(1., 0.9, 0.2) : veio < 0.09 ? vec3(1., 0.4, 0.0) : veio < 0.14 ? vec3(0.8, 0.07, 0.0) : vec3(0.09, 0.02, 0.03);
if (vBeira > 0.9) diffuseColor.rgb = vec3(1., 0.55, 0.02);`);
  };
  m.customProgramCacheKey = () => 'ilha-lava';
  of.guardar(new THREE.Mesh(g, m), { alcance: 2000 });
}

// coluna de fumaça em poucas bolotas opacas; na erupção as de baixo acendem e a coluna engrossa
function fumaca(ctx) {
  const { of, p, uT, aoDesenhar } = ctx, { vulcao } = p.dados, N = 11;
  const m = new THREE.InstancedMesh(of.dono(new THREE.IcosahedronGeometry(1, 1)), of.dono(new Tinta({ color: '#ffffff' })), N);
  for (let i = 0; i < N; i++) m.setColorAt(i, new THREE.Color(1, 1, 1));
  of.guardar(m, { alcance: 3000 });
  m.userData.bola = new THREE.Sphere(new THREE.Vector3(vulcao.x, 110, vulcao.z), 140);
  m.boundingSphere = m.userData.bola;
  const cor = new THREE.Color(), escura = new THREE.Color('#4a3550'), clara = new THREE.Color('#c9bccf'), fogo = new THREE.Color(3, 0.9, 0.05);
  let proxima = null, explodiu = -99;
  aoDesenhar.push((camera, mundo) => {
    const t = uT.value;
    const e = mundo?.erupcao;
    // a próxima erupção só anda para a frente quando uma acaba de acontecer
    if (e !== undefined && e !== proxima) { if (e > proxima && proxima !== null) explodiu = t; proxima = e; }
    const surto = Math.max(0, 1 - (t - explodiu) / 3.5);
    for (let i = 0; i < N; i++) {
      const v = (t * 0.045 + i / N) % 1, s = (4 + v * 17) * (1 + surto * 0.45) * (v < 0.08 ? v / 0.08 : v > 0.9 ? (1 - v) / 0.1 : 1);
      const x = vulcao.x + v * v * 62 + Math.sin(i * 2.4 + t * 0.3) * (3 + v * 7), z = vulcao.z + v * v * 24 + Math.cos(i * 1.7 + t * 0.2) * (3 + v * 7);
      m.setMatrixAt(i, matriz(x, vulcao.lava + 6 + v * 108 * (1 + surto * 0.25), z, i * 1.3 + t * 0.15, i + t * 0.1, 0, s, s * 0.82, s));
      cor.copy(escura).lerp(clara, v);
      if (v < 0.16 + surto * 0.3) cor.lerp(fogo, Math.min(1, (v < 0.07 ? 0.8 : 0) + surto));
      m.setColorAt(i, cor);
    }
    m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
  });
}

// céu de quadrinho: três azuis e nuvens recortadas a nanquim, numa cúpula que anda com a câmera
function ceu(ctx) {
  const { of, aoDesenhar, sorte } = ctx;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#1c5fd6'); g.addColorStop(0.45, '#35a0f0'); g.addColorStop(0.72, '#7fd6fa'); g.addColorStop(0.9, '#c8f0f6'); g.addColorStop(1, '#a8dcf0');
  x.fillStyle = g; x.fillRect(0, 0, 1024, 256);
  const nuvem = (cx, cy, l) => {
    const bolas = [];
    for (let i = 0; i < 6; i++) { const u = i / 5 - 0.5; bolas.push([cx + u * l, cy - (0.25 - u * u) * l * 0.55 * (0.7 + sorte() * 0.6), l * (0.11 + (0.25 - u * u) * 0.3)]); }
    const tracar = (folga, cor, dy = 0) => { x.fillStyle = cor; x.beginPath(); for (const [a, b, r] of bolas) { x.moveTo(a, b); x.arc(a, b + dy, Math.max(1, r + folga), 0, 7); } x.fill(); };
    x.save(); x.beginPath(); x.rect(0, 0, 1024, cy + 7); x.clip(); tracar(3, '#1b2a55'); x.restore();
    x.save(); x.beginPath(); x.rect(0, 0, 1024, cy + 4); x.clip(); tracar(0, '#a9d4f4');
    x.beginPath(); for (const [a, b, r] of bolas) { x.moveTo(a, b); x.arc(a, b, r, 0, 7); } x.clip(); tracar(0, '#ffffff', -l * 0.05); x.restore();
  };
  for (let i = 0; i < 13; i++) { const l = 45 + sorte() * 85; nuvem(70 + (i * 79 + sorte() * 40) % 890, 120 + sorte() * 85, l); }
  const t = of.dono(new THREE.CanvasTexture(c));
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
  const geo = of.dono(new THREE.SphereGeometry(1000, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.53));
  // a imagem vai do zênite (topo) ao horizonte, repetida duas vezes em volta
  const uv = geo.attributes.uv, pos = geo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, Math.max(0, pos.getY(i) / 1000));
  const m = new THREE.Mesh(geo, of.dono(new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false })));
  of.guardar(m, { alcance: 1e9, ordem: -5 });
  m.frustumCulled = false;
  aoDesenhar.push((camera) => { m.position.set(camera.position.x, -4, camera.position.z); m.updateMatrix(); });
}

export function criarAguas(ctx) {
  const { of, p, uT, uRuido } = ctx;
  mar(of, p, uRuido, uT);
  lava(of, p, uRuido, uT);
  fumaca(ctx);
  ceu(ctx);
}
