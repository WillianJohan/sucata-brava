// O que cada comando faz, para o aparelho que a pessoa tem na mão: aparece em Opções, na pausa e no começo da partida.
import { el } from './comum.js';

const RATO = [['Mouse', 'leva a mira, a nave vai atrás'], ['W S', 'acelera e freia'], ['A D', 'desvia de lado'], ['Clique', 'arma 1'], ['Direito', 'arma 2'], ['Espaço', 'perk'], ['R', 'tiro automático'], ['Esc', 'pausa']];
const ALAVANCA = ['Dedo esquerdo', 'empurra para onde ir; soltou, nivela'], ARRASTO = ['Dedo esquerdo', 'arrasta a mira, a nave vai atrás'], GAS = ['Alavanca', 'acelera e freia'];
export const temRato = () => matchMedia('(hover: hover) and (pointer: fine)').matches;

export function comandos(arrasta) {
  const l = temRato() ? RATO : [arrasta ? ARRASTO : ALAVANCA, GAS];
  return el('dl', { class: `comandos${temRato() ? ' de-rato' : ''}` }, l.map(([tecla, faz]) => el('div', {}, el('dt', {}, tecla), el('dd', {}, faz))));
}
