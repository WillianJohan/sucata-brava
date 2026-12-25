// O lugar: laços de fundo (vento, mata, gruta, ilha), água, lava e vulcão conforme a distância, e coisas que acontecem de vez em quando.
import { levar, limite, num } from './mistura.js';

const acaso = (a, b) => a + Math.random() * (b - a);
// laços: [amostra, volume, lado, ritmo, o que o aproxima: 1 água, 2 lava, 3 vulcão]
const BIOMAS = {
  arena: {
    lacos: [['vento', 0.2, -0.7, 0.8], ['vento', 0.18, 0.7, 1], ['mar', 0.7, -0.2, 1, 1], ['lava', 0.75, 0.25, 0.55, 3]],
    soltos: [['gaivota', 6, 16, 0.22, 0.3], ['longe', 14, 30, 0.18, 0.9]],
  },
  deserto: {
    lacos: [['vento', 0.22, -0.7, 0.75], ['vento', 0.22, 0.7, 0.9], ['uivo', 0.16, 0, 1], ['areia', 0.1, 0.3, 1]],
    soltos: [['rajada', 3, 9, 0.6, 0.15], ['longe', 7, 18, 0.3, 0.9]],
  },
  floresta: {
    lacos: [['folhas', 0.2, -0.6, 1], ['folhas', 0.14, 0.6, 0.82], ['insetos', 0.09, 0.4, 1], ['rio', 0.5, -0.2, 1, 1]],
    soltos: [['passaro', 1.5, 6, 0.3, 0.45], ['pingo', 3, 9, 0.25, 0.4], ['galho', 5, 14, 0.3, 0.2]],
  },
  caverna: {
    lacos: [['gruta', 0.34, -0.4, 1], ['gruta', 0.28, 0.4, 0.83], ['lava', 0.65, 0.2, 1, 2], ['mar', 0.6, -0.2, 1, 1]],
    soltos: [['gota', 0.5, 2.6, 0.35, 1.1], ['longe', 15, 30, 0.2, 1]],
  },
};

export function criarAmbiente(mesa) {
  const { ctx, banco } = mesa;
  let bioma = '', lacos = [], proximos = [], perto = [0, 0, 0, 0], olhar = 0;

  function escolher(novo) {
    if (novo === bioma) return;
    for (const l of lacos) l.voz?.parar();
    bioma = BIOMAS[novo] ? novo : '';
    lacos = []; proximos = []; perto = [0, 0, 0, 0];
    if (!bioma) return;
    banco.pedir([bioma]);
    lacos = BIOMAS[bioma].lacos.map((d) => ({ d, voz: null }));
    proximos = BIOMAS[bioma].soltos.map((d) => ctx.currentTime + acaso(0.5, d[2]));
  }
  // quão perto está a água e a lava: olha uns pontos em volta
  function sondar(j, p) {
    const achou = [0, 0, 0, 0], v = p.dados?.vulcao;
    for (const [d, peso] of [[0, 1], [14, 0.8], [30, 0.45], [52, 0.2]]) {
      for (let k = 0; k < (d ? 6 : 1); k++) {
        const t = p.liquidoEm?.(j.x + Math.cos(k * 1.047) * d, j.z + Math.sin(k * 1.047) * d);
        if (t) achou[t] = Math.max(achou[t], peso);
      }
    }
    // o vulcão ronca de longe
    if (v) achou[3] = limite(1 - (Math.hypot(j.x - v.x, j.z - v.z) - 40) / 200, 0, 1) ** 1.5;
    perto = achou;
  }

  return {
    escolher,
    get bioma() { return bioma; },
    get quantos() { return lacos.filter((l) => l.voz).length; },
    // volume: 1 na corrida, menos na garagem e na pausa
    atualizar(j, m, dt, volume) {
      if (!bioma) return;
      const agora = ctx.currentTime;
      if (j && m?.pista && (olhar -= dt) <= 0) { olhar = 0.4; sondar(j, m.pista); }
      for (const l of lacos) {
        const [nome, vol, lado, ritmo, liquido] = l.d;
        const g = vol * volume * (liquido ? perto[liquido] : 1);
        if (!l.voz) { if (g <= 0.005) continue; l.voz = mesa.laco(nome, mesa.canais.ambiente, lado); if (!l.voz) continue; l.voz.ritmo.value = ritmo; }
        levar(ctx, l.voz.ganho, g, 0.8);
      }
      BIOMAS[bioma].soltos.forEach(([nome, de, ate, vol, rev], i) => {
        if (agora < proximos[i]) return;
        proximos[i] = agora + acaso(de, ate);
        mesa.tocar(nome, { canal: 'ambiente', vol: vol * volume * acaso(0.4, 1), pan: acaso(-0.9, 0.9), ritmo: acaso(0.85, 1.15), rev, prio: 0.3, corte: limite(num(acaso(1500, 14000)), 1500, 12000) });
      });
    },
  };
}
