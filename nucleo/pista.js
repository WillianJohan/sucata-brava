// Transforma os pontos de uma prova em chão: fitas amostradas, alturas, distância da parede e o que fica na pista.
import { criarSorteio, ruido } from './aleatorio.js';
import { pistaPorId } from './dados/pistas.js';

export const CELA = 4;
const ALCANCE = 34; // até onde uma fita marca as celas em volta
const MARGEM = 84;
const RAMPA = 26; // metros de subida antes do abismo
const FUNDO = 18;
const liso = (t) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };

const curva = (p0, p1, p2, p3, t, k) => {
  const a = p0[k], b = p1[k], c = p2[k], d = p3[k];
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
};

// passa uma curva pelos pontos e devolve amostras a cada ~3 m; `dentro` é o trecho que vale
function amostrar(pontos, fechada, de, ate) {
  const n = pontos.length;
  const p = (i) => (fechada ? pontos[(i + n) % n] : pontos[Math.min(n - 1, Math.max(0, i))]);
  const bruto = [];
  for (let i = de; i < ate; i++) {
    for (let k = 0; k < 60; k++) bruto.push([0, 1, 2, 3].map((e) => curva(p(i - 1), p(i), p(i + 1), p(i + 2), k / 60, e)));
  }
  bruto.push([...p(ate)]);
  let total = 0;
  const metros = [0];
  for (let i = 1; i < bruto.length; i++) metros.push((total += Math.hypot(bruto[i][0] - bruto[i - 1][0], bruto[i][1] - bruto[i - 1][1])));
  const quantas = Math.round(total / 3);
  const passo = total / quantas;
  const f = { n: quantas + 1, passo, comprimento: total, x: [], z: [], y: [], larga: [], dx: [], dz: [] };
  for (let i = 0, j = 0; i <= quantas; i++) {
    const m = i * passo;
    while (j < metros.length - 2 && metros[j + 1] < m) j++;
    const t = Math.min(1, (m - metros[j]) / (metros[j + 1] - metros[j] || 1));
    const [x, z, y, l] = [0, 1, 2, 3].map((e) => bruto[j][e] + (bruto[j + 1][e] - bruto[j][e]) * t);
    f.x.push(x); f.z.push(z); f.y.push(y); f.larga.push(l);
  }
  for (let i = 0; i <= quantas; i++) {
    const a = i ? i - 1 : fechada ? quantas - 1 : 0;
    const b = i < quantas ? i + 1 : fechada ? 1 : quantas;
    const dx = f.x[b] - f.x[a], dz = f.z[b] - f.z[a], h = Math.hypot(dx, dz);
    f.dx.push(dx / h); f.dz.push(dz / h);
  }
  return f;
}

const prontas = new Map();
export function criarPista(id) {
  if (!prontas.has(id)) prontas.set(id, montar(pistaPorId(id)));
  return prontas.get(id);
}

