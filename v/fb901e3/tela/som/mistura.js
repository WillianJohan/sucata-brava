// A mesa de som: barramentos, compressor, reverberação por bioma, abaixar música na explosão e as vozes soltas.
import { entre, sorteio } from './sintese.js';

export const MAX_VOZES = 14; // efeitos; com motores, vento e ambiente fica perto de 26
const MAX_TRILHA = 12;
const RAJADA = 9; // inícios de efeito miúdo (prio < 3) em meio segundo // a música tem a sua cota: pancadaria não cala o bumbo
const NIVEL = { motor: 0.33, armas: 0.75, impactos: 0.78, ambiente: 0.85, musica: 0.23, interface: 0.7 };
// [duração, escurece, pré-atraso, ecos [t, ganho]]
const SALAS = {
  arena: [1.5, 2600, 0.012, [[0.43, 0.3], [0.71, 0.18], [1.12, 0.09]], 0.05],
  deserto: [1.5, 2600, 0.012, [[0.43, 0.3], [0.71, 0.18], [1.12, 0.09]], 0.05],
  floresta: [0.9, 3800, 0.008, [[0.019, 0.5], [0.033, 0.4], [0.052, 0.3]], 0.6],
  caverna: [2.9, 1700, 0.03, [[0.047, 0.5], [0.089, 0.4], [0.151, 0.35]], 0.8],
  garagem: [1.1, 3200, 0.006, [[0.011, 0.5], [0.027, 0.35]], 0.5],
};
const RETORNO = { arena: 0.42, deserto: 0.45, floresta: 0.5, caverna: 0.85, garagem: 0.4 };

export const num = (v, p = 0) => (Number.isFinite(v) ? v : p);
export const limite = (v, a, b) => Math.min(b, Math.max(a, num(v, a)));
// muda um parâmetro sem estalo e sem empilhar automação à toa
export function levar(ctx, p, v, tc = 0.08) {
  if (!Number.isFinite(v) || (p._alvo !== undefined && Math.abs(p._alvo - v) <= Math.abs(v) * 0.01 + 1e-4)) return;
  p._alvo = v;
  p.setTargetAtTime(v, ctx.currentTime, tc);
}

export function impulso(ctx, bioma) {
  const [dur, escuro, pre, ecos, difusa] = SALAS[bioma] ?? SALAS.garagem;
  const sr = ctx.sampleRate, b = ctx.createBuffer(2, Math.ceil(sr * dur), sr), r = sorteio(bioma.length * 977);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let y = 0;
    for (let i = Math.round(pre * sr); i < d.length; i++) {
      const t = i / sr, k = 1 - Math.exp(-2 * Math.PI * (escuro * (1 - 0.7 * t / dur)) / sr); // o fim fica abafado
      y += k * ((r() * 2 - 1) - y);
      d[i] = y * difusa * Math.exp(-6 * t / dur) * Math.min(1, (t - pre) / 0.02);
    }
    for (const [t, g] of ecos) { // ecos do cânion, das paredes
      const em = Math.round((t * entre(r, 0.96, 1.04)) * sr);
      let e = 0;
      for (let i = 0; i < sr * 0.05 && em + i < d.length; i++) { e += 0.25 * ((r() * 2 - 1) - e); d[em + i] += e * g * 1.6 * Math.exp(-i / (sr * 0.012)); }
    }
  }
  return b;
}

