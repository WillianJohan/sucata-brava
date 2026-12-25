// As cinco naves: para cada peça, o esqueleto (o que sobra) e as chapas (o que cai). Medidas em metros, no espaço da nave:
// x para a frente, y para cima, z para a direita.
import { criarSorteio } from '../../../nucleo/aleatorio.js';
import { PECAS } from '../../../nucleo/dados/naves.js';
import { METAL, THREE, caixa, juntar, peca, tubo } from '../base.js';
import { cano, cobrir, corpo, estrutura, ponto } from './pele.js';

const FERRO = '#5a5753', ESCURO = '#262523', ACO = '#8d8f90', OSSO = '#b5ad9c';
const bruto = { metal: METAL.gasto, pintura: 0 }, aco = { metal: METAL.placas, pintura: 0.7 }, fosco = { metal: METAL.placas, pintura: 0.85, fuligem: 0.4 };
const luz = (_, forca = 0.5) => ({ metal: METAL.luz, pintura: forca });
const roda = (raio, espessura, cor, pos, op = bruto, n = 14) => peca(new THREE.TorusGeometry(raio, espessura, 5, n).rotateY(Math.PI / 2), cor, { liso: true, ...op, ...pos });
const cilindro = (r1, r2, h, cor, pos, n = 10) => peca(new THREE.CylinderGeometry(r1, r2, h, n), cor, { liso: true, ...pos });