function montar(dados) {
  const { pontos, fechada } = dados;
  const principal = amostrar(pontos, fechada, 0, fechada ? pontos.length : pontos.length - 1);
  const fitas = [principal];
  // metros da principal em que fica cada ponto de controle
  const emDoPonto = (i) => {
    let melhor = 0, d = Infinity;
    for (let k = 0; k < principal.n; k++) { const e = Math.hypot(principal.x[k] - pontos[i][0], principal.z[k] - pontos[i][1]); if (e < d) { d = e; melhor = k; } }
    return melhor * principal.passo;
  };
  for (const v of dados.desvios) {
    const lista = [pontos[v.de - 1], pontos[v.de], ...v.pontos, pontos[v.ate], pontos[(v.ate + 1) % pontos.length]];
    const f = amostrar(lista, false, 1, lista.length - 2);
    f.sai = emDoPonto(v.de); f.volta = emDoPonto(v.ate); f.nome = v.nome;
    { const i = Math.min(principal.n - 1, Math.round((f.sai + 90) / principal.passo)), k = Math.round(90 / f.passo); f.lado = Math.sign(-(f.x[k] - principal.x[i]) * principal.dz[i] + (f.z[k] - principal.z[i]) * principal.dx[i]); } // de que lado ele sai
    fitas.push(f);
  }
  const abismos = dados.abismos.map((a) => ({ ...a, fim: a.em + a.comprido }));
  const abismoEm = (fita, m, folga = 0) => abismos.find((a) => a.fita === fita && m > a.em - folga && m < a.fim + folga);
  // altura da pista na fita: a base, mais a rampa e o buraco
  function alturaNaFita(k, m, y) {
    for (const a of abismos) {
      if (a.fita !== k) continue;
      if (m >= a.em && m <= a.fim) return y - FUNDO;
      if (m > a.em - RAMPA && m < a.em) return y + 3.6 * ((m - a.em + RAMPA) / RAMPA) ** 2;
    }
    return y;
  }

  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const f of fitas) for (let i = 0; i < f.n; i++) { x0 = Math.min(x0, f.x[i]); x1 = Math.max(x1, f.x[i]); z0 = Math.min(z0, f.z[i]); z1 = Math.max(z1, f.z[i]); }
  x0 = Math.floor((x0 - MARGEM) / CELA) * CELA; z0 = Math.floor((z0 - MARGEM) / CELA) * CELA;
  const nx = Math.ceil((x1 + MARGEM - x0) / CELA) + 1;
  const nz = Math.ceil((z1 + MARGEM - z0) / CELA) + 1;
  const total = nx * nz;
  const borda = new Float32Array(total).fill(ALCANCE);
  const altura = new Float32Array(total);
  const perto = new Int32Array(total).fill(-1); // fita * 65536 + amostra mais próxima
  const pesos = new Float32Array(total);
  const menor = new Float32Array(total).fill(Infinity);

  fitas.forEach((f, k) => {
    const dist = new Map(); // cela -> [distância², amostra], só desta fita
    const r = Math.ceil((22 + ALCANCE) / CELA);
    for (let i = 0; i < f.n; i++) {
      const ci = Math.round((f.x[i] - x0) / CELA), ck = Math.round((f.z[i] - z0) / CELA);
      for (let b = Math.max(0, ck - r); b <= Math.min(nz - 1, ck + r); b++) for (let a = Math.max(0, ci - r); a <= Math.min(nx - 1, ci + r); a++) {
        const d = (x0 + a * CELA - f.x[i]) ** 2 + (z0 + b * CELA - f.z[i]) ** 2;
        const c = b * nx + a;
        const v = dist.get(c);
        if (!v) dist.set(c, [d, i]); else if (d < v[0]) { v[0] = d; v[1] = i; }
      }
    }
    for (const [c, [, i]] of dist) {
      const px = x0 + (c % nx) * CELA - f.x[i], pz = z0 + Math.floor(c / nx) * CELA - f.z[i];
      const ao = Math.max(-f.passo, Math.min(f.passo, px * f.dx[i] + pz * f.dz[i]));
      const d = Math.hypot(px - f.dx[i] * ao, pz - f.dz[i] * ao);
      const m = Math.min(f.comprimento, Math.max(0, i * f.passo + ao));
      const outro = Math.min(f.n - 1, Math.max(0, i + Math.sign(ao)));
      const t = Math.abs(ao) / f.passo;
      const y = f.y[i] + (f.y[outro] - f.y[i]) * t;
      const b = d - (f.larga[i] + (f.larga[outro] - f.larga[i]) * t);
      const w = 1 / (Math.max(0, b) + 0.6) ** 2;
      altura[c] += alturaNaFita(k, m, y) * w; pesos[c] += w;
      borda[c] = Math.min(borda[c], b);
      if (b < menor[c]) { menor[c] = b; perto[c] = k * 65536 + i; }
    }
  });
  // fora da pista: paredões e dunas; onde nada marcou, a altura vem das vizinhas já prontas
  const base = new Float32Array(total);
  let soma = 0, marcadas = 0;
  for (let c = 0; c < total; c++) if (pesos[c]) { base[c] = altura[c] / pesos[c]; soma += base[c]; marcadas++; }
  const media = soma / marcadas;
  for (let c = 0; c < total; c++) {
    const x = x0 + (c % nx) * CELA, z = z0 + Math.floor(c / nx) * CELA;
    const b = borda[c];
    const y = pesos[c] ? base[c] : media;
    const alto = 5 + 24 * ruido(x / 120 + 40, z / 120 + 9) ** 1.6;
    const parede = liso(b / 11) * alto * (0.8 + 0.4 * ruido(x / 17, z / 17));
    const duna = 7 * ruido(x / 60, z / 60) * liso((b - 8) / 24);
    altura[c] = y + (b > 0 ? parede + duna : 0.35 * ruido(x / 13, z / 13));
  }

  const { largada, meta } = fechada ? { largada: 0, meta: 0 } : { largada: 90, meta: principal.comprimento - 150 };
  const p = {
    dados, fechada, voltas: dados.voltas, fitas, abismos, x0, z0, nx, nz, altura, borda, perto, largada, meta,
    comprimento: principal.comprimento,
    percurso: fechada ? principal.comprimento * dados.voltas : meta - largada,
    abismoEm,
  };
  const mistura = (grade, x, z) => {
    const u = Math.min(nx - 1.001, Math.max(0, (x - x0) / CELA)), v = Math.min(nz - 1.001, Math.max(0, (z - z0) / CELA));
    const i = u | 0, k = v | 0, a = u - i, b = v - k, c = k * nx + i;
    return (grade[c] * (1 - a) + grade[c + 1] * a) * (1 - b) + (grade[c + nx] * (1 - a) + grade[c + nx + 1] * a) * b;
  };
  p.chao = (x, z) => mistura(altura, x, z);
  p.parede = (x, z) => mistura(borda, x, z); // negativo dentro da pista
  p.normal = (x, z, s) => {
    const dx = (p.chao(x + 2, z) - p.chao(x - 2, z)) / 4, dz = (p.chao(x, z + 2) - p.chao(x, z - 2)) / 4;
    const h = Math.hypot(dx, 1, dz);
    s[0] = -dx / h; s[1] = 1 / h; s[2] = -dz / h;
    return s;
  };
  // metros na principal equivalentes a `m` metros da fita
  p.progresso = (k, m) => (k ? fitas[k].sai + (fitas[k].volta - fitas[k].sai) * (m / fitas[k].comprimento) : m);
  // onde um ponto está na pista
  p.localizar = (x, z, s = {}) => {
    const a = Math.min(nx - 1, Math.max(0, Math.round((x - x0) / CELA))), b = Math.min(nz - 1, Math.max(0, Math.round((z - z0) / CELA)));
    const marca = perto[b * nx + a];
    const k = marca < 0 ? s.fita ?? 0 : marca >> 16;
    const f = fitas[k];
    let i = marca < 0 ? s.amostra ?? 0 : marca & 65535;
    let melhor = Infinity;
    for (let e = Math.max(0, i - 3), fim = Math.min(f.n - 1, i + 3); e <= fim; e++) { const d = (x - f.x[e]) ** 2 + (z - f.z[e]) ** 2; if (d < melhor) { melhor = d; i = e; } }
    const px = x - f.x[i], pz = z - f.z[i];
    s.fita = k; s.amostra = i; s.dx = f.dx[i]; s.dz = f.dz[i];
    s.m = Math.min(f.comprimento, Math.max(0, i * f.passo + px * s.dx + pz * s.dz));
    s.lado = -px * s.dz + pz * s.dx; // positivo = à direita
    s.larga = f.larga[i];
    s.prog = p.progresso(k, s.m);
    return s;
  };
  p.ponto = (k, m, lado = 0, s = {}) => {
    const f = fitas[k];
    if (!k && fechada) m = ((m % f.comprimento) + f.comprimento) % f.comprimento;
    const u = Math.min(f.n - 1.001, Math.max(0, m / f.passo)), i = u | 0, t = u - i;
    s.dx = f.dx[i] + (f.dx[i + 1] - f.dx[i]) * t; s.dz = f.dz[i] + (f.dz[i + 1] - f.dz[i]) * t;
    const h = Math.hypot(s.dx, s.dz); s.dx /= h; s.dz /= h;
    s.x = f.x[i] + (f.x[i + 1] - f.x[i]) * t - s.dz * lado; s.z = f.z[i] + (f.z[i + 1] - f.z[i]) * t + s.dx * lado;
    s.larga = f.larga[i]; s.fita = k; s.m = m;
    return s;
  };
  // `frente` metros adiante, entrando nos desvios que `rota` escolheu
  p.adiante = (k, m, frente, rota, s) => {
    if (k) {
      const f = fitas[k];
      if (m + frente <= f.comprimento) return p.ponto(k, m + frente, 0, s);
      return p.ponto(0, f.volta + m + frente - f.comprimento, 0, s);
    }
    for (let i = 1; i < fitas.length; i++) {
      if (!rota[i]) continue;
      const passou = m + frente - fitas[i].sai;
      if (passou > 0 && m <= fitas[i].sai + 12) return p.ponto(i, passou, 0, s);
    }
    return p.ponto(0, m + frente, 0, s);
  };
  Object.assign(p, mobiliar(p));
  return p;
}

