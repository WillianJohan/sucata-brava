// Prepara as amostras aos poucos, em fatias curtas, para não engasgar a tela. O essencial sai primeiro.
import { sorteio } from './sintese.js';
import { EFEITOS } from './efeitos.js';
import { CARTUM } from './cartum.js';
import { INSTRUMENTOS, LACOS } from './mundo.js';

export const RECEITAS = [...EFEITOS, ...CARTUM, ...LACOS, ...INSTRUMENTOS];
const semente = (nome, k) => [...nome].reduce((s, c) => Math.imul(s ^ c.charCodeAt(0), 16777619), 2166136261 + k * 7919);
export const gerar = ([nome, , sr, , fazer], k) => fazer(sr, sorteio(semente(nome, k)), k);

// com `oficina`, a síntese roda num Worker e a tela não sente; sem ele (ou se falhar), em fatias aqui mesmo
export function criarBanco(ctx, oficina = false) {
  const prontas = new Map(); // nome -> [AudioBuffer]
  let fila = [], relogio = 0;
  const pedidas = new Set(), nomes = new Set();
  const medida = { ms: 0, bytes: 0, piorFatia: 0 };

  function guardar(nome, sr, dados, ms) {
    const b = ctx.createBuffer(1, dados.length, sr);
    b.getChannelData(0).set(dados);
    medida.ms += ms; medida.bytes += dados.length * 4; medida.piorFatia = Math.max(medida.piorFatia, ms);
    (prontas.get(nome) ?? prontas.set(nome, []).get(nome)).push(b);
  }
  function fazer([receita, k]) {
    const antes = performance.now();
    const dados = gerar(receita, k);
    guardar(receita[0], receita[2], dados, performance.now() - antes);
  }
  function fatia() {
    relogio = 0;
    const antes = performance.now();
    while (fila.length && performance.now() - antes < 7) fazer(fila.shift());
    seguir();
  }
  let obreiro = null, naMao = null;
  if (oficina) {
    try {
      obreiro = new Worker(new URL('./fabrica.js', import.meta.url), { type: 'module' });
      obreiro.onmessage = ({ data }) => { naMao = null; if (data.dados) guardar(data.nome, data.sr, data.dados, 0); seguir(); };
      obreiro.onerror = (e) => { e.preventDefault?.(); obreiro.terminate(); obreiro = null; if (naMao) fila.unshift(naMao); naMao = null; seguir(); };
    } catch { obreiro = null; }
  }
  function seguir() {
    if (!fila.length) return;
    if (!obreiro) { relogio ||= setTimeout(fatia, 12); return; }
    if (!naMao) { naMao = fila.shift(); obreiro.postMessage({ nome: naMao[0][0], k: naMao[1] }); }
  }
  // leva: número (ordem de preparo) ou nome de bioma. Primeiro uma variante de cada, depois as outras.
  function pedir(levas) {
    const novas = [];
    for (const leva of levas) {
      if (pedidas.has(leva)) continue;
      pedidas.add(leva);
      // um som pode servir a mais de um bioma: só é preparado uma vez
      const deLa = RECEITAS.filter((r) => [r[3]].flat().includes(leva) && !nomes.has(r[0]));
      for (const r of deLa) nomes.add(r[0]);
      for (let k = 0; k < 8; k++) for (const r of deLa) if (k < r[1]) novas.push([r, k]);
    }
    // o bioma pedido agora passa na frente do que ainda é detalhe
    if (typeof levas[0] === 'string') { const i = fila.findIndex(([r]) => r[3] !== 0); fila.splice(i < 0 ? fila.length : i, 0, ...novas); } else fila.push(...novas);
    seguir();
  }
  return {
    pedir, medida,
    tudo() { while (fila.length) fazer(fila.shift()); }, // para os testes
    get faltam() { return fila.length + !!naMao; },
    get noWorker() { return !!obreiro; },
    // uma variante ao acaso, sem repetir a última
    pegar(nome) {
      const l = prontas.get(nome);
      if (!l) return null;
      let i = (Math.random() * l.length) | 0;
      if (l.length > 1 && i === l.ultima) i = (i + 1) % l.length;
      l.ultima = i;
      return l[i];
    },
  };
}
