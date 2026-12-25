// As doze armas de ferro-velho (x para onde atiram, origem no encaixe), os enfeites de raridade e os corpos dos tiros que
// têm forma. Cada uma é montada uma vez; vestir a nave só copia números para a malha dela.
import { armaPorId } from '../../../nucleo/dados/armas.js';
import { Molde, TIPO } from './oficina.js';
import { M, luz } from './pecas.js';

const tinta = (c) => ({ t: TIPO.tinta, c });
const VERMELHO = tinta('#e8262c'), AMARELO = tinta('#ffc414'), VERDE = tinta('#54c41c'), AZUL = tinta('#1f7fe0'), BRANCO = tinta('#f6f2e6'), ROXO = tinta('#7b3fc4'), LARANJA = tinta('#ff6a10'), MADEIRA = tinta('#a8641e'), PRETO = tinta('#241c30');
// a cor de quem é rara e o brilho do elemento entram na hora de vestir
const RARO = { t: TIPO.raro, c: '#ffffff' }, ELEM = { t: TIPO.elem, c: '#ffffff' };

// cilindro deitado em x
const t = (g, x0, x1, r1, r2, mat, y = 0, z = 0, n = 10) => g.cil([x0, y, z], [x1, y, z], r1, r2, mat, n);
const aro = (g, x, r, e, mat, y = 0, z = 0) => g.torno([x, y, z], [[-e, r * 0.8], [-e * 0.5, r], [e * 0.5, r], [e, r * 0.8]], 10, mat);
const boca = (g, x, r, mat = M.piche, y = 0, z = 0) => g.torno([x, y, z], [[0.003, r], [0.004, 0.001]], 10, mat);
// bola e gota: torno de um perfil redondo
const bola = (g, c, r, mat, achata = 1) => g.torno(c, (g.det ? [-1, -0.75, -0.3, 0.3, 0.75, 1] : [-1, -0.6, 0.6, 1]).map((k) => [k * r * achata, Math.max(0.001, r * Math.sqrt(1 - k * k))]), 9, mat);
const suporte = (g, x, l, p, mat = M.chumbo) => g.bloco([x, -0.14, 0], [l, 0.2, p], mat, 0.06);

