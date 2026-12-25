// Toque, mouse e teclado viram um comando só: { d, h, g, r: -1..1, a, b, p }. `d` vira; `h` é o ângulo do bico na ilha e a altura na pista;
// `g` acelera ou freia, `r` rola de lado. Sem mexer em nada a nave segue reta, nivelada e em velocidade de cruzeiro.
// Dois jeitos de pilotar: a alavanca (empurrou, vai para lá; soltou, nivela) e a mira solta (o mouse, ou o dedo arrastando, leva a mira e a
// nave vai atrás dela).
import { NARIZ } from '../nucleo/voo.js';

const TECLA = { ArrowLeft: ['d', -1], ArrowRight: ['d', 1], ArrowUp: ['h', 1], ArrowDown: ['h', -1], KeyW: ['g', 1], KeyS: ['g', -1], KeyA: ['r', -1], KeyD: ['r', 1] };
const BOTAO = { Digit1: 'a', KeyZ: 'a', Digit2: 'b', KeyX: 'b', Space: 'p', Digit3: 'p', KeyC: 'p' };
const PRESSA = { d: 13, h: 9, g: 9, r: 11 }; // por segundo, para o comando do teclado chegar ao fim
const MORTA = 4, CURSO = 44; // pixels do meio até virar tudo
const MORTA_ALTO = 18, SAI_ALTO = 12, CURSO_ALTO = 36;
const FUGA = 60; // o dedo que passa disto leva o centro junto
const PINO = 34;
const PASSO_RATO = 0.0023, PASSO_DEDO = 0.0052; // radianos de mira por pixel
const FOLGA = 0.75, FOLGA_ALTO = 0.6; // até onde a mira se afasta do bico
const CHAMA = 2.6; // força com que a nave vai atrás da mira
const BEIRA = 24, EMPURRA = 1.3; // sem prender o cursor, encostar na beira da janela continua virando
const VOLTA = 2.4; // na pista a mira solta volta ao meio sozinha
const DEITADO = matchMedia('(orientation: landscape)'), FINO = matchMedia('(hover: hover) and (pointer: fine)');
const curva = (v, morta, curso, forca) => Math.sign(v) * Math.min(1, Math.max(0, Math.abs(v) - morta) / curso) ** forca;
const limite = (v) => Math.max(-1, Math.min(1, v));

