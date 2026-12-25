// O que não bate em ninguém: a cerca de boias no limite, o mar em volta, a caverna por dentro e o miúdo do chão.
import { THREE } from '../../base.js';
import { f, juntar, comIndice, caixa, cil, bola, cupula, anel, letreiro, item, fixo } from './formas.js';

const ESCURO = '#2a2430', BRANCO = '#f6f2e6', VERMELHO = '#e8382a', AMARELO = '#ffcc1e', AZUL = '#2a7fe0';
const PI = Math.PI;
const forma = (l) => comIndice(juntar(l));
const tres = (fazer) => [0, 1, 2].map((n) => forma(fazer(n)));

function cerca(ctx, soltos) {
  const boia = (cor) => tres((n) => {
    const l = [f(cil([10, 7, 5][n], 0.45), cor, 0, 5, 0, 0, 0, 0, 4.2, 10, 4.2), f(cil([10, 7, 5][n], 0.7), BRANCO, 0, 5, 0, 0, 0, 0, 3.2, 3, 3.2), caixa(0.5, 7, 0.5, ESCURO, 0, 13, 0), caixa(4.6, 2.6, 0.3, cor, 2.4, 15.2, 0)];
    if (n < 2) l.push(f(anel(0.34, n ? 4 : 6, n ? 8 : 14), ESCURO, 0, 1, 0, 0, PI / 2, 0, 4.4), f(bola(0), AMARELO, 0, 17, 0, 0, 0, 0, 1.1));
    return l;
  });
  const pneus = tres((n) => {
    const l = [];
    for (let i = 0; i < 3; i++) l.push(f(anel(0.42, [6, 4, 3][n], [12, 8, 6][n]), i === 1 ? '#4a4252' : ESCURO, i * 0.4 - 0.4, 1.4 + i * 2.6, 0, 0, PI / 2, 0, 3.5 - i * 0.4));
    if (n < 2) l.push(caixa(0.6, 9, 0.6, AMARELO, 0, 11, 0), caixa(5, 2, 0.4, VERMELHO, 0, 15, 0));
    return l;
  });
  const formas = [boia(VERMELHO), pneus, boia(AZUL), pneus];
  const raio = ctx.p.dados.mar.fim + 4, n = 112;
  for (let i = 0; i < n; i++) {
    const a = i / n * PI * 2;
    soltos.push(item(formas[i % 4], Math.cos(a) * raio, -0.6, Math.sin(a) * raio, { ry: -a + PI / 2, ate: [110, 250] }));
    // entre uma e outra, a corrente de bolinhas
    const b = (i + 0.5) / n * PI * 2;
    soltos.push(item(bolinhas, Math.cos(b) * raio, 0.2, Math.sin(b) * raio, { ry: -b + PI / 2, ate: [60, 120], some: 260 }));
  }
}
let bolinhas;

// barris, destroços e um tubarão de lata boiando entre a praia e a cerca
function destrocos(ctx, soltos) {
  const { p, sorte } = ctx;
  const barril = tres((n) => {
    const l = [f(cil([10, 7, 5][n]), VERMELHO, 0, 0, 0, 0, 0, PI / 2, 1.3, 3.4, 1.3)];
    if (n < 2) for (const x of [-1, 1]) l.push(f(cil([10, 7][n]), AMARELO, x, 0, 0, 0, 0, PI / 2, 1.38, 0.3, 1.38));
    return l;
  });
  const asa = tres((n) => {
    const l = [caixa(14, 0.6, 5, BRANCO, 0, 0.6, 0, 0, 0, 0.22), caixa(3, 0.7, 5.1, VERMELHO, 5, 1.7, 0, 0, 0, 0.22)];
    if (n < 2) l.push(f(cil(8, 0.7), '#6a7488', -3, -0.2, 2.4, 0, 0, PI / 2, 1.5, 5, 1.5), caixa(2.4, 3.6, 0.4, AZUL, 6.6, 2.6, 0, 0, 0, -0.4));
    return l;
  });
  const barbatana = tres(() => [f(cil(3, 0), '#7a8aa0', 0, 2, 0, 0, 0, -0.35, 2.4, 5, 0.5), f(bola(0), BRANCO, 0, 0, 0, 0, 0, 0, 3.6, 0.35, 1.6)]);
  const boia = tres((n) => [f(anel(0.34, [6, 4, 3][n], [12, 9, 6][n]), '#ff7a1e', 0, 0.4, 0, 0, PI / 2, 0, 2.6), f(anel(0.36, 4, [12, 9, 6][n], PI / 2), BRANCO, 0, 0.4, 0, 0, PI / 2, 0, 2.6)]);
  for (let i = 0, t = 0; i < 70 && t < 600; t++) {
    const a = sorte() * PI * 2, r = 315 + sorte() * 95, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (p.chao(x, z) > -3) continue;
    const tipo = [barril, barril, boia, asa, barbatana, barril, boia][i++ % 7];
    soltos.push(item(tipo, x, 0.15, z, { ry: sorte() * 6.28, rz: (sorte() - 0.5) * 0.25, s: 0.8 + sorte() * 0.4, ate: [70, 160], some: 480 }));
  }
}

