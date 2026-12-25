// Receitas dos sons soltos (armas, pancadas, explosões, interface). Cada uma: [nome, variantes, sr, leva, gerar].
// `leva` é a ordem de preparo: 0 antes de tudo, 1 logo depois, 2 o resto.
import { acabar, deriva, entre, filtro, marrom, metal, queda, ressoar, ruido, saturar, somar, sopro, tom, vazio, vezes } from './sintese.js';

const R = 32000;
export const sino = (dur, pico = 0.5) => (t) => Math.sin(Math.PI * Math.min(1, t / dur) ** (Math.log(0.5) / Math.log(pico))) ** 2;
export const trapezio = (atk, dur, sol) => (t) => Math.max(0, Math.min(1, t / atk, (dur - t) / sol));
// estalos ao acaso: faísca, solda, corrente elétrica
export function faiscas(o, sr, r, de, ate, quantas, ganho, tau = 0.0015) {
  for (let i = 0; i < quantas; i++) sopro(o, sr, r, entre(r, de, ate), tau * 6, 'alta', entre(r, 1800, 7000), 0.8, queda(0.0002, tau), ganho * entre(r, 0.25, 1));
}
// cacos de metal caindo depois de uma explosão ou rasgo
export function detritos(o, sr, r, de, ate, quantos, ganho) {
  for (let i = 0; i < quantos; i++) {
    const t = de + (ate - de) * r() ** 1.6;
    metal(o, sr, r, t, { base: entre(r, 300, 1700), tau: entre(r, 0.03, 0.18), ganho: ganho * entre(r, 0.3, 1) * (1 - (t - de) / (ate - de) * 0.7), quantos: 4, estalo: 0.4 });
  }
}
// o "PUM" de quadrinho: estalo seco e um grave gordo que despenca
export function pum(o, sr, r, t, g = 1) {
  sopro(o, sr, r, t, 0.02, 'alta', 1800, 0.7, queda(0.0002, 0.003), 1.3 * g);
  tom(o, sr, t, 0.32, (x) => 48 + 190 * Math.exp(-x / 0.028), queda(0.001, 0.075), 1.5 * g);
  tom(o, sr, t, 0.14, (x) => 95 + 210 * Math.exp(-x / 0.018), queda(0.001, 0.03), 0.5 * g, 'quadrada');
}
function explosao(sr, r, dur, tamanho) {
  const o = vazio(sr, dur);
  sopro(o, sr, r, 0, 0.09, 'alta', 900, 0.6, queda(0.0004, 0.016), 1.5); // o estalo
  const corpo = vezes(filtro(filtro(ruido(sr, dur, r), sr, 'baixa', (t) => 110 + 3200 * Math.exp(-t / (0.14 * tamanho)), 0.8), sr, 'alta', 40), sr, queda(0.006, 0.34 * tamanho));
  const rola = deriva(r, 14, 0.35, 1.3);
  somar(o, sr, vezes(corpo, sr, (t) => rola(t)), 2.4);
  tom(o, sr, 0, dur, (t) => 32 + 85 * Math.exp(-t / 0.09), queda(0.004, 0.3 * tamanho), 1.3);
  somar(o, sr, vezes(filtro(marrom(sr, dur, r), sr, 'baixa', 190), sr, queda(0.08, 0.6 * tamanho)), 1.2);
  saturar(o, 1.7);
  detritos(o, sr, r, 0.18, dur * 0.85, Math.round(14 * tamanho), 0.22);
  faiscas(o, sr, r, 0.05, dur * 0.5, 25, 0.18);
  pum(o, sr, r, 0, 1.1);
  return acabar(o, sr, 0.95);
}
function disparo(o, sr, r, t, forca) {
  sopro(o, sr, r, t, 0.02, 'alta', 2500, 0.7, queda(0.0003, 0.003), 1.1 * forca);
  sopro(o, sr, r, t, 0.11, 'baixa', 1500, 0.9, queda(0.001, 0.018), 1.6 * forca);
  tom(o, sr, t, 0.12, (x) => 60 + 130 * Math.exp(-x / 0.012), queda(0.001, 0.028), 0.9 * forca);
  metal(o, sr, r, t + 0.028, { base: entre(r, 1100, 1350), tau: 0.025, ganho: 0.22 * forca, quantos: 5, estalo: 0.6 }); // o ferrolho
}
function assovioFoguete(o, sr, r, t) {
  sopro(o, sr, r, t, 0.12, 'baixa', 900, 1, queda(0.001, 0.03), 1.4);
  tom(o, sr, t, 0.2, (x) => 55 + 100 * Math.exp(-x / 0.03), queda(0.002, 0.05), 0.8);
  const treme = deriva(r, 45, 0.5, 1.3);
  sopro(o, sr, r, t + 0.01, 0.85, 'banda', (x) => 500 + 2600 * Math.min(1, x / 0.22) - 1700 * Math.max(0, x - 0.22), 1.1, (x) => queda(0.06, 0.24)(x) * treme(x), 2.2);
  sopro(o, sr, r, t + 0.01, 0.8, 'baixa', 420, 0.7, queda(0.03, 0.2), 0.9);
}
export const corneta = (o, sr, t, dur, f, ganho) => {
  for (const d of [0.995, 1, 1.006]) tom(o, sr, t, dur, f * d, trapezio(0.012, dur, 0.06), ganho * 0.33, 'serra');
  tom(o, sr, t, dur, f / 2, trapezio(0.012, dur, 0.06), ganho * 0.4, 'quadrada');
};

