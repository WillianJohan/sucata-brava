// Cria um elemento: el('button', { class: 'x', ao: () => {} }, 'texto', outro)
export function el(nome, atributos = {}, ...filhos) {
  const no = document.createElement(nome);
  for (const [k, v] of Object.entries(atributos)) {
    if (k === 'ao') no.addEventListener('click', v);
    else if (k in no && typeof v === 'boolean') no[k] = v;
    else if (v !== undefined && v !== null) no.setAttribute(k, v);
  }
  no.append(...filhos.flat().filter((f) => f !== null && f !== undefined && f !== false));
  return no;
}
export const relogio = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}.${Math.floor((s % 1) * 10)}`;

// Os de baixo são para o painel, que roda a cada quadro: só tocam no DOM quando o valor muda.
const ultimo = new WeakMap();
function mudou(no, chave, v) {
  let c = ultimo.get(no);
  if (!c) ultimo.set(no, c = {});
  if (c[chave] === v) return false;
  c[chave] = v;
  return true;
}
export const texto = (no, t) => { if (mudou(no, 'texto', t)) no.textContent = t; };
export const atributo = (no, nome, v) => { if (mudou(no, nome, v)) no.setAttribute(nome, v); };
export const estilo = (no, nome, v) => { if (mudou(no, `estilo ${nome}`, v)) no.style.setProperty(nome, v); };
export const liga = (no, nome, sim) => { if (mudou(no, `classe ${nome}`, !!sim)) no.classList.toggle(nome, !!sim); };
