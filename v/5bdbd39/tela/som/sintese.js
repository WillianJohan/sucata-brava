// Ferramentas de síntese direto em Float32Array: rodam no navegador e nos testes, sem Web Audio.
export function sorteio(semente) {
  let s = semente >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const entre = (r, a, b) => a + (b - a) * r();
export const vazio = (sr, dur) => new Float32Array(Math.ceil(sr * dur));
export function ruido(sr, dur, r) { const o = vazio(sr, dur); for (let i = 0; i < o.length; i++) o[i] = r() * 2 - 1; return o; }
// ruído "marrom": o ronco grave
export function marrom(sr, dur, r) { const o = vazio(sr, dur); let v = 0; for (let i = 0; i < o.length; i++) { v = (v + (r() * 2 - 1) * 0.06) * 0.996; o[i] = v * 2.2; } return o; }
// valores ao acaso ligados por retas: modulação irregular
export function deriva(r, taxa, a = 0, b = 1) {
  const v = [];
  return (t) => { const x = Math.max(0, t * taxa), i = x | 0; while (v.length < i + 2) v.push(entre(r, a, b)); return v[i] + (v[i + 1] - v[i]) * (x - i); };
}

// filtro biquad (receitas do "audio EQ cookbook"); a frequência pode variar no tempo
export function filtro(o, sr, tipo, freq, q = 0.707) {
  let b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  const varia = typeof freq === 'function';
  const calcular = (f) => {
    const w = 2 * Math.PI * Math.min(sr * 0.45, Math.max(15, f)) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
    if (tipo === 'baixa') { b0 = b2 = (1 - c) / 2; b1 = 1 - c; } else if (tipo === 'alta') { b0 = b2 = (1 + c) / 2; b1 = -1 - c; } else { b0 = al; b1 = 0; b2 = -al; }
    b0 /= a0; b1 /= a0; b2 /= a0; a1 = -2 * c / a0; a2 = (1 - al) / a0;
  };
  if (!varia) calcular(freq);
  for (let i = 0; i < o.length; i++) {
    if (varia && !(i & 31)) calcular(freq(i / sr));
    const x = o[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y; o[i] = y;
  }
  return o;
}
export function vezes(o, sr, f) { for (let i = 0; i < o.length; i++) o[i] *= f(i / sr); return o; }
// ataque curto e queda exponencial
export const queda = (atk, tau) => (t) => (t < atk ? t / atk : Math.exp(-(t - atk) / tau));
export function somar(dest, sr, o, ganho = 1, em = 0) {
  const d = Math.round(em * sr);
  for (let i = Math.max(0, -d); i < o.length && i + d < dest.length; i++) dest[i + d] += o[i] * ganho;
  return dest;
}
// rajadinha de ruído filtrado somada no destino
export function sopro(dest, sr, r, em, dur, tipo, freq, q, env, ganho) {
  return somar(dest, sr, vezes(filtro(ruido(sr, dur, r), sr, tipo, freq, q), sr, env), ganho, em);
}
const FORMAS = {
  seno: (p) => Math.sin(2 * Math.PI * p),
  serra: (p) => 2 * (p - Math.floor(p + 0.5)),
  quadrada: (p) => (p - Math.floor(p) < 0.5 ? 1 : -1),
  tri: (p) => 4 * Math.abs(p - Math.floor(p + 0.5)) - 1,
};
export function tom(dest, sr, em, dur, freq, env, ganho = 1, forma = 'seno') {
  const n = Math.ceil(dur * sr), d = Math.round(em * sr), f = FORMAS[forma], varia = typeof freq === 'function';
  let p = 0;
  for (let i = 0; i < n && i + d < dest.length; i++) {
    const t = i / sr;
    p += (varia ? freq(t) : freq) / sr;
    if (i + d >= 0) dest[i + d] += f(p) * env(t) * ganho;
  }
  return dest;
}
// parcial que ressoa e some (seno por recorrência: barato)
export function ressoar(dest, sr, em, f, amp, tau, fase = 0) {
  if (f > sr * 0.45) return;
  const w = 2 * Math.PI * f / sr, k = 2 * Math.cos(w), cai = Math.exp(-1 / (tau * sr));
  const d = Math.round(em * sr), n = Math.min(dest.length - d, Math.ceil(tau * 7 * sr)), sobe = Math.ceil(sr * 0.0006);
  let y1 = Math.sin(fase - w), y2 = Math.sin(fase - 2 * w), a = amp;
  for (let i = 0; i < n; i++) {
    const y = k * y1 - y2;
    y2 = y1; y1 = y;
    dest[d + i] += y * a * (i < sobe ? i / sobe : 1);
    a *= cai;
  }
}
// pancada em metal: parciais fora de harmonia, os agudos morrem antes
const RAZOES = [1, 1.59, 2.14, 2.65, 3.16, 4.06, 5.43, 6.79, 8.21, 9.9];
export function metal(dest, sr, r, em, { base, tau, ganho = 1, quantos = 8, estalo = 0.5, brilho = 0.35, densos = 0 }) {
  // chapa de verdade tem um monte de modos curtos e um chiado de folha vibrando
  for (let i = 0; i < densos; i++) ressoar(dest, sr, em, base * entre(r, 1.2, 14), ganho * entre(r, 0.02, 0.1), tau * entre(r, 0.08, 0.4), r() * 6);
  if (densos) sopro(dest, sr, r, em, tau * 2.5, 'banda', base * entre(r, 4, 6), 1.2, queda(0.001, tau * 0.45), ganho * 0.9);
  for (let i = 0; i < quantos; i++) {
    const f = base * RAZOES[i] * entre(r, 0.93, 1.07), a = ganho * entre(r, 0.35, 1) / (1 + i * brilho), t = tau * entre(r, 0.7, 1.2) / (1 + i * 0.4);
    ressoar(dest, sr, em, f, a * 0.35, t);
    if (i < 4) ressoar(dest, sr, em, f * entre(r, 1.006, 1.02), a * 0.18, t * 0.8); // o batimento da chapa
  }
  if (estalo) sopro(dest, sr, r, em, 0.03, 'alta', base * 3, 0.7, queda(0.0004, 0.004), ganho * estalo);
}
export function saturar(o, k) { const n = Math.tanh(k); for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * k) / n; return o; }
// tira o contínuo, fecha as pontas sem estalo e ajusta o pico
export function acabar(o, sr, pico = 0.9, pontas = true) {
  let x = 0, y = 0, m = 0;
  const k = 1 - 2 * Math.PI * 18 / sr;
  // num laço, o filtro entra já aquecido para a emenda não dar degrau
  if (!pontas) for (let i = 0; i < o.length; i++) { y = o[i] - x + k * y; x = o[i]; }
  for (let i = 0; i < o.length; i++) { const v = Number.isFinite(o[i]) ? o[i] : 0; y = v - x + k * y; x = v; o[i] = y; }
  if (pontas) {
    const a = Math.min(o.length, Math.round(sr * 0.0008)), b = Math.min(o.length, Math.round(sr * Math.min(0.06, o.length / sr / 5)));
    for (let i = 0; i < a; i++) o[i] *= i / a;
    for (let i = 0; i < b; i++) o[o.length - 1 - i] *= i / b;
  }
  for (let i = 0; i < o.length; i++) m = Math.max(m, Math.abs(o[i]));
  if (m > 0) for (let i = 0; i < o.length; i++) o[i] *= pico / m;
  return o;
}
// filtra um sinal que se repete: passa duas voltas e fica com a segunda
export function emLaco(o, f) { const z = new Float32Array(o.length * 2); z.set(o); z.set(o, o.length); f(z); o.set(z.subarray(o.length)); return o; }
// faz um laço sem emenda: o rabo se cruza com o começo
export function laco(o, sr, cruza = 0.25) {
  const c = Math.min(Math.round(cruza * sr), o.length >> 1), n = o.length - c, s = o.slice(0, n);
  for (let i = 0; i < c; i++) { const t = i / c; s[i] = o[i] * Math.sin(t * Math.PI / 2) + o[n + i] * Math.cos(t * Math.PI / 2); }
  return s;
}
export function fazerLaco(o, sr, pico = 0.8, cruza = 0.25) {
  // o filtro de contínuo roda antes de cruzar, para a emenda não dar degrau
  acabar(o, sr, pico, false);
  return laco(o, sr, cruza);
}
