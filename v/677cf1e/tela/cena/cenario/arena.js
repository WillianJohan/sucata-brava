// A Ilha do Entulho: chão e montanha próprios, mar, vulcão, os marcos sobre os obstáculos e as roupas de gigante.
import { materialAtlas, lotear } from './arena/formas.js';
import { criarChao } from './arena/terreno.js';
import { criarAguas } from './arena/aguas.js';
import { criarMarcos } from './arena/marcos.js';
import { largadas } from './arena/panos.js';
import { enfeitar } from './arena/enfeite.js';

export const MALHAS = [];
// `vista` só corta a mobília e os halos: o que é da ilha leva o próprio alcance
export const CFG = { vista: 330 };
// a ilha desenha o próprio chão e as próprias águas, no lugar do terreno e dos líquidos das pistas
export const terreno = (ctx) => criarChao(ctx);

export function criar(ctx) {
  const { of } = ctx;
  // tudo o que é sólido da ilha vai num lote só, cortado peça a peça
  const soltos = [];
  criarAguas(ctx);
  const marcos = criarMarcos(ctx, soltos);
  return {
    ...marcos,
    pilar() {}, muro() {}, viga() {}, estalactite() {},
    decorar() {
      largadas(ctx, soltos);
      enfeitar(ctx, soltos);
      lotear(of, materialAtlas(of), soltos, { alcance: 2000 });
    },
  };
}
