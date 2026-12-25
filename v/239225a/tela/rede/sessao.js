// A sala e a corrida em rede. O anfitrião roda a simulação; o convidado manda os comandos e recebe retratos.
import { SOLTO, criarCorrida, entregar, montagem, naveDe, passo as simular } from '../../nucleo/corrida.js';
import { limitar } from '../../nucleo/avaria.js';
import { pistaPorId } from '../../nucleo/dados/pistas.js';
import { criarEspelho, tirarRetrato } from './retrato.js';
import * as peerjs from './transporte.js';

export const VAGAS = 6;
const SILENCIO = 8000; // ms sem notícia até dar por perdido
const PACIENCIA = 90000; // na sala, ou com aviso de ausência: a pessoa saiu para mandar o link e volta
const VAGA_GUARDADA = 30000;
const RECUSAS = ['cheia', 'tirado'];
const PASSOS_POR_RETRATO = 3;
const PEDIDOS = 10; // por segundo e por convidado, dos que mexem na sala

const RELOGIO = {
  agora: () => performance.now(),
  repetir(fn, ms) { const id = setInterval(fn, ms); return () => clearInterval(id); },
};
const limparNome = (nome) => (typeof nome === 'string' ? nome.replace(/\p{C}/gu, '').trim().slice(0, 16) : '') || 'Piloto';
const eixo = (v) => (Number.isFinite(v) ? limitar(v, -1, 1) : 0);
const provaValida = (id) => (pistaPorId(id) ? id : 'volta');
const sortearChave = () => [...crypto.getRandomValues(new Uint32Array(3))].map((n) => n.toString(36)).join('');
const erro = (motivo) => Object.assign(new Error(motivo), { motivo });

// batimento de 1 s; `congelado` avisa que o aparelho dormiu e o silêncio não conta
function bater(relogio, fazer) {
  let antes = relogio.agora();
  return relogio.repetir(() => { const agora = relogio.agora(); fazer(agora, agora - antes > 3000); antes = agora; }, 1000);
}

