// As telas fora da corrida: nome, garagem (que também é a sala), pausa, resultado e erros de ligação.
import { ARMAS, PERKS, armaPorId, perkPorId } from '../../nucleo/dados/armas.js';
import { MIRA, NAVES, navePorId } from '../../nucleo/dados/naves.js';
import { PISTAS, pistaPorId } from '../../nucleo/dados/pistas.js';
import { CORES } from '../cena/naves.js';
import { el, relogio } from './comum.js';
import { icone } from './icones.js';

const ERROS = {
  'sala-nao-existe': ['Essa sala não existe', 'Confira o código ou peça um link novo.'],
  'sem-internet': ['Sem internet', 'Dá para correr sozinho enquanto a rede não volta.'],
  'sem-caminho': ['Os aparelhos não se acharam', 'Tentem no mesmo Wi-Fi, ou troquem de rede.'],
  cheia: ['Sala cheia', 'Já tem gente demais nessa largada.'],
  sumiu: ['A ligação caiu', 'Quem abriu a sala sumiu e não voltou.'],
  fechou: ['A sala fechou', 'Quem abriu a sala saiu do jogo.'],
  tirado: ['Você saiu da sala', 'Quem abriu a sala tirou você.'],
};
const BIOMAS = { deserto: 'Deserto', floresta: 'Floresta', caverna: 'Caverna' };
const biomaDe = (p) => p.bioma ?? p.dados?.bioma ?? 'deserto';
const faixa = (v, a, b) => Math.round(Math.max(0.08, Math.min(1, (v - a) / (b - a))) * 100);
const barras = (n) => [
  ['Velocidade', faixa(n.vmax, 66.5, 74.5)], ['Curva', faixa(n.giro, 0.95, 1.6)],
  ['Resistência', faixa(n.casco + n.pecas.asaE.vida * 2, 110, 290)], ['Peso', faixa(n.massa, 2, 7)],
];
export const linkDe = (codigo) => `${location.origin}${location.pathname}?sala=${codigo}`;

