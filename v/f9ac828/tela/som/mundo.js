// Receitas dos laços contínuos (motor, vento, atrito, bioma), dos sons esparsos de ambiente e dos instrumentos.
import { acabar, deriva, emLaco, entre, fazerLaco, filtro, marrom, metal, queda, ressoar, ruido, saturar, somar, sopro, tom, vazio, vezes } from './sintese.js';

const R = 32000, M = 22050;
const sino = (dur) => (t) => Math.sin(Math.PI * Math.min(1, t / dur)) ** 2;
const trapezio = (atk, dur, sol) => (t) => Math.max(0, Math.min(1, t / atk, (dur - t) / sol));
// frequência que fecha um número inteiro de ciclos no laço
const inteira = (f, dur) => Math.max(1, Math.round(f * dur)) / dur;

// turbina: parciais do compressor + sopro estreito. Os tons fecham o ciclo, o ruído se cruza.
function assobio(sr, r, parciais, sopros, rugoso) {
  const dur = 2, o = vazio(sr, dur), ar = vazio(sr, dur + 0.2);
  for (const [f, a, forma] of parciais) {
    const v = inteira(entre(r, 3, 9), dur);
    tom(o, sr, 0, dur, inteira(f, dur), (t) => 0.8 + 0.2 * Math.sin(2 * Math.PI * v * t), a, forma);
  }
  for (const [f, q, a] of sopros) somar(ar, sr, filtro(ruido(sr, dur + 0.2, r), sr, 'banda', f, q), a);
  somar(o, sr, fazerLaco(ar, sr, rugoso, 0.2), 1);
  return acabar(emLaco(o, (z) => filtro(filtro(z, sr, 'baixa', 7000), sr, 'baixa', 7000)), sr, 0.7, false);
}
// combustão: ruído grave com a chama tremendo; `bate` marca o pulso de motor pesado
function ronco(sr, r, corte, bate, taxa) {
  const o = marrom(sr, 3.3, r), v = deriva(r, taxa, 0.45, 1.3);
  somar(o, sr, filtro(ruido(sr, 3.3, r), sr, 'banda', corte * 1.4, 0.8), 0.35);
  filtro(o, sr, 'baixa', corte, 0.9);
  vezes(o, sr, (t) => v(t) * (bate ? 0.55 + 0.45 * Math.abs(Math.sin(Math.PI * bate * t)) ** 3 : 1));
  saturar(o, 1.5);
  return fazerLaco(o, sr, 0.8, 0.3);
}
// ar correndo: ruído com o volume e o timbre boiando
function vento(sr, r, dur, f, q, taxa) {
  const d = dur + 0.5, v = deriva(r, taxa, 0.35, 1.25), o = filtro(ruido(sr, d, r), sr, 'banda', (t) => f * (0.6 + 0.5 * v(t)), q);
  return fazerLaco(vezes(o, sr, v), sr, 0.75, 0.5);
}
// gotas, borbulhas
function gota(o, sr, r, t, f, g) { tom(o, sr, t, 0.09, (x) => f * (1 + 9 * x), queda(0.002, 0.018), g); }
function passaro(sr, r) {
  const o = vazio(sr, 1.3), f = entre(r, 1600, 3400), tipo = (r() * 3) | 0, n = 2 + ((r() * 5) | 0);
  for (let i = 0, t = 0; i < n; i++) {
    const d = tipo === 2 ? 0.05 : entre(r, 0.07, 0.16), sobe = tipo === 0 ? 0.35 : tipo === 1 ? -0.3 : entre(r, -0.2, 0.2), g = f * entre(r, 0.85, 1.15);
    const freq = (x) => g * (1 + sobe * x / d) * (1 + (tipo === 2 ? 0.08 : 0.02) * Math.sin(2 * Math.PI * 38 * x));
    tom(o, sr, t, d, freq, sino(d), 0.5);
    tom(o, sr, t, d, (x) => freq(x) * 2, sino(d), 0.08);
    t += d + entre(r, 0.02, 0.12);
    if (t > 1.1) break;
  }
  return acabar(o, sr, 0.6);
}