// marcos de fora do limite: o pato de banho gigante a oeste e o farol de sucata ao sul
function horizonte(soltos) {
  const Y = '#ffd21e', pato = [f(bola(2), Y, 0, 9, 0, 0, 0, 0, 26, 15, 19), f(bola(2), Y, 15, 29, 0, 0, 0, 0, 12, 11.5, 11), f(cil(12, 0.45), '#ff7a1e', 28, 27, 0, 0, 0, -PI / 2, 4.6, 9, 7), f(cil(8, 0.1), Y, -24, 18, 0, 0, 0, 0.9, 7, 13, 9)];
  for (const s of [-1, 1]) pato.push(f(bola(1), BRANCO, 23, 32.5, s * 7, 0, 0, 0, 3), f(bola(1), ESCURO, 25.6, 32.8, s * 7.5, 0, 0, 0, 1.4), f(bola(1), '#f0b414', -3, 11, s * 17, 0, 0, 0.25, 13, 7, 4));
  soltos.push(fixo(juntar(pato).rotateY(-0.35).translate(-505, -1, 120)));
  const farol = [f(cil(9, 0.7), '#6a5a78', 0, 2, 0, 0, 0, 0, 20, 8, 20)];
  for (let i = 0; i < 6; i++) farol.push(f(cil(10, 0.9), i % 2 ? BRANCO : VERMELHO, 0, 11 + i * 9, 0, 0, 0, 0, 9 - i * 0.8, 9.2, 9 - i * 0.8));
  farol.push(f(cil(10), ESCURO, 0, 61, 0, 0, 0, 0, 7, 1.5, 7), f(cil(8), '#9ff0ff', 0, 65, 0, 0, 0, 0, 3.6, 7, 3.6), f(cil(8, 0.05), VERMELHO, 0, 72, 0, 0, 0, 0, 6, 7, 6));
  soltos.push(fixo(juntar(farol).translate(-70, 0, 500)));
}

// placas de beira de trilha, do tamanho de gente grande
function placas(ctx, soltos) {
  const { p } = ctx, plano = new THREE.PlaneGeometry(12, 4.4);
  const por = (x, z, nome, olha) => {
    const y = p.chao(x, z);
    const l = [caixa(0.6, 9, 0.6, '#6e4424', -4.5, 2.5, -0.4), caixa(0.6, 9, 0.6, '#6e4424', 4.5, 2.5, -0.4), letreiro(plano, nome, 0, 8.5, 0), caixa(12.4, 4.8, 0.3, '#3a2438', 0, 8.5, -0.25)];
    soltos.push(fixo(juntar(l).rotateY(olha).translate(x, y, z), 420));
  };
  por(-18, 62, 'ilha', 3.5); por(-118, 36, 'farol', 1.9); por(128, -92, 'lava', -0.75);
  plano.dispose();
}

