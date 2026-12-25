// Os obstáculos da ilha, cada um dentro do volume que a colisão lhe dá. No referencial do objeto, x vai no comprimento.
import { ruido } from '../../../../nucleo/aleatorio.js';
import { THREE } from '../../base.js';
import { matriz, rumo, rocha } from '../comum.js';
import { f, juntar, comIndice, fixo, caixa, cil, bola, cupula, anel, cano, letreiro, item } from './formas.js';
import { pano, figura, redondo, coracao, quadrado } from './panos.js';

const FERRO = '#54505e', ESCURO = '#2a2430', BRANCO = '#f6f2e6', VERMELHO = '#e8382a', AMARELO = '#ffcc1e', AZUL = '#2a7fe0', VERDE = '#3fb43a';

export function criarMarcos(ctx, soltos) {
  const { p } = ctx;
  const PI = Math.PI;
  // junta, leva ao lugar e entrega ao lote
  const por = (o, l) => soltos.push(fixo(juntar(l).applyMatrix4(matriz(o.x, o.y, o.z, rumo(o.dx, o.dz)))));

  // ---------- varal ----------
  const mastros = p.obstaculos.filter((o) => o.tipo === 'mastro');
  function mastro(o) {
    const r = o.raio, alto = o.y1 - o.y, l = [f(cil(10, 0.8), '#9a6a3a', 0, alto / 2 - 2, 0, 0, 0, 0, r, alto + 4, r)];
    for (let y = 3; y < alto - 3; y += 7) l.push(f(cil(10), '#6e4424', 0, y, 0, 0, 0, 0, r * 1.08, 0.6, r * 1.08));
    l.push(f(bola(1), VERMELHO, 0, alto + 1.6, 0, 0, 0, 0, 2.6), caixa(0.3, 5, 0.3, ESCURO, 0, alto + 5, 0), caixa(6, 3, 0.2, AMARELO, 3, alto + 6, 0));
    // cruzeta onde o fio amarra
    l.push(caixa(1.2, 1.2, 9, '#6e4424', 0, alto - 4, 0));
    por(o, l);
  }
  if (mastros.length === 2) {
    const [a, b] = mastros, topo = (o) => o.y1 - 4;
    const fio = [];
    for (let i = 0; i <= 8; i++) { const t = i / 8; fio.push([a.x + (b.x - a.x) * t, topo(a) + (topo(b) - topo(a)) * t - Math.sin(t * PI) * 2.4, a.z + (b.z - a.z) * t]); }
    soltos.push(fixo(cano(fio, BRANCO, 0.45, 0.45, 5, 24)));
  }
  let peca = 0;
  function varal(o) {
    const n = peca++, a = o.meioComp, y0 = o.y0 - o.y, y1 = o.y1 - o.y, l = [];
    const tipo = ['camiseta', 'calca', 'meia'][n % 3], alto = y1 - y0;
    // U sobe (camiseta) ou desce (calça e meia, penduradas pela boca)
    const vira = tipo === 'camiseta' ? 1 : -1;
    const meio = y0 + alto / 2, meiaAlt = alto / 2 / (tipo === 'calca' ? 0.95 : tipo === 'meia' ? 0.95 : 0.92);
    const onda = (x, y) => Math.sin(x * 0.45 + n) * 0.5 * (1 - (y - y0) / alto);
    const em = (U, V, z = 0) => { const x = V * a * vira, y = meio + U * meiaAlt * vira; return [x, y, onda(x, y) + z]; };
    const tinta = [
      (U, V, beira) => (beira ? '#10487a' : Math.floor((U + 2) * 5) % 2 ? '#1f9fe8' : '#e8f6ff'),
      (U, V, beira) => (beira ? '#8a3a10' : U < -0.75 ? '#c85a14' : Math.sin(U * 4 + V * 9) > 0.8 ? '#e07014' : '#ff8a1e'),
      (U, V, beira) => (beira ? '#7a1434' : U < -0.68 || U > 0.72 ? BRANCO : '#f23a6a'),
    ][n % 3];
    l.push(pano(tipo, em, tinta, { linhas: 18, colunas: 3 }));
    // estampa nas duas faces
    for (const z of [-0.14, 0.14]) {
      const cola = (U, V, pontos, cor, afasta = 1) => l.push(figura((u, v) => em(u, v, z * afasta), U, V, meiaAlt, a, pontos, cor));
      if (n % 3 === 0) { cola(0.2, 0, redondo(4.6, 12), AMARELO); cola(0.2, 0, coracao(3.2), VERMELHO, 2); }
      if (n % 3 === 1) { for (const [U, V] of [[-0.3, -0.45], [-0.05, 0.4], [0.3, -0.45], [0.55, 0.42], [0.8, -0.43]]) cola(U, V, redondo(1.5), BRANCO); cola(0.1, -0.5, quadrado(2.4), VERDE, 2); }
      if (n % 3 === 2) { cola(-0.1, -0.3, coracao(2.6), BRANCO); cola(0.35, -0.2, coracao(2.6), BRANCO); }
    }
    // prendedores do tamanho de carros, agarrados no alto
    const boca = tipo === 'camiseta' ? [-0.34, 0.34] : tipo === 'calca' ? [-0.55, 0.55] : [-0.75, 0.05];
    boca.forEach((V, i) => {
      const x = V * a, cor = [AMARELO, VERMELHO, VERDE][(n + i) % 3];
      for (const s of [-1, 1]) l.push(caixa(2.2, 7, 0.9, cor, x, y1 + 0.6, s * 0.95, 0, -s * 0.09), caixa(2.2, 1.6, 0.9, cor, x, y1 + 4.6, s * 1.5, 0, s * 0.5));
      l.push(f(anel(0.22, 5, 10), '#b8b4c0', x, y1 + 2, 0, PI / 2, 0, 0, 1.5));
      // o laço até o fio
      l.push(caixa(0.35, 3, 0.35, BRANCO, x, y1 + 4, 0));
    });
    por(o, l);
  }

  // ---------- tênis ----------
  function tenis(o) {
    const c = o.meioComp, w = o.meioLarg, h = o.y1 - o.y, l = [];
    // contorno do pé: arredondado nas duas pontas
    const sola = (x) => w * Math.min(1, Math.sqrt(Math.max(0, 1 - (x / c) ** 6)) * (0.9 + 0.1 * Math.cos(x / c * 4)));
    const casco = (perfil, cor, n = 12) => {
      // prisma ao longo de x: perfil(x) = [meia largura embaixo, meia largura em cima, base, topo]
      const P = [];
      const q = (a, b, c2, d) => P.push(...a, ...b, ...c2, ...c2, ...b, ...d);
      for (let i = 0; i < n; i++) {
        const [x0, x1] = [i, i + 1].map((j) => -c * Math.cos(j / n * PI));
        const secao = (x) => { const [b, t, y, z] = perfil(x); return [[x, y, -b], [x, z, -t], [x, z, t], [x, y, b]]; };
        const s = secao(x0), r = secao(x1);
        for (let k = 0; k < 3; k++) q(s[k], s[k + 1], r[k], r[k + 1]);
        if (i === 0) q(s[0], s[3], s[1], s[2]);
        if (i === n - 1) q(r[1], r[2], r[0], r[3]);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.computeVertexNormals();
      l.push(f(g, cor));
      g.dispose();
    };
    casco((x) => [sola(x), sola(x), -4, 0.6], '#4a4456');
    casco((x) => [sola(x) * 1.02, sola(x) * 1.02, 0.6, 3 + Math.max(0, x / c - 0.6) * 3], BRANCO);
    // o cabedal: calcanhar alto, peito descendo até o bico
    const topo = (x) => { const t = x / c; return t < -0.25 ? h * (0.9 + 0.1 * Math.max(0, -t - 0.6) * 2) : t < 0.45 ? h * (0.9 - (t + 0.25) / 0.7 * 0.38) : h * (0.52 - Math.max(0, t - 0.75) * 0.5); };
    casco((x) => [sola(x) * 0.95, sola(x) * 0.6, 2.8, topo(x)], VERMELHO, 16);
    // biqueira, contraforte e a faixa lateral
    l.push(f(cupula(10), BRANCO, c * 0.74, 2.8, 0, 0, 0, 0, c * 0.23, h * 0.26, w * 0.8));
    l.push(caixa(1.4, h * 0.62, w * 0.9, AMARELO, -c * 0.955, h * 0.5, 0, 0, 0, -0.06));
    for (const s of [-1, 1]) {
      for (const [x, y, giro, comp] of [[-6, 5.2, 0.35, 13], [3.5, 4.6, -0.22, 10]]) l.push(caixa(comp, 1.3, 0.5, BRANCO, x, y, s * w * 0.87, 0, -s * 0.3, giro));
      l.push(f(cil(10), AMARELO, -10, 7.4, s * w * 0.77, 0, PI / 2 - s * 0.3, 0, 2.2, 0.6, 2.2));
    }
    // a boca e a língua
    l.push(f(cil(14), ESCURO, -c * 0.53, h * 0.92, 0, 0, 0, 0, c * 0.26, 0.7, w * 0.52), f(anel(0.14, 5, 16), AMARELO, -c * 0.53, h * 0.96, 0, 0, PI / 2, 0, c * 0.27, w * 0.54, 5));
    l.push(caixa(3, 4.6, w * 0.8, AMARELO, -c * 0.22, h * 0.92, 0, 0, 0, -0.45));
    // cadarço cruzado e o laço caído
    for (let i = 0; i < 4; i++) {
      const x = -c * 0.12 + i * 3.6, y = topo(x) + 0.4, x2 = x + 3, y2 = topo(x2) + 0.4;
      for (const s of [-1, 1]) l.push(cano([[x, y, -s * w * 0.55], [(x + x2) / 2, (y + y2) / 2 + 0.5, 0], [x2, y2, s * w * 0.55]], BRANCO, 0.42, 0.42, 5, 5));
    }
    l.push(cano([[-c * 0.12, topo(-c * 0.12), 1], [-7, h + 2, 5], [-2, h - 1, w + 1.5], [3, 2, w + 3], [8, 0.4, w + 5]], BRANCO, 0.45, 0.45, 5, 18));
    por(o, l);
  }

  // ---------- latas ----------
  let latas = 0;
  function lata(o) {
    const r = o.raio, h = o.y1 - o.y, n = latas++, nome = n ? 'cola' : 'sopa', l = [];
    const corpo = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true);
    l.push(f(cil(16, 1, true), '#c8ccd8', 0, h / 2 - 1.5, 0, 0, 0, 0, r, h + 3, r));
    l.push(letreiro(corpo, nome, 0, h * 0.5, 0, n, r * 1.015, h * 0.66, r * 1.015, 2));
    corpo.dispose();
    for (const y of [h * 0.16, h * 0.84, h - 0.3]) l.push(f(anel(0.06, 3, 16), '#e8ecf4', 0, y, 0, 0, PI / 2, 0, r * 1.02, r * 1.02, r * 1.4));
    l.push(f(cil(16), '#9aa0b0', 0, h - 0.7, 0, 0, 0, 0, r * 0.97, 0.5, r * 0.97));
    // tampa aberta e torta, ou o canudo do refrigerante
    if (!n) {
      l.push(f(cil(16), '#d8dce8', -r * 1.28, h + r * 0.55, 0, 0, 0, -1.0, r * 0.9, 0.5, r * 0.9));
      for (let i = 0; i < 9; i++) l.push(f(bola(0), ['#ff8a1e', '#ffb43a', '#e8382a'][i % 3], Math.cos(i * 2.4) * r * 0.6, h - 0.2 + (i % 3) * 0.4, Math.sin(i * 2.4) * r * 0.6, i, i, 0, 1.4));
    } else {
      l.push(cano([[0, h - 1, 0], [1, h + 6, 0], [1.6, h + 8.5, 0], [5.5, h + 9.5, 0]], VERMELHO, 0.8, 0.8, 7, 10));
    }
    por(o, l);
  }

  // ---------- sofá ----------
  function sofa(o) {
    const c = o.meioComp, w = o.meioLarg, h = o.y1 - o.y, l = [], COR = '#8a3fb8', CLARA = '#a85ad0';
    for (const x of [-1, 1]) for (const z of [-1, 1]) l.push(f(cil(8, 1.3), '#6e4424', x * (c - 1.5), -0.4, z * (w - 1.2), 0, 0, 0, 0.7, 3, 0.7));
    l.push(caixa(c * 2, 2.6, w * 2, COR, 0, 2.2, 0));
    l.push(caixa(c * 2 - 1, h - 3, 2.4, COR, 0, (h + 3) / 2, -w + 1.2, 0, -0.06));
    l.push(f(cil(10), CLARA, 0, h - 0.2, -w + 1.1, 0, 0, PI / 2, 1.4, c * 2 - 1, 1.4));
    for (const s of [-1, 1]) l.push(caixa(2.6, 3.2, w * 2, COR, s * (c - 1.3), 4.7, 0), f(cil(12), CLARA, s * (c - 1.3), 6.3, 0, 0, PI / 2, 0, 1.6, w * 2 + 0.3, 1.6));
    for (const s of [-1, 0, 1]) {
      if (s === 1) continue;
      l.push(caixa(c * 0.6, 1.3, w * 1.45, CLARA, s * c * 0.62, 4.1, 0.9), caixa(c * 0.58, h - 5, 1.3, CLARA, s * c * 0.62, h * 0.66, -w + 2.8, 0, -0.14));
    }
    // a almofada que sumiu: mola saltada, moedas e a almofada largada em pé
    const mola = [];
    for (let i = 0; i <= 36; i++) mola.push([c * 0.62 + Math.cos(i * 1.05) * 1.3, 3.5 + i / 36 * 4, 1 + Math.sin(i * 1.05) * 1.3]);
    l.push(cano(mola, '#c8ccd8', 0.25, 0.25, 4, 36));
    l.push(f(cil(10), AMARELO, c * 0.4, 3.6, w * 0.6, 0, 0, 0, 1.1, 0.3, 1.1), caixa(c * 0.5, 1.3, w * 1.2, CLARA, c + 0.6, 2.4, w * 0.3, 0.2, 0, 1.25));
    l.push(caixa(4, 0.3, 3.4, '#4ac0a0', -c * 0.6, 4.85, 1.4, 0.3), caixa(c * 0.35, 3.2, 0.2, '#ffd21e', -c * 0.2, 2.2, w + 0.1, 0, 0, 0.1));
    por(o, l);
  }

  // ---------- o cargueiro encalhado ----------
  function navio(o) {
    const c = o.meioComp, w = o.meioLarg, h = o.y1 - o.y, l = [], COR = '#e8622a';
    // casco: proa em bico para +x
    const planta = new THREE.Shape([[-c, -w * 0.8], [-c * 0.8, -w], [c * 0.55, -w], [c, 0], [c * 0.55, w], [-c * 0.8, w], [-c, w * 0.8]].map(([x, z]) => new THREE.Vector2(x, z)));
    const prisma = (y0, y1, enc, cor) => {
      const g = new THREE.ExtrudeGeometry(planta, { depth: y1 - y0, bevelEnabled: false }).rotateX(-PI / 2);
      l.push(f(g, cor, 0, y0, 0, 0, 0, 0, enc, 1, enc));
      g.dispose();
    };
    prisma(-4, 2.4, 0.9, '#4a3a58'); prisma(2.4, 6.8, 1, COR); prisma(6.8, 7.6, 1.03, BRANCO);
    for (let x = -c * 0.7; x < c * 0.5; x += 7) for (const s of [-1, 1]) l.push(f(cil(10), ESCURO, x, 4.6, s * w * 0.99, 0, PI / 2, 0, 1.3, 0.3, 1.3), f(anel(0.25, 3, 8), AMARELO, x, 4.6, s * (w + 0.12), 0, 0, 0, 1.4));
    const nome = new THREE.PlaneGeometry(30, 4.3);
    for (const s of [-1, 1]) l.push(letreiro(nome, 'navio', 3, 4.6, s * (w + 0.45), s > 0 ? 0 : PI));
    nome.dispose();
    // contêineres tortos e a torre de comando na popa
    const cores = [AZUL, VERDE, AMARELO, VERMELHO, '#8a3fb8'];
    for (let i = 0; i < 8; i++) {
      const x = -c * 0.28 + (i % 4) * 10.5, z = i < 4 ? -w * 0.42 : w * 0.42;
      l.push(caixa(9.6, 3.4, w * 0.72, cores[i % 5], x, 9.4, z, (ruido(i * 7, 3) - 0.5) * 0.12));
      for (let k = -3; k <= 3; k += 2) l.push(caixa(0.5, 3, w * 0.74, ESCURO, x + k * 1.3, 9.4, z));
    }
    l.push(caixa(9.6, 3.2, w * 0.72, cores[2], -c * 0.28 + 14, 12.7, -w * 0.3, 0.1, 0, -0.05));
    l.push(caixa(9, h - 7.6, w * 1.3, BRANCO, -c * 0.66, (h + 7.6) / 2, 0), caixa(10, 1, w * 1.55, AZUL, -c * 0.66, h - 0.4, 0));
    for (let z = -w * 0.5; z <= w * 0.5; z += w * 0.33) l.push(caixa(0.4, 2, 2, '#38e0ff', -c * 0.66 + 4.6, h - 2.6, z));
    l.push(f(cil(8), VERMELHO, -c * 0.7, h + 3, 0, 0, 0, 0, 1.6, 6, 1.6), caixa(0.3, 6, 0.3, ESCURO, -c * 0.6, h + 3, 3));
    // turbinas: uma inteira, a outra caída no chão soltando peças
    for (const s of [-1, 1]) {
      const caida = s > 0, y = caida ? 1 : 6, z = s * (w + 3.4), x = -c * 0.8 + (caida ? 5 : 0);
      l.push(f(cil(14, 0.8), '#5a6478', x, y, z, caida ? 0.5 : 0, 0, PI / 2 + (caida ? -0.35 : 0), 3.6, 11, 3.6));
      l.push(f(anel(0.2, 5, 14), AMARELO, x - 5.6, caida ? y - 1.9 : y, z + (caida ? 2.9 : 0), PI / 2 + (caida ? 0.5 : 0), 0, 0, 3.3), f(cil(10), ESCURO, x - 5.2, caida ? y - 1.8 : y, z + (caida ? 2.7 : 0), caida ? 0.5 : 0, 0, PI / 2, 3, 0.5, 3));
      if (!caida) l.push(caixa(5, 1.2, 5, COR, x, y, s * (w + 0.6)));
    }
    // asa quebrada fincada e balão de socorro furado
    l.push(caixa(9, 0.8, 16, BRANCO, c * 0.15, 3.5, -w - 6, 0.25, 0.45), caixa(9.2, 0.9, 2.4, VERMELHO, c * 0.15 - 1.7, 6.6, -w - 12.4, 0.25, 0.45));
    por(o, l);
  }

  // ---------- costelas ----------
  let osso = 0;
  const OSSO = '#f8ecca';
  function costela(o) {
    const s = Math.sign(o.gira), i = Math.floor(osso++ / 2), h = o.y1 - o.y;
    // o meio do par, no mundo: a coluna passa por cima
    const cx = -262 + i * 17, cz = 5 - i * 3, px = cx - o.x, pz = cz - o.z, alto = p.chao(cx, cz) + 24 - o.y;
    const l = [cano([[o.x, o.y - 3, o.z], [o.x - px * 0.05, o.y + h * 0.5, o.z - pz * 0.09], [o.x, o.y + h, o.z], [o.x + px * 0.35, o.y + alto - 1.5, o.z + pz * 0.35], [o.x + px * 0.97, o.y + alto, o.z + pz * 0.97]], OSSO, o.raio * 1.1, 0.75, 7, 14)];
    l.push(f(bola(1), OSSO, o.x, o.y, o.z, 0, 0, 0, o.raio * 1.35, 1.6, o.raio * 1.35));
    if (s > 0) {
      // a vértebra, e o pedaço de coluna até a próxima
      l.push(f(cil(8, 0.8), OSSO, cx, o.y + alto, cz, 0.18, 0, PI / 2, 2.2, 4.4, 2.2), f(cil(6, 0.2), OSSO, cx, o.y + alto + 3, cz, 0, 0, 0, 1.1, 4, 1.1));
      if (i < 4) l.push(cano([[cx, o.y + alto, cz], [cx + 8.5, o.y + alto + 0.6, cz - 1.5], [cx + 17, o.y + alto, cz - 3]], OSSO, 0.9, 0.9, 6, 6));
      if (i === 0) caveira(l, cx - 9, o.y + alto + 2.5, cz + 1.6);
      if (i === 4) l.push(cano([[cx, o.y + alto, cz], [cx + 16, o.y + 21, cz - 6], [cx + 25, o.y + 13, cz - 4], [cx + 30, o.y + 12, cz + 3]], OSSO, 1.4, 0.3, 6, 14));
    }
    soltos.push(fixo(juntar(l)));
  }
  // lá no alto, olhando para oeste; o rumo da coluna é (17, -3)
  function caveira(l, x, y, z) {
    const g = [f(bola(2), OSSO, 0, 2.2, 0, 0, 0, 0, 7.5, 6.5, 6.5), caixa(8, 3.6, 7.5, OSSO, -7, 0.2, 0), caixa(8.5, 1.4, 6, OSSO, -6.5, -4, 0, 0, 0, 0.18), caixa(3, 2.6, 6.2, OSSO, -1.5, -2.6, 0)];
    for (const s of [-1, 1]) {
      g.push(f(bola(1), ESCURO, -5.4, 3, s * 3.2, 0, 0, 0, 2.3), f(bola(0), '#ff3a1e', -7, 3, s * 3.3, 0, 0, 0, 0.75), f(bola(0), ESCURO, -11, 1.2, s * 1.4, 0, 0, 0, 0.8));
      for (let k = 0; k < 4; k++) g.push(f(cil(4, 0), BRANCO, -10 + k * 1.9, -2.3, s * 3.2, 0, PI, 0, 0.7, 1.9, 0.7));
      g.push(cano([[1, 6, s * 4], [3, 11, s * 7], [-2, 13, s * 8]], '#d8b878', 2, 0.2, 6, 8));
    }
    l.push(juntar(g).applyMatrix4(matriz(x, y, z, Math.atan2(3, 17), 0, 0.08)));
  }

  // ---------- o controle de videogame ----------
  function controle(o) {
    const c = o.meioComp, w = o.meioLarg, h = o.y1 - o.y, l = [], COR = '#4a3ad8';
    l.push(caixa(c * 1.3, h + 2, w * 1.7, COR, 0, h / 2 - 1.3, -0.4));
    for (const s of [-1, 1]) {
      l.push(f(cil(16, 0.9), COR, s * c * 0.62, h / 2 - 1.3, 0, 0, 0, 0, w * 1.02, h + 2, w * 1.02));
      l.push(f(cil(10, 0.8), '#342a9a', s * c * 0.74, h / 2 - 1.6, w * 0.7, 0, 0.25, -s * 0.2, 2.2, h + 1, 2.8));
      // analógico
      l.push(f(cil(12), ESCURO, s * c * 0.25, h - 0.1, w * 0.35, 0, 0, 0, 1.6, 0.7, 1.6), f(cil(8, 1.3), '#8a8496', s * c * 0.25, h + 0.7, w * 0.35, 0, 0, 0, 0.8, 1.4, 0.8), f(cil(12), ESCURO, s * c * 0.25, h + 1.6, w * 0.35, 0, 0, 0, 1.3, 0.5, 1.3));
      l.push(caixa(3.6, 1.2, 1.2, AMARELO, s * c * 0.6, h - 1, -w - 0.2));
    }
    l.push(caixa(3.8, 0.8, 1.2, ESCURO, -c * 0.62, h - 0.1, -0.6), caixa(1.2, 0.8, 3.8, ESCURO, -c * 0.62, h - 0.1, -0.6));
    [[1.5, 0, VERMELHO], [-1.5, 0, AZUL], [0, 1.5, VERDE], [0, -1.5, AMARELO]].forEach(([x, z, cor]) => l.push(f(cil(10, 0.85), cor, c * 0.62 + x, h + 0.2, -0.6 + z, 0, 0, 0, 0.85, 0.9, 0.85)));
    for (const x of [-1, 1]) l.push(caixa(1.3, 0.4, 0.5, BRANCO, x, h - 0.2, -w * 0.45));
    // o fio arrancado, serpenteando pelo chão
    const fio = [[0, 2, -w - 0.3], [1, 0.6, -w - 5], [-7, 0.4, -w - 9], [-3, 0.4, -w - 16], [8, 0.4, -w - 18], [13, 0.4, -w - 26]].map(([x, y, z]) => {
      const wx = o.x + o.dx * x - o.dz * z, wz = o.z + o.dz * x + o.dx * z;
      return [x, p.chao(wx, wz) - o.y + y, z];
    });
    l.push(cano(fio, ESCURO, 0.55, 0.55, 5, 26));
    por(o, l);
  }

  // ---------- miúdos: poucas formas, repetidas ----------
  const forma = (lista) => comIndice(juntar(lista));
  function cactoForma(n, olhos) {
    const G = '#3fae3c', E = '#2c8a34', lados = [9, 6, 4][n];
    const l = [f(cil(lados), G, 0, 3.5, 0, 0, 0, 0, 1.1, 11, 1.1), f(cupula(lados), G, 0, 9, 0, 0, 0, 0, 1.1, 1.4, 1.1)];
    for (const [s, y, sobe] of [[1, 4, 3.4], [-1, 5.8, 2.4]]) {
      l.push(f(cil(lados), E, s * 1.3, y, 0, 0, 0, PI / 2, 0.55, 1.4, 0.55), f(cil(lados), E, s * 1.9, y + sobe / 2, 0, 0, 0, 0, 0.55, sobe + 1, 0.55));
      if (n < 2) l.push(f(cupula(lados), E, s * 1.9, y + sobe + 0.5, 0, 0, 0, 0, 0.55, 0.7, 0.55));
    }
    if (n === 0) {
      l.push(f(bola(0), '#ff4a8a', 0, 10.4, 0, 0, 0, 0, 0.7, 0.45, 0.7));
      for (const s of [-1, 1]) if (olhos) l.push(f(bola(0), BRANCO, s * 0.38, 7.6, 1.02, 0, 0, 0, 0.34, 0.45, 0.2), f(bola(0), ESCURO, s * 0.32, 7.55, 1.2, 0, 0, 0, 0.15, 0.2, 0.12));
    }
    return forma(l);
  }
  const cactos = [true, false].map((olhos) => [0, 1, 2].map((n) => cactoForma(n, olhos)));
  const pedraForma = (semente, detalhe) => {
    const g = rocha(semente, detalhe, { aspero: 0.6 }), pos = g.attributes.position;
    const l = f(g, '#ffffff');
    const cor = l.attributes.color, a = new THREE.Color('#8b7a9a'), b = new THREE.Color('#c0a8b0');
    for (let i = 0; i < cor.count; i++) (pos.getY(i - (i % 3)) > 0.35 ? b : a).toArray(cor.array, i * 3);
    g.dispose();
    return comIndice(l);
  };
  const pedras = [3, 11].map((s) => [1, 0, 0].map((d) => pedraForma(s, d)));
  // monte de ferro-velho de raio 3 e altura 7
  function sucataForma(variante, n) {
    const l = [], cores = ['#c0503a', '#4a7aa8', '#b8622a', '#6a7488', '#d8a83a', '#6a8a4a'];
    const cor = (i) => cores[(i + variante * 2) % cores.length];
    l.push(f(cil(n ? 6 : 8, 0.4), '#7a4a38', 0, 0.5, 0, 0, 0, 0, 3, 3, 3));
    l.push(caixa(3.4, 1.9, 2.6, cor(0), -0.6, 2.4, 0.3, 0.5 + variante, 0.15, -0.2), caixa(2.4, 2.2, 2, cor(1), 0.9, 3.6, -0.5, -0.4, -0.25, 0.3));
    l.push(caixa(0.45, 5.6, 0.45, '#6a7488', -0.8, 4.4, -0.6, 0, 0.25, 0.3), caixa(2.6, 0.4, 1.8, cor(3), 0.2, 4.9, 0.5, variante, -0.5, 0.5));
    if (n < 2) {
      l.push(f(anel(0.38, n ? 4 : 6, n ? 8 : 12), ESCURO, 1.7, 1.6, 1.6, 0.6, -0.9, 0, 1.2), f(anel(0.38, n ? 4 : 6, n ? 8 : 12), ESCURO, -0.2, 4.6, 0, 0, 1.3, 0.3, 1));
      l.push(f(cil(6), cor(4), 1.2, 5.2, 0.2, 0, 0.4, -0.7, 0.6, 2.6, 0.6));
    }
    if (n === 0) l.push(f(cil(8), '#c8ccd8', -1.8, 1.8, 1.7, 0, 1.2, 0.4, 0.9, 1.6, 0.9), f(bola(0), cor(5), -0.9, 6.7, -1.1, 0, 0, 0, 0.6), caixa(1.6, 1.1, 0.15, BRANCO, 0.4, 2.3, 1.9, -0.2, 0, 0.2));
    return forma(l);
  }
  const sucatas = [0, 1, 2].map((v) => [0, 1, 2].map((n) => sucataForma(v, n)));

  function cacto(o) { soltos.push(item(cactos[o.id % 3 ? 1 : 0], o.x, p.chao(o.x, o.z), o.z, { ry: o.gira, sx: o.raio / 1.3, sy: (o.y1 - o.y) / 10, sz: o.raio / 1.3, ate: [70, 180] })); }
  function pedra(o) { soltos.push(item(pedras[o.id % 2], o.x, p.chao(o.x, o.z) + 0.6, o.z, { ry: o.gira, sx: o.raio, sy: (o.y1 - o.y) * 0.62, sz: o.raio, ate: [70, 180] })); }
  function sucata(o) { soltos.push(item(sucatas[o.id % 3], o.x, p.chao(o.x, o.z), o.z, { ry: o.gira, sx: o.raio / 3, sy: (o.y1 - o.y) / 7, sz: o.raio / 3, ate: [70, 170] })); }

  return { mastro, varal, tenis, lata, sofa, navio, costela, controle, cacto, pedra, sucata };
}
