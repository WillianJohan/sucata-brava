// As telas fora da corrida: nome, garagem (que também é a sala), pausa, resultado e erros de ligação.
import { ARMAS, PERKS, armaPorId, perkPorId } from '../../nucleo/dados/armas.js';
import { MIRA, NAVES, navePorId } from '../../nucleo/dados/naves.js';
import { PISTAS, pistaPorId } from '../../nucleo/dados/pistas.js';
import { CORES } from '../cena/naves.js';
import { el, relogio } from './comum.js';

const ERROS = {
  'sala-nao-existe': ['Essa sala não existe', 'Confira o código ou peça um link novo.'],
  'sem-internet': ['Sem internet', 'Dá para correr sozinho enquanto a rede não volta.'],
  'sem-caminho': ['Os aparelhos não se acharam', 'Tentem no mesmo Wi-Fi, ou troquem de rede.'],
  cheia: ['Sala cheia', 'Já tem gente demais nessa largada.'],
  sumiu: ['A ligação caiu', 'Quem abriu a sala sumiu e não voltou.'],
  fechou: ['A sala fechou', 'Quem abriu a sala saiu do jogo.'],
  tirado: ['Você saiu da sala', 'Quem abriu a sala tirou você.'],
};
const faixa = (v, a, b) => Math.round(Math.max(0.08, Math.min(1, (v - a) / (b - a))) * 100);
const barras = (n) => [
  ['Velocidade', faixa(n.vmax, 66.5, 74.5)], ['Curva', faixa(n.giro, 0.95, 1.6)],
  ['Resistência', faixa(n.casco + n.pecas.asaE.vida * 2, 110, 290)], ['Peso', faixa(n.massa, 2, 7)],
];
export const linkDe = (codigo) => `${location.origin}${location.pathname}?sala=${codigo}`;

