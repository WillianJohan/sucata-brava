// Cânion no fim da tarde: rocha em camadas, sucata grande nas beiras, postes com cabo e mato seco.
import { ruido } from '../../../nucleo/aleatorio.js';
import { THREE, METAL, peca, caixa, tubo, juntar } from '../base.js';
import { amassar, aoLongo, cabe, cartao, liso, matriz, materialFolha, materialRocha, pintar, rocha, ruido3, rumo } from './comum.js';
import { AMBAR, VERMELHO, barra, trelica, luz, no, local } from './pecas.js';

export const CFG = {
  chao: [1.3, 1.02, 0.72], trilha: [0.8, 0.64, 0.5], parede: [0.98, 0.9, 0.82], escChao: 7, escTrilha: 9, escParede: 13,
  fChao: 0.9, fParede: 0.7, rastro: 0.42, faceta: 0.34, rugoso: 0.95, pe: 0.36, paredeMin: 0, estratos: true, vista: 480,
};

// coluna de rocha em camadas, com o raio nunca além do que a colisão aceita
export function colunaDeRocha(raio, alto, semente, { base = 1.06, topo = 1 } = {}) {
  const g = new THREE.CylinderGeometry(1, 1, alto, 13, Math.round(alto / 1.5), false).translate(0, alto / 2, 0);
  return pintar(amassar(g, (v) => {
    const a = Math.atan2(v.z, v.x), y = v.y, camada = Math.floor((y + Math.sin(a * 2 + semente) * 0.5) / 2.6);
    const degrau = ruido(camada * 3.7 + semente, semente) - 0.5;
    let r = raio * (0.98 + degrau * 0.34 + (ruido3(v.x * 2.4 + semente, y * 0.5, v.z * 2.4) - 0.5) * 0.45);
    r = Math.min(r, raio + 0.4);
    if (y < 3) r *= 1 + (base - 1) * (1 - y / 3);
    if (y > 16) r *= 1 + (topo - 1) * liso((y - 16) / 6);
    const h = Math.hypot(v.x, v.z);
    if (h > 0.5) { v.x *= r / h; v.z *= r / h; }
    v.y += degrau * 0.5;
  }, 0.75), '#ffffff', (x, y) => 0.55 + 0.45 * liso(y / 5));
}

