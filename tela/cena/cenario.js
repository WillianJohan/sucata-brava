// O deserto de uma prova: chão em blocos, paredões, sucata, balizas, caixas, turbos, barris e a largada.
import { criarSorteio, ruido } from '../../nucleo/aleatorio.js';
import { CELA } from '../../nucleo/pista.js';
import { THREE, TOON, caixa, contorno, juntar, peca, tubo } from './base.js';

const BLOCO = 32;
const VISTA = 460;
const fixo = new THREE.Object3D();
const cor = new THREE.Color();

function criarChao(p) {
  const grupo = new THREE.Group();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const camadas = ['#c4603c', '#d97a49', '#b9523a', '#e08f58', '#a84a3d'].map((c) => new THREE.Color(c));
  const areia = new THREE.Color('#dd9f61'), clara = new THREE.Color('#f8cf94'), beira = new THREE.Color('#c98a55'), duna = new THREE.Color('#e3a266'), escura = new THREE.Color('#4a2a30');
  for (let bz = 0; bz < p.nz - 1; bz += BLOCO) for (let bx = 0; bx < p.nx - 1; bx += BLOCO) {
    const l = Math.min(BLOCO, p.nx - 1 - bx) + 1, a = Math.min(BLOCO, p.nz - 1 - bz) + 1;
    const pos = new Float32Array(l * a * 3), cores = new Float32Array(l * a * 3), indices = [];
    for (let k = 0; k < a; k++) for (let i = 0; i < l; i++) {
      const c = (bz + k) * p.nx + bx + i, n = (k * l + i) * 3;
      const x = p.x0 + (bx + i) * CELA, z = p.z0 + (bz + k) * CELA, y = p.altura[c], b = p.borda[c];
      pos[n] = x; pos[n + 1] = y; pos[n + 2] = z;
      if (b < -1) {
        // faixas atravessadas: é o que dá a sensação de velocidade
        const marca = p.perto[c], f = p.fitas[marca >> 16], m = (marca & 65535) * f.passo;
        cor.copy(Math.floor(m / 14) % 2 ? areia : clara).lerp(beira, Math.max(0, 1 + b / 7) * 0.7);
        if (p.abismoEm(marca >> 16, m)) cor.copy(escura);
        else if (p.abismoEm(marca >> 16, m, 12)) cor.set('#f0f0e4').lerp(beira, Math.floor(m / 4) % 2 ? 0.75 : 0);
      } else if (b < 13) cor.copy(camadas[Math.abs(Math.floor((y + ruido(x / 40, z / 40) * 5) / 2.6)) % 5]);
      else cor.copy(duna).lerp(camadas[1], ruido(x / 34, z / 34) * 0.6);
      cor.toArray(cores, n);
      if (i < l - 1 && k < a - 1) { const q = k * l + i; indices.push(q, q + l, q + 1, q + 1, q + l, q + l + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(cores, 3));
    g.setIndex(indices);
    g.computeBoundingSphere();
    grupo.add(new THREE.Mesh(g, material));
  }
  const longe = new THREE.Mesh(new THREE.PlaneGeometry(9000, 5000).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#dd9c63' }));
  longe.position.set(p.x0 + p.nx * CELA / 2, 5, p.z0 + p.nz * CELA / 2);
  // o plano só aparece fora da grade: um buraco no meio evitaria o corte, mas a grade é mais alta que ele na borda
  longe.position.y = -9;
  grupo.add(longe);
  return grupo;
}

// muitas cópias da mesma forma num desenho só, em lotes por região para o que está longe não custar
function repetir(grupo, geometria, lista, material = TOON) {
  const lotes = new Map();
  for (const o of lista) { const k = `${Math.floor(o.x / 260)},${Math.floor(o.z / 260)}`; if (!lotes.has(k)) lotes.set(k, []); lotes.get(k).push(o); }
  for (const l of lotes.values()) {
    const m = new THREE.InstancedMesh(geometria, material, l.length);
    l.forEach((o, i) => {
      fixo.position.set(o.x, o.y, o.z); fixo.rotation.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0); fixo.scale.setScalar(o.s ?? 1);
      if (o.sy) fixo.scale.y = o.sy;
      fixo.updateMatrix(); m.setMatrixAt(i, fixo.matrix);
      if (o.cor) m.setColorAt(i, cor.set(o.cor));
    });
    m.computeBoundingSphere();
    grupo.add(m);
  }
}

function formasDeSucata() {
  const F = '#8b5a3f', C = '#7c8286', E = '#54474b';
  return [
    juntar([caixa(3, 1.6, 2.2, F, { ry: 0.4, rz: 0.2 }), caixa(2, 1, 3, C, { x: 1.2, y: 0.8, ry: -0.5, rx: 0.3 }), tubo(0.35, 0.35, 4, E, { y: 1.4, rz: 0.6, ry: 1 }), tubo(1, 1, 0.5, '#3b3437', { x: -1.4, y: 0.9, ry: 0.8 })]),
    juntar([tubo(1.5, 1.9, 5, C, { y: 0.8, rz: 0.35, ry: 0.6 }, 10), tubo(1.1, 1.1, 5.2, '#3b2f33', { y: 0.8, rz: 0.35, ry: 0.6 }, 10), caixa(0.3, 3.4, 1.7, F, { x: -1.4, y: 1.8, rz: 0.4 })]),
    juntar([caixa(0.4, 6.5, 2.4, C, { y: 2.2, rz: 0.24, rx: 0.12 }), caixa(0.5, 5, 0.4, F, { x: 0.5, y: 2, rz: 0.24 }), caixa(2.4, 0.5, 2, E, { y: 0.1 })]),
  ];
}

// carcaça de cargueiro meio enterrada
function cargueiro() {
  const l = [];
  const casco = '#9a8d80', chapa = '#7b6d68', ferrugem = '#a75d3c';
  l.push(tubo(9, 13, 34, casco, {}, 10), tubo(13, 11, 26, chapa, { x: -30 }, 10), tubo(4, 9, 10, casco, { x: 22 }, 10));
  for (let i = 0; i < 5; i++) l.push(tubo(13.6 - i * 0.3, 13.6 - i * 0.3, 1.6, ferrugem, { x: -40 + i * 9 }, 10));
  l.push(caixa(16, 10, 12, chapa, { x: -22, y: 14 }), caixa(9, 5, 9, casco, { x: -20, y: 20 }), caixa(1, 2, 7, '#2d3b45', { x: -15.3, y: 20.6 }));
  l.push(caixa(18, 1.4, 34, ferrugem, { x: -30, y: 4, rx: 0.35 }), tubo(0.5, 0.5, 18, '#5b4a48', { x: -20, y: 30, rz: Math.PI / 2 }));
  for (const z of [-6, 6]) l.push(tubo(4, 5.5, 8, '#51454a', { x: -46, y: 2, z }, 10));
  return juntar(l);
}

export function criarCenario(p, palco) {
  const grupo = new THREE.Group();
  const sorte = criarSorteio(p.dados.id.length * 31 + 7);
  const chao = criarChao(p);
  grupo.add(chao);

  // balizas nas beiras: passam rápido e desenham a curva
  const balizas = [], sucatas = [[], [], []], pedras = [];
  p.fitas.forEach((f, k) => {
    for (let m = 6; m < f.comprimento; m += 16) for (const lado of [-1, 1]) {
      const larga = p.ponto(k, m).larga;
      const q = p.ponto(k, m, lado * (larga - 0.4));
      const b = p.parede(q.x, q.z);
      if (b < -1.6 || p.abismoEm(k, m, 4)) continue;
      balizas.push({ x: q.x, y: p.chao(q.x, q.z), z: q.z, ry: -Math.atan2(q.dz, q.dx), cor: Math.round(m / 16) % 2 ? '#ff7a45' : '#fff1d8' });
      if (sorte() < 0.42) {
        const d = 3 + sorte() * 9, o = p.ponto(k, m, lado * (larga + d));
        if (p.parede(o.x, o.z) > 2.4) {
          const item = { x: o.x, y: p.chao(o.x, o.z) - 0.4, z: o.z, ry: sorte() * 6, rx: sorte() * 0.4 - 0.2, s: 0.7 + sorte() * 0.9 };
          if (sorte() < 0.62) sucatas[Math.floor(sorte() * 3)].push(item); else pedras.push({ ...item, cor: sorte() < 0.5 ? '#b9643f' : '#d08455' });
        }
      }
    }
  });
  repetir(grupo, juntar([caixa(0.35, 1.5, 0.35, '#ffffff', { y: 0.75 }), caixa(0.5, 0.35, 0.5, '#5c4a4c', { y: 0.1 })]), balizas);
  formasDeSucata().forEach((g, i) => repetir(grupo, g, sucatas[i]));
  repetir(grupo, peca(new THREE.DodecahedronGeometry(2, 0), '#ffffff', { sy: 0.8 }), pedras);

  // costelas gigantes por cima da pista
  const costela = (() => {
    const l = [];
    const em = (a) => [Math.cos(a) * 25, Math.sin(a) * 19 - 1];
    for (let i = 0; i < 8; i++) {
      const [z0, y0] = em(i / 8 * 1.5), [z1, y1] = em((i + 1) / 8 * 1.5);
      const grosso = 1.7 - i * 0.16, comprido = Math.hypot(z1 - z0, y1 - y0) + 0.5;
      l.push(peca(new THREE.CylinderGeometry(grosso - 0.16, grosso, comprido, 7), i % 2 ? '#fff0d6' : '#f3e0bf', { z: (z0 + z1) / 2, y: (y0 + y1) / 2, rx: Math.atan2(z1 - z0, y1 - y0) }));
    }
    return juntar(l);
  })();
  const costelas = [];
  const grupos = p.fechada ? [0.3, 0.62] : [0.17, 0.44, 0.7];
  for (const t of grupos) for (let i = 0; i < 6; i++) {
    const q = p.ponto(0, p.comprimento * t + i * 15);
    for (const l of [0, Math.PI]) costelas.push({ x: q.x, y: p.chao(q.x, q.z) - 3, z: q.z, ry: -Math.atan2(q.dz, q.dx) + l, s: 1 - Math.abs(i - 2.5) * 0.045 });
  }
  repetir(grupo, costela, costelas);

  // cargueiros enterrados do lado de fora
  const nave = cargueiro();
  const cascos = [];
  for (const [t, lado] of p.fechada ? [[0.06, -1], [0.38, 1], [0.8, 1], [0.55, -1]] : [[0.06, 1], [0.2, -1], [0.36, 1], [0.52, 1], [0.66, -1], [0.82, -1], [0.95, 1]]) {
    const q = p.ponto(0, p.comprimento * t), o = p.ponto(0, p.comprimento * t, lado * (q.larga + 46));
    if (p.parede(o.x, o.z) < 24) continue;
    cascos.push({ x: o.x, y: p.chao(o.x, o.z) + 3, z: o.z, ry: -Math.atan2(q.dz, q.dx) + 0.5 * lado, rz: 0.16, rx: 0.25 * lado });
  }
  repetir(grupo, nave, cascos);

  // pilares: pilhas de carro velho e motor
  const pilar = juntar([
    tubo(1, 1.15, 2.6, '#8f4f36', { y: 1.2, rz: Math.PI / 2 }, 8), caixa(1.7, 1.2, 1.5, '#7f8a8e', { y: 3, ry: 0.4 }), caixa(1.6, 1.3, 1.7, '#c2703f', { y: 4.2, ry: -0.3 }),
    tubo(0.8, 0.95, 2.2, '#5c5257', { y: 5.7, rz: Math.PI / 2 }, 8), caixa(1.3, 0.5, 1.3, '#fff1d8', { y: 7, ry: 0.7 }), caixa(1.1, 0.5, 1.1, '#ff5a3c', { y: 7.5, ry: 0.2 }),
  ]);
  const barril = juntar([tubo(0.8, 0.8, 1.9, '#e23b2a', { y: 0.95, rz: Math.PI / 2 }, 10), tubo(0.86, 0.86, 0.3, '#ffd34d', { y: 0.95, rz: Math.PI / 2 }, 10), tubo(0.5, 0.5, 0.1, '#5a2020', { y: 1.95, rz: Math.PI / 2 }, 8)]);
  const barris = new Map();
  for (const o of p.obstaculos) {
    const g = new THREE.Group();
    const forma = o.tipo === 'pilar' ? pilar : barril;
    g.add(new THREE.Mesh(forma, TOON), contorno(forma, 0.09));
    g.position.set(o.x, o.y - 0.2, o.z);
    g.rotation.y = o.id * 1.7;
    if (o.tipo === 'pilar') g.scale.set(o.raio / 1.15, 1.25, o.raio / 1.15); else { g.scale.setScalar(1.25); barris.set(o.id, g); }
    grupo.add(g);
  }

  // caixas de perk, turbos e oficinas
  const formaCaixa = juntar([caixa(1.7, 1.7, 1.7, '#39c6c0'), caixa(1.9, 0.35, 1.9, '#fff3cf'), caixa(0.35, 1.9, 1.9, '#fff3cf')]);
  const caixas = p.caixas.map((c) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(formaCaixa, TOON), contorno(formaCaixa, 0.08));
    g.position.set(c.x, c.y + 1.7, c.z);
    grupo.add(g);
    return g;
  });
  const seta = new THREE.Shape([[-1.6, -2.6], [0.6, -2.6], [2.2, 0], [0.6, 2.6], [-1.6, 2.6], [0, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
  const brilho = new THREE.MeshBasicMaterial({ color: '#4dfff0', transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
  const formaSeta = new THREE.ShapeGeometry(seta).rotateX(-Math.PI / 2);
  for (const t of p.turbos) for (let i = -1; i < 2; i++) {
    const m = new THREE.Mesh(formaSeta, brilho);
    const x = t.x + t.dx * i * 3, z = t.z + t.dz * i * 3;
    m.position.set(x, p.chao(x, z) + 0.45, z);
    m.rotation.y = -Math.atan2(t.dz, t.dx);
    const n = p.normal(x, z, []);
    m.rotateZ(Math.atan2(-(n[0] * t.dx + n[2] * t.dz), n[1]));
    grupo.add(m);
  }
  const verde = new THREE.MeshBasicMaterial({ color: '#66ff8a', transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false });
  const portal = (o, tinta) => {
    const g = new THREE.Group();
    const l = o.larga;
    const arco = juntar([caixa(1.4, 11, 1.4, '#6f6468', { y: 5, z: -l }), caixa(1.4, 11, 1.4, '#6f6468', { y: 5, z: l }), caixa(1.6, 1.5, l * 2 + 2, tinta, { y: 10.6 }), caixa(1, 3, 0.4, '#d9cbb5', { y: 11.6, z: -l * 0.6 }), caixa(1, 2, 0.4, '#d9cbb5', { y: 11.6, z: l * 0.4 })]);
    g.add(new THREE.Mesh(arco, TOON), contorno(arco, 0.12));
    g.position.set(o.x, p.chao(o.x, o.z), o.z);
    g.rotation.y = -Math.atan2(o.dz, o.dx);
    grupo.add(g);
    return g;
  };
  for (const o of p.oficinas) {
    const g = portal(o, '#3fae5a');
    const veu = new THREE.Mesh(new THREE.PlaneGeometry(o.larga * 2, 9.5).rotateY(Math.PI / 2), verde);
    veu.position.y = 5;
    g.add(veu, placa('OFICINA', '#eafff0', '#2c8a45', o.larga));
  }
  function placa(texto, tinta, fundo, larga) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 96;
    const x = c.getContext('2d');
    x.fillStyle = fundo; x.fillRect(0, 0, 512, 96);
    x.fillStyle = tinta; x.font = '900 62px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(texto, 256, 52, 490);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(16, larga * 1.6), 3).rotateY(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t }));
    m.position.set(-0.95, 10.8, 0);
    return m;
  }
  // entrada dos atalhos e linha de chegada
  p.fitas.forEach((f, k) => {
    if (!k) return;
    let m = 30;
    while (m < 160 && p.parede(p.ponto(k, m).x - p.ponto(k, m).dz * f.larga[0], p.ponto(k, m).z + p.ponto(k, m).dx * f.larga[0]) < -2 | p.parede(p.ponto(k, m).x + p.ponto(k, m).dz * f.larga[0], p.ponto(k, m).z - p.ponto(k, m).dx * f.larga[0]) < -2) m += 5;
    const q = { ...p.ponto(k, m) };
    portal(q, '#d9476b').add(placa(`ATALHO · ${f.nome}`, '#fff', '#b32e52', q.larga));
  });
  const linhas = p.fechada ? [[p.largada, 'LARGADA']] : [[p.largada, 'LARGADA'], [p.meta, 'CHEGADA']];
  for (const [m, texto] of linhas) {
    const q = { ...p.ponto(0, m) };
    portal(q, '#f0a52e').add(placa(texto, '#2b1a14', '#ffd34d', q.larga));
    const quadros = [];
    for (let i = 0; i < 20; i++) for (let k = 0; k < 2; k++) if ((i + k) % 2) quadros.push(caixa(2, 0.05, 2, '#fff6e2', { x: k * 2, z: (i - 9.5) * 2 }));
    const xadrez = new THREE.Mesh(juntar(quadros), new THREE.MeshBasicMaterial({ vertexColors: true }));
    xadrez.position.set(q.x, p.chao(q.x, q.z) + 0.3, q.z);
    xadrez.rotation.y = -Math.atan2(q.dz, q.dx);
    grupo.add(xadrez);
  }

  palco.cena.add(grupo);
  const perto = (o, c) => Math.hypot(o.x - c.x, o.z - c.z);
  return {
    atualizar(m, t) {
      const c = palco.camera.position;
      for (const o of grupo.children) if (o.isGroup && o !== chao) o.visible = perto(o.position, c) < VISTA;
      for (const o of chao.children) { const e = o.geometry.boundingSphere; o.visible = !e || e.radius > 2000 || perto(e.center, c) < VISTA + e.radius; }
      brilho.opacity = 0.65 + 0.3 * Math.sin(t * 9);
      caixas.forEach((g, i) => { if (m.caixas[i] > m.tempo) g.visible = false; g.rotation.set(0.5, t * 1.6 + i, 0.4); g.position.y = p.caixas[i].y + 1.8 + Math.sin(t * 2.4 + i) * 0.25; });
      for (const [i, g] of barris) if (m.barris[i] > m.tempo) g.visible = false;
    },
    remover() {
      palco.cena.remove(grupo);
      grupo.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.material?.map) { o.material.map.dispose(); o.material.dispose(); } });
    },
  };
}
