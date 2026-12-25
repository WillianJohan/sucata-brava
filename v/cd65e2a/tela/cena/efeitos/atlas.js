// Atlas 4×4 das partículas, desenhado por conta: r = detalhe (claro e escuro dentro da forma), a = cobertura.
import { THREE } from '../base.js';

export const Q = { fumaca: 0, fumaca2: 1, fiapo: 2, poeira: 3, graos: 4, fogo: 5, fogo2: 6, clarao: 7, risco: 8, folha: 9, respingo: 10, brasa: 11, anel: 12, vapor: 13, halo: 14, lasca: 15 };
const L = 128;

const semente = (x, y, s) => { const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); };
function ruido(x, y, s) {
  const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
  return (semente(i, j, s) * (1 - u) + semente(i + 1, j, s) * u) * (1 - v) + (semente(i, j + 1, s) * (1 - u) + semente(i + 1, j + 1, s) * u) * v;
}
const fbm = (x, y, s, o = 4) => { let t = 0, a = 0.5; for (let k = 0; k < o; k++) { t += a * ruido(x, y, s + k); x *= 2.1; y *= 2.1; a *= 0.5; } return t / (1 - 0.5 ** o); };
const sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const liso = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// nuvem de borda rasgada: o ruído entorta o raio e fura o miolo
function nuvem(x, y, s, escala, rasgo, furo) {
  const wx = x + (fbm(x * 2 + 5, y * 2, s + 9) - 0.5) * rasgo, wy = y + (fbm(x * 2, y * 2 + 5, s + 17) - 0.5) * rasgo;
  const r = Math.hypot(wx, wy), n = fbm(wx * escala + 3, wy * escala + 3, s, 5);
  const a = sat((1 - r) * 1.7 - (1 - n) * furo) * liso(1, 0.55, Math.hypot(x, y));
  return [sat(0.55 + (n - 0.5) * 1.5 - y * 0.12), a];
}

// manchas soltas, para areia e respingo
function pontos(x, y, s, quantos, raio, alonga = 1) {
  let a = 0;
  for (let k = 0; k < quantos; k++) {
    const d = Math.sqrt(semente(k, 1, s)) * 0.85, ang = semente(k, 2, s) * 6.283, r = raio * (0.3 + semente(k, 3, s) ** 2);
    const dx = x - Math.cos(ang) * d, dy = y - Math.sin(ang) * d;
    const u = dx * Math.cos(ang) + dy * Math.sin(ang), v = -dx * Math.sin(ang) + dy * Math.cos(ang);
    a = Math.max(a, sat(1.6 - Math.hypot(u / alonga, v) / r * 1.6) * (0.5 + 0.5 * semente(k, 4, s)));
  }
  return a;
}