// ---------- sucata ----------
const fosco = { metal: METAL.gasto, pintura: 0.95, fuligem: 0.25 };
export { carcacas };
const ferr = { metal: METAL.ferrugem, pintura: 0.55 }, ond = { metal: METAL.ondulado, pintura: 0.45 }, placas = { metal: METAL.placas, pintura: 0.5 };
const roda = (x, y, z, rx = Math.PI / 2, r = 1.1) => peca(new THREE.TorusGeometry(r, r * 0.34, 5, 10), '#1c1a18', { x, y, z, rx: rx - Math.PI / 2, metal: METAL.gasto, pintura: 0.95, liso: true });
// casco: anéis e chapas faltando deixam ver as cavernas
function casco(raio, comp, lados = 14, fatias = 6, semente = 1, falha = 0.66) {
  const l = [], cores = ['#807a6e', '#77706a', '#827a6c', '#6e4632', '#7a7468'];
  const passo = comp / fatias;
  for (let i = 0; i < fatias; i++) for (let j = 0; j < lados; j++) {
    const h = ruido(i * 3.3 + semente, j * 2.7 + semente * 5);
    if (h > falha) continue;
    const g = new THREE.CylinderGeometry(raio * (1 + (h - 0.4) * 0.07), raio * (1 + (h - 0.4) * 0.07), passo * 0.97, 2, 1, true, (j / lados) * Math.PI * 2, (Math.PI * 2 / lados) * 0.96);
    g.rotateZ(Math.PI / 2).translate(-comp / 2 + (i + 0.5) * passo, 0, 0);
    l.push(peca(g, cores[(i + j * 3 + semente) % 5], h > 0.45 ? ferr : placas));
  }
  for (let i = 0; i <= fatias; i += 2) l.push(peca(new THREE.TorusGeometry(raio * 0.95, 0.14, 3, lados), '#4a3b30', { x: -comp / 2 + i * passo, ry: Math.PI / 2, ...ferr }));
  for (const a of [0.4, 1.9, 3.6, 5.1]) l.push(caixa(comp, 0.16, 0.16, '#3f352c', { y: Math.sin(a) * raio * 0.93, z: Math.cos(a) * raio * 0.93, ...ferr }));
  return l;
}
function carcacas() {
  const F = '#7a3f24', C = '#8a8880', E = '#3a332e', V = '#5a6b60', O = '#a57a28';
  return [
    // fuselagem partida, meio enterrada
    [...casco(2.6, 11, 12, 5, 2).map((g) => g.applyMatrix4(matriz(0, 1.3, 0, 0, 0.2, 0.12))),
      tubo(1.3, 1.7, 2.6, E, { x: -6.4, y: 0.7, rz: -0.1, ...ferr }), tubo(0.9, 0.9, 2.8, '#201c1a', { x: -6.7, y: 0.7, rz: -0.1 }),
      caixa(5, 0.14, 2.4, C, { x: 1, y: 3.5, z: -3.2, rx: 0.5, ry: 0.3, ...placas }), caixa(3, 0.2, 0.3, E, { x: 2, y: 3.2, z: -2.4, rx: 0.5 })],
    // cavalo de caminhão com a carroceria
    [caixa(2.6, 2.3, 2.7, V, { x: 3.4, y: 2.1, rz: 0.05, ...placas }), caixa(2.62, 0.8, 2.3, '#11161a', { x: 3.45, y: 2.6, pintura: 0.9 }), caixa(1.6, 1.2, 2.4, V, { x: 5.2, y: 1.4, rz: -0.12, ...ferr }),
      caixa(8.5, 0.35, 0.3, E, { x: -1, y: 0.9, z: -0.8, ...ferr }), caixa(8.5, 0.35, 0.3, E, { x: -1, y: 0.9, z: 0.8, ...ferr }), caixa(5.6, 2.2, 2.6, F, { x: -2.6, y: 2.2, rz: 0.07, ...ond }),
      roda(4.6, 0.7, 1.5), roda(4.6, 0.7, -1.5), roda(-3.4, 0.6, 1.5), roda(-4.9, 0.4, -1.4, 0.2), tubo(0.18, 0.18, 2.4, '#55504a', { x: 1.9, y: 3.2, z: 1.2, rz: Math.PI / 2 }, 8)],
    // pilha de vigas e tubos
    [barra([-5, 0.3, -1], [4, 1.4, 0.4], 0.55, F, ferr), barra([-4, 1.1, 0.8], [5, 0.4, -0.6], 0.5, '#5a3a28', ferr), barra([-2, 0.2, 2], [0.5, 6.2, 0.2], 0.55, F, ferr), barra([1, 0.4, -2], [-0.8, 3.8, -0.4], 0.4, E, ferr),
      tubo(0.75, 0.75, 8, C, { y: 0.6, z: 1.9, ry: 0.12, ...ferr }), tubo(0.75, 0.75, 7, F, { x: -0.5, y: 0.6, z: 3.4, ry: -0.05, ...ferr }), tubo(0.75, 0.75, 6, '#77706a', { x: 0.4, y: 1.85, z: 2.6, ry: 0.2, rz: 0.04, ...ferr }),
      tubo(0.62, 0.62, 8.05, '#15120f', { y: 0.6, z: 1.9, ry: 0.12 }), caixa(2.4, 2.4, 0.2, O, { x: 3.6, y: 1, z: -1.8, rx: -0.3, ry: 0.5, ...ond })],
    // nacele de motor tombada
    [tubo(2.1, 1.7, 4.6, C, { y: 1.5, rz: -0.22, ...placas }), tubo(2.2, 2.2, 0.5, F, { x: 2.2, y: 1, rz: -0.22, ...ferr }), tubo(1.75, 1.75, 0.6, '#161412', { x: 2.35, y: 0.97, rz: -0.22 }), tubo(0.5, 0.12, 1.2, '#8a847a', { x: 2.7, y: 0.9, rz: -0.22 }),
      tubo(1, 1.4, 2.2, E, { x: -3, y: 2.3, rz: -0.22, ...ferr }), caixa(3, 2.6, 0.18, '#736c60', { x: -1, y: 3, z: 1.4, rx: 0.5, ry: 0.2, ...placas }), barra([-1, 0, 2.6], [0.4, 2.4, 1.2], 0.25, E),
      ...[0, 1, 2, 3, 4, 5, 6].map((i) => caixa(0.1, 3.1, 0.34, '#4a453f', { x: 2.5, y: 0.95, rx: i * 0.45, ry: 0.3 }))],
    // cerca caída com placa de zinco
    [...[0, 1, 2, 3, 4].map((i) => barra([-6 + i * 3, -0.3, 0], [-6 + i * 3 + Math.sin(i * 2) * 0.7, 2.6 - (i % 3) * 0.4, Math.cos(i * 3) * 0.5], 0.22, '#4a3424', ferr)),
      barra([-6, 2, 0], [0, 1.9, 0], 0.09, E), barra([0, 1.9, 0], [6, 1.2, 0.3], 0.09, E), barra([-6, 1.1, 0], [3, 0.8, 0], 0.09, E),
      caixa(2.8, 1.7, 0.1, '#6d6a66', { x: -3, y: 1.1, z: 0.2, rx: -0.2, rz: 0.1, ...ond }), caixa(2.4, 1.6, 0.1, F, { x: 2.4, y: 0.5, z: 0.7, rx: -1.1, rz: -0.2, ...ond })],
  ].map(juntar);
}
// cargueiro inteiro encalhado, ao longe
function cargueiro() {
  return juntar([
    ...casco(9, 46, 16, 8, 3), ...casco(6.5, 16, 12, 3, 5).map((g) => g.translate(33, -1.5, 0)),
    tubo(8.4, 8.4, 45, '#1a1512', { pintura: 0.95 }, 16), tubo(3.5, 5, 9, '#4a3c32', { x: -27, y: 2, z: 4.5, ...ferr }, 12), tubo(3.5, 5, 9, '#4a3c32', { x: -27, y: 2, z: -4.5, ...ferr }, 12),
    caixa(12, 6, 9, '#77706a', { x: -12, y: 11, ...placas }), caixa(6, 3, 7, '#8a8070', { x: -9, y: 15.5, ...placas }), caixa(0.4, 1.3, 6, '#101820', { x: -5.8, y: 15.8 }),
    caixa(18, 0.8, 30, '#7a4a32', { x: -8, y: -1, rx: 0.3, ...ferr }), barra([-14, 15, 0], [-19, 29, 2], 0.6, '#55453a'), barra([-12, 15, 0], [-4, 24, -2], 0.35, '#55453a'),
  ]);
}

