// Junta tudo: laço do jogo, eventos e troca de telas.
import { armaPronta, mirar } from '../nucleo/combate.js';
import { PASSO, classificacao, criarCorrida, montagem, naveDe, passo } from '../nucleo/corrida.js';
import { NAVES } from '../nucleo/dados/naves.js';
import { pistaPorId } from '../nucleo/dados/pistas.js';
import { criarPista } from '../nucleo/pista.js';
import { THREE, criarPalco } from './cena/base.js';
import { criarCenario } from './cena/cenario.js';
import { criarBichos } from './cena/bichos.js';
import { criarEfeitos } from './cena/efeitos.js';
import { corDaPessoa, corDe, criarFrota } from './cena/naves.js';
import { criarControles } from './controles.js';
import { criarCortina } from './interface/cortina.js';
import { cartaoDeFase } from './interface/fase.js';
import { criarPainel } from './interface/painel.js';
import { criarTelas } from './interface/telas.js';
import { guardar, ler } from './memoria.js';
import { criarSom } from './som.js';

const canvas = document.getElementById('jogo');
const noPainel = document.getElementById('painel');
const palco = criarPalco(canvas);
const controles = criarControles();
const som = criarSom();
const efeitos = criarEfeitos(palco);
const frota = criarFrota(palco, { quicou: (x, y, z, f) => som.chapa(x, y, z, f), faiscas: (...a) => efeitos.faiscas(...a) });

const bichos = criarBichos(palco);
const cortina = criarCortina(document.getElementById('cortina'), som);

let nome = ler('nome', '');
let escolha = montagem(ler('escolha', {}));
let prova = pistaPorId(ler('prova', 'volta'))?.id ?? 'volta';
// o que atira sozinho: por arma, 'nao', 0 (sempre) ou de quantos em quantos segundos
const auto = { ligado: true, cada: ler('auto', false) === true ? [0, 0] : [0, 'nao'] };
{ const g = ler('tiro', null); if (Array.isArray(g?.cada)) { auto.ligado = !!g.ligado; auto.cada = [0, 1].map((i) => ([0, 3, 6, 10].includes(g.cada[i]) ? g.cada[i] : 'nao')); } }
let inverte = ler('inverte', false) === true;
let arrasta = ler('arrasta', false) === true; // no celular: arrastar a mira em vez da alavanca
const SENSIVEL = [0.7, 1, 1.4];
let sensivel = SENSIVEL.includes(ler('sensivel', 1)) ? ler('sensivel', 1) : 1;
let modo = 'nome'; // nome | garagem | corrida | pausa | fim | rede
let mundo = null, eu = 1, sessao = null;
let vez = 0; // muda a cada tentativa de sala: resposta atrasada não vale
let convite = new URLSearchParams(location.search).get('sala')?.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) ?? '';
const carga = document.getElementById('carga');
let cenario = null, cenarioDe = '', carregado = false;
let modelos = new Map();
let vitrine = null; // a nave da garagem
let parou = false; // a pausa é do anfitrião, não minha
let acumulado = 0, bipou = 0, mostrouFim = 0;

