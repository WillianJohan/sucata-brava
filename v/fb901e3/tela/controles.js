// Toque, mouse e teclado viram um comando só: { d, h, g, r: -1..1, a, b, p }. `d` e `h` apontam o bico (na pista, `h` é a altura),
// `g` acelera ou freia, `r` rola de lado. Sem mexer em nada a nave segue em velocidade de cruzeiro.
const TECLA = { ArrowLeft: ['d', -1], ArrowRight: ['d', 1], ArrowUp: ['h', 1], ArrowDown: ['h', -1], KeyW: ['g', 1], KeyS: ['g', -1], KeyA: ['r', -1], KeyD: ['r', 1] };
const BOTAO = { Digit1: 'a', KeyZ: 'a', Digit2: 'b', KeyX: 'b', Space: 'p', Digit3: 'p', KeyC: 'p' };
const PRESSA = { d: 13, h: 9, g: 9, r: 11 }; // por segundo, para o comando do teclado chegar ao fim
const MORTA = 4, CURSO = 44; // pixels do meio até virar tudo
const MORTA_ALTO = 18, SAI_ALTO = 12, CURSO_ALTO = 36;
const FUGA = 60; // o dedo que passa disto leva o centro junto
const PINO = 34;
const RATO = 0.34, RATO_MORTA = 0.05; // em lados menores da janela: do meio dela até virar tudo, e a folga do meio
const DEITADO = matchMedia('(orientation: landscape)');
const curva = (v, morta, curso, forca) => Math.sign(v) * Math.min(1, Math.max(0, Math.abs(v) - morta) / curso) ** forca;
const limite = (v) => Math.max(-1, Math.min(1, v));

