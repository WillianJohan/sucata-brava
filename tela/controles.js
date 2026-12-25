// Toque e teclado viram um comando só: { d: -1..1, a, b, p }. A nave acelera sozinha.
const LADO = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };
const BOTAO = { KeyZ: 'a', KeyJ: 'a', Digit1: 'a', Space: 'a', KeyX: 'b', KeyK: 'b', Digit2: 'b', KeyC: 'p', KeyL: 'p', Digit3: 'p', ShiftLeft: 'p', ArrowUp: 'p', KeyW: 'p' };
const CURSO = 48; // pixels do meio até virar tudo

export function criarControles() {
  const teclas = new Set();
  const dedo = { id: null, d: 0 };
  const dedos = new Map(); // ponteiro -> botão
  const toque = { a: false, b: false, p: false }; // toque curto entre dois passos
  let leme = 0;
  let auto = null;

  const digitando = (e) => e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey;
  addEventListener('keydown', (e) => {
    if (digitando(e) || !(LADO[e.code] || BOTAO[e.code])) return;
    // com uma tela aberta, espaço e setas continuam sendo do navegador
    if (!document.body.classList.contains('correndo') || document.querySelector('.tela')) return;
    if (BOTAO[e.code] && !e.repeat) toque[BOTAO[e.code]] = true;
    teclas.add(e.code);
    e.preventDefault();
  });
  addEventListener('keyup', (e) => teclas.delete(e.code));
  const soltarTudo = () => { toque.a = toque.b = toque.p = false; teclas.clear(); dedos.clear(); dedo.id = null; dedo.d = 0; };
  addEventListener('blur', soltarTudo);
  const largar = (e) => { if (e.pointerId === dedo.id) { dedo.id = null; dedo.d = 0; } dedos.delete(e.pointerId); };
  addEventListener('pointerup', largar);
  addEventListener('pointercancel', largar);

  return {
    soltarTudo,
    // metade esquerda da tela: o dedo vira a nave conforme a distância do meio do direcional
    direcional(zona, manete) {
      const mover = (e) => {
        const c = manete.getBoundingClientRect();
        const x = (e.clientX - c.left - c.width / 2) / CURSO;
        dedo.d = Math.abs(x) < 0.12 ? 0 : Math.max(-1, Math.min(1, x));
      };
      zona.addEventListener('pointerdown', (e) => { if (dedo.id !== null) return; dedo.id = e.pointerId; zona.setPointerCapture(e.pointerId); mover(e); e.preventDefault(); });
      zona.addEventListener('pointermove', (e) => { if (e.pointerId === dedo.id) mover(e); });
    },
    botao(no, qual) {
      no.addEventListener('pointerdown', (e) => { dedos.set(e.pointerId, qual); toque[qual] = true; e.preventDefault(); });
      no.addEventListener('contextmenu', (e) => e.preventDefault());
    },
    automatico(fn) { auto = fn; }, // devolve quais armas têm alvo agora
    ler(dt) {
      let d = 0;
      for (const t of teclas) d += LADO[t] ?? 0;
      // no teclado o leme entra em um décimo de segundo, para dar toques leves
      if (dedo.id !== null) leme = dedo.d; else leme += Math.max(-dt * 9, Math.min(dt * 9, Math.max(-1, Math.min(1, d)) - leme));
      const s = { d: leme, a: toque.a, b: toque.b, p: toque.p };
      for (const t of teclas) if (BOTAO[t]) s[BOTAO[t]] = true;
      for (const q of dedos.values()) s[q] = true;
      const mira = auto?.();
      if (mira) { s.a ||= mira[0]; s.b ||= mira[1]; }
      toque.a = toque.b = toque.p = false;
      return s;
    },
  };
}
