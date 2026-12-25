// As partículas do jogo. vida em s, t0→t1 é o tamanho em m, peso puxa para baixo, freio segura, risco estica pela velocidade.
// Volume (com `clipe`): cor é o albedo da matéria, e0→e1 a força do fogo (esfria até `troca`), fps 0 = a sequência dura a vida
// toda, paleta 0 fogo, 1 plasma, 2 elétrico. Nítidas: cor já é luz; `luz` 0 brilha sozinha, 1 só o sol ilumina.
import { Q } from './atlas.js';
import { C } from './clipes.js';
import { rgb } from './particulas.js';

const base = { prio: 2, soma: false, vida: 1, t0: 1, t1: 1, alfa: 1, giro: 0, freio: 0, peso: 0, vento: 0, quica: 0, assenta: false, risco: 0, max: 3, base: 0, entra: 0, sai: 0.45, troca: 0, luz0: 1, luz1: 1, reto: false, tombo: 0, pisca: false, solto: false, clipe: null, fps: 0, curva: 1, ini: 0, e0: 0, e1: 0, paleta: 0, sobe: 0, ar: false, forca: 0, modo: 0, rastro: null, cada: 0.05 };
const t = (quadros, cor0, cor1, mais) => ({ ...base, quadros: quadros.map((q) => Q[q]), c0: cor0, c1: cor1 ?? cor0, ...mais });
const v = (clipe, cor0, cor1, mais) => ({ ...base, clipe: C[clipe], quadros: null, c0: cor0, c1: cor1 ?? cor0, ...mais });
const ar = (mais) => ({ ...base, ar: true, quadros: null, c0: [0, 0, 0], c1: [0, 0, 0], solto: true, ...mais });

const AREIA = [0.34, 0.235, 0.14], AREIA_CLARA = [0.4, 0.3, 0.2], PRETO = [0.025, 0.022, 0.02], CINZA = [0.16, 0.14, 0.12], BRANCO = [0.62, 0.66, 0.7];

const fumoNegro = v('fumo', PRETO, [0.07, 0.062, 0.055], { vida: 2.4, t0: 1.3, t1: 6, alfa: 0.92, freio: 1.4, peso: -1.8, giro: 0.5, vento: 3, entra: 0.07, sai: 0.4, fps: 8 });
const fiapoPedaco = v('fumo', [0.05, 0.045, 0.04], CINZA, { prio: 1, vida: 0.9, t0: 0.6, t1: 2.2, alfa: 0.6, freio: 2, peso: -1, giro: 0.8, entra: 0.08, fps: 10 });