// turbos, caixas, oficinas, pilares e barris: sorteados com semente fixa, sempre os mesmos em cada prova
function mobiliar(p) {
  const sorte = criarSorteio(p.dados.id.length * 7919 + 5);
  const turbos = [], caixas = [], oficinas = [], obstaculos = [];
  const por = (lista, k, m, lado, extra) => {
    const q = p.ponto(k, m, lado);
    lista.push({ id: lista.length, x: q.x, z: q.z, y: p.chao(q.x, q.z), dx: q.dx, dz: q.dz, fita: k, m, lado, ...extra });
  };
  const fileira = (k, m) => { const l = p.ponto(k, m).larga; const n = l > 15 ? 4 : 2; for (let i = 0; i < n; i++) por(caixas, k, m, ((i + 0.5) / n - 0.5) * l * 1.35); };
  const noDesvio = (m) => p.fitas.some((f, k) => k && m > f.sai - 30 && m < f.volta + 30);
  const pertoDaBoca = (m) => p.fitas.some((f, k) => k && (Math.abs(m - f.sai) < 70 || Math.abs(m - f.volta) < 70));
  const inicio = p.largada + 170, fim = p.fechada ? p.comprimento - 90 : p.meta - 60;
  let n = 0;
  for (let m = inicio; m < fim; m += 95) {
    if (pertoDaBoca(m)) continue;
    const vez = n++ % 6;
    const l = p.ponto(0, m).larga;
    const lado = (sorte() < 0.5 ? -1 : 1) * l * (0.25 + sorte() * 0.3);
    if (vez === 0 || vez === 3) fileira(0, m);
    else if (vez === 1) { por(turbos, 0, m, lado); if (noDesvio(m)) por(turbos, 0, m + 45, -lado * 0.5); }
    else if (vez === 2) { por(obstaculos, 0, m, lado, { tipo: 'pilar', raio: 2.4 }); if (!noDesvio(m)) por(obstaculos, 0, m + 34, -lado * 0.8, { tipo: 'pilar', raio: 2 }); }
    else if (vez === 4) { for (let i = -1; i < 2; i++) por(obstaculos, 0, m + i * 3, lado + i * 3.4, { tipo: 'barril', raio: 1.2 }); }
    else if (noDesvio(m)) por(turbos, 0, m, lado);
    else por(obstaculos, 0, m, 0, { tipo: 'pilar', raio: 2.6 });
  }
  const pontosOficina = p.fechada ? [0.47, 0.93] : [0.24, 0.5, 0.75];
  for (const t of pontosOficina) {
    let m = p.comprimento * t;
    while (pertoDaBoca(m)) m += 20;
    por(oficinas, 0, m, 0, { larga: p.ponto(0, m).larga });
  }
  for (let k = 1; k < p.fitas.length; k++) {
    const f = p.fitas[k];
    const a = p.abismos.find((b) => b.fita === k);
    if (a) { por(turbos, k, a.em - 60, 0); }
    let v = 0;
    for (let m = 135; m < f.comprimento - 130; m += 62) {
      if (a && m > a.em - 95 && m < a.fim + 70) continue;
      const lado = (v % 2 ? -1 : 1) * p.ponto(k, m).larga * 0.42;
      if (v++ % 3 === 1) por(obstaculos, k, m, lado, { tipo: 'barril', raio: 1.2 }); else por(obstaculos, k, m, lado, { tipo: 'pilar', raio: 1.8 });
    }
    fileira(k, a ? a.fim + 75 : f.comprimento * 0.5);
  }
  return { turbos, caixas, oficinas, obstaculos };
}