// turbina de verdade: boca com lábio, palhetas, corpo que afina, bocal com pétalas e o calor lá dentro
function turbina({ x, y, z, r, frente, tras, lados = 16 }) {
  const c = frente - tras;
  const pele = [[x + frente - 0.12, y, z, r * 0.98, r * 0.98, 2], [x + frente - c * 0.2, y, z, r * 1.06, r * 1.06, 2], [x + frente - c * 0.5, y, z, r, r, 2], [x + tras + c * 0.22, y, z, r * 0.86, r * 0.86, 2]];
  const l = [
    ...estrutura(pele, { lados, aneis: 4 }),
    roda(r * 0.94, r * 0.09, ACO, { x: x + frente - 0.06, y, z }, aco, 20),
    peca(new THREE.CylinderGeometry(r * 0.86, r * 0.86, 0.5, 20, 1, true).rotateZ(-Math.PI / 2), ESCURO, { x: x + frente - 0.3, y, z, liso: true, ...fosco }),
    peca(new THREE.CircleGeometry(r * 0.84, 20).rotateY(Math.PI / 2), '#0c0b0b', { x: x + frente - 0.42, y, z, ...fosco, fuligem: 0.9 }),
    peca(new THREE.SphereGeometry(r * 0.26, 12, 8).scale(1.7, 1, 1), ACO, { x: x + frente - 0.34, y, z, liso: true, ...aco }),
  ];
  for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2; l.push(caixa(0.02, r * 0.62, r * 0.24, '#e8eaea', { x: x + frente - 0.36, y: y + Math.cos(a) * r * 0.5, z: z + Math.sin(a) * r * 0.5, rx: a, ry: 0.45, metal: METAL.placas, pintura: 1 })); }
  // bocal: pétalas e anel quente
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; l.push(peca(new THREE.BoxGeometry(c * 0.24, 0.035, r * 0.44), i % 3 ? '#4a4038' : '#6d5a48', { x: x + tras + c * 0.1, y: y + Math.cos(a) * r * 0.78, z: z + Math.sin(a) * r * 0.78, rx: a, metal: METAL.placas, pintura: 0.8, fuligem: 0.45 })); }
  l.push(peca(new THREE.CylinderGeometry(r * 0.7, r * 0.62, c * 0.2, 18, 1, true).rotateZ(-Math.PI / 2).scale(1, 1, -1), '#30110a', { x: x + tras + c * 0.12, y, z, liso: true, metal: METAL.luz, pintura: 0 }),
    peca(new THREE.CircleGeometry(r * 0.62, 18).rotateY(-Math.PI / 2), '#c24a14', { x: x + tras + c * 0.2, y, z, metal: METAL.luz, pintura: 0.02 }),
    roda(r * 0.8, r * 0.05, '#7a5a40', { x: x + tras + c * 0.2, y, z }, { metal: METAL.placas, pintura: 0.7, fuligem: 0.2 }, 20));
  // caixa de engrenagem, tubos de óleo e cabos por baixo e por cima
  const s = Math.sign(z) || 1;
  l.push(caixa(c * 0.22, r * 0.34, r * 0.6, FERRO, { x: x + frente - c * 0.42, y: y - r * 1.05, z, ...bruto }),
    cano([[x + frente - c * 0.25, y + r * 0.95, z + s * r * 0.35], [x + frente - c * 0.45, y + r * 1.18, z + s * r * 0.3], [x + tras + c * 0.42, y + r * 1.02, z + s * r * 0.3], [x + tras + c * 0.25, y + r * 0.7, z + s * r * 0.45]], 0.035, '#7a4a2c', { metal: METAL.placas, pintura: 0.75 }),
    cano([[x + frente - c * 0.3, y + r * 0.6, z - s * r * 0.85], [x + frente - c * 0.5, y + r * 0.5, z - s * r * 1.15], [x + tras + c * 0.4, y + r * 0.35, z - s * r * 1.05]], 0.045, ESCURO, fosco));
  return { l, pele, boca: { x: x + tras - 0.05, y, z, r: r * 0.7 } };
}
// cabine blindada: vidro escuro, armação grossa e uma fresta
function cabine(l, x, y, z, comp, larga, alta) {
  const vidro = [[x + comp / 2, y, z, 0.03, larga * 0.3, 3], [x + comp * 0.18, y, z, alta * 0.8, larga * 0.46, 3], [x - comp * 0.2, y, z, alta, larga * 0.5, 3], [x - comp / 2, y, z, alta * 0.7, larga * 0.44, 3]];
  l.push(peca(corpo(vidro, 14), '#0b0f12', { liso: true, metal: METAL.vidro }));
  for (const u of [0.3, 0.62, 0.97]) { const p = Array.from({ length: 7 }, (_, k) => ponto(vidro, u, k / 12, new THREE.Vector3(), 0.02)); l.push(peca(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 12, 0.045, 5), FERRO, bruto)); }
  l.push(cano([ponto(vidro, 0.02, 0.25, new THREE.Vector3(), 0.03).toArray(), ponto(vidro, 0.35, 0.25, new THREE.Vector3(), 0.03).toArray(), ponto(vidro, 0.7, 0.25, new THREE.Vector3(), 0.03).toArray(), ponto(vidro, 0.99, 0.25, new THREE.Vector3(), 0.03).toArray()], 0.045, FERRO, bruto));
}
// miudezas espalhadas pelo dorso: caixas, válvulas, radiadores
function tralha(l, sorte, secoes, n, us = [0.15, 0.9], vs = [0.1, 0.4]) {
  for (let i = 0; i < n; i++) {
    const p = ponto(secoes, us[0] + sorte() * (us[1] - us[0]), vs[0] + sorte() * (vs[1] - vs[0]), new THREE.Vector3(), 0.05);
    const k = sorte(), pos = { x: p.x, y: p.y, z: p.z, ry: sorte() < 0.5 ? 0 : 0.2 * (sorte() - 0.5) };
    if (k < 0.4) l.push(caixa(0.16 + sorte() * 0.3, 0.1 + sorte() * 0.12, 0.12 + sorte() * 0.22, sorte() < 0.5 ? FERRO : ACO, { ...pos, ...(sorte() < 0.5 ? bruto : aco) }));
    else if (k < 0.7) l.push(cilindro(0.06 + sorte() * 0.06, 0.08 + sorte() * 0.06, 0.16 + sorte() * 0.12, ACO, { ...pos, ...aco }));
    else for (let q = 0; q < 5; q++) l.push(caixa(0.03, 0.16, 0.3, ESCURO, { ...pos, x: p.x + q * 0.07, ...fosco }));
  }
}
const espelhar = (fazer) => [fazer(-1), fazer(1)];

