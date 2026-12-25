// Os bichos na tela: o Papa-Ferro e os Invasores. Só lê o mundo e os eventos.
import { TIPOS } from '../../nucleo/bichos.js';
import { criarCacos } from './bichos/cacos.js';
import { criarInvasores } from './bichos/invasores.js';
import { criarPapaFerro } from './bichos/papaferro.js';

// tudo nasce aqui, parado fora da vista: o compilar do palco já pega os materiais e o monstro não engasga ao chegar
export function criarBichos(palco) {
  const cacos = criarCacos(palco.cena), papa = criarPapaFerro(palco, cacos), latas = criarInvasores(palco, cacos);
  let papaId = 0, ido = 0; // o que já caiu ou deu o bote não volta à tela por um retrato atrasado
  return {
    atualizar(m, dt, t) {
      let p = null;
      for (const b of m.bichos) if (b.tipo === 'papaferro' && b.estado === 'voando' && b.id !== ido) p = b;
      if (p) papaId = p.id;
      papa.atualizar(m, p, dt, t);
      latas.atualizar(m, dt, t);
      cacos.atualizar(dt);
    },
    evento(e, m) {
      if (e.t === 'bicho') {
        if (e.i === papaId) papa.levou(m); else latas.levou(e.i, m);
        cacos.caco(e.x, e.y, e.z, (Math.random() - 0.5) * 14, 3 + Math.random() * 9, (Math.random() - 0.5) * 14, '#ffd23a', 0.5, 0.18, 0.3, m.pista.superficie(e.x, e.z), 0.6);
      } else if (e.t === 'bichoCai') {
        if (TIPOS[e.tipo] === 'papaferro') { ido = e.i; papa.caiu(); } else latas.caiu(e.i, m);
      } else if (e.t === 'ameaca' && e.fase === 'bote') {
        if (e.tipo === 'papaferro') { ido = papaId; papa.bote(); } else latas.bote();
      } else if (e.t === 'agarra') { papa.agarrou(e.x, e.y, e.z); latas.agarrou(e.x, e.y, e.z); }
    },
    limpar() { papa.zerar(); latas.zerar(); cacos.limpar(); papaId = ido = 0; },
  };
}