export function criarControles() {
  const teclas = new Set();
  const alavancas = [];
  const dedos = new Map(); // ponteiro -> botão
  const toque = { a: false, b: false, p: false }; // toque curto entre dois passos
  const agora = { d: 0, h: 0, g: 0, r: 0 };
  const rato = { ativo: false, x: 0, y: 0, d: 0, h: 0, andou: 0 };
  let auto = null, inverte = false, livre = false, aoTrocarAuto = null;

  const jogando = () => document.body.classList.contains('correndo') && !document.querySelector('.tela') && !document.body.classList.contains('coberto');
  const digitando = (e) => e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey;
  addEventListener('keydown', (e) => {
    // com uma tela aberta, espaço e setas continuam sendo do navegador
    if (digitando(e) || !jogando()) return;
    if (e.code === 'KeyR') { if (!e.repeat) aoTrocarAuto?.(); return; }
    if (!TECLA[e.code] && !BOTAO[e.code]) return;
    if (BOTAO[e.code] && !e.repeat) toque[BOTAO[e.code]] = true;
    if (e.code.startsWith('Arrow')) rato.ativo = false; // quem usa as setas não briga com o mouse parado
    teclas.add(e.code);
    e.preventDefault();
  });
  addEventListener('keyup', (e) => teclas.delete(e.code));
  const soltarTudo = () => { toque.a = toque.b = toque.p = false; teclas.clear(); dedos.clear(); rato.ativo = false; for (const l of alavancas) l.soltar(); };
  addEventListener('blur', soltarTudo);
  DEITADO.addEventListener('change', soltarTudo);
  const largar = (e) => { for (const l of alavancas) if (e.pointerId === l.id) l.soltar(); dedos.delete(e.pointerId); };
  addEventListener('pointerup', largar);
  addEventListener('pointercancel', largar);

  // mouse: a nave vira para onde o cursor está em relação ao meio da janela
  const doMouse = (e) => e.pointerType === 'mouse';
  let comMouse = false; // o toque também gera `mousedown` logo depois; esse não atira
  addEventListener('pointerdown', (e) => { comMouse = doMouse(e); }, true);
  addEventListener('pointermove', (e) => {
    if (!doMouse(e) || !jogando()) return;
    // quem está nas setas não perde o comando porque a mesa tremeu
    if (!rato.ativo && ([...teclas].some((t) => t.startsWith('Arrow')) || (rato.andou += Math.abs(e.movementX) + Math.abs(e.movementY)) < 6)) return;
    rato.andou = 0;
    const raio = Math.min(innerWidth, innerHeight) * RATO, x = (e.clientX - innerWidth / 2) / raio, y = (innerHeight / 2 - e.clientY) / raio;
    Object.assign(rato, { ativo: true, x: e.clientX, y: e.clientY, d: curva(x, RATO_MORTA, 1 - RATO_MORTA, 1.3), h: curva(y, RATO_MORTA, 1 - RATO_MORTA, 1.3) });
  });
  document.documentElement.addEventListener('mouseleave', () => { rato.d = rato.h = 0; });
  addEventListener('mousedown', (e) => {
    if (!comMouse || !jogando() || e.target.closest?.('button')) return;
    const q = e.button === 2 ? 'b' : e.button === 0 ? 'a' : null;
    if (q) { toque[q] = true; teclas.add(`rato-${q}`); e.preventDefault(); }
  });
  addEventListener('mouseup', (e) => { if (e.button === 0) teclas.delete('rato-a'); else if (e.button === 2) teclas.delete('rato-b'); });
  addEventListener('contextmenu', (e) => { if (jogando()) e.preventDefault(); });

  return {
    soltarTudo, rato,
    set inverte(sim) { inverte = sim; },
    set livre(sim) { livre = sim; }, // no mundo aberto o bico aponta para qualquer lado; na pista a altura é mais presa
    set aoTrocarAuto(fn) { aoTrocarAuto = fn; },
    // o centro nasce onde o dedo pousa, ou fica no lugar se `presa`. `eixos(deitado)` diz o que esta mexe na horizontal e na vertical
    direcional(zona, manete, eixos, presa = false) {
      const pino = manete.querySelector('.pino');
      let x0 = 0, y0 = 0, alto = false, ex = '', ey = '';
      const l = { id: null, valor: {}, soltar() { l.id = null; l.valor = {}; alto = false; manete.classList.remove('ativa'); manete.style.left = manete.style.top = ''; pino.style.transform = ''; } };
      alavancas.push(l);
      const por = () => { if (presa) return; const c = zona.getBoundingClientRect(); manete.style.left = `${x0 - c.left - manete.offsetWidth / 2}px`; manete.style.top = `${y0 - c.top - manete.offsetHeight / 2}px`; };
      const mover = (e) => {
        let x = ex ? e.clientX - x0 : 0, y = ey ? e.clientY - y0 : 0;
        const longe = Math.hypot(x, y);
        if (longe > FUGA && !presa) { const k = (longe - FUGA) / longe; x0 += x * k; y0 += y * k; x -= x * k; y -= y * k; por(); }
        // o polegar anda em arco: onde os dois eixos não pesam igual, quanto mais para um lado mais é preciso mexer no outro para valer
        const doGas = ey === 'g', solto = ey === 'h' && livre;
        const morta = solto ? MORTA + 2 : Math.max(alto ? SAI_ALTO : doGas ? 8 : MORTA_ALTO, Math.abs(x) * 0.5);
        alto = Math.abs(y) > morta;
        if (ex) l.valor[ex] = doGas ? curva(x, Math.max(14, Math.abs(y) * 0.5), CURSO_ALTO, 1.2) : curva(x, MORTA, CURSO, 1.3);
        if (ey) l.valor[ey] = -curva(y, morta, solto ? CURSO : CURSO_ALTO, solto ? 1.3 : 1.4);
        const k = Math.min(1, PINO / (Math.hypot(x, y) || 1));
        pino.style.transform = `translate(${(x * k).toFixed(1)}px, ${(y * k).toFixed(1)}px)`;
      };
      zona.addEventListener('pointerdown', (e) => {
        if (l.id !== null || doMouse(e)) return;
        [ex, ey] = eixos(DEITADO.matches);
        l.id = e.pointerId; x0 = e.clientX; y0 = e.clientY;
        if (presa) { const c = manete.getBoundingClientRect(); y0 = c.top + c.height / 2; }
        zona.setPointerCapture(e.pointerId);
        manete.classList.add('ativa'); por(); mover(e); e.preventDefault();
      });
      zona.addEventListener('pointermove', (e) => { if (e.pointerId === l.id) mover(e); });
    },
    // o mouse aponta com o cursor em qualquer canto: em cima de um botão da tela o clique continua sendo a arma 1
    botao(no, qual) {
      no.addEventListener('pointerdown', (e) => { if (doMouse(e)) return; dedos.set(e.pointerId, qual); toque[qual] = true; e.preventDefault(); });
    },
    automatico(fn) { auto = fn; }, // devolve quais armas atiram sozinhas agora
    ler(dt) {
      const pede = { d: 0, h: 0, g: 0, r: 0 };
      for (const t of teclas) if (TECLA[t]) pede[TECLA[t][0]] += TECLA[t][1];
      for (const k of Object.keys(pede)) {
        const dedo = alavancas.find((l) => l.id !== null && k in l.valor);
        if (dedo) agora[k] = dedo.valor[k];
        else if (rato.ativo && (k === 'd' || k === 'h')) agora[k] += limite((rato[k] - agora[k]) * Math.min(1, dt * 18)); // mão treme: alisa de leve
        else agora[k] += Math.max(-dt * PRESSA[k], Math.min(dt * PRESSA[k], limite(pede[k]) - agora[k]));
      }
      const s = { ...agora, h: inverte ? -agora.h : agora.h, a: toque.a || teclas.has('rato-a'), b: toque.b || teclas.has('rato-b'), p: toque.p };
      for (const t of teclas) if (BOTAO[t]) s[BOTAO[t]] = true;
      for (const q of dedos.values()) s[q] = true;
      const mira = auto?.(dt);
      if (mira) { s.a ||= mira[0]; s.b ||= mira[1]; }
      toque.a = toque.b = toque.p = false;
      return s;
    },
  };
}