// galinha de lata de corda, olhando para +x, com os pés em y = 0
function galinha(g, s = 1) {
  const P = (x, y, z) => [x * s, y * s, z * s];
  bola(g, P(-0.05, 0.36, 0), 0.25 * s, BRANCO, 1.15);
  bola(g, P(0.24, 0.68, 0), 0.15 * s, BRANCO);
  g.cil(P(0.08, 0.45, 0), P(0.24, 0.66, 0), 0.13 * s, 0.1 * s, BRANCO, 7);
  g.cil(P(0.34, 0.68, 0), P(0.6, 0.63, 0), 0.075 * s, 0.004, LARANJA, 4);
  for (const [x, h] of [[0.14, 0.11], [0.24, 0.15], [0.33, 0.09]]) g.cil(P(x, 0.8, 0), P(x - 0.02, 0.82 + h, 0), 0.055 * s, 0.02 * s, VERMELHO, 4);
  g.cil(P(0.34, 0.6, 0), P(0.35, 0.47, 0), 0.04 * s, 0.01, VERMELHO, 4);
  for (const l of [-1, 1]) {
    g.bloco(P(0.31, 0.73, l * 0.125), P(0.07, 0.07, 0.04), PRETO, 0);
    g.laje([P(0.12, 0.44, l * 0.24), P(-0.34, 0.5, l * 0.26), P(-0.24, 0.3, l * 0.27), P(0.0, 0.25, l * 0.26)], [0, 0, l], 0.04 * s, AMARELO);
    g.cil(P(-0.04, 0.18, l * 0.1), P(0.02, 0.02, l * 0.12), 0.03 * s, 0.03 * s, LARANJA, 4);
    g.cil(P(0.0, 0.02, l * 0.12), P(0.18, 0.02, l * 0.13), 0.035 * s, 0.01, LARANJA, 4);
  }
  for (const a of g.det ? [-0.3, 0, 0.3] : [0]) g.cil(P(-0.28, 0.42, a * 0.2), P(-0.56, 0.66 - Math.abs(a) * 0.3, a * 0.5), 0.07 * s, 0.01, AMARELO, 4);
  // a chave de dar corda
  g.cil(P(-0.1, 0.58, 0), P(-0.14, 0.76, 0), 0.028 * s, 0.028 * s, M.latao, 4);
  for (const l of g.det ? [-1, 1] : [1]) g.torno(P(-0.14, 0.82, l * 0.1), [[-0.03 * s, 0.1 * s], [0.03 * s, 0.1 * s], [0.031 * s, 0.04 * s]], 7, M.latao);
}
// disco de serra: dentes em estrela, no plano `eixo` ('z' em pé, 'y' deitado)
function serra(g, [cx, cy, cz], r, eixo, dentes, esp = 0.07) {
  const P = (a, k, e) => (eixo === 'z' ? [cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k, cz + e] : [cx + Math.cos(a) * r * k, cy + e, cz + Math.sin(a) * r * k]);
  const n = eixo === 'z' ? [0, 0, 1] : [0, 1, 0], passo = Math.PI * 2 / dentes;
  for (const e of [-esp / 2, esp / 2]) {
    const fora = e < 0 ? n.map((v) => -v) : n, c = P(0, 0, e);
    for (let i = 0; i < dentes; i++) {
      const a = i * passo;
      g.tri(c, P(a, 0.8, e), P(a + passo, 0.8, e), M.claro, 0, fora);
      g.tri(P(a, 0.8, e), P(a + passo * 0.85, 1.12, e), P(a + passo, 0.8, e), M.claro, 0, fora);
      g.tri(P(0, 0, e * 1.6), P(a, 0.3, e * 1.6), P(a + passo, 0.3, e * 1.6), RARO, 0, fora);
    }
  }
  if (g.det) for (let i = 0; i < dentes; i++) { const a = (i + 0.85) * passo; g.quad(P(a, 1.12, -esp / 2), P(a, 1.12, esp / 2), P(a + passo * 0.15, 0.8, esp / 2), P(a + passo * 0.15, 0.8, -esp / 2), M.aco, 0, P(a, 1, 0).map((v, k) => v - [cx, cy, cz][k])); }
}
// foguete gordo, com nariz e três aletas
function foguete(g, [x, y, z], s, corpo = BRANCO) {
  g.torno([x, y, z], [[-0.55 * s, 0.11 * s], [-0.45 * s, 0.17 * s, corpo], [0.3 * s, 0.17 * s, RARO], [0.42 * s, 0.17 * s, VERMELHO], [0.62 * s, 0.11 * s], [0.78 * s, 0.001]], 9, corpo);
  g.torno([x, y, z], [[-0.552 * s, 0.001], [-0.55 * s, 0.11 * s]], 9, luz('#ff9a20', 2));
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094, c = Math.cos(a), se = Math.sin(a), P = (px, r) => [x + px * s, y + c * r * s, z + se * r * s];
    g.laje([P(-0.55, 0.14), P(-0.66, 0.34), P(-0.42, 0.32), P(-0.18, 0.15)], [0, -se, c], 0.035 * s, VERMELHO, { fundo: true });
  }
}
// bigorna de desenho animado, com a face para cima
function bigorna(g, [x, y, z], s, mat = M.chumbo) {
  const P = (a, b, c) => [x + a * s, y + b * s, z + c * s];
  g.bloco(P(0, -0.26, 0), [0.5 * s, 0.12 * s, 0.42 * s], mat, 0);
  g.bloco(P(0, -0.08, 0), [0.24 * s, 0.26 * s, 0.22 * s], mat, 0);
  g.bloco(P(-0.04, 0.16, 0), [0.62 * s, 0.24 * s, 0.38 * s], mat, 0.07 * s);
  g.cil(P(0.26, 0.19, 0), P(0.68, 0.24, 0), 0.15 * s, 0.01, mat, 6);
  g.bloco(P(-0.06, 0.29, 0), [0.54 * s, 0.025, 0.3 * s], M.claro, 0);
}

