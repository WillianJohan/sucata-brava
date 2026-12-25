// O mundo aberto: uma ilha de entulho sem pista. Entrega a mesma interface de `criarPista` (chao, parede, superficie, teto...),
// então voo, tiros e batidas não sabem a diferença. Eixos: x para leste, z para o sul; o centro é (0, 0).
import { criarSorteio, ruido } from './aleatorio.js';
import { CELA } from './pista.js';

const liso = (t) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };
const LIVRE = 999; // altura do teto onde não há teto
const doSegmento = (x, z, ax, az, bx, bz) => {
  const dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(ax + dx * t - x, az + dz * t - z);
};

export function criarArena(dados) {
  const { mar, vulcao, montanha, roupas, morros } = dados;
  const lado = Math.ceil((mar.fim + 40) / CELA) * 2 + 1, nx = lado, nz = lado, x0 = -((lado - 1) / 2) * CELA, z0 = x0, total = nx * nz;
  const altura = new Float32Array(total), borda = new Float32Array(total), nivel = new Float32Array(total).fill(-1000), liquido = new Uint8Array(total);
  const tetos = new Float32Array(total).fill(LIVRE), monte = new Float32Array(total).fill(-1000), perto = new Int32Array(total).fill(-1);

  // quanto falta para o meio do túnel mais próximo, em metros; negativo = dentro
  const noTunel = (x, z) => {
    let d = Infinity;
    for (const s of montanha.saloes) d = Math.min(d, Math.hypot(x - s.x, z - s.z) - s.raio);
    for (const { pontos: q, meia } of montanha.tuneis) for (let i = 1; i < q.length; i++) d = Math.min(d, doSegmento(x, z, q[i - 1][0], q[i - 1][1], q[i][0], q[i][1]) - meia);
    return d;
  };
  for (let c = 0; c < total; c++) {
    const x = x0 + (c % nx) * CELA, z = z0 + Math.floor(c / nx) * CELA, r = Math.hypot(x, z), a = Math.atan2(z, x);
    // a costa é recortada: cabos e enseadas
    const costa = mar.costa + 26 * Math.sin(a * 3 + 0.6) + 18 * Math.sin(a * 5 + 2.1) + 14 * (ruido(x / 60 + 9, z / 60) - 0.5);
    let y = 1.5 + 7 * liso((costa - r) / 70) + (ruido(x / 95 + 20, z / 95) - 0.5) * 9 * liso((costa - r) / 90) + (ruido(x / 24, z / 24) - 0.5) * 1.2;
    y -= 9.5 * liso((r - costa + 14) / 46);
    for (const m of morros) { const d = Math.hypot((x - m.x) / m.rx, (z - m.z) / (m.rz ?? m.rx)); if (d < 1) y += m.alto * (1 - liso(d)); }
    // roupa largada: um monte comprido e mole, com dobras; serve de rampa
    for (const m of roupas) {
      const dx = x - m.x, dz = z - m.z, u = (dx * Math.cos(m.gira) + dz * Math.sin(m.gira)) / m.meioComp, v = (-dx * Math.sin(m.gira) + dz * Math.cos(m.gira)) / m.meioLarg, d = Math.hypot(u, v);
      if (d < 1) y += m.alto * liso((1 - d) * 1.6) * (0.85 + 0.15 * Math.sin(u * 7 + v * 3));
    }
    // vulcão: encosta que dá para subir, boca com lava e um rio que desce para o mar
    const dv = Math.hypot(x - vulcao.x, z - vulcao.z);
    if (dv < vulcao.raio) {
      const sobe = vulcao.alto * ((1 - dv / vulcao.raio) ** 1.25) / ((1 - vulcao.boca / vulcao.raio) ** 1.25);
      y += Math.min(sobe, vulcao.alto) * (1 + 0.06 * (ruido(x / 13, z / 13) - 0.5));
      if (dv < vulcao.boca + 4) { const t = liso((vulcao.boca + 4 - dv) / 12); y += (vulcao.lava - 3 - y) * t; if (dv < vulcao.boca + 2) { nivel[c] = vulcao.lava; liquido[c] = 2; } }
    }
    for (let i = 1; i < vulcao.rio.length; i++) {
      const [ax, az] = vulcao.rio[i - 1], [bx, bz] = vulcao.rio[i], d = doSegmento(x, z, ax, az, bx, bz);
      if (d > 15) continue;
      y -= 3 * liso((15 - d) / 7);
      if (d < 9 && y > 0.2 && dv > vulcao.boca + 6) { liquido[c] = 2; nivel[c] = y + 1.2; }
    }
    if (!liquido[c] && r > costa - 40) { liquido[c] = 1; nivel[c] = mar.y; }
    let b = Math.max(-40, r - mar.fim), tunel = null;
    // montanha: parede em volta, com túneis que atravessam; `monte` é o lado de fora, `tetos` o de dentro
    for (const p of montanha.picos) {
      const d = Math.hypot(x - p.x, z - p.z) - p.raio * (0.9 + 0.25 * ruido(x / 34 + 3, z / 34));
      if (d > 26) continue;
      const fora = y + p.alto * liso((-d + 6) / (p.raio * 0.75)) * (0.8 + 0.45 * ruido(x / 19, z / 19)) + 10 * liso((-d + 2) / 9);
      if (d < 2) monte[c] = Math.max(monte[c], fora);
      b = Math.max(b, Math.min(-d, tunel ??= noTunel(x, z)));
    }
    if (monte[c] > -900 && (tunel ??= noTunel(x, z)) < 4 && monte[c] - y > 17) tetos[c] = y + 13 + 5 * ruido(x / 12, z / 12);
    if (b > 0 && r < mar.fim) y = Math.max(y, tetos[c] < LIVRE ? y + liso(b / 7) * 17 : Math.max(y + liso(b / 8) * 12, monte[c] > -900 ? monte[c] * liso(b / 12) + y * (1 - liso(b / 12)) : y));
    altura[c] = y; borda[c] = Math.max(-40, Math.min(40, b));
  }

  const p = { dados, arena: true, fechada: false, voltas: 1, fitas: [], abismos: [], rios: [], x0, z0, nx, nz, altura, borda, perto, nivel, liquido, tetos, monte, largada: 0, meta: 0, comprimento: 1, percurso: 1, abismoEm: () => undefined };
  const mistura = (grade, x, z) => {
    const u = Math.min(nx - 1.001, Math.max(0, (x - x0) / CELA)), v = Math.min(nz - 1.001, Math.max(0, (z - z0) / CELA)), i = u | 0, k = v | 0, a = u - i, b = v - k, c = k * nx + i;
    return (grade[c] * (1 - a) + grade[c + 1] * a) * (1 - b) + (grade[c + nx] * (1 - a) + grade[c + nx + 1] * a) * b;
  };
  // por fora: o que se vê de cima. `topo` é a casca mais alta em volta de cada cela da beira: é o que se precisa passar para entrar por cima
  const casca = altura.map((y, c) => Math.max(y, monte[c], tetos[c] < LIVRE ? tetos[c] + 3 : -1000)), topo = casca.slice();
  for (let k = 3; k < nz - 3; k++) for (let i = 3; i < nx - 3; i++) {
    const c = k * nx + i;
    if (monte[c] < -900 && borda[c] < -12) continue;
    for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) topo[c] = Math.max(topo[c], casca[c + b * nx + a]);
  }
  const cela = (x, z) => Math.min(nz - 1, Math.max(0, Math.round((z - z0) / CELA))) * nx + Math.min(nx - 1, Math.max(0, Math.round((x - x0) / CELA)));
  // por cima da montanha ela vira chão e o túnel some; sem `y`, a resposta é a de quem anda rente
  p.sobre = (x, z, y) => {
    if (y === undefined) return false;
    const c = cela(x, z), coberto = tetos[c] < LIVRE;
    if (!coberto && borda[c] <= 0 || Math.hypot(x, z) > mar.fim - 4) return false;
    return y > (coberto || borda[c] > 4 ? mistura(casca, x, z) - 2.5 : topo[c]);
  };
  p.chao = (x, z) => mistura(altura, x, z);
  p.parede = (x, z, y) => {
    const b = mistura(borda, x, z);
    if (y === undefined || b < -12 || Math.hypot(x, z) > mar.fim - 14) return b;
    const c = cela(x, z);
    return p.sobre(x, z, y) || tetos[c] >= LIVRE && borda[c] <= 0 && y > topo[c] ? -40 : b; // chegando por cima, também não há parede
  };
  p.teto = (x, z, y) => { const t = tetos[cela(x, z)]; return t < LIVRE && !p.sobre(x, z, y) ? t : Infinity; };
  p.superficie = (x, z, y) => p.sobre(x, z, y) ? mistura(casca, x, z) : Math.max(mistura(altura, x, z), nivel[cela(x, z)]);
  p.liquidoEm = (x, z) => { const c = cela(x, z); return liquido[c] && nivel[c] > mistura(altura, x, z) ? liquido[c] : 0; };
  p.normal = (x, z, s, y) => {
    const dx = (p.superficie(x + 3, z, y) - p.superficie(x - 3, z, y)) / 6, dz = (p.superficie(x, z + 3, y) - p.superficie(x, z - 3, y)) / 6, h = Math.hypot(dx, 1, dz);
    s[0] = -dx / h; s[1] = 1 / h; s[2] = -dz / h;
    return s;
  };
  // não há pista onde estar: só mantém os campos que o resto lê
  p.localizar = (x, z, s = {}) => { s.fita = s.amostra = s.m = s.lado = s.prog = 0; s.larga = 40; s.dx ??= 1; s.dz ??= 0; return s; };
  p.ponto = (k, m, lado = 0, s = {}) => Object.assign(s, { x: m, z: lado, dx: 1, dz: 0, larga: 40, fita: 0, m });
  p.adiante = (k, m, frente, rota, s) => p.ponto(0, m + frente, 0, s);
  p.progresso = () => 0;
  Object.assign(p, mobiliar(p, dados));
  return p;
}

