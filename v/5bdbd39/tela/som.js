// O som do jogo, todo sintetizado: aqui fica o que a tela chama. As partes estão em ./som/.
import { guardar, ler } from './memoria.js';
import { criarAmbiente } from './som/ambiente.js';
import { criarBanco } from './som/banco.js';
import { criarMistura, limite, num } from './som/mistura.js';
import { criarMotores } from './som/motores.js';
import { criarMusica } from './som/musica.js';

const ALCANCE = 230; // metros: além disso nem explosão se ouve
const SOM_MS = 220; // velocidade do som "de cinema": o Doppler fica mais claro
// intervalo mínimo entre dois do mesmo tipo (s)
const ESPERA = { acerto: 0.06, raspa: 0.05, tiro: 0.04, boom: 0.09, explode: 0.1, dano: 0.11, bate: 0.07, solta: 0.08, chuta: 0.1, escudo: 0.18, queima: 0.35, barril: 0.1, escorrega: 0.4 };
const acaso = (a, b) => a + Math.random() * (b - a);

// onde uma coisa está em relação à minha nave
export function relativo(j, x, y, z, vx, vz) {
  const dx = num(x, num(j.x)) - num(j.x), dy = num(y, num(j.y)) - num(j.y), dz = num(z, num(j.z)) - num(j.z);
  const d = Math.hypot(dx, dy, dz), r = j.eixos?.r;
  const pan = r ? limite((dx * r[0] + dz * r[2]) / Math.max(d, 7), -0.92, 0.92) : 0;
  // velocidade com que se afasta
  const vr = d > 0.5 ? ((num(vx, num(j.vx)) - num(j.vx)) * dx + (num(vz, num(j.vz)) - num(j.vz)) * dz) / d : 0;
  return { d, pan, vr, doppler: limite(SOM_MS / (SOM_MS + vr), 0.78, 1.28) };
}