export function criarMistura(ctx, banco, ligado) {
  const no = (v, d) => { const g = ctx.createGain(); g.gain.value = v; if (d) g.connect(d); return g; };
  const mestre = no(ligado ? 1 : 0);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18; comp.ratio.value = 4; comp.knee.value = 10; comp.attack.value = 0.006; comp.release.value = 0.22;
  // por último, uma curva que nunca passa de 0,97: explosão em cima de explosão não racha
  const teto = ctx.createWaveShaper(), curva = new Float32Array(2049);
  for (let i = 0; i < curva.length; i++) { const x = i / 1024 - 1, a = Math.abs(x); curva[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.27 * Math.tanh((a - 0.7) / 0.27)); }
  teto.curve = curva;
  const aparar = no(0.8);
  mestre.connect(comp); comp.connect(aparar); aparar.connect(teto); teto.connect(ctx.destination);
  const abaixa = no(1, mestre); // música e ambiente passam por aqui
  const canais = {};
  for (const k of Object.keys(NIVEL)) canais[k] = no(NIVEL[k], k === 'musica' || k === 'ambiente' ? abaixa : mestre);

  const envio = no(1), retorno = no(0, mestre);
  let conv = null, sala = '';
  const salas = new Map();
  function acustica(bioma) {
    if (bioma === sala) return;
    sala = bioma;
    let b = salas.get(bioma);
    if (!b) salas.set(bioma, (b = impulso(ctx, bioma)));
    const velho = conv, t = ctx.currentTime;
    const saida = no(0, retorno);
    conv = ctx.createConvolver(); conv.buffer = b;
    envio.connect(conv); conv.connect(saida);
    saida.gain.setTargetAtTime(1, t, 0.15);
    conv.saida = saida;
    retorno.gain.setTargetAtTime(RETORNO[bioma] ?? 0.4, t, 0.2);
    if (velho) { velho.saida.gain.setTargetAtTime(0, t, 0.12); setTimeout(() => { try { envio.disconnect(velho); } catch { /* já saiu */ } velho.disconnect(); velho.saida.disconnect(); }, 900); }
  }

  const vozes = [], trilha = [], recentes = [];
  const conta = { tocadas: 0, roubadas: 0, recusadas: 0, pico: 0 };
  function soltar(v) {
    for (const l of [vozes, trilha]) { const i = l.indexOf(v); if (i >= 0) l.splice(i, 1); }
    for (const n of v.nos) n.disconnect();
    v.nos.length = 0;
  }
  // toca uma amostra. op: canal, vol, pan, ritmo, corte (Hz), rev (envio), prio, em (s a partir de agora), comeco, dur
  function tocar(nome, op = {}) {
    const b = banco.pegar(nome);
    const vol = num(op.vol, 1);
    if (!b || vol < 0.015) return null;
    const agora = ctx.currentTime, t = agora + Math.max(0, num(op.em)), ritmo = limite(op.ritmo ?? 1, 0.1, 4);
    const prio = op.prio ?? 1, nota = prio * (0.3 + vol);
    const lista = op.canal === 'musica' ? trilha : vozes, max = lista === trilha ? MAX_TRILHA : MAX_VOZES;
    for (let i = lista.length - 1; i >= 0; i--) if (lista[i].fim < agora - 0.3) soltar(lista[i]);
    // na pancadaria o miúdo some antes de virar nó: ninguém ouviria
    if (lista === vozes) {
      while (recentes.length && recentes[0] < agora - 0.5) recentes.shift();
      if (prio < 3 && recentes.length >= RAJADA) { conta.recusadas++; return null; }
    }
    if (lista.length >= max) {
      // rouba a mais fraca (o que está no fim vale menos)
      let pior = null, menor = Infinity;
      for (const v of lista) { const n = v.nota * Math.min(1, 0.2 + (v.fim - agora) / v.dur); if (n < menor) { menor = n; pior = v; } }
      if (menor > nota) { conta.recusadas++; return null; }
      pior.g.gain.cancelScheduledValues(agora); pior.g.gain.setTargetAtTime(0, agora, 0.008);
      try { pior.fonte.stop(agora + 0.05); } catch { /* já parou */ }
      lista.splice(lista.indexOf(pior), 1);
      conta.roubadas++;
    }
    const fonte = ctx.createBufferSource(), g = no(vol), nos = [fonte, g];
    fonte.buffer = b; fonte.playbackRate.value = ritmo;
    let ponta = fonte;
    if (op.corte && op.corte < 9000) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = limite(op.corte, 200, 12000); f.Q.value = 0.5; ponta.connect(f); ponta = f; nos.push(f); }
    ponta.connect(g);
    let fim = g;
    if (Math.abs(op.pan ?? 0) > 0.08 && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = limite(op.pan, -1, 1); g.connect(p); fim = p; nos.push(p); }
    fim.connect(canais[op.canal ?? 'impactos']);
    if (op.rev > 0.12) { const e = no(limite(op.rev, 0, 1.5), envio); fim.connect(e); nos.push(e); }
    const dur = Math.min(op.dur ?? Infinity, b.duration / ritmo);
    const v = { nos, fonte, g, nota, dur, fim: t + dur, nome };
    fonte.onended = () => soltar(v);
    fonte.start(t, num(op.comeco));
    if (op.dur && op.dur < b.duration / ritmo) { g.gain.setValueAtTime(vol, t + Math.max(0, op.dur - 0.1)); g.gain.linearRampToValueAtTime(0, t + op.dur); fonte.stop(t + op.dur + 0.01); }
    lista.push(v);
    if (lista === vozes) recentes.push(agora);
    conta.tocadas++; conta.pico = Math.max(conta.pico, vozes.length);
    return v;
  }

  return {
    ctx, banco, canais, envio, mestre, vozes, conta, tocar, acustica, no,
    ligar(sim) { mestre.gain.cancelScheduledValues(ctx.currentTime); mestre.gain.setTargetAtTime(sim ? 1 : 0, ctx.currentTime, 0.02); },
    // explosão perto: música e ambiente somem um instante
    abaixar(forca) {
      if (!(forca > 0.15)) return;
      const t = ctx.currentTime, g = abaixa.gain;
      g.cancelScheduledValues(t); g.setTargetAtTime(1 - 0.7 * Math.min(1, forca), t, 0.012); g.setTargetAtTime(1, t + 0.25 + forca * 0.3, 0.5);
    },
    // fonte em laço, começando num ponto ao acaso; volume começa em zero
    laco(nome, destino, pan) {
      const b = banco.pegar(nome);
      if (!b) return null;
      const fonte = ctx.createBufferSource(), g = no(0), nos = [fonte, g];
      fonte.buffer = b; fonte.loop = true; fonte.connect(g);
      if (pan !== undefined && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(destino); nos.push(p); } else g.connect(destino);
      fonte.start(0, Math.random() * b.duration);
      return { fonte, g, ganho: g.gain, ritmo: fonte.playbackRate, parar() { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setTargetAtTime(0, ctx.currentTime, 0.05); fonte.onended = () => nos.forEach((n) => n.disconnect()); fonte.stop(ctx.currentTime + 0.3); } };
    },
  };
}