export function criarTelas(raiz, acoes) {
  const botao = (classe, texto, ao) => el('button', { type: 'button', class: classe, ao: () => { acoes.clique(); ao(); } }, texto);
  const abrir = (classe, ...filhos) => { const no = el('div', { class: `tela ${classe}` }, ...filhos); raiz.replaceChildren(no); return no; };
  const marca = () => el('h1', { class: 'marca' }, el('span', {}, 'Sucata'), el('span', {}, 'Brava'));

  function nome(atual, codigo) {
    const campo = el('input', { name: 'nome', maxlength: 16, value: atual, placeholder: 'Seu nome', autocomplete: 'nickname', enterkeyhint: 'go', 'aria-label': 'Seu nome' });
    const form = el('form', { class: 'entrada' }, campo, el('button', { class: 'principal' }, codigo ? 'Entrar na sala' : 'Entrar'));
    form.addEventListener('submit', (e) => { e.preventDefault(); const n = campo.value.trim(); if (!n) return campo.focus(); campo.blur(); acoes.clique(); acoes.entrar(n); });
    abrir('nome', marca(), el('p', { class: 'chamada' }, codigo ? `Te chamaram para correr na sala ${codigo}` : 'Corrida de naves de ferro-velho'), form);
  }

  // lista para trocar a arma de um encaixe ou o perk
  function escolher(titulo, detalhe, lista, atual, ao) {
    const fechar = () => fundo.remove();
    const fundo = el('div', { class: 'folha', ao: (e) => { if (e.target === fundo) fechar(); } }, el('div', { class: 'cartao' }, el('h2', {}, titulo), el('p', { class: 'suave' }, detalhe),
      el('div', { class: 'opcoes' }, lista.map((o) => el('button', { type: 'button', class: `opcao${o.id === atual ? ' atual' : ''}`, ao: () => { acoes.clique(); fechar(); ao(o.id); } }, el('span', { class: 'icone' }, o.icone), el('span', {}, el('b', {}, o.nome), el('small', {}, o.resumo)))))));
    raiz.append(fundo);
  }

  // a garagem. `sala`: null sozinho, ou a sessão aberta
  function garagem({ escolha, prova, sala, nome: meuNome, som, auto }) {
    const n = navePorId(escolha.nave);
    const i = NAVES.indexOf(n);
    const trocarNave = (passo) => { const nova = NAVES[(i + passo + NAVES.length) % NAVES.length]; acoes.montar({ ...escolha, nave: nova.id, armas: null }); };
    const encaixes = n.encaixes.map((e, k) => {
      const arma = armaPorId(escolha.armas[k]);
      return el('button', { type: 'button', class: 'encaixe', ao: () => { acoes.clique(); escolher(e.nome, `${MIRA[e.dir]}${e.peca ? '; se a peça cair, a arma vai junto' : ''}`, ARMAS, arma.id, (id) => acoes.montar({ ...escolha, armas: escolha.armas.map((a, q) => (q === k ? id : a)) })); } },
        el('small', {}, `${e.nome}${e.dir === 'tras' ? ' ↓' : e.dir === 'torre' ? ' ↻' : ' ↑'}`), el('span', { class: 'icone' }, arma.icone), el('b', {}, arma.nome));
    });
    const perk = perkPorId(escolha.perk);
    encaixes.push(el('button', { type: 'button', class: 'encaixe perk', ao: () => { acoes.clique(); escolher('Perk da largada', 'Usou, pega outro nas caixas da pista', PERKS, perk.id, (id) => acoes.montar({ ...escolha, perk: id })); } }, el('small', {}, 'Perk'), el('span', { class: 'icone' }, perk.icone), el('b', {}, perk.nome)));

    const mando = !sala || sala.anfitriao;
    const provas = el('div', { class: 'provas' }, PISTAS.map((p) => el('button', { type: 'button', class: p.id === prova ? 'atual' : '', disabled: !mando, ao: () => { acoes.clique(); acoes.escolherProva(p.id); } }, el('b', {}, p.nome), el('small', {}, p.resumo))));
    let rodape, turma = null;
    if (!sala) {
      rodape = el('div', { class: 'acoes' }, botao('principal', 'Correr sozinho', acoes.sozinho), botao('secundario', 'Com amigos', acoes.abrirSala));
    } else {
      const gente = el('ul', { class: 'gente' }, sala.jogadores.map((j) => {
        const bola = el('i'); bola.style.background = CORES[(j.id - 1) % CORES.length];
        return el('li', { class: j.pronto ? '' : 'fora' }, bola, el('span', {}, j.nome, el('small', {}, j.pronto ? navePorId(j.nave).nome : 'fora do jogo')), sala.anfitriao && j.id !== sala.eu ? el('button', { type: 'button', class: 'tirar', 'aria-label': `Tirar ${j.nome}`, ao: () => sala.tirar(j.id) }, '✕') : null);
      }));
      const falta = sala.jogadores.find((j) => !j.pronto);
      const convidar = botao('secundario', 'Mandar o link', () => mandarLink(sala.codigo, convidar));
      turma = el('div', { class: 'sala' }, el('p', { class: 'codigo' }, 'Sala ', el('b', {}, sala.codigo)), gente);
      rodape = sala.anfitriao
        ? el('div', { class: 'acoes' }, el('button', { type: 'button', class: 'principal', disabled: !!falta, ao: () => { acoes.clique(); sala.comecar(); } }, falta ? `Esperando ${falta.nome}` : 'Largar!'), convidar)
        : el('div', { class: 'acoes' }, el('p', { class: 'espera' }, sala.parada ? 'Quem abriu a sala saiu do jogo e já volta' : sala.esperando ? 'Corrida rolando. Você entra na próxima' : 'Esperando a largada…'), convidar);
    }
    const antigo = raiz.querySelector('.garagem .painel');
    const rolagem = antigo?.scrollTop ?? 0;
    const folha = raiz.querySelector('.folha');
    const no = abrir('garagem',
      el('header', {}, sala ? botao('curto', '‹ Sair', acoes.sairDaSala) : botao('curto', `✎ ${meuNome}`, acoes.trocarNome), el('span', { class: 'cantos' },
        botao(`curto${auto ? ' ligado' : ''}`, auto ? '🎯 Tiro automático' : '🎯 Tiro manual', acoes.trocarAuto), botao('curto', som ? '🔊' : '🔇', acoes.trocarSom))),
      el('div', { class: 'troca' }, botao('seta', '‹', () => trocarNave(-1)), botao('seta', '›', () => trocarNave(1))),
      el('div', { class: 'painel' }, turma,
        el('div', { class: 'ficha' }, el('h2', {}, n.nome), el('p', {}, n.resumo), el('div', { class: 'barras' }, barras(n).map(([t, v]) => { const b = el('i'); b.style.width = `${v}%`; return el('div', {}, el('small', {}, t), el('span', {}, b)); }))),
        el('div', { class: 'encaixes' }, encaixes), provas, rodape));
    no.querySelector('.painel').scrollTop = rolagem;
    if (folha) raiz.append(folha); // outra pessoa mexeu na sala: a lista que eu abri fica
  }

  async function mandarLink(codigo, no) {
    const url = linkDe(codigo);
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'Sucata Brava', text: 'Bora correr!', url });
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
    esperando(texto, detalhe = '') { abrir('meio', el('div', { class: 'cartao' }, el('div', { class: 'girando' }), el('h2', {}, texto), detalhe ? el('p', { class: 'suave' }, detalhe) : null, botao('secundario', 'Desistir', acoes.sairDaSala))); },
    erro(motivo) { const [t, d] = ERROS[motivo] ?? ERROS['sem-caminho']; abrir('meio', el('div', { class: 'cartao' }, el('h2', {}, t), el('p', { class: 'suave' }, d), botao('principal', 'Voltar à garagem', acoes.sairDaSala))); },
    pausa({ sozinho, som, auto }) {
      abrir('meio', el('div', { class: 'cartao' }, el('h2', {}, sozinho ? 'Pausa' : 'A corrida não para!'),
        botao('principal', 'Continuar', acoes.continuar), sozinho ? botao('secundario', 'Recomeçar', acoes.sozinho) : null,
        el('div', { class: 'dupla' }, botao('secundario', som ? '🔊 Som' : '🔇 Mudo', acoes.trocarSom), botao('secundario', auto ? '🎯 Automático' : '🎯 Manual', acoes.trocarAuto)),
        botao('secundario sair', 'Sair da corrida', acoes.sairDaSala)));
    },
    parada() { abrir('meio', el('div', { class: 'cartao' }, el('div', { class: 'girando' }), el('h2', {}, 'Corrida parada'), el('p', { class: 'suave' }, 'Quem abriu a sala saiu do jogo. Continua assim que voltar.'), botao('secundario', 'Sair', acoes.sairDaSala))); },
    resultado({ lista, eu, prova, sala, recorde, novo, percurso }) {
      const meu = lista.find((j) => j.id === eu);
      const falta = sala?.jogadores.find((j) => !j.pronto);
      const titulo = !meu ? 'Fim de corrida' : meu.lugar === 1 ? 'Vitória!' : meu.lugar <= 3 ? `${meu.lugar}º lugar, pódio!` : `${meu.lugar}º lugar`;
      abrir('fim', el('div', { class: 'cartao' }, el('h2', {}, titulo),
        el('p', { class: 'suave' }, pistaPorId(prova).nome, recorde ? ` · ${novo ? 'novo recorde' : 'seu recorde'} ${relogio(recorde)}` : ''),
        el('ol', { class: 'tabela' }, lista.map((j) => el('li', { class: j.id === eu ? 'eu' : '' }, el('b', {}, `${j.lugar}º`), el('span', {}, j.nome), el('small', {}, `${j.abates ? `💥${j.abates} ` : ''}${j.chegada ? relogio(j.chegada) : `faltou ${Math.max(0, Math.round(percurso - j.dist))} m`}`)))),
        el('div', { class: 'acoes' },
          !sala ? botao('principal', 'Correr de novo', acoes.sozinho) : sala.anfitriao ? el('button', { type: 'button', class: 'principal', disabled: !!falta, ao: () => { acoes.clique(); sala.comecar(); } }, falta ? `Esperando ${falta.nome}` : 'Largar de novo') : el('p', { class: 'espera' }, 'Esperando a próxima largada…'),
          botao('secundario', sala && !sala.anfitriao ? 'Trocar de nave' : 'Garagem', acoes.garagem))));
    },
  };
}
