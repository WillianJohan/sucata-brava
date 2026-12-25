// A troca de cena: ladrilhos xadrez cobrem a tela em onda ou em espiral, o cartão aparece, a cena muda por trás e eles somem.
// Quem dá o relógio é o laço do jogo, então montar um cenário pesado atrás dela não come a animação.
const FECHA = 0.42, ABRE = 0.46; // segundos
const CORES = {
  deserto: ['#f0a93a', '#e2932a'], floresta: ['#7ed03b', '#66b52c'], caverna: ['#35b6e6', '#2499cc'], arena: ['#e8452c', '#cf3320'], padrao: ['#ffc41f', '#f2ae0c'],
};
const TINTA = '#141016';

// em que momento (0 a 1) cada ladrilho começa a crescer
const ORDENS = {
  onda: (cols, lins) => { const v = []; for (let l = 0; l < lins; l++) for (let c = 0; c < cols; c++) v.push((c + l) / (cols + lins - 2)); return v; },
  espiral(cols, lins) {
    const v = new Array(cols * lins).fill(-1), total = cols * lins;
    let c = 0, l = 0, dc = 1, dl = 0;
    for (let i = 0; i < total; i++) {
      v[l * cols + c] = i / (total - 1);
      const nc = c + dc, nl = l + dl;
      if (nc < 0 || nl < 0 || nc >= cols || nl >= lins || v[nl * cols + nc] >= 0) [dc, dl] = [-dl, dc];
      c += dc; l += dl;
    }
    return v;
  },
};

export function criarCortina(raiz, som) {
  const tela = document.createElement('canvas'), g = tela.getContext('2d'), lugar = document.createElement('div');
  lugar.className = 'lugar-do-cartao';
  raiz.append(tela, lugar);
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');
  let fase = 'aberta', k = 0, pedido = null, coberta = 0, quadros = 0;
  let cols = 1, lins = 1, lado = 1, ordem = [0], cores = CORES.padrao;
  // tocar na tela adianta o cartão
  raiz.addEventListener('pointerdown', (e) => { if (pedido) pedido.minimo = 0; e.preventDefault(); });

  function medir(desenho) {
    const l = innerWidth, a = innerHeight, d = Math.min(2, devicePixelRatio || 1);
    tela.width = l * d; tela.height = a * d;
    lado = Math.ceil(Math.max(l, a) / 13 * d);
    cols = Math.max(2, Math.ceil(tela.width / lado)); lins = Math.max(2, Math.ceil(tela.height / lado));
    ordem = (ORDENS[desenho] ?? ORDENS.onda)(cols, lins);
  }
  function pintar() {
    g.clearRect(0, 0, tela.width, tela.height);
    if (k <= 0) return;
    if (calmo.matches) { g.globalAlpha = k; g.fillStyle = cores[0]; g.fillRect(0, 0, tela.width, tela.height); g.globalAlpha = 1; return; }
    const CADA = 0.34; // quanto do tempo um ladrilho leva para crescer
    for (let i = 0; i < ordem.length; i++) {
      const t = Math.min(1, (k - ordem[i] * (1 - CADA)) / CADA);
      if (t <= 0) continue;
      const c = i % cols, l = (i - c) / cols, x = (c + 0.5) * lado, y = (l + 0.5) * lado;
      const m = Math.ceil(lado / 2 * (1 - (1 - t) ** 2)), borda = t < 1 ? Math.max(2, lado * 0.06) : 0;
      if (borda) { g.fillStyle = TINTA; g.fillRect(x - m - borda, y - m - borda, (m + borda) * 2, (m + borda) * 2); }
      g.fillStyle = cores[(c + l) % 2]; g.fillRect(x - m, y - m, m * 2, m * 2);
    }
  }
  const telas = document.getElementById('telas');
  const ir = (nova) => { fase = nova; telas.inert = fase === 'fechando' || fase === 'fechada'; // nem o teclado aperta o que está atrás
    raiz.className = fase === 'aberta' ? '' : `cobre ${fase}`; document.body.classList.toggle('coberto', fase === 'fechada'); };

  return {
    get ativa() { return fase !== 'aberta'; },
    get fechada() { return fase === 'fechada'; },
    // `meio` muda a cena com a tela coberta; `cartao` devolve o que se lê enquanto isso; `pronto` segura até a cena existir.
    // Um pedido novo toma o lugar do que ainda não chegou ao meio
    trocar({ desenho = 'onda', bioma = 'padrao', cartao = null, minimo = 0, pronto = () => true }, meio) {
      pedido = { desenho, cartao, minimo, pronto, meio };
      cores = CORES[bioma] ?? CORES.padrao;
      if (fase === 'aberta') { medir(desenho); k = 0; }
      if (fase !== 'fechada') { lugar.replaceChildren(); ir('fechando'); som.cortina(false); } else quadros = coberta = 0;
    },
    // desiste do que estava por vir e mostra o que houver atrás
    abrir() { pedido = null; if (fase === 'fechando' || fase === 'fechada') { lugar.replaceChildren(); ir('abrindo'); } },
    quadro(dt) {
      if (fase === 'aberta') return;
      if (fase === 'fechando') {
        k = Math.min(1, k + dt / FECHA); pintar();
        if (k === 1) { ir('fechada'); quadros = coberta = 0; }
        return;
      }
      if (fase === 'fechada') {
        quadros++; coberta += dt;
        // o cartão precisa de dois quadros para aparecer antes de o cenário novo prender a página
        if (quadros === 1) { const no = pedido.cartao?.(); lugar.replaceChildren(...(no ? [no] : [])); }
        if (quadros === 3) { const { meio } = pedido; coberta = 0; meio?.(); }
        if (quadros > 3 && pedido && coberta >= pedido.minimo && pedido.pronto()) { medir(pedido.desenho); pintar(); lugar.replaceChildren(); pedido = null; ir('abrindo'); som.cortina(true); }
        return;
      }
      k = Math.max(0, k - dt / ABRE); pintar();
      if (k === 0) ir('aberta');
    },
  };
}