// onde o teto começa, vindo de cada ponta do túnel
function bocas(p) {
  const l = [];
  for (const t of p.dados.montanha.tuneis) for (const pontos of [t.pontos, [...t.pontos].reverse()]) {
    achar: for (let i = 1; i < pontos.length; i++) {
      const [ax, az] = pontos[i - 1], [bx, bz] = pontos[i], comp = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / comp, dz = (bz - az) / comp;
      for (let d = 0; d < comp; d += 2) {
        const x = ax + dx * d, z = az + dz * d;
        if (p.teto(x, z) === Infinity) continue;
        l.push({ x, z, dx, dz, meia: t.meia, y: p.chao(x, z), teto: p.teto(x, z) });
        break achar;
      }
    }
  }
  return l;
}

const CRISTAIS = [[0.1, 1.7, 2.2], [2.2, 0.25, 1.9], [0.4, 2, 0.3], [2.4, 1.3, 0.05]];
function caverna(ctx, soltos) {
  const { of, p, sorte, brilha } = ctx;
  // as bocas: pedras em arco, dentes, luzes e a placa
  const plano = new THREE.PlaneGeometry(22, 4.3);
  for (const b of bocas(p)) {
    const l = [], luz = [], nx = -b.dz, nz = b.dx, alto = b.teto - b.y, sai = Math.atan2(-b.dx, -b.dz);
    const em = (lado, y, frente = 0) => [b.x + nx * lado - b.dx * frente, b.y + y, b.z + nz * lado - b.dz * frente];
    for (let i = 0; i <= 12; i++) {
      const a = i / 12 * PI, lado = Math.cos(a) * (b.meia + 3.5), y = Math.sin(a) ** 0.7 * (alto + 2.5) - 0.5;
      l.push(f(bola(0), i % 2 ? '#c87a5a' : '#e0a070', ...em(lado, y, 2), sorte() * 6, sorte() * 6, 0, 3.6, 3.2, 3.6));
      if (i > 2 && i < 10) l.push(f(cil(5, 0), '#f6e8c8', ...em(Math.cos(a) * (b.meia - 1), alto + 0.2 - (i % 2) * 0.5, 2.5), 0, PI, 0, 1.1, 2.6 + (i % 3), 1.1));
    }
    const centro = em(0, alto + 9, 4.5);
    l.push(letreiro(plano, 'caverna', ...centro, sai), caixa(23, 5.3, 0.5, '#3a2438', ...em(0, alto + 9, 4.1), sai));
    for (const s of [-1, 1]) {
      l.push(caixa(0.7, 7, 0.7, '#6e4424', ...em(s * 9, alto + 5, 3.4)));
      // lampião de cada lado
      const pe = em(s * (b.meia - 0.2), 7, 3.5);
      l.push(caixa(1.8, 0.4, 1.8, ESCURO, pe[0], pe[1] + 1.4, pe[2]), caixa(1.8, 0.4, 1.8, ESCURO, pe[0], pe[1] - 1.4, pe[2]));
      luz.push(f(cil(6), [2.6, 1.6, 0.2], ...pe, 0, 0, 0, 0.8, 2.4, 0.8));
    }
    soltos.push(fixo(juntar(l)));
    of.lote(brilha, juntar(luz), b.x, b.z, { alcance: 300, regiao: 420 });
  }
  plano.dispose();

  // cristais brotando do pé das paredes e lampiões no teto, ao longo dos túneis
  const cristal = (x, z, cor, tam, l) => {
    const y = p.chao(x, z);
    for (let i = 0; i < 4; i++) {
      const s = tam * (i ? 0.45 + sorte() * 0.35 : 1);
      l.push(f(bola(0), cor.map((v) => v * [0.85, 0.45, 0.65, 0.3][i]), x + (i ? (sorte() - 0.5) * 2.6 : 0), y + s * 1.4, z + (i ? (sorte() - 0.5) * 2.6 : 0), sorte() * 6, (sorte() - 0.5) * 1.1, (sorte() - 0.5) * 1.1, s * 0.6, s * 2.1, s * 0.6));
    }
  };
  let n = 0;
  const trechos = p.dados.montanha.tuneis.flatMap((t) => t.pontos.slice(1).map((b, i) => [t.pontos[i], b, t.meia]));
  for (const [[ax, az], [bx, bz], meia] of trechos) {
    const comp = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / comp, dz = (bz - az) / comp, l = [], ferro = [];
    for (let d = 5; d < comp; d += 13, n++) {
      const cx = ax + dx * d, cz = az + dz * d;
      if (p.teto(cx, cz) === Infinity) continue;
      const s = n % 2 ? 1 : -1;
      // encosta na parede: anda para o lado até bater
      let lado = meia * 0.6;
      while (lado < 34 && p.parede(cx - dz * s * lado, cz + dx * s * lado) < 0) lado += 1;
      cristal(cx - dz * s * lado, cz + dx * s * lado, CRISTAIS[n % 4], 0.9 + sorte() * 0.8, l);
      if (n % 2) continue;
      const y = p.teto(cx, cz) - 2.4;
      ferro.push(caixa(0.2, 3.4, 0.2, ESCURO, cx, y + 2.4, cz), f(cil(6, 0.3), ESCURO, cx, y + 1, cz, 0, 0, 0, 1.5, 0.8, 1.5), f(cil(6), ESCURO, cx, y - 1.1, cz, 0, 0, 0, 0.9, 0.3, 0.9));
      l.push(f(cil(6), [2.6, 1.7, 0.3], cx, y, cz, 0, 0, 0, 0.75, 1.8, 0.75));
    }
    if (l.length) of.lote(brilha, juntar(l), ax, az, { alcance: 170, regiao: 420 });
    if (ferro.length) soltos.push(fixo(juntar(ferro), 190));
  }
  // o salão: um cristalzão de cada cor nos cantos
  for (const s of p.dados.montanha.saloes) {
    const l = [];
    for (let i = 0; i < 4; i++) {
      const a = 0.5 + i * PI / 2;
      let r = 14;
      while (r < 45 && p.parede(s.x + Math.cos(a) * r, s.z + Math.sin(a) * r) < 0) r += 1;
      cristal(s.x + Math.cos(a) * r, s.z + Math.sin(a) * r, CRISTAIS[i], 2.3, l);
    }
    of.lote(brilha, juntar(l), s.x, s.z, { alcance: 170, regiao: 420 });
  }
}

