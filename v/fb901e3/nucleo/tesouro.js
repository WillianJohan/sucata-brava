// Raridade e elemento das armas: o que sai dos baús e o prêmio de quem derruba bicho.
import { ARMAS, ELEMENTOS, armaPorId } from './dados/armas.js';

const POR_VAGA = (j) => (j.raro[0] <= j.raro[1] ? 0 : 1);
const elemDe = (m, arma, raro, atual) => atual || arma.elem || (raro >= 2 ? Object.keys(ELEMENTOS)[Math.floor(m.sorte() * 4)] : '');

// melhora a arma mais fraca da nave até pelo menos `raro`; `troca` põe outra arma no lugar
export function premiar(m, j, raro, { troca = false, caixa = -1, ate = 0 } = {}) {
  const i = POR_VAGA(j);
  if (troca) { j.armas[i] = ARMAS[Math.floor(m.sorte() * ARMAS.length)].id; j.elem[i] = ''; j.carga[i] = j.rajada[i] = j.feixe[i] = 0; }
  j.raro[i] = Math.min(4, Math.max(raro, j.raro[i] + 1));
  j.elem[i] = elemDe(m, armaPorId(j.armas[i]), j.raro[i], j.elem[i]);
  j.recarga[i] = Math.min(j.recarga[i], 0.4);
  m.eventos.push({ t: 'premio', q: j.id, i, arma: j.armas[i], raro: j.raro[i], elem: j.elem[i], caixa, ate });
}
// quem está atrás tira coisa melhor
export function sortearRaro(m, atras) {
  const s = m.sorte() + atras * 0.18;
  return s > 1.02 ? 4 : s > 0.88 ? 3 : s > 0.6 ? 2 : 1;
}