export const LACOS = [
  // motores: 0 turbina limpa, 1 fina e aguda, 2 pesada de engrenagem, 3 zumbido
  ['assobio.0', 1, R, 0, (sr, r) => assobio(sr, r, [[742, 0.5], [748, 0.3], [1488, 0.22], [2231, 0.12], [371, 0.25, 'tri']], [[2900, 9, 1], [1490, 14, 0.8]], 0.35)],
  ['assobio.1', 1, R, 0, (sr, r) => assobio(sr, r, [[1320, 0.4], [1327, 0.25], [1980, 0.22], [3305, 0.1], [660, 0.2]], [[4600, 8, 1], [2650, 12, 0.6]], 0.3)],
  ['assobio.2', 1, R, 0, (sr, r) => assobio(sr, r, [[196, 0.3, 'serra'], [294.5, 0.2, 'serra'], [592, 0.3], [884, 0.2], [1471, 0.1]], [[1200, 6, 1.2], [620, 5, 1]], 0.5)],
  ['assobio.3', 1, R, 0, (sr, r) => assobio(sr, r, [[228, 0.35, 'serra'], [231.5, 0.3, 'serra'], [457, 0.2, 'quadrada'], [1371, 0.18], [2742, 0.07]], [[2300, 7, 1]], 0.3)],
  ['ronco.0', 1, M, 0, (sr, r) => ronco(sr, r, 620, 0, 28)],
  ['ronco.1', 1, M, 0, (sr, r) => ronco(sr, r, 380, 13, 20)],
  ['ronco.2', 1, M, 0, (sr, r) => ronco(sr, r, 1100, 0, 45)],
  ['lata', 1, R, 0, (sr, r) => { // chapa solta chocalhando
    const o = vazio(sr, 2.6);
    for (let i = 0; i < 60; i++) {
      const t = entre(r, 0, 2.5), g = r() ** 2;
      metal(o, sr, r, t, { base: entre(r, 480, 1500), tau: entre(r, 0.008, 0.035), ganho: g, quantos: 5, estalo: 0.5 });
      if (r() < 0.4) metal(o, sr, r, t + entre(r, 0.02, 0.05), { base: entre(r, 700, 1600), tau: 0.01, ganho: g * 0.5, quantos: 3 });
    }
    return fazerLaco(o, sr, 0.8, 0.1);
  }],
  ['vento', 1, M, 0, (sr, r) => vento(sr, r, 5, 520, 0.6, 2.2)],
  ['atrito', 1, R, 0, (sr, r) => { // casco raspando: agarra e solta
    const d = 1.6, o = vazio(sr, d), v = deriva(r, 75, -0.4, 1.5), w = deriva(r, 6, 0.8, 1.25);
    for (const [f, q, a] of [[830, 14, 1], [1870, 18, 0.9], [3150, 16, 0.6], [5200, 8, 0.35]]) somar(o, sr, filtro(ruido(sr, d, r), sr, 'banda', (t) => f * w(t), q), a);
    somar(o, sr, filtro(ruido(sr, d, r), sr, 'baixa', 300), 0.5);
    vezes(o, sr, (t) => 0.25 + Math.max(0, v(t)));
    saturar(o, 2);
    return fazerLaco(o, sr, 0.8, 0.15);
  }],
  ['feixe', 1, R, 0, (sr, r) => { // o laser cortando
    const d = 1.5, o = vazio(sr, d), ar = vazio(sr, d + 0.15);
    for (const [f, a, forma] of [[110, 0.5, 'serra'], [111.34, 0.4, 'serra'], [220.66, 0.3, 'quadrada'], [1762, 0.1], [2643.34, 0.07]]) tom(o, sr, 0, d, inteira(f, d), (t) => 0.75 + 0.25 * Math.sin(2 * Math.PI * 58 * t), a, forma);
    somar(ar, sr, filtro(ruido(sr, d + 0.15, r), sr, 'banda', 3200, 3), 0.8);
    for (let i = 0; i < 90; i++) sopro(ar, sr, r, entre(r, 0, d), 0.008, 'alta', 3000, 0.8, queda(0.0002, 0.0012), entre(r, 0.2, 1));
    somar(o, sr, fazerLaco(ar, sr, 0.6, 0.15), 1);
    return acabar(emLaco(o, (z) => filtro(z, sr, 'baixa', 6500)), sr, 0.75, false);
  }],
  ['spray', 1, M, 2, (sr, r) => { // água espirrando atrás da nave
    const v = deriva(r, 26, 0.3, 1.3), o = filtro(ruido(sr, 2.3, r), sr, 'banda', 2400, 0.5);
    somar(o, sr, filtro(marrom(sr, 2.3, r), sr, 'baixa', 400), 0.7);
    return fazerLaco(vezes(o, sr, v), sr, 0.75, 0.3);
  }],
  ['chiado', 1, M, 2, (sr, r) => { // lava fritando o fundo
    const v = deriva(r, 40, 0.1, 1.2), o = vezes(filtro(ruido(sr, 2.3, r), sr, 'alta', 3000), sr, v);
    for (let i = 0; i < 140; i++) sopro(o, sr, r, entre(r, 0, 2.25), 0.01, 'banda', entre(r, 900, 4000), 1.5, queda(0.0002, 0.0018), entre(r, 0.5, 2.5));
    return fazerLaco(o, sr, 0.75, 0.2);
  }],
  ['brasa', 1, M, 1, (sr, r) => { // a minha nave pegando fogo
    const v = deriva(r, 17, 0.35, 1.2), o = vezes(filtro(marrom(sr, 2.3, r), sr, 'baixa', 500), sr, v);
    somar(o, sr, filtro(ruido(sr, 2.3, r), sr, 'banda', 1900, 0.8), 0.12);
    for (let i = 0; i < 70; i++) sopro(o, sr, r, entre(r, 0, 2.25), 0.012, 'alta', entre(r, 1500, 4500), 0.8, queda(0.0002, 0.002), entre(r, 0.4, 2));
    return fazerLaco(o, sr, 0.75, 0.25);
  }],
  // ---------- ambiente (preparado conforme o bioma) ----------
  ['areia', 1, M, 'deserto', (sr, r) => vento(sr, r, 5, 3600, 0.9, 3.5)],
  ['uivo', 1, 16000, 'deserto', (sr, r) => vento(sr, r, 7, 340, 5, 0.8)],
  ['folhas', 1, M, 'floresta', (sr, r) => vento(sr, r, 5, 2900, 0.55, 4)],
  ['insetos', 1, R, 'floresta', (sr, r) => {
    const d = 4, o = vazio(sr, d);
    for (const [f, taxa, pulso, a] of [[4150, 31, 0.5, 0.45], [5320, 47, 0.75, 0.3], [2870, 19, 1.25, 0.2]]) {
      const v = deriva(r, 1.5, 0.2, 1);
      tom(o, sr, 0, d, inteira(f, d), (t) => Math.max(0, Math.sin(2 * Math.PI * inteira(taxa, d) * t)) ** 3 * (0.4 + 0.6 * Math.max(0, Math.sin(2 * Math.PI * inteira(pulso, d) * t))) * (0.7 + 0.3 * v(t * (d - t) / d)), a);
    }
    return acabar(o, sr, 0.6, false);
  }],
  ['rio', 1, M, 'floresta', (sr, r) => {
    const o = vazio(sr, 4.4), v = deriva(r, 9, 0.3, 1.2);
    somar(o, sr, filtro(ruido(sr, 4.4, r), sr, 'banda', (t) => 700 + 500 * v(t), 1.2), 0.8);
    for (let i = 0; i < 130; i++) gota(o, sr, r, entre(r, 0, 4.3), entre(r, 300, 1100), entre(r, 0.03, 0.14));
    return fazerLaco(o, sr, 0.7, 0.4);
  }],
  ['gruta', 1, 11025, 'caverna', (sr, r) => {
    const v = deriva(r, 0.9, 0.3, 1.2), o = vezes(filtro(marrom(sr, 7, r), sr, 'baixa', 110), sr, v);
    somar(o, sr, filtro(ruido(sr, 7, r), sr, 'banda', 190, 9), 0.25);
    return fazerLaco(o, sr, 0.8, 1);
  }],
  ['lava', 1, M, ['caverna', 'arena'], (sr, r) => {
    const o = vazio(sr, 5.4);
    somar(o, sr, vezes(filtro(marrom(sr, 5.4, r), sr, 'baixa', 260), sr, deriva(r, 3, 0.4, 1.2)), 0.8);
    for (let i = 0; i < 38; i++) { // bolhas grossas estourando
      const t = entre(r, 0, 5.2), f = entre(r, 60, 210), g = entre(r, 0.15, 0.6);
      tom(o, sr, t, 0.2, (x) => f * (1 + 3.5 * x), (x) => Math.min(1, x / 0.03) * Math.exp(-x / 0.05), g);
      sopro(o, sr, r, t + 0.09, 0.08, 'banda', f * 5, 1.5, queda(0.001, 0.016), g);
    }
    return fazerLaco(o, sr, 0.8, 0.4);
  }],
  ['mar', 1, 16000, ['caverna', 'arena'], (sr, r) => {
    const onda = (t) => 0.2 + 0.8 * Math.max(0, Math.sin(Math.PI * (t % 4.5) / 4.5)) ** 2.2;
    const o = vezes(filtro(ruido(sr, 10, r), sr, 'baixa', (t) => 250 + 2200 * onda(t) ** 2), sr, onda);
    somar(o, sr, filtro(marrom(sr, 10, r), sr, 'baixa', 160), 0.5);
    return fazerLaco(o, sr, 0.8, 1);
  }],
  ['gota', 5, M, 'caverna', (sr, r) => { const o = vazio(sr, 0.3); gota(o, sr, r, 0, entre(r, 650, 1500), 0.8); gota(o, sr, r, entre(r, 0.07, 0.14), entre(r, 900, 2000), 0.2); return acabar(o, sr, 0.7); }],
  ['pingo', 3, M, 'floresta', (sr, r) => { const o = vazio(sr, 0.45); for (let i = 0; i < 3; i++) gota(o, sr, r, i * entre(r, 0.07, 0.13), entre(r, 800, 1900), 0.6 - i * 0.15); return acabar(o, sr, 0.6); }],
  ['passaro', 4, 16000, 'floresta', passaro],
  ['galho', 2, M, 'floresta', (sr, r) => { const o = vazio(sr, 1.2); sopro(o, sr, r, 0, 1.2, 'banda', 2500, 0.7, (t) => sino(1.2)(t) * (0.4 + r()), 0.8); for (let i = 0; i < 6; i++) sopro(o, sr, r, entre(r, 0.1, 1), 0.02, 'alta', 1500, 0.8, queda(0.0002, 0.003), 0.8); return acabar(o, sr, 0.55); }],
  ['rajada', 2, 16000, 'deserto', (sr, r) => { const o = vazio(sr, 4), v = deriva(r, 3, 0.5, 1.2), f = entre(r, 500, 900); sopro(o, sr, r, 0, 4, 'banda', (t) => f * (0.6 + sino(4)(t)) * v(t), 1.4, sino(4), 1.5); sopro(o, sr, r, 0, 4, 'alta', 3000, 0.7, (t) => sino(4)(t) ** 2 * v(t), 0.35); return acabar(o, sr, 0.7); }],
  ['longe', 4, 16000, ['deserto', 'arena'], (sr, r) => { // ferro velho rangendo e batendo lá longe
    const o = vazio(sr, 2), f = entre(r, 90, 190);
    if (r() < 0.5) { for (const [t, g] of [[0, 1], [entre(r, 0.3, 0.7), 0.4]]) metal(o, sr, r, t, { base: f * 2, tau: 0.6, ganho: g, quantos: 7, estalo: 0.2 }); } else {
      const z = vazio(sr, 2), v = deriva(r, 5, 0.8, 1.3);
      tom(z, sr, 0, 1.6, (t) => f * v(t), sino(1.6), 1, 'serra');
      for (const b of [430, 970, 1630]) somar(o, sr, filtro(z.slice(), sr, 'banda', b * entre(r, 0.85, 1.15), 22), 1);
    }
    return acabar(filtro(o, sr, 'baixa', 2200), sr, 0.7);
  }],
];