// a cor do piloto entra só nas chapas pintadas, na hora de montar: a geometria é uma por nave
export const DA_NAVE = 'nave';
function fabricar(id, sorte) {
  const partes = Object.fromEntries(['casco', ...PECAS].map((p) => [p, []]));
  const chapas = [], bocas = [];
  const cob = (secoes, nu, nv, p, op = {}) => chapas.push(...cobrir(secoes, nu, nv, { sorte, cor: DA_NAVE, p, ...op }));
  const motores = (op, nu, nv) => espelhar((s) => {
    const m = turbina({ ...op, z: op.z * s }), p = s < 0 ? 'motorE' : 'motorD';
    partes[p].push(...m.l); bocas[s < 0 ? 0 : 1] = m.boca;
    cob(m.pele, nu, nv, p, { pinta: 0.28, fuligem: (u) => Math.max(0, u - 0.55) * 1.3 });
    return m;
  });
  const { casco } = partes;
  // asa: um corpo chato que cresce para o lado; `para` = [x, y, z] da ponta
  const asa = (raiz, para, corda, ponta, grossa, nu, nv, op = {}) => espelhar((s) => {
    const p = s < 0 ? 'asaE' : 'asaD', fecha = s < 0 ? op.torta ?? 1 : 1; // a asa remendada é um pouco menor
    const sec = [0, 0.35, 0.72, 1].map((t) => [t, 0, 0, 1, 1, 5]);
    // o corpo nasce ao longo de x e é deitado para o lado
    const comp = Math.hypot(para[2] - raiz[2], para[1] - raiz[1]) * fecha;
    const base = sec.map(([t]) => [t * comp, 0, 0, (grossa * (1 - t) + grossa * 0.45 * t), (corda * (1 - t) + ponta * t) / 2, 5]);
    const flecha = (para[0] - raiz[0]) / comp;
    // x' (comprimento) -> para fora; z' (corda) -> para a frente
    const fora = new THREE.Vector3(0, (para[1] - raiz[1]) / comp * fecha, (para[2] - raiz[2]) / comp * s * fecha);
    const m = new THREE.Matrix4().makeBasis(fora.clone().setX(flecha), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)).setPosition(raiz[0], raiz[1], raiz[2] * s);
    const osso = estrutura(base, { lados: 12, aneis: 4 }).map((g) => g.applyMatrix4(m));
    if (m.determinant() < 0) for (const g of osso) inverter(g);
    partes[p].push(...osso);
    const antes = chapas.length;
    cob(base, nu, 0, p, { onde: m, pinta: op.pinta ?? 0.35, folga: 0.025, plano: Math.max(2, nv >> 1), de: 0, ate: 1 });
    if (m.determinant() < 0) for (const c of chapas.slice(antes)) c.m.scale(new THREE.Vector3(1, 1, -1)); // espelhada, sem virar do avesso
    return { p, s, m, comp };
  });
  const antena = (x, y, z, h) => casco.push(cilindro(0.012, 0.02, h, ESCURO, { x, y: y + h / 2, z, ...fosco }, 5));
  const farol = (l, x, y, z, r = 0.09) => l.push(tubo(r * 1.3, r, 0.14, FERRO, { x: x - 0.05, y, z, ...bruto }), peca(new THREE.CircleGeometry(r, 12).rotateY(Math.PI / 2), '#ffe2b0', { x: x + 0.025, y, z, ...luz('', 0.35) }));
  // sapatas que sustentam a nave no ar
  const sapatas = (lista) => { for (const [x, y, z, r] of lista) casco.push(cilindro(r, r * 0.8, 0.14, FERRO, { x, y, z, ...bruto }, 14), peca(new THREE.RingGeometry(r * 0.45, r * 0.7, 16).rotateX(Math.PI / 2), '#7fb6d8', { x, y: y - 0.075, z, ...luz('', 0.12) })); };

  if (id === 'caranguejo') {
    const f = [[2.35, 0.02, 0, 0.26, 0.5, 4], [1.3, 0.1, 0, 0.42, 0.78, 4], [-0.4, 0.12, 0, 0.48, 0.86, 4], [-2.1, 0.12, 0, 0.36, 0.62, 4]];
    casco.push(...estrutura(f, { aneis: 6 })); cob(f, 5, 7, -1, { pula: (u, v) => v > 0.17 && v < 0.33 && u > 0.18 && u < 0.52 });
    cabine(casco, 0.95, 0.44, 0, 1.6, 0.98, 0.36); tralha(casco, sorte, f, 9, [0.55, 0.95]); antena(-1.3, 0.6, 0.35, 1.1);
    casco.push(cano([[1.7, 0.1, -0.82], [0.6, 0.28, -0.98], [-0.8, 0.3, -0.96], [-1.7, 0.4, -0.8]], 0.05, '#7a4a2c', aco), cano([[1.4, -0.2, 0.86], [0.2, -0.24, 1], [-1.2, -0.12, 0.9]], 0.06, ESCURO, fosco));
    motores({ x: -1.9, y: 0.34, z: 1, r: 0.5, frente: 1.5, tras: -1.35 }, 3, 6);
    asa([0.05, 0, 0.8], [0.35, -0.12, 2.55], 2, 1.35, 0.17, 3, 4, { torta: 0.9 }).forEach(({ p, s }) => {
      // as garras
      const g = [[2.7, -0.12, s * 2.05, 0.06, 0.07, 3], [1.9, -0.1, s * 2.25, 0.14, 0.18, 4], [0.7, -0.08, s * 2.4, 0.17, 0.22, 4], [-0.6, -0.08, s * 2.4, 0.12, 0.17, 4]];
      partes[p].push(...estrutura(g, { lados: 10, aneis: 4 }), cano([[1.3, 0.12, s * 2.2], [0.4, 0.22, s * 1.7], [-0.2, 0.15, s * 1]], 0.04, ESCURO, fosco)); cob(g, 3, 4, p, { pinta: 0.5 });
    });
    const b = [[3.3, -0.12, 0, 0.1, 0.42, 4], [2.75, -0.06, 0, 0.26, 0.62, 4], [2.2, 0, 0, 0.32, 0.66, 4]];
    partes.bico.push(...estrutura(b, { aneis: 3 })); cob(b, 2, 6, 'bico', { pinta: 0.4 }); farol(partes.bico, 3.05, 0.12, 0.34); farol(partes.bico, 3.05, 0.12, -0.34, 0.07);
    for (let i = -3; i < 4; i++) partes.bico.push(caixa(0.05, 0.24, 0.03, ESCURO, { x: 3.18, y: -0.12, z: i * 0.1, ...fosco }));
    for (const s of [-1, 1]) aleta(partes.cauda, 'cauda', [-2.25, 0.5, s * 0.42], [-3.05, 1.45, s * 0.62], 0.95, 0.5);
    partes.cauda.push(tubo(0.06, 0.06, 0.9, FERRO, { x: -2.4, y: 0.6, z: 0, ry: Math.PI / 2, ...bruto }));
    traseira(-2.12, 0.12, 0.62, 0.36); sapatas([[1.3, -0.42, 0, 0.36], [-1.2, -0.42, 0, 0.36]]);
  } else if (id === 'agulha') {
    const f = [[2.3, 0, 0, 0.24, 0.26, 3], [1, 0.06, 0, 0.36, 0.42, 3], [-0.8, 0.08, 0, 0.4, 0.46, 3], [-2.6, 0.12, 0, 0.26, 0.3, 3]];
    casco.push(...estrutura(f, { aneis: 7 })); cob(f, 7, 5, -1, { pula: (u, v) => v > 0.15 && v < 0.35 && u > 0.2 && u < 0.46 });
    cabine(casco, 0.75, 0.32, 0, 1.7, 0.62, 0.28); tralha(casco, sorte, f, 7, [0.52, 0.95]); antena(-0.6, 0.4, 0, 0.9);
    casco.push(cano([[1.6, -0.1, 0.4], [0.2, 0, 0.56], [-1.4, 0.2, 0.5]], 0.04, '#7a4a2c', aco));
    motores({ x: -1.9, y: 0.3, z: 0.86, r: 0.4, frente: 1.7, tras: -1.4 }, 3, 5);
    asa([-0.3, 0, 0.42], [-1.1, -0.1, 2.2], 1.6, 0.6, 0.1, 3, 3, { torta: 0.88 }).forEach(({ p, s }) => partes[p].push(tubo(0.07, 0.1, 1.5, ACO, { x: -0.75, y: -0.1, z: s * 2.12, ...aco })));
    const b = [[4.7, -0.1, 0, 0.03, 0.03, 2], [3.6, -0.05, 0, 0.12, 0.13, 2.4], [2.2, 0, 0, 0.25, 0.27, 3]];
    partes.bico.push(...estrutura(b, { lados: 10, aneis: 4 }), cano([[4.3, 0.02, 0.05], [3.4, 0.14, 0.12], [2.3, 0.26, 0.16]], 0.025, ESCURO, fosco)); cob(b, 4, 4, 'bico', { pinta: 0.45, de: 0.2 });
    aleta(partes.cauda, 'cauda', [-2.2, 0.3, 0], [-3.4, 1.85, 0], 1.3, 0.5);
    for (const s of [-1, 1]) aleta(partes.cauda, 'cauda', [-2.6, 0.2, s * 0.2], [-3.1, 0.35, s * 1.05], 0.6, 0.35);
    traseira(-2.6, 0.12, 0.3, 0.26); sapatas([[1.2, -0.32, 0, 0.24], [-1.4, -0.32, 0, 0.26]]);
  } else if (id === 'bigorna') {
    const f = [[2.1, 0, 0, 0.5, 1.02, 6], [0.9, 0.12, 0, 0.66, 1.16, 6], [-0.8, 0.14, 0, 0.72, 1.2, 6], [-2.3, 0.14, 0, 0.56, 0.98, 6]];
    casco.push(...estrutura(f, { aneis: 6 })); cob(f, 5, 9, -1, { pinta: 0.36, folga: 0.04, pula: (u, v) => v > 0.19 && v < 0.31 && u > 0.2 && u < 0.46 });
    cabine(casco, 0.95, 0.66, 0, 1.3, 0.9, 0.34); tralha(casco, sorte, f, 14, [0.5, 0.95], [0.08, 0.42]); antena(-1.6, 0.8, -0.6, 1.3); antena(-1.5, 0.8, -0.72, 0.8);
    for (const s of [-1, 1]) casco.push(tubo(0.11, 0.13, 1.7, FERRO, { x: -1, y: 0.95, z: s * 0.55, rz: 0.12, ...bruto }), cano([[1.5, -0.3, s * 1.2], [0, -0.38, s * 1.34], [-1.5, -0.2, s * 1.22]], 0.08, ESCURO, fosco));
    motores({ x: -1.9, y: 0.32, z: 1.62, r: 0.66, frente: 1.6, tras: -1.4 }, 3, 7);
    asa([0.5, -0.05, 1.05], [0.6, -0.16, 2.45], 2.1, 1.7, 0.27, 2, 5, { torta: 0.92 });
    // lâmina de trator
    const b = [[3.15, -0.25, 0, 0.34, 1.5, 7], [2.85, -0.05, 0, 0.5, 1.45, 7], [2.1, 0, 0, 0.44, 0.92, 6]];
    partes.bico.push(...estrutura(b, { aneis: 3 }), tubo(0.07, 0.07, 1.1, ACO, { x: 2.4, y: 0.35, z: 0.7, rz: -0.5, ...aco }), tubo(0.07, 0.07, 1.1, ACO, { x: 2.4, y: 0.35, z: -0.7, rz: -0.5, ...aco })); cob(b, 2, 9, 'bico', { pinta: 0.45, folga: 0.05 });
    farol(partes.bico, 3.12, 0.3, 1.05, 0.1); farol(partes.bico, 3.12, 0.3, -1.05, 0.1); farol(partes.bico, 3.12, 0.3, 0.8, 0.07);
    for (const s of [-1, 1]) aleta(partes.cauda, 'cauda', [-2.2, 0.6, s * 0.75], [-2.9, 1.5, s * 0.85], 1, 0.75);
    partes.cauda.push(caixa(0.5, 0.12, 1.7, FERRO, { x: -2.8, y: 1.45, z: 0, ...bruto }));
    traseira(-2.32, 0.14, 0.98, 0.56); sapatas([[1.2, -0.6, 0.5, 0.36], [1.2, -0.6, -0.5, 0.36], [-1.3, -0.6, 0.5, 0.36], [-1.3, -0.6, -0.5, 0.36]]);
  } else if (id === 'vespa') {
    const f = [[2.2, 0.02, 0, 0.22, 0.34, 3], [1.1, 0.14, 0, 0.42, 0.56, 3], [-0.3, 0.16, 0, 0.42, 0.52, 3], [-1.9, 0.2, 0, 0.2, 0.26, 3]];
    casco.push(...estrutura(f, { aneis: 5 })); cob(f, 5, 6, -1, { pula: (u, v) => v > 0.14 && v < 0.36 && u > 0.16 && u < 0.5 });
    cabine(casco, 1, 0.42, 0, 1.5, 0.8, 0.34); tralha(casco, sorte, f, 6, [0.55, 0.9]); antena(-0.9, 0.55, 0.12, 0.8);
    motores({ x: -1.7, y: 0.42, z: 0.86, r: 0.42, frente: 1.35, tras: -1.2 }, 3, 5);
    asa([-0.5, 0.1, 0.5], [1, 0.02, 2.35], 1.5, 0.75, 0.1, 3, 3, { torta: 0.9 }).forEach(({ p, s }) => { partes[p].push(cano([[0.9, 0.06, s * 2.2], [0.2, 0.22, s * 1.4], [-0.4, 0.3, s * 0.6]], 0.03, ESCURO, fosco)); aleta(partes[p], p, [0.7, 0.05, s * 2.25], [0.3, -0.62, s * 2.45], 0.7, 0.35); });
    const b = [[3.7, -0.3, 0, 0.02, 0.03, 2], [3, -0.16, 0, 0.14, 0.18, 3], [2.05, 0.02, 0, 0.24, 0.35, 3]];
    partes.bico.push(...estrutura(b, { lados: 10, aneis: 3 })); cob(b, 3, 5, 'bico', { pinta: 0.5, de: 0.18 }); farol(partes.bico, 2.75, 0.06, 0.2, 0.06); farol(partes.bico, 2.75, 0.06, -0.2, 0.06);
    partes.cauda.push(tubo(0.15, 0.09, 1.7, FERRO, { x: -2.6, y: 0.4, z: 0, rz: -0.12, ...bruto }));
    aleta(partes.cauda, 'cauda', [-2.7, 0.5, 0], [-3.5, 1.35, 0], 0.8, 0.4); for (const s of [-1, 1]) aleta(partes.cauda, 'cauda', [-2.8, 0.45, 0], [-3.4, 0.6, s * 0.95], 0.7, 0.3);
    sapatas([[1.1, -0.32, 0, 0.3], [-1, -0.26, 0, 0.26]]);
  } else {
    // dois motorzões na frente e a cabine a reboque, presa por cabos e treliça
    const f = [[0.35, -0.02, 0, 0.18, 0.4, 3], [-0.4, 0.1, 0, 0.44, 0.66, 4], [-1.6, 0.12, 0, 0.44, 0.62, 4], [-2.7, 0.12, 0, 0.24, 0.42, 3]];
    casco.push(...estrutura(f, { aneis: 5 })); cob(f, 4, 6, -1, { pula: (u, v) => v > 0.14 && v < 0.36 && u > 0.12 && u < 0.52 });
    cabine(casco, -0.65, 0.42, 0, 1.4, 0.86, 0.34); tralha(casco, sorte, f, 7, [0.55, 0.95]); antena(-2, 0.5, 0.2, 1);
    motores({ x: 2.6, y: 0.3, z: 1.75, r: 0.68, frente: 1.9, tras: -1.95 }, 5, 7);
    for (const s of [-1, 1]) for (const [y, k] of [[0.35, 0.1], [-0.05, -0.12], [0.15, 0]]) casco.push(cano([[0.9, y + k * 2, s * 1.5], [0.4, y + k, s * 1], [-0.3, y * 0.6 + 0.05, s * 0.55]], k ? 0.045 : 0.07, k ? ESCURO : FERRO, k ? fosco : bruto));
    // a trave entre os motores
    const b = [[3.1, 0.3, 0, 0.12, 0.12, 4], [2.6, 0.3, 0, 0.17, 0.2, 4], [2.1, 0.3, 0, 0.12, 0.12, 4]];
    partes.bico.push(tubo(0.13, 0.13, 2.4, FERRO, { x: 2.75, y: 0.42, z: 0, ry: Math.PI / 2, ...bruto }), tubo(0.09, 0.09, 2.4, ACO, { x: 2.35, y: 0.12, z: 0, ry: Math.PI / 2, ...aco }), ...estrutura(b, { lados: 10, aneis: 2 }));
    for (let i = -2; i < 3; i++) partes.bico.push(tubo(0.035, 0.035, 0.55, ACO, { x: 2.55, y: 0.27, z: i * 0.42, rz: i % 2 ? 0.7 : -0.7, ...aco }));
    const t = [[0, 0.3, -0.95, 0.2, 0.3, 4], [0, 0.3, 0, 0.24, 0.34, 4], [0, 0.3, 0.95, 0.2, 0.3, 4]].map(([, y, z, ry, rz, n]) => [z, y, 0, ry, rz, n]);
    cob(t, 4, 4, 'bico', { onde: new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(2.55, 0, 0), pinta: 0.6 });
    asa([-1.7, 0, 0.55], [-2.3, -0.12, 1.85], 1.3, 0.7, 0.11, 2, 3, { torta: 0.9 });
    for (const s of [-1, 1]) aleta(partes.cauda, 'cauda', [-2.5, 0.3, s * 0.25], [-3.3, 1.25, s * 0.55], 0.9, 0.5);
    partes.cauda.push(tubo(0.05, 0.05, 0.7, FERRO, { x: -2.7, y: 0.5, z: 0, ry: Math.PI / 2, ...bruto }));
    traseira(-2.7, 0.12, 0.42, 0.24); sapatas([[-0.6, -0.36, 0, 0.32], [-2, -0.3, 0, 0.26]]);
  }

  // o fundo do casco: grade, tubos e uma caixa de força, para não terminar num tampão liso
  function traseira(x, y, larga, alta) {
    casco.push(caixa(0.12, alta * 1.5, larga * 1.5, FERRO, { x: x - 0.02, y, ...bruto }));
    for (let i = -3; i < 4; i++) casco.push(caixa(0.08, alta * 1.15, 0.05, ACO, { x: x - 0.1, y, z: i * larga * 0.19, ry: 0.5, ...aco }));
    casco.push(tubo(0.09, 0.07, 0.5, '#6d5a48', { x: x - 0.25, y: y - alta * 0.35, z: larga * 0.4, ...aco }), tubo(0.09, 0.07, 0.42, '#6d5a48', { x: x - 0.22, y: y - alta * 0.35, z: larga * 0.12, ...aco }),
      caixa(0.05, 0.05, larga * 0.5, '#ff2a12', { x: x - 0.16, y: y + alta * 0.62, ...luz('', 0.12) }), cano([[x + 0.2, y + alta * 0.7, -larga * 0.6], [x - 0.3, y + alta * 0.3, -larga * 0.5], [x - 0.05, y - alta * 0.5, -larga * 0.35]], 0.045, ESCURO, fosco));
  }

  // aleta: placa grossa em pé (ou de lado) com nervuras, coberta por duas ou três chapas de cada lado
  function aleta(l, p, a, b, corda, ponta) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), fora = B.clone().sub(A), comp = fora.length();
    const sobe = fora.clone().setX(0).normalize();
    const lado = new THREE.Vector3(1, 0, 0).cross(sobe).normalize();
    const base = [[0, 0, 0, 0.05, corda / 2, 6], [comp * 0.5, 0, 0, 0.045, (corda + ponta) / 4, 6], [comp, 0, 0, 0.03, ponta / 2, 6]];
    const m = new THREE.Matrix4().makeBasis(fora.clone().normalize(), lado, new THREE.Vector3(1, 0, 0)).setPosition(A);
    const osso = estrutura(base, { lados: 10, aneis: 3 }).map((g) => g.applyMatrix4(m));
    const vira = m.determinant() < 0;
    if (vira) osso.forEach(inverter);
    l.push(...osso);
    const antes = chapas.length;
    cob(base, 2, 0, p, { onde: m, pinta: 0.5, folga: 0.02, plano: 1, de: 0, ate: 1 });
    if (vira) for (const c of chapas.slice(antes)) c.m.scale(new THREE.Vector3(1, 1, -1));
  }
  return { partes, chapas, bocas };
}
function inverter(g) {
  for (const at of Object.values(g.attributes)) for (let i = 0; i < at.count; i += 3) for (let e = 0; e < at.itemSize; e++) { const k = at.getComponent(i + 1, e); at.setComponent(i + 1, e, at.getComponent(i + 2, e)); at.setComponent(i + 2, e, k); }
  return g;
}

