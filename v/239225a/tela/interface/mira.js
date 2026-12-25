// A mira: o anel mostra para onde o bico aponta, a linha é o horizonte, o número é a altura, e o colchete prende quem as armas pegam.
import { mirar } from '../../nucleo/combate.js';
import { el, estilo, liga, texto } from './comum.js';

const LONGE = 80; // a quantos metros à frente da nave a mira fica
const FIM = 1150; // onde o mar acaba para a câmera: do alto, o horizonte desce
const ANEL = '<svg viewBox="-40 -40 80 80" aria-hidden="true"><g class="fundo"><path d="M-22 -10A24 24 0 0 1 22 -10M22 10A24 24 0 0 1 -22 10M-34 0H-26M34 0H26M0 -34V-27M0 34V27"/><circle r="2.6"/></g><g class="traco"><path d="M-22 -10A24 24 0 0 1 22 -10M22 10A24 24 0 0 1 -22 10M-34 0H-26M34 0H26M0 -34V-27M0 34V27"/><circle r="2.6"/></g></svg>';
const COLCHETE = '<svg viewBox="-50 -50 100 100" aria-hidden="true"><path class="fundo" d="M-44 -22V-44H-22M22 -44H44V-22M44 22V44H22M-22 44H-44V22"/><path class="traco" d="M-44 -22V-44H-22M22 -44H44V-22M44 22V44H22M-22 44H-44V22"/></svg>';

export function criarMira(guia) {
  const anel = el('div', { class: 'mira' }), alvo = el('div', { class: 'preso' }), horizonte = el('i', { class: 'horizonte' }), ponteiro = el('i', { class: 'ponteiro' }), cota = el('b', { class: 'cota' });
  anel.innerHTML = ANEL; alvo.innerHTML = COLCHETE;
  anel.append(cota);
  const p = {};
  let ate = 0;
  const onde = (no, giro = '', tam = 1) => estilo(no, 'transform', `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)${giro}${tam === 1 ? '' : ` scale(${tam.toFixed(2)})`}`);
  const prenderNaTela = () => { p.x = Math.min(innerWidth - 40, Math.max(40, p.x)); p.y = Math.min(innerHeight - 40, Math.max(40, p.y)); };
  return {
    nos: [horizonte, alvo, anel, ponteiro],
    acertou() { ate = performance.now() + 130; },
    atualizar(m, j, palco) {
      const voando = j.estado === 'voando' && !j.chegada, { f, r } = j.eixos, { arena } = m.pista;
      const x = j.x + (j.erroX ?? 0), y = j.y + (j.erroY ?? 0), z = j.z + (j.erroZ ?? 0);
      palco.naTela(x + f[0] * LONGE, y + f[1] * LONGE, z + f[2] * LONGE, p);
      liga(anel, 'visivel', voando && p.z < 1);
      // na ladeira mais íngreme o anel para na beira em vez de sumir
      if (voando && p.z < 1) { prenderNaTela(); onde(anel); }
      const preso = voando ? mirar(m, j, 0) ?? mirar(m, j, 1) : null;
      liga(anel, 'travou', preso); liga(anel, 'acertou', performance.now() < ate);
      if (arena) texto(cota, `${j.nariz > 0.09 ? '▲ ' : j.nariz < -0.09 ? '▼ ' : ''}${Math.max(0, Math.round(j.altura))} m`);
      const h = Math.hypot(f[0], f[2]) || 1, torto = arena && voando && Math.abs(j.nariz) > 0.07;
      if (torto) palco.naTela(x + f[0] / h * LONGE, y - j.y / FIM * LONGE, z + f[2] / h * LONGE, p);
      liga(horizonte, 'visivel', torto && p.z < 1);
      if (torto) onde(horizonte, ` rotate(${(Math.asin(Math.max(-1, Math.min(1, r[1]))) * -57.3).toFixed(1)}deg)`);
      if (preso) palco.naTela(preso.x + (preso.erroX ?? preso.ex ?? 0), preso.y + (preso.erroY ?? preso.ey ?? 0) + 0.4, preso.z + (preso.erroZ ?? preso.ez ?? 0), p);
      liga(alvo, 'visivel', preso && p.z < 1);
      if (preso) onde(alvo, '', Math.max(0.42, Math.min(1.5, (preso.raio ?? 2.4) * 14 / Math.hypot(preso.x - x, preso.y - y, preso.z - z))));
      // a mira solta: para onde o mouse ou o dedo mandou a nave ir. O anel corre atrás dela
      const solta = guia.ativa && arena && voando, c = Math.cos(guia.sobe);
      if (solta) palco.naTela(x + Math.cos(guia.rumo) * c * LONGE, y + Math.sin(guia.sobe) * LONGE, z + Math.sin(guia.rumo) * c * LONGE, p);
      liga(ponteiro, 'visivel', solta && p.z < 1);
      if (solta) { prenderNaTela(); onde(ponteiro); }
    },
  };
}
