// Receitas do quadrinho: armas novas, elementos, bichos, ilha e prêmios. Mesmo formato de efeitos.js.
import { corneta, detritos, faiscas, pum, sino, trapezio } from './efeitos.js';
import { acabar, deriva, entre, filtro, marrom, metal, queda, ressoar, ruido, saturar, somar, sopro, tom, vazio, vezes } from './sintese.js';

const R = 32000, M = 22050;
const semi = (n) => 2 ** (n / 12);
const fim = (o, sr, pico, k = 1.5) => acabar(saturar(o, k), sr, pico);

// um "có" de lata: dente de serra passando por duas bocas
function co(o, sr, t, dur, f, sobe, ganho) {
  const z = vazio(sr, dur);
  tom(z, sr, 0, dur, (x) => f * (1 + sobe * Math.sin(Math.PI * x / dur)) * (1 + 0.03 * Math.sin(2 * Math.PI * 55 * x)), trapezio(0.006, dur, 0.02), 1, 'serra');
  somar(o, sr, filtro(z.slice(), sr, 'banda', 1150, 4), ganho * 1.6, t);
  somar(o, sr, filtro(z, sr, 'banda', 2900, 6), ganho, t);
}
function rugir(o, sr, r, t, dur, f) {
  const treme = deriva(r, 26, 0.45, 1.3), z = vazio(sr, dur);
  const freq = (x) => f * (1 + 0.45 * Math.sin(Math.PI * Math.min(1, x / dur)) ** 2) * (0.85 + 0.15 * treme(x));
  for (const h of [1, 1.012, 1.51]) tom(z, sr, 0, dur, (x) => freq(x) * h, sino(dur, 0.25), 0.5, 'serra');
  somar(z, sr, filtro(ruido(sr, dur, r), sr, 'banda', (x) => 350 + 500 * sino(dur, 0.3)(x), 1.5), 1.2);
  vezes(z, sr, (x) => treme(x) * sino(dur, 0.25)(x));
  somar(o, sr, filtro(z.slice(), sr, 'banda', 520, 1.4), 1.6, t);
  somar(o, sr, filtro(z, sr, 'baixa', 1600), 0.8, t);
}
// o que vem caindo: todos terminam no impacto, aos 1,3 s
const caindo = (f) => (sr, r) => { const o = vazio(sr, 1.3); f(o, sr, r, (t) => (t / 1.3) ** 1.6 * Math.min(1, (1.3 - t) / 0.03)); return acabar(o, sr, 0.8); };
const sineta = (o, sr, t, f, g, tau = 0.2) => { ressoar(o, sr, t, f, g, tau); ressoar(o, sr, t, f * 2.76, g * 0.35, tau * 0.4); };

