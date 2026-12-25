// Todo o som é sintetizado aqui: turbina, tiros, pancadas e uma batida de lata que acompanha a corrida.
import { guardar, ler } from './memoria.js';

const hz = (n) => 440 * 2 ** ((n - 69) / 12);
const ESPERA = { acerto: 0.05, raspa: 0.09, tiro: 0.05, boom: 0.08, dano: 0.1 };
const BAIXO = [38, 0, 38, 41, 0, 38, 45, 43, 36, 0, 36, 40, 0, 36, 43, 41];
const MELODIA = [62, 0, 65, 0, 69, 0, 67, 65, 62, 0, 0, 60, 62, 0, 0, 0, 60, 0, 64, 0, 67, 0, 65, 64, 60, 0, 0, 57, 60, 0, 0, 0];

export function criarSom() {
  let ligado = ler('som', true) !== false;
  let ctx = null, saida, efeitos, musica, ruido, motor;
  let passo = 0, quando = 0, faixa = '';
  const ultimo = new Map();

  function montar() {
    const C = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!C) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* sem escolha */ }
    ctx = new C();
    const limite = ctx.createDynamicsCompressor();
    limite.threshold.value = -14; limite.ratio.value = 7; limite.connect(ctx.destination);
    const canal = (v, d) => { const g = ctx.createGain(); g.gain.value = v; g.connect(d); return g; };
    saida = canal(ligado ? 0.8 : 0, limite); efeitos = canal(0.8, saida); musica = canal(0.3, saida);
    ruido = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = ruido.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // turbina: dois dentes de serra desafinados e vento
    const g = canal(0, efeitos), filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass'; filtro.frequency.value = 500; filtro.connect(g);
    const a = ctx.createOscillator(), b = ctx.createOscillator(), v = ctx.createBufferSource(), fv = ctx.createBiquadFilter(), gv = canal(0.5, g);
    a.type = 'sawtooth'; b.type = 'square'; a.connect(filtro); b.connect(filtro);
    v.buffer = ruido; v.loop = true; fv.type = 'bandpass'; fv.Q.value = 0.7; v.connect(fv); fv.connect(gv);
    a.start(); b.start(); v.start();
    motor = { g, filtro, a, b, fv };
  }
  const envelope = (v, t, dur, destino) => { const g = ctx.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); g.connect(destino); return g; };
  function nota(tipo, de, ate, dur, v, t = ctx.currentTime, destino = efeitos) {
    const o = ctx.createOscillator();
    o.type = tipo; o.frequency.setValueAtTime(de, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, ate), t + dur);
    o.connect(envelope(v, t, dur, destino)); o.start(t); o.stop(t + dur);
  }
  function chiado(tipo, freq, dur, v, t = ctx.currentTime, destino = efeitos, fim = freq) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    s.buffer = ruido; f.type = tipo; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(fim, t + dur); f.Q.value = 1.1;
    s.connect(f); f.connect(envelope(v, t, dur, destino)); s.start(t, Math.random() * 0.5); s.stop(t + dur);
  }
  const lata = (v, t, d = efeitos) => { nota('square', 520, 500, 0.09, v * 0.4, t, d); nota('triangle', 1370, 1300, 0.16, v * 0.5, t, d); };

  function tocarMusica() {
    if (!faixa || quando < ctx.currentTime - 0.3) quando = ctx.currentTime + 0.05;
    while (faixa && quando < ctx.currentTime + 0.18) {
      const corre = faixa === 'corrida', d = corre ? 0.108 : 0.17, k = passo % 32, i = passo % 16;
      const b = BAIXO[i];
      if (b) nota('sawtooth', hz(b), hz(b), d * 1.5, corre ? 0.3 : 0.2, quando, musica);
      if (i % 8 === 0 || (corre && i % 8 === 5)) nota('sine', 130, 42, 0.14, 0.8, quando, musica);
      if (i % 8 === 4) { chiado('highpass', 1800, 0.1, 0.35, quando, musica); lata(0.35, quando, musica); }
      if (corre && i % 2) chiado('highpass', 7000, 0.03, 0.16, quando, musica);
      const m = MELODIA[k];
      if (m && (passo >> 5) % 2) nota('square', hz(m), hz(m), d * 1.7, 0.12, quando, musica);
      quando += d; passo++;
    }
  }

  const som = {
    get ligado() { return ligado; },
    // o navegador só libera som depois de um toque
    acordar() { if (!ctx) montar(); if (ctx?.state === 'suspended') ctx.resume().catch(() => {}); },
    alternar() { ligado = !ligado; guardar('som', ligado); if (ctx) saida.gain.value = ligado ? 0.8 : 0; return ligado; },
    dormir(sim) { if (!ctx) return; if (sim) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {}); },
    faixa(f) { if (f !== faixa) { faixa = f; passo = 0; } },
    clique() { if (ctx) lata(0.25, ctx.currentTime); },
    bipe(final) { if (ctx) nota('square', final ? 880 : 440, final ? 880 : 440, final ? 0.5 : 0.16, 0.25); },
    evento(e, m, j) {
      if (!ctx || !ligado) return;
      const dono = e.q ? m.naves.find((n) => n.id === e.q) : null;
      const x = e.x ?? dono?.x ?? j.x, z = e.z ?? dono?.z ?? j.z;
      const v = Math.max(0, 1 - Math.hypot(x - j.x, z - j.z) / 130) ** 1.6;
      const meu = e.q === j.id;
      if (v < 0.04) return;
      const agora = ctx.currentTime, chave = e.t + (meu ? 'm' : '');
      if (agora - (ultimo.get(chave) ?? -1) < (ESPERA[e.t] ?? 0)) return;
      ultimo.set(chave, agora);
      switch (e.t) {
        case 'raspa': chiado('bandpass', 2600, 0.12 + e.f * 0.15, v * (0.15 + e.f * 0.5)); if (e.f > 0.3) lata(v * e.f, agora); break;
        case 'acerto': lata(v * 0.6, agora); break;
        case 'solta': lata(v, agora); lata(v * 0.7, agora + 0.09); nota('sawtooth', 300, 60, 0.35, v * 0.4); chiado('bandpass', 900, 0.3, v * 0.7); break;
        case 'boom': case 'explode': chiado('lowpass', 1400, 0.7, v * 1.1, agora, efeitos, 90); nota('sine', 120, 32, 0.5, v * 0.9); break;
        case 'tiro':
          if (e.arma === 'rebitadora') for (let i = 0; i < 6; i++) { chiado('bandpass', 1900, 0.05, v * 0.4, agora + i * 0.09); nota('square', 230, 110, 0.05, v * 0.16, agora + i * 0.09); }
          else if (e.arma === 'bacamarte') { chiado('lowpass', 2600, 0.3, v, agora, efeitos, 200); nota('sine', 170, 45, 0.22, v * 0.8); }
          else if (e.arma === 'missil') chiado('bandpass', 500, 0.7, v * 0.7, agora, efeitos, 2400);
          else if (e.arma === 'serra') { nota('sawtooth', 700, 1300, 0.35, v * 0.2); chiado('highpass', 4000, 0.3, v * 0.3); }
          else if (e.arma === 'arpao') { nota('triangle', 900, 200, 0.16, v * 0.5); lata(v * 0.4, agora); }
          break;
        case 'arco': for (let i = 0; i < 4; i++) nota('sawtooth', 1600 - i * 250, 200, 0.07, v * 0.25, agora + i * 0.04); break;
        case 'turbo': if (meu) { nota('sawtooth', 180, 900, 0.4, 0.2); chiado('bandpass', 700, 0.6, 0.5, agora, efeitos, 3500); } break;
        case 'perk':
          if (e.perk === 'nitro') chiado('bandpass', 500, 1, v * 0.8, agora, efeitos, 4000);
          else if (e.perk === 'pulso') nota('sine', 90, 520, 0.35, v * 0.7);
          else if (e.perk === 'escudo') nota('triangle', 330, 660, 0.3, v * 0.5);
          else if (e.perk !== 'solda') nota('sine', 300, 120, 0.18, v * 0.5);
          break;
        case 'caixa': if (meu) [72, 76, 79, 84].forEach((n, i) => nota('square', hz(n), hz(n), 0.09, 0.16, agora + i * 0.06)); break;
        case 'solda': if (meu) [67, 72, 76].forEach((n, i) => nota('triangle', hz(n), hz(n), 0.14, 0.35, agora + i * 0.07)); break;
        case 'volta': if (meu) [74, 74, 81].forEach((n, i) => nota('square', hz(n), hz(n), 0.12, 0.2, agora + i * 0.11)); break;
        case 'chegou': if (meu) [62, 66, 69, 74, 78, 81].forEach((n, i) => nota('square', hz(n), hz(n), 0.3, 0.2, agora + i * 0.1)); break;
        case 'escorrega': if (meu) nota('sine', 900, 400, 0.5, 0.3); break;
        case 'escudo': nota('triangle', 1200, 700, 0.12, v * 0.3);
      }
    },
    atualizar(j, correndo) {
      if (!ctx || ctx.state !== 'running') return;
      tocarMusica();
      const t = ctx.currentTime, vai = correndo && j?.estado === 'voando';
      motor.g.gain.setTargetAtTime(vai ? 0.13 : 0, t, 0.08);
      if (!vai) return;
      const v = Math.hypot(j.vx, j.vz) / 70, falha = j.vida[2] <= 0 || j.vida[3] <= 0;
      const f = 46 + v * 62 + (j.turbo > 0 ? 34 : 0) + (falha ? Math.sin(t * 38) * 9 : 0);
      motor.a.frequency.setTargetAtTime(f, t, 0.06); motor.b.frequency.setTargetAtTime(f * 1.507, t, 0.06);
      motor.filtro.frequency.setTargetAtTime(280 + v * 620 + (j.turbo > 0 ? 900 : 0), t, 0.08);
      motor.fv.frequency.setTargetAtTime(500 + v * 1300, t, 0.1);
    },
  };
  return som;
}