const acoes = {
  clique: () => { som.acordar(); som.clique(); },
  entrar(n) { nome = n.slice(0, 16); guardar('nome', nome); telas.inicio(); if (convite) entrar(convite); else irGaragem(); },
  trocarNome() { modo = 'nome'; telas.nome(nome, ''); },
  montar(e) {
    escolha = montagem(e); guardar('escolha', escolha);
    if (sessao) sessao.montar(escolha);
    irGaragem();
  },
  escolherProva(id) {
    prova = id; guardar('prova', id);
    cortina.trocar({ bioma: pistaPorId(id).bioma, pronto }, () => { if (sessao) sessao.escolherProva(id); else irGaragem(); });
  },
  sozinho() {
    let m = null;
    cortina.trocar({ bioma: pistaPorId(prova).bioma, minimo: 1.7, pronto, cartao: () => { m = criarCorrida({ semente: Math.random() * 2 ** 31, prova, pilotos: [{ id: 1, nome, ...escolha }] }); return cartaoDeFase(m, 1); } }, () => comecar(m, 1));
  },
  abrirSala,
  sairDaSala() { if (mundo) paraOMenu(sairDaSala); else sairDaSala(); },
  garagem() { paraOMenu(() => { if (sessao?.anfitriao) sessao.voltarASala(); irGaragem(); }); },
  mudouAba() { som.clique(); },
  continuar() { modo = 'corrida'; telas.fechar(); controles.soltarTudo(); controles.prender(); },
  pausar() { if (modo !== 'corrida') return; modo = 'pausa'; controles.soltarTudo(); controles.soltarMouse(); mostrarPausa(); },
  trocarSom() { som.acordar(); som.alternar(); if (modo === 'pausa') mostrarPausa(); else irGaragem(); },
  trocarAuto() { auto.ligado = !auto.ligado; guardar('tiro', auto); if (modo === 'pausa') mostrarPausa(); else if (modo === 'corrida') painel.avisar(auto.ligado ? 'Tiro automático' : 'Tiro manual', '', auto.ligado ? 'ouro' : '', 1); else irGaragem(); },
  trocarCadencia(i, v) { auto.cada[i] = v; if (v !== 'nao') auto.ligado = true; guardar('tiro', auto); irGaragem(); },
  trocarJeito() { arrasta = !arrasta; guardar('arrasta', arrasta); controles.arrasta = arrasta; irGaragem(); },
  trocarSensivel() { sensivel = SENSIVEL[(SENSIVEL.indexOf(sensivel) + 1) % 3]; guardar('sensivel', sensivel); controles.sensivel = sensivel; irGaragem(); },
  arrasta: () => arrasta,
  trocarInverte() { inverte = !inverte; guardar('inverte', inverte); controles.inverte = inverte; irGaragem(); },
  sozinha: (i) => auto.ligado && auto.cada[i] !== 'nao',
  // os comandos aparecem nas três primeiras partidas
  ensinar() { const n = ler('licoes', 0) | 0; if (n > 2) return false; guardar('licoes', n + 1); return true; },
};
const telas = criarTelas(document.getElementById('telas'), acoes);
const painel = criarPainel(noPainel, controles, acoes);
// a cena de trás já pode aparecer? A que falhou também aparece, com o aviso de tentar de novo
const pronto = () => carregado || carga.classList.contains('falhou');
const paraOMenu = (fazer) => cortina.trocar({ desenho: 'espiral', pronto }, fazer);
const mostrarPausa = () => telas.pausa({ sozinho: !sessao, som: som.ligado, auto });

let vezes = []; // quando cada arma atirou sozinha pela última vez
controles.automatico(() => {
  if (!auto.ligado || !mundo || modo !== 'corrida' || mundo.fase !== 'corrida') return null;
  const j = naveDe(mundo, eu), t = mundo.tempo;
  if (j?.estado !== 'voando') return null;
  return j.armas.map((_, i) => {
    if (auto.cada[i] === 'nao') return false;
    if (t < vezes[i].ate) return true; // segura um instante: com amigos, o comando atravessa a rede
    if (t - vezes[i].em < auto.cada[i] || !armaPronta(j, i) || !mirar(mundo, j, i)) return false;
    vezes[i] = { em: t, ate: t + 0.2 };
    return true;
  });
});
controles.inverte = inverte; controles.arrasta = arrasta; controles.sensivel = sensivel;
let soltou = 0; // quando o Esc soltou o mouse: o mesmo aperto não pode pausar e despausar
controles.aoSoltar = () => { soltou = performance.now(); acoes.pausar(); };
controles.aoTrocarAuto = acoes.trocarAuto;