function mobiliar(p, dados) {
  const sorte = criarSorteio(4177), obstaculos = [];
  const base = (lista, x, z, extra) => { const o = { id: lista.length, x, z, y: p.superficie(x, z), dx: 1, dz: 0, fita: 0, m: 0, lado: 0, ...extra }; lista.push(o); return o; };
  for (const o of dados.obstaculos) {
    const { tipo, x, z, gira = 0, y0 = -3, y1 } = o;
    const n = base(obstaculos, x, z, o.raio ? { tipo, forma: 'cilindro', raio: o.raio } : { tipo, forma: 'caixa', dx: Math.cos(gira), dz: Math.sin(gira), meioComp: o.meioComp, meioLarg: o.meioLarg });
    n.y0 = n.y + y0; n.y1 = n.y + y1; n.gira = gira;
  }
  // mato de cacto, tronco e barril: sorteado onde está livre
  const pontos = [...dados.caixas, ...dados.baus, ...dados.turbos, ...dados.pulos, ...dados.oficinas, ...dados.nascer];
  const livre = (x, z, r) => !pontos.some(([a, b]) => Math.hypot(a - x, b - z) < r + 8) && p.parede(x, z) < -r - 2 && !p.liquidoEm(x, z) && Math.hypot(x - dados.vulcao.x, z - dados.vulcao.z) > dados.vulcao.raio * 0.8 && !obstaculos.some((o) => Math.hypot(o.x - x, o.z - z) < (o.raio ?? o.meioComp + o.meioLarg) + r + 9) && !dados.roupas.some((o) => Math.hypot(o.x - x, o.z - z) < Math.max(o.meioComp, o.meioLarg) + r + 4);
  const espalhar = (n, tipo, x, z, raio, extra) => { for (let i = 0, t = 0; i < n && t < 200; t++) { const a = sorte() * 6.283, d = Math.sqrt(sorte()) * raio, qx = x + Math.cos(a) * d, qz = z + Math.sin(a) * d, e = extra(); if (!livre(qx, qz, e.raio)) continue; const o = base(obstaculos, qx, qz, { tipo, forma: 'cilindro', ...e }); o.y0 = o.y - 2; o.y1 = o.y + e.alto; o.gira = sorte() * 6.28; i++; } };
  for (const e of dados.espalhar) espalhar(e.quantos, e.tipo, e.x, e.z, e.raio, () => ({ raio: e.de + sorte() * (e.ate - e.de), alto: e.alto * (0.8 + sorte() * 0.4) }));
  const caixas = [], turbos = [], oficinas = [], pulos = [];
  for (const [x, z] of dados.caixas) base(caixas, x, z, { alt: 2.6 });
  for (const [x, z] of dados.baus) base(caixas, x, z, { alt: 2.6, bau: true });
  for (const [x, z, y] of dados.bausNoAr) base(caixas, x, z, { y, alt: 0, bau: true, noAr: true });
  for (const [x, z, gira = 0] of dados.turbos) base(turbos, x, z, { dx: Math.cos(gira), dz: Math.sin(gira) });
  for (const [x, z] of dados.pulos) base(pulos, x, z, {});
  for (const [x, z, gira = 0] of dados.oficinas) base(oficinas, x, z, { dx: Math.cos(gira), dz: Math.sin(gira), larga: 9 });
  const nascer = dados.nascer.map(([x, z]) => { const h = Math.hypot(x, z) || 1; return { x, z, dx: -x / h, dz: -z / h }; });
  return { obstaculos, caixas, turbos, oficinas, pulos, nascer };
}