// `contexto` só existe nos testes (OfflineAudioContext)
export function criarSom({ contexto } = {}) {
  let ligado = ler('som', true) !== false;
  let ctx = null, banco, mesa, motores, ambiente, musica;
  let faixa = '', dormindo = false, ouvinte = null, voltas = 0, queixas = 0;
  let pedido = '', sozinho = false; // ambiente pedido; `sozinho` = escolhido pela própria corrida
  let alarme = 0, critico = 0, rangido = 0, ultimaChapa = 0, correndoAntes = false;
  const ultimo = new Map(), bombas = new Set(), passando = new Map();

  function montar() {
    const C = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!contexto && !C) return;
    try { if (globalThis.navigator?.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* sem escolha */ }
    ctx = contexto ?? new C({ latencyHint: 'interactive' });
    banco = criarBanco(ctx, !contexto && typeof Worker === 'function');
    banco.pedir([0, 1, 2]);
    mesa = criarMistura(ctx, banco, ligado);
    motores = criarMotores(mesa);
    ambiente = criarAmbiente(mesa);
    musica = criarMusica(mesa);
    musica.faixa(faixa);
    mesa.acustica('garagem');
    if (pedido) lugar(pedido);
  }
  function lugar(bioma) { ambiente.escolher(bioma); mesa.acustica(bioma || 'garagem'); }
  // o som nunca derruba o jogo
  const calmo = (f) => { try { f(); } catch (e) { if (queixas++ < 3) console.warn('som', e); } };
  const esperou = (chave, seg) => { const t = ctx.currentTime; if (t - (ultimo.get(chave) ?? -9) < seg) return false; ultimo.set(chave, t); return true; };
  const toca = (nome, op) => mesa.tocar(nome, op);
  const ui = (nome, op = {}) => toca(nome, { canal: 'interface', prio: 6, ...op });

  // um som no mundo: volume, abafamento, lado, eco e Doppler pela distância
  function no(j, e, nome, { vol = 1, canal = 'impactos', prio = 2, ritmo = 1, meu = false, alcance = 24, rev = 0.08, ...resto } = {}) {
    const p = meu ? { d: 0, pan: 0, doppler: 1 } : relativo(j, e.x, e.y, e.z, e.vx, e.vz);
    if (p.d > ALCANCE) return 0;
    const perto = 1 / (1 + (p.d / alcance) ** 1.6);
    toca(nome, { canal, vol: vol * perto, pan: p.pan, prio: prio * (meu ? 2 : 1), ritmo: ritmo * acaso(0.94, 1.06) * (e.vx === undefined ? 1 : p.doppler), corte: p.d < 14 ? 0 : 500 + 15000 * Math.exp(-p.d / 60), rev: rev + Math.min(0.6, p.d / 230), ...resto });
    return perto;
  }

  const ARMA = { metralhadora: 0.8, laser: 0.75, plasma: 0.85, misseis: 0.85, canhao: 0.95, morteiro: 0.95, arpao: 0.8, pulso: 0.9 };
  function disparo(e, j, arma, meu) {
    if (!(arma in ARMA)) return;
    // uma rajada é um som só, venha um evento ou um por bala
    // canhão e pulso mandam dois eventos (o do tiro e o do risco): toca um só
    const encaixe = arma === 'canhao' || arma === 'pulso' ? '' : e.i ?? 0;
    if (!esperou(`arma:${e.q}:${encaixe}:${arma}`, arma === 'metralhadora' ? 0.85 : 0.25)) return;
    const perto = no(j, e, arma, { vol: ARMA[arma], canal: 'armas', meu, prio: 3, alcance: arma === 'canhao' ? 70 : 26, rev: arma === 'canhao' ? 0.35 : 0.08 });
    if (arma === 'canhao') mesa.abaixar(perto * 0.8);
  }

  function evento(e, m, j) {
    const dono = e.q ? m.naves?.find((n) => n.id === e.q) : null;
    const meu = !!e.q && e.q === j.id;
    const em = e.x === undefined && dono ? { ...e, x: dono.x, y: dono.y, z: dono.z } : e;
    if (ESPERA[e.t] && !esperou(e.t + (meu ? 'm' : ''), ESPERA[e.t])) return;
    switch (e.t) {
      case 'tiro': disparo(em, j, e.arma, meu); break;
      case 'canhao': disparo(em, j, 'canhao', meu); if (!meu) no(j, { x: e.x1, y: e.y1, z: e.z1 }, 'ricochete', { vol: 0.8, ritmo: 0.6 }); break;
      case 'pulso': disparo(em, j, 'pulso', meu); if (e.em) no(j, { x: e.x1, y: e.y1, z: e.z1 }, 'escudo', { vol: 0.6, ritmo: 0.55, meu: e.em === j.id }); break;
      case 'carga': no(j, em, 'carga.' + e.arma, { vol: 0.55, canal: 'armas', meu, prio: 2.5 }); break;
      case 'acerto': {
        const eu = meu;
        no(j, em, 'chapa', { vol: eu ? 0.75 : 0.55, meu: eu, ritmo: e.arma === 'metralhadora' ? acaso(1.1, 1.5) : acaso(0.75, 1.1), alcance: 20 });
        if (e.arma === 'laser') no(j, em, 'queima', { vol: 0.5, meu: eu, dur: 0.4 });
        else if (e.arma === 'plasma' || e.arma === 'arpao' || e.arma === 'canhao') no(j, em, 'casco', { vol: 0.8, meu: eu });
        break;
      }
      case 'bate': no(j, em, 'ricochete', { vol: e.arma === 'metralhadora' ? 0.4 : 0.6 }); break;
      case 'dano': {
        const d = num(e.d, 5);
        if (d >= 14) no(j, em, 'casco', { vol: limite(d / 45, 0.35, 0.9), meu, prio: 3 });
        else if (meu) no(j, em, 'chapa', { vol: 0.45, meu, ritmo: acaso(0.6, 0.85) });
        break;
      }
      case 'solta':
        no(j, em, 'rasgo', { vol: 1, meu, prio: 4, alcance: 30 });
        no(j, em, 'viga', { vol: 0.75, meu, prio: 3, em: 0.42 });
        if (meu) ui('aviso', { vol: 0.8, em: 0.35 });
        break;
      case 'chuta': no(j, em, 'casco', { vol: 0.7, ritmo: 1.3 }); break;
      case 'explode': {
        const perto = no(j, em, 'explosao', { vol: 1.6, meu, prio: 5, alcance: 55, rev: 0.25 });
        no(j, em, 'rasgo', { vol: 0.8, meu, prio: 3, ritmo: 0.7 });
        no(j, em, 'viga', { vol: 0.6, meu, em: 0.7 });
        mesa.abaixar(perto);
        break;
      }
      case 'boom': {
        const perto = no(j, em, 'estouro', { vol: limite(num(e.raio, 6) / 7, 0.6, 1.2), prio: 4, alcance: 45, rev: 0.2 });
        mesa.abaixar(perto * 0.85);
        break;
      }
      case 'barril': { const o = m.pista?.obstaculos?.[e.i]; if (o) no(j, o, 'viga', { vol: 0.8, ritmo: 1.4 }); break; }
      case 'raspa': {
        const f = limite(e.f, 0, 1);
        if (meu) {
          motores.raspar(f);
          if (f > 0.55 && esperou('pancada', 0.28)) { toca('casco', { vol: 0.35 + f * 0.6, ritmo: acaso(0.9, 1.1), prio: 5 }); if (f > 0.8) toca('chapa', { vol: 0.6, prio: 3, em: 0.05 }); }
          else if (f > 0.2 && esperou('toc', 0.3)) toca('chapa', { vol: 0.25 + f * 0.4, ritmo: acaso(0.6, 0.9), prio: 2 });
        } else if (f > 0.35) no(j, em, 'chapa', { vol: f * 0.7, ritmo: acaso(0.6, 1) });
        break;
      }
      case 'escudo': no(j, em, 'escudo', { vol: 0.6, meu }); break;
      case 'solda': no(j, em, 'solda', { vol: 0.8, meu, prio: 3 }); break;
      case 'turbo': no(j, em, 'turbo', { vol: meu ? 0.85 : 0.6, meu, canal: 'motor', prio: 3 }); break;
      case 'perk': {
        const nome = { nitro: 'turbo', bomba: 'mina', oleo: 'oleo', escudo: 'escudo', onda: 'onda', pulso: 'onda', solda: '' }[e.perk] ?? 'caixa';
        if (nome) no(j, em, nome, { vol: 0.85, meu, prio: 3, ritmo: e.perk === 'escudo' ? 0.7 : 1 });
        break;
      }
      case 'caixa': if (meu) ui('caixa', { vol: 0.75 }); break;
      case 'escorrega': no(j, em, 'escorrega', { vol: 0.7, meu }); break;
      case 'queima': no(j, em, 'queima', { vol: 0.7, meu }); break;
      case 'voltou': no(j, em, 'religa', { vol: 0.8, meu, canal: 'motor' }); break;
      case 'valeu': musica.est.largada = false; musica.sinal('largada'); break;
      case 'volta':
        if (!meu) break;
        if (voltas > 1 && e.n >= voltas) { musica.est.ultima = true; musica.sinal('ultima'); }
        else { ui('aviso', { vol: 0.35, ritmo: 1.5 }); toca('cano', { canal: 'musica', vol: 0.5, rev: 0.4, prio: 3 }); }
        break;
      case 'chegou': if (meu) { musica.est.fim = true; musica.sinal(j.lugar === 1 ? 'vitoria' : 'chegada'); } break;
      case 'fim': musica.est.fim = true; break;
    }
  }

  // o que passa perto: mísseis e balas, bombas caindo, naves ultrapassando
  function passagens(j, m) {
    const agora = ctx.currentTime;
    let vindo = Infinity;
    const passar = (id, o, nome, ate, vol) => {
      const p = relativo(j, o.x, o.y, o.z, o.vx, o.vz), antes = passando.get(id);
      passando.set(id, { vr: p.vr, visto: agora });
      // passou quando deixa de chegar e começa a ir embora
      if (p.d < ate && antes && antes.vr < -6 && p.vr >= -6 + (nome === 'passagem' ? 4 : 0) && esperou('passou:' + id, 1.5)) toca(nome, { canal: 'armas', vol: vol * (1 - p.d / (ate * 1.4)), pan: p.pan, ritmo: acaso(0.85, 1.2), prio: 2, rev: 0.1 });
      return p;
    };
    for (const t of m.tiros ?? []) {
      if (t.dono === j.id) continue;
      if (t.tipo === 'misseis') { const p = passar('t' + t.id, t, 'passagem', 16, 0.9); if (t.alvo === j.id) vindo = Math.min(vindo, p.d); }
      else passar('t' + t.id, t, t.tipo === 'metralhadora' ? 'zunido' : 'passagem', 8, 0.6);
    }
    for (const o of m.naves ?? []) if (o !== j && o.id !== j.id && o.estado === 'voando') passar('n' + o.id, o, 'passagem', 13, 0.75);
    for (const [id, v] of passando) if (agora - v.visto > 0.5) passando.delete(id);
    if (vindo < Infinity && j.estado === 'voando' && agora >= alarme) { ui('alarme', { vol: 0.7 }); alarme = agora + limite(vindo / 220, 0.085, 0.55); }
    // o assobio termina junto com a queda
    for (const q of m.quedas ?? []) {
      const falta = num(q.cai, -1) - num(m.tempo);
      if (bombas.has(q.id) || !(falta > 0.1 && falta < 1.3)) continue;
      bombas.add(q.id);
      no(j, q, 'assobio', { vol: 0.8, canal: 'armas', comeco: 1.3 - falta, ritmo: 1, alcance: 30 });
    }
    if (bombas.size > 60) bombas.clear();
    if (agora >= rangido && (m.cabos ?? []).some((c) => c.de === j.id || c.para === j.id)) { rangido = agora + acaso(0.25, 0.45); toca('ranger', { vol: 0.7, ritmo: acaso(0.9, 1.3), prio: 3 }); }
    if (j.estado === 'voando' && !j.chegada && num(j.casco, 999) < (j.dados?.casco ?? 0) * 0.25) { if (agora >= critico) { ui('critico', { vol: 0.6 }); critico = agora + 2.4; } } else critico = Math.min(critico, agora + 0.4);
  }

  function atualizar(j, correndo, m, dt) {
    const passo = limite(dt ?? 1 / 60, 0, 0.1);
    const mundo = m ?? ultimoMundo;
    if (j) ouvinte = j;
    const vai = !!(correndo && j);
    musica.est.velocidade = vai ? limite(Math.hypot(num(j.vx), num(j.vz)) / 70, 0, 1.2) : 0;
    if (vai) {
      musica.est.lugar = num(j.lugar, 8);
      if (mundo) {
        musica.est.largada = mundo.fase === 'largada';
        voltas = mundo.pista?.voltas ?? mundo.pista?.dados?.voltas ?? voltas;
        const bioma = mundo.pista?.dados?.bioma;
        if (bioma) { lugar(bioma); sozinho = true; }
        passagens(j, mundo);
      }
      motores.atualizar(j, mundo, passo, relativo);
    } else {
      if (correndoAntes) motores.calar(true);
      if (faixa === 'garagem' && !ambiente.bioma) mesa.acustica('garagem');
    }
    correndoAntes = vai;
    ambiente.atualizar(vai ? j : null, mundo, passo, vai ? 1 : faixa === 'garagem' ? 0.3 : 0.4);
    musica.atualizar();
  }

  // principal.js hoje não passa o mundo em atualizar(); guardamos o dos eventos
  let ultimoMundo = null, chamado = 0;

  return {
    get ligado() { return ligado; },
    // o navegador só libera som depois de um toque
    acordar() {
      if (!ligado) return;
      calmo(() => { if (!ctx) montar(); if (!contexto && ctx?.state !== 'running' && !dormindo) ctx?.resume().catch(() => {}); });
    },
    alternar() {
      ligado = !ligado;
      guardar('som', ligado);
      if (ligado) this.acordar();
      if (ctx) mesa.ligar(ligado);
      // desligado não gasta processador
      if (!ligado && ctx && !contexto) setTimeout(() => { if (!ligado) ctx.suspend().catch(() => {}); }, 200);
      return ligado;
    },
    dormir(sim) { dormindo = sim; if (!ctx || contexto) return; if (sim) ctx.suspend().catch(() => {}); else if (ligado) ctx.resume().catch(() => {}); },
    faixa(f) {
      if (f !== faixa) { voltas = 0; bombas.clear(); passando.clear(); ultimoMundo = null; }
      faixa = f;
      musica?.faixa(f);
      // o fundo da corrida anterior não segue para a garagem
      if (f === 'garagem' && sozinho && ambiente) { sozinho = false; calmo(() => ambiente.escolher(pedido)); }
    },
    ambiente(bioma) { pedido = bioma || ''; sozinho = false; if (ctx) calmo(() => lugar(pedido)); },
    clique() { if (ctx && ligado) calmo(() => ui('clique', { vol: 1 })); },
    bipe(final) { if (ctx && ligado) calmo(() => ui(final ? 'bipe.final' : 'bipe', { vol: final ? 0.8 : 0.65, rev: 0.2 })); },
    evento(e, m, j) {
      if (m) ultimoMundo = m;
      if (ctx && ligado && e && m && j) calmo(() => evento(e, m, j));
    },
    atualizar(j, correndo, m, dt) {
      if (m) ultimoMundo = m;
      if (!ctx || !ligado || (!contexto && ctx.state !== 'running')) return;
      const agora = globalThis.performance?.now() ?? 0;
      const passo = dt ?? (chamado ? (agora - chamado) / 1000 : 1 / 60);
      chamado = agora;
      calmo(() => atualizar(j, correndo, m, passo));
    },
    // chapa quicando no chão: muitas chamadas, poucas viram som
    chapa(x, y, z, forca) {
      if (!ctx || !ligado || !ouvinte) return;
      calmo(() => {
        const f = limite(forca > 1.5 ? forca / 14 : forca ?? 0.5, 0, 1), t = ctx.currentTime;
        if (f < 0.08 || t - ultimaChapa < 0.055) return;
        ultimaChapa = t;
        no(ouvinte, { x, y, z }, 'chapinha', { vol: 0.15 + f * 0.6, ritmo: 1.25 - f * 0.4, prio: 0.6, alcance: 16 });
      });
    },
    // para os testes
    get _partes() { return ctx && { ctx, banco, mesa, motores, ambiente, musica }; },
  };
}
