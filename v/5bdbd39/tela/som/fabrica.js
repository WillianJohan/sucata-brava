// O Worker que sintetiza as amostras longe da tela.
import { RECEITAS, gerar } from './banco.js';

onmessage = ({ data: { nome, k } }) => {
  const receita = RECEITAS.find((r) => r[0] === nome);
  let dados = null;
  try { dados = gerar(receita, k); } catch (e) { console.warn('som', nome, e); }
  postMessage({ nome, sr: receita?.[2], dados }, dados ? [dados.buffer] : []);
};