export function criar(ctx) {
  const { of, p, sorte, solo, brilha } = ctx, metal = of.metal;
  const matRocha = of.dono(materialRocha('deserto/parede_d', 'deserto/parede_n', { escala: 9, cor: '#d8c3ae' }));
  const mato = of.dono(materialFolha(ctx.uT, '#e0b070', { luz: 0.1, vento: 0.08 }));
  const poe = (g, o, y, sombra = true, mat = matRocha) => of.lote(mat, no(g, o, y), o.x, o.z, { sombra });

  function pilar(o) {
    const chao = p.chao(o.x, o.z), alto = o.y1 - chao + 2;
    poe(colunaDeRocha(o.raio, alto, o.id * 1.7, { topo: 1.7 }), o, chao - 1.5);
    const r = o.raio + 0.14, l = [];
    // sucata amarrada: cintas, chapas, pneus e uma viga encostada
    for (const y of [2.2, 3.1, 8.4, 13]) l.push(peca(new THREE.CylinderGeometry(r, r, 0.35, 14, 1, true), '#4a3426', { y, ...ferr, rz: Math.sin(y + o.id) * 0.04 }));
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4 + o.id, y = 1.2 + (i % 4) * 2.1;
      l.push(caixa(0.14, 1.7 + (i % 3) * 0.5, 1.2, ['#7a3f24', '#8a8578', '#a57a28'][i % 3], { x: Math.cos(a) * r, z: Math.sin(a) * r, y, ry: -a, rx: Math.sin(a * 5) * 0.3, ...ond }));
    }
    l.push(barra([r * 0.7, 0, r * 0.7], [-r * 0.2, 12, r], 0.45, '#6a3a22', ferr), roda(0, 0.5, 0, Math.PI / 2, o.raio * 0.85), roda(0.1, 1.2, 0.1, 1.45, o.raio * 0.78));
    of.lote(metal, no(juntar(l), o, chao), o.x, o.z, { sombra: true });
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4;
      const w = local(o, Math.cos(a) * (r + 0.08), chao + 5, Math.sin(a) * (r + 0.08));
      of.lote(brilha, pintar(new THREE.BoxGeometry(0.34, 0.6, 0.34).translate(...w), new THREE.Color(...AMBAR)), o.x, o.z);
      of.halo(...w, new THREE.Color(0.5, 0.25, 0.03), 5);
    }
  }
  // fuselagem de cargueiro atravessada e meio enterrada: o bico fica do lado livre
  function muro(o) {
    const s = Math.sign(o.lado), comp = o.meioLarg * 2, ponta = -s * (o.meioLarg - 3);
    const corpo = juntar([...casco(2.2, comp - 3, 16, Math.max(3, Math.round(comp / 3.4)), o.id, 0.82), tubo(1.9, 1.9, comp - 3.2, '#241c16', { ...ferr }, 14)]);
    corpo.rotateY(Math.PI / 2).scale(0.82, 1, 1).translate(0, 1.55, s * 1.5);
    of.lote(metal, no(corpo, o), o.x, o.z, { sombra: true });
    const l = [
      // bico amassado, com a cabine sem vidro
      tubo(1.25, 1.85, 2, '#8a8578', { y: 1.5, z: ponta - s, ry: s * Math.PI / 2, ...placas }), tubo(0.45, 1.25, 1.2, '#6e4632', { y: 1.4, z: ponta - s * 2.55, ry: s * Math.PI / 2, ...ferr }),
      caixa(2.9, 0.5, 1.1, '#0d1216', { y: 2.75, z: ponta - s * 0.7, rx: -s * 0.3, pintura: 0.95 }),
      // cintas e o toco da asa, que sobe torto
      ...[0.18, 0.47, 0.76].map((t) => tubo(2.27, 2.27, 0.4, '#54362a', { y: 1.55, z: s * (t * comp - o.meioLarg), ry: Math.PI / 2, sz: 0.82, ...ferr }, 16)),
      caixa(3.4, 0.22, 2.8, '#77706a', { y: 3.75, z: s * 3, rx: s * 0.05, rz: 0.04, ...placas }), caixa(0.2, 0.9, 1.9, '#6e4632', { x: 0.4, y: 3.7, z: s * 3.6, rz: 0.55, ...ferr }),
      roda(-1.6, 0.35, ponta + s * 1.5, 0.3, 0.9),
    ];
    for (let z = 4; z < comp - 5; z += 1.5) if (ruido(z * 2.3, o.id) > 0.3) l.push(caixa(0.12, 0.45, 0.7, '#0b0f12', { x: -1.79, y: 2.15, z: s * (z - o.meioLarg), pintura: 0.95 }));
    of.lote(metal, no(juntar(l), o), o.x, o.z, { sombra: true });
    // a areia e o entulho que o seguraram
    for (let i = 0; i < 9; i++) {
      const z = s * (i / 8 - 0.45) * comp * 0.95;
      poe(rocha(o.id + i, 1, { sx: 0.9, sy: 0.55 + (i % 3) * 0.25, sz: 1.5 }).applyMatrix4(matriz(i % 2 ? 1.1 : -1.1, 0, z, i)), o, o.y);
    }
  }
  // viga de treliça com tubo, saindo da parede
  function viga(o) {
    const s = Math.sign(o.lado), meio = o.y0 - o.y + 1.3, de = -s * o.meioLarg, ate = s * (o.meioLarg + 5);
    of.lote(metal, no(juntar([
      trelica([0, meio, de], [0, meio, ate], 2.3, '#8a4a28', 0.34, 2.6),
      tubo(0.72, 0.72, o.meioLarg * 2 + 4, '#6e665c', { y: meio - 0.2, z: s * 2, ry: Math.PI / 2, ...ferr }),
      caixa(2.7, 2.7, 0.35, '#3c2c20', { y: meio, z: de + s * 0.2, ...ferr }), caixa(2.7, 0.18, o.meioLarg * 0.9, '#54402c', { y: meio + 1.3, z: s * o.meioLarg * 0.3, ...ond }),
      barra([0, meio - 1, de + s * 2.5], [0.4, meio - 1.25, de + s * 7], 0.12, '#222'),
    ]), o), o.x, o.z, { sombra: true });
    // o apoio do lado da parede
    const w = local(o, 0, 0, s * (o.meioLarg + 3)), y = solo(w[0], w[2]);
    of.lote(metal, trelica([w[0], y - 3, w[2]], [w[0], o.y1 + 0.3, w[2]], 2, '#6a3c22', 0.36), o.x, o.z, { sombra: true });
  }

  const junta = (g, x, y, z, ry = 0, rx = 0, rz = 0, s = 1, op = { sombra: true }, mat = metal) => of.lote(mat, g.clone().applyMatrix4(matriz(x, y, z, ry, rx, rz, s)), x, z, op);
  function decorar() {
    const pedras = [1, 2].map((i) => rocha(i * 7.3, 1, { sx: 1, sy: 0.7 + (i % 3) * 0.2, sz: 1.15 }));
    const blocos = [1, 2].map((i) => rocha(i * 13.1, 1, { sx: 1.1, sy: 0.75 + i * 0.12, aspero: 0.95 }));
    const pousar = (nome, g, mat, q, s, op, extra = {}) => of.copia(nome, g, mat, { x: q.x, y: solo(q.x, q.z), z: q.z, ry: sorte() * 6.3, s, ...extra }, op);
    // blocos tombados ao pé da parede
    aoLongo(p, sorte, 13, [1.6, 5], 2.4, (q) => {
      const s = 0.6 + sorte() ** 2 * 2.6, i = Math.floor(sorte() * 2);
      if (p.parede(q.x, q.z) < s * 1.5 + 0.8) return;
      pousar(`pedra${i}`, pedras[i], matRocha, q, s, { regiao: 420, alcance: 340, ralo: true }, { rx: sorte() * 0.5 - 0.25 });
    });
    // cascalho e mato na beira
    const cascalho = rocha(3, 0, { sy: 0.6 });
    aoLongo(p, sorte, 4, [0.6, 2.4], 0.8, (q) => pousar('cascalho', cascalho, matRocha, q, 0.18 + sorte() * 0.45, { detalhe: 1, alcance: 130, regiao: 360 }));
    const tufo = juntar([0, 1, 2].map((i) => pintar(cartao(1.8, 1.1, [105, 890, 245, 975]).rotateY(i * 1.05))));
    aoLongo(p, sorte, 4, [0.8, 3], 1, (q) => {
      if (ruido(q.x / 23, q.z / 23) < 0.42) return;
      pousar('tufo', tufo, mato, q, 0.6 + sorte() * 0.9, { detalhe: 1, alcance: 150, regiao: 360 });
    });
    // crista quebrada
    aoLongo(p, sorte, 17, [9, 19], 8, (q) => {
      const i = Math.floor(sorte() * 2), s = 2.5 + sorte() * 4.5;
      of.copia(`bloco${i}`, blocos[i], matRocha, { x: q.x, y: solo(q.x, q.z) - s * 0.15, z: q.z, ry: sorte() * 6.3, rx: sorte() * 0.3 - 0.15, sx: s, sy: s * (0.7 + sorte() * 0.9), sz: s }, { alcance: 480, regiao: 520, ralo: true });
    });
    // agulhas de rocha que quebram o horizonte
    const agulha = colunaDeRocha(1, 9, 4.2, { base: 2.4, topo: 1.5 });
    aoLongo(p, sorte, 120, [18, 30], 16, (q) => {
      const s = 3 + sorte() * 4.5;
      of.copia('agulha', agulha, matRocha, { x: q.x, y: solo(q.x, q.z) - 3, z: q.z, ry: sorte() * 6, sx: s, sz: s, sy: 1.1 + sorte() * 1.6, rz: sorte() * 0.16 - 0.08 }, { regiao: 900, alcance: 700 });
    });
    // ---------- sucata grande ----------
    const formas = carcacas();
    let vez = 0;
    aoLongo(p, sorte, 48, [2.6, 4.5], 2.4, (q, lado, k, m) => {
      if (sorte() < 0.25 || !cabe(p, q, q.dx, q.dz, 8)) return;
      const i = vez++ % formas.length;
      // deitada ao longo da pista e encostada no pé do paredão: a metade de trás fica enterrada
      // na altura do chão da pista, não na do paredão onde encosta: assim não fica pendurada
      const pe = p.ponto(k, m, lado * (p.ponto(k, m).larga - 1));
      junta(formas[i], q.x, p.chao(pe.x, pe.z) - 0.3, q.z, rumo(q.dx, q.dz) + (sorte() - 0.5) * 0.4 + (lado > 0 ? Math.PI : 0), 0, (sorte() - 0.5) * 0.12, 0.85 + sorte() * 0.3, { sombra: true, alcance: 320 });
    }, null);
    formas.forEach((g) => g.dispose());
    const grande = cargueiro();
    p.fitas.forEach((f, k) => {
      if (k) return;
      let lado = 1;
      for (let m = 260; m < f.comprimento; m += 430) {
        lado = -lado;
        for (const d of [30, 24, 18]) {
          const meia = p.ponto(0, m).larga, q = p.ponto(0, m, lado * (meia + d));
          if (p.parede(q.x, q.z) < d - 5) continue;
          of.copia('cargueiro', grande, metal, { x: q.x, y: solo(q.x, q.z) - 1, z: q.z, ry: rumo(q.dx, q.dz) + lado * 0.45, rz: 0.14, rx: -lado * 0.22 }, { alcance: 620 });
          break;
        }
      }
    });
    // ---------- postes e cabos ----------
    const poste = juntar([barra([0, -1.5, 0], [0, 11, 0], 0.42, '#2e241c', fosco), caixa(0.22, 0.22, 3.4, '#2e241c', { y: 10.2, ...fosco }), caixa(0.2, 0.2, 2.2, '#2e241c', { y: 9.2, ...fosco }), ...[-1.5, 1.5].map((z) => tubo(0.14, 0.14, 0.4, '#9ab', { y: 10.5, z, rz: Math.PI / 2 }, 6))]);
    let lado = 1;
    p.fitas.forEach((f, k) => {
      let antes = null;
      lado = -lado;
      for (let m = 20; m < f.comprimento; m += 34) {
        const q = { ...p.ponto(k, m, lado * (p.ponto(k, m).larga + 3.2)) };
        if (p.parede(q.x, q.z) < 2.4 || sorte() < 0.07) { antes = null; continue; }
        const y = solo(q.x, q.z), rz = (sorte() - 0.5) * 0.22;
        junta(poste, q.x, y, q.z, rumo(q.dx, q.dz), rz);
        const topo = [q.x, y + 10.4, q.z];
        if (antes && Math.hypot(antes[0] - q.x, antes[2] - q.z) < 60) {
          const meio = [(antes[0] + topo[0]) / 2, (antes[1] + topo[1]) / 2 - 2.2, (antes[2] + topo[2]) / 2];
          of.lote(metal, juntar([barra(antes, meio, 0.07, '#171412'), barra(meio, topo, 0.07, '#171412')]), q.x, q.z, { detalhe: 1 });
        }
        antes = topo;
      }
    });
    // balizas tortas na beira: passam rápido e desenham a curva
    const baliza = juntar([tubo(0.14, 0.18, 2.4, '#6a3c22', { y: 1, rz: Math.PI / 2, ...ferr }, 6), caixa(0.55, 0.5, 0.55, '#3a302a', { y: 2.2 })]);
    const olho = pintar(new THREE.BoxGeometry(0.62, 0.22, 0.62).translate(0, 2.25, 0).toNonIndexed(), new THREE.Color(...AMBAR));
    p.fitas.forEach((f, k) => {
      for (let m = 6; m < f.comprimento; m += 24) for (const s of [-1, 1]) {
        const q = p.ponto(k, m, s * (p.ponto(k, m).larga + 0.9));
        const b = p.parede(q.x, q.z);
        if (b < 0.4 || p.abismoEm(k, m, 4)) continue;
        const o = { x: q.x, y: p.chao(q.x, q.z) - 0.2, z: q.z, ry: rumo(q.dx, q.dz), rx: Math.sin(m * 3.1) * 0.12 };
        junta(baliza, o.x, o.y, o.z, o.ry, o.rx, 0, 1, {});
        junta(olho, o.x, o.y, o.z, o.ry, o.rx, 0, 1, {}, brilha);
      }
    });
  }
  return { pilar, muro, viga, decorar };
}
