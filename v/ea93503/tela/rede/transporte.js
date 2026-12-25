// Só a ligação entre aparelhos: PeerJS (WebRTC), com a sinalização pública. Não sabe nada do jogo.
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sem 0/O e 1/I/L
const TAMANHO = 5;
const PRAZO = 15000;
const ENTUPIDA = 48 * 1024;

export function sortearCodigo() {
  let codigo = '';
  while (codigo.length < TAMANHO) {
    const [b] = crypto.getRandomValues(new Uint8Array(1));
    if (b < 256 - (256 % ALFABETO.length)) codigo += ALFABETO[b % ALFABETO.length];
  }
  return codigo;
}
export const limparCodigo = (codigo) => String(codigo).toUpperCase().replace(/[^A-Z0-9]/g, '');
// o número muda quando a corrida deixa de se entender com a versão anterior
const idDe = (codigo) => `sucatabrava4-${codigo.toLowerCase()}`;
const erro = (motivo) => Object.assign(new Error(motivo), { motivo });

let carga = null;
// a biblioteca só vem quando alguém abre ou entra numa sala
function carregar() {
  if (globalThis.Peer) return Promise.resolve();
  return (carga ??= new Promise((ok, falha) => {
    const s = document.createElement('script');
    s.src = new URL('../../vendor/peerjs/peerjs.min.js', import.meta.url).href;
    s.onload = () => ok();
    s.onerror = () => { s.remove(); carga = null; falha(erro('sem-internet')); };
    document.head.append(s);
  }));
}

// `limite`: maior mensagem aceita, em caracteres
function ligar(conn, limite, desligar) {
  let receber = null;
  let cair = null;
  let caiu = false;
  let fechada = false;
  const espera = [];
  const queda = () => {
    if (caiu || fechada) return;
    caiu = true;
    cair?.();
  };
  conn.on('data', (texto) => {
    if (fechada || typeof texto !== 'string' || texto.length > limite) return;
    let objeto;
    try { objeto = JSON.parse(texto); } catch { return; }
    if (receber) receber(objeto); else espera.push(objeto);
  });
  conn.on('close', queda);
  conn.on('error', queda);
  return {
    enviar(objeto) { if (!fechada && conn.open) conn.send(JSON.stringify(objeto)); },
    aoReceber(fn) { receber = fn; for (const o of espera.splice(0)) fn(o); },
    aoCair(fn) { cair = fn; if (caiu) fn(); },
    // dá um instante para a última mensagem sair
    fechar() {
      if (fechada) return;
      fechada = true;
      setTimeout(() => { conn.close(); desligar?.(); }, 300);
    },
    cheia: () => (conn.dataChannel?.bufferedAmount ?? 0) > ENTUPIDA,
  };
}

// espera a sinalização aceitar; rejeita com o erro do PeerJS
const abrir = (peer) => new Promise((ok, falha) => {
  const prazo = setTimeout(() => falha(erro('sem-internet')), PRAZO);
  peer.once('open', () => { clearTimeout(prazo); ok(); });
  peer.once('error', (e) => { clearTimeout(prazo); falha(e); });
});

export async function abrirSala() {
  await carregar();
  for (let tentativa = 0; tentativa < 5; tentativa++) {
    const codigo = sortearCodigo();
    const peer = new globalThis.Peer(idDe(codigo), { debug: 0 });
    let entrar = null;
    const fila = [];
    peer.on('connection', (conn) => conn.on('open', () => {
      const ligacao = ligar(conn, 4096);
      if (entrar) entrar(ligacao); else fila.push(ligacao);
    }));
    peer.on('error', () => {}); // depois de aberta, erro de sinalização não derruba quem já está ligado
    try {
      await abrir(peer);
    } catch (e) {
      peer.destroy();
      if (e.type === 'unavailable-id') continue;
      throw erro('sem-internet');
    }
    // caiu a sinalização: volta, para mais gente conseguir entrar
    peer.on('disconnected', () => setTimeout(() => { if (!peer.destroyed && peer.disconnected) peer.reconnect(); }, 2000));
    // o celular corta a sinalização de quem sai do navegador (para mandar o link, por exemplo): na volta, religa na hora
    let saiu = 0;
    const olhar = () => {
      if (document.hidden) { saiu = Date.now(); return; }
      if (peer.destroyed || Date.now() - saiu < 2000) return;
      if (!peer.disconnected) peer.disconnect();
      peer.reconnect();
    };
    document.addEventListener('visibilitychange', olhar);
    return {
      codigo,
      aoEntrar(fn) { entrar = fn; for (const l of fila.splice(0)) fn(l); },
      fechar() { document.removeEventListener('visibilitychange', olhar); setTimeout(() => peer.destroy(), 400); },
    };
  }
  throw erro('sem-internet');
}

export async function entrarNaSala(codigo) {
  const limpo = limparCodigo(codigo);
  if (limpo.length !== TAMANHO) throw erro('sala-nao-existe');
  await carregar();
  const peer = new globalThis.Peer({ debug: 0 });
  return new Promise((ok, falha) => {
    let sinalizou = false;
    let pronto = false;
    const desistir = (motivo) => {
      if (pronto) return;
      pronto = true;
      clearTimeout(prazo);
      peer.destroy();
      falha(erro(motivo));
    };
    const prazo = setTimeout(() => desistir(sinalizou ? 'sem-caminho' : 'sem-internet'), PRAZO);
    peer.on('error', (e) => desistir(e.type === 'peer-unavailable' ? 'sala-nao-existe' : e.type === 'webrtc' || e.type === 'browser-incompatible' ? 'sem-caminho' : 'sem-internet'));
    peer.on('open', () => {
      if (sinalizou) return;
      sinalizou = true;
      const conn = peer.connect(idDe(limpo), { reliable: true, serialization: 'raw' });
      const ligacao = ligar(conn, 1 << 18, () => peer.destroy());
      conn.on('open', () => {
        if (pronto) return;
        pronto = true;
        clearTimeout(prazo);
        ok(ligacao);
      });
      conn.on('close', () => desistir('sem-caminho'));
    });
  });
}
