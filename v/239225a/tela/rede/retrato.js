// O retrato da corrida que o anfitrião manda, e como o convidado encaixa ele na própria simulação.
// O convidado corre à frente do anfitrião (o tempo de a mensagem ir e voltar). Por isso ele não copia o retrato: compara
// com o que ele mesmo tinha naquele instante e soma só a diferença, em todas as naves.
import { calcularEixos, pesar } from '../../nucleo/avaria.js';
import { BICHOS, QUEDAS, TIPOS } from '../../nucleo/bichos.js';
import { ARMAS, NOMES_ELEMENTO, RARIDADES, TIROS, armaPorId, perkPorId } from '../../nucleo/dados/armas.js';
import { naveDe, passo } from '../../nucleo/corrida.js';

const r2 = (v) => Math.round(v * 100) / 100;
const r4 = (v) => Math.round(v * 10000) / 10000;
const finito = (v) => (Number.isFinite(v) ? v : 0);

export function tirarRetrato(m, eventos) {
  return {
    s: r4(m.tempo), f: m.fase,
    n: m.naves.map((j) => [
      j.id, j.estado === 'voando' ? 1 : 0, ...[j.x, j.y, j.z, j.vx, j.vy, j.vz].map(r2), ...[j.qx, j.qy, j.qz, j.qw, j.wx, j.wy, j.wz].map(r4),
      ...j.vida.map((v) => Math.ceil(v)), ...[j.casco, j.turbo, j.fraca, j.escorrega, j.escudo, j.protegida, j.graca, ...j.recarga, ...j.recargaMax, j.leme, j.entrada.d, j.dist, j.chegada, j.ajuste, j.embalo].map(r2),
      j.volta, j.quedas, j.abates, j.perk, j.robo ? 1 : 0, ...[j.sobe, j.entrada.h, ...j.carga].map(r2),
      ...j.armas.map((a) => ARMAS.findIndex((o) => o.id === a)), ...j.raro, ...j.elem.map((e) => NOMES_ELEMENTO.indexOf(e)), ...[j.fogo, j.acido, j.frio, j.nivel, j.gas, j.rolo, j.entrada.g, j.entrada.r].map(r2), r4(j.nariz),
    ]),
    t: m.tiros.map((t) => [t.id, TIROS.findIndex((a) => a.id === t.tipo), ...[t.x, t.y, t.z, t.vx, t.vy, t.vz].map(r2), t.alvo, t.dono, NOMES_ELEMENTO.indexOf(t.elem ?? ''), t.raro ?? 0]),
    b: m.minas.map((b) => [b.id, b.tipo === 'oleo' ? 1 : 0, ...[b.x, b.y, b.z].map(r2)]),
    x: m.feixes.map((x) => [x.de, x.i, ...[x.dx, x.dy, x.dz].map(r4), r2(x.comp), x.forte]),
    q: m.quedas.map((b) => [b.id, ...[b.x, b.y, b.z, b.x0, b.y0, b.z0, b.sai, b.cai, b.raio].map(r2), QUEDAS.indexOf(b.tipo)]),
    k: m.bichos.filter((b) => b.estado === 'voando').map((b) => [b.id, TIPOS.indexOf(b.tipo), ...[b.x, b.y, b.z, b.vx, b.vy, b.vz, b.rumo, b.vida, b.max].map(r2)]),
    w: m.ameaca ? [m.ameaca.tipo, r2(m.ameaca.desde), r2(m.ameaca.ate)] : 0,
    o: m.ralos.map((r) => [r.id, ...[r.x, r.y, r.z, r.vx, r.vz, r.ate].map(r2), r.dono]),
    c: m.cabos.map((c) => [c.id, c.de, c.para]),
    e: eventos.map((e) => Object.fromEntries(Object.entries(e).map(([k, v]) => [k, typeof v === 'number' ? r2(v) : v]))),
  };
}

const POR_NAVE = 62;
const SO_MEUS = ['raspa', 'turbo']; // o convidado já viu estes na própria nave, sem esperar a rede