const FORMAS = [
  (x, y) => nuvem(x, y, 1, 2.6, 0.55, 0.85),
  (x, y) => nuvem(x, y, 31, 3.4, 0.7, 1.05),
  (x, y) => { const [c, a] = nuvem(x, y * 1.25, 57, 3, 1.1, 1.25); return [c, a * 0.9]; },
  (x, y) => { const [c, a] = nuvem(x, y, 71, 3.2, 0.8, 0.8); const g = ruido(x * 26, y * 26, 5); return [sat(c + (g - 0.5) * 0.7), a * (0.72 + 0.55 * g)]; },
  (x, y) => [0.8, pontos(x, y, 83, 90, 0.035)],
  (x, y) => { const [, a] = nuvem(x, y, 91, 3.1, 0.75, 0.9); const n = fbm(x * 4 + 9, y * 4, 97, 4); return [sat((n - 0.3) * 2.2 + (1 - Math.hypot(x, y)) * 0.5), a]; },
  (x, y) => { const [, a] = nuvem(x, y, 113, 3.6, 0.9, 1); const n = fbm(x * 5, y * 5 + 4, 119, 4); return [sat((n - 0.34) * 2.4 + (1 - Math.hypot(x, y)) * 0.4), a]; },
  // clarão: miolo duro e línguas irregulares, sem pontas regulares
  (x, y) => { const r = Math.hypot(x, y), g = Math.atan2(y, x), n = fbm(Math.cos(g) * 3.5 + 7, Math.sin(g) * 3.5 + 7, 131, 4); return [1, sat(Math.exp(-r * r * 14) + sat(1 - r / (0.25 + n * 0.85)) * 0.9 * fbm(x * 6, y * 6, 137))]; },
  (x, y) => [1, Math.exp(-y * y * 18) * liso(1, 0.2, Math.abs(x)) * (0.55 + 0.45 * liso(-1, 1, x))],
  // folha: ponta nos dois lados, nervura no meio
  (x, y) => { const u = x * 0.8 + y * 0.6, v = -x * 0.6 + y * 0.8, meia = 0.42 * Math.max(0, 1 - (u / 0.88) ** 2) * (1 - 0.25 * u); return [sat(0.75 - 0.4 * liso(0.05, 0, Math.abs(v)) + (fbm(x * 7, y * 7, 141) - 0.5) * 0.9 + v * 0.4), liso(0, 0.05, meia - Math.abs(v))]; },
  (x, y) => [1, sat(pontos(x, y, 151, 26, 0.09, 2.2) + pontos(x, y, 157, 40, 0.04))],
  (x, y) => { const r = Math.hypot(x, y * 1.15); return [1, sat(Math.exp(-r * r * 26) + 0.3 * Math.exp(-r * r * 6))]; },
  (x, y) => { const r = Math.hypot(x, y), g = Math.atan2(y, x), n = fbm(Math.cos(g) * 5 + 3, Math.sin(g) * 5 + 3, 163); return [1, Math.exp(-(((r - 0.78 - (n - 0.5) * 0.1) / 0.07) ** 2)) * (0.45 + 0.7 * n) + 0.12 * liso(0.45, 0.78, r) * liso(0.82, 0.78, r)]; },
  (x, y) => { const n = fbm(x * 2.5 + 2, y * 7, 173, 4); return [0.9, sat((1 - Math.hypot(x, y * 1.6)) * 1.4) * sat((n - 0.25) * 1.8)]; },
  (x, y) => { const r2 = x * x + y * y; return [1, Math.exp(-r2 * 5) * liso(1, 0.5, Math.sqrt(r2))]; },
  // lasca de metal ou pedra: polígono torto
  (x, y) => { let d = -1; for (let k = 0; k < 5; k++) { const g = k * 1.2566 + semente(k, 1, 181) * 0.7; d = Math.max(d, x * Math.cos(g) + y * Math.sin(g) - 0.28 - semente(k, 2, 181) * 0.4); } return [sat(0.6 + x * 0.6 + (ruido(x * 9, y * 9, 3) - 0.5) * 0.5), liso(0.03, -0.03, d)]; },
];

let pronta = null;
export function atlas() {
  if (pronta) return pronta;
  const lado = L * 4, dados = new Uint8Array(lado * lado * 4);
  FORMAS.forEach((forma, q) => {
    const x0 = (q % 4) * L, y0 = (q >> 2) * L;
    for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
      const x = (i + 0.5) / L * 2 - 1, y = (j + 0.5) / L * 2 - 1;
      const [c, a] = forma(x, y);
      // margem limpa para os níveis pequenos não vazarem no vizinho
      const k = ((y0 + j) * lado + x0 + i) * 4;
      dados[k] = dados[k + 1] = dados[k + 2] = c * 255; dados[k + 3] = sat(a) * liso(1, 0.93, Math.max(Math.abs(x), Math.abs(y))) * 255;
    }
  });
  pronta = new THREE.DataTexture(dados, lado, lado, THREE.RGBAFormat);
  pronta.generateMipmaps = true;
  pronta.minFilter = THREE.LinearMipmapLinearFilter; pronta.magFilter = THREE.LinearFilter;
  pronta.needsUpdate = true;
  return pronta;
}
