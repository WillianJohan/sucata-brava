// O ferro-velho das beiras: monte de lata, turbina partida, asa cravada, caminhão, nacele e o cargueiro encalhado.
import { THREE, caixa, tubo, juntar } from '../base.js';
import { barra } from './pecas.js';

const F = '#8b5a3f', C = '#7c8286', E = '#54474b', R = '#a75d3c', B = '#9a8d80', V = '#5f9a8c', CLARO = '#fff1d8', LARANJA = '#ff7a45', OCO = '#3b2f33';
const EM_PE = Math.PI / 2;
export const sucatas = () => [
  [caixa(3, 1.6, 2.2, F, { ry: 0.4, rz: 0.2 }), caixa(2, 1, 3, C, { x: 1.2, y: 0.8, ry: -0.5, rx: 0.3 }), tubo(0.35, 0.35, 4, E, { y: 1.4, rz: 0.6, ry: 1 }, 7), tubo(1, 1, 0.5, OCO, { x: -1.4, y: 0.9, ry: 0.8 }, 9), caixa(1.2, 0.3, 1.4, LARANJA, { x: -0.6, y: 1.5, ry: 0.9, rz: 0.3 })],
  [tubo(1.5, 1.9, 5, C, { y: 0.8, rz: 0.35, ry: 0.6 }, 10), tubo(1.1, 1.1, 5.2, OCO, { y: 0.8, rz: 0.35, ry: 0.6 }, 10), tubo(1.75, 1.85, 0.6, R, { x: -0.5, y: 0.4, z: 0.3, rz: 0.35, ry: 0.6 }, 10), caixa(0.3, 3.4, 1.7, F, { x: -1.4, y: 1.8, rz: 0.4 })],
  [caixa(0.4, 6.5, 2.4, C, { y: 2.2, rz: 0.24, rx: 0.12 }), caixa(0.44, 1.3, 2.44, LARANJA, { x: -0.62, y: 4.5, z: 0.3, rz: 0.24, rx: 0.12 }), caixa(0.5, 5, 0.4, F, { x: 0.5, y: 2, rz: 0.24 }), caixa(2.4, 0.5, 2, E, { y: 0.1 })],
  // caminhão com a carroceria tombada
  [caixa(2.4, 2.2, 2.6, V, { x: 3, y: 1.7, rz: 0.08 }), caixa(2.45, 0.8, 2.2, '#2d3b45', { x: 3.05, y: 2.1, rz: 0.08 }), caixa(1.4, 1.1, 2.3, V, { x: 4.7, y: 1, rz: -0.1 }), caixa(6, 2.3, 2.6, F, { x: -1.8, y: 1.8, rz: 0.12 }), caixa(6.1, 0.35, 2.7, R, { x: -1.8, y: 2.2, rz: 0.12 }),
    ...[[4.2, 1.4], [4.2, -1.4], [-3, 1.4], [-3, -1.4]].map(([x, z]) => tubo(0.8, 0.8, 0.5, OCO, { x, y: 0.5, z, ry: EM_PE }, 9))],
  // nacele caída, com as pás à mostra
  [tubo(2, 1.6, 4.2, B, { y: 1.3, rz: -0.22 }, 10), tubo(2.15, 2.15, 0.6, R, { x: 2, y: 0.9, rz: -0.22 }, 10), tubo(1.7, 1.7, 0.7, OCO, { x: 2.1, y: 0.86, rz: -0.22 }, 10), tubo(0.6, 0.1, 1.2, CLARO, { x: 2.5, y: 0.8, rz: Math.PI - 0.22 }, 8), tubo(0.9, 1.4, 2, E, { x: -2.8, y: 2, rz: -0.22 }, 9), barra([-1, 0, 2.6], [0.4, 2.4, 1.2], 0.3, E)],
].map(juntar);

// carcaça de cargueiro meio enterrada
export function cargueiro() {
  const l = [tubo(9, 13, 34, B, {}, 10), tubo(13, 11, 26, '#7b6d68', { x: -30 }, 10), tubo(4, 9, 10, B, { x: 22 }, 10)];
  for (let i = 0; i < 5; i++) l.push(tubo(13.6 - i * 0.3, 13.6 - i * 0.3, 1.6, R, { x: -40 + i * 9 }, 10));
  l.push(caixa(16, 10, 12, '#7b6d68', { x: -22, y: 14 }), caixa(9, 5, 9, B, { x: -20, y: 20 }), caixa(1, 2, 7, '#2d3b45', { x: -15.3, y: 20.6 }));
  l.push(caixa(18, 1.4, 34, R, { x: -30, y: 4, rx: 0.35 }), tubo(0.5, 0.5, 18, '#5b4a48', { x: -20, y: 30, rz: EM_PE }, 6));
  for (const z of [-6, 6]) l.push(tubo(4, 5.5, 8, '#51454a', { x: -46, y: 2, z }, 10));
  return juntar(l);
}

// casco de nave atravessado, ao longo de x: o bico fica em +x
export function casco(comp, raio) {
  const n = Math.max(3, Math.round(comp / 5)), d = comp / n, l = [];
  for (let i = 0; i < n; i++) l.push(tubo(i === n - 1 ? raio * 0.8 : raio, raio, d, i % 2 ? '#7b6d68' : B, { x: -comp / 2 + (i + 0.5) * d }, 10), tubo(raio * 1.05, raio * 1.05, 0.5, R, { x: -comp / 2 + i * d + 0.25 }, 10));
  l.push(caixa(d * 0.7, raio * 0.5, raio * 1.2, '#2d3b45', { x: comp / 2 - d * 0.5, y: raio * 0.85 }), caixa(d * 0.9, 0.3, raio * 1.6, LARANJA, { x: -comp * 0.12, y: raio, rz: 0.05 }));
  return juntar(l);
}

// pilha de carro velho e motor: `alto` metros, `raio` da colisão
export function pilha(raio, alto) {
  const k = raio / 1.1, n = Math.max(1, Math.round(alto / 7.6 / k)), v = alto / (n * 7.7), l = [];
  for (let i = 0; i < n; i++) {
    const g = i * 1.1, m = [
      tubo(1, 1.12, 2.6, '#8f4f36', { y: 1.2, rz: EM_PE }, 8), caixa(1.7, 1.2, 1.5, '#7f8a8e', { y: 3, ry: 0.4 }), caixa(1.72, 0.4, 1.52, '#2d3b45', { y: 3.2, ry: 0.4 }), caixa(1.6, 1.3, 1.7, i % 2 ? V : '#c2703f', { y: 4.2, ry: -0.3 }),
      tubo(0.8, 0.95, 2.2, '#5c5257', { y: 5.7, rz: EM_PE }, 8), caixa(1.3, 0.5, 1.3, CLARO, { y: 7, ry: 0.7 }), caixa(1.1, 0.5, 1.1, '#ff5a3c', { y: 7.45, ry: 0.2 })];
    l.push(...m.map((a) => a.rotateY(g).translate(0, i * 7.7, 0)));
  }
  return juntar(l).scale(k, v, k);
}