function cenarioPara(id) {
  if (cenarioDe === id) return;
  cenario?.remover(); cenario = null;
  cenarioDe = id;
  const p = criarPista(id);
  palco.ambiente(p.dados.bioma);
  som.ambiente(p.dados.bioma);
  canvas.classList.add('chegando');
  carregado = false;
  carga.textContent = 'Carregando o cenário…'; carga.classList.remove('falhou');
  if (letrasProntas) erguer(p); else letras.then(() => { if (cenarioDe === id && !cenario) erguer(p); });
}
// as placas e as onomatopeias são pintadas com as letras do jogo: elas chegam antes. Sem elas, segue com a do aparelho
let letrasProntas = false;
const letras = Promise.race([Promise.all(['84px Estencil', 'italic 800 84px Saira'].map((f) => document.fonts.load(f))), new Promise((ok) => setTimeout(ok, 4000))]).catch(() => {}).then(() => { letrasProntas = true; });
function falhou() { carga.textContent = 'O cenário não carregou. Toque para tentar de novo.'; carga.classList.add('falhou'); }
carga.addEventListener('click', () => { if (!carga.classList.contains('falhou')) return; const id = cenarioDe; cenarioDe = ''; cenarioPara(id); });
function erguer(p) {
  try { cenario = criarCenario(p, palco); } catch (e) { console.error(e); falhou(); return; }
  // só mostra a cena com os desenhos compilados, para a largada não engasgar
  const este = cenario;
  frota.aquecer().then(() => {
    if (este !== cenario) return;
    aquecer();
    carregado = true; canvas.classList.remove('chegando');
    sessao?.cena?.(cenarioDe);
  });
}
function aquecer() { try { palco.aquecer(); } catch (e) { console.warn('aquecer:', e); } }
function limparModelos() {
  frota.limpar();
  modelos = new Map();
  efeitos.limpar();
  bichos.limpar();
}
function montarVitrine() {
  const p = criarPista(cenarioDe);
  const chave = JSON.stringify([escolha, cenarioDe, sessao?.eu]);
  if (vitrine?.chave === chave) return;
  vitrine?.modelo.tirar();
  const dados = NAVES.find((n) => n.id === escolha.nave);
  const q = p.arena ? p.nascer[9] : p.ponto(0, p.largada + 34);
  const modelo = frota.criar(dados, escolha.armas, corDaPessoa({ id: sessao?.eu || 1, cor: escolha.cor }));
  const y = p.superficie(q.x, q.z);
  vitrine = { chave, modelo, x: q.x, pista: p, y: y + 2.1, z: q.z, fogo: { id: 0, casco: dados.casco, altura: 2, vida: Object.values(dados.pecas).map((c) => c.vida), turbo: 0, fraca: 1, escudo: 0, protegida: 0, estado: 'voando' } };
  modelo.sombra.position.set(q.x, y + 0.4, q.z); modelo.sombra.scale.set(3.6, 1, 2.6);
}
function tirarVitrine() { vitrine?.modelo.tirar(); vitrine = null; }

function irGaragem() {
  controles.soltarMouse();
  modo = 'garagem'; mundo = null; mostrouFim = 0;
  document.body.classList.remove('correndo');
  noPainel.hidden = true;
  palco.cortar();
  tirarVitrine();
  limparModelos();
  const qual = sessao?.prova ?? prova;
  cenarioPara(qual);
  montarVitrine();
  som.faixa('garagem');
  if (carregado) sessao?.cena?.(cenarioDe);
  telas.garagem({ escolha, prova: qual, sala: sessao, nome, som: som.ligado, auto, inverte, arrasta, sensivel });
}

function comecar(m, id) {
  mundo = m; eu = id; modo = 'corrida';
  vezes = [0, 1].map(() => ({ em: -99, ate: -99 }));
  acumulado = 0; bipou = 4; mostrouFim = 0; parou = false;
  tirarVitrine();
  limparModelos();
  cenarioPara(m.prova);
  m.naves.forEach((j) => {
    const cor = corDe(m, j);
    modelos.set(j.id, frota.criar(j.dados, j.armas, cor));
    j.erroX = j.erroY = j.erroZ = 0;
  });
  palco.aliviar();
  if (carregado) aquecer();
  palco.cortar();
  telas.fechar();
  document.activeElement?.blur?.();
  controles.soltarTudo();
  document.body.classList.add('correndo');
  noPainel.hidden = false;
  painel.comecar(m, id);
  som.faixa('corrida', true);
}

// ---------- salas ----------
const ao = {
  mudou(s) {
    if (s !== sessao) return;
    if (s.parada && s.mundo && modo !== 'fim') { modo = 'pausa'; parou = true; controles.soltarTudo(); controles.soltarMouse(); telas.parada(); return; }
    // só a parada do anfitrião se desfaz sozinha; o menu que eu abri fica
    if (parou && !s.parada && modo === 'pausa' && s.mundo) acoes.continuar();
    if (!s.parada) parou = false;
    if (s.fase === 'sala' || modo === 'garagem' || modo === 'rede') irGaragem();
    else if (modo === 'fim') mostrarFim();
  },
  // com amigos o relógio não espera: o cartão é curto e a contagem ainda pega o fim
  comecou(m) {
    const s = sessao, id = s?.eu ?? 1;
    cortina.trocar({ bioma: m.pista.dados.bioma, minimo: 0.8, pronto, cartao: () => cartaoDeFase(m, id) }, () => {
      if (s !== sessao || s && s.mundo !== m) return;
      comecar(m, id);
      if (s?.parada) ao.mudou(s);
    });
  },
  caiu(motivo) {
    const { codigo, chave } = sessao;
    const corria = modo === 'corrida' || modo === 'pausa';
    sessao = null;
    cortina.abrir();
    if (motivo === 'sumiu') voltar(codigo, chave, corria); else { fecharCorrida(); telas.erro(motivo); }
  },
};
function fecharCorrida() {
  controles.soltarMouse(); modo = 'rede'; mundo = null; limparModelos(); noPainel.hidden = true; document.body.classList.remove('correndo'); cenarioPara(prova); montarVitrine(); }