export const EFEITOS = [
  // ---------- armas ----------
  ['metralhadora', 2, R, 0, (sr, r) => {
    const o = vazio(sr, 1.45);
    for (let i = 0; i < 14; i++) disparo(o, sr, r, i * 0.065 + entre(r, 0, 0.004), entre(r, 0.8, 1.05));
    for (let i = 0; i < 11; i++) { // as cápsulas batendo no convés
      const t = entre(r, 0.2, 1.25), f = entre(r, 3800, 6200);
      for (const [d, g] of [[0, 0.07], [entre(r, 0.05, 0.11), 0.035]]) { ressoar(o, sr, t + d, f, g, 0.035); ressoar(o, sr, t + d, f * 1.47, g * 0.6, 0.02); }
    }
    somar(o, sr, vezes(filtro(marrom(sr, 1.3, r), sr, 'baixa', 500), sr, trapezio(0.02, 1.2, 0.3)), 0.35);
    pum(o, sr, r, 0, 0.9);
    return acabar(saturar(o, 1.3), sr, 0.9);
  }],
  ['laser', 2, R, 0, (sr, r) => {
    const o = vazio(sr, 1.15), f = entre(r, 0.9, 1.1);
    tom(o, sr, 0, 0.3, (t) => (240 + 3400 * Math.exp(-t / 0.045)) * f * (1 + 0.3 * Math.sin(2 * Math.PI * 310 * t)), queda(0.001, 0.07), 0.9);
    sopro(o, sr, r, 0, 0.1, 'alta', 3000, 0.7, queda(0.0004, 0.012), 0.9);
    const zune = vazio(sr, 1.15);
    for (const h of [1, 1.008, 2.01]) tom(zune, sr, 0, 1.1, 116 * f * h, queda(0.01, 0.35), 0.5, 'serra');
    somar(o, sr, filtro(zune, sr, 'banda', (t) => 900 + 1800 * Math.exp(-t / 0.2), 1.4), 1.3);
    tom(o, sr, 0, 0.6, (t) => 66 - 20 * t, queda(0.004, 0.14), 0.7);
    faiscas(o, sr, r, 0.01, 0.6, 30, 0.2);
    pum(o, sr, r, 0, 0.75);
    tom(o, sr, 0, 0.22, (t) => (180 + 1500 * Math.exp(-t / 0.05)) * f, queda(0.001, 0.06), 0.3, 'quadrada'); // o "piu" de gibi
    return acabar(saturar(o, 1.5), sr, 0.85);
  }],
  ['plasma', 2, R, 0, (sr, r) => {
    const o = vazio(sr, 1.1), f = entre(r, 0.9, 1.1), bolha = deriva(r, 34, 0.15, 1.3);
    tom(o, sr, 0, 0.4, (t) => (48 + 230 * Math.exp(-t / 0.05)) * f, queda(0.003, 0.11), 1.2);
    sopro(o, sr, r, 0, 1.05, 'banda', (t) => (280 + 1500 * Math.exp(-t / 0.16)) * f * (0.6 + 0.4 * bolha(t)), 3.5, (t) => queda(0.012, 0.28)(t) * bolha(t), 3);
    tom(o, sr, 0, 0.9, (t) => (170 + 620 * Math.exp(-t / 0.12)) * f * (1 + 0.14 * Math.sin(2 * Math.PI * 47 * t)), queda(0.008, 0.2), 0.45, 'tri');
    faiscas(o, sr, r, 0.02, 0.8, 24, 0.22);
    pum(o, sr, r, 0, 0.85);
    tom(o, sr, 0.09, 0.14, (t) => (140 + 2600 * t) * f, queda(0.004, 0.035), 0.55); // o "blup" da gosma
    return acabar(saturar(o, 1.6), sr, 0.88);
  }],
  ['misseis', 2, R, 0, (sr, r) => {
    const o = vazio(sr, 1.4);
    for (let i = 0; i < 3; i++) assovioFoguete(o, sr, r, i * 0.18);
    pum(o, sr, r, 0, 1);
    for (let i = 0; i < 3; i++) tom(o, sr, i * 0.18 + 0.03, 0.35, (t) => 620 + 2300 * t, sino(0.35, 0.7), 0.16, 'tri'); // o apito de cada um
    return acabar(saturar(o, 1.2), sr, 0.9);
  }],
  ['canhao', 1, R, 0, (sr, r) => {
    const o = vazio(sr, 2.8);
    sopro(o, sr, r, 0, 0.05, 'alta', 600, 0.6, queda(0.0002, 0.006), 3); // o estalo supersônico
    tom(o, sr, 0.001, 0.05, 90, (t) => Math.max(0, 1 - t / 0.012), 1.5, 'quadrada');
    tom(o, sr, 0, 0.9, (t) => 30 + 130 * Math.exp(-t / 0.07), queda(0.002, 0.2), 1.5);
    sopro(o, sr, r, 0.008, 0.4, 'baixa', (t) => 200 + 4000 * Math.exp(-t / 0.05), 0.8, queda(0.002, 0.07), 2);
    for (const [f, a] of [[410, 0.2], [667, 0.16], [1583, 0.12], [2390, 0.08]]) ressoar(o, sr, 0.004, f * entre(r, 0.96, 1.04), a, 0.28); // os trilhos
    const rola = deriva(r, 7, 0.1, 1.4); // o trovão
    somar(o, sr, vezes(filtro(filtro(marrom(sr, 2.7, r), sr, 'baixa', (t) => 130 + 600 * Math.exp(-t / 0.5)), sr, 'alta', 35), sr, (t) => queda(0.05, 0.75)(t) * rola(t)), 1.7, 0.06);
    pum(o, sr, r, 0, 1.4);
    return acabar(saturar(o, 1.6), sr, 0.97);
  }],
  ['morteiro', 2, R, 0, (sr, r) => {
    const o = vazio(sr, 1.1);
    for (let i = 0; i < 3; i++) {
      const t = i * 0.19 + entre(r, 0, 0.02), f = entre(r, 88, 108);
      sopro(o, sr, r, t, 0.35, 'banda', f * 2.3, 6, queda(0.004, 0.07), 4); // o tubo oco
      tom(o, sr, t, 0.3, (x) => f * (1 + 0.5 * Math.exp(-x / 0.015)), queda(0.003, 0.08), 0.9);
      sopro(o, sr, r, t, 0.04, 'baixa', 2400, 0.7, queda(0.0005, 0.007), 0.9);
      metal(o, sr, r, t + 0.02, { base: f * 5.3, tau: 0.09, ganho: 0.18, quantos: 4, estalo: 0 });
    }
    for (let i = 0; i < 3; i++) pum(o, sr, r, i * 0.19, 0.6);
    return acabar(saturar(o, 1.3), sr, 0.9);
  }],
  ['arpao', 2, R, 0, (sr, r) => {
    const o = vazio(sr, 1.2);
    sopro(o, sr, r, 0, 0.12, 'baixa', 2200, 0.8, queda(0.0005, 0.025), 1.8);
    metal(o, sr, r, 0, { base: 240, tau: 0.16, ganho: 0.6 });
    const f = entre(r, 190, 230);
    for (let h = 1; h <= 7; h++) tom(o, sr, 0.02, 1.1, (t) => f * h * 1.003 ** (h * h) * (1 + 0.5 * Math.min(1, t * 2.2) + 0.03 * Math.sin(2 * Math.PI * 23 * t)), queda(0.02, 0.32 / h ** 0.5), 0.34 / h); // o cabo esticando
    for (let i = 0; i < 16; i++) metal(o, sr, r, 0.03 + i * 0.022 * (1 + i / 30), { base: entre(r, 1500, 2600), tau: 0.012, ganho: 0.16 * (1 - i / 20), quantos: 3 });
    pum(o, sr, r, 0, 0.9);
    tom(o, sr, 0.05, 0.55, (t) => 170 * (1 + 0.5 * Math.sin(2 * Math.PI * 13 * t) * Math.exp(-t / 0.18)), queda(0.008, 0.17), 0.45, 'tri'); // "boing"
    return acabar(o, sr, 0.85);
  }],
  ['pulso', 2, R, 0, (sr, r) => {
    const o = vazio(sr, 1.1), corta = deriva(r, 60, -0.7, 1);
    const z = vazio(sr, 1);
    for (const h of [1, 1.51, 3.02]) tom(z, sr, 0, 1, (t) => 100 * h * (1 + 0.04 * corta(t)), queda(0.004, 0.22), 0.5, 'quadrada');
    somar(o, sr, vezes(filtro(z, sr, 'banda', (t) => 500 + 3200 * Math.exp(-t / 0.15), 0.9), sr, (t) => Math.max(0, corta(t))), 1.8);
    faiscas(o, sr, r, 0, 0.75, 70, 0.55);
    tom(o, sr, 0, 0.6, (t) => 36 + 130 * Math.exp(-t / 0.08), queda(0.003, 0.15), 1);
    tom(o, sr, 0, 0.5, (t) => 300 + 2600 * Math.exp(-t / 0.07), queda(0.002, 0.1), 0.3);
    pum(o, sr, r, 0, 1);
    return acabar(saturar(o, 1.8), sr, 0.88);
  }],
  // ---------- cargas e avisos de quem atira ----------
  ['carga.laser', 1, R, 1, (sr, r) => {
    const o = vazio(sr, 0.4), sobe = (t) => (t / 0.36) ** 1.5 * Math.max(0, Math.min(1, (0.4 - t) / 0.04));
    for (const h of [1, 1.5, 2.02]) tom(o, sr, 0, 0.4, (t) => (220 + 2000 * (t / 0.4) ** 2) * h, sobe, 0.3 / h);
    sopro(o, sr, r, 0, 0.4, 'banda', (t) => 900 + 9000 * t, 4, sobe, 1.2);
    return acabar(o, sr, 0.7);
  }],
  ['carga.canhao', 1, R, 1, (sr, r) => {
    const o = vazio(sr, 0.86), sobe = (t) => (0.15 + (t / 0.8) ** 1.6) * Math.max(0, Math.min(1, t / 0.03, (0.86 - t) / 0.05));
    let p = 0;
    const pulsa = () => { p = 0; return (t) => { p += (9 + 55 * (t / 0.86) ** 2) / sr; return sobe(t) * (0.55 + 0.45 * Math.sin(2 * Math.PI * p)); }; };
    tom(o, sr, 0, 0.86, (t) => 70 + 380 * (t / 0.86) ** 2, pulsa(), 0.6, 'serra');
    tom(o, sr, 0, 0.86, (t) => 600 + 3100 * (t / 0.86) ** 3, sobe, 0.18);
    sopro(o, sr, r, 0, 0.86, 'banda', (t) => 300 + 2600 * (t / 0.86) ** 2, 5, pulsa(), 1.4);
    faiscas(o, sr, r, 0.4, 0.82, 25, 0.25);
    return acabar(filtro(o, sr, 'baixa', 6000), sr, 0.8);
  }],
  ['carga.morteiro', 1, R, 1, (sr, r) => {
    const o = vazio(sr, 1.1);
    for (let i = 0; i < 9; i++) metal(o, sr, r, i * 0.09 + entre(r, 0, 0.015), { base: entre(r, 700, 950), tau: 0.02, ganho: 0.4, quantos: 4, estalo: 0.6 });
    metal(o, sr, r, 0.86, { base: 190, tau: 0.09, ganho: 0.9 }); // a culatra fecha
    return acabar(o, sr, 0.6);
  }],
  ['carga.misseis', 1, R, 1, (sr, r) => {
    const o = vazio(sr, 0.52);
    [0, 0.14, 0.26, 0.36, 0.43].forEach((t) => { tom(o, sr, t, 0.04, 1180, trapezio(0.004, 0.04, 0.008), 0.5, 'tri'); metal(o, sr, r, t, { base: 900, tau: 0.012, ganho: 0.25, quantos: 3 }); });
    return acabar(o, sr, 0.55);
  }],
  ['carga.pulso', 1, R, 1, (sr, r) => {
    const o = vazio(sr, 0.4), sobe = (t) => (t / 0.36) * Math.max(0, Math.min(1, (0.4 - t) / 0.03));
    tom(o, sr, 0, 0.4, (t) => 90 + 700 * (t / 0.4) ** 2, sobe, 0.5, 'quadrada');
    faiscas(o, sr, r, 0.05, 0.37, 40, 0.5);
    return acabar(filtro(o, sr, 'baixa', 4500), sr, 0.65);
  }],
  // ---------- passagens ----------
  ['assobio', 2, 24000, 1, (sr, r) => { // bomba de morteiro caindo: termina no impacto
    const o = vazio(sr, 1.3), f = entre(r, 0.92, 1.08), sobe = (t) => (t / 1.3) ** 1.7 * Math.min(1, (1.3 - t) / 0.03);
    const freq = (t) => (2100 - 1150 * (t / 1.3)) * f * (1 + 0.012 * Math.sin(2 * Math.PI * 9 * t));
    tom(o, sr, 0, 1.3, freq, sobe, 0.6);
    tom(o, sr, 0, 1.3, (t) => freq(t) * 1.5, sobe, 0.14);
    sopro(o, sr, r, 0, 1.3, 'banda', freq, 14, sobe, 2.5);
    return acabar(o, sr, 0.75);
  }],
  ['passagem', 2, 24000, 1, (sr, r) => {
    const o = vazio(sr, 1), f = entre(r, 0.8, 1.2), env = sino(1, 0.42);
    sopro(o, sr, r, 0, 1, 'banda', (t) => (t < 0.42 ? 700 + 3000 * t : 2000 * Math.exp(-(t - 0.42) * 3.5) + 180) * f, 1.6, env, 2.4);
    sopro(o, sr, r, 0, 1, 'baixa', 260, 0.7, env, 1.4);
    return acabar(o, sr, 0.85);
  }],
  ['zunido', 4, R, 1, (sr, r) => { // bala raspando
    const o = vazio(sr, 0.26), f = entre(r, 2200, 4200);
    sopro(o, sr, r, 0, 0.02, 'alta', 3000, 0.7, queda(0.0002, 0.002), 1.2);
    tom(o, sr, 0.005, 0.24, (t) => f * (1 - 0.6 * Math.min(1, t / 0.18)), sino(0.24, 0.25), 0.35);
    sopro(o, sr, r, 0, 0.26, 'banda', (t) => f * 1.3 * Math.exp(-t * 6), 6, sino(0.26, 0.25), 1.6);
    return acabar(o, sr, 0.7);
  }],
  // ---------- pancadas ----------
  ['chapinha', 4, R, 0, (sr, r) => { // chapa leve quicando
    const o = vazio(sr, 0.42), base = entre(r, 420, 1100);
    metal(o, sr, r, 0, { base, tau: entre(r, 0.04, 0.09), quantos: 8, brilho: 0.15, densos: 22 });
    metal(o, sr, r, entre(r, 0.06, 0.13), { base: base * 1.04, tau: 0.05, ganho: 0.35, quantos: 5 });
    return acabar(o, sr, 0.75);
  }],
  ['chapa', 4, R, 0, (sr, r) => { // acerto e amassado: chapa fina
    const o = vazio(sr, 0.6);
    metal(o, sr, r, 0, { base: entre(r, 260, 620), tau: entre(r, 0.07, 0.16), quantos: 10, brilho: 0.18, estalo: 0.9, densos: 36 });
    sopro(o, sr, r, 0, 0.08, 'baixa', 700, 0.8, queda(0.0005, 0.015), 0.7);
    return acabar(saturar(o, 1.4), sr, 0.85);
  }],
  ['casco', 3, R, 0, (sr, r) => { // pancada grande no casco
    const o = vazio(sr, 1), base = entre(r, 85, 130);
    metal(o, sr, r, 0, { base, tau: 0.26, quantos: 10, brilho: 0.25, estalo: 0.7, densos: 34 });
    tom(o, sr, 0, 0.35, (t) => 45 + 80 * Math.exp(-t / 0.04), queda(0.002, 0.08), 1.4);
    sopro(o, sr, r, 0, 0.2, 'baixa', 900, 0.8, queda(0.001, 0.035), 1.4);
    detritos(o, sr, r, 0.05, 0.45, 5, 0.12);
    return acabar(saturar(o, 1.7), sr, 0.92);
  }],
  ['viga', 2, R, 1, (sr, r) => { // peça grande caindo, ecoa
    const o = vazio(sr, 1.8), base = entre(r, 130, 180);
    for (const [t, g] of [[0, 1], [0.24, 0.55], [0.41, 0.28], [0.52, 0.15]]) { metal(o, sr, r, t, { base: base * entre(r, 0.97, 1.05), tau: 0.45 * g, ganho: g, quantos: 10, brilho: 0.2, densos: 24 }); tom(o, sr, t, 0.2, 62, queda(0.002, 0.05), g); }
    return acabar(saturar(o, 1.3), sr, 0.88);
  }],
  ['rasgo', 2, R, 0, (sr, r) => { // chapa arrancada: rasga, range e solta
    const o = vazio(sr, 1.1), solta = entre(r, 0.34, 0.46), serra = deriva(r, 130, -0.6, 1.4), f = entre(r, 0.85, 1.15);
    sopro(o, sr, r, 0, solta + 0.05, 'banda', (t) => (700 + 2600 * (t / solta) ** 2) * f, 2.2, (t) => trapezio(0.02, solta + 0.05, 0.05)(t) * Math.max(0, serra(t)), 3);
    tom(o, sr, 0, solta, (t) => (190 + 260 * t + 60 * serra(t)) * f, (t) => 0.5 * t / solta, 0.5, 'serra');
    metal(o, sr, r, solta, { base: entre(r, 210, 320), tau: 0.2, quantos: 10, brilho: 0.15, estalo: 1.2, densos: 30 });
    detritos(o, sr, r, solta + 0.03, 1, 7, 0.22);
    faiscas(o, sr, r, 0, solta + 0.2, 30, 0.3);
    return acabar(saturar(o, 1.6), sr, 0.92);
  }],
  ['ricochete', 4, R, 1, (sr, r) => {
    const o = vazio(sr, 0.5), f = entre(r, 1700, 3400);
    sopro(o, sr, r, 0, 0.05, 'alta', 1800, 0.7, queda(0.0003, 0.007), 1);
    metal(o, sr, r, 0, { base: entre(r, 700, 1300), tau: 0.05, ganho: 0.5, quantos: 5 });
    if (r() < 0.75) tom(o, sr, 0.01, 0.45, (t) => f * (1 - 0.45 * t * 2) * (1 + 0.02 * Math.sin(2 * Math.PI * 31 * t)), queda(0.006, 0.1), 0.25);
    faiscas(o, sr, r, 0, 0.15, 8, 0.3);
    return acabar(o, sr, 0.7);
  }],
  // ---------- explosões ----------
  ['estouro', 2, 24000, 0, (sr, r) => explosao(sr, r, 1.9, 0.75)],
  ['explosao', 2, 24000, 0, (sr, r) => explosao(sr, r, 3.2, 1.35)],
  // ---------- nave ----------
  ['turbo', 2, R, 1, (sr, r) => {
    const o = vazio(sr, 1.3), treme = deriva(r, 30, 0.6, 1.3);
    sopro(o, sr, r, 0, 0.1, 'baixa', 700, 1, queda(0.001, 0.03), 1.6);
    sopro(o, sr, r, 0, 1.3, 'banda', (t) => 250 + 3200 * Math.min(1, t / 0.6) ** 1.5, 1.2, (t) => sino(1.3, 0.3)(t) * treme(t), 2.4);
    tom(o, sr, 0, 1.2, (t) => 70 + 130 * Math.min(1, t / 0.5), sino(1.2, 0.25), 0.7, 'tri');
    tom(o, sr, 0, 1.2, (t) => 400 + 2200 * Math.min(1, t / 0.8), sino(1.2, 0.5), 0.1);
    return acabar(saturar(o, 1.4), sr, 0.85);
  }],
  ['escudo', 2, R, 1, (sr, r) => {
    const o = vazio(sr, 0.8), f = entre(r, 0.93, 1.07);
    for (const [h, a] of [[520, 0.5], [783, 0.35], [1310, 0.25], [2090, 0.12]]) tom(o, sr, 0, 0.8, (t) => h * f * (1 + 0.03 * Math.sin(2 * Math.PI * 38 * t)), queda(0.004, 0.17), a);
    faiscas(o, sr, r, 0, 0.3, 14, 0.35);
    tom(o, sr, 0, 0.3, 95, queda(0.002, 0.06), 0.8);
    return acabar(o, sr, 0.7);
  }],
  ['solda', 1, R, 1, (sr, r) => {
    const o = vazio(sr, 1.3), pisca = deriva(r, 40, -0.3, 1.2);
    sopro(o, sr, r, 0, 0.8, 'alta', 2600, 0.8, (t) => trapezio(0.02, 0.8, 0.05)(t) * Math.max(0, pisca(t)), 0.7);
    tom(o, sr, 0, 0.8, 100, (t) => trapezio(0.02, 0.8, 0.05)(t) * Math.max(0, pisca(t)), 0.3, 'serra');
    faiscas(o, sr, r, 0, 0.8, 50, 0.5);
    metal(o, sr, r, 0.86, { base: 330, tau: 0.1, ganho: 0.9 });
    metal(o, sr, r, 1.02, { base: 495, tau: 0.14, ganho: 0.7 });
    return acabar(o, sr, 0.75);
  }],
  ['caixa', 2, R, 1, (sr, r) => { // pega a caixa: trava, catraca e dois sinos graves
    const o = vazio(sr, 0.9);
    metal(o, sr, r, 0, { base: 180, tau: 0.08, estalo: 0.9 });
    for (let i = 0; i < 6; i++) metal(o, sr, r, 0.04 + i * 0.028, { base: 1300 + i * 90, tau: 0.01, ganho: 0.3, quantos: 3 });
    for (const [t, f] of [[0.21, 392], [0.3, 587]]) { ressoar(o, sr, t, f, 0.35, 0.16); ressoar(o, sr, t, f * 2.76, 0.12, 0.07); }
    return acabar(o, sr, 0.7);
  }],
  ['onda', 1, R, 1, (sr, r) => {
    const o = vazio(sr, 1.3);
    tom(o, sr, 0, 1.2, (t) => 30 + 120 * Math.exp(-t / 0.2), queda(0.015, 0.33), 1.4);
    sopro(o, sr, r, 0, 1.3, 'banda', (t) => 150 + 1800 * Math.min(1, t / 0.5), 1, sino(1.3, 0.25), 2);
    return acabar(saturar(o, 1.5), sr, 0.9);
  }],
  ['mina', 1, R, 1, (sr, r) => {
    const o = vazio(sr, 0.6);
    metal(o, sr, r, 0, { base: 150, tau: 0.1, estalo: 0.7 });
    metal(o, sr, r, 0.11, { base: 240, tau: 0.05, ganho: 0.6 });
    for (const t of [0.26, 0.4]) tom(o, sr, t, 0.07, 620, trapezio(0.005, 0.07, 0.015), 0.25, 'tri');
    return acabar(o, sr, 0.7);
  }],
  ['oleo', 1, 24000, 2, (sr, r) => {
    const o = vazio(sr, 0.8), bolha = deriva(r, 22, 0, 1.2);
    sopro(o, sr, r, 0, 0.8, 'banda', (t) => 200 + 500 * bolha(t), 4, (t) => queda(0.02, 0.2)(t) * bolha(t), 4);
    return acabar(o, sr, 0.75);
  }],
  ['escorrega', 2, 24000, 2, (sr, r) => {
    const o = vazio(sr, 1), v = deriva(r, 11, -1, 1), f = entre(r, 700, 900);
    for (const h of [1, 1.52]) tom(o, sr, 0, 1, (t) => f * h * (1 + 0.1 * v(t) - 0.3 * t), sino(1, 0.2), 0.3 / h, 'tri');
    sopro(o, sr, r, 0, 1, 'banda', (t) => f * 1.8 * (1 + 0.2 * v(t)), 5, sino(1, 0.3), 1.6);
    return acabar(o, sr, 0.7);
  }],
  ['queima', 2, R, 2, (sr, r) => {
    const o = vazio(sr, 0.8), v = deriva(r, 50, 0.1, 1.3);
    sopro(o, sr, r, 0, 0.8, 'alta', 3200, 0.7, (t) => queda(0.02, 0.22)(t) * v(t), 1);
    faiscas(o, sr, r, 0, 0.6, 35, 0.5);
    return acabar(o, sr, 0.65);
  }],
  ['agua', 3, 24000, 2, (sr, r) => {
    const o = vazio(sr, 0.9), v = deriva(r, 28, 0.3, 1.3);
    sopro(o, sr, r, 0, 0.3, 'baixa', 900, 0.8, queda(0.004, 0.06), 1.5);
    sopro(o, sr, r, 0.02, 0.85, 'banda', (t) => 2600 * Math.exp(-t) + 500, 0.8, (t) => queda(0.05, 0.22)(t) * v(t), 2);
    for (let i = 0; i < 14; i++) { const t = entre(r, 0.1, 0.75), f = entre(r, 500, 1600); tom(o, sr, t, 0.04, (x) => f * (1 + x * 14), queda(0.003, 0.009), 0.12); }
    return acabar(o, sr, 0.75);
  }],
  ['engasgo', 4, 24000, 1, (sr, r) => { // o motor ferido tosse
    const o = vazio(sr, 0.35);
    for (let i = 0, t = 0; i < 3; i++, t += entre(r, 0.05, 0.1)) {
      sopro(o, sr, r, t, 0.1, 'baixa', entre(r, 500, 1300), 1.5, queda(0.001, 0.018), 1.6 - i * 0.4);
      tom(o, sr, t, 0.08, entre(r, 55, 90), queda(0.002, 0.025), 0.8 - i * 0.2);
    }
    if (r() < 0.6) metal(o, sr, r, 0.03, { base: entre(r, 500, 900), tau: 0.04, ganho: 0.25, quantos: 4 });
    return acabar(saturar(o, 1.8), sr, 0.8);
  }],
  ['apaga', 1, 24000, 1, (sr, r) => {
    const o = vazio(sr, 0.9);
    for (const h of [1, 2.51]) tom(o, sr, 0, 0.9, (t) => (35 + 600 * Math.exp(-t / 0.22)) * h, queda(0.005, 0.28), 0.4 / h, 'serra');
    faiscas(o, sr, r, 0, 0.35, 18, 0.5);
    return acabar(filtro(o, sr, 'baixa', 2800), sr, 0.75);
  }],
  ['religa', 1, 24000, 1, (sr, r) => {
    const o = vazio(sr, 1);
    for (let i = 0; i < 5; i++) sopro(o, sr, r, i * 0.09 - i * i * 0.005, 0.08, 'baixa', 800 + i * 150, 1.4, queda(0.002, 0.02), 1.2);
    for (const h of [1, 2.51]) tom(o, sr, 0.3, 0.7, (t) => (60 + 500 * Math.min(1, t / 0.6) ** 2) * h, sino(0.7, 0.7), 0.3 / h, 'serra');
    return acabar(filtro(o, sr, 'baixa', 3500), sr, 0.75);
  }],
  ['ranger', 3, R, 2, (sr, r) => { // cabo ou metal sob tensão
    const o = vazio(sr, 0.6), f = entre(r, 70, 130), v = deriva(r, 9, 0.7, 1.4);
    const z = vazio(sr, 0.6);
    tom(z, sr, 0, 0.6, (t) => f * v(t), sino(0.6, 0.5), 1, 'serra');
    for (const b of [520, 1240, 2100]) somar(o, sr, filtro(z.slice(), sr, 'banda', b * entre(r, 0.9, 1.1), 18), 1);
    return acabar(o, sr, 0.65);
  }],
  // ---------- interface ----------
  ['clique', 3, R, 0, (sr, r) => {
    const o = vazio(sr, 0.09);
    metal(o, sr, r, 0, { base: entre(r, 1500, 1700), tau: 0.012, quantos: 4, estalo: 0.7 });
    tom(o, sr, 0, 0.05, 210, queda(0.001, 0.009), 0.5);
    return acabar(o, sr, 0.6);
  }],
  // os ladrilhos da cortina: uma carreira de chapinhas subindo para fechar, descendo para abrir
  ...[['cortina.fecha', 1], ['cortina.abre', -1]].map(([nome, sobe]) => [nome, 1, R, 0, (sr, r) => {
    const o = vazio(sr, 0.62), N = 9;
    for (let i = 0; i < N; i++) {
      const f = 330 * 2 ** ((sobe > 0 ? i : N - 1 - i) * 2 / 12);
      tom(o, sr, i * 0.045, 0.09, f, queda(0.002, 0.03), 0.5, 'quadrada'); metal(o, sr, r, i * 0.045, { base: f * 3, tau: 0.014, quantos: 3, estalo: 0.3, ganho: 0.4 });
    }
    return acabar(filtro(o, sr, 'baixa', 3200), sr, 0.6);
  }]),
  ['bipe', 1, R, 0, (sr, r) => { const o = vazio(sr, 0.38); corneta(o, sr, 0, 0.3, 146.8, 1); metal(o, sr, r, 0, { base: 196, tau: 0.09, ganho: 0.5 }); return acabar(filtro(o, sr, 'baixa', 1500), sr, 0.8); }],
  ['bipe.final', 1, R, 0, (sr, r) => {
    const o = vazio(sr, 1.1);
    corneta(o, sr, 0, 0.9, 293.7, 1); corneta(o, sr, 0, 0.9, 220, 0.6);
    metal(o, sr, r, 0, { base: 147, tau: 0.35, ganho: 0.8 });
    tom(o, sr, 0, 0.4, (t) => 40 + 90 * Math.exp(-t / 0.05), queda(0.003, 0.12), 1.2);
    return acabar(filtro(o, sr, 'baixa', 2800), sr, 0.92);
  }],
  ['alarme', 1, R, 0, (sr) => { // míssil vindo
    const o = vazio(sr, 0.075);
    tom(o, sr, 0, 0.07, 1480, trapezio(0.004, 0.07, 0.012), 0.6, 'quadrada');
    tom(o, sr, 0, 0.07, 1975, trapezio(0.004, 0.07, 0.012), 0.3);
    return acabar(filtro(o, sr, 'baixa', 4200), sr, 0.6);
  }],
  ['critico', 1, R, 1, (sr) => {
    const o = vazio(sr, 0.6);
    for (const t of [0, 0.26]) corneta(o, sr, t, 0.18, 233, 1);
    return acabar(filtro(o, sr, 'banda', 900, 0.8), sr, 0.65);
  }],
  ['aviso', 1, R, 1, (sr, r) => { // peça perdida
    const o = vazio(sr, 0.7);
    for (const [t, f] of [[0, 660], [0.17, 440]]) { corneta(o, sr, t, 0.14, f, 0.7); metal(o, sr, r, t, { base: f / 2, tau: 0.1, ganho: 0.6 }); }
    return acabar(filtro(o, sr, 'baixa', 3000), sr, 0.65);
  }],
];
