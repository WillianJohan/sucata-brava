// O menu do jogo. O início só tem a nave, o mapa e o Jogar; peças, mapas e opções ficam cada um na sua tela.
// `sala`: null sozinho, ou a sessão aberta.
import { ARMAS, ELEMENTOS, PERKS, armaPorId, perkPorId } from '../../nucleo/dados/armas.js';
import { CORES, MIRA, NAVES, navePorId } from '../../nucleo/dados/naves.js';
import { PISTAS, pistaPorId } from '../../nucleo/dados/pistas.js';
import { corDaPessoa } from '../cena/naves.js';
import { el } from './comum.js';
import { comandos, temRato } from './comandos.js';
import { icone } from './icones.js';

const BIOMAS = { deserto: 'Deserto', floresta: 'Floresta', caverna: 'Caverna', arena: 'Mundo aberto' };
const TITULOS = { oficina: 'Oficina', mapas: 'Mapas', opcoes: 'Opções', tiro: 'Tiro automático' };
const CADA = [['nao', 'Manual'], [0, 'Sempre'], [3, '3 s'], [6, '6 s'], [10, '10 s']]; // de quanto em quanto tempo a arma atira sozinha
const biomaDe = (p) => p.bioma ?? 'deserto';
const faixa = (v, a, b) => Math.round(Math.max(0.08, Math.min(1, (v - a) / (b - a))) * 100);
const barras = (n) => [
  ['Velocidade', faixa(n.vmax, 66.5, 74.5)], ['Curva', faixa(n.giro, 0.95, 1.6)],
  ['Resistência', faixa(n.casco + n.pecas.asaE.vida * 2, 110, 290)], ['Peso', faixa(n.massa, 2, 7)],
];
// selo do elemento que a arma traz de fábrica
function selo(item) {
  if (!item.elem) return null;
  const e = ELEMENTOS[item.elem], no = el('span', { class: 'elem', title: e.nome }, icone(item.elem), e.nome);
  no.style.setProperty('--cor', e.cor);
  return no;
}

