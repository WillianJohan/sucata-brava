// O que cada comando faz, para o aparelho que a pessoa tem na mão: aparece em Opções, na pausa e no começo da partida.
import { el } from './comum.js';

const RATO = [['Mouse', 'aponta a nave'], ['W S', 'acelera e freia'], ['A D', 'rola de lado'], ['Clique', 'arma 1'], ['Direito', 'arma 2'], ['Espaço', 'perk'], ['R', 'tiro automático'], ['Esc', 'pausa']];
const DEITADO = [['Dedo direito', 'aponta a nave'], ['Dedo esquerdo', 'cima acelera, baixo freia, lado rola']];
const EM_PE = [['Dedo esquerdo', 'aponta a nave'], ['Alavanca', 'acelera e freia']];
export const temRato = () => matchMedia('(hover: hover) and (pointer: fine)').matches;

export function comandos() {
  const l = temRato() ? RATO : matchMedia('(orientation: landscape)').matches ? DEITADO : EM_PE;
  return el('dl', { class: `comandos${temRato() ? ' de-rato' : ''}` }, l.map(([tecla, faz]) => el('div', {}, el('dt', {}, tecla), el('dd', {}, faz))));
}