// ---------- instrumentos ----------
export const NOTA_BAIXO = 36.71; // ré1: as notas saem mudando a velocidade
export const NOTA_PAD = 146.83; // ré3
export const INSTRUMENTOS = [
  ['bumbo', 2, R, 1, (sr, r) => {
    const o = vazio(sr, 0.55);
    tom(o, sr, 0, 0.55, (t) => 43 + 110 * Math.exp(-t / 0.028), queda(0.002, 0.13), 1);
    sopro(o, sr, r, 0, 0.03, 'baixa', 3000, 0.7, queda(0.0003, 0.005), 0.6);
    metal(o, sr, r, 0, { base: 78, tau: 0.09, ganho: 0.3, quantos: 5, estalo: 0 });
    return acabar(saturar(o, 2), sr, 0.9);
  }],
  ['chapada', 3, R, 1, (sr, r) => { // a "caixa": folha de metal
    const o = vazio(sr, 0.6);
    metal(o, sr, r, 0, { base: entre(r, 185, 215), tau: 0.13, quantos: 10, brilho: 0.1, estalo: 0.8 });
    sopro(o, sr, r, 0, 0.4, 'banda', 2100, 0.6, queda(0.001, 0.07), 1.3);
    return acabar(saturar(o, 1.8), sr, 0.85);
  }],
  ['tique', 4, R, 1, (sr, r) => { const o = vazio(sr, 0.12); sopro(o, sr, r, 0, 0.1, 'alta', entre(r, 6000, 8500), 0.8, queda(0.0004, 0.014), 1); ressoar(o, sr, 0, entre(r, 3000, 5200), 0.25, 0.02); return acabar(o, sr, 0.6); }],
  ['bigornada', 2, R, 1, (sr, r) => { const o = vazio(sr, 1.2); metal(o, sr, r, 0, { base: entre(r, 560, 600), tau: 0.4, quantos: 7, brilho: 0.2, estalo: 0.8 }); return acabar(o, sr, 0.75); }],
  ['cano', 2, R, 1, (sr, r) => { // cano batido, afinado em ré
    const o = vazio(sr, 1.4);
    for (const [h, a, tau] of [[1, 1, 0.4], [2.01, 0.25, 0.25], [2.76, 0.4, 0.18], [5.4, 0.18, 0.06]]) ressoar(o, sr, 0, 293.66 * h * entre(r, 0.998, 1.002), a * 0.4, tau);
    sopro(o, sr, r, 0, 0.04, 'banda', 1800, 0.8, queda(0.0004, 0.006), 0.7);
    return acabar(o, sr, 0.75);
  }],
  ['tambor', 2, R, 1, (sr, r) => { // tonel
    const o = vazio(sr, 0.7), f = entre(r, 82, 92);
    tom(o, sr, 0, 0.6, (t) => f * (1 + 0.35 * Math.exp(-t / 0.03)), queda(0.002, 0.14), 1);
    metal(o, sr, r, 0, { base: f * 2.3, tau: 0.16, ganho: 0.4, quantos: 6, estalo: 0.5 });
    return acabar(saturar(o, 1.5), sr, 0.85);
  }],
  ['baixo', 1, M, 1, (sr) => {
    const o = vazio(sr, 1.2), env = (t) => Math.min(1, t / 0.006) * (0.45 + 0.55 * Math.exp(-t / 0.2)) * Math.min(1, (1.2 - t) / 0.2);
    for (const [h, a] of [[1, 0.6], [1.006, 0.5], [2, 0.3]]) tom(o, sr, 0, 1.2, NOTA_BAIXO * 2 * h, env, a, 'serra');
    tom(o, sr, 0, 1.2, NOTA_BAIXO, env, 0.6);
    filtro(o, sr, 'baixa', (t) => 220 + 1400 * Math.exp(-t / 0.12), 1.6);
    return acabar(saturar(o, 3.2), sr, 0.8);
  }],
  ['pad', 1, M, 1, (sr, r) => { // cordas sujas e sustentadas
    const d = 4, o = vazio(sr, d);
    for (const h of [1, 1.0035, 0.9965, 0.5, 2.004]) {
      const v = inteira(entre(r, 0.25, 1), d), f = r() * 6;
      tom(o, sr, 0, d, inteira(NOTA_PAD * h, d), (t) => 0.75 + 0.25 * Math.sin(2 * Math.PI * v * t + f), h > 1.5 ? 0.12 : 0.3, 'serra');
    }
    return acabar(emLaco(o, (z) => filtro(z, sr, 'baixa', 850, 0.9)), sr, 0.6, false);
  }],
  ['metais', 1, M, 1, (sr, r) => { // naipe grave para os sinais
    const o = vazio(sr, 2.4), env = (t) => Math.min(1, t / 0.035) * Math.exp(-t / 1.5) * Math.min(1, (2.4 - t) / 0.3);
    for (const h of [1, 1.004, 0.996, 0.5, 2.003]) tom(o, sr, 0, 2.4, (t) => NOTA_PAD * h * (1 + 0.004 * Math.sin(2 * Math.PI * 5 * t) * Math.min(1, t)), env, h > 1.5 ? 0.15 : 0.3, 'serra');
    filtro(o, sr, 'baixa', (t) => 400 + 2400 * Math.min(1, t / 0.06) * Math.exp(-t / 0.7), 1);
    sopro(o, sr, r, 0, 0.1, 'banda', 900, 0.7, queda(0.01, 0.03), 0.3);
    return acabar(saturar(o, 1.6), sr, 0.8);
  }],
  ['subida', 1, M, 1, (sr, r) => { const o = vazio(sr, 2); sopro(o, sr, r, 0, 2, 'banda', (t) => 200 * 2 ** (t * 2.3), 2.5, (t) => (t / 2) ** 2.5 * trapezio(0.01, 2, 0.03)(t), 2); tom(o, sr, 0, 2, (t) => 55 + 55 * (t / 2) ** 2, (t) => (t / 2) ** 2 * trapezio(0.01, 2, 0.03)(t), 0.5, 'serra'); return acabar(filtro(o, sr, 'baixa', 5000), sr, 0.75); }],
];