const prontos = new Map();
// { casco, pecas[6], tudo: geometrias; chapas: [{ p: -1..5, m, forma, limiar, ... }]; bocas }
export function modeloDe(id) {
  if (prontos.has(id)) return prontos.get(id);
  const sorte = criarSorteio(id.charCodeAt(0) * 977 + id.length);
  const { partes, chapas, bocas } = fabricar(id, sorte);
  const formas = Object.fromEntries(Object.entries(partes).map(([k, l]) => [k, juntar(l)]));
  for (const c of chapas) c.p = typeof c.p === 'string' ? PECAS.indexOf(c.p) : c.p;
  // a ordem em que caem: espalhada pela vida da peça, da primeira raspada ao último fio
  for (let p = -1; p < 6; p++) {
    const l = chapas.filter((c) => c.p === p).map((c) => [sorte(), c]).sort((a, b) => a[0] - b[0]);
    l.forEach(([, c], i) => { c.limiar = 0.93 - 0.85 * (i / Math.max(1, l.length)); });
  }
  const longe = juntar([...Object.values(partes).flat().filter((g) => g.userData.corpo), ...bocas.map((b) => tubo(b.r * 1.2, b.r * 1.1, 0.7, '#3a332e', { x: b.x + 0.3, y: b.y, z: b.z, ...fosco }, 10))]);
  const o = { formas, tudo: juntar(Object.values(formas)), longe, chapas, bocas };
  prontos.set(id, o);
  return o;
}
export { cilindro, roda, luz, bruto, aco, fosco, FERRO, ESCURO, ACO, OSSO };