// miúdo baixo para o chão não ficar liso: nada passa de 1,5 m, então não precisa de colisão
function miudos(ctx, soltos) {
  const { p, sorte } = ctx, { vulcao, roupas } = p.dados;
  const moita = (cor) => tres((n) => (n < 2 ? [-0.7, 0, 0.7] : [0]).map((x, i) => f(cil([4, 3, 3][n], 0), cor, x, 0.55, (i % 2) * 0.5, i, (i - 1) * 0.3, -x * 0.5, 0.45, 1.3 + (i === 1) * 0.5, 0.45)));
  const flor = (cor) => tres((n) => {
    const l = [];
    for (let i = 0; i < (n === 0 ? 3 : n === 1 ? 2 : 1); i++) {
      const x = i * 0.9 - 0.9, z = (i % 2) * 0.8, y = 0.8 + i % 2 * 0.3;
      l.push(f(cil(5, 0), cor, x, y, z, i, PI, 0, 0.55, 0.45, 0.55));
      if (n === 0) l.push(f(cil(4, 0), AMARELO, x, y + 0.32, z, 0, 0, 0, 0.22, 0.2, 0.22), caixa(0.1, y, 0.1, '#2c7a2a', x, y / 2, z));
    }
    return l;
  });
  const pedrinhas = tres((n) => [f(bola(0), '#a89aae', 0, 0.2, 0, 1, 0, 0, 0.9, 0.6, 0.7), ...(n < 2 ? [f(bola(0), '#8b7a9a', 1.1, 0.1, 0.5, 2, 0, 0, 0.45)] : [])]);
  const pneu = tres((n) => [f(anel(0.42, [5, 4, 3][n], [10, 8, 5][n]), ESCURO, 0, 0.45, 0, 0, PI / 2, 0, 1.1)]);
  const ossos = tres(() => [caixa(2.4, 0.3, 0.35, '#f8ecca', 0, 0.25, 0), ...[-1.2, 1.2].map((x) => f(bola(0), '#f8ecca', x, 0.25, 0, 0, 0, 0, 0.35, 0.3, 0.55))]);
  const parafuso = tres((n) => [f(cil(6), '#b8bccc', 0, 0.45, 0, 0, 0, PI / 2, 0.3, 2.4, 0.3), f(cil(6), '#8a8ea0', 1.3, 0.45, 0, 0, 0, PI / 2, 0.75, 0.5, 0.75), ...(n < 2 ? [f(anel(0.3, 4, 6), '#e0a020', -0.7, 0.45, 0, PI / 2, 0, 0, 0.45)] : [])]);
  const concha = tres(() => [f(cupula(7), '#ff9ab0', 0, 0.05, 0, 0, 0, 0, 0.8, 0.45, 0.9)]);
  const brasa = tres(() => [f(bola(0), '#3a2430', 0, 0.3, 0, 1, 2, 0, 1.1, 0.8, 0.9), f(bola(0), [2.2, 0.5, 0.02], 0.3, 0.8, 0.2, 0, 0, 0, 0.3)]);
  const verdes = [moita('#4aa62c'), moita('#8cc82a'), flor('#ff5a8a'), flor('#f8f4ff'), flor('#a86aff'), pedrinhas, pneu, parafuso, moita('#4aa62c'), moita('#3c9a40')];
  const praia = [concha, concha, pedrinhas, ossos], cinza = [brasa, pedrinhas, ossos, brasa], seco = [moita('#d8a83a'), pedrinhas, ossos, parafuso, pneu];
  const naRoupa = (x, z) => roupas.some((r) => { const c = Math.cos(r.gira), s = Math.sin(r.gira), dx = x - r.x, dz = z - r.z; return Math.hypot((dx * c + dz * s) / r.meioComp, (-dx * s + dz * c) / r.meioLarg) < 1.1; });
  const passo = 17;
  for (let x = -330; x < 330; x += passo) for (let z = -330; z < 330; z += passo) {
    const qx = x + sorte() * passo, qz = z + sorte() * passo, y = p.chao(qx, qz), qual = sorte();
    if (y < 0.5 || p.parede(qx, qz) > -2 || p.liquidoEm(qx, qz) || naRoupa(qx, qz)) continue;
    const dv = Math.hypot(qx - vulcao.x, qz - vulcao.z);
    if (dv < vulcao.boca + 8) continue;
    const grupo = dv < vulcao.raio ? cinza : y < 2.6 ? praia : qx < -110 && qz > 80 ? seco : verdes;
    // em touceiras, para não parecer semeado em régua
    for (let i = 0, n = 1 + Math.floor(sorte() * 3); i < n; i++) {
      const ax = qx + (i ? (sorte() - 0.5) * 7 : 0), az = qz + (i ? (sorte() - 0.5) * 7 : 0);
      soltos.push(item(grupo[Math.floor((qual + i * 0.13) * grupo.length) % grupo.length], ax, p.chao(ax, az) - 0.1, az, { ry: sorte() * 6.28, s: 0.8 + sorte() * 0.6, ate: [26, 60], some: 110, ralo: i > 0 }));
    }
  }
}

export function enfeitar(ctx, soltos) {
  bolinhas = tres((n) => (n < 2 ? [-4, 0, 4] : [0]).map((x) => f(bola(0), AMARELO, x, 0, 0, 0, 0, 0, 1.2)));
  cerca(ctx, soltos);
  destrocos(ctx, soltos);
  horizonte(soltos);
  placas(ctx, soltos);
  caverna(ctx, soltos);
  miudos(ctx, soltos);
}
