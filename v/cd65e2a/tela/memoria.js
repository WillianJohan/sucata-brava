// O que fica no navegador entre partidas. Em aba anônima o armazenamento pode falhar; o jogo segue sem ele.
const PREFIXO = 'sucata:';

export function ler(nome, padrao) {
  try { return JSON.parse(localStorage.getItem(PREFIXO + nome)) ?? padrao; } catch { return padrao; }
}
export function guardar(nome, valor) {
  try { localStorage.setItem(PREFIXO + nome, JSON.stringify(valor)); } catch { /* sem armazenamento */ }
}
