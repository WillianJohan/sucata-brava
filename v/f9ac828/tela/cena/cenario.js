// O cenário de uma prova: chão e paredões, líquidos, a mobília da pista e o que é próprio de cada bioma.
import { criarSorteio } from '../../nucleo/aleatorio.js';
import { criarOficina, materialLuz } from './cenario/comum.js';
import { criarTerreno, texturaRuido } from './cenario/terreno.js';
import { criarLiquidos } from './cenario/liquido.js';
import { criarMobilia } from './cenario/pecas.js';
import * as deserto from './cenario/deserto.js';
import * as floresta from './cenario/floresta.js';
import * as caverna from './cenario/caverna.js';
import * as arena from './cenario/arena.js';

const BIOMAS = { deserto, floresta, caverna, arena };

export function criarCenario(p, palco) {
  const bioma = BIOMAS[p.dados.bioma];
  palco.ambiente(p.dados.bioma);
  const of = criarOficina(palco.cena);
  const uRuido = { value: of.dono(texturaRuido()) }, uT = { value: 0 };
  const ctx = { of, p, palco, uT, sorte: criarSorteio(p.dados.id.length * 31 + 7), brilha: of.dono(materialLuz()), aoDesenhar: [] };
  ctx.lampadas = bioma.lampadas?.(ctx) ?? [];
  const terreno = bioma.terreno?.(ctx) ?? criarTerreno(of, p, bioma.CFG, palco, ctx.lampadas);
  ctx.solo = terreno.solo; ctx.focos = terreno.focos;
  if (!bioma.terreno) criarLiquidos(of, p, uRuido, uT);
  const proprio = bioma.criar(ctx);
  const mobilia = criarMobilia(ctx, proprio);
  proprio.decorar();
  of.fechar();

  let nivel = palco.nivel;
  const usar = (n) => { nivel = n; };
  usar(nivel);
  const largar = palco.aoTrocarNivel(usar);
  return {
    atualizar(m, t, dt, camera = palco.camera) {
      uT.value = t % 1000;
      for (const f of ctx.aoDesenhar) f(camera, m);
      of.ver(camera.position, bioma.CFG.vista, nivel);
      mobilia.atualizar(m, t);
    },
    remover() { largar(); of.remover(); },
  };
}