export const T = {
  // poeira e chão
  areia: v('po', AREIA, AREIA_CLARA, { prio: 1, vida: 2.2, t0: 2.4, t1: 10, alfa: 0.62, freio: 1.7, peso: -0.15, giro: 0.35, vento: 3, entra: 0.06, sai: 0.3, fps: 9 }),
  areiaBaixa: v('po', AREIA, AREIA_CLARA, { prio: 1, vida: 0.8, t0: 1.2, t1: 4.2, alfa: 0.75, freio: 3, giro: 0.8, entra: 0.06, fps: 14 }),
  graos: t(['graos'], rgb('#8a6c48'), null, { prio: 1, vida: 0.55, t0: 0.7, t1: 2.4, alfa: 0.85, peso: 12, freio: 0.8, giro: 2 }),
  poPista: v('po', [0.2, 0.18, 0.16], [0.24, 0.22, 0.2], { prio: 1, vida: 1.3, t0: 1.1, t1: 4.8, alfa: 0.5, freio: 2.4, giro: 0.4, entra: 0.08, fps: 9 }),
  nevoaMata: v('fumo', [0.42, 0.46, 0.4], null, { prio: 1, vida: 1.2, t0: 1.4, t1: 5.5, alfa: 0.28, freio: 2, giro: 0.3, entra: 0.15, fps: 8 }),
  folhaVoa: t(['folha'], rgb('#8fa03a'), null, { prio: 1, vida: 1.6, t0: 0.55, t1: 0.55, peso: 5, freio: 2.2, giro: 9, quica: 0.01, assenta: true, sai: 0.8 }),
  // água
  spray: v('po', BRANCO, null, { prio: 1, vida: 0.75, t0: 0.7, t1: 2.8, alfa: 0.65, peso: 8, freio: 1.2, giro: 1, fps: 16 }),
  gotas: t(['graos', 'respingo'], rgb('#c8d8dc'), null, { prio: 1, vida: 0.65, t0: 0.6, t1: 2, alfa: 0.55, peso: 13, freio: 0.8, giro: 2 }),
  bruma: v('fumo', BRANCO, null, { prio: 1, vida: 1.2, t0: 1.3, t1: 5.5, alfa: 0.4, freio: 2, giro: 0.3, entra: 0.1, fps: 8 }),
  espuma: t(['graos', 'respingo'], rgb('#dfeaea'), null, { prio: 1, vida: 1.2, t0: 1.4, t1: 4.5, alfa: 0.55, freio: 2.5, sai: 0.3 }),
  vapor: v('fumo', [0.6, 0.63, 0.66], null, { prio: 1, vida: 0.4, t0: 0.4, t1: 1.5, alfa: 0.35, giro: 2, sai: 0.2, fps: 16 }),
  // fumaça
  fumoNegro,
  fumoAlto: v('fumo', PRETO, [0.09, 0.08, 0.07], { prio: 3, vida: 4.5, t0: 3, t1: 11, alfa: 0.88, freio: 1.3, peso: -2.2, giro: 0.25, vento: 2.5, entra: 0.16, sai: 0.45, fps: 5 }),
  fumoMotor: v('fumo', PRETO, [0.09, 0.082, 0.075], { prio: 1, vida: 1.3, t0: 0.9, t1: 4, alfa: 0.7, freio: 1.8, peso: -1.5, giro: 0.8, entra: 0.05, fps: 11 }),
  fumoCinza: v('fumo', CINZA, [0.3, 0.28, 0.26], { vida: 1.7, t0: 0.7, t1: 3.6, alfa: 0.55, freio: 2, peso: -1.2, giro: 0.5, vento: 3, entra: 0.08, fps: 10 }),
  trilha: v('fumo', [0.42, 0.4, 0.38], [0.2, 0.19, 0.18], { vida: 2.1, t0: 0.9, t1: 3.6, alfa: 0.72, freio: 3, peso: -0.6, giro: 0.5, vento: 1.5, fps: 9, e0: 4, troca: 0.06 }),
  fiapoPedaco,
  // fogo
  explosao: v('explosao', [0.07, 0.062, 0.055], [0.13, 0.115, 0.1], { prio: 3, vida: 2.5, t0: 5.4, t1: 7.6, freio: 2.6, peso: -1.4, giro: 0.12, curva: 0.85, ini: 5, e0: 26, e1: 6, troca: 0.7, sai: 0.55 }),
  estouro: v('estouro', [0.08, 0.07, 0.062], [0.14, 0.125, 0.11], { prio: 3, vida: 1.4, t0: 3.2, t1: 6, alfa: 0.95, freio: 3, peso: -1.8, giro: 0.4, curva: 0.8, ini: 4, e0: 24, e1: 5, troca: 0.75, sai: 0.5 }),
  bolaFogo: v('lingua', PRETO, [0.1, 0.09, 0.08], { vida: 0.8, t0: 1.2, t1: 3.2, alfa: 0.95, freio: 3, peso: -3, giro: 1, fps: 18, e0: 14, e1: 2, troca: 0.9, sai: 0.4 }),
  fogoVivo: v('bola', PRETO, [0.06, 0.05, 0.045], { vida: 0.36, t0: 0.9, t1: 1.9, alfa: 0.9, freio: 3, peso: -3, giro: 2, fps: 30, e0: 15, e1: 3, sai: 0.3 }),
  labareda: v('chama', PRETO, null, { vida: 0.8, t0: 2.4, t1: 3.2, alfa: 0.95, freio: 2, tombo: 0.16, fps: 26, e0: 10, e1: 7, sobe: 0.36, entra: 0.15, sai: 0.55 }),
  chamaOleo: v('lingua', PRETO, [0.06, 0.05, 0.04], { vida: 0.85, t0: 1.2, t1: 2.6, alfa: 0.95, freio: 1.2, peso: -6, giro: 1.5, fps: 20, e0: 12, e1: 2, troca: 0.8, entra: 0.08 }),
  // plasma e eletricidade
  plasmaGas: v('lingua', [0, 0, 0], null, { vida: 0.5, t0: 1, t1: 2.8, alfa: 0.8, giro: 3, freio: 3, fps: 22, e0: 16, e1: 2, paleta: 1, sai: 0.3 }),
  plasmaRastro: v('bola', [0, 0, 0], null, { prio: 1, vida: 0.3, t0: 1, t1: 0.35, alfa: 0.7, giro: 4, fps: 30, e0: 9, e1: 1, paleta: 1, sai: 0.2 }),
  ionizado: v('fumo', [0.22, 0.26, 0.34], [0.16, 0.16, 0.18], { vida: 1.1, t0: 0.7, t1: 2.4, alfa: 0.42, giro: 1, freio: 2, fps: 12, e0: 7, e1: 0, troca: 0.22, paleta: 2, entra: 0.04, sai: 0.3 }),
  // ar quente
  choque: ar({ vida: 0.42, t0: 2, t1: 24, forca: 0.022, modo: 1 }),
  bafo: ar({ prio: 1, vida: 0.8, t0: 1.6, t1: 4.5, forca: 0.005, peso: -3, freio: 2 }),

  // nítidas: clarão, faísca, brasa, pedaço
  clarao: t(['clarao'], rgb('#fff0d8', 34), rgb('#ff9a40', 6), { soma: true, vida: 0.075, t0: 1, t1: 1.5, sai: 0.3, solto: true }),
  lampejo: t(['clarao'], rgb('#dceaff', 12), rgb('#4a80ff', 2), { soma: true, vida: 0.09, t0: 1, t1: 1.3, sai: 0.2, solto: true }),
  halo: t(['halo'], rgb('#ff8a3a', 0.35), rgb('#ff4a10', 0.1), { soma: true, vida: 0.3, t0: 1, t1: 1.5, alfa: 0.7, sai: 0, solto: true }),
  faisca: t(['risco'], rgb('#fff2d8', 16), rgb('#ff3a06', 1.6), { soma: true, vida: 0.6, t0: 0.085, t1: 0.04, peso: 24, freio: 0.9, quica: 0.45, risco: 0.028, max: 1.6, base: 1, sai: 0.65, solto: true }),
  faiscaAzul: t(['risco'], rgb('#eef8ff', 15), rgb('#2a5cff', 1.8), { soma: true, vida: 0.4, t0: 0.075, t1: 0.035, peso: 10, freio: 2, quica: 0.3, risco: 0.035, max: 2, base: 1, solto: true }),
  faiscaSolda: t(['risco'], rgb('#ffffff', 22), rgb('#ff8a30', 2), { soma: true, vida: 0.6, t0: 0.065, t1: 0.035, peso: 22, freio: 1, quica: 0.5, risco: 0.04, max: 1.6, base: 1, solto: true }),
  brasa: t(['brasa'], rgb('#ffb050', 9), rgb('#b01c02', 1.2), { soma: true, vida: 1.6, t0: 0.18, t1: 0.08, peso: 4, freio: 1.4, quica: 0.01, assenta: true, vento: 3, pisca: true, sai: 0.5, solto: true }),
  // ferro rasgado ainda vermelho, deixando fumaça
  pedacoBrasa: t(['lasca'], rgb('#ffa040', 7), rgb('#4a1204', 1), { vida: 1.5, t0: 0.34, t1: 0.3, peso: 20, freio: 0.35, giro: 14, quica: 0.3, luz0: 0, luz1: 0.25, troca: 0.75, sai: 0.8, rastro: fiapoPedaco, cada: 0.05 }),
  estilhaco: t(['lasca'], rgb('#6a655e'), null, { vida: 1.1, t0: 0.28, t1: 0.26, peso: 24, freio: 0.4, giro: 14, quica: 0.25, sai: 0.8 }),
  // metal que o laser derreteu: fica onde bateu e esfria
  rescaldo: t(['brasa'], rgb('#ffe0a0', 14), rgb('#7a0e00', 1), { soma: true, vida: 1.6, t0: 0.55, t1: 0.3, sai: 0.5, solto: true }),
  gota: t(['risco'], rgb('#ffe0b0', 10), rgb('#d63a08', 1.4), { soma: true, vida: 0.7, t0: 0.14, t1: 0.07, peso: 20, freio: 0.5, quica: 0.15, risco: 0.02, max: 0.7, base: 1, solto: true }),
  detrito: t(['graos'], rgb('#5b4a38'), null, { vida: 0.9, t0: 1.2, t1: 3.6, alfa: 0.95, peso: 14, freio: 0.7, giro: 2 }),
  capsula: t(['risco'], rgb('#d9a84e', 1.2), rgb('#8a6a30'), { prio: 1, soma: true, vida: 0.7, t0: 0.11, t1: 0.11, peso: 22, freio: 0.4, quica: 0.35, risco: 0.012, max: 0.4, base: 1, sai: 0.7, solto: true }),
  // ambiente
  areiaVento: v('po', [0.62, 0.48, 0.32], null, { prio: 0, vida: 1.5, t0: 0.6, t1: 1.5, alfa: 0.7, vento: 14, freio: 1.5, entra: 0.25, fps: 10, risco: 0.3, max: 5 }),
  cisco: t(['brasa'], rgb('#e8d4ac', 0.55), null, { prio: 0, soma: true, vida: 1.8, t0: 0.08, t1: 0.08, vento: 6, freio: 1, entra: 0.2, solto: true }),
  esporo: t(['brasa'], rgb('#f0f4c0', 1.1), null, { prio: 0, soma: true, vida: 2.6, t0: 0.11, t1: 0.11, peso: 0.2, freio: 1, entra: 0.2, solto: true }),
  folhaCai: t(['folha'], rgb('#8d8a2e'), null, { prio: 0, vida: 3.5, t0: 0.34, t1: 0.34, peso: 2.4, freio: 1.4, giro: 3, quica: 0.01, assenta: true, entra: 0.1, sai: 0.8 }),
  poeiraCaverna: t(['brasa'], rgb('#8fa4ac', 0.5), null, { prio: 0, soma: true, vida: 2.2, t0: 0.07, t1: 0.07, entra: 0.25, solto: true }),
  cinza: t(['lasca'], rgb('#77726c'), null, { prio: 0, vida: 3, t0: 0.11, t1: 0.11, peso: 0.7, freio: 1.2, giro: 4, entra: 0.15, sai: 0.7 }),
  pingo: t(['risco'], rgb('#9fc8d8', 1.1), null, { prio: 0, soma: true, vida: 1.1, t0: 0.05, t1: 0.05, peso: 22, risco: 0.03, max: 0.9, base: 1, entra: 0.1, solto: true }),
  brasaAr: t(['brasa'], rgb('#ff9a38', 8), rgb('#a82004', 0.9), { prio: 0, soma: true, vida: 2.4, t0: 0.15, t1: 0.07, peso: -1.6, freio: 0.8, pisca: true, entra: 0.15, solto: true }),
};