export async function criarSala({ nome, escolha, prova, ao = {}, transporte = peerjs, relogio = RELOGIO }) {
  const sala = await transporte.abrirSala();
  const convidados = new Map(); // id -> { ligacao, chave, visto, ausente, pedidos, eventos, n, em, correndo }
  const guardadas = new Map(); // chave -> { id, ate }
  const soltas = new Set(); // ligaram e ainda não disseram quem são
  let passos = 0;
  let encerrada = false;

  const s = {
    codigo: sala.codigo, anfitriao: true, eu: 1, chave: '', fase: 'sala', parada: '', mundo: null, prova: provaValida(prova),
    jogadores: [{ id: 1, nome: limparNome(nome), ...montagem(escolha), pronto: true }],
  };
  const mudou = () => ao.mudou?.(s);
  // quem ainda baixa o cenário segura o botão de largar, mas por pouco tempo: aparelho preso não prende a turma
  const cenas = new Map(), ESPERA_CENA = 25000;
  let provaDesde = relogio.agora(), carregava = null;
  const carregando = () => s.jogadores.find((o) => o.pronto && cenas.get(o.id) !== s.prova && relogio.agora() < Math.max(provaDesde, convidados.get(o.id)?.desde ?? 0) + ESPERA_CENA) ?? null;
  const dele = (id) => s.jogadores.find((o) => o.id === id);
  function contar() {
    for (const [id, c] of convidados) c.ligacao.enviar({ t: 'sala', eu: id, chave: c.chave, prova: s.prova, jogadores: s.jogadores, fase: s.fase, parada: s.parada, correndo: !!c.correndo });
    mudou();
  }
  function perder(id, volta) {
    const c = convidados.get(id);
    if (!c) return;
    convidados.delete(id);
    c.ligacao.fechar();
    if (s.mundo) entregar(s.mundo, id, true);
    if (volta && s.fase === 'corrida' && c.correndo) { guardadas.set(c.chave, { id, ate: relogio.agora() + VAGA_GUARDADA }); dele(id).pronto = false; } else s.jogadores = s.jogadores.filter((o) => o.id !== id);
    contar();
  }
  function largar(id, c) {
    Object.assign(c, { eventos: [], n: undefined, em: 0, correndo: true });
    const { semente, elenco, barris, caixas } = s.mundo;
    c.ligacao.enviar({ t: 'comecar', semente, prova: s.mundo.prova, elenco, eu: id, barris, caixas });
  }
  function ouvir(id, c, m) {
    c.visto = relogio.agora();
    if (['montar', 'ausente', 'cena'].includes(m.t) && ++c.pedidos > PEDIDOS) return;
    switch (m.t) {
      case 'e': {
        const j = s.mundo && c.correndo && naveDe(s.mundo, id);
        if (!j || j.robo || !Number.isInteger(m.n)) return;
        const vale = j.estado === 'voando' && s.mundo.fase === 'corrida'; // apertar fora do jogo não fica guardado
        if (m.p && !c.apertava && vale) j.toque.p = true;
        c.apertava = !!m.p;
        Object.assign(j.entrada, { d: c.ausente ? 0 : eixo(m.d), h: c.ausente ? 0 : eixo(m.h), g: c.ausente ? 0 : eixo(m.g), r: c.ausente ? 0 : eixo(m.r), a: !!m.a, b: !!m.b, p: false });
        // toque curto não se perde entre dois passos; o perk conta só quando o dedo desce
        if (m.a && vale) j.toque.a = true;
        if (m.b && vale) j.toque.b = true;
        c.n = m.n; c.em = passos;
        return;
      }
      case 'cena': if (typeof m.prova === 'string' && cenas.get(id) !== m.prova) { cenas.set(id, provaValida(m.prova)); mudou(); } return;
      case 'montar': Object.assign(dele(id), montagem(m.escolha)); contar(); return;
      case 'ausente':
        c.ausente = !!m.sim;
        dele(id).pronto = !c.ausente;
        contar();
        return;
      case 'sair': perder(id, false);
    }
  }
  sala.aoEntrar((ligacao) => {
    if (encerrada) return ligacao.fechar();
    soltas.add(ligacao);
    ligacao.prazo = relogio.agora() + SILENCIO;
    let id = 0;
    const recusar = (motivo) => { ligacao.enviar({ t: 'nao', motivo }); soltas.delete(ligacao); ligacao.fechar(); };
    ligacao.aoReceber((m) => {
      if (encerrada || !m || typeof m.t !== 'string') return;
      if (id) { const c = convidados.get(id); if (c?.ligacao === ligacao) ouvir(id, c, m); return; }
      if (m.t !== 'oi' || !soltas.has(ligacao)) return;
      const c = { ligacao, chave: '', visto: relogio.agora(), desde: relogio.agora(), ausente: false, pedidos: 0, eventos: [], correndo: false };
      // voltou antes de eu notar que a ligação velha morreu: solta a velha e segue como volta normal
      if (typeof m.chave === 'string' && m.chave) for (const [velho, o] of [...convidados]) if (o.chave === m.chave) {
        perder(velho, true);
        if (!guardadas.has(m.chave)) guardadas.set(m.chave, { id: velho, ate: 0 });
      }
      const vaga = typeof m.chave === 'string' ? guardadas.get(m.chave) : null;
      if (vaga && s.fase !== 'corrida') guardadas.delete(m.chave);
      if (vaga && s.fase === 'corrida') {
        guardadas.delete(m.chave);
        id = vaga.id; c.chave = m.chave;
        dele(id).pronto = true;
        entregar(s.mundo, id, false);
        c.correndo = true;
      } else {
        if (s.jogadores.length >= VAGAS) return recusar('cheia');
        id = 1;
        while (s.jogadores.some((o) => o.id === id) || (s.mundo && naveDe(s.mundo, id))) id++;
        c.chave = sortearChave();
        s.jogadores.push({ id, nome: limparNome(m.nome), ...montagem(m.escolha), pronto: true });
      }
      soltas.delete(ligacao);
      convidados.set(id, c); cenas.delete(id);
      contar();
      if (c.correndo) largar(id, c);
    });
    ligacao.aoCair(() => { soltas.delete(ligacao); if (id && convidados.get(id)?.ligacao === ligacao) perder(id, true); });
  });
  const parar = bater(relogio, (agora, congelado) => {
    for (const l of soltas) if (agora > l.prazo) { soltas.delete(l); l.fechar(); }
    for (const [id, c] of convidados) {
      c.pedidos = 0;
      if (congelado) c.visto = agora;
      if (agora - c.visto > (c.ausente || s.fase === 'sala' ? PACIENCIA : SILENCIO)) perder(id, true); else c.ligacao.enviar({ t: 'bat' });
    }
    let saiu = false;
    for (const [chave, v] of guardadas) if (agora > v.ate) { guardadas.delete(chave); s.jogadores = s.jogadores.filter((o) => o.id !== v.id); saiu = true; }
    const falta = carregando()?.id ?? null;
    if (saiu) contar(); else if (falta !== carregava && s.fase !== 'corrida') mudou();
    carregava = falta;
  });

  return Object.assign(s, {
    montar(e) { Object.assign(s.jogadores[0], montagem(e)); contar(); },
    escolherProva(id) { s.prova = provaValida(id); provaDesde = relogio.agora(); contar(); },
    cena(prova) { if (cenas.get(1) === prova) return; cenas.set(1, prova); mudou(); },
    carregando,
    comecar() {
      if (encerrada || s.fase === 'corrida' || s.jogadores.some((o) => !o.pronto)) return false;
      const semente = crypto.getRandomValues(new Uint32Array(1))[0];
      s.mundo = criarCorrida({ semente, prova: s.prova, pilotos: s.jogadores.map(({ id, nome, nave, armas, perk, cor }) => ({ id, nome, nave, armas, perk, cor })) });
      guardadas.clear();
      s.fase = 'corrida';
      passos = 0;
      for (const [id, c] of convidados) largar(id, c);
      ao.comecou?.(s.mundo);
      contar();
      return true;
    },
    passo(entrada, dt) {
      const m = s.mundo;
      if (encerrada || !m || s.parada) return;
      const eu = naveDe(m, 1);
      Object.assign(eu.entrada, entrada);
      // rede engasgada: solta o leme de quem calou
      for (const [id, c] of convidados) if (c.correndo && passos - c.em > 45) { const j = naveDe(m, id); if (j) Object.assign(j.entrada, SOLTO); }
      const antes = m.eventos.length;
      simular(m, dt);
      passos++;
      const novos = m.eventos.slice(antes);
      for (const c of convidados.values()) if (c.correndo) { c.eventos.push(...novos); if (c.eventos.length > 300) c.eventos.splice(0, c.eventos.length - 300); }
      const acabou = m.fase === 'fim' && s.fase === 'corrida';
      if (passos % PASSOS_POR_RETRATO === 0 || acabou) {
        for (const c of convidados.values()) {
          if (!c.correndo || c.ligacao.cheia()) continue;
          const r = tirarRetrato(m, c.eventos.splice(0));
          if (c.n !== undefined) r.a = [c.n, Math.round((passos - c.em) * 1000 / 60) / 1000];
          c.ligacao.enviar({ t: 'r', r });
        }
      }
      if (acabou) {
        s.fase = 'fim';
        for (const v of guardadas.values()) s.jogadores = s.jogadores.filter((o) => o.id !== v.id);
        guardadas.clear();
        contar();
      }
    },
    ausente(sim) {
      const parada = sim ? 'anfitriao' : '';
      if (encerrada || parada === s.parada) return;
      s.parada = parada;
      for (const c of convidados.values()) c.ligacao.enviar({ t: 'ausente', sim: !!sim });
    },
    tirar(id) { convidados.get(id)?.ligacao.enviar({ t: 'nao', motivo: 'tirado' }); perder(id, false); },
    voltarASala() {
      if (encerrada || s.fase === 'sala') return;
      for (const v of guardadas.values()) s.jogadores = s.jogadores.filter((o) => o.id !== v.id);
      guardadas.clear();
      s.fase = 'sala'; s.mundo = null;
      for (const c of convidados.values()) c.correndo = false;
      contar();
    },
    sair() {
      if (encerrada) return;
      encerrada = true;
      parar();
      for (const c of convidados.values()) { c.ligacao.enviar({ t: 'adeus' }); c.ligacao.fechar(); }
      for (const l of soltas) l.fechar();
      sala.fechar();
    },
  });
}

