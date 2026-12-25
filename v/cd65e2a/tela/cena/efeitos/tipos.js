// As partículas do jogo. vida em s, t0→t1 é o tamanho em m, peso puxa para baixo, freio segura, risco estica pela velocidade.
// `luz` 0 é brasa (brilha sozinha), 1 é matéria (só o sol ilumina); `troca` é quando a cor e a luz já viraram.
import { Q } from './atlas.js';
import { rgb } from './particulas.js';

const base = { prio: 2, soma: false, vida: 1, t0: 1, t1: 1, alfa: 1, giro: 0, freio: 0, peso: 0, vento: 0, quica: 0, risco: 0, max: 3, base: 0, entra: 0, sai: 0.45, troca: 0, luz0: 1, luz1: 1, reto: false, pisca: false, duro: false, solto: false };
const t = (quadros, cor0, cor1, mais) => ({ ...base, quadros: quadros.map((q) => Q[q]), c0: cor0, c1: cor1 ?? cor0, ...mais });
const fum = ['fumaca', 'fumaca2'], fo = ['fogo', 'fogo2'];

export const T = {
  // poeira e chão
  areia: t(['poeira', 'poeira', 'fiapo', 'fumaca2'], rgb('#dfc092'), rgb('#dcc5a2'), { prio: 1, vida: 1.9, t0: 2.8, t1: 11.5, alfa: 0.8, freio: 1.7, peso: -0.2, giro: 0.6, vento: 3, entra: 0.06, sai: 0.35 }),
  areiaBaixa: t(['poeira', 'fiapo'], rgb('#e2bd86'), rgb('#e8ca9e'), { prio: 1, vida: 0.7, t0: 1.2, t1: 4, alfa: 0.7, freio: 3, giro: 1, entra: 0.06 }),
  graos: t(['graos'], rgb('#d8b487'), null, { prio: 1, vida: 0.55, t0: 0.7, t1: 2.6, alfa: 0.85, peso: 12, freio: 0.8, giro: 2, duro: true }),
  poPista: t(['poeira', 'fumaca2'], rgb('#a29a8e'), rgb('#8a847a'), { prio: 1, vida: 1.1, t0: 1.1, t1: 4.6, alfa: 0.45, freio: 2.4, giro: 0.6, entra: 0.08 }),
  nevoaMata: t(['fiapo', 'fumaca2'], rgb('#d0d8cc'), null, { prio: 1, vida: 1.1, t0: 1.4, t1: 5.5, alfa: 0.3, freio: 2, giro: 0.4, entra: 0.15 }),
  folhaVoa: t(['folha'], rgb('#8fa03a'), null, { prio: 1, vida: 1.6, t0: 0.55, t1: 0.55, alfa: 1, peso: 5, freio: 2.2, giro: 9, quica: 0.01, sai: 0.8, duro: true }),
  // água
  spray: t(['graos', 'graos', 'respingo', 'vapor'], rgb('#e8f2f4'), rgb('#cfe0e6'), { prio: 1, vida: 0.7, t0: 0.6, t1: 2.6, alfa: 0.62, peso: 11, freio: 1.2, giro: 1.5, duro: true }),
  bruma: t(['vapor', 'fumaca'], rgb('#dbe7ea'), null, { prio: 1, vida: 1.1, t0: 1.3, t1: 5.5, alfa: 0.42, freio: 2, giro: 0.4, entra: 0.1 }),
  espuma: t(['graos', 'respingo'], rgb('#f2f8f8'), null, { prio: 1, vida: 1.2, t0: 1.4, t1: 4.5, alfa: 0.55, freio: 2.5, reto: false, sai: 0.3, duro: true }),
  // fogo, fumaça, faísca
  fumoNegro: t(fum, rgb('#1d1a18'), rgb('#4a4540'), { vida: 1.8, t0: 0.8, t1: 4.2, alfa: 0.75, freio: 1.6, peso: -2, giro: 0.7, vento: 3, entra: 0.06, sai: 0.35 }),
  fumoMotor: t(fum, rgb('#1c1916'), rgb('#6a635c'), { prio: 1, vida: 1.1, t0: 1.1, t1: 3.8, alfa: 0.45, freio: 1.8, peso: -1.5, giro: 1, entra: 0.05 }),
  fumoCinza: t(fum, rgb('#57524c'), rgb('#8b8680'), { vida: 1.6, t0: 0.7, t1: 3.6, alfa: 0.55, freio: 2, peso: -1.2, giro: 0.6, vento: 3, entra: 0.08 }),
  trilha: t(fum, rgb('#cfc9c0'), rgb('#7d7872'), { vida: 1.3, t0: 1.5, t1: 3.4, alfa: 0.6, freio: 3, peso: -0.5, giro: 0.8, vento: 1.5 }),
  bolaFogo: t(fo, rgb('#ff9a3c', 3.6), rgb('#1a1512'), { vida: 1.15, t0: 1.2, t1: 3.8, alfa: 0.95, freio: 3.6, peso: -2.5, giro: 1.4, luz0: 0, luz1: 1, troca: 0.62, sai: 0.5 }),
  fogoVivo: t(fo, rgb('#ffc46a', 2.6), rgb('#a8300a', 0.9), { soma: true, vida: 0.38, t0: 1, t1: 2.2, alfa: 0.85, freio: 3, peso: -3, giro: 3, sai: 0.25 }),
  chamaOleo: t(fo, rgb('#ff9a2e', 2.2), rgb('#120d0a'), { vida: 0.85, t0: 0.9, t1: 2.3, alfa: 0.92, freio: 1.2, peso: -6, giro: 2, luz0: 0, luz1: 0.9, troca: 0.75, entra: 0.08 }),
  clarao: t(['clarao'], rgb('#ffe2b0', 4), rgb('#ff8a2a', 1.5), { soma: true, vida: 0.13, t0: 1, t1: 1.7, sai: 0.1, solto: true }),
  halo: t(['halo'], rgb('#ff9a48', 0.9), rgb('#ff5a14', 0.4), { soma: true, vida: 0.3, t0: 1, t1: 1.6, alfa: 0.8, sai: 0, solto: true }),
  haloAzul: t(['halo'], rgb('#8fc8ff', 1.6), rgb('#3a6cff', 0.6), { soma: true, vida: 0.25, t0: 1, t1: 1.8, sai: 0, solto: true }),
  faisca: t(['risco'], rgb('#ffd590', 5), rgb('#ff6a14', 1.6), { soma: true, vida: 0.5, t0: 0.09, t1: 0.05, peso: 24, freio: 0.9, quica: 0.45, risco: 0.028, max: 1.5, base: 1, sai: 0.6, solto: true }),
  faiscaAzul: t(['risco'], rgb('#d4ecff', 5), rgb('#4a8cff', 1.6), { soma: true, vida: 0.35, t0: 0.08, t1: 0.04, peso: 10, freio: 2, quica: 0.3, risco: 0.035, max: 2, base: 1, solto: true }),
  faiscaSolda: t(['risco'], rgb('#ffffff', 6), rgb('#ffb060', 1.8), { soma: true, vida: 0.55, t0: 0.07, t1: 0.04, peso: 22, freio: 1, quica: 0.5, risco: 0.04, max: 1.6, base: 1, solto: true }),
  brasa: t(['brasa'], rgb('#ffa040', 4), rgb('#c22c06', 1.2), { soma: true, vida: 1.6, t0: 0.2, t1: 0.1, peso: 4, freio: 1.4, quica: 0.01, vento: 3, pisca: true, sai: 0.5, solto: true }),
  estilhaco: t(['lasca'], rgb('#8a857e'), null, { vida: 1.1, t0: 0.3, t1: 0.28, peso: 24, freio: 0.4, giro: 14, quica: 0.01, sai: 0.8, duro: true }),
  gota: t(['risco'], rgb('#ffd9a0', 4), rgb('#d63a08', 1.4), { soma: true, vida: 0.7, t0: 0.16, t1: 0.08, peso: 20, freio: 0.5, quica: 0.15, risco: 0.02, max: 0.7, base: 1, solto: true }),
  detrito: t(['graos'], rgb('#5b4a38'), null, { vida: 0.9, t0: 1.2, t1: 3.6, alfa: 0.95, peso: 14, freio: 0.7, giro: 2, duro: true }),
  onda: t(['anel'], rgb('#ffe6c8', 0.7), rgb('#ffd0a0', 0.15), { soma: true, vida: 0.35, t0: 2, t1: 14, alfa: 0.55, sai: 0, reto: false, solto: true }),
  aneis: t(['anel'], rgb('#bcd8ff', 1.3), rgb('#5a80c0', 0.3), { soma: true, vida: 0.55, t0: 0.5, t1: 3.2, alfa: 0.6, sai: 0.1, solto: true }),
  vapor: t(['vapor', 'fiapo'], rgb('#e4e9ec'), null, { prio: 1, vida: 0.32, t0: 0.35, t1: 1.3, alfa: 0.4, giro: 2, sai: 0.2, solto: true }),
  plasmaGas: t(['fogo', 'fiapo'], rgb('#3f8cff', 1.6), rgb('#20106a', 0.5), { soma: true, vida: 0.45, t0: 0.8, t1: 2.4, alfa: 0.75, giro: 4, freio: 3, sai: 0.2, solto: true }),
  plasmaRastro: t(['fogo2', 'halo'], rgb('#7ad8ff', 2.2), rgb('#2a3cc0', 0.6), { soma: true, vida: 0.32, t0: 1.1, t1: 0.3, alfa: 0.8, giro: 5, sai: 0.1, solto: true }),
  capsula: t(['risco'], rgb('#d9a84e', 1.2), rgb('#8a6a30'), { prio: 1, soma: true, vida: 0.7, t0: 0.11, t1: 0.11, peso: 22, freio: 0.4, quica: 0.35, risco: 0.012, max: 0.4, base: 1, sai: 0.7, solto: true }),
  // ambiente
  areiaVento: t(['fiapo', 'poeira'], rgb('#cbab80'), null, { prio: 0, vida: 1.6, t0: 1.5, t1: 5, alfa: 0.2, vento: 11, freio: 1.5, entra: 0.25 }),
  cisco: t(['brasa'], rgb('#e8d4ac', 0.55), null, { prio: 0, soma: true, vida: 1.8, t0: 0.09, t1: 0.09, vento: 6, freio: 1, entra: 0.2, solto: true }),
  esporo: t(['brasa'], rgb('#dfe8b0', 0.8), null, { prio: 0, soma: true, vida: 2.6, t0: 0.12, t1: 0.12, peso: 0.2, freio: 1, entra: 0.2, solto: true }),
  folhaCai: t(['folha'], rgb('#8d8a2e'), null, { prio: 0, vida: 3.5, t0: 0.34, t1: 0.34, peso: 2.4, freio: 1.4, giro: 3, quica: 0.01, entra: 0.1, sai: 0.8, duro: true }),
  poeiraCaverna: t(['brasa'], rgb('#8fa4ac', 0.5), null, { prio: 0, soma: true, vida: 2.2, t0: 0.08, t1: 0.08, entra: 0.25, solto: true }),
  pingo: t(['risco'], rgb('#9fc8d8', 1.1), null, { prio: 0, soma: true, vida: 1.1, t0: 0.05, t1: 0.05, peso: 22, risco: 0.03, max: 0.9, base: 1, entra: 0.1, solto: true }),
  brasaAr: t(['brasa'], rgb('#ff8a30', 3), rgb('#a82004', 0.8), { prio: 0, soma: true, vida: 2.2, t0: 0.18, t1: 0.08, peso: -1.6, freio: 0.8, pisca: true, entra: 0.15, solto: true }),
};
