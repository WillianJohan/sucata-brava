// Toque e teclado viram um comando só: { d: -1..1, h: -1..1, a, b, p }. A nave acelera sozinha; h é a altura pedida.
const LADO = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };
const ALTURA = { ArrowUp: 1, KeyW: 1, ArrowDown: -1, KeyS: -1 };
const BOTAO = { KeyZ: 'a', KeyJ: 'a', Digit1: 'a', Space: 'a', KeyX: 'b', KeyK: 'b', Digit2: 'b', KeyC: 'p', KeyL: 'p', Digit3: 'p', ShiftLeft: 'p', KeyE: 'p' };
const MORTA = 4, CURSO = 44; // pixels do meio até virar tudo
const MORTA_ALTO = 18, SAI_ALTO = 12, CURSO_ALTO = 36;
const FUGA = 60; // o dedo que passa disto leva o centro junto
const PINO = 34;
const curva = (v, morta, curso, forca) => Math.sign(v) * Math.min(1, Math.max(0, Math.abs(v) - morta) / curso) ** forca;

export function criarControles() {
  const teclas = new Set();
  const dedo = { id: null, d: 0, h: 0, x: 0, y: 0, alto: false };
  const dedos = new Map(); // ponteiro -> botão
  const toque = { a: false, b: false, p: false }; // toque curto entre dois passos
  let leme = 0, sobe = 0;
  let auto = null, descansar = () => {};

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
  const soltarDedo = () => { dedo.id = null; dedo.d = dedo.h = 0; dedo.alto = false; descansar(); };
  const soltarTudo = () => { toque.a = toque.b = toque.p = false; teclas.clear(); dedos.clear(); soltarDedo(); };
  addEventListener('blur', soltarTudo);
  const largar = (e) => { if (e.pointerId === dedo.id) soltarDedo(); dedos.delete(e.pointerId); };
  addEventListener('pointerup', largar);
  addEventListener('pointercancel', largar);

  return {
    soltarTudo,
    // metade esquerda da tela: o centro nasce onde o dedo pousa
    direcional(zona, manete) {
      const pino = manete.querySelector('.pino');
      const por = () => { const c = zona.getBoundingClientRect(), l = manete.offsetWidth / 2; manete.style.left = `${dedo.x - c.left - l}px`; manete.style.top = `${dedo.y - c.top - l}px`; };
      const mover = (e) => {
        let x = e.clientX - dedo.x, y = e.clientY - dedo.y;
        const longe = Math.hypot(x, y);
        if (longe > FUGA) { const k = (longe - FUGA) / longe; dedo.x += x * k; dedo.y += y * k; x -= x * k; y -= y * k; por(); }
        dedo.d = curva(x, MORTA, CURSO, 1.3);
        // o polegar anda em arco: quanto mais para o lado, mais é preciso subir para valer como altura
        const morta = Math.max(dedo.alto ? SAI_ALTO : MORTA_ALTO, Math.abs(x) * 0.5);
        dedo.alto = Math.abs(y) > morta;
        dedo.h = -curva(y, morta, CURSO_ALTO, 1.4);
        const k = Math.min(1, PINO / (Math.hypot(x, y) || 1));
        if (pino) pino.style.transform = `translate(${(x * k).toFixed(1)}px, ${(y * k).toFixed(1)}px)`;
      };
      descansar = () => { manete.classList.remove('ativa'); manete.style.left = manete.style.top = ''; if (pino) pino.style.transform = ''; };
      zona.addEventListener('pointerdown', (e) => {
        if (dedo.id !== null) return;
        dedo.id = e.pointerId; dedo.x = e.clientX; dedo.y = e.clientY;
        zona.setPointerCapture(e.pointerId);
        manete.classList.add('ativa'); por(); mover(e); e.preventDefault();
      });
      zona.addEventListener('pointermove', (e) => { if (e.pointerId === dedo.id) mover(e); });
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
      if (dedo.id !== null) { leme = dedo.d; sobe = dedo.h; } else { leme = chega(leme, d, 13); sobe = chega(sobe, h, 9); }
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
