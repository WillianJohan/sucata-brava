// Transforma os pontos de uma prova em chão: fitas amostradas, alturas, distância da parede e o que fica na pista.
import { criarSorteio, ruido } from './aleatorio.js';
import { criarArena } from './arena.js';
import { pistaPorId } from './dados/pistas.js';

export const CELA = 4;
const ALCANCE = 34; // até onde uma fita marca as celas em volta
const MARGEM = 84;
const RAMPA = 26; // metros de subida antes do abismo
const FUNDO = 18;
const SECO = -1000; // nível de onde não há líquido
const LEITO = 2.6; // quanto o fundo fica abaixo do espelho d'água
const MARGEM_RIO = 34; // metros em que a pista desce até o líquido
// quanto a parede sobe e em quantos metros, por bioma
const RELEVO = { deserto: { base: 9, varia: 34, sobe: 11, onda: 0.7 }, floresta: { base: 6, varia: 14, sobe: 14, onda: 0.9 }, caverna: { base: 44, varia: 10, sobe: 11, onda: 0.6 } };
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
  if (!prontas.has(id)) prontas.set(id, (pistaPorId(id).arena ? criarArena : montar)(pistaPorId(id)));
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
  const rios = dados.rios.map((r) => ({ ...r, liquido: r.tipo === 'lava' ? 2 : 1 }));
  const rioEm = (k, m) => rios.find((r) => r.fita === k && m > r.de - MARGEM_RIO && m < r.ate + MARGEM_RIO);
  // altura da pista na fita: a base, mais a rampa, o buraco e o leito do rio
  function alturaNaFita(k, m, y) {
    const rio = rioEm(k, m);
    if (rio) { const t = liso(Math.min(m - rio.de + MARGEM_RIO, rio.ate + MARGEM_RIO - m) / MARGEM_RIO); return y + (rio.y - LEITO - y) * t; }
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
  const nivel = new Float32Array(total).fill(SECO), liquido = new Uint8Array(total);
  const maiorMeia = Math.max(...fitas.flatMap((f) => f.larga));

  fitas.forEach((f, k) => {
    const dist = new Map(); // cela -> [distância², amostra], só desta fita
    const r = Math.ceil((maiorMeia + ALCANCE) / CELA);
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
      if (b < menor[c]) {
        menor[c] = b; perto[c] = k * 65536 + i;
        const rio = rioEm(k, m);
        nivel[c] = rio ? rio.y : SECO; liquido[c] = rio ? rio.liquido : 0;
      }
    }
  });
  // fora da pista: paredões e dunas; onde nada marcou, a altura vem das vizinhas já prontas
  const base = new Float32Array(total);
  const relevo = RELEVO[dados.bioma];
  const tetos = dados.bioma === 'caverna' ? new Float32Array(total) : null;
  let soma = 0, marcadas = 0;
  for (let c = 0; c < total; c++) if (pesos[c]) { base[c] = altura[c] / pesos[c]; soma += base[c]; marcadas++; }
  const media = soma / marcadas;
  for (let c = 0; c < total; c++) {
    const x = x0 + (c % nx) * CELA, z = z0 + Math.floor(c / nx) * CELA;
    const b = borda[c];
    const y = pesos[c] ? base[c] : media;
    const alto = relevo.base + relevo.varia * ruido(x / 120 + 40, z / 120 + 9) ** 1.6;
    const parede = liso(b / relevo.sobe) * alto * (0.75 + 0.5 * ruido(x / 17, z / 17));
    const duna = 7 * ruido(x / 60, z / 60) * liso((b - 8) / 24);
    altura[c] = y + (b > 0 ? parede + duna : relevo.onda * ruido(x / 26, z / 26) * (liquido[c] ? 0.3 : 1));
    // o teto da caverna desce perto da parede e fecha com ela
    if (tetos) tetos[c] = y + 25 + 16 * ruido(x / 70 + 7, z / 70 + 3) + 3 * ruido(x / 11, z / 11) - 9 * liso((b + 14) / 18);
  }

  const { largada, meta } = fechada ? { largada: 0, meta: 0 } : { largada: 90, meta: principal.comprimento - 150 };
  const p = {
    dados, fechada, voltas: dados.voltas, fitas, abismos, x0, z0, nx, nz, altura, borda, perto, nivel, liquido, tetos, rios, largada, meta,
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
  const cela = (x, z) => Math.min(nz - 1, Math.max(0, Math.round((z - z0) / CELA))) * nx + Math.min(nx - 1, Math.max(0, Math.round((x - x0) / CELA)));
  p.teto = tetos ? (x, z) => mistura(tetos, x, z) : () => Infinity;
  // onde a nave se apoia: o chão, ou o espelho do líquido que o cobre
  p.superficie = (x, z) => Math.max(mistura(altura, x, z), nivel[cela(x, z)]);
  p.liquidoEm = (x, z) => { const c = cela(x, z); return liquido[c] && nivel[c] > mistura(altura, x, z) ? liquido[c] : 0; };
  p.normal = (x, z, s) => {
    const dx = (p.superficie(x + 3, z) - p.superficie(x - 3, z)) / 6, dz = (p.superficie(x, z + 3) - p.superficie(x, z - 3)) / 6;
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

// turbos, caixas, oficinas e obstáculos: sorteados com semente fixa, sempre os mesmos em cada prova.
// Muro e viga saem de uma parede e deixam passagem livre do outro lado: a altura é atalho, nunca obrigação.
const PASSAGEM = 18;
function mobiliar(p) {
  const sorte = criarSorteio(p.dados.id.length * 7919 + 5);
  const turbos = [], caixas = [], oficinas = [], obstaculos = [];
  const por = (lista, k, m, lado, extra) => {
    const q = p.ponto(k, m, lado);
    const o = { id: lista.length, x: q.x, z: q.z, y: p.superficie(q.x, q.z), dx: q.dx, dz: q.dz, fita: k, m, lado, ...extra };
    lista.push(o);
    return o;
  };
  const sinal = () => (sorte() < 0.5 ? -1 : 1);
  const meia = (k, m) => p.ponto(k, m).larga;
  const fileira = (k, m) => { const l = meia(k, m), n = l > 22 ? 4 : 2; for (let i = 0; i < n; i++) por(caixas, k, m, ((i + 0.5) / n - 0.5) * l * 1.3, { alt: 2.6, bau: caixas.length % 7 === 3 }); };
  const barris = (k, m, lado) => { for (let i = -1; i < 2; i++) { const o = por(obstaculos, k, m + i * 3, lado + i * 3.4, { tipo: 'barril', forma: 'cilindro', raio: 1.2 }); o.y0 = o.y; o.y1 = o.y + 2; } };
  const pilar = (k, m, raio) => {
    const l = meia(k, m);
    // ou sobra passagem dos dois lados, ou encosta na parede
    const folga = 2 * l - 2 * raio - 2 * PASSAGEM;
    const lado = folga > 0 && sorte() < 0.75 ? (sorte() - 0.5) * folga : sinal() * (l - raio * 0.4);
    const o = por(obstaculos, k, m, lado, { tipo: 'pilar', forma: 'cilindro', raio });
    o.y0 = p.chao(o.x, o.z) - 4; o.y1 = o.y + 44;
  };
  // caixa presa a uma parede; `s` diz qual
  const deParede = (tipo, k, m, comp, y0, y1, vao) => {
    const l = meia(k, m), s = sinal();
    const larga = 2 * l + 5 - vao;
    const o = por(obstaculos, k, m, s * (l + 5 - larga / 2), { tipo, forma: 'caixa', meioComp: comp / 2, meioLarg: larga / 2 });
    o.y = p.superficie(p.ponto(k, m, 0).x, p.ponto(k, m, 0).z);
    o.y0 = o.y + y0; o.y1 = o.y + y1;
    return o;
  };
  const muro = (k, m) => {
    const o = deParede('muro', k, m, 3.6, -4, 3.9, (k ? 16 + sorte() * 3 : 24 + sorte() * 6));
    const q = por(caixas, k, m, o.lado - Math.sign(o.lado) * (o.meioLarg - 7), { alt: 7.6 }); // o prêmio de quem passa por cima
    q.y = o.y;
  };
  const viga = (k, m) => deParede('viga', k, m, 2.6, 3.1, 5.7, (k ? 16 + sorte() * 3 : 24 + sorte() * 6));
  const estalactite = (k, m) => {
    const l = meia(k, m);
    for (const s of [-0.45, 0.35]) { const o = por(obstaculos, k, m + s * 40, l * s + (sorte() - 0.5) * 8, { tipo: 'estalactite', forma: 'cilindro', raio: 1.9 }); o.y0 = o.y + 5.6; o.y1 = p.teto(o.x, o.z) + 3; }
  };
  const roda = { deserto: ['muro', 'pilar', 'viga', 'pilar'], floresta: ['pilar', 'muro', 'pilar', 'viga'], caverna: ['estalactite', 'muro', 'pilar', 'viga'] }[p.dados.bioma];
  const fazer = { muro, viga, estalactite, pilar: (k, m) => pilar(k, m, k ? 2 : 2 + sorte() * 0.6) };
  const pertoDaBoca = (m, antes = 60, depois = 95) => p.fitas.some((f, k) => k && [f.sai, f.volta].some((b) => m > b - antes && m < b + depois));
  const inicio = p.largada + 190, fim = p.fechada ? p.comprimento - 80 : p.meta - 60;
  let n = 0;
  for (let m = inicio; m < fim; m += 72) {
    const vez = n++;
    if (vez % 2 === 0) { if (!pertoDaBoca(m)) fazer[roda[(vez / 2) % roda.length]](0, m); continue; }
    if (pertoDaBoca(m, 20, 20)) continue;
    const l = meia(0, m), lado = sinal() * l * (0.2 + sorte() * 0.35), k = (vez >> 1) % 4;
    if (k === 0 || k === 2) fileira(0, m);
    else if (k === 1) por(turbos, 0, m, lado);
    else if (sorte() < 0.6) barris(0, m, lado); else por(turbos, 0, m, lado);
  }
  const pontosOficina = p.fechada ? [0.47, 0.93] : [0.24, 0.5, 0.75];
  for (const t of pontosOficina) {
    let m = p.comprimento * t;
    while (pertoDaBoca(m) || p.liquidoEm(p.ponto(0, m).x, p.ponto(0, m).z) || obstaculos.some((o) => !o.fita && Math.abs(o.m - m) < 22)) m += 12;
    por(oficinas, 0, m, 0, { larga: meia(0, m) });
  }
  for (let k = 1; k < p.fitas.length; k++) {
    const f = p.fitas[k];
    const a = p.abismos.find((b) => b.fita === k);
    if (a) por(turbos, k, a.em - 60, 0);
    let v = k;
    for (let m = 120; m < f.comprimento - 110; m += 104) {
      if (a && m > a.em - 100 && m < a.fim + 70) continue;
      const tipo = ['pilar', 'viga', 'muro'][v++ % 3];
      fazer[tipo](k, m);
      if (m + 52 < f.comprimento - 90 && v % 2) por(turbos, k, m + 52, 0);
    }
    fileira(k, a ? a.fim + 90 : f.comprimento * 0.5 + 30);
  }
  return { turbos, caixas, oficinas, obstaculos, pulos: [] };
}