// o que cada evento precisa ter para a tela poder usá-lo: q = nave, p = peça, o = ponto
const PRECISA = {
  raspa: 'o', escudo: 'q', dano: 'qd', solta: 'qpov', explode: 'qov', solda: 'q', voltou: 'q', tiro: 'qo', carga: 'qo', canhao: 'qol', pulso: 'qol', queima: 'q', perk: 'qo', boom: 'o', bate: 'o',
  acerto: 'qo', barril: 'b', escorrega: 'q', chuta: 'o', valeu: '', turbo: 'q', caixa: 'qc', volta: 'q', chegou: 'q', fim: '',
  bicho: 'od', bichoCai: 'ot', ameaca: 'a', premio: 'qr', elemento: 'qe', salto: 'qol', ralo: 'o', quica: 'o', pulo: 'qo', erupcao: 'o', ruge: '', agarra: 'qo',
};
export function eventoInteiro(m, e) {
  if (!e || typeof e !== 'object' || !Object.hasOwn(PRECISA, e.t)) return false;
  if (e.q !== undefined && e.q !== 0 && !naveDe(m, e.q)) return false;
  return [...PRECISA[e.t]].every((c) => {
    if (c === 'q') return !!naveDe(m, e.q);
    if (c === 'p') return Number.isInteger(e.p) && e.p >= 0 && e.p < 6;
    if (c === 'o') return [e.x, e.y, e.z].every(Number.isFinite);
    if (c === 'd') return Number.isFinite(e.d);
    if (c === 't') return !!TIPOS[e.tipo] && e.raio > 0 && e.raio < 30;
    if (c === 'a') return Object.hasOwn(BICHOS, e.tipo) && ['vem', 'venceu', 'bote'].includes(e.fase);
    if (c === 'r') return !!RARIDADES[e.raro] && !!armaPorId(e.arma) && (e.i === 0 || e.i === 1) && NOMES_ELEMENTO.includes(e.elem) && (e.caixa === -1 || (!!m.pista.caixas[e.caixa] && Number.isFinite(e.ate)));
    if (c === 'e') return !!e.elem && NOMES_ELEMENTO.includes(e.elem);
    if (c === 'l') return [e.x1, e.y1, e.z1].every(Number.isFinite);
    if (c === 'v') return [e.vx, e.vz].every(Number.isFinite);
    if (c === 'b') return !!m.pista.obstaculos[e.i] && Number.isFinite(e.ate);
    return !!m.pista.caixas[e.i] && Number.isFinite(e.ate);
  }) && (e.i === undefined || !['tiro', 'carga'].includes(e.t) || e.i === 0 || e.i === 1) && (e.t !== 'solta' || Number.isFinite(e.vy)) && (e.t !== 'raspa' || Number.isFinite(e.f)) && (e.t !== 'boom' || (e.raio > 0 && e.raio < 30 && (e.elem === undefined || NOMES_ELEMENTO.includes(e.elem))));
}