export async function entrarSala({ codigo, nome, escolha, chave = '', ao = {}, transporte = peerjs, relogio = RELOGIO }) {
  const ligacao = await transporte.entrarNaSala(codigo);
  let espelho = null, encerrada = false, entrou = null, recusar = null;
  let visto = relogio.agora(), numero = 0, passos = 0, escondido = false, tortos = 0;
  const chegada = visto;
  const s = { codigo: peerjs.limparCodigo(codigo), anfitriao: false, eu: 0, chave: '', fase: 'sala', parada: '', mundo: null, prova: 'volta', jogadores: [] };
  const mudou = () => ao.mudou?.(s);

  function encerrar() { encerrada = true; parar(); ligacao.fechar(); }
  function cair(motivo) {
    if (encerrada) return;
    encerrar();
    if (entrou) recusar(erro(RECUSAS.includes(motivo) ? motivo : 'sem-caminho')); else ao.caiu?.(motivo);
  }
  let cenaDita = '';
  function ouvir(m) {
    switch (m.t) {
      case 'nao': return cair(RECUSAS.includes(m.motivo) ? m.motivo : 'fechou');
      case 'adeus': return cair('fechou');
      case 'sala': {
        if (!Array.isArray(m.jogadores) || !Number.isInteger(m.eu)) return;
        s.eu = m.eu;
        s.prova = provaValida(m.prova);
        if (typeof m.chave === 'string') s.chave = m.chave.slice(0, 40);
        s.jogadores = m.jogadores.slice(0, VAGAS).map((o) => ({ id: o?.id | 0, nome: limparNome(o?.nome), ...montagem(o ?? {}), pronto: !!o?.pronto }));
        s.parada = m.parada === 'anfitriao' ? m.parada : '';
        // entrou no meio: espera a próxima na sala
        s.esperando = m.fase === 'corrida' && !m.correndo;
        if (m.fase === 'sala' || s.esperando) { s.fase = 'sala'; s.mundo = null; espelho = null; } else if (m.fase === 'fim' && s.mundo) s.fase = 'fim';
        if (entrou) { const ok = entrou; entrou = null; ok(s); } else mudou();
        return;
      }
      case 'comecar': {
        const elenco = Array.isArray(m.elenco) ? m.elenco.slice(0, 8).map((o) => ({ id: o?.id | 0, nome: limparNome(o?.nome), robo: !!o?.robo, ...montagem(o ?? {}) })) : [];
        if (!elenco.some((o) => o.id === m.eu)) return;
        s.eu = m.eu;
        s.mundo = criarCorrida({ semente: m.semente | 0, prova: provaValida(m.prova), elenco, espelho: true });
        for (const k of ['barris', 'caixas']) for (const [i, v] of Object.entries(m[k] ?? {})) if (Number.isFinite(v)) s.mundo[k][i | 0] = v;
        espelho = criarEspelho(s.mundo, m.eu);
        s.fase = 'corrida'; s.esperando = false;
        ao.comecou?.(s.mundo);
        return;
      }
      case 'r': espelho?.receber(m.r); return;
      case 'ausente': s.parada = m.sim ? 'anfitriao' : ''; mudou();
    }
  }
  const parar = bater(relogio, (agora, congelado) => {
    if (congelado) visto = agora;
    if (entrou && agora - chegada > 15000) cair('sem-caminho');
    else if (agora - visto > (s.parada || s.fase === 'sala' ? PACIENCIA : SILENCIO)) cair('sumiu');
    else ligacao.enviar({ t: 'bat' });
  });

  Object.assign(s, {
    montar(e) { ligacao.enviar({ t: 'montar', escolha: montagem(e) }); },
    cena(prova) { if (cenaDita !== prova) { cenaDita = prova; ligacao.enviar({ t: 'cena', prova }); } },
    escolherProva() {}, comecar: () => false, tirar() {}, voltarASala() {},
    passo(entrada, dt) {
      const m = s.mundo;
      if (encerrada || !m || !espelho || s.parada) return;
      const j = naveDe(m, s.eu);
      for (const k of ['d', 'h', 'g', 'r']) j.entrada[k] = Math.round((entrada[k] ?? 0) * 100) / 100;
      guardado.a ||= entrada.a; guardado.b ||= entrada.b; guardado.p ||= entrada.p;
      if (passos++ % 2 === 0 && !ligacao.cheia()) {
        ligacao.enviar({ t: 'e', n: ++numero, d: j.entrada.d, h: j.entrada.h, g: j.entrada.g, r: j.entrada.r, a: +guardado.a, b: +guardado.b, p: +guardado.p });
        espelho.enviou(numero);
        guardado.a = guardado.b = guardado.p = false;
      }
      // retrato torto não pode travar a tela: alguns seguidos encerram a sessão
      try { espelho.passo(dt); } catch (e) { console.warn('rede:', e); if (++tortos > 20) cair('fechou'); }
    },
    ausente(sim) {
      if (encerrada || escondido === !!sim) return;
      escondido = !!sim;
      ligacao.enviar({ t: 'ausente', sim: escondido });
    },
    sair() { if (encerrada) return; ligacao.enviar({ t: 'sair' }); encerrar(); },
  });
  const guardado = { a: false, b: false, p: false };

  return new Promise((ok, falha) => {
    entrou = ok; recusar = falha;
    ligacao.aoReceber((m) => {
      if (encerrada || !m || typeof m.t !== 'string') return;
      visto = relogio.agora();
      try { ouvir(m); } catch (e) { console.warn('rede:', e); }
    });
    ligacao.aoCair(() => cair('sumiu'));
    ligacao.enviar({ t: 'oi', nome: limparNome(nome), escolha: montagem(escolha), chave });
  });
}