// cada uma devolve a ponta do cano; `alto` é onde vai a bandeirinha e `cinta` [x, y, raio] onde vão os anéis
const FAZER = {
  // Matraca: feixe de canos grossos, tambor em lata de goiabada e manivela
  metralhadora(g) {
    suporte(g, -0.1, 0.8, 0.34);
    t(g, -0.55, 0.3, 0.27, 0.27, AMARELO); aro(g, 0.3, 0.31, 0.06, M.chumbo);
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.78, y = Math.cos(a) * 0.15, z = Math.sin(a) * 0.15; t(g, 0.3, 1.62, 0.085, 0.085, M.aco, y, z, 7); boca(g, 1.62, 0.055, M.piche, y, z); }
    aro(g, 0.95, 0.27, 0.05, RARO); aro(g, 1.5, 0.27, 0.05, M.chumbo);
    g.sob([-0.2, 0.52, 0], [0, Math.PI / 2, 0], () => { g.torno([0, 0, 0], [[-0.17, 0.001], [-0.17, 0.36, VERMELHO], [-0.11, 0.39, AMARELO], [0.11, 0.39, VERMELHO], [0.17, 0.36], [0.17, 0.001]], 10, VERMELHO); boca(g, 0.175, 0.13, ELEM); });
    g.cil([-0.55, 0, 0], [-0.75, 0, 0], 0.07, 0.07, M.chumbo, 6); g.cil([-0.75, 0, 0], [-0.75, -0.26, 0.12], 0.04, 0.04, M.claro, 4); g.cil([-0.75, -0.26, 0.12], [-0.92, -0.26, 0.12], 0.06, 0.06, MADEIRA, 6);
    return { boca: 1.65, alto: [-0.45, 0.25, 0], cinta: [0.6, 0, 0.32] };
  },
  // Maçarico: botijão de gás deitado em cima de um bico de latão, com registro de volante
  laser(g) {
    suporte(g, -0.1, 0.7, 0.3);
    g.torno([0, 0.34, 0], [[-0.85, 0.001], [-0.82, 0.22], [-0.68, 0.32, VERMELHO], [-0.15, 0.33, RARO], [0.02, 0.33, VERMELHO], [0.3, 0.32], [0.45, 0.2], [0.47, 0.001]], 10, VERMELHO);
    g.cil([0.45, 0.34, 0], [0.6, 0.34, 0], 0.09, 0.09, M.latao, 8);
    g.cano([[0.58, 0.34, 0], [0.85, 0.3, 0], [0.8, 0.02, 0], [1.05, 0, 0]], 0.075, M.cobre);
    t(g, -0.3, 0.55, 0.11, 0.11, M.chumbo);
    g.torno([0, 0, 0], [[1.0, 0.1, M.latao], [1.3, 0.13, M.latao], [1.55, 0.24, M.chumbo], [1.66, 0.22]], 10, M.latao);
    g.torno([0, 0, 0], [[1.58, 0.17], [1.78, 0.11], [2.05, 0.001]], 8, ELEM);
    g.cil([0.66, 0.36, 0], [0.66, 0.7, 0], 0.035, 0.035, M.claro, 5);
    g.sob([0.66, 0.72, 0], [0, 0, Math.PI / 2], () => g.torno([0, 0, 0], [[-0.04, 0.16], [0, 0.2], [0.04, 0.16], [0.041, 0.1]], 8, AZUL));
    return { boca: 1.75, alto: [-0.6, 0.62, 0], cinta: [1.2, 0, 0.19] };
  },
  // Cuspe Ácido: garrafão de gosma às costas e uma boca de funil babando
  plasma(g) {
    suporte(g, -0.1, 0.8, 0.36);
    g.sob([-0.42, 0.42, 0], [0, 0, Math.PI / 2], () => {
      g.torno([0, 0, 0], [[-0.42, 0.001], [-0.38, 0.3], [-0.1, 0.42], [0.2, 0.38], [0.36, 0.17], [0.5, 0.15], [0.52, 0.001]], 10, VERDE);
      aro(g, -0.12, 0.45, 0.04, M.chumbo); aro(g, 0.49, 0.2, 0.07, MADEIRA);
    });
    for (const [x, y, z, r] of [[-0.3, 0.52, 0.38, 0.09], [-0.55, 0.34, -0.39, 0.07], [-0.62, 0.62, 0.3, 0.06]]) bola(g, [x, y, z], r, ELEM);
    g.cano([[-0.42, -0.02, 0], [-0.1, -0.12, 0], [0.2, 0.08, 0], [0.4, 0.1, 0]], 0.1, ROXO);
    g.torno([0, 0.12, 0], [[0.3, 0.001], [0.34, 0.19, ROXO], [0.75, 0.16, RARO], [0.9, 0.17, ROXO], [1.35, 0.42, M.chumbo], [1.45, 0.44], [1.43, 0.33, VERDE], [1.2, 0.16], [1.1, 0.001]], 10, ROXO);
    boca(g, 1.21, 0.16, ELEM, 0.12);
    for (const [x, z, l] of [[1.4, 0.12, 0.26], [1.36, -0.2, 0.16]]) { g.cil([x, -0.24, z], [x, -0.24 - l, z], 0.035, 0.02, VERDE, 5); bola(g, [x, -0.3 - l, z], 0.075, VERDE); }
    return { boca: 1.45, alto: [-0.55, 0.9, -0.2], cinta: [0.62, 0.12, 0.22] };
  },
  // Trio Fogueteiro: três rojões gordos num caixote
  misseis(g) {
    g.bloco([-0.15, -0.14, 0], [0.8, 0.2, 0.9], MADEIRA, 0.05);
    for (const x of [-0.45, 0.15]) g.bloco([x, -0.02, 0], [0.09, 0.14, 0.98], M.chumbo, 0);
    foguete(g, [0.12, 0.13, -0.26], 1.3); foguete(g, [0.12, 0.13, 0.26], 1.3); foguete(g, [0.0, 0.56, 0], 1.3, AMARELO);
    g.bloco([-0.15, 0.33, 0], [0.12, 0.14, 0.66], M.chumbo, 0);
    bola(g, [-0.5, 0.1, 0], 0.09, ELEM);
    g.cano([[-0.5, 0.05, 0], [-0.75, 0.2, 0.15], [-0.7, 0.45, 0.05]], 0.022, PRETO);
    return { boca: 1.15, alto: [-0.55, 0.0, 0.42], cinta: [0.3, 0.56, 0.25] };
  },
  // Fura-Fila: cano comprido demais, freio de boca, luneta e anéis de mola
  canhao(g) {
    suporte(g, -0.3, 0.8, 0.4);
    g.bloco([-0.45, 0.08, 0], [0.75, 0.44, 0.46], AZUL, 0.1);
    t(g, -0.05, 2.45, 0.14, 0.11, M.aco, 0.08);
    for (let i = 0; i < 6; i++) aro(g, 0.14 + i * 0.13, 0.25, 0.04, i % 2 ? AMARELO : M.chumbo, 0.08);
    t(g, 1.35, 1.55, 0.17, 0.17, RARO, 0.08);
    g.bloco([2.55, 0.08, 0], [0.34, 0.34, 0.5], AZUL, 0.08); boca(g, 2.73, 0.11, ELEM, 0.08);
    for (const s of [-1, 1]) for (const x of [2.5, 2.62]) g.bloco([x, 0.08, s * 0.252], [0.06, 0.2, 0.02], M.piche, 0);
    t(g, -0.55, 0.3, 0.13, 0.13, AMARELO, 0.55); t(g, 0.28, 0.42, 0.18, 0.18, M.chumbo, 0.55); boca(g, 0.43, 0.14, ELEM, 0.55);
    for (const x of [-0.4, 0.1]) g.bloco([x, 0.36, 0], [0.08, 0.16, 0.1], M.chumbo, 0);
    return { boca: 2.75, alto: [-0.75, 0.28, 0], cinta: [1.05, 0.08, 0.2] };
  },
  // Chuva de Bigorna: cano de chaminé empinado, com a bigorna já saindo
  morteiro(g) {
    suporte(g, 0, 0.9, 0.62);
    g.sob([0.0, 0.05, 0], [0, 0, 0.72], () => {
      g.torno([0, 0, 0], [[-0.4, 0.001], [-0.36, 0.3, M.chumbo], [-0.18, 0.37, VERDE], [0.45, 0.37, RARO], [0.6, 0.37, VERDE], [0.75, 0.37, M.chumbo], [0.82, 0.46], [0.95, 0.45], [0.96, 0.36, M.piche], [0.7, 0.34], [0.68, 0.001]], 10, VERDE);
    });
    // a bigorna sai meio para fora, sempre de pé: é o que faz a silhueta
    bigorna(g, [0.86, 0.98, 0], 1.15);
    for (const s of [-1, 1]) g.cil([0.55, -0.1, s * 0.5], [0.3, 0.38, s * 0.36], 0.06, 0.06, M.chumbo, 5);
    bola(g, [-0.42, 0.06, 0.3], 0.09, ELEM);
    return { boca: 0.9, alto: [-0.4, -0.04, -0.3], cinta: [0.24, 0.26, 0.41] };
  },
  // Arpão: ponta de baleeiro enorme, farpas para trás e o carretel de corda grossa
  arpao(g) {
    suporte(g, -0.1, 0.8, 0.34);
    t(g, -0.3, 0.9, 0.17, 0.14, AZUL); aro(g, 0.9, 0.22, 0.07, RARO);
    t(g, 0.9, 1.75, 0.06, 0.06, M.claro, 0, 0, 6);
    for (const [y, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.laje([[2.45, 0, 0], [1.6, y * 0.36, z * 0.36], [1.82, y * 0.08, z * 0.08], [1.7, 0, 0]], [0, z, -y], 0.05, y ? M.claro : M.aco, { fundo: true });
    g.sob([-0.45, 0.4, 0], [0, -Math.PI / 2, 0], () => {
      g.torno([0, 0, 0], [[-0.2, 0.2, M.piche], [-0.19, 0.29, MADEIRA], [0.19, 0.29, M.piche], [0.2, 0.2]], 10, MADEIRA);
      for (const s of [-1, 1]) g.torno([s * 0.24, 0, 0], [[-0.045, 0.001], [-0.045, 0.42], [0.045, 0.42], [0.045, 0.001]], 10, VERMELHO);
    });
    g.cano([[-0.4, 0.68, 0], [0.4, 0.34, 0.14], [1.1, 0.16, 0.06], [1.6, 0.03, 0]], 0.035, MADEIRA);
    bola(g, [-0.45, 0.4, 0.3], 0.09, ELEM);
    return { boca: 2.4, alto: [-0.65, 0.05, 0], cinta: [0.45, 0, 0.21] };
  },
  // Choque de Gerador: bobina alta com bola de cromo e um garfo de duas pontas
  pulso(g) {
    suporte(g, -0.1, 0.9, 0.46);
    g.bloco([-0.42, 0.14, 0], [0.55, 0.4, 0.52], AMARELO, 0.09);
    for (const x of [-0.56, -0.42, -0.28]) g.bloco([x, 0.14, 0.262], [0.06, 0.24, 0.02], M.piche, 0);
    g.cil([0.1, -0.02, 0], [0.1, 0.72, 0], 0.11, 0.09, PRETO, 8);
    g.sob([0.1, 0, 0], [0, 0, Math.PI / 2], () => { for (let i = 0; i < 4; i++) aro(g, 0.14 + i * 0.15, 0.27 - i * 0.022, 0.05, M.cobre); });
    bola(g, [0.1, 0.92, 0], 0.24, M.claro);
    g.torno([0.1, 0.92, 0], [[-0.05, 0.25], [0, 0.29], [0.05, 0.25]], 10, ELEM);
    for (const s of [-1, 1]) {
      g.cano([[0.2, 0.1, s * 0.16], [0.6, 0.06, s * 0.38], [1.1, 0.06, s * 0.36], [1.4, 0.06, s * 0.16]], 0.065, RARO);
      bola(g, [1.43, 0.06, s * 0.15], 0.11, ELEM);
    }
    return { boca: 1.45, alto: [-0.65, 0.34, 0], cinta: [0.65, 0.06, 0.4] };
  },
  // Cospe-Serra: disco de serraria em pé, meio para fora, num garfo com motor
  serra(g) {
    suporte(g, -0.1, 0.8, 0.4);
    g.bloco([-0.42, 0.14, 0], [0.55, 0.4, 0.5], LARANJA, 0.09);
    g.cil([-0.5, 0.3, 0.14], [-0.68, 0.72, 0.14], 0.09, 0.1, M.queimado, 7);
    for (const s of [-1, 1]) g.laje([[-0.2, 0.0, s * 0.14], [-0.2, 0.3, s * 0.14], [0.7, 0.34, s * 0.14], [0.7, 0.14, s * 0.14]], [0, 0, s], 0.06, LARANJA, { fundo: true });
    serra(g, [0.72, 0.24, 0], 0.68, 'z', 11);
    for (const s of [-1, 1]) g.sob([0.72, 0.24, s * 0.17], [0, -Math.PI / 2, 0], () => g.torno([0, 0, 0], [[-0.05, 0.001], [-0.05, 0.13], [0.05, 0.13], [0.05, 0.001]], 8, M.chumbo));
    g.laje([[0.05, 0.74, -0.14], [0.05, 0.74, 0.14], [0.72, 1.06, 0.14], [0.72, 1.06, -0.14]], [-0.4, 1, 0], 0.06, AMARELO, { fundo: true });
    g.cil([0.05, 0.74, 0], [-0.3, 0.3, 0], 0.05, 0.05, M.chumbo, 5);
    bola(g, [-0.72, 0.14, -0.14], 0.09, ELEM);
    return { boca: 1.45, alto: [-0.42, 0.34, -0.18], cinta: [-0.42, 0.14, 0.34] };
  },
  // Galinha Brava: gaiola de arame com a galinha de corda dentro, pronta para soltar
  galinha(g) {
    g.bloco([0.05, -0.12, 0], [1.15, 0.16, 0.78], MADEIRA, 0.05);
    for (const z of [-0.36, 0.36]) {
      for (const x of [-0.48, -0.14, 0.2]) g.cil([x, -0.05, z], [x, 0.82, z], 0.028, 0.028, M.latao, 4);
      g.cil([-0.48, 0.82, z], [0.55, 0.82, z], 0.04, 0.04, M.latao, 4);
      g.cil([0.55, -0.05, z], [0.55, 0.82, z], 0.04, 0.04, RARO, 4);
    }
    for (const x of [-0.48, 0.55]) g.cil([x, 0.82, -0.36], [x, 0.82, 0.36], 0.04, 0.04, M.latao, 4);
    for (const z of [-0.12, 0.12]) g.cil([-0.48, -0.05, z], [-0.48, 0.82, z], 0.028, 0.028, M.latao, 4);
    // telhado de lata, só atrás: a cabeça aparece
    g.laje([[-0.56, 0.86, -0.42], [-0.56, 0.86, 0.42], [-0.05, 1.02, 0.42], [-0.05, 1.02, -0.42]], [-0.3, 1, 0], 0.05, VERMELHO, { fundo: true });
    g.sob([0.02, -0.04, 0], [0, 0, 0], () => galinha(g, 0.92));
    bola(g, [-0.3, 1.08, 0], 0.09, ELEM);
    return { boca: 0.7, alto: [-0.52, 0.88, 0.4], cinta: [-0.3, 0.3, 0.44] };
  },
  // Geladeira: porta de geladeira velha em pé, com puxador, ímãs, gelo pendurado e um bico no meio
  geladeira(g) {
    suporte(g, -0.1, 0.7, 0.4);
    const H = [[-0.42, -0.2], [0.42, -0.2], [0.46, 0.95], [0.3, 1.14], [-0.3, 1.14], [-0.46, 0.95]];
    g.laje(H.map(([z, y]) => [0.3, y, z]), [1, 0, 0], 0.26, BRANCO, { fundo: true });
    g.laje(H.map(([z, y]) => [0.0, 0.47 + (y - 0.47) * 0.8, z * 0.8]), [-1, 0, 0], 0.1, tinta('#8fe0d0'), { fundo: true });
    // serpentina atrás, que é o lado que quem joga vê
    for (let i = 0; i < 5; i++) { const y = 0.12 + i * 0.17; g.cil([-0.13, y, -0.3], [-0.13, y, 0.3], 0.032, 0.032, PRETO, 4); g.cil([-0.13, y, i % 2 ? -0.3 : 0.3], [-0.13, y + 0.17, i % 2 ? -0.3 : 0.3], 0.032, 0.032, PRETO, 4); }
    g.bloco([-0.14, -0.02, 0], [0.18, 0.22, 0.34], PRETO, 0);
    g.cil([0.42, 0.62, -0.32], [0.42, 1.0, -0.32], 0.045, 0.045, M.claro, 6);
    for (const y of [0.64, 0.98]) g.cil([0.28, y, -0.32], [0.42, y, -0.32], 0.035, 0.035, M.chumbo, 4);
    g.bloco([0.31, 0.62, 0], [0.04, 0.07, 0.92], RARO, 0);
    for (const [y, z, c] of [[0.88, 0.1, VERMELHO], [0.95, 0.28, AMARELO], [0.8, 0.24, VERDE]]) g.bloco([0.31, y, z], [0.04, 0.11, 0.1], c, 0);
    g.torno([0, 0.22, 0], [[0.3, 0.19], [0.62, 0.15, M.chumbo], [0.86, 0.24], [0.94, 0.22], [0.93, 0.13]], 10, AZUL);
    boca(g, 0.93, 0.15, ELEM, 0.22);
    for (const z of [-0.34, -0.18, 0.02, 0.2, 0.36]) g.cil([0.22, -0.2, z], [0.24, -0.38 - (z * z) * 1.2, z], 0.06, 0.004, tinta('#cdefff'), 4);
    return { boca: 0.95, alto: [-0.02, 1.0, 0.3], cinta: [0.55, 0.22, 0.2] };
  },
  // Ralo do Espaço: cuba de pia virada para a frente, torneira em cima e anéis sendo cuspidos do ralo
  ralo(g) {
    suporte(g, -0.1, 0.8, 0.44);
    g.torno([0, 0.3, 0], [[-0.4, 0.001], [-0.38, 0.22], [-0.05, 0.4, M.aco], [0.28, 0.55, M.claro], [0.36, 0.62], [0.42, 0.55, M.chumbo], [0.2, 0.42], [0.0, 0.2, M.piche], [-0.02, 0.001]], 10, M.aco);
    boca(g, 0.01, 0.17, ELEM, 0.3);
    for (const [x, r] of [[0.62, 0.36], [0.92, 0.25], [1.18, 0.15]]) g.torno([x, 0.3, 0], [[-0.04, r - 0.05], [0, r + 0.02, RARO], [0.04, r - 0.05], [0, r - 0.07, ELEM], [-0.04, r - 0.05]], 10, ELEM);
    g.cano([[-0.35, 0.3, 0], [-0.45, 0.95, 0], [-0.05, 1.12, 0], [0.22, 0.92, 0]], 0.075, M.claro);
    for (const s of [-1, 1]) {
      const c = s < 0 ? VERMELHO : AZUL;
      g.cil([-0.38, 0.5, s * 0.2], [-0.42, 0.82, s * 0.36], 0.04, 0.04, M.chumbo, 5); g.bloco([-0.43, 0.86, s * 0.39], [0.22, 0.08, 0.08], c, 0); g.bloco([-0.43, 0.86, s * 0.39], [0.07, 0.08, 0.22], c, 0);
    }
    g.cano([[-0.3, 0.02, 0.2], [-0.6, -0.1, 0.3], [-0.65, 0.2, 0.15]], 0.07, VERDE);
    return { boca: 1.2, alto: [-0.45, 0.98, 0], cinta: [0.12, 0.3, 0.5] };
  },
};

// ---------- enfeites de raridade ----------
function bandeira(g, [x, y, z]) {
  g.cil([x, y, z], [x - 0.08, y + 0.8, z], 0.022, 0.018, M.claro, 4);
  for (const s of [-1, 1]) g.tri([x - 0.08, y + 0.8, z + s * 0.004], [x - 0.6, y + 0.66, z + s * 0.004], [x - 0.065, y + 0.48, z + s * 0.004], RARO, 0, [0, 0, s]);
}
function caveira(g, [x, y, z]) {
  const c = [x + 0.06, y + 0.14, z];
  bola(g, c, 0.17, BRANCO);
  g.bloco([c[0], c[1] - 0.14, z], [0.16, 0.09, 0.15], BRANCO, 0);
  for (const s of [-1, 1]) {
    g.bloco([c[0] - 0.14, c[1] - 0.005, z + s * 0.065], [0.03, 0.085, 0.075], PRETO, 0);
    g.bloco([c[0] + 0.14, c[1] - 0.005, z + s * 0.065], [0.03, 0.085, 0.075], ELEM, 0);
    g.cil([c[0], c[1] + 0.09, z + s * 0.1], [c[0] - 0.08, c[1] + 0.32, z + s * 0.27], 0.055, 0.004, RARO, 5);
  }
}
const ENFEITE = [
  (g, f) => { aro(g, f.cinta[0], f.cinta[2] + 0.05, 0.035, RARO, f.cinta[1]); bandeira(g, f.alto); },
  (g, f) => caveira(g, [f.cinta[0] - 0.05, f.cinta[1] + f.cinta[2] + 0.02, 0]),
  // lendária: segundo anel com espinhos
  (g, f) => {
    const [x, y, r] = f.cinta;
    aro(g, x + 0.24, r + 0.07, 0.045, RARO, y);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3, P = (k) => [x + 0.24, y + Math.cos(a) * (r + k), Math.sin(a) * (r + k)]; g.cil(P(0.04), P(0.3), 0.055, 0.004, M.claro, 4); }
  },
];

