// A trilha: sucata percutida, baixo sujo e cordas, escrita na hora. Na garagem, lenta e tensa; na corrida, as
// camadas entram conforme a velocidade, o lugar e a última volta.
const semi = (n) => 2 ** (n / 12);
// ré frígio: o segundo grau abaixado dá o peso
const RIFFS = [
  'x..x..x.0..x..1.', 'x.xx..x...x.x.3.', 'x..x..x.x..x.51.', 'x...x.xx..x...13', 'xx..x..xx..x..65', 'x..x.x..x..x.1..',
].map((s) => [...s].map((c) => (c === '.' ? null : c === 'x' ? 0 : +c)));
const BUMBOS = ['x.......x.x.....', 'x.....x.x.......', 'x..x....x.....x.', 'x.......x..x..x.'];
const CHAPAS = ['....x.......x...', '....x.......x..x', '....x..x....x...'];
const CANOS = [[0, 7, 12, 8], [0, 3, 7, 1], [12, 8, 7, 3], [7, 8, 7, 0]];
const ACORDES = [[0, 7, 15], [-4, 3, 12], [-7, 0, 10], [1, 8, 17], [-2, 5, 14], [-5, 2, 10]];

export function criarMusica(mesa) {
  const { ctx } = mesa;
  let faixa = '', passo = 0, quando = 0;
  const est = { velocidade: 0, lugar: 8, ultima: false, largada: false, fim: false, perigo: false };
  let riff = RIFFS[0], bumbo = BUMBOS[0], chapa = CHAPAS[0], canos = CANOS[0], acorde = 0;
  const um = (l) => l[(Math.random() * l.length) | 0];
  const toque = (nome, t, vol, op = {}) => mesa.tocar(nome, { canal: 'musica', vol, em: t - ctx.currentTime, prio: 0.8, ...op });
  // o pad é um laço: precisa repetir para acordes longos
  const acordar = (t, vol, dur) => {
    const notas = ACORDES[acorde];
    notas.forEach((n, i) => {
      const v = toque('pad', t, vol, { ritmo: semi(n), pan: (i - 1) * 0.6, rev: 0.3, prio: 0.9 });
      if (!v) return;
      v.fonte.loop = true; v.fim = t + dur; v.dur = dur;
      v.g.gain.setValueAtTime(0, t); v.g.gain.linearRampToValueAtTime(vol, t + dur * 0.3); v.g.gain.setValueAtTime(vol, t + dur * 0.7); v.g.gain.linearRampToValueAtTime(0, t + dur);
      v.fonte.stop(t + dur + 0.02);
    });
  };

  function garagem(t, i, compasso, d) {
    if (i === 0 && compasso % 2 === 0) {
      acorde = (compasso % 8 === 0) ? 0 : (acorde + 1 + ((Math.random() * 3) | 0)) % ACORDES.length;
      acordar(t, 0.2, d * 33);
      toque('baixo', t, 0.3, { ritmo: semi(ACORDES[acorde][0]), dur: d * 20 });
    }
    if (i === 0) toque('tambor', t, 0.55, { ritmo: 0.7, rev: 0.6 });
    if (i === 10 && Math.random() < 0.6) toque('tambor', t, 0.3, { ritmo: 0.75, rev: 0.6 });
    if ((i === 4 || i === 12) && Math.random() < 0.45) toque('tique', t, 0.2, { pan: 0.4, rev: 0.4 });
    if (i % 2 === 0 && Math.random() < 0.07) toque('cano', t, 0.18, { ritmo: semi(um(canos) - (compasso % 4 < 2 ? 12 : 0)), pan: Math.random() * 1.2 - 0.6, rev: 0.9 });
    if (i === 14 && compasso % 4 === 3) toque('bigornada', t, 0.16, { ritmo: 0.55, pan: -0.4, rev: 0.9 });
  }

  function corrida(t, i, compasso, d) {
    // antes da largada: só o pulso do tonel e as cordas
    if (est.largada) { if (i % 8 === 0) toque('tambor', t, 0.45, { ritmo: 0.65, rev: 0.4 }); if (i === 0 && compasso % 2 === 0) { acorde = 0; acordar(t, 0.14, d * 32); } return; }
    const calor = Math.min(1, est.velocidade + (est.ultima ? 0.35 : 0) + (est.lugar <= 3 ? 0.1 : 0));
    const trecho = Math.floor(compasso / 4) % 6, respiro = trecho === 3 && !est.ultima && compasso % 4 < 2;
    const sobe = est.ultima ? 1 : 0; // meio tom acima na última volta
    const tom = [0, 0, 1, 0, -2, 0][trecho] + sobe;
    if (bumbo[i] === 'x' && !(respiro && i)) toque('bumbo', t, 0.75);
    const n = riff[i];
    if (n !== null) toque('baixo', t, i === 0 ? 0.55 : 0.42, { ritmo: semi(n + tom), dur: d * (i % 4 === 0 ? 2.6 : 1.5) });
    if (calor > 0.3 && !respiro && chapa[i] === 'x') toque('chapada', t, 0.42, { rev: 0.15, pan: 0.1 });
    if (calor > 0.55 && (i % 2 || (calor > 0.85 && i % 4 === 2))) toque('tique', t, i % 4 === 3 ? 0.28 : 0.15, { pan: i % 4 === 1 ? -0.5 : 0.5, ritmo: 0.9 + Math.random() * 0.2 });
    if (est.lugar <= 3 && (i === 3 || i === 6 || i === 11 || i === 14) && trecho % 2) toque('cano', t, 0.2, { ritmo: semi(canos[[3, 6, 11, 14].indexOf(i)] + tom), pan: -0.35, rev: 0.3 });
    if ((est.ultima || trecho === 5) && i % 4 === 0 && i) toque('bigornada', t, 0.14, { ritmo: semi(tom) * 0.9, pan: 0.45 });
    // virada no fim de cada frase
    if (compasso % 4 === 3 && i >= 10 && calor > 0.2 && Math.random() < 0.7) toque('tambor', t, 0.25 + (i - 10) * 0.07, { ritmo: semi(14 - i), pan: (i - 12) * 0.2 });
    if (i === 0 && compasso % 4 === 0) { acorde = trecho === 2 ? 3 : trecho === 4 ? 4 : 0; if (calor > 0.2) acordar(t, 0.07 + (est.ultima ? 0.07 : 0), d * 64); }
    // bicho à solta: tonel no contratempo e o naipe em trítono, um compasso de cada
    if (est.perigo) {
      if (i % 4 === 2) toque('tambor', t, 0.3, { ritmo: 0.55, pan: i < 8 ? -0.3 : 0.3 });
      if (i === 0) toque('metais', t, 0.2, { ritmo: semi(compasso % 2 ? -6 : -12), dur: d * 7, rev: 0.3, prio: 1.4 });
    }
    if (est.ultima && i === 0 && compasso % 2 === 1) toque('metais', t, 0.24, { ritmo: semi(tom - 12), dur: d * 6, rev: 0.3 });
  }

  function sinal(nome) {
    const t = ctx.currentTime + 0.02;
    const acordeDe = (em, notas, vol, dur) => notas.forEach((n, k) => toque('metais', t + em, vol, { ritmo: semi(n), dur, pan: (k - 1) * 0.45, rev: 0.45, prio: 3 }));
    const pancada = (em, g = 1) => { toque('bumbo', t + em, 0.9 * g, { prio: 3 }); toque('tambor', t + em, 0.7 * g, { ritmo: 0.7, rev: 0.4, prio: 3 }); toque('bigornada', t + em, 0.3 * g, { ritmo: 0.5, rev: 0.5, prio: 3 }); };
    if (nome === 'largada') { pancada(0); acordeDe(0, [-12, -5, 0], 0.4, 1.6); }
    else if (nome === 'ultima') { toque('subida', t, 0.3, { prio: 3 }); pancada(1.9); acordeDe(0, [-11, -4, 1], 0.3, 0.5); acordeDe(0.55, [-11, -4, 1], 0.3, 0.3); acordeDe(1.9, [-10, -3, 2], 0.45, 1.6); }
    else if (nome === 'vitoria') { [[0, [-4, 0, 3]], [0.45, [-2, 2, 5]], [0.9, [0, 4, 7]]].forEach(([em, n], k) => { pancada(em, 0.6 + k * 0.2); acordeDe(em, n, 0.42, k === 2 ? 2.4 : 0.5); }); acordeDe(0.9, [-12, 12, 16], 0.25, 2.4); }
    else { pancada(0); acordeDe(0, [-12, -5, 3], 0.38, 1); pancada(0.7, 0.6); acordeDe(0.7, [-16, -9, 0], 0.38, 2.2); }
  }

  return {
    est, sinal,
    faixa(f, deNovo) { if (f === faixa && !deNovo) return; faixa = f; passo = 0; quando = 0; est.ultima = false; est.fim = false; est.largada = f === 'corrida'; },
    atualizar() {
      if (!faixa) return;
      const agora = ctx.currentTime;
      if (quando < agora - 0.1) quando = agora + 0.06;
      while (quando < agora + 0.22) {
        const corre = faixa === 'corrida' && !est.fim, d = corre ? 60 / 124 / 4 : 60 / 76 / 4;
        const i = passo % 16, compasso = Math.floor(passo / 16);
        if (i === 0 && compasso % 2 === 0) { riff = compasso % 8 < 4 ? RIFFS[Math.floor(compasso / 8) % 3] : um(RIFFS); bumbo = um(BUMBOS); chapa = um(CHAPAS); canos = um(CANOS); }
        (corre ? corrida : garagem)(quando, i, compasso, d);
        quando += d; passo++;
      }
    },
  };
}