export function criarTelas(raiz, acoes) {
  const botao = (classe, conteudo, ao, extra = {}) => el('button', { type: 'button', class: classe, ...extra, ao: () => { acoes.clique(); ao(); } }, conteudo);
  const cartao = (...filhos) => el('div', { class: 'cartao' }, ...filhos);
  const abrir = (classe, ...filhos) => { const no = el('div', { class: `tela ${classe}` }, ...filhos); raiz.replaceChildren(no); return no; };
  const marca = () => el('h1', { class: 'marca' }, el('span', {}, 'Sucata'), ' ', el('span', {}, 'Brava'));

  function nome(atual, codigo) {
    const campo = el('input', { name: 'nome', maxlength: 16, value: atual, placeholder: 'Seu nome', autocomplete: 'nickname', enterkeyhint: 'go', 'aria-label': 'Seu nome' });
    const form = el('form', { class: 'entrada' }, campo, el('button', { class: 'principal' }, codigo ? 'Entrar na sala' : 'Entrar'));
    form.addEventListener('submit', (e) => { e.preventDefault(); const n = campo.value.trim(); if (!n) return campo.focus(); campo.blur(); acoes.clique(); acoes.entrar(n); });
    abrir('nome', el('div', { class: 'porta' }, marca(), el('p', { class: 'chamada' }, codigo ? ['Convite para a sala ', el('b', {}, codigo)] : 'Corrida de naves de ferro-velho'), form));
  }

  // lista para trocar a arma de um encaixe ou o perk
  function escolher(titulo, detalhe, lista, atual, ao) {
    const fechar = () => fundo.remove();
    const fundo = el('div', { class: 'folha', ao: (e) => { if (e.target === fundo) fechar(); } }, cartao(
      el('div', { class: 'cabeca' }, el('div', {}, el('h2', {}, titulo), el('p', { class: 'suave' }, detalhe)), botao('quadrado', icone('fechar'), fechar, { 'aria-label': 'Fechar' })),
      el('div', { class: 'opcoes' }, lista.map((o) => el('button', { type: 'button', class: `opcao${o.id === atual ? ' atual' : ''}`, ao: () => { acoes.clique(); fechar(); ao(o.id); } }, icone(o.id), el('span', {}, el('b', {}, o.nome), el('small', {}, o.resumo)))))));
    raiz.append(fundo);
  }

  // a garagem. `sala`: null sozinho, ou a sessão aberta
  function garagem({ escolha, prova, sala, nome: meuNome, som, auto }) {
    const n = navePorId(escolha.nave);
    const i = NAVES.indexOf(n);
    const trocarNave = (passo) => { const nova = NAVES[(i + passo + NAVES.length) % NAVES.length]; acoes.montar({ ...escolha, nave: nova.id, armas: null }); };
    const encaixe = (classe, onde, sentido, item, ao) => el('button', { type: 'button', class: `encaixe${classe}`, ao: () => { acoes.clique(); ao(); } },
      el('small', {}, el('span', {}, onde), sentido ? icone(sentido) : null), icone(item.id, 'grande'), el('b', {}, item.nome));
    const encaixes = n.encaixes.map((e, k) => {
      const arma = armaPorId(escolha.armas[k]);
      return encaixe('', e.nome, e.dir, arma, () => escolher(e.nome, `${MIRA[e.dir]}${e.peca ? '; se a peça cair, a arma vai junto' : ''}`, ARMAS, arma.id, (id) => acoes.montar({ ...escolha, armas: escolha.armas.map((a, q) => (q === k ? id : a)) })));
    });
    const perk = perkPorId(escolha.perk);
    encaixes.push(encaixe(' perk', 'Perk', '', perk, () => escolher('Perk da largada', 'Usou, pega outro nas caixas da pista', PERKS, perk.id, (id) => acoes.montar({ ...escolha, perk: id }))));

    const mando = !sala || sala.anfitriao;
    const provas = el('div', { class: 'provas' }, PISTAS.map((p) => el('button', { type: 'button', class: `bioma-${biomaDe(p)}${p.id === prova ? ' atual' : ''}`, disabled: !mando, 'aria-pressed': String(p.id === prova), title: BIOMAS[biomaDe(p)], ao: () => { acoes.clique(); acoes.escolherProva(p.id); } },
      icone(biomaDe(p)), el('span', {}, el('b', {}, p.nome), el('small', {}, `${BIOMAS[biomaDe(p)]} · ${p.resumo}`)))));
    let rodape, turma = null;
    if (!sala) {
      rodape = el('div', { class: 'acoes' }, botao('principal', 'Correr sozinho', acoes.sozinho), botao('secundario', 'Com amigos', acoes.abrirSala));
    } else {
      const gente = el('ul', { class: 'gente' }, sala.jogadores.map((j) => {
        const cor = el('i'); cor.style.background = CORES[(j.id - 1) % CORES.length];
        return el('li', { class: j.pronto ? '' : 'fora' }, cor, el('span', {}, j.nome, el('small', {}, j.pronto ? navePorId(j.nave).nome : 'fora do jogo')), sala.anfitriao && j.id !== sala.eu ? el('button', { type: 'button', class: 'tirar', 'aria-label': `Tirar ${j.nome}`, ao: () => sala.tirar(j.id) }, icone('fechar')) : null);
      }));
      const falta = sala.jogadores.find((j) => !j.pronto) ?? sala.carregando?.();
      const convidar = botao('secundario', [icone('copiar'), 'Mandar o link'], () => mandarLink(sala.codigo, convidar));
      turma = el('div', { class: 'sala' }, el('p', { class: 'codigo' }, 'Sala ', el('b', {}, sala.codigo)), gente);
      rodape = sala.anfitriao
        ? el('div', { class: 'acoes' }, el('button', { type: 'button', class: 'principal', disabled: !!falta, ao: () => { acoes.clique(); sala.comecar(); } }, falta ? `Esperando ${falta.nome}` : 'Largar'), convidar)
        : el('div', { class: 'acoes' }, el('p', { class: 'espera' }, sala.parada ? 'Quem abriu a sala saiu do jogo e já volta' : sala.esperando ? 'Corrida em andamento. Você entra na próxima' : 'Esperando a largada…'), convidar);
    }
    const antigo = raiz.querySelector('.garagem .painel');
    const rolagem = antigo?.scrollTop ?? 0;
    const folha = raiz.querySelector('.folha');
    const no = abrir('garagem',
      el('header', {}, sala ? botao('curto', [icone('esquerda'), el('span', {}, 'Sair')], acoes.sairDaSala) : botao('curto', [icone('lapis'), el('span', {}, meuNome)], acoes.trocarNome, { 'aria-label': `Trocar o nome (${meuNome})` }), el('span', { class: 'cantos' },
        botao(`curto${auto ? ' ligado' : ''}`, [icone('mira'), el('span', {}, auto ? 'Tiro auto' : 'Tiro manual')], acoes.trocarAuto, { 'aria-pressed': String(!!auto) }),
        botao('quadrado', icone(som ? 'som' : 'sem-som'), acoes.trocarSom, { 'aria-label': som ? 'Desligar o som' : 'Ligar o som' }))),
      el('div', { class: 'troca' }, botao('seta', icone('esquerda'), () => trocarNave(-1), { 'aria-label': 'Nave anterior' }), botao('seta', icone('direita'), () => trocarNave(1), { 'aria-label': 'Próxima nave' })),
      el('div', { class: 'painel' }, turma,
        el('div', { class: 'ficha' }, el('h2', {}, n.nome, el('small', {}, `${i + 1}/${NAVES.length}`)), el('p', {}, n.resumo), el('div', { class: 'barras' }, barras(n).map(([t, v]) => { const b = el('i'); b.style.width = `${v}%`; return el('div', {}, el('small', {}, t), el('span', {}, b)); }))),
        el('div', { class: 'encaixes' }, encaixes), provas, rodape));
    no.querySelector('.painel').scrollTop = rolagem;
    if (folha) raiz.append(folha); // outra pessoa mexeu na sala: a lista que eu abri fica
  }

  async function mandarLink(codigo, no) {
    const url = linkDe(codigo);
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'Sucata Brava', text: 'Corrida aberta', url });
      else { await navigator.clipboard.writeText(url); no.textContent = 'Link copiado'; }
    } catch (e) {
      if (e.name === 'AbortError') return;
      const p = el('p', { class: 'link' }, url);
      no.replaceWith(p);
      getSelection().selectAllChildren(p);
    }
  }

  return {
    nome, garagem,
    fechar() { raiz.replaceChildren(); },
    esperando(texto, detalhe = '') { abrir('meio', cartao(el('div', { class: 'girando' }), el('h2', {}, texto), detalhe ? el('p', { class: 'suave' }, detalhe) : null, botao('secundario', 'Desistir', acoes.sairDaSala))); },
    erro(motivo) { const [t, d] = ERROS[motivo] ?? ERROS['sem-caminho']; abrir('meio erro', cartao(icone('alerta', 'selo'), el('h2', {}, t), el('p', { class: 'suave' }, d), botao('principal', 'Voltar à garagem', acoes.sairDaSala))); },
    pausa({ sozinho, som, auto }) {
      abrir('meio', cartao(el('h2', {}, sozinho ? 'Pausa' : 'A corrida não para'),
        botao('principal', 'Continuar', acoes.continuar), sozinho ? botao('secundario', 'Recomeçar', acoes.sozinho) : null,
        el('div', { class: 'dupla' }, botao('secundario', [icone(som ? 'som' : 'sem-som'), som ? 'Com som' : 'Mudo'], acoes.trocarSom), botao(`secundario${auto ? ' ligado' : ''}`, [icone('mira'), auto ? 'Tiro auto' : 'Tiro manual'], acoes.trocarAuto)),
        botao('secundario sair', 'Sair da corrida', acoes.sairDaSala)));
    },
    parada() { abrir('meio', cartao(el('div', { class: 'girando' }), el('h2', {}, 'Corrida parada'), el('p', { class: 'suave' }, 'Quem abriu a sala saiu do jogo. Continua assim que voltar.'), botao('secundario', 'Sair', acoes.sairDaSala))); },
    resultado({ lista, eu, prova, sala, recorde, novo, percurso }) {
      const meu = lista.find((j) => j.id === eu);
      const falta = sala?.jogadores.find((j) => !j.pronto) ?? sala?.carregando?.();
      const titulo = !meu ? 'Fim de corrida' : meu.lugar === 1 ? 'Vitória' : meu.lugar <= 3 ? `${meu.lugar}º lugar · pódio` : `${meu.lugar}º lugar`;
      abrir('fim', cartao(el('h2', {}, titulo),
        el('p', { class: 'suave' }, pistaPorId(prova).nome, recorde ? ` · ${novo ? 'novo recorde' : 'seu recorde'} ${relogio(recorde)}` : ''),
        el('ol', { class: 'tabela' }, lista.map((j) => el('li', { class: j.id === eu ? 'eu' : '' }, el('b', {}, `${j.lugar}º`), el('span', {}, j.nome),
          el('small', {}, j.abates ? el('em', { title: 'Abates' }, icone('mira'), String(j.abates)) : null, j.chegada ? relogio(j.chegada) : `faltou ${Math.max(0, Math.round(percurso - j.dist))} m`)))),
        el('div', { class: 'acoes' },
          !sala ? botao('principal', 'Correr de novo', acoes.sozinho) : sala.anfitriao ? el('button', { type: 'button', class: 'principal', disabled: !!falta, ao: () => { acoes.clique(); sala.comecar(); } }, falta ? `Esperando ${falta.nome}` : 'Largar de novo') : el('p', { class: 'espera' }, 'Esperando a próxima largada…'),
          botao('secundario', sala && !sala.anfitriao ? 'Trocar de nave' : 'Garagem', acoes.garagem))));
    },
  };
}