async function comRede(fazer, texto, detalhe) {
  const minha = ++vez;
  fecharCorrida();
  telas.esperando(texto, detalhe);
  try {
    const rede = await import('./rede/sessao.js');
    const s = await fazer(rede);
    if (minha !== vez) { s.sair(); return null; }
    sessao = s;
    return s;
  } catch (e) {
    if (minha === vez) return { motivo: e.motivo ?? 'sem-internet' };
    return null;
  }
}
async function abrirSala() {
  const s = await comRede((r) => r.criarSala({ nome, escolha, prova, ao }), 'Abrindo a sala…');
  if (s?.motivo) return telas.erro(s.motivo);
  if (s) irGaragem();
}
async function entrar(codigo, chave = vagaDe(codigo)) {
  const s = await comRede((r) => r.entrarSala({ codigo, nome, escolha, chave, ao }), 'Procurando a sala…', codigo);
  if (s?.motivo) return telas.erro(s.motivo);
  if (s) { guardarVaga(); if (!s.mundo) irGaragem(); }
}
function guardarVaga() { try { sessionStorage.setItem('sucata:vaga', JSON.stringify([sessao.codigo, sessao.chave])); } catch { /* sem armazenamento */ } }
function vagaDe(codigo) { try { const [c, k] = JSON.parse(sessionStorage.getItem('sucata:vaga')); return c === codigo ? k : ''; } catch { return ''; } }
// a ligação caiu: tenta voltar ao mesmo lugar por meio minuto
async function voltar(codigo, chave, corria) {
  const ate = performance.now() + 28000;
  let motivo = 'sumiu';
  while (performance.now() < ate) {
    const s = await comRede((r) => r.entrarSala({ codigo, nome, escolha, chave, ao }), 'Voltando…', corria ? 'A ligação caiu. Um robô segura a sua nave.' : 'A ligação caiu.');
    if (!s) return;
    if (!s.motivo) { if (!s.mundo) irGaragem(); return; }
    motivo = s.motivo;
    if (motivo === 'cheia' || motivo === 'tirado') break;
    const minha = vez;
    await new Promise((ok) => setTimeout(ok, 1500));
    if (minha !== vez) return;
  }
  telas.erro(motivo === 'sala-nao-existe' ? 'sumiu' : motivo);
}
function sairDaSala() {
  vez++;
  sessao?.sair();
  sessao = null;
  if (convite) { convite = ''; history.replaceState(null, '', location.pathname); }
  irGaragem();
}

function mostrarFim() {
  if (!mundo) return;
  const lista = classificacao(mundo);
  const j = naveDe(mundo, eu);
  const chave = `recorde:${nome}:${mundo.prova}`;
  if (modo !== 'fim') {
    modo = 'fim';
    controles.soltarMouse();
    const antes = ler(chave, 0);
    mundo.novo = !mundo.pista.arena && j.chegada > 0 && (!antes || j.chegada < antes);
    if (mundo.novo) guardar(chave, Math.round(j.chegada * 10) / 10);
    noPainel.hidden = true;
    document.body.classList.remove('correndo');
  }
  telas.resultado({ lista, eu, prova: mundo.prova, sala: sessao, recorde: ler(chave, 0), novo: mundo.novo, percurso: mundo.pista.percurso });
}

// ---------- laço ----------
const eixo = new THREE.Quaternion(), ajuste = new THREE.Quaternion(), CIMA = new THREE.Vector3(0, 1, 0), FRENTE = new THREE.Vector3(1, 0, 0), DEITA = 0.5;
const normal = [0, 1, 0], deNormal = new THREE.Vector3();
const alvo = { x: 0, y: 0, z: 0 };

