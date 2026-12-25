// As formas dos efeitos, desenhadas em canvas na hora: nada a baixar. No atlas das bolotas o cinza diz o papel do
// ponto (preto = nanquim, médio = sombra, claro = cor, branco = brilho) e quem escolhe as tintas é o sombreador.
import { THREE } from '../base.js';

export const CEL = { bola: 0, bola2: 1, fogo: 2, estrela: 3, anel: 4, gota: 5, chama: 6, risco: 7, caco: 8, cristal: 9, pena: 10, folha: 11, ponto: 12, bolha: 13, escudo: 14, brilho: 15, espiral: 16, zap: 17, cano: 18, respingo: 19, aro: 20, po: 21 };
export const COLUNAS = 8, LINHAS = 4;
const L = 128, M = L / 2, TAU = Math.PI * 2;
const TINTA = '#000', SOMBRA = '#808080', COR = '#c0c0c0', LUZ = '#fff';

const sorte = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// contorno grosso, sombra, e a cor por cima um pouco deslocada para a luz: os três tons do quadrinho
function forma(g, caminho, { traco = 8, dx = -9, dy = -11, chapado = null } = {}) {
  g.save();
  g.lineJoin = 'round'; g.lineWidth = traco * 2; g.strokeStyle = TINTA;
  caminho(g); g.stroke();
  g.fillStyle = chapado ?? SOMBRA; g.fill();
  if (!chapado) {
    g.clip();
    g.translate(dx, dy); g.fillStyle = COR; caminho(g); g.fill();
  }
  g.restore();
}
const nuvem = (bolas) => (g) => { g.beginPath(); for (const [x, y, r] of bolas) { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); } };
const poligono = (pontos) => (g) => { g.beginPath(); pontos.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
const estrela = (n, fora, dentro, semente = 1) => poligono(Array.from({ length: n * 2 }, (_, i) => {
  const a = i / (n * 2) * TAU, r = i % 2 ? dentro * (0.85 + 0.3 * sorte(i + semente)) : fora * (0.72 + 0.28 * sorte(i * 3 + semente));
  return [M + Math.cos(a) * r, M + Math.sin(a) * r];
}));
function arco(g, x, y, r, de, ate, cor = LUZ, larg = 7) { g.strokeStyle = cor; g.lineWidth = larg; g.lineCap = 'round'; g.beginPath(); g.arc(x, y, r, de, ate); g.stroke(); }
const circulo = (x, y, r) => nuvem([[x, y, r]]);

const DESENHOS = {
  bola(g) {
    forma(g, nuvem([[64, 66, 36], [38, 72, 24], [90, 70, 25], [52, 42, 25], [82, 44, 23], [66, 90, 24]]));
    arco(g, 50, 40, 15, 3.5, 4.9); arco(g, 84, 74, 15, 0.1, 1.5, TINTA, 4); arco(g, 46, 76, 12, 1.6, 2.8, TINTA, 4);
  },
  bola2(g) {
    forma(g, nuvem([[62, 62, 38], [92, 60, 22], [34, 58, 22], [56, 92, 22], [82, 90, 20], [66, 34, 24], [36, 84, 17]]));
    arco(g, 52, 46, 20, 3.4, 4.6); arco(g, 72, 66, 18, 0.3, 1.4, TINTA, 4);
  },
  fogo(g) {
    forma(g, estrela(11, 62, 43, 7), { traco: 6 });
    g.fillStyle = LUZ; nuvem([[58, 58, 19], [72, 68, 13], [48, 70, 11]])(g); g.fill();
  },
  estrela(g) {
    forma(g, estrela(10, 62, 27, 3), { traco: 6, chapado: COR });
    g.fillStyle = LUZ; estrela(10, 34, 17, 3)(g); g.fill();
  },
  // poeira: nuvem rala de gomos, com traço fino
  po(g) {
    forma(g, nuvem([[48, 72, 24], [70, 52, 24], [88, 74, 22], [66, 84, 18], [28, 60, 12], [100, 44, 9], [22, 90, 7]]), { traco: 3, dx: -5, dy: -9 });
    arco(g, 62, 60, 13, 3.4, 5, LUZ, 5);
  },
  anel(g) {
    g.lineWidth = 12; g.strokeStyle = TINTA; circulo(M, M, 55)(g); g.stroke();
    g.lineWidth = 5; g.strokeStyle = LUZ; circulo(M, M, 52)(g); g.stroke();
  },
  // cabeça redonda à esquerda: esticada pela velocidade, a ponta fica para trás
  gota(g) { forma(g, (c) => { c.beginPath(); c.arc(42, M, 30, 1.2, -1.2); c.quadraticCurveTo(90, 46, 122, M); c.quadraticCurveTo(90, 82, 53, 92); c.closePath(); }); arco(g, 42, 60, 17, 3.2, 4.4); },
  chama(g) {
    const lingua = (c) => { c.beginPath(); c.moveTo(8, M); c.bezierCurveTo(10, 18, 52, 14, 70, 38); c.lineTo(98, 30); c.lineTo(88, 55); c.lineTo(123, M); c.lineTo(86, 76); c.lineTo(102, 96); c.lineTo(68, 92); c.bezierCurveTo(50, 114, 10, 110, 8, M); c.closePath(); };
    forma(g, lingua, { traco: 6, chapado: COR });
    g.fillStyle = LUZ; g.beginPath(); g.ellipse(36, M, 27, 19, 0, 0, TAU); g.fill();
  },
  risco(g) {
    forma(g, poligono([[6, M], [34, M - 17], [122, M], [34, M + 17]]), { traco: 5, chapado: COR });
    g.fillStyle = LUZ; poligono([[16, M], [36, M - 7], [90, M], [36, M + 7]])(g); g.fill();
  },
  caco(g) { forma(g, poligono([[18, 34], [88, 14], [112, 78], [64, 62], [40, 112]]), { dx: -14, dy: -12 }); },
  cristal(g) {
    forma(g, poligono([[64, 6], [92, 40], [86, 96], [64, 122], [38, 92], [36, 38]]), { dx: -26, dy: -4 });
    g.strokeStyle = LUZ; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(52, 36); g.lineTo(50, 82); g.stroke();
    g.strokeStyle = TINTA; g.lineWidth = 3; g.beginPath(); g.moveTo(64, 14); g.lineTo(66, 112); g.stroke();
  },
  pena(g) {
    forma(g, (c) => { c.beginPath(); c.moveTo(10, 100); c.bezierCurveTo(30, 40, 80, 10, 118, 22); c.lineTo(98, 40); c.lineTo(112, 44); c.bezierCurveTo(92, 84, 52, 100, 10, 100); c.closePath(); }, { traco: 7 });
    g.strokeStyle = TINTA; g.lineWidth = 5; g.beginPath(); g.moveTo(8, 108); g.quadraticCurveTo(48, 70, 100, 32); g.stroke();
  },
  folha(g) {
    forma(g, (c) => { c.beginPath(); c.moveTo(12, 64); c.quadraticCurveTo(58, 8, 118, 62); c.quadraticCurveTo(62, 114, 12, 64); c.closePath(); });
    g.strokeStyle = TINTA; g.lineWidth = 4; g.beginPath(); g.moveTo(16, 64); g.lineTo(110, 62); g.stroke();
  },
  ponto(g) { forma(g, circulo(M, M, 52), { traco: 10 }); g.fillStyle = LUZ; circulo(48, 46, 15)(g); g.fill(); },
  bolha(g) {
    forma(g, circulo(M, M, 54), { traco: 8, dx: -12, dy: -14 });
    arco(g, M, M, 38, 3.4, 4.5, LUZ, 11); g.fillStyle = LUZ; circulo(86, 84, 7)(g); g.fill();
    g.strokeStyle = TINTA; g.lineWidth = 4; circulo(80, 48, 9)(g); g.stroke(); circulo(46, 86, 6)(g); g.stroke();
  },
  escudo(g) {
    g.lineWidth = 6; g.strokeStyle = TINTA; circulo(M, M, 59)(g); g.stroke();
    g.lineWidth = 2.5; g.strokeStyle = COR; circulo(M, M, 59)(g); g.stroke();
    for (const [de, ate] of [[3.4, 4.5], [0.3, 0.9]]) { arco(g, M, M, 50, de, ate, TINTA, 7); arco(g, M, M, 50, de, ate, LUZ, 3); }
  },
  brilho(g) { forma(g, estrela(4, 66, 12, 9), { traco: 5, chapado: LUZ }); },
  espiral(g) {
    const braco = (larg, cor) => {
      g.strokeStyle = cor; g.lineCap = 'round';
      for (let b = 0; b < 3; b++) for (let i = 0; i < 18; i++) {
        const passo = (k) => { const a = b * TAU / 3 + k * 0.2, r = 8 + k * 2.9; return [M + Math.cos(a) * r, M + Math.sin(a) * r]; };
        g.lineWidth = larg * (0.45 + i / 30); g.beginPath(); g.moveTo(...passo(i)); g.lineTo(...passo(i + 1)); g.stroke();
      }
    };
    braco(21, TINTA); braco(10, COR);
    g.fillStyle = TINTA; circulo(M, M, 15)(g); g.fill();
  },
  zap(g) { forma(g, poligono([[74, 4], [30, 70], [58, 70], [44, 124], [100, 50], [70, 50], [96, 4]]), { traco: 6, chapado: COR }); },
  // clarão de cano: sai da boca (à esquerda) e abre para a frente
  cano(g) {
    forma(g, poligono([[6, 64], [30, 44], [34, 8], [58, 40], [104, 22], [86, 52], [124, 64], [86, 76], [104, 108], [58, 88], [34, 120], [30, 84]]), { traco: 5, chapado: COR });
    g.fillStyle = LUZ; poligono([[12, 64], [40, 48], [50, 30], [62, 54], [96, 64], [62, 74], [50, 98], [40, 80]])(g); g.fill();
  },
  respingo(g) {
    const bolas = [[64, 64, 30]];
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + sorte(i) * 0.5, r = 36 + sorte(i + 9) * 14; bolas.push([64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 7 + sorte(i + 4) * 6], [64 + Math.cos(a) * r * 0.6, 64 + Math.sin(a) * r * 0.6, 11]); }
    forma(g, nuvem(bolas), { traco: 5 });
  },
  // anel fino, para o que envolve sem tapar
  aro(g) {
    g.lineWidth = 9; g.strokeStyle = TINTA; circulo(M, M, 57)(g); g.stroke();
    g.lineWidth = 3; g.strokeStyle = COR; circulo(M, M, 57)(g); g.stroke();
  },
};

