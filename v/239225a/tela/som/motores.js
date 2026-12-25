// Os sons contínuos das naves: a turbina da minha (em camadas), as três adversárias mais perto, vento, atrito,
// feixes de laser e o que sai da água ou da lava. Os nós são criados uma vez; a cada quadro só mudam parâmetros.
import { levar, limite, num } from './mistura.js';

const TIPOS = {
  //            turbina  ronco  ritmo  sub(Hz)  lata  brilho  gêmeo
  caranguejo: { a: 0, r: 0, k: 1, sub: 48, lata: 0.8, brilho: 1 },
  agulha: { a: 1, r: 2, k: 1.05, sub: 64, lata: 0.35, brilho: 1.3 },
  bigorna: { a: 2, r: 1, k: 0.86, sub: 34, lata: 1.2, brilho: 0.7 },
  vespa: { a: 3, r: 2, k: 1.18, sub: 72, lata: 0.5, brilho: 1.15 },
  gemea: { a: 0, r: 1, k: 0.92, sub: 42, lata: 0.7, brilho: 0.95, gemeo: 1.035 },
};
const velocidade = (j) => Math.hypot(num(j.vx), num(j.vz));

export function criarMotores(mesa) {
  const { ctx, no } = mesa;
  const filtro = (tipo, f, q, destino) => { const n = ctx.createBiquadFilter(); n.type = tipo; n.frequency.value = f; n.Q.value = q; n.connect(destino); return n; };
  let meu = null, outros = [], vento = null, atrito = null, liquido = null, brasa = null, feixes = [];
  let raspaAte = 0, raspaF = 0, tosse = 0, apagado = false;

  // a turbina de uma nave; `cheia` = a minha, com sub-grave, chocalho e falha
  function turbina(nave, cheia) {
    const tipo = TIPOS[nave] ?? TIPOS.caranguejo;
    // espera as amostras sem criar nó nenhum
    if (['assobio.' + tipo.a, 'ronco.' + tipo.r, 'lata'].some((n) => !mesa.banco.pegar(n))) return null;
    const saida = no(0), corte = filtro('lowpass', 2000, 0.6, saida);
    let pan = null;
    if (!cheia && ctx.createStereoPanner) { pan = ctx.createStereoPanner(); saida.connect(pan); pan.connect(mesa.canais.motor); } else saida.connect(mesa.canais.motor);
    const assobio = mesa.laco('assobio.' + tipo.a, corte), ronco = mesa.laco('ronco.' + tipo.r, corte);
    const t = { nave, tipo, saida, corte, pan, assobio, ronco, id: 0, pecas: [assobio, ronco], osc: [], nos: [saida, corte] };
    if (pan) t.nos.push(pan);
    const rev = no(cheia ? 0.04 : 0.1, mesa.envio);
    saida.connect(rev); t.rev = rev.gain; t.nos.push(rev);
    if (tipo.gemeo) { t.gemeo = mesa.laco('assobio.' + tipo.a, corte); if (t.gemeo) t.pecas.push(t.gemeo); }
    if (cheia) {
      t.sub = ctx.createOscillator(); t.sub.type = 'triangle'; t.subG = no(0, saida); t.sub.connect(t.subG); t.sub.start(); t.osc.push(t.sub); t.nos.push(t.subG);
      t.lata = mesa.laco('lata', saida); if (t.lata) t.pecas.push(t.lata);
      // engasgo: dois osciladores sem relação entre si sacodem o volume
      t.falha = [7.3, 11.9].map((f) => { const o = ctx.createOscillator(), g = no(0); o.type = 'square'; o.frequency.value = f; o.connect(g); g.connect(saida.gain); o.start(); t.osc.push(o); t.nos.push(g); return g.gain; });
    }
    return t;
  }
  function desmontar(t) {
    if (!t) return;
    levar(ctx, t.saida.gain, 0, 0.05);
    for (const p of t.pecas) p.parar();
    for (const o of t.osc) o.stop(ctx.currentTime + 0.3);
    setTimeout(() => t.nos.forEach((n) => n.disconnect()), 500);
  }

  function minha(j, m, dt) {
    if (meu?.nave !== j.nave) { desmontar(meu); meu = turbina(j.nave, true); }
    if (!meu) return;
    const tp = meu.tipo, v = Math.min(1.3, velocidade(j) / 72), turbo = j.turbo > 0 ? 1 : 0, leme = Math.abs(num(j.leme));
    const altura = num(j.altura, 3.2), raso = limite((3.6 - altura) / 2.2, 0, 1);
    const vida = Array.isArray(j.vida) ? j.vida : [1, 1, 1, 1, 1, 1];
    const mortos = (vida[2] <= 0) + (vida[3] <= 0);
    const casco = limite(num(j.casco, 1) / (j.dados?.casco || 100), 0, 1);
    const perdidas = vida.filter((x) => x <= 0).length;
    const fraca = j.fraca > 0;
    if (fraca !== apagado) { apagado = fraca; mesa.tocar(fraca ? 'apaga' : 'religa', { canal: 'motor', vol: 1, prio: 4 }); }
    const t = ctx.currentTime;
    const coxo = mortos ? 1 - 0.1 * mortos + 0.05 * Math.sin(t * 7.1) * Math.sin(t * 2.3) : 1;
    const k = tp.k * (0.66 + 0.62 * v + 0.22 * turbo + 0.04 * leme) * coxo * (fraca ? 0.45 : 1);
    levar(ctx, meu.assobio.ritmo, k, fraca ? 0.2 : 0.09);
    if (meu.gemeo) { levar(ctx, meu.gemeo.ritmo, k * tp.gemeo, 0.09); levar(ctx, meu.gemeo.ganho, 0.1 + 0.1 * v, 0.1); }
    levar(ctx, meu.assobio.ganho, 0.17 + 0.2 * v + 0.1 * turbo, 0.1);
    levar(ctx, meu.ronco.ritmo, tp.k * (0.75 + 0.4 * v + 0.2 * turbo) * coxo, 0.09);
    levar(ctx, meu.ronco.ganho, (0.34 + 0.34 * v + 0.3 * turbo + 0.08 * leme) * (1 + 0.4 * raso), 0.08);
    levar(ctx, meu.sub.frequency, tp.sub * (0.85 + 0.55 * v + 0.2 * turbo) * coxo, 0.09);
    levar(ctx, meu.subG.gain, 0.1 + 0.1 * v + 0.1 * raso, 0.1);
    if (meu.lata) {
      levar(ctx, meu.lata.ganho, tp.lata * (0.015 + 0.06 * v + 0.3 * (1 - casco) + 0.05 * perdidas + 0.06 * leme * v), 0.15);
      levar(ctx, meu.lata.ritmo, 0.75 + 0.45 * v + 0.2 * (1 - casco), 0.2);
    }
    levar(ctx, meu.corte.frequency, fraca ? 350 : (900 + 3600 * v + 3000 * turbo) * tp.brilho, 0.12);
    const g = fraca ? 0.12 : 0.75;
    levar(ctx, meu.saida.gain, g, fraca ? 0.12 : 0.06);
    levar(ctx, meu.falha[0], mortos ? 0.17 * mortos : casco < 0.25 ? 0.08 : 0, 0.1);
    levar(ctx, meu.falha[1], mortos ? 0.12 * mortos : 0, 0.1);
    levar(ctx, meu.rev, 0.03 + 0.14 * raso, 0.2); // rente ao chão o ronco volta
    tosse -= dt;
    if ((mortos || casco < 0.2) && !fraca && tosse <= 0) {
      tosse = 0.25 + Math.random() * (mortos > 1 ? 0.5 : 1.3);
      mesa.tocar('engasgo', { canal: 'motor', vol: 0.55, ritmo: 0.85 + Math.random() * 0.3, pan: vida[2] <= 0 ? -0.35 : 0.35, prio: 2 });
    }
  }

  // as três adversárias mais perto: cada voz fica com a mesma nave enquanto puder
  function adversarias(j, m, relativo) {
    const perto = (m.naves ?? []).filter((o) => o !== j && o.id !== j.id && o.estado === 'voando')
      .map((o) => ({ o, ...relativo(j, o.x, o.y, o.z, o.vx, o.vz) })).filter((p) => p.d < 120).sort((a, b) => a.d - b.d).slice(0, 3);
    for (let i = 0; i < 3; i++) {
      const t = outros[i];
      if (t && !perto.some((p) => p.o.id === t.id)) { t.id = 0; levar(ctx, t.saida.gain, 0, 0.1); }
    }
    for (const p of perto) {
      let i = outros.findIndex((t) => t && t.id === p.o.id);
      if (i < 0) {
        i = [0, 1, 2].find((k) => !outros[k]?.id);
        if (i === undefined) continue;
        if (outros[i]?.nave !== p.o.nave) { desmontar(outros[i]); outros[i] = turbina(p.o.nave, false); }
        if (!outros[i]) continue;
        outros[i].id = p.o.id;
      }
      const t = outros[i], tp = t.tipo, v = Math.min(1.3, velocidade(p.o) / 72), turbo = p.o.turbo > 0 ? 1 : 0;
      const k = tp.k * (0.66 + 0.62 * v + 0.22 * turbo) * p.doppler * (1 + (p.o.id % 5 - 2) * 0.012) * (p.o.fraca > 0 ? 0.5 : 1);
      levar(ctx, t.assobio.ritmo, k, 0.05);
      levar(ctx, t.ronco.ritmo, tp.k * (0.75 + 0.4 * v) * p.doppler, 0.05);
      if (t.gemeo) { levar(ctx, t.gemeo.ritmo, k * tp.gemeo, 0.05); levar(ctx, t.gemeo.ganho, 0.15, 0.1); }
      levar(ctx, t.assobio.ganho, 0.3, 0.1);
      levar(ctx, t.ronco.ganho, 0.45 + 0.3 * turbo, 0.1);
      levar(ctx, t.corte.frequency, 500 + 7000 * Math.exp(-p.d / 35), 0.1);
      levar(ctx, t.saida.gain, 0.85 / (1 + (p.d / 11) ** 1.6) * (p.o.fraca > 0 ? 0.3 : 1), 0.06);
      levar(ctx, t.rev, 0.08 + p.d / 300, 0.2);
      if (t.pan) levar(ctx, t.pan.pan, p.pan, 0.05);
    }
  }

  function fixos() {
    vento ??= mesa.laco('vento', mesa.canais.motor);
    if (!atrito) atrito = mesa.laco('atrito', mesa.canais.impactos);
    if (feixes.length < 2) { const f = mesa.laco('feixe', mesa.canais.armas, 0); if (f) feixes.push({ ...f, p: null }); }
  }

  function continuos(j, m, relativo) {
    fixos();
    const v = Math.min(1.4, velocidade(j) / 72), altura = num(j.altura, 3.2);
    if (vento) { levar(ctx, vento.ganho, 0.03 + 0.38 * v * v + (j.turbo > 0 ? 0.15 : 0) + (j.noAr ? 0.1 : 0), 0.15); levar(ctx, vento.ritmo, 0.6 + 0.9 * v, 0.2); }
    if (atrito) {
      const raspando = ctx.currentTime < raspaAte;
      levar(ctx, atrito.ganho, raspando ? 0.25 + 0.6 * raspaF : 0, raspando ? 0.02 : 0.07);
      levar(ctx, atrito.ritmo, 0.7 + 0.35 * v + 0.2 * raspaF, 0.08);
    }
    // a nave em chamas crepita enquanto durar
    if (j.fogo > 0) brasa ??= mesa.laco('brasa', mesa.canais.impactos);
    if (brasa) levar(ctx, brasa.ganho, j.fogo > 0 ? 0.3 : 0, 0.12);
    // água ou lava levantada quando se voa baixo sobre ela
    const tipo = m.pista?.liquidoEm?.(j.x, j.z) || 0, nome = tipo === 2 ? 'chiado' : 'spray';
    if (tipo && liquido?.nome !== nome) { const l = mesa.laco(nome, mesa.canais.impactos); if (l) { liquido?.parar(); liquido = { ...l, nome }; } }
    if (liquido) { const perto = tipo ? limite((5 - altura) / 3.6, 0, 1) : 0; levar(ctx, liquido.ganho, perto * (0.15 + 0.55 * v), 0.1); levar(ctx, liquido.ritmo, 0.8 + 0.4 * v, 0.2); }
    // lasers cortando: o meu e o mais perto
    const acesos = new Map();
    for (const f of m.feixes ?? []) if (f.forte && !acesos.has(f.de)) { const o = m.naves.find((n) => n.id === f.de); if (o) acesos.set(f.de, o === j || o.id === j.id ? { d: 0, pan: 0, doppler: 1 } : relativo(j, o.x, o.y, o.z, o.vx, o.vz)); }
    const usar = [...acesos.entries()].sort((a, b) => a[1].d - b[1].d).slice(0, 2);
    feixes.forEach((voz, i) => {
      const [de, p] = usar[i] ?? [];
      levar(ctx, voz.ganho, p ? 0.55 / (1 + (p.d / 18) ** 1.5) : 0, p ? 0.015 : 0.06);
      if (p) { levar(ctx, voz.ritmo, (de === j.id ? 1 : 0.92) * p.doppler, 0.05); }
    });
  }

  return {
    raspar(f, segurar = 0.14) { raspaF = ctx.currentTime < raspaAte ? Math.max(raspaF * 0.8, f) : f; raspaAte = ctx.currentTime + segurar; },
    atualizar(j, m, dt, relativo) {
      if (!j || j.estado !== 'voando') { this.calar(); if (j && m) adversarias(j, m, relativo); return; }
      minha(j, m, dt);
      adversarias(j, m ?? {}, relativo);
      continuos(j, m ?? {}, relativo);
    },
    // fora da corrida, ou depois de explodir
    calar(tudo) {
      for (const p of [vento, atrito, liquido, brasa, ...feixes]) if (p) levar(ctx, p.ganho, 0, 0.08);
      if (meu) { levar(ctx, meu.saida.gain, 0, 0.08); for (const g of meu.falha) levar(ctx, g, 0, 0.05); }
      apagado = false; raspaAte = 0;
      if (tudo) for (const t of outros) if (t) { t.id = 0; levar(ctx, t.saida.gain, 0, 0.08); }
    },
    get quantos() { return (meu ? meu.pecas.length + 1 : 0) + outros.reduce((s, t) => s + (t ? t.pecas.length : 0), 0) + feixes.length + !!vento + !!atrito + !!liquido + !!brasa; },
  };
}