function desenharNaves(t, resto, dt) {
  for (const j of mundo.naves) {
    const o = modelos.get(j.id);
    const e = j.erro ?? { x: 0, y: 0, z: 0, giro: 0 };
    const x = j.x + j.vx * resto + e.x, y = j.y + j.vy * resto + e.y, z = j.z + j.vz * resto + e.z;
    j.erroX = x - j.x; j.erroY = y - j.y; j.erroZ = z - j.z;
    o.grupo.position.set(x, y + Math.sin(t * 3 + j.id) * 0.05, z);
    eixo.set(j.qx, j.qy, j.qz, j.qw);
    if (e.giro) eixo.premultiply(ajuste.setFromAxisAngle(CIMA, e.giro));
    // no mundo aberto a nave deita mais na curva; é só desenho, a física não muda
    if (mundo.pista.arena) eixo.multiply(ajuste.setFromAxisAngle(FRENTE, j.leme * DEITA * Math.min(1, j.altura / 8)));
    o.grupo.quaternion.copy(eixo);
    const giros = j.armas.map((_, i) => {
      if (j.dados.encaixes[i].dir !== 'torre') return 0;
      const q = mirar(mundo, j, i);
      if (!q) return 0;
      const dx = q.x - j.x, dz = q.z - j.z;
      return Math.atan2(-(dx * j.eixos.r[0] + dz * j.eixos.r[2]), dx * j.eixos.f[0] + dz * j.eixos.f[2]);
    });
    j.armas.forEach((a, i) => o.vestirArma(i, a, j.raro[i], j.elem[i]));
    o.atualizar(j, t, giros, dt);
    const chao = mundo.pista.superficie(x, z, y);
    mundo.pista.normal(x, z, normal, y);
    o.sombra.position.set(x, chao + 0.12, z);
    o.sombra.quaternion.setFromUnitVectors(CIMA, deNormal.set(...normal));
    const s = Math.max(1.6, 3.7 - (y - chao) * 0.16);
    o.sombra.scale.set(s, 1, s * 0.75);
    if (Math.abs(j.eixos.f[1]) < 0.7) o.sombra.rotateY(-Math.atan2(j.eixos.f[2], j.eixos.f[0]));
    if (j.id === eu) { alvo.x = x; alvo.y = y; alvo.z = z; }
  }
}

function andar(dt) {
  const comando = controles.ler(dt, naveDe(mundo, eu));
  acumulado = Math.min(acumulado + dt, 0.1);
  while (acumulado >= PASSO) {
    acumulado -= PASSO;
    if (sessao) sessao.passo(comando, PASSO);
    else {
      const j = naveDe(mundo, eu);
      // toque curto vale um passo só; segurado, vale todos
      if (!j.chegada) Object.assign(j.entrada, comando);
      passo(mundo, PASSO);
    }
    if (!mundo) return;
  }
}

