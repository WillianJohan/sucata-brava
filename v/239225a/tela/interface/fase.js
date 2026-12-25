// O cartão entre a garagem e a partida: nome do mapa, o que vale e quem está no páreo.
import { corDe } from '../cena/naves.js';
import { el } from './comum.js';
import { icone } from './icones.js';

export function cartaoDeFase(m, eu) {
  const p = m.pista.dados;
  const gente = el('ul', {}, m.naves.map((j, i) => {
    const li = el('li', { class: j.id === eu ? 'eu' : '' }, el('i'), el('span', {}, j.nome));
    li.style.setProperty('--cor', corDe(m, j)); li.style.setProperty('--i', i);
    return li;
  }));
  return el('div', { class: 'fase' }, el('div', { class: 'letreiro' }, el('small', {}, p.arena ? 'Mundo aberto' : 'Corrida'), el('h2', {}, p.nome),
    el('p', {}, icone(p.arena ? 'caveira' : p.bioma), p.arena ? `Primeiro a ${p.meta} abates` : p.resumo)), gente);
}
