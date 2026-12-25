// As armas presas nas naves: x para onde atiram. `boca` é até onde vai o cano.
import { Molde } from './oficina.js';
import { M, luz } from './pecas.js';

const frio = '#6fc6ff', chama = '#ff3a24';
// cilindro deitado em x
const t = (g, x0, x1, r1, r2, mat, y = 0, z = 0, n = 10, tampas = true) => g.cil([x0, y, z], [x1, y, z], r1, r2, mat, n, tampas);
const aro = (g, x, r, e, mat, y = 0, z = 0) => g.torno([x, y, z], [[-e, r * 0.86], [-e * 0.5, r], [e * 0.5, r], [e, r * 0.86]], 12, mat);
// cano de arma: parede grossa, boca escura
const boca = (g, x, r, y = 0, z = 0) => { g.torno([x, y, z], [[-0.05, r], [0, r * 1.15], [0.001, r * 0.6], [-0.08, r * 0.55]], 10, M.chumbo); g.torno([x, y, z], [[-0.08, r * 0.55], [-0.081, 0.001]], 10, M.piche); };
const furos = (g, l, a, p) => { for (const s of [-1, 1]) for (let i = -1; i <= 1; i++) g.rebite([l[0] + i * a, l[1], l[2] + s * p], [0, 0, s], 0.025, M.claro); };
const culatra = (g, x, l, a, p, mat = M.chumbo) => {
  g.bloco([x, 0, 0], [l, a, p], mat, 0.045);
  g.bloco([x - 0.02, a / 2 + 0.015, 0], [l * 0.7, 0.04, p * 0.55], M.azul, 0.012);
  g.bloco([x - l / 2 - 0.04, 0, 0], [0.09, a * 0.7, p * 0.7], M.ferro, 0.02);
  furos(g, [x, 0, 0], l * 0.3, p / 2);
};

