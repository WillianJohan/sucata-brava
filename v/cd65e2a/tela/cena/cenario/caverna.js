// Galeria funda: pedra molhada, lâmpadas de mineração que ainda acendem, ferro arruinado, fendas de luz e lava.
import { ruido } from '../../../nucleo/aleatorio.js';
import { THREE, METAL, peca, caixa, tubo, juntar } from '../base.js';
import { amassar, aoLongo, cabe, liso, matriz, materialRocha, pintar, rocha, ruido3, rumo } from './comum.js';
import { AMBAR, barra, trelica, no, local } from './pecas.js';

export const CFG = {
  chao: [1.5, 1.4, 1.3], trilha: [3.6, 3.2, 2.7], parede: [1.7, 1.6, 1.55], escChao: 6, escTrilha: 9, escParede: 11,
  fChao: 0.8, fParede: 1.2, rastro: 0.4, rugoso: 0.42, pe: 0.3, paredeMin: 0.9, faceta: 0.6, vista: 330,
};
const QUENTE = [1.7, 1.05, 0.5], AZUL = [0.35, 0.65, 0.95];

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
  const g = new THREE.CylinderGeometry(1, 1, alto, 14, Math.round(alto / 1.4), false).translate(0, alto / 2, 0);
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
function agulha(semente, raio, comp, lados = 9) {
  const g = new THREE.CylinderGeometry(1, 0, comp, lados, 7, true).translate(0, -comp / 2, 0);
  return pintar(amassar(g, (v) => {
    const t = 1 + v.y / comp, r = raio * (0.06 + 0.94 * t ** 0.8) * (1 + (ruido3(v.x * 3 + semente, v.y * 0.7, v.z * 3) - 0.5) * 0.7);
    const h = Math.hypot(v.x, v.z);
    if (h > 1e-3) { v.x *= r / h; v.z *= r / h; }
  }, 0.45), '#ffffff', (x, y) => 0.6 + 0.6 * liso(-y / comp));
}