export function criarControles() {
  const teclas = new Set();
  const alavancas = [];
  const dedos = new Map(); // ponteiro -> botão
  const toque = { a: false, b: false, p: false }; // toque curto entre dois passos
  const agora = { d: 0, h: 0, g: 0, r: 0 };
  // a mira solta: rumo e subida, em radianos, no mundo. Na pista, `d` e `h` são quanto ela saiu do meio
  const guia = { ativa: false, rumo: 0, sobe: 0, d: 0, h: 0, andou: 0, bx: 0, by: 0, v: 0, bateu: 0 };
  let auto = null, inverte = false, livre = false, arrasta = false, sensivel = 1, aoTrocarAuto = null, aoSoltar = null;

  const jogando = () => document.body.classList.contains('correndo') && !document.querySelector('.tela') && !document.body.classList.contains('coberto');
  const digitando = (e) => e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey;
  addEventListener('keydown', (e) => {
    // com uma tela aberta, espaço e setas continuam sendo do navegador
    if (digitando(e) || !jogando()) return;
    if (e.code === 'KeyR') { if (!e.repeat) aoTrocarAuto?.(); return; }
    if (!TECLA[e.code] && !BOTAO[e.code]) return;
    if (BOTAO[e.code] && !e.repeat) toque[BOTAO[e.code]] = true;
    if (e.code.startsWith('Arrow')) guia.ativa = false; // quem usa as setas não briga com o mouse parado
    prender();
    teclas.add(e.code);
    e.preventDefault();
  });
  let setas = -1e4, mexeu = 0; // quando soltou uma seta e quando o mouse andou pela última vez
  addEventListener('keyup', (e) => { teclas.delete(e.code); if (e.code.startsWith('Arrow')) setas = performance.now(); });
  const soltarTudo = () => { toque.a = toque.b = toque.p = false; teclas.clear(); dedos.clear(); guia.ativa = false; guia.andou = 0; for (const l of alavancas) l.soltar(); };
  addEventListener('blur', soltarTudo);
  DEITADO.addEventListener('change', soltarTudo);
  const largar = (e) => { for (const l of alavancas) if (e.pointerId === l.id) l.soltar(); dedos.delete(e.pointerId); };
  addEventListener('pointerup', largar);
  addEventListener('pointercancel', largar);

  // mouse: leva a mira. O cursor fica preso na janela para nunca bater na beira da tela; Esc solta e pausa
  const doMouse = (e) => e.pointerType === 'mouse';
  const preso = () => document.pointerLockElement === document.body;
  let recusou = !document.body.requestPointerLock, tentou = -1e4;
  const prender = () => { if (preso() || !FINO.matches) return; tentou = performance.now(); document.body.requestPointerLock?.()?.catch?.(() => { recusou = true; }); };
  document.addEventListener('pointerlockerror', () => { recusou = true; });
  document.addEventListener('pointerlockchange', () => {
    document.body.classList.toggle('cursor-preso', preso()); // só some o cursor que está preso
    if (preso()) recusou = false;
    if (!preso() && jogando()) aoSoltar?.();
  });
  // puxa a mira tantos pixels
  function puxar(x, y, passo) {
    if (!guia.ativa) Object.assign(guia, { ativa: true, novo: true, d: 0, h: 0 });
    guia.px = (guia.px ?? 0) + x * passo * sensivel; guia.py = (guia.py ?? 0) - y * passo * sensivel * (inverte ? -1 : 1);
  }
  let comMouse = false; // o toque também gera `mousedown` logo depois; esse não atira
  addEventListener('pointerdown', (e) => { comMouse = doMouse(e); }, true);
  addEventListener('pointermove', (e) => {
    if (!doMouse(e) || !jogando()) return;
    const hora = performance.now();
    // o clique em Jogar ainda vale como licença para prender o cursor
    if (!preso() && !recusou && navigator.userActivation?.isActive && hora - tentou > 1000) prender();
    // quem está nas setas não perde o comando porque a mesa tremeu
    if (!guia.ativa) {
      if ([...teclas].some((t) => t.startsWith('Arrow')) || hora - setas < 500) return;
      if (hora - mexeu > 200) guia.andou = 0;
      mexeu = hora;
      if ((guia.andou += Math.abs(e.movementX) + Math.abs(e.movementY)) < 6) return;
    }
    guia.andou = 0;
    puxar(e.movementX, e.movementY, PASSO_RATO);
    const lado = (v, fim) => (preso() ? 0 : v < BEIRA ? -1 : v > fim - BEIRA ? 1 : 0);
    guia.bx = lado(e.clientX, innerWidth); guia.by = lado(e.clientY, innerHeight);
  });
  document.documentElement.addEventListener('mouseleave', () => { guia.bx = guia.by = 0; });
  addEventListener('mousedown', (e) => {
    if (!comMouse || !jogando() || e.target.closest?.('button')) return;
    const q = e.button === 2 ? 'b' : e.button === 0 ? 'a' : null;
    // o clique que prende o cursor não atira
    if (!preso() && FINO.matches && !recusou) { prender(); e.preventDefault(); return; }
    prender();
    if (q) { toque[q] = true; teclas.add(`rato-${q}`); e.preventDefault(); }
  });
  addEventListener('mouseup', (e) => { if (e.button === 0) teclas.delete('rato-a'); else if (e.button === 2) teclas.delete('rato-b'); });
  addEventListener('contextmenu', (e) => { if (jogando()) e.preventDefault(); });

  // leva a mira pelo que o mouse ou o dedo puxou e devolve em `d` e `h` o que a nave precisa fazer para ir atrás
  function seguirMira(j, dt) {
    const x = (guia.px ?? 0) + guia.bx * EMPURRA * dt, y = (guia.py ?? 0) - guia.by * EMPURRA * dt * (inverte ? -1 : 1), { f } = j.eixos;
    guia.px = guia.py = 0;
    if (!livre) {
      const some = Math.exp(-VOLTA * dt);
      guia.d = limite((guia.d + x * 2.4) * some); guia.h = limite((guia.h + y * 2.4) * some);
      return;
    }
    const rumo = Math.atan2(f[2], f[0]);
    // bateu: a batida virou o bico, e a mira recomeça nele em vez de insistir contra a parede
    const v = Math.hypot(j.vx, j.vy, j.vz);
    if (v < guia.v - 3 || v < 7) guia.bateu = 0.5;
    guia.v = v;
    if ((guia.bateu -= dt) > 0) guia.novo = true;
    if (guia.novo) { guia.rumo = rumo; guia.sobe = j.nariz; guia.novo = false; }
    const falta = (a) => Math.atan2(Math.sin(a - rumo), Math.cos(a - rumo));
    const lado = Math.max(-FOLGA, Math.min(FOLGA, falta(guia.rumo) + x));
    guia.rumo = rumo + lado;
    guia.sobe = Math.max(-NARIZ, Math.min(NARIZ, Math.max(j.nariz - FOLGA_ALTO, Math.min(j.nariz + FOLGA_ALTO, guia.sobe + y))));
    guia.d = limite(lado * CHAMA); guia.h = guia.sobe / NARIZ;
  }

  return {
    soltarTudo, guia, prender,
    soltarMouse() { if (preso()) document.exitPointerLock(); },
    set arrasta(sim) { arrasta = sim; guia.ativa = false; }, // no celular, na ilha: o dedo puxa a mira em vez de fazer alavanca
    set sensivel(v) { sensivel = v; },
    set aoSoltar(fn) { aoSoltar = fn; },
    set inverte(sim) { inverte = sim; },
    set livre(sim) { livre = sim; }, // no mundo aberto o bico aponta para qualquer lado; na pista a altura é mais presa
    set aoTrocarAuto(fn) { aoTrocarAuto = fn; },
    // o centro nasce onde o dedo pousa, ou fica no lugar se `presa`. `eixos` diz o que esta mexe na horizontal e na vertical
    direcional(zona, manete, [ex, ey], presa = false) {
      const pino = manete.querySelector('.pino');
      let x0 = 0, y0 = 0, alto = false, puxa = false;
      const l = { id: null, valor: {}, soltar() { l.id = null; l.valor = {}; alto = false; manete.classList.remove('ativa'); manete.style.left = manete.style.top = ''; pino.style.transform = ''; } };
      alavancas.push(l);
      const por = () => { if (presa) return; const c = zona.getBoundingClientRect(); manete.style.left = `${x0 - c.left - manete.offsetWidth / 2}px`; manete.style.top = `${y0 - c.top - manete.offsetHeight / 2}px`; };
      const mover = (e) => {
        if (puxa) { if (e.type !== 'pointerdown') puxar(e.clientX - x0, e.clientY - y0, PASSO_DEDO); x0 = e.clientX; y0 = e.clientY; return; }
        let x = ex ? e.clientX - x0 : 0, y = ey ? e.clientY - y0 : 0;
        const longe = Math.hypot(x, y);
        if (longe > FUGA && !presa) { const k = (longe - FUGA) / longe; x0 += x * k; y0 += y * k; x -= x * k; y -= y * k; por(); }
        // o polegar anda em arco: onde os dois eixos não pesam igual, quanto mais para um lado mais é preciso mexer no outro para valer
        const doGas = ey === 'g', curso = CURSO / sensivel, solto = ey === 'h' && livre;
        const morta = solto ? MORTA + 2 : Math.max(alto ? SAI_ALTO : doGas ? 8 : MORTA_ALTO, Math.abs(x) * 0.5);
        alto = Math.abs(y) > morta;
        if (ex) l.valor[ex] = curva(x, MORTA, curso, 1.3);
        if (ey) l.valor[ey] = -curva(y, morta, solto ? curso : CURSO_ALTO, solto ? 1.3 : 1.4);
        const k = Math.min(1, PINO / (Math.hypot(x, y) || 1));
        pino.style.transform = `translate(${(x * k).toFixed(1)}px, ${(y * k).toFixed(1)}px)`;
      };
      zona.addEventListener('pointerdown', (e) => {
        if (l.id !== null || doMouse(e)) return;
        puxa = arrasta && livre && !presa;
        l.id = e.pointerId; x0 = e.clientX; y0 = e.clientY;
        if (presa) { const c = manete.getBoundingClientRect(); y0 = c.top + c.height / 2; }
        zona.setPointerCapture(e.pointerId);
        if (!presa && !puxa) guia.ativa = false; // a alavanca manda; arrastando de novo, a mira segue de onde estava
        if (!puxa) { manete.classList.add('ativa'); por(); }
        mover(e); e.preventDefault();
      });
      zona.addEventListener('pointermove', (e) => { if (e.pointerId === l.id) mover(e); });
    },
    // com o mouse, o clique é sempre a arma 1, mesmo se o cursor escondido estiver em cima de um botão da tela
    botao(no, qual) {
      no.addEventListener('pointerdown', (e) => { if (doMouse(e)) return; dedos.set(e.pointerId, qual); toque[qual] = true; e.preventDefault(); });
    },
    automatico(fn) { auto = fn; }, // devolve quais armas atiram sozinhas agora
    // `j` é a nave: a mira solta precisa saber para onde o bico aponta
    ler(dt, j) {
      const pede = { d: 0, h: 0, g: 0, r: 0 };
      for (const t of teclas) if (TECLA[t]) pede[TECLA[t][0]] += TECLA[t][1];
      if (inverte) pede.h = -pede.h;
      if (guia.ativa) seguirMira(j, dt);
      if (j.estado !== 'voando') { guia.novo = true; guia.d = guia.h = guia.v = 0; } // renasceu: a mira recomeça no bico novo
      for (const k of Object.keys(pede)) {
        const dedo = alavancas.find((l) => l.id !== null && k in l.valor);
        if (dedo) agora[k] = k === 'h' && inverte ? -dedo.valor[k] : dedo.valor[k];
        else if (guia.ativa && (k === 'd' || k === 'h')) agora[k] = guia[k];
        else agora[k] += Math.max(-dt * PRESSA[k], Math.min(dt * PRESSA[k], limite(pede[k]) - agora[k]));
      }
      const s = { ...agora, a: toque.a || teclas.has('rato-a'), b: toque.b || teclas.has('rato-b'), p: toque.p };
      for (const t of teclas) if (BOTAO[t]) s[BOTAO[t]] = true;
      for (const q of dedos.values()) s[q] = true;
      const mira = auto?.(dt);
      if (mira) { s.a ||= mira[0]; s.b ||= mira[1]; }
      toque.a = toque.b = toque.p = false;
      return s;
    },
  };
}
