// As armas presas nas naves: x para onde atiram. `boca` é até onde vai o cano.
import { METAL, THREE, caixa, juntar, peca, tubo } from '../base.js';
import { ACO, ESCURO, FERRO, aco, bruto, cilindro, fosco, luz, roda } from './modelos.js';
import { cano } from './pele.js';

const ambar = '#ff9a3c', frio = '#6fc6ff';
const FAZER = {
  metralhadora() {
    const l = [caixa(0.62, 0.3, 0.3, FERRO, { x: -0.1, ...bruto }), tubo(0.15, 0.17, 0.3, ACO, { x: 0.3, ...aco }), roda(0.13, 0.03, ACO, { x: 1.25 }, aco), roda(0.13, 0.025, ACO, { x: 0.85 }, aco), caixa(0.34, 0.34, 0.24, '#56603a', { x: -0.12, y: -0.02, z: 0.3, metal: METAL.pintado, pintura: 1 })];
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; l.push(tubo(0.032, 0.032, 1.15, ACO, { x: 0.85, y: Math.cos(a) * 0.09, z: Math.sin(a) * 0.09, ...aco }, 7)); }
    for (let i = 0; i < 7; i++) l.push(tubo(0.022, 0.026, 0.16, '#a8843c', { x: 0.05, y: 0.2 - Math.abs(i - 3) * 0.03, z: 0.26 - i * 0.045, ry: Math.PI / 2, ...aco }, 6));
    return [l, 1.45];
  },
  laser() {
    const l = [caixa(1.1, 0.26, 0.26, FERRO, { ...bruto }), tubo(0.1, 0.13, 0.7, ACO, { x: 0.85, ...aco }), roda(0.12, 0.035, ESCURO, { x: 1.2 }, fosco), peca(new THREE.CircleGeometry(0.085, 14).rotateY(Math.PI / 2), '#ff3a24', { x: 1.21, ...luz('', 0.5) }), caixa(0.5, 0.05, 0.04, '#ff3a24', { x: 0, y: 0.14, ...luz('', 0.1) })];
    for (let i = 0; i < 8; i++) l.push(caixa(0.025, 0.42, 0.4, ESCURO, { x: -0.42 + i * 0.075, ...fosco }));
    l.push(cano([[-0.5, 0.1, 0.12], [-0.3, 0.3, 0.2], [0.4, 0.22, 0.14], [0.7, 0.1, 0.08]], 0.03, '#7a2c22', aco));
    return [l, 1.25];
  },
  plasma() {
    const l = [tubo(0.24, 0.28, 0.5, FERRO, { x: -0.25, ...bruto }), tubo(0.13, 0.2, 0.7, ACO, { x: 0.35, ...aco }), tubo(0.22, 0.15, 0.32, ESCURO, { x: 0.82, ...fosco }), peca(new THREE.CircleGeometry(0.17, 16).rotateY(Math.PI / 2), frio, { x: 0.985, ...luz('', 0.3) })];
    for (let i = 0; i < 4; i++) l.push(roda(0.22 - i * 0.012, 0.035, i % 2 ? '#8a5a34' : ACO, { x: 0.1 + i * 0.15 }, aco));
    l.push(roda(0.25, 0.02, frio, { x: 0.02 }, luz('', 0.2)), cilindro(0.1, 0.1, 0.36, '#4b5a70', { x: -0.25, y: 0.32, metal: METAL.pintado, pintura: 1 }));
    return [l, 1.05];
  },
  misseis() {
    const l = [caixa(1.05, 0.12, 0.7, FERRO, { y: -0.18, ...bruto })];
    for (const z of [-0.24, 0, 0.24]) l.push(tubo(0.125, 0.125, 1.2, '#56603a', { z, metal: METAL.pintado, pintura: 1 }, 12), roda(0.122, 0.018, ESCURO, { x: 0.6, z }, fosco), peca(new THREE.ConeGeometry(0.09, 0.26, 10).rotateZ(-Math.PI / 2), '#b5ad9c', { x: 0.62, z, liso: true, metal: METAL.pintado, pintura: 1 }));
    l.push(caixa(0.1, 0.32, 0.76, FERRO, { x: 0.25, ...bruto }), caixa(0.1, 0.32, 0.76, FERRO, { x: -0.3, ...bruto }));
    return [l, 0.75];
  },
  canhao() {
    const l = [caixa(0.7, 0.36, 0.36, FERRO, { x: -0.35, ...bruto })];
    for (const y of [-0.1, 0.1]) l.push(caixa(2.1, 0.07, 0.15, ACO, { x: 0.85, y, ...aco }));
    for (let i = 0; i < 6; i++) l.push(caixa(0.12, 0.34, 0.26, i % 2 ? '#8a5a34' : ESCURO, { x: 0.15 + i * 0.28, ...(i % 2 ? aco : fosco) }));
    l.push(caixa(1.9, 0.02, 0.05, frio, { x: 0.85, ...luz('', 0.12) }), cano([[-0.5, 0.18, 0.1], [0, 0.34, 0.16], [0.6, 0.28, 0.12], [1.2, 0.18, 0.08]], 0.035, ESCURO, fosco));
    return [l, 1.95];
  },
  morteiro() {
    const l = [caixa(0.8, 0.14, 0.72, FERRO, { y: -0.12, ...bruto })];
    for (const z of [-0.24, 0, 0.24]) l.push(tubo(0.13, 0.12, 0.85, '#4a4c46', { x: 0.12, y: 0.22, z, rz: 0.7, metal: METAL.placas, pintura: 0.8 }, 12), peca(new THREE.CircleGeometry(0.1, 12).rotateY(Math.PI / 2).rotateZ(0.7), '#050505', { x: 0.45, y: 0.5, z, ...fosco, fuligem: 1 }), roda(0.13, 0.02, ACO, { x: 0.4, y: 0.46, z, rz: 0.7 }, aco));
    return [l, 0.5];
  },
  arpao() {
    const l = [caixa(0.6, 0.22, 0.24, FERRO, { x: -0.1, ...bruto }), tubo(0.09, 0.11, 0.7, ACO, { x: 0.4, ...aco }), tubo(0.035, 0.035, 0.7, ACO, { x: 0.95, ...aco }), cilindro(0.24, 0.24, 0.26, '#6b5a44', { x: -0.2, y: 0.2, rx: Math.PI / 2, metal: METAL.gasto, pintura: 0 }, 14)];
    for (let i = 0; i < 3; i++) l.push(caixa(0.4, 0.02, 0.09, ACO, { x: 1.2, y: Math.cos(i * 2.09) * 0.07, z: Math.sin(i * 2.09) * 0.07, rx: i * 2.09, rz: 0.2, ...aco }));
    l.push(peca(new THREE.ConeGeometry(0.06, 0.4, 6).rotateZ(-Math.PI / 2), ACO, { x: 1.4, ...aco }));
    return [l, 1.5];
  },
  pulso() {
    const l = [caixa(0.6, 0.28, 0.3, FERRO, { x: -0.15, ...bruto }), tubo(0.1, 0.15, 0.4, ESCURO, { x: 0.3, ...fosco })];
    for (const s of [-1, 1]) l.push(cano([[0.4, 0, s * 0.08], [0.7, 0, s * 0.24], [1, 0, s * 0.22], [1.15, 0, s * 0.12]], 0.035, '#8a5a34', aco));
    for (let i = 0; i < 4; i++) l.push(roda(0.14 - i * 0.012, 0.028, '#8a5a34', { x: 0.25 + i * 0.09 }, aco));
    l.push(peca(new THREE.SphereGeometry(0.07, 10, 8), frio, { x: 0.8, liso: true, ...luz('', 0.5) }));
    return [l, 1.15];
  },
};
const prontas = new Map();
export function armaDe(id) {
  if (!prontas.has(id)) { const [l, boca] = (FAZER[id] ?? FAZER.metralhadora)(); let torre = null;
    prontas.set(id, { forma: juntar(l), boca, comPedestal: () => (torre ??= juntar([...l, cilindro(0.26, 0.36, 0.42, FERRO, { y: -0.34, ...bruto }, 14), roda(0.3, 0.04, ACO, { y: -0.16, rz: Math.PI / 2 }, aco)])) }); }
  return prontas.get(id);
}