const tela = (l, a) => { const c = document.createElement('canvas'); c.width = l; c.height = a; return c; };
const textura = (c) => { const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; };

let formas = null;
export function atlasFormas() {
  if (formas) return formas;
  const c = tela(L * COLUNAS * 2, L * LINHAS * 2), g = c.getContext('2d');
  g.scale(2, 2);
  for (const [nome, i] of Object.entries(CEL)) {
    g.save();
    g.translate(i % COLUNAS * L, Math.floor(i / COLUNAS) * L);
    g.beginPath(); g.rect(1, 1, L - 2, L - 2); g.clip();
    DESENHOS[nome](g);
    g.restore();
  }
  return (formas = textura(c));
}

// ---------- letreiro: palavras, algarismos e o estouro atrás delas ----------
export const PALAVRAS = ['BUM!', 'CRÁS!', 'POU!', 'TÓIN!', 'ZAP!', 'CÓÓÓ!'];
const LL = 1024, LA = 512;
// pedaços do atlas em [u, v, largura, altura]
const ret = (x, y, l, a) => [x / LL, 1 - (y + a) / LA, l / LL, a / LA];
export const RET_PALAVRA = PALAVRAS.map((_, i) => ret(i % 2 * 512, Math.floor(i / 2) * 128, 512, 128));
export const RET_DIGITO = Array.from({ length: 10 }, (_, i) => ret(i * 80, 384, 80, 128));
export const RET_ESTOURO = ret(800, 384, 128, 128);