export const CARTUM = [
  // ---------- armas novas ----------
  ['serra', 1, R, 1, (sr, r) => { // três discos zunindo
    const o = vazio(sr, 1.1), f = entre(r, 0.92, 1.08);
    for (let i = 0; i < 3; i++) {
      const t = i * 0.16, dentes = (x) => 0.45 + 0.55 * Math.abs(Math.sin(Math.PI * (70 - 25 * x) * x));
      pum(o, sr, r, t, 0.6);
      tom(o, sr, t, 0.6, (x) => (330 - 90 * x) * f, (x) => queda(0.01, 0.2)(x) * dentes(x), 0.55, 'serra');
      sopro(o, sr, r, t, 0.65, 'banda', (x) => (3400 - 1400 * x) * f, 7, (x) => queda(0.02, 0.22)(x) * dentes(x), 2.6);
      metal(o, sr, r, t, { base: 900 * f, tau: 0.07, ganho: 0.25, quantos: 4 });
    }
    return fim(o, sr, 0.9);
  }],
  ['quica', 3, R, 1, (sr, r) => {
    const o = vazio(sr, 0.55), f = entre(r, 0.85, 1.2);
    metal(o, sr, r, 0, { base: 820 * f, tau: 0.14, quantos: 7, brilho: 0.1, estalo: 1 });
    tom(o, sr, 0, 0.45, (t) => (2500 + 900 * Math.exp(-t / 0.05)) * f * (1 + 0.04 * Math.sin(2 * Math.PI * 70 * t)), queda(0.002, 0.1), 0.3);
    faiscas(o, sr, r, 0, 0.12, 10, 0.4);
    return acabar(o, sr, 0.8);
  }],
  ['galinha', 1, R, 1, (sr, r) => { // a corda dando voltas e o primeiro cacarejo
    const o = vazio(sr, 1.15), f = entre(r, 0.93, 1.08);
    pum(o, sr, r, 0, 0.7);
    for (let i = 0, t = 0.02; i < 11; i++, t += 0.07 - i * 0.004) metal(o, sr, r, t, { base: (900 + i * 110) * f, tau: 0.012, ganho: 0.35, quantos: 4, estalo: 0.8 });
    tom(o, sr, 0, 0.55, (t) => (130 + 500 * t) * f, sino(0.55, 0.7), 0.18, 'quadrada');
    for (const [t, d, g] of [[0.55, 0.07, 0.5], [0.66, 0.07, 0.55], [0.79, 0.28, 0.8]]) co(o, sr, t, d, 560 * f, d > 0.2 ? 0.8 : 0.3, g);
    return fim(o, sr, 0.9, 1.2);
  }],
  ['cacarejo', 4, M, 1, (sr, r) => {
    const o = vazio(sr, 0.45), f = entre(r, 480, 640), n = 1 + ((r() * 3) | 0);
    let t = 0;
    for (let i = 0; i < n; i++, t += 0.085) co(o, sr, t, 0.055, f * entre(r, 0.92, 1.1), 0.25, 0.8);
    co(o, sr, t, 0.15, f * 1.15, entre(r, 0.4, 0.7), 1);
    for (let i = 0; i <= n; i++) metal(o, sr, r, i * 0.085, { base: entre(r, 1400, 2200), tau: 0.01, ganho: 0.14, quantos: 3 });
    return acabar(o, sr, 0.8);
  }],
  ['cacarejo.fim', 2, M, 1, (sr, r) => { // o grito cortado no meio
    const o = vazio(sr, 0.6), f = entre(r, 650, 760);
    co(o, sr, 0, 0.24, f, 1.1, 1.2);
    for (let i = Math.round(0.19 * sr); i < o.length; i++) o[i] = 0;
    pum(o, sr, r, 0.19, 1);
    detritos(o, sr, r, 0.22, 0.55, 6, 0.3);
    return fim(o, sr, 0.9);
  }],
  ['geladeira', 1, R, 1, (sr, r) => { // a porta abre e sai o bafo
    const o = vazio(sr, 1.1);
    metal(o, sr, r, 0, { base: 170, tau: 0.05, estalo: 0.9 }); // o trinco
    tom(o, sr, 0.02, 0.09, (t) => 130 + 900 * t, queda(0.003, 0.025), 0.9); // a borracha desgruda
    tom(o, sr, 0.03, 0.12, (t) => 700 + 2500 * t, sino(0.12), 0.12, 'serra'); // a dobradiça
    pum(o, sr, r, 0.12, 1.1);
    sopro(o, sr, r, 0.12, 0.85, 'banda', (t) => 1400 + 5200 * Math.exp(-t / 0.14), 0.9, queda(0.012, 0.2), 3);
    sopro(o, sr, r, 0.12, 0.6, 'alta', 6000, 0.7, queda(0.01, 0.14), 1);
    for (let i = 0; i < 26; i++) ressoar(o, sr, entre(r, 0.16, 0.85), entre(r, 3200, 7800), entre(r, 0.03, 0.14), 0.035);
    return fim(o, sr, 0.9, 1.3);
  }],
  ['ralo', 1, M, 1, (sr, r) => { // o disparo: um "glup" do fundo do cano
    const o = vazio(sr, 0.7), f = entre(r, 0.9, 1.1);
    pum(o, sr, r, 0, 1);
    for (const [t, g] of [[0.04, 1], [0.17, 0.7], [0.27, 0.45]]) tom(o, sr, t, 0.18, (x) => (90 + 1600 * x * x * 9) * f, sino(0.18, 0.7), 0.7 * g, 'tri');
    sopro(o, sr, r, 0, 0.6, 'banda', (t) => 900 * Math.exp(-t * 3) + 120, 5, queda(0.02, 0.18), 2);
    return fim(o, sr, 0.85);
  }],
  ['sugada', 1, M, 1, (sr, r) => { // o buraco: suga, cresce e fecha num estalo (1,7 s)
    const o = vazio(sr, 1.95), sobe = (t) => (0.2 + (t / 1.7) ** 2) * Math.max(0, Math.min(1, t / 0.05, (1.7 - t) / 0.02));
    const gira = () => { let p = 0; return (t) => { p += (4 + 20 * (t / 1.7) ** 2) / sr; return sobe(t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * p)); }; };
    tom(o, sr, 0, 1.7, (t) => 40 + 170 * (t / 1.7) ** 3, gira(), 0.9);
    tom(o, sr, 0, 1.7, (t) => 81 + 340 * (t / 1.7) ** 3, gira(), 0.3, 'serra');
    sopro(o, sr, r, 0, 1.7, 'banda', (t) => 180 + 2200 * (t / 1.7) ** 2.5, 4, gira(), 3.5);
    pum(o, sr, r, 1.71, 1.5);
    sopro(o, sr, r, 1.71, 0.2, 'banda', 1500, 1, queda(0.0004, 0.025), 3);
    return fim(o, sr, 0.95);
  }],
  ['lendaria', 2, M, 1, (sr, r) => { // a camada a mais de toda arma lendária
    const o = vazio(sr, 0.8), f = entre(r, 0.98, 1.02);
    tom(o, sr, 0, 0.35, (t) => 34 + 70 * Math.exp(-t / 0.06), queda(0.002, 0.11), 1);
    for (const [n, t] of [[0, 0], [7, 0.035], [12, 0.07], [19, 0.105]]) sineta(o, sr, t, 880 * semi(n) * f, 0.22, 0.18);
    return acabar(o, sr, 0.75);
  }],
  // ---------- elementos ----------
  ['pega.fogo', 1, M, 1, (sr, r) => {
    const o = vazio(sr, 0.9);
    sopro(o, sr, r, 0, 0.8, 'baixa', (t) => 200 + 2600 * sino(0.8, 0.2)(t), 0.8, sino(0.8, 0.18), 3);
    faiscas(o, sr, r, 0.08, 0.8, 40, 0.6);
    pum(o, sr, r, 0, 0.45);
    return fim(o, sr, 0.85);
  }],
  ['pega.acido', 1, M, 1, (sr, r) => {
    const o = vazio(sr, 1), v = deriva(r, 30, 0.1, 1.3);
    sopro(o, sr, r, 0, 1, 'alta', (t) => 5200 - 2500 * t, 0.8, (t) => queda(0.015, 0.3)(t) * v(t), 1.6);
    for (let i = 0; i < 22; i++) { const f = entre(r, 250, 1100); tom(o, sr, entre(r, 0, 0.7), 0.05, (x) => f * (1 + 12 * x), queda(0.003, 0.012), 0.35); }
    return acabar(o, sr, 0.75);
  }],
  ['pega.gelo', 2, M, 1, (sr, r) => {
    const o = vazio(sr, 0.8);
    for (let i = 0, t = 0; i < 12; i++, t += entre(r, 0.012, 0.06)) {
      sopro(o, sr, r, t, 0.02, 'alta', entre(r, 2500, 6000), 0.8, queda(0.0002, 0.003), 1);
      ressoar(o, sr, t, entre(r, 2000, 6500), 0.3 * (1 - i / 16), 0.05);
    }
    tom(o, sr, 0, 0.2, (t) => 90 + 200 * Math.exp(-t / 0.02), queda(0.001, 0.04), 0.7);
    return acabar(o, sr, 0.8);
  }],
  ['choque', 3, R, 1, (sr, r) => { // o raio saltando de uma nave para outra
    const o = vazio(sr, 0.5), corta = deriva(r, 110, -0.6, 1.2);
    pum(o, sr, r, 0, 0.5);
    tom(o, sr, 0, 0.3, (t) => 110 + 1900 * Math.exp(-t / 0.05) + 200 * corta(t), (t) => queda(0.001, 0.09)(t) * Math.max(0, corta(t)), 0.8, 'quadrada');
    faiscas(o, sr, r, 0, 0.35, 34, 0.9);
    return fim(o, sr, 0.85);
  }],
  // ---------- bichos ----------
  ['sirene', 1, M, 2, (sr, r) => { // sirene de manivela, gasta
    const d = 2.8, o = vazio(sr, d), v = deriva(r, 7, 0.97, 1.03);
    const freq = (t) => (170 + 480 * Math.sin(Math.PI * Math.min(1, t / d)) ** 0.7) * v(t);
    const env = (t) => trapezio(0.25, d, 0.7)(t) * (0.7 + 0.3 * Math.sin(2 * Math.PI * freq(t) / 16 * t));
    for (const [h, a] of [[1, 0.6], [1.5, 0.25], [2.02, 0.2]]) tom(o, sr, 0, d, (t) => freq(t) * h, env, a, 'serra');
    return fim(filtro(o, sr, 'banda', 900, 0.7), sr, 0.8, 2);
  }],
  ['rugido', 2, M, 2, (sr, r) => { const o = vazio(sr, 1.6); rugir(o, sr, r, 0, 1.6, entre(r, 62, 78)); tom(o, sr, 0, 1.2, 41, sino(1.2, 0.2), 0.5); return fim(o, sr, 0.92, 2); }],
  ['arcade.vem', 1, M, 2, (sr) => { // bipes de fliperama descendo do céu
    const o = vazio(sr, 1.7), passos = [19, 12, 15, 7, 10, 3, 6, -2, 1, -7, -5, -12];
    passos.forEach((n, i) => { for (const k of [0, 1]) tom(o, sr, i * 0.12 + k * 0.055, 0.05, 330 * semi(n + k * 12), trapezio(0.003, 0.05, 0.008), 0.4, 'quadrada'); });
    tom(o, sr, 1.44, 0.24, 82, trapezio(0.004, 0.24, 0.05), 0.8, 'quadrada');
    return acabar(filtro(o, sr, 'baixa', 4500), sr, 0.7);
  }],
  ['passo', 1, M, 2, (sr, r) => { // o passo dos invasores: as notas saem mudando a velocidade
    const o = vazio(sr, 0.2);
    tom(o, sr, 0, 0.16, 98, trapezio(0.003, 0.16, 0.05), 0.6, 'quadrada');
    tom(o, sr, 0, 0.12, 49, queda(0.002, 0.05), 0.8);
    sopro(o, sr, r, 0, 0.03, 'baixa', 1200, 0.8, queda(0.0004, 0.006), 0.8);
    return acabar(filtro(o, sr, 'baixa', 1400), sr, 0.85);
  }],
  ['lataria', 2, M, 2, (sr, r) => { // tiro em lataria grossa
    const o = vazio(sr, 0.6), base = entre(r, 120, 175);
    metal(o, sr, r, 0, { base, tau: 0.13, quantos: 8, brilho: 0.3, estalo: 0.8, densos: 10 });
    tom(o, sr, 0, 0.2, (t) => base * 0.5 * (1 + Math.exp(-t / 0.015)), queda(0.001, 0.05), 1);
    return fim(o, sr, 0.9);
  }],
  ['bicho.cai', 1, M, 2, (sr, r) => { // o grandão desmonta
    const o = vazio(sr, 2.8);
    pum(o, sr, r, 0, 1.3);
    rugir(o, sr, r, 0.02, 1.1, 54);
    detritos(o, sr, r, 0.35, 2.5, 30, 0.45);
    for (const [t, g] of [[0.8, 0.8], [1.25, 0.5], [1.55, 0.3]]) { pum(o, sr, r, t, g); metal(o, sr, r, t, { base: entre(r, 110, 190), tau: 0.3 * g, ganho: g, quantos: 8 }); }
    return fim(o, sr, 0.95);
  }],
  ['arcade.cai', 3, M, 2, (sr, r) => { // pixel estourando
    const o = vazio(sr, 0.45), f = entre(r, 0.85, 1.2);
    for (let i = 0; i < 9; i++) tom(o, sr, i * 0.028, 0.027, (900 - i * 85 + (i % 2) * 260) * f, trapezio(0.002, 0.027, 0.004), 0.4, 'quadrada');
    let v = 0;
    for (let i = 0; i < 0.3 * sr; i++) { if (!(i % 24)) v = r() * 2 - 1; o[i] += v * 0.5 * Math.exp(-i / (0.07 * sr)); }
    return acabar(o, sr, 0.75);
  }],
  ['fanfarra', 1, M, 2, (sr, r) => { // vitória de banda de lata
    const o = vazio(sr, 1.6);
    for (const [t, d, n] of [[0, 0.13, 0], [0.15, 0.13, 4], [0.3, 0.13, 7], [0.47, 0.8, 12]]) {
      corneta(o, sr, t, d, 294 * semi(n), 0.8);
      metal(o, sr, r, t, { base: 210, tau: 0.08, ganho: 0.35, quantos: 5 });
    }
    corneta(o, sr, 0.47, 0.8, 294 * semi(7), 0.5);
    pum(o, sr, r, 0.47, 0.7);
    return acabar(filtro(o, sr, 'baixa', 3200), sr, 0.85);
  }],
  ['bote', 1, M, 2, (sr, r) => {
    const o = vazio(sr, 1.2);
    sopro(o, sr, r, 0, 0.5, 'banda', (t) => 200 + 3600 * t * t * 4, 2, (t) => (t / 0.5) ** 2 * trapezio(0.01, 0.5, 0.02)(t), 3);
    pum(o, sr, r, 0.48, 1.3);
    rugir(o, sr, r, 0.45, 0.7, 92);
    return fim(o, sr, 0.95);
  }],
  ['agarra', 2, M, 2, (sr, r) => { // a garra fecha e sacode
    const o = vazio(sr, 0.9);
    metal(o, sr, r, 0, { base: 260, tau: 0.1, estalo: 1.2, densos: 16 });
    metal(o, sr, r, 0.07, { base: 190, tau: 0.2, ganho: 0.9 });
    pum(o, sr, r, 0.07, 0.8);
    tom(o, sr, 0.15, 0.65, (t) => 150 + 260 * t + 25 * Math.sin(2 * Math.PI * 17 * t), sino(0.65, 0.6), 0.35, 'serra'); // range
    return fim(o, sr, 0.9);
  }],
  // ---------- ilha ----------
  ['erupcao', 1, M, 'arena', (sr, r) => {
    const o = vazio(sr, 3.6), rola = deriva(r, 9, 0.3, 1.3);
    pum(o, sr, r, 0, 1.2);
    somar(o, sr, vezes(filtro(marrom(sr, 3.6, r), sr, 'baixa', (t) => 130 + 700 * Math.exp(-t / 0.5)), sr, (t) => queda(0.04, 1)(t) * rola(t)), 2.4);
    sopro(o, sr, r, 0, 1.4, 'banda', (t) => 500 + 900 * Math.exp(-t / 0.3), 0.8, queda(0.02, 0.35), 1.6);
    for (let i = 0; i < 16; i++) { const t = entre(r, 0.3, 2.8), f = entre(r, 55, 140); tom(o, sr, t, 0.2, (x) => f * (1 + 2 * x), queda(0.004, 0.05), 0.4); }
    return fim(o, sr, 0.95, 1.6);
  }],
  ['mola', 2, M, 2, (sr, r) => { // "tóim"
    const o = vazio(sr, 0.9), f = entre(r, 0.92, 1.1);
    const freq = (t) => (170 + 300 * (1 - Math.exp(-t / 0.2))) * f * (1 + 0.35 * Math.sin(2 * Math.PI * 17 * t) * Math.exp(-t / 0.25));
    tom(o, sr, 0, 0.85, freq, queda(0.004, 0.25), 0.8, 'tri');
    tom(o, sr, 0, 0.6, (t) => freq(t) * 2.4, queda(0.004, 0.12), 0.2);
    metal(o, sr, r, 0, { base: 310 * f, tau: 0.05, ganho: 0.4, quantos: 4, estalo: 0.6 });
    pum(o, sr, r, 0, 0.6);
    return fim(o, sr, 0.85, 1.2);
  }],
  ['gaivota', 2, M, 'arena', (sr, r) => {
    const o = vazio(sr, 1.2), f = entre(r, 850, 1150), n = 2 + ((r() * 3) | 0);
    for (let i = 0, t = 0; i < n; i++, t += 0.27) {
      const d = i ? 0.2 : 0.3, freq = (x) => f * (1 + 0.35 * Math.sin(Math.PI * Math.min(1, x / d * 1.4)) - 0.25 * x / d);
      tom(o, sr, t, d, freq, sino(d, 0.3), 0.3, 'serra');
      tom(o, sr, t, d, (x) => freq(x) * 2, sino(d, 0.3), 0.12);
    }
    return acabar(filtro(o, sr, 'banda', 2000, 1.2), sr, 0.6);
  }],
  ['cai.garra', 1, M, 2, caindo((o, sr, r, sobe) => { // coisa pesada rasgando o ar
    sopro(o, sr, r, 0, 1.3, 'banda', (t) => 900 - 560 * (t / 1.3), 2.5, sobe, 3);
    tom(o, sr, 0, 1.3, (t) => 130 - 60 * (t / 1.3) + 12 * Math.sin(2 * Math.PI * 14 * t), sobe, 0.5, 'serra');
    for (const t of [0.35, 0.7, 0.95, 1.12]) metal(o, sr, r, t, { base: 420, tau: 0.04, ganho: 0.3 * t, quantos: 4 });
  })],
  ['cai.pixel', 1, M, 2, caindo((o, sr, r, sobe) => { // bipe descendo em degraus
    const f = entre(r, 0.94, 1.08);
    tom(o, sr, 0, 1.3, (t) => 1500 * f * semi(-Math.floor(t * 14)), (t) => sobe(t) * ((t * 14) % 1 < 0.7 ? 1 : 0.15), 0.6, 'quadrada');
    filtro(o, sr, 'baixa', 4000);
  })],
  ['cai.lava', 1, M, 'arena', caindo((o, sr, r, sobe) => { // pedra em brasa: assobio grosso e crepitar
    const f = (t) => (900 - 560 * (t / 1.3)) * entre(r, 0.999, 1.001);
    tom(o, sr, 0, 1.3, f, sobe, 0.35);
    sopro(o, sr, r, 0, 1.3, 'banda', f, 5, sobe, 2.5);
    sopro(o, sr, r, 0, 1.3, 'baixa', 500, 0.8, sobe, 2);
    faiscas(o, sr, r, 0.3, 1.25, 30, 0.5);
  })],
  // ---------- prêmios ----------
  ['premio', 1, M, 1, (sr, r) => {
    const o = vazio(sr, 0.9);
    metal(o, sr, r, 0, { base: 240, tau: 0.05, ganho: 0.5, estalo: 0.8 });
    [0, 4, 7, 12].forEach((n, i) => sineta(o, sr, 0.04 + i * 0.075, 523 * semi(n), 0.4, 0.16));
    return acabar(o, sr, 0.75);
  }],
  ['premio.lendario', 1, M, 1, (sr, r) => { // gongo, escada de sinos e naipe: não se confunde
    const o = vazio(sr, 2.4);
    pum(o, sr, r, 0, 1);
    metal(o, sr, r, 0, { base: 98, tau: 0.9, ganho: 0.7, quantos: 10, brilho: 0.2, estalo: 0.4 });
    [0, 4, 7, 12, 16, 19, 24, 28].forEach((n, i) => sineta(o, sr, 0.08 + i * 0.065, 392 * semi(n), 0.3, 0.3));
    for (const n of [0, 4, 7]) corneta(o, sr, 0.62, 1.3, 196 * semi(n), 0.3);
    for (let i = 0; i < 40; i++) ressoar(o, sr, entre(r, 0.6, 1.9), entre(r, 2500, 7000), entre(r, 0.02, 0.08), 0.08);
    return fim(o, sr, 0.92, 1.2);
  }],
];