export function criarEspelho(m, eu) {
  const passados = []; // { passo, naves: Map(id -> estado) }
  const enviados = new Map(); // número do comando -> passo em que saiu
  let agora = 0;
  let chegou = false;

  const copiar = (j) => ({ x: j.x, y: j.y, z: j.z, vx: j.vx, vy: j.vy, vz: j.vz, qx: j.qx, qy: j.qy, qz: j.qz, qw: j.qw, wx: j.wx, wy: j.wy, wz: j.wz, turbo: j.turbo, dist: j.dist, nivel: j.nivel, nariz: j.nariz });

  function encaixar(j, a, antes, adianta) {
    const [, voando, x, y, z, vx, vy, vz, qx, qy, qz, qw, wx, wy, wz] = a;
    let i = 15;
    const caiu = j.vida.some((v, k) => (v > 0) !== (a[15 + k] > 0));
    for (let k = 0; k < 6; k++) j.vida[k] = finito(a[i++]);
    if (caiu) pesar(j);
    j.casco = finito(a[i++]);
    const turbo = finito(a[i++]);
    for (const k of ['fraca', 'escorrega', 'escudo', 'protegida', 'graca']) j[k] = Math.max(0, finito(a[i++]) - adianta);
    j.recarga = [Math.max(0, finito(a[i++]) - adianta), Math.max(0, finito(a[i++]) - adianta)];
    j.recargaMax = [finito(a[i++]) || 1, finito(a[i++]) || 1];
    const leme = finito(a[i++]), d = finito(a[i++]), dist = finito(a[i++]);
    j.chegada = finito(a[i++]); j.ajuste = finito(a[i++]) || 1; j.embalo = finito(a[i++]);
    j.volta = a[i++] | 0; j.quedas = a[i++] | 0; j.abates = a[i++] | 0;
    j.perk = perkPorId(a[i++]) ? a[i - 1] : '';
    j.robo = !!a[i++];
    const sobe = finito(a[i++]), h = finito(a[i++]);
    j.carga = [Math.max(0, finito(a[i++]) - adianta), Math.max(0, finito(a[i++]) - adianta)];
    for (const k of [0, 1]) { const arma = ARMAS[a[i++]]; if (arma) j.armas[k] = arma.id; }
    for (const k of [0, 1]) j.raro[k] = RARIDADES[a[i]] ? a[i++] : (i++, 0);
    for (const k of [0, 1]) j.elem[k] = NOMES_ELEMENTO[a[i++]] ?? '';
    for (const k of ['fogo', 'acido', 'frio']) j[k] = Math.max(0, finito(a[i++]) - adianta);
    const nivel = finito(a[i++]), [gas, rolo, g_, r_, nariz] = a.slice(i, i += 5).map((q) => Math.max(-1, Math.min(1, finito(q))));
    if (j.id !== eu) { j.entrada.d = d; j.entrada.h = h; j.leme = leme; j.sobe = sobe; j.entrada.g = g_; j.entrada.r = r_; j.gas = gas; j.rolo = rolo; }
    const estado = voando ? 'voando' : 'fora';
    const mudou = estado !== j.estado;
    j.estado = estado;
    const v = antes?.naves.get(j.id);
    const novo = { x, y, z, vx, vy, vz, wx, wy, wz };
    if (!v || !Number.isFinite(v.x + v.y + v.z) || mudou || Math.hypot(x - v.x, y - v.y, z - v.z) > 14) {
      j.nivel = nivel; j.nariz = nariz; j.base = undefined;
      Object.assign(j, novo, { qx, qy, qz, qw, turbo: Math.max(0, turbo - adianta), dist });
      calcularEixos(j); // quem lê o rumo antes do próximo passo não pode ver o de quando a nave caiu
      if (voando) {
        j.x += vx * adianta; j.z += vz * adianta;
        const chao = m.pista.superficie(j.x, j.z, j.y);
        // na ilha a subida também conta: sem ela o atraso vira erro de novo no retrato seguinte
        if (m.pista.arena) { j.y = Math.min(m.pista.dados.ceu, j.y + vy * adianta); j.nivel = Math.max(1, j.y - chao); }
        j.y = Math.max(j.y, chao + 1);
      }
      j.erro.x = j.erro.y = j.erro.z = j.erro.giro = 0;
      for (const p of passados) p.naves.delete(j.id);
      return;
    }
    // soma a diferença ao presente e ao que foi guardado de lá para cá
    const dif = {};
    for (const k of Object.keys(novo)) dif[k] = novo[k] - v[k];
    dif.turbo = turbo - v.turbo; dif.dist = dist - v.dist; dif.nivel = nivel - v.nivel; dif.nariz = nariz - v.nariz;
    // giro que leva o rumo que eu tinha ao rumo certo
    const g = [qw * -v.qx + qx * v.qw + qy * -v.qz - qz * -v.qy, qw * -v.qy - qx * -v.qz + qy * v.qw + qz * -v.qx, qw * -v.qz + qx * -v.qy - qy * -v.qx + qz * v.qw, qw * v.qw + qx * v.qx + qy * v.qy + qz * v.qz];
    const somar = (o) => {
      for (const k of Object.keys(dif)) o[k] += dif[k];
      if (o.turbo < 0) o.turbo = 0;
      if (o.nivel < 1) o.nivel = 1;
      const { qx: bx, qy: by, qz: bz, qw: bw } = o;
      const q = [g[3] * bx + g[0] * bw + g[1] * bz - g[2] * by, g[3] * by - g[0] * bz + g[1] * bw + g[2] * bx, g[3] * bz + g[0] * by - g[1] * bx + g[2] * bw, g[3] * bw - g[0] * bx - g[1] * by - g[2] * bz];
      const c = Math.hypot(...q) || 1;
      o.qx = q[0] / c; o.qy = q[1] / c; o.qz = q[2] / c; o.qw = q[3] / c;
    };
    somar(j);
    for (const p of passados) if (p.passo >= antes.passo && p.naves.has(j.id)) somar(p.naves.get(j.id));
    // a tela não pula: o erro some aos poucos
    j.erro.x -= dif.x; j.erro.y -= dif.y; j.erro.z -= dif.z;
    j.erro.giro -= 2 * Math.atan2(g[1], g[3]);
    j.erro.giro = Math.atan2(Math.sin(j.erro.giro), Math.cos(j.erro.giro));
  }

  for (const j of m.naves) j.erro = { x: 0, y: 0, z: 0, giro: 0 };

  return {
    enviou(n) { enviados.set(n, agora); if (enviados.size > 240) enviados.delete(enviados.keys().next().value); },
    receber(r) {
      if (!r || !Number.isFinite(r.s) || !Array.isArray(r.n)) return;
      const saiu = Array.isArray(r.a) ? enviados.get(r.a[0]) : undefined;
      const alvo = saiu === undefined ? agora : Math.min(agora, saiu + Math.round(finito(r.a[1]) * 60));
      const antes = passados.find((p) => p.passo === alvo);
      const adianta = Math.min(0.5, (agora - alvo) / 60);
      const desvio = new Map();
      for (const a of r.n) {
        if (!Array.isArray(a) || a.length < POR_NAVE) continue;
        const j = naveDe(m, a[0]);
        if (!j || !a.slice(2, 15).every(Number.isFinite)) continue;
        encaixar(j, a, antes, adianta);
        desvio.set(j.id, [j.x - a[2], j.y - a[3], j.z - a[4]]);
      }
      m.tempo = r.s + adianta;
      if (r.f === 'fim') m.fase = 'fim'; else if (m.tempo >= 0 && m.fase === 'largada' && r.f === 'corrida') m.fase = 'corrida';
      const velhos = new Map(m.tiros.map((t) => [t.id, t]));
      m.tiros = (r.t ?? []).filter((t) => TIROS[t[1]] && t.every(Number.isFinite)).map(([id, tipo, x, y, z, vx, vy, vz, para, dono, elem, raro]) => {
        const t = { id, tipo: TIROS[tipo].id, elem: NOMES_ELEMENTO[elem] ?? '', raro: RARIDADES[raro] ? raro : 0, quica: 0, x: x + vx * adianta, y, z: z + vz * adianta, vx, vy, vz, alt: Math.max(0.7, y - m.pista.superficie(x, z, y)), alvo: para, dono, ate: Infinity };
        const v = velhos.get(id);
        if (v) { t.ex = (v.x + (v.ex ?? 0) - t.x) * 0.6; t.ez = (v.z + (v.ez ?? 0) - t.z) * 0.6; if (Math.hypot(t.ex, t.ez) > 12) t.ex = t.ez = 0; }
        return t;
      });
      m.minas = (r.b ?? []).filter((b) => b.every(Number.isFinite)).map(([id, oleo, x, y, z]) => ({ id, tipo: oleo ? 'oleo' : 'bomba', x, y, z }));
      m.feixes = (r.x ?? []).filter((x) => x.every(Number.isFinite) && naveDe(m, x[0]) && (x[1] === 0 || x[1] === 1)).map(([de, i, dx, dy, dz, comp, forte]) => ({ de, i, dx, dy, dz, comp, forte }));
      m.quedas = (r.q ?? []).filter((b) => b.every(Number.isFinite)).map(([id, x, y, z, x0, y0, z0, sai, cai, raio, tipo]) => ({ id, x, y, z, x0, y0, z0, sai, cai, raio, tipo: QUEDAS[tipo] ?? 'morteiro' }));
      const antesB = new Map(m.bichos.map((b) => [b.id, b]));
      m.bichos = (r.k ?? []).filter((b) => TIPOS[b[1]] && b.every(Number.isFinite)).map(([id, tipo, x, y, z, vx, vy, vz, rumo, vida, max]) => {
        const nome = TIPOS[tipo], v = antesB.get(id), b = { id, bicho: true, tipo: nome, estado: 'voando', x: x + vx * adianta, y, z: z + vz * adianta, vx, vy, vz, rumo, vida, max, raio: BICHOS[nome].raio, altura: y - m.pista.superficie(x, z), bate: v && v.vida > vida ? m.tempo : v?.bate ?? -9 };
        // a tela não pula: o que sobrou do lugar antigo some aos poucos
        if (v) { b.ex = (v.x + (v.ex ?? 0) - b.x) * 0.7; b.ey = (v.y + (v.ey ?? 0) - b.y) * 0.7; b.ez = (v.z + (v.ez ?? 0) - b.z) * 0.7; if (Math.hypot(b.ex, b.ez) > 30) b.ex = b.ey = b.ez = 0; }
        return b;
      });
      m.ameaca = Array.isArray(r.w) && Object.hasOwn(BICHOS, r.w[0]) ? { tipo: r.w[0], desde: finito(r.w[1]), ate: finito(r.w[2]) } : null;
      m.ralos = (r.o ?? []).filter((o) => o.every(Number.isFinite)).map(([id, x, y, z, vx, vz, ate, dono = 0]) => ({ id, dono, x, y, z, vx, vz, ate, raio: armaPorId('ralo').raio }));
      m.cabos = (r.c ?? []).map(([id, de, para]) => ({ id, de, para, ate: Infinity }));
      for (const e of r.e ?? []) {
        if (!eventoInteiro(m, e) || (e.q === eu && SO_MEUS.includes(e.t)) || (chegou && e.t === 'valeu')) continue;
        if (e.t === 'barril') m.barris[e.i] = e.ate;
        if (e.t === 'caixa') m.caixas[e.i] = e.ate;
        if (e.t === 'premio' && e.caixa >= 0) m.caixas[e.caixa] = e.ate;
        const d = desvio.get(e.q);
        if (d && Number.isFinite(e.x)) { e.x += d[0]; e.y += d[1]; e.z += d[2]; }
        m.eventos.push(e);
      }
      chegou = true;
      // com a aba escondida ninguém consome a fila: fica só o recente
      if (m.eventos.length > 120) m.eventos.splice(0, m.eventos.length - 120);
    },
    passo(dt) {
      if (!chegou) return;
      const antes = m.eventos.length;
      passo(m, dt);
      m.eventos.push(...m.eventos.splice(antes).filter((e) => e.t === 'valeu' || (e.q === eu && SO_MEUS.includes(e.t))));
      agora++;
      passados.push({ passo: agora, naves: new Map(m.naves.map((j) => [j.id, copiar(j)])) });
      if (passados.length > 90) passados.shift();
      const k = Math.exp(-dt * 9);
      for (const j of m.naves) { j.erro.x *= k; j.erro.y *= k; j.erro.z *= k; j.erro.giro *= k; }
      for (const t of m.tiros) { t.ex = (t.ex ?? 0) * k; t.ez = (t.ez ?? 0) * k; }
      for (const b of m.bichos) { b.ex = (b.ex ?? 0) * k; b.ey = (b.ey ?? 0) * k; b.ez = (b.ez ?? 0) * k; }
    },
  };
}