const GRANDE = 1.12; // todas saem um tanto maiores: têm de ler de longe
const prontas = new Map();
// { p, n, c, d: números da malha; ate: vértices a desenhar por raridade; boca }
export function armaDe(id, det = 1, torre = false) {
  const chave = `${id}${det}${torre}`;
  let a = prontas.get(chave);
  if (a) return a;
  const g = new Molde(det), feito = (FAZER[id] ?? FAZER.metralhadora)(g);
  if (torre) { g.cil([0, -0.62, 0], [0, -0.2, 0], 0.4, 0.28, M.chumbo, 10); g.cil([0, -0.23, 0], [0, -0.14, 0], 0.38, 0.38, AMARELO, 10); }
  const base = g.p.length / 3, ate = [base, base];
  for (const enfeite of ENFEITE) { enfeite(g, feito); ate.push(g.p.length / 3); }
  a = { p: Float32Array.from(g.p, (v) => v * GRANDE), n: Float32Array.from(g.n), c: Float32Array.from(g.c), d: Float32Array.from(g.d), ate, boca: feito.boca * GRANDE };
  prontas.set(chave, a);
  return a;
}
// vértices que um encaixe precisa guardar para caber qualquer arma
const cabem = [0, 0];
export function folga(det) { return (cabem[det] ||= Math.max(...Object.keys(FAZER).flatMap((id) => [armaDe(id, det, false).ate[4], armaDe(id, det, true).ate[4]]))); }
export const elementoDe = (arma, elem) => elem || armaPorId(arma)?.elem || '';

