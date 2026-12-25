// Toque e teclado viram um comando só: { d: -1..1, h: -1..1, a, b, p }. A nave acelera sozinha; h é a altura pedida
// na pista e a subida ou descida na ilha.
const LADO = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };
const ALTURA = { ArrowUp: 1, KeyW: 1, ArrowDown: -1, KeyS: -1 };
const BOTAO = { KeyZ: 'a', KeyJ: 'a', Digit1: 'a', Space: 'a', KeyX: 'b', KeyK: 'b', Digit2: 'b', KeyC: 'p', KeyL: 'p', Digit3: 'p', ShiftLeft: 'p', KeyE: 'p' };
const MORTA = 4, CURSO = 44; // pixels do meio até virar tudo
const MORTA_ALTO = 18, SAI_ALTO = 12, CURSO_ALTO = 36;
const DEITADO = matchMedia('(orientation: landscape)'); // cada polegar com o seu eixo: esquerdo sobe e desce, direito vira
const FUGA = 60; // o dedo que passa disto leva o centro junto
const PINO = 34;
const curva = (v, morta, curso, forca) => Math.sign(v) * Math.min(1, Math.max(0, Math.abs(v) - morta) / curso) ** forca;

export function criarControles() {
  const teclas = new Set();
  const alavancas = []; // uma por metade da tela
  const dedos = new Map(); // ponteiro -> botão
  const toque = { a: false, b: false, p: false }; // toque curto entre dois passos
  let leme = 0, sobe = 0;
  let auto = null;

  const digitando = (e) => e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey;
  addEventListener('keydown', (e) => {
    if (digitando(e) || !(LADO[e.code] || ALTURA[e.code] || BOTAO[e.code])) return;
    // com uma tela aberta, espaço e setas continuam sendo do navegador
    if (!document.body.classList.contains('correndo') || document.querySelector('.tela')) return;
    if (BOTAO[e.code] && !e.repeat) toque[BOTAO[e.code]] = true;
    teclas.add(e.code);
    e.preventDefault();
  });
  addEventListener('keyup', (e) => teclas.delete(e.code));
  const soltarTudo = () => { toque.a = toque.b = toque.p = false; teclas.clear(); dedos.clear(); for (const l of alavancas) l.soltar(); };
  addEventListener('blur', soltarTudo);
  DEITADO.addEventListener('change', soltarTudo);
  const largar = (e) => { for (const l of alavancas) if (e.pointerId === l.id) l.soltar(); dedos.delete(e.pointerId); };
  addEventListener('pointerup', largar);
  addEventListener('pointercancel', largar);

  return {
    soltarTudo,
    // o centro nasce onde o dedo pousa. `eixos(deitado)` diz o que esta metade manda: 'd' vira, 'h' sobe e desce, 'dh' os dois
    direcional(zona, manete, eixos) {
      const pino = manete.querySelector('.pino');
      let x0 = 0, y0 = 0, alto = false, vale = 'dh';
      const l = { id: null, d: 0, h: 0, tem: (eixo) => l.id !== null && vale.includes(eixo), soltar() { l.id = null; l.d = l.h = 0; alto = false; manete.classList.remove('ativa'); manete.style.left = manete.style.top = ''; pino.style.transform = ''; } };
      alavancas.push(l);
      const por = () => { const c = zona.getBoundingClientRect(); manete.style.left = `${x0 - c.left - manete.offsetWidth / 2}px`; manete.style.top = `${y0 - c.top - manete.offsetHeight / 2}px`; };
      const mover = (e) => {
        let x = vale.includes('d') ? e.clientX - x0 : 0, y = vale.includes('h') ? e.clientY - y0 : 0;
        const longe = Math.hypot(x, y);
        if (longe > FUGA) { const k = (longe - FUGA) / longe; x0 += x * k; y0 += y * k; x -= x * k; y -= y * k; por(); }
        l.d = curva(x, MORTA, CURSO, 1.3);
        // com os dois eixos num dedo só, o polegar anda em arco: quanto mais para o lado, mais é preciso subir para valer
        const morta = vale === 'h' ? MORTA + 2 : Math.max(alto ? SAI_ALTO : MORTA_ALTO, Math.abs(x) * 0.5);
        alto = Math.abs(y) > morta;
        l.h = -curva(y, morta, CURSO_ALTO, 1.4);
        const k = Math.min(1, PINO / (Math.hypot(x, y) || 1));
        pino.style.transform = `translate(${(x * k).toFixed(1)}px, ${(y * k).toFixed(1)}px)`;
      };
      zona.addEventListener('pointerdown', (e) => {
        if (l.id !== null) return;
        vale = eixos(DEITADO.matches);
        l.id = e.pointerId; x0 = e.clientX; y0 = e.clientY;
        zona.setPointerCapture(e.pointerId);
        manete.classList.add('ativa'); por(); mover(e); e.preventDefault();
      });
      zona.addEventListener('pointermove', (e) => { if (e.pointerId === l.id) mover(e); });
    },
    botao(no, qual) {
      no.addEventListener('pointerdown', (e) => { dedos.set(e.pointerId, qual); toque[qual] = true; e.preventDefault(); });
      no.addEventListener('contextmenu', (e) => e.preventDefault());
    },
    automatico(fn) { auto = fn; }, // devolve quais armas têm alvo agora
    ler(dt) {
      let d = 0, h = 0;
      for (const t of teclas) { d += LADO[t] ?? 0; h += ALTURA[t] ?? 0; }
      const chega = (v, alvo, taxa) => v + Math.max(-dt * taxa, Math.min(dt * taxa, Math.max(-1, Math.min(1, alvo)) - v));
      // no teclado o leme entra em menos de um décimo de segundo, para dar toques leves
      const vira = alavancas.find((l) => l.tem('d')), ergue = alavancas.find((l) => l.tem('h'));
      leme = vira ? vira.d : chega(leme, d, 13); sobe = ergue ? ergue.h : chega(sobe, h, 9);
      const s = { d: leme, h: sobe, a: toque.a, b: toque.b, p: toque.p };
      for (const t of teclas) if (BOTAO[t]) s[BOTAO[t]] = true;
      for (const q of dedos.values()) s[q] = true;
      const mira = auto?.();
      if (mira) { s.a ||= mira[0]; s.b ||= mira[1]; }
      toque.a = toque.b = toque.p = false;
      return s;
    },
  };
}