let antes = performance.now();
let medida = { quadros: 0, desde: antes, fps: 0 };
function quadro(agora) {
  requestAnimationFrame(quadro);
  const dt = Math.min(0.1, (agora - antes) / 1000);
  antes = agora;
  const t = agora / 1000;
  cortina.quadro(dt);
  if (++medida.quadros && agora - medida.desde > 1000) medida = { quadros: 0, desde: agora, fps: Math.round(medida.quadros * 1000 / (agora - medida.desde)) };
  if (mundo) {
    // com amigos, o menu não para a corrida
    const parado = ((modo === 'pausa' || !carregado || cortina.fechada) && !sessao) || sessao?.parada;
    if (!parado) {
      andar(dt);
      if (!mundo) return;
      const j = naveDe(mundo, eu);
      for (const e of mundo.eventos.splice(0)) {
        efeitos.evento(e, mundo, modelos, j);
        if (e.t === 'solta') frota.soltarPeca(e.q, e.p, e);
        bichos.evento(e, mundo);
        painel.evento(e, mundo, j);
        som.evento(e, mundo, j);
        if (e.t === 'chegou' && e.q === eu) painel.avisar(j.lugar === 1 ? 'Primeiro lugar!' : `Chegou em ${j.lugar}º`, '', 'ouro', 3);
      }
      const conta = Math.ceil(-mundo.tempo);
      if (conta < bipou && conta >= 0 && conta < 4) { bipou = conta; som.bipe(conta === 0); }
      desenharNaves(t, acumulado, dt);
      frota.atualizar(mundo, dt, j);
      bichos.atualizar(mundo, dt, t);
      efeitos.atualizar(mundo, dt, t, j, modelos);
      palco.golpe(j.estado === 'voando' ? Math.max(0, 0.75 - j.casco / j.dados.casco * 1.6) : 0);
      if (j.chegada || modo === 'fim') palco.rodear(alvo, dt, { perto: 14, alto: 4.2, pista: mundo.pista });
      else palco.seguir(alvo, j.eixos, dt, { solta: !!mundo.pista.arena, nariz: mundo.pista.arena ? j.nariz * 0.4 + Math.asin(Math.max(-1, Math.min(1, j.eixos.f[1]))) * 0.6 : 0, leme: j.leme, ritmo: Math.hypot(j.vx, j.vy, j.vz) / (j.dados.vmax * (mundo.pista.arena ? 0.64 : 1)), turbo: j.turbo > 0, chao: mundo.pista.superficie, parede: mundo.pista.parede, teto: mundo.pista.tetos ? mundo.pista.teto : null, vl: -j.vx * j.eixos.f[2] + j.vz * j.eixos.f[0] });
      if (!noPainel.hidden) painel.atualizar(mundo, j, palco);
      if (mundo.fase === 'fim' && modo !== 'fim') { mostrouFim += dt; if (mostrouFim > 1.6 && !cortina.ativa) cortina.trocar({ desenho: 'espiral' }, mostrarFim); }
      som.atualizar(j, modo !== 'fim', mundo, dt);
    } else som.atualizar(null, false);
  } else if (vitrine) {
    vitrine.modelo.grupo.position.set(vitrine.x, vitrine.y + Math.sin(t * 2) * 0.12, vitrine.z);
    vitrine.modelo.grupo.rotation.set(Math.sin(t * 1.3) * 0.04, 0, Math.sin(t * 1.7) * 0.03);
    vitrine.modelo.atualizar(vitrine.fogo, t, [0, 0], dt);
    frota.atualizar({ pista: vitrine.pista }, dt, vitrine);
    palco.rodear(vitrine, dt, { painel: modo !== 'garagem' ? 0 : telas.sobe, perto: escolha.nave === 'gemea' ? 13 : 11 });
    som.atualizar(null, false);
  }
  cenario?.atualizar(mundo ?? PARADO, t, dt, palco.camera);
  if (cortina.fechada) return; // ninguém vê: a placa de vídeo descansa
  if (carregado && !cortina.ativa) palco.medir(dt);
  palco.desenhar(dt);
}
const PARADO = { tempo: 0, caixas: {}, barris: {}, naves: [], eventos: [] };

addEventListener('pointerdown', () => som.acordar(), { capture: true });
addEventListener('keydown', (e) => { som.acordar(); if (e.code === 'Escape' && !e.repeat && performance.now() - soltou > 300) { if (modo === 'corrida') acoes.pausar(); else if (modo === 'pausa' && !sessao?.parada) acoes.continuar(); } });
document.addEventListener('visibilitychange', () => {
  som.dormir(document.hidden);
  if (sessao) sessao.ausente(document.hidden);
  else if (document.hidden) acoes.pausar();
  antes = performance.now();
});
addEventListener('pagehide', () => { if (!sessao?.mundo) return; sessao.ausente(true); });
addEventListener('pageshow', () => sessao?.ausente(document.hidden));
// o celular pode tomar a placa de vídeo de uma aba escondida; o Three.js se refaz quando ela volta, e a sala continua
let semVideo = 0;
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); clearInterval(semVideo); semVideo = setInterval(() => { if (!document.hidden && !sessao) location.reload(); }, 5000); });
canvas.addEventListener('webglcontextrestored', () => clearInterval(semVideo));

cenarioPara(prova);
montarVitrine();
if (nome && convite) entrar(convite); else if (nome) irGaragem(); else telas.nome('', convite);
// para os testes no navegador
globalThis.jogo = { get mundo() { return mundo; }, get sessao() { return sessao; }, get modo() { return modo; }, get eu() { return eu; }, get fps() { return medida.fps; }, palco, frota, cortina };
requestAnimationFrame(quadro);