// ---------- corpos dos tiros ----------
const CORPOS = {
  serra: (g) => serra(g, [0, 0, 0], 0.72, 'y', 10, 0.1),
  galinha: (g) => g.sob([0, -0.45, 0], [0, 0, 0], () => galinha(g, 1.15)),
  misseis: (g) => foguete(g, [0, 0, 0], 1.2),
  morteiro: (g) => bigorna(g, [0, 0, 0], 1.3),
  plasma: (g) => { bola(g, [0, 0, 0], 0.5, VERDE); for (const [x, y, z, r] of [[0.25, 0.32, 0.18, 0.22], [-0.42, 0.08, -0.2, 0.26], [-0.66, -0.12, 0.14, 0.15]]) bola(g, [x, y, z], r, luz('#9be22d', 2)); },
  // bola de ferro com cinta, para o que mais precisar
  bola: (g) => { bola(g, [0, 0, 0], 0.5, M.chumbo); aro(g, 0, 0.53, 0.07, AMARELO); g.cil([0, 0.45, 0], [0, 0.62, 0], 0.13, 0.13, M.claro, 6); },
  arpao: (g) => { t(g, -0.9, 0.3, 0.06, 0.06, M.claro, 0, 0, 5); for (const [y, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.laje([[0.9, 0, 0], [0.05, y * 0.36, z * 0.36], [0.27, y * 0.08, z * 0.08], [0.15, 0, 0]], [0, z, -y], 0.05, M.aco, { fundo: true }); },
};
CORPOS.cuspe = CORPOS.plasma;
const corpos = new Map();
// geometria leve de um tiro que tem corpo (x para a frente, centrada), pronta para criarMetalNave(). Compartilhada: não soltar.
export function corpoDe(tipo) {
  if (!CORPOS[tipo]) return null;
  if (!corpos.has(tipo)) {
    const g = new Molde(0);
    CORPOS[tipo](g);
    // o que na arma é raridade ou elemento, no tiro é tinta fixa
    for (let i = 0; i < g.d.length; i += 4) if (g.d[i] === TIPO.raro || g.d[i] === TIPO.elem) { g.d[i] = TIPO.tinta; g.c.splice(i / 4 * 3, 3, 1, 0.55, 0.01); }
    corpos.set(tipo, g.geometria());
  }
  return corpos.get(tipo);
}