export function criarGaragem({ raiz, acoes, botao, cartao, abrir, marca, mandarLink }) {
  let aba = 'inicio', antes = '', dados = null;
  const ir = (nova) => { aba = nova; mostrar(dados); acoes.mudouAba(); };

  // lista para trocar a arma de um encaixe ou o perk
  function escolher(titulo, detalhe, lista, atual, ao) {
    const fechar = () => fundo.remove();
    const fundo = el('div', { class: 'folha', ao: (e) => { if (e.target === fundo) fechar(); } }, cartao(
      el('div', { class: 'cabeca' }, el('div', {}, el('h2', {}, titulo), el('p', { class: 'suave' }, detalhe)), botao('quadrado', icone('fechar'), fechar, { 'aria-label': 'Fechar' })),
      el('div', { class: 'opcoes' }, lista.map((o) => el('button', { type: 'button', class: `opcao${o.id === atual ? ' atual' : ''}`, ao: () => { acoes.clique(); fechar(); ao(o.id); } }, icone(o.id), el('span', {}, el('b', {}, o.nome, selo(o)), el('small', {}, o.resumo)))))));
    raiz.append(fundo);
  }

  function cartaDoMapa(p, extra, ao) {
    return el('button', { type: 'button', class: `mapa bioma-${biomaDe(p)}${extra.classe ?? ''}`, disabled: !!extra.preso, ...(extra.aria ?? {}), ao: () => { acoes.clique(); ao(); } },
      icone(p.arena ? 'caveira' : biomaDe(p), 'figura'), el('span', {}, el('b', {}, p.arena ? BIOMAS.arena : p.nome), el('small', {}, p.arena ? `${p.nome} · ${p.resumo}` : `${BIOMAS[biomaDe(p)]} · ${p.resumo}`)), extra.seta ? icone('direita', 'vai') : null);
  }

  function oficina({ escolha, sala }, n) {
    const minha = corDaPessoa({ id: sala?.eu ?? 1, cor: escolha.cor });
    const cores = el('div', { class: 'cores', role: 'group', 'aria-label': 'Cor da nave' }, CORES.map((c, k) => {
      const b = botao(c === minha ? 'atual' : '', '', () => acoes.montar({ ...escolha, cor: k }), { 'aria-label': `Cor ${k + 1}`, 'aria-pressed': String(c === minha) });
      b.style.setProperty('--cor', c);
      return b;
    }));
    const encaixe = (classe, onde, sentido, item, ao) => el('button', { type: 'button', class: `encaixe${classe}`, ao: () => { acoes.clique(); ao(); } },
      el('small', {}, el('span', {}, onde), sentido ? icone(sentido) : null), icone(item.id, 'grande'), el('b', {}, item.nome), selo(item));
    const encaixes = n.encaixes.map((e, k) => {
      const arma = armaPorId(escolha.armas[k]);
      return encaixe('', e.nome, e.dir, arma, () => escolher(e.nome, `${MIRA[e.dir]}${e.peca ? '; se a peça cair, a arma vai junto' : ''}`, ARMAS, arma.id, (id) => acoes.montar({ ...escolha, armas: escolha.armas.map((a, q) => (q === k ? id : a)) })));
    });
    const perk = perkPorId(escolha.perk);
    encaixes.push(encaixe(' perk', 'Perk', '', perk, () => escolher('Perk da largada', 'Usou, pega outro nas caixas', PERKS, perk.id, (id) => acoes.montar({ ...escolha, perk: id }))));
    return [
      el('div', { class: 'ficha' }, el('p', {}, n.resumo), el('div', { class: 'barras' }, barras(n).map(([t, v]) => { const b = el('i'); b.style.width = `${v}%`; return el('div', {}, el('small', {}, t), el('span', {}, b)); }))),
      cores, el('div', { class: 'encaixes' }, encaixes), botao('ajuste', [icone('mira'), el('span', {}, 'Tiro automático'), icone('direita', 'vai')], () => ir('tiro'))];
  }

  function mapas({ prova }) {
    const carta = (p) => cartaDoMapa(p, { classe: p.id === prova ? ' atual' : '', aria: { 'aria-pressed': String(p.id === prova) } }, () => { aba = 'inicio'; if (p.id === prova) ir('inicio'); else acoes.escolherProva(p.id); });
    return [el('div', { class: 'provas' }, PISTAS.filter((p) => p.arena).map(carta), el('h3', {}, 'ou uma corrida'), PISTAS.filter((p) => !p.arena).map(carta))];
  }

  // cada arma escolhe se atira sozinha quando alguém entra na mira, e de quanto em quanto tempo
  function tiro({ escolha, auto }, n) {
    const linha = (k) => {
      const arma = armaPorId(escolha.armas[k]);
      return el('div', { class: 'cadencia' }, el('p', {}, icone(arma.id), el('b', {}, arma.nome), el('small', {}, n.encaixes[k].nome)),
        el('div', { class: 'fatias' }, CADA.map(([v, t]) => botao(auto.cada[k] === v ? 'atual' : '', t, () => acoes.trocarCadencia(k, v), { 'aria-pressed': String(auto.cada[k] === v) }))));
    };
    return [botao(`ajuste${auto.ligado ? ' ligado' : ''}`, [icone('mira'), el('span', {}, 'Atirar sozinho'), el('b', {}, auto.ligado ? 'Ligado' : 'Desligado')], acoes.trocarAuto, { 'aria-pressed': String(auto.ligado) }),
      el('div', { class: `cadencias${auto.ligado ? '' : ' apagado'}` }, n.encaixes.map((_, k) => linha(k))), el('p', { class: 'suave' }, 'Só dispara com alguém na mira. O botão da arma e o perk continuam seus.')];
  }

  const opcoes = ({ nome, som, auto, inverte, arrasta, sensivel, sala }) => [el('div', { class: 'ajustes' },
    sala ? null : botao('ajuste', [icone('lapis'), el('span', {}, 'Nome'), el('b', {}, nome)], acoes.trocarNome),
    botao('ajuste', [icone(som ? 'som' : 'sem-som'), el('span', {}, 'Som'), el('b', {}, som ? 'Ligado' : 'Mudo')], acoes.trocarSom, { 'aria-pressed': String(!!som) }),
    botao('ajuste', [icone('mira'), el('span', {}, 'Tiro automático'), el('b', {}, auto.ligado ? 'Ligado' : 'Desligado')], () => ir('tiro')),
    temRato() ? null : botao('ajuste', [icone('esquerda'), el('span', {}, 'Pilotar'), el('b', {}, arrasta ? 'Arrastar a mira' : 'Alavanca')], acoes.trocarJeito),
    botao('ajuste', [icone('ajustes'), el('span', {}, 'Sensibilidade'), el('b', {}, sensivel < 1 ? 'Baixa' : sensivel > 1 ? 'Alta' : 'Normal')], acoes.trocarSensivel),
    botao('ajuste', [icone('cima'), el('span', {}, 'Empurrar para cima'), el('b', {}, inverte ? 'Desce' : 'Sobe')], acoes.trocarInverte, { 'aria-pressed': String(!!inverte) })), comandos(arrasta)];

  function turma(sala) {
    const gente = el('ul', { class: 'gente' }, sala.jogadores.map((j) => {
      const cor = el('i'); cor.style.background = corDaPessoa(j);
      return el('li', { class: j.pronto ? '' : 'fora' }, cor, el('span', {}, j.nome, el('small', {}, j.pronto ? navePorId(j.nave).nome : 'fora do jogo')), sala.anfitriao && j.id !== sala.eu ? el('button', { type: 'button', class: 'tirar', 'aria-label': `Tirar ${j.nome}`, ao: () => sala.tirar(j.id) }, icone('fechar')) : null);
    }));
    return el('div', { class: 'sala' }, el('p', { class: 'codigo' }, 'Sala ', el('b', {}, sala.codigo)), gente);
  }

  function inicio({ sala }, pista) {
    const mando = !sala || sala.anfitriao, falta = sala && (sala.jogadores.find((j) => !j.pronto) ?? sala.carregando?.());
    const jogar = !sala ? botao('principal', 'Jogar', acoes.sozinho)
      : sala.anfitriao ? botao('principal', falta ? `Esperando ${falta.nome}` : pista.arena ? 'Começar' : 'Largar', () => sala.comecar(), { disabled: !!falta })
        : el('p', { class: 'espera' }, sala.parada ? 'Quem abriu a sala saiu do jogo e já volta' : sala.esperando ? 'Jogo em andamento. Você entra no próximo' : pista.arena ? 'Esperando começar…' : 'Esperando a largada…');
    const convidar = sala ? botao('secundario', [icone('copiar'), 'Mandar o link'], () => mandarLink(sala.codigo, convidar)) : botao('secundario', [icone('gente'), 'Com amigos'], acoes.abrirSala);
    return el('div', { class: 'inicio' }, sala ? turma(sala) : null, cartaDoMapa(pista, { preso: !mando, seta: mando }, () => ir('mapas')), jogar,
      el('div', { class: 'dupla' }, botao('secundario', [icone('solda'), 'Oficina'], () => ir('oficina')), convidar));
  }

  function mostrar(d) {
    dados = d;
    const { escolha, prova, sala } = d, n = navePorId(escolha.nave), i = NAVES.indexOf(n), pista = pistaPorId(prova);
    if (aba === 'mapas' && sala && !sala.anfitriao) aba = 'inicio';
    const trocarNave = (passo) => acoes.montar({ ...escolha, nave: NAVES[(i + passo + NAVES.length) % NAVES.length].id, armas: null });
    const noInicio = aba === 'inicio', mudou = aba !== antes;
    const rolagem = mudou ? 0 : raiz.querySelector('.garagem .painel')?.scrollTop ?? 0;
    const folha = mudou ? null : raiz.querySelector('.folha');
    antes = aba;
    const no = abrir(`garagem aba-${aba}${mudou ? ' entra' : ''}${sala ? ' com-sala' : ''}`,
      el('header', {}, !noInicio ? botao('curto', [icone('esquerda'), el('span', {}, TITULOS[aba])], () => ir(aba === 'tiro' ? 'oficina' : 'inicio'), { 'aria-label': `Voltar de ${TITULOS[aba]}` })
        : sala ? botao('curto', [icone('esquerda'), el('span', {}, 'Sair')], acoes.sairDaSala) : marca(),
      noInicio ? botao('quadrado', icone('ajustes'), () => ir('opcoes'), { 'aria-label': 'Opções' }) : null),
      el('div', { class: 'troca' }, botao('seta', icone('esquerda'), () => trocarNave(-1), { 'aria-label': 'Nave anterior' }),
        el('h2', { class: 'placa' }, n.nome, el('span', { 'aria-label': `${i + 1} de ${NAVES.length}` }, NAVES.map((_, k) => el('i', { class: k === i ? 'eu' : '' })))),
        botao('seta', icone('direita'), () => trocarNave(1), { 'aria-label': 'Próxima nave' })),
      noInicio ? inicio(d, pista) : el('div', { class: 'painel' }, aba === 'oficina' ? oficina(d, n) : aba === 'mapas' ? mapas(d) : aba === 'tiro' ? tiro(d, n) : opcoes(d)));
    const painel = no.querySelector('.painel');
    if (painel) painel.scrollTop = rolagem;
    if (folha) raiz.append(folha); // outra pessoa mexeu na sala: a lista que eu abri fica
  }
  return {
    mostrar,
    inicio() { aba = 'inicio'; },
    // quanto a nave sobe na tela em pé, em alturas de tela, para ficar no vão que sobra
    get sobe() { return aba === 'mapas' ? 0.25 : aba === 'inicio' && !dados?.sala ? 0.11 : 0.19; },
  };
}
