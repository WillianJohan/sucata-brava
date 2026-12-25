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
export const texto = (no, t) => { if (no.textContent !== t) no.textContent = t; };