let letras = null;
export function atlasLetras() {
  if (letras) return letras;
  const c = tela(LL * 2, LA * 2), g = c.getContext('2d');
  g.scale(2, 2);
  // `cela`: largura do pedaço; o traço de uma letra não pode vazar para a vizinha
  const escreve = (texto, x, y, larg, corpo, traco, cela) => {
    g.save();
    g.beginPath(); g.rect(x - cela / 2 + 1, y - 62, cela - 2, 124); g.clip();
    g.translate(x, y);
    g.font = `italic 800 ${corpo}px Saira, "Arial Narrow", sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.scale(Math.min(1.3, larg / g.measureText(texto).width), 1);
    // nanquim grosso e uma sombra para baixo: letra de capa de gibi
    g.strokeStyle = TINTA; g.lineWidth = traco; g.strokeText(texto, 0, 0);
    g.lineWidth = traco * 0.6; g.strokeText(texto, 6, 9);
    g.fillStyle = LUZ; g.fillText(texto, 0, 0);
    g.restore();
  };
  const pintar = () => {
    g.clearRect(0, 0, LL, LA);
    PALAVRAS.forEach((p, i) => escreve(p, i % 2 * 512 + 252, Math.floor(i / 2) * 128 + 66, 450, 100, 18, 504));
    for (let i = 0; i < 10; i++) escreve(String(i), i * 80 + 40, 448, 44, 92, 14, 80);
    g.save();
    g.translate(800, 384);
    forma(g, estrela(13, 62, 40, 5), { traco: 4, chapado: LUZ });
    g.restore();
  };
  pintar();
  letras = textura(c);
  document.fonts?.load('italic 800 100px Saira').then(() => { pintar(); letras.needsUpdate = true; }).catch(() => {});
  return letras;
}