export function criar(ctx) {
  const { of, p, sorte, solo, brilha } = ctx, metal = of.metal;
  const pedra = of.dono(materialRocha('caverna/parede_d', 'caverna/parede_n', { escala: 7, cor: '#ffffff', rugoso: 0.5, forca: 1.6 }));
  pedra.color.setRGB(1.7, 1.6, 1.55); pedra.envMapIntensity = 1.6;
  // o que está na pista é de pedra mais clara que a parede: tem de saltar aos olhos no escuro
  const marco = of.dono(materialRocha('caverna/parede_d', 'caverna/parede_n', { escala: 5, rugoso: 0.6, forca: 1.6 }));
  marco.color.setRGB(3.1, 2.8, 2.5); marco.envMapIntensity = 1.6;
  const poe = (mat, g, o, y = o.y, sombra = true) => of.lote(mat, no(g, o, y), o.x, o.z, { sombra });
  const coords = (o, x, z) => { const [a, , b] = local(o, x, 0, z); return { x: a, z: b }; };

  function pilar(o) {
    const chao = p.chao(o.x, o.z), teto = p.teto(o.x, o.z);
    poe(marco, colunaDePedra(o.raio, teto - chao + 5, o.id * 2.3), o, chao - 1);
    of.lote(metal, no(peca(new THREE.CylinderGeometry(o.raio + 0.3, o.raio + 0.3, 0.4, 14, 1, true), '#4a3426', { y: 4.4, metal: METAL.ferrugem }), o, chao), o.x, o.z);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4, w = local(o, Math.cos(a) * (o.raio + 0.4), chao + 4.4, Math.sin(a) * (o.raio + 0.4));
      of.lote(brilha, pintar(new THREE.BoxGeometry(0.34, 0.7, 0.34).translate(...w), new THREE.Color(...AMBAR)), o.x, o.z);
      of.halo(...w, new THREE.Color(0.5, 0.25, 0.03), 5);
    }
  }
  // crista de rocha: lajes em pé, lado a lado
  function muro(o) {
    const s = Math.sign(o.lado);
    for (let z = -o.meioLarg + 1.2, i = 0; z < o.meioLarg + 6; z += 2.1, i++) {
      const alto = 2.2 + (i ? ruido(i * 3.1, o.id) * 0.6 : 0);
      const g = rocha(o.id * 3 + i, 2, { sx: 1.55, sy: alto, sz: 1.75, aspero: 0.55 }).applyMatrix4(matriz(Math.sin(i * 7.7) * 0.2, 1.2, s * z, i * 1.3 % 0.5 - 0.25, 0, Math.sin(i * 4.1) * 0.09));
      // o topo e as faces não passam do que a colisão cobre
      const v = g.attributes.position;
      for (let j = 0; j < v.count; j++) { v.setX(j, Math.max(-2.2, Math.min(2.2, v.getX(j)))); v.setY(j, Math.min(3.9 + ruido(j % 7, i) * 0.4, v.getY(j))); }
      poe(marco, g, o);
    }
    for (let i = 0; i < 7; i++) poe(marco, rocha(i + o.id, 0, { sy: 0.7 }).applyMatrix4(matriz((i % 2 ? 1 : -1) * 1.4, 0, s * (i / 7 - 0.4) * o.meioLarg * 2, i, 0, 0, 0.6)), o);
  }
  // alternam a ponte de pedra e a passarela de ferro caindo aos pedaços
  function viga(o) {
    const s = Math.sign(o.lado), meio = o.y0 - o.y + 1.3, comp = o.meioLarg * 2 + 8;
    const parede = s * (o.meioLarg + 4);
    if (o.id % 2) {
      const g = new THREE.BoxGeometry(2.6, 2.3, comp, 3, 3, Math.round(comp / 1.5));
      poe(marco, pintar(amassar(g, (v) => {
        const h = ruido3(v.x * 0.9 + o.id, v.y * 0.9, v.z * 0.55) - 0.5, t = (v.z * s + comp / 2) / comp;
        v.x += h * 0.8; v.y += (ruido3(v.z * 0.7, v.x, v.y + 9) - 0.5) * 0.9;
        // arco: engrossa por baixo junto da parede
        if (v.y < 0) v.y *= 1 + Math.max(0, t - 0.86) * 7;
      }, 0.7)), o, o.y + meio);
      // pedra na ponta quebrada
      for (let i = 0; i < 3; i++) poe(marco, rocha(o.id + i, 1, { sy: 0.9 }).applyMatrix4(matriz(0, meio + (i - 1) * 0.5, -s * (o.meioLarg - 0.7 - i * 0.8), i * 2, 0, 0, 1.1)), o);
    } else {
      const de = -s * o.meioLarg, l = [
        trelica([0, meio - 0.55, de], [0, meio - 0.55, parede], 1.5, '#7a4526', 0.3, 2.2),
        caixa(2.6, 0.22, o.meioLarg * 2 + 4, '#4d4238', { y: meio + 0.4, z: s * 2, metal: METAL.xadrez, pintura: 0.3, escala: 2 }),
        tubo(0.4, 0.4, o.meioLarg * 2 + 4, '#5a4a3a', { x: 0.7, y: meio - 1, z: s * 2, ry: Math.PI / 2, metal: METAL.ferrugem }),
      ];
      for (let z = -o.meioLarg + 0.4; z < o.meioLarg + 2; z += 2.8) for (const x of [-1.2, 1.2]) {
        if (ruido(z * 3.1, x + o.id) > 0.72) continue;
        l.push(barra([x, meio + 0.4, s * z], [x, meio + 1.3, s * z + Math.sin(z) * 0.3], 0.13, '#6a4a2a'), barra([x, meio + 1.25, s * z], [x, meio + 1.2 - ruido(z, x) * 0.3, s * (z + 2.6)], 0.11, '#6a4a2a'));
      }
      of.lote(metal, no(juntar(l), o), o.x, o.z, { sombra: true });
    }
    // apoio do lado da parede
    const w = coords(o, 0, s * (o.meioLarg + 4));
    poe(marco, colunaDePedra(2.2, o.y1 - o.y + 4, o.id), { ...o, ...w }, o.y - 3);
  }
  function estalactite(o) {
    const chao = o.y0, teto = o.y1, comp = teto - chao + 1;
    const g = pintar(amassar(new THREE.CylinderGeometry(1, 1, comp, 11, Math.round(comp / 1.1), false).translate(0, comp / 2, 0), (v) => {
      // raio cheio quase até a ponta: é o que a colisão cobra
      const t = v.y / comp;
      let r = o.raio * Math.min(1.15, 0.22 + 1.1 * liso(v.y / 3.6)) * (0.92 + (ruido3(v.x * 2 + o.id, v.y * 0.5, v.z * 2) - 0.5) * 0.55);
      r = Math.min(r, o.raio + 0.5) * (1 + 1.3 * liso((t - 0.7) / 0.3));
      const h = Math.hypot(v.x, v.z);
      if (h > 0.3) { v.x *= r / h; v.z *= r / h; }
    }, 0.55), '#ffffff', (x, y) => 1.5 - 0.7 * liso(y / 6));
    poe(marco, g, o, chao);
    // ponta acesa por um sinal preso nela
    of.lote(brilha, no(pintar(new THREE.OctahedronGeometry(0.34), new THREE.Color(...AMBAR)), o, chao - 0.2), o.x, o.z);
    of.halo(o.x, chao - 0.2, o.z, new THREE.Color(0.55, 0.28, 0.03), 7);
  }

  function decorar() {
    // ---------- lâmpadas ----------
    const poste = juntar([tubo(0.14, 0.2, 7.6, '#4a382a', { y: 2.8, rz: Math.PI / 2, metal: METAL.ferrugem }, 6), caixa(0.14, 0.14, 1.1, '#3a2e24', { y: 6.6, z: 0.4 }), caixa(0.7, 0.18, 0.7, '#2c2620', { y: 6.85, z: 0.9 }), caixa(0.5, 0.1, 0.5, '#2c2620', { y: 5.9, z: 0.9 })]);
    const bulbo = pintar(new THREE.BoxGeometry(0.4, 0.75, 0.4).translate(0, 6.38, 0.9).toNonIndexed(), new THREE.Color(3.2, 2, 0.9));
    for (const l of ctx.lampadas) {
      if (!l.poste) continue;
      // o braço do poste aponta para dentro da pista
      const t = matriz(l.x, l.pe - 0.2, l.z, rumo(l.dx, l.dz) + (l.lado > 0 ? Math.PI : 0));
      of.lote(metal, poste.clone().applyMatrix4(t), l.x, l.z, { alcance: 260 });
      of.lote(brilha, bulbo.clone().applyMatrix4(t), l.x, l.z);
      of.halo(l.x + l.dz * l.lado * 0.9, l.pe + 6.2, l.z - l.dx * l.lado * 0.9, new THREE.Color(0.5, 0.3, 0.12), 7);
    }
    poste.dispose(); bulbo.dispose();
    // ---------- fendas no teto ----------
    const reste = of.dono(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    const P = [], C = [], ind = [], perfil = [0, 0.6, 1, 0.6, 0];
    for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) {
      const t = j / 2, x = (i / 4 - 0.5) * (9 - t * 5), f = perfil[i] * [0, 0.55, 1][j] * 0.11;
      P.push(x, t, 0); C.push(f * 0.5, f * 0.85, f * 1.1);
    }
    for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) { const a = j * 5 + i; ind.push(a, a + 1, a + 5, a + 1, a + 6, a + 5); }
    const feixe = new THREE.BufferGeometry();
    feixe.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    feixe.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    feixe.setIndex(ind);
    for (const l of ctx.lampadas) {
      if (!l.fenda) continue;
      const alto = p.teto(l.x, l.z) - l.y + 5;
      for (const ry of [0, 1.1, 2.2]) of.copia('fenda', feixe, reste, { x: l.x, y: l.y - 3, z: l.z, ry, sx: 1, sy: alto, sz: 1 }, { alcance: 260, regiao: 500 });
      of.halo(l.x, l.y - 3 + alto - 2, l.z, new THREE.Color(0.35, 0.55, 0.75), 16);
    }
    // ---------- pedra ----------
    const pingos = [1, 2].map((i) => agulha(i * 3.7, 1, 6));
    const pedras = [1, 2].map((i) => rocha(i * 5.9, 1, { sx: 1.1, sy: 0.75 }));
    // estalactites do teto: fora da pista descem à vontade, por cima dela param alto
    aoLongo(p, sorte, 7, [-24, 9], -40, (q) => {
      const teto = p.teto(q.x, q.z), sobra = teto - p.superficie(q.x, q.z) - (p.parede(q.x, q.z) < 1.5 ? 15 : 3);
      if (sobra < 2 || p.parede(q.x, q.z) > 12) return;
      const comp = Math.min(sobra, 2 + sorte() ** 2 * 10), i = Math.floor(sorte() * 2);
      of.copia(`pingo${i}`, pingos[i], pedra, { x: q.x, y: teto + 2.4, z: q.z, ry: sorte() * 6, sx: 0.5 + sorte() * 1.4, sz: 0.5 + sorte() * 1.4, sy: (comp + 2) / 6, cor: '#cfcac4' }, { alcance: 230, regiao: 260, ralo: true });
    });
    aoLongo(p, sorte, 9, [1.2, 6], 1.4, (q) => {
      const i = Math.floor(sorte() * 2), s = 0.35 + sorte() ** 2 * 1.3;
      if (p.parede(q.x, q.z) < s * 1.3 + 0.4) return;
      if (sorte() < 0.45) of.copia(`estalagmite${i}`, pingos[i], pedra, { x: q.x, y: solo(q.x, q.z) - 0.8, z: q.z, ry: sorte() * 6, rx: Math.PI, sx: s, sz: s, sy: s * (0.6 + sorte() * 0.7) }, { alcance: 190, ralo: true });
      else of.copia(`pedra${i}`, pedras[i], pedra, { x: q.x, y: solo(q.x, q.z) - s * 0.3, z: q.z, ry: sorte() * 6, s: s * 1.2 }, { sombra: true, alcance: 190, ralo: true });
    });
    // ---------- ferro arruinado ----------
    const passarela = juntar([
      caixa(9, 0.16, 2.2, '#4a3c30', { metal: METAL.xadrez, pintura: 0.3 }), caixa(9, 0.3, 0.14, '#6a3c22', { z: 1.05, metal: METAL.ferrugem }), caixa(9, 0.3, 0.14, '#6a3c22', { z: -1.05, metal: METAL.ferrugem }),
      ...[-4, -1, 2, 4.4].map((x) => barra([x, 0, -1], [x, 1.3, -1], 0.12, '#6a4a2a')), barra([-4, 1.3, -1], [2, 1.25, -1], 0.1, '#6a4a2a'), barra([2, 1.25, -1], [4.4, 0.5, -0.8], 0.1, '#6a4a2a'),
      barra([-3, 0, 0.8], [-3, -2.8, -1], 0.24, '#4a3424'), barra([3, 0, 0.8], [3, -2.8, -1], 0.24, '#4a3424'), tubo(0.34, 0.34, 10, '#5a4634', { y: -0.7, z: 0.2, metal: METAL.ferrugem }),
    ]);
    const tambores = juntar([0, 1, 2].map((i) => tubo(0.55, 0.55, 1.5, i % 2 ? '#3f4a40' : '#6a2c1e', { x: i * 1.15 - 1, y: i === 2 ? 0.55 : 0.75, z: i === 2 ? 0.8 : 0, rz: i === 2 ? 0 : Math.PI / 2, metal: METAL.ferrugem }, 10)));
    aoLongo(p, sorte, 80, [1.6, 3.6], 1.5, (q, lado) => {
      if (sorte() < 0.35 || !cabe(p, q, q.dx, q.dz, 5.5)) return;
      const alto = sorte() < 0.7;
      const g = (alto ? passarela : tambores).clone().applyMatrix4(matriz(q.x, alto ? p.chao(q.x, q.z) + 4 + sorte() * 3 : solo(q.x, q.z), q.z, rumo(q.dx, q.dz) + (lado > 0 ? 0 : Math.PI), 0, (sorte() - 0.5) * 0.14));
      of.lote(metal, g, q.x, q.z, { sombra: true, alcance: 230 });
    });
    passarela.dispose(); tambores.dispose();
    // balizas rentes ao chão
    const olho = pintar(new THREE.BoxGeometry(0.5, 0.24, 0.5).translate(0, 0.55, 0).toNonIndexed(), new THREE.Color(...AMBAR));
    const toco = tubo(0.14, 0.2, 0.9, '#2a2420', { y: 0.2, rz: Math.PI / 2 }, 6);
    p.fitas.forEach((f, k) => {
      for (let m = 4; m < f.comprimento; m += 15) for (const s of [-1, 1]) {
        const q = p.ponto(k, m, s * (p.ponto(k, m).larga + 0.6));
        if (p.parede(q.x, q.z) < 0.2 || p.abismoEm(k, m, 4)) continue;
        const t = matriz(q.x, p.superficie(q.x, q.z) - 0.05, q.z, rumo(q.dx, q.dz));
        of.lote(metal, toco.clone().applyMatrix4(t), q.x, q.z, { alcance: 180 });
        of.lote(brilha, olho.clone().applyMatrix4(t), q.x, q.z);
      }
    });
    olho.dispose(); toco.dispose();
  }
  return { pilar, muro, viga, estalactite, decorar };
}