const FAZER = {
  metralhadora(g) {
    culatra(g, -0.1, 0.62, 0.3, 0.3);
    t(g, 0.18, 0.42, 0.16, 0.15, M.aco); aro(g, 0.82, 0.14, 0.035, M.chumbo); aro(g, 1.24, 0.14, 0.025, M.chumbo);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, y = Math.cos(a) * 0.085, z = Math.sin(a) * 0.085; t(g, 0.4, 1.42, 0.028, 0.028, M.claro, y, z, 6, false); boca(g, 1.42, 0.028, y, z); }
    g.bloco([-0.12, -0.04, 0.29], [0.38, 0.32, 0.22], M.oliva, 0.035);
    g.bloco([-0.12, 0.13, 0.29], [0.3, 0.03, 0.18], M.ferro, 0.01);
    for (let i = 0; i < 7; i++) g.cil([-0.04, 0.19 - Math.abs(i - 3) * 0.022, 0.25 - i * 0.045], [0.13, 0.19 - Math.abs(i - 3) * 0.022, 0.25 - i * 0.045], 0.022, 0.018, M.latao, 6);
    g.cano([[-0.35, -0.08, -0.14], [-0.1, -0.2, -0.18], [0.25, -0.1, -0.13]], 0.028, M.mangueira);
    return 1.45;
  },
  laser(g) {
    culatra(g, -0.05, 0.9, 0.26, 0.28);
    t(g, 0.4, 1.12, 0.12, 0.09, M.azul); t(g, 1.1, 1.22, 0.13, 0.13, M.chumbo);
    for (let i = 0; i < 7; i++) g.bloco([-0.36 + i * 0.075, 0, 0], [0.022, 0.42, 0.42], M.ferro, 0.007);
    g.torno([1.222, 0, 0], [[0, 0.085], [0.001, 0.001]], 12, luz(chama, 9));
    for (const s of [-1, 1]) g.bloco([0.72, 0, s * 0.125], [0.55, 0.05, 0.025], M.claro, 0.008);
    g.bloco([0.0, 0.155, 0], [0.5, 0.025, 0.035], luz(chama, 2.5), 0);
    g.cano([[-0.5, 0.1, 0.12], [-0.3, 0.3, 0.2], [0.4, 0.22, 0.15], [0.75, 0.08, 0.1]], 0.03, M.velha);
    return 1.25;
  },
  plasma(g) {
    t(g, -0.52, -0.02, 0.27, 0.25, M.chumbo); t(g, -0.62, -0.5, 0.16, 0.24, M.ferro);
    t(g, -0.02, 0.7, 0.17, 0.12, M.aco); g.torno([0, 0, 0], [[0.68, 0.14], [0.94, 0.23], [1.02, 0.2], [0.98, 0.15], [0.8, 0.13]], 14, M.queimado);
    g.torno([0.82, 0, 0], [[0, 0.135], [0.001, 0.001]], 12, luz(frio, 8));
    for (let i = 0; i < 4; i++) aro(g, 0.1 + i * 0.15, 0.23 - i * 0.014, 0.035, i % 2 ? M.cobre : M.claro);
    aro(g, 0.02, 0.265, 0.012, luz(frio, 3));
    g.cil([-0.45, 0.32, 0], [-0.05, 0.32, 0], 0.1, 0.1, M.azul, 10);
    for (const s of [-1, 1]) g.cano([[-0.45, 0.32, s * 0.05], [-0.56, 0.2, s * 0.22], [-0.2, 0.08, s * 0.28], [0.25, 0.05, s * 0.19]], 0.028, M.mangueira);
    return 1.05;
  },
  misseis(g) {
    g.bloco([0, -0.19, 0], [1.05, 0.1, 0.74], M.chumbo, 0.03);
    for (const z of [-0.24, 0, 0.24]) {
      g.torno([0, 0, z], [[-0.6, 0.1], [-0.55, 0.13], [0.55, 0.13], [0.6, 0.115], [0.56, 0.095], [0.3, 0.09]], 12, M.oliva);
      g.torno([0.45, 0, z], [[0, 0.088], [0.2, 0.065], [0.3, 0.001]], 10, M.branco);
      aro(g, 0.46, 0.09, 0.012, M.velha, 0, z);
      g.torno([-0.6, 0, z], [[0, 0.001], [0.001, 0.1]], 10, M.piche);
    }
    for (const x of [-0.3, 0.26]) { g.bloco([x, 0.14, 0], [0.09, 0.06, 0.78], M.chumbo, 0.018); for (const s of [-1, 1]) g.bloco([x, -0.03, s * 0.38], [0.09, 0.32, 0.05], M.chumbo, 0.015); }
    g.cano([[-0.45, -0.2, 0.3], [-0.7, -0.14, 0.2], [-0.66, 0.02, 0.06]], 0.024, M.mangueira);
    return 0.75;
  },
  canhao(g) {
    culatra(g, -0.35, 0.7, 0.36, 0.38);
    for (const y of [-0.1, 0.1]) { g.bloco([0.88, y, 0], [1.9, 0.075, 0.17], M.azul, 0.018); g.bloco([1.86, y, 0], [0.14, 0.11, 0.2], M.chumbo, 0.025); }
    for (let i = 0; i < 6; i++) g.bloco([0.15 + i * 0.28, 0, 0], [0.11, 0.34, 0.27], i % 2 ? M.cobre : M.ferro, 0.03);
    g.bloco([0.85, 0, 0], [1.75, 0.025, 0.05], luz(frio, 3), 0);
    g.cano([[-0.5, 0.18, 0.1], [0, 0.34, 0.17], [0.6, 0.28, 0.13], [1.2, 0.18, 0.09]], 0.035, M.mangueira);
    g.cil([-0.55, 0.2, -0.12], [-0.2, 0.2, -0.12], 0.08, 0.08, M.cobre, 9);
    return 1.95;
  },
  morteiro(g) {
    g.bloco([0, -0.12, 0], [0.8, 0.13, 0.74], M.chumbo, 0.035);
    for (const z of [-0.24, 0, 0.24]) {
      const a = [-0.14, 0.01, z], b = [0.42, 0.48, z];
      g.cil(a, b, 0.125, 0.115, M.oliva, 12, false);
      g.cil([0.34, 0.41, z], b, 0.135, 0.135, M.chumbo, 12, false);
      g.cil([0.3, 0.38, z], [0.38, 0.446, z], 0.001, 0.11, M.piche, 12, false);
      g.cil([-0.19, -0.03, z], a, 0.08, 0.13, M.ferro, 10);
    }
    g.bloco([0.15, 0.06, 0], [0.12, 0.2, 0.7], M.ferro, 0.03);
    return 0.5;
  },
  arpao(g) {
    culatra(g, -0.12, 0.56, 0.24, 0.26);
    t(g, 0.1, 0.75, 0.11, 0.09, M.azul); t(g, 0.72, 1.32, 0.035, 0.035, M.claro, 0, 0, 7);
    g.cil([-0.22, 0.22, -0.16], [-0.22, 0.22, 0.16], 0.2, 0.2, M.ferro, 14);
    for (const s of [-1, 1]) g.cil([-0.22, 0.22, s * 0.16], [-0.22, 0.22, s * 0.2], 0.25, 0.25, M.chumbo, 14);
    g.cano([[-0.22, 0.43, 0], [0.3, 0.2, 0.05], [0.8, 0.06, 0.04], [1.15, 0.02, 0]], 0.012, M.preto, 4);
    for (let i = 0; i < 3; i++) { const c = Math.cos(i * 2.09), s = Math.sin(i * 2.09); g.cil([1.42, 0, 0], [1.17, c * 0.13, s * 0.13], 0.022, 0.006, M.claro, 5); }
    g.cil([1.3, 0, 0], [1.56, 0, 0], 0.055, 0.001, M.claro, 6);
    return 1.5;
  },
  pulso(g) {
    culatra(g, -0.15, 0.56, 0.28, 0.32);
    t(g, 0.1, 0.55, 0.13, 0.09, M.ferro);
    for (const s of [-1, 1]) g.cano([[0.4, 0, s * 0.09], [0.7, 0, s * 0.25], [1.0, 0, s * 0.23], [1.16, 0, s * 0.12]], 0.038, M.cobre, 7, 12);
    for (let i = 0; i < 4; i++) aro(g, 0.24 + i * 0.09, 0.15 - i * 0.012, 0.028, M.cobre);
    g.torno([0.8, 0, 0], [[-0.07, 0.001], [-0.05, 0.05], [0, 0.072], [0.05, 0.05], [0.07, 0.001]], 10, luz(frio, 7));
    return 1.15;
  },
};
const prontas = new Map();
export function armaDe(id) {
  if (!prontas.has(id)) {
    const feito = FAZER[id] ?? FAZER.metralhadora;
    const g = new Molde(), alcance = feito(g);
    let torre = null;
    prontas.set(id, {
      forma: g.geometria(), boca: alcance,
      comPedestal: () => {
        if (torre) return torre;
        const p = new Molde(); feito(p);
        p.cil([0, -0.55, 0], [0, -0.17, 0], 0.36, 0.26, M.chumbo, 12); p.cil([0, -0.19, 0], [0, -0.13, 0], 0.32, 0.32, M.azul, 12);
        for (const s of [-1, 1]) p.bloco([-0.05, -0.08, s * 0.24], [0.3, 0.24, 0.07], M.ferro, 0.025);
        return (torre = p.geometria());
      },
    });
  }
  return prontas.get(id);
}
