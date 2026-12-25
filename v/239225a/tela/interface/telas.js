// As telas fora da corrida: nome, menu (em garagem.js), pausa, resultado e erros de ligação.
import { pistaPorId } from '../../nucleo/dados/pistas.js';
import { el, relogio } from './comum.js';
import { comandos } from './comandos.js';
import { criarGaragem } from './garagem.js';
import { icone } from './icones.js';

const ERROS = {
  'sala-nao-existe': ['Essa sala não existe', 'Confira o código ou peça um link novo.'],
  'sem-internet': ['Sem internet', 'Dá para jogar sozinho enquanto a rede não volta.'],
  'sem-caminho': ['Os aparelhos não se acharam', 'Tentem no mesmo Wi-Fi, ou troquem de rede.'],
  cheia: ['Sala cheia', 'Já tem gente demais nesse jogo.'],
  sumiu: ['A ligação caiu', 'Quem abriu a sala sumiu e não voltou.'],
  fechou: ['A sala fechou', 'Quem abriu a sala saiu do jogo.'],
  tirado: ['Você saiu da sala', 'Quem abriu a sala tirou você.'],
};
const TITULOS_ILHA = ['Dono da Ilha', 'Vice do Entulho', 'Pódio de sucata'];
export const linkDe = (codigo) => `${location.origin}${location.pathname}?sala=${codigo}`;
export function criarTelas(raiz, acoes) {
  let naIlha = false; // a última prova vista na garagem: muda as palavras da pausa e da espera
  const botao = (classe, conteudo, ao, extra = {}) => el('button', { type: 'button', class: classe, ...extra, ao: () => { acoes.clique(); ao(); } }, conteudo);
  const cartao = (...filhos) => el('div', { class: 'cartao' }, ...filhos);
  const abrir = (classe, ...filhos) => { const no = el('div', { class: `tela ${classe}` }, ...filhos); raiz.replaceChildren(no); return no; };
  const marca = () => el('h1', { class: 'marca' }, el('span', {}, 'Sucata'), ' ', el('span', {}, 'Brava'));

  function nome(atual, codigo) {
    const campo = el('input', { name: 'nome', maxlength: 16, value: atual, placeholder: 'Seu nome', autocomplete: 'nickname', enterkeyhint: 'go', 'aria-label': 'Seu nome' });
    const form = el('form', { class: 'entrada' }, campo, el('button', { class: 'principal' }, codigo ? 'Entrar na sala' : 'Entrar'));
    form.addEventListener('submit', (e) => { e.preventDefault(); const n = campo.value.trim(); if (!n) return campo.focus(); campo.blur(); acoes.clique(); acoes.entrar(n); });
    abrir('nome', el('div', { class: 'porta' }, marca(), el('p', { class: 'chamada' }, codigo ? ['Convite para a sala ', el('b', {}, codigo)] : 'Naves de ferro-velho na porrada'), form));
  }

  async function mandarLink(codigo, no) {
    const url = linkDe(codigo);
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'Sucata Brava', text: 'Vem jogar', url });
      else { await navigator.clipboard.writeText(url); no.textContent = 'Link copiado'; }
    } catch (e) {
      if (e.name === 'AbortError') return;
      const p = el('p', { class: 'link' }, url);
      no.replaceWith(p);
      getSelection().selectAllChildren(p);
    }
  }

  const garagem = criarGaragem({ raiz, acoes, botao, cartao, abrir, marca, mandarLink });

  return {
    nome,
    garagem(dados) { naIlha = !!pistaPorId(dados.prova)?.arena; garagem.mostrar(dados); },
    get sobe() { return garagem.sobe; },
    inicio: garagem.inicio,
    fechar() { raiz.replaceChildren(); },
    esperando(texto, detalhe = '') { abrir('meio', cartao(el('div', { class: 'girando' }), el('h2', {}, texto), detalhe ? el('p', { class: 'suave' }, detalhe) : null, botao('secundario', 'Desistir', acoes.sairDaSala))); },
    erro(motivo) { const [t, d] = ERROS[motivo] ?? ERROS['sem-caminho']; abrir('meio erro', cartao(icone('alerta', 'selo'), el('h2', {}, t), el('p', { class: 'suave' }, d), botao('principal', 'Voltar ao menu', acoes.sairDaSala))); },
    pausa({ sozinho, som, auto }) {
      abrir('meio', cartao(el('h2', {}, sozinho ? 'Pausa' : naIlha ? 'A briga não para' : 'A corrida não para'),
        botao('principal', 'Continuar', acoes.continuar), sozinho ? botao('secundario', 'Recomeçar', acoes.sozinho) : null,
        el('div', { class: 'dupla' }, botao('secundario', [icone(som ? 'som' : 'sem-som'), som ? 'Com som' : 'Mudo'], acoes.trocarSom), botao(`secundario${auto.ligado ? ' ligado' : ''}`, [icone('mira'), auto.ligado ? 'Tiro auto' : 'Tiro manual'], acoes.trocarAuto)),
        comandos(naIlha && acoes.arrasta()), botao('secundario sair', naIlha ? 'Sair da ilha' : 'Sair da corrida', acoes.sairDaSala)));
    },
    parada() { abrir('meio', cartao(el('div', { class: 'girando' }), el('h2', {}, naIlha ? 'Briga parada' : 'Corrida parada'), el('p', { class: 'suave' }, 'Quem abriu a sala saiu do jogo. Continua assim que voltar.'), botao('secundario', 'Sair', acoes.sairDaSala))); },
    resultado({ lista, eu, prova, sala, recorde, novo, percurso }) {
      const meu = lista.find((j) => j.id === eu), pista = pistaPorId(prova), ilha = !!pista.arena;
      const falta = sala?.jogadores.find((j) => !j.pronto) ?? sala?.carregando?.();
      const titulo = !meu ? 'Fim de jogo' : ilha ? TITULOS_ILHA[meu.lugar - 1] ?? `${meu.lugar}º lugar` : meu.lugar === 1 ? 'Vitória!' : meu.lugar <= 3 ? `${meu.lugar}º lugar · pódio` : `${meu.lugar}º lugar`;
      const abates = (j) => el('em', { title: 'Abates' }, icone('caveira'), String(j.abates));
      const marcas = (j) => (ilha ? [abates(j), el('span', { class: 'quedas' }, `${j.quedas} ${j.quedas === 1 ? 'queda' : 'quedas'}`)]
        : [j.abates ? abates(j) : null, j.chegada ? relogio(j.chegada) : `faltou ${Math.max(0, Math.round(percurso - j.dist))} m`]);
      abrir('fim', cartao(el('h2', {}, titulo),
        el('p', { class: 'suave' }, pista.nome, ilha ? ` · meta de ${pista.meta} abates` : recorde ? ` · ${novo ? 'novo recorde' : 'seu recorde'} ${relogio(recorde)}` : ''),
        el('ol', { class: 'tabela' }, lista.map((j) => el('li', { class: j.id === eu ? 'eu' : '' }, el('b', {}, `${j.lugar}º`), el('span', {}, j.nome), el('small', {}, marcas(j))))),
        el('div', { class: 'acoes' },
          !sala ? botao('principal', ilha ? 'Jogar de novo' : 'Correr de novo', acoes.sozinho) : sala.anfitriao ? el('button', { type: 'button', class: 'principal', disabled: !!falta, ao: () => { acoes.clique(); sala.comecar(); } }, falta ? `Esperando ${falta.nome}` : ilha ? 'Começar de novo' : 'Largar de novo') : el('p', { class: 'espera' }, 'Esperando a próxima…'),
          botao('secundario', sala && !sala.anfitriao ? 'Trocar de nave' : 'Menu', acoes.garagem))));
    },
  };
}
