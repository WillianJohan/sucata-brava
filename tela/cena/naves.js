// As naves em 3D, montadas de sucata. Cada peça é um pedaço separado, com o centro no lugar em que a física a conhece:
// quando ela cai, é este mesmo pedaço que sai rolando.
import { PECAS } from '../../nucleo/dados/naves.js';
import { THREE, TOON, caixa, contorno, juntar, peca, tubo } from './base.js';

export const CORES = ['#ff6a3d', '#38b6e8', '#f4c331', '#8b6be0', '#4ec05a', '#ff6fa8', '#f2f2ea', '#4a6bd8'];
// gente fica com a cor da sala; os robôs, com as que sobraram
export function corDe(m, j) {
  if (!j.robo && j.id <= CORES.length) return CORES[j.id - 1];
  m.cores ??= (() => { const livres = CORES.filter((_, i) => !m.elenco.some((o) => !o.robo && o.id === i + 1)); let k = 0; return new Map(m.elenco.map((o) => [o.id, o.robo ? livres[k++ % livres.length] : CORES[(o.id - 1) % CORES.length]])); })();
  return m.cores.get(j.id);
}
const FERRO = '#8a8d90', ESCURO = '#4b4347', FERRUGEM = '#a35a38', LATA = '#c9bfae', VIDRO = '#7fe3ee', COBRE = '#c98142';

const motor = (r, l, cor) => [
  tubo(r * 0.82, r, l, FERRO), tubo(r * 1.12, r * 1.12, l * 0.16, cor, { x: l * 0.3 }), tubo(r * 1.06, r * 1.06, l * 0.12, FERRUGEM, { x: -l * 0.12 }),
  tubo(r * 0.7, r * 1.02, l * 0.2, ESCURO, { x: -l * 0.56 }), tubo(r * 0.6, r * 0.6, l * 0.06, '#2b2428', { x: l * 0.51 }), tubo(r * 0.8, r * 0.8, l * 0.05, '#ff9a3c', { x: -l * 0.65 }),
  tubo(0.07, 0.07, l * 0.8, COBRE, { y: r * 1.05, z: r * 0.3 }), caixa(l * 0.3, r * 0.5, r * 0.5, LATA, { y: -r * 0.9 }),
];
const cabine = (x, y, s, cor) => [
  peca(new THREE.SphereGeometry(0.62 * s, 10, 7), VIDRO, { x, y, sx: 1.35, sy: 0.75 }), caixa(0.9 * s, 0.35 * s, 1.15 * s, cor, { x: x - 0.75 * s, y: y - 0.05 }),
  peca(new THREE.SphereGeometry(0.26 * s, 8, 6), '#f0b48a', { x: x + 0.1, y: y + 0.18 * s }), peca(new THREE.SphereGeometry(0.29 * s, 8, 6), ESCURO, { x, y: y + 0.27 * s, sy: 0.8 }),
];
// asa com lado: s = -1 esquerda, 1 direita
const asa = (s, larga, funda, cor, extra = []) => [
  caixa(funda, 0.16, larga, FERRO, { z: 0 }), caixa(funda * 0.62, 0.2, larga * 0.7, cor, { x: funda * 0.12, y: 0.03, z: s * larga * 0.1 }),
  caixa(funda * 1.15, 0.5, 0.16, FERRUGEM, { z: s * larga * 0.5, y: 0.08 }), caixa(0.12, 0.1, larga * 0.9, ESCURO, { x: -funda * 0.4, y: 0.12 }), ...extra,
];

const MODELOS = {
  caranguejo: (cor) => ({
    casco: [caixa(3.6, 0.75, 1.5, LATA), caixa(2.2, 0.4, 1.9, cor, { x: -0.3, y: 0.22 }), caixa(1.2, 0.5, 1.2, FERRUGEM, { x: -1.6, y: 0.3 }), tubo(0.12, 0.12, 1.6, ESCURO, { x: -0.8, y: 0.6, z: 0.55 }), ...cabine(0.5, 0.55, 1, cor)],
    asaE: asa(-1, 1.9, 1.7, cor, [caixa(1.4, 0.24, 0.3, LATA, { x: 1.2, z: -0.75, ry: -0.25 })]), asaD: asa(1, 1.9, 1.7, cor, [caixa(1.4, 0.24, 0.3, LATA, { x: 1.2, z: 0.75, ry: 0.25 })]),
    motorE: motor(0.52, 2.1, cor), motorD: motor(0.52, 2.1, cor),
    bico: [caixa(1.5, 0.5, 1.2, cor, { x: -0.1 }), caixa(0.7, 0.34, 1.5, FERRO, { x: 0.6, y: -0.06 }), peca(new THREE.SphereGeometry(0.17, 7, 5), '#fff3b0', { x: 0.95, z: 0.45 }), peca(new THREE.SphereGeometry(0.17, 7, 5), '#fff3b0', { x: 0.95, z: -0.45 })],
    cauda: [caixa(0.9, 0.9, 0.12, cor, { rz: 0.35 }), caixa(0.7, 0.1, 1.9, FERRO, { y: 0.45 })],
  }),
  agulha: (cor) => ({
    casco: [tubo(0.42, 0.62, 4, LATA), caixa(2.6, 0.24, 0.7, cor, { y: 0.45, x: -0.4 }), tubo(0.68, 0.68, 0.3, FERRUGEM, { x: -0.9 }), ...cabine(0.1, 0.6, 0.85, cor)],
    asaE: asa(-1, 1.5, 0.9, cor), asaD: asa(1, 1.5, 0.9, cor),
    motorE: motor(0.42, 2.3, cor), motorD: motor(0.42, 2.3, cor),
    bico: [peca(new THREE.ConeGeometry(0.42, 2.4, 8).rotateZ(-Math.PI / 2), cor, { x: 0.4 }), tubo(0.46, 0.46, 0.25, FERRO, { x: -0.7 }), tubo(0.05, 0.05, 1.3, ESCURO, { x: 1.9 })],
    cauda: [caixa(1.1, 1.1, 0.1, cor, { rz: 0.5, y: 0.1 }), caixa(0.5, 0.1, 1.3, FERRO, { y: 0.55, x: -0.2 })],
  }),
  bigorna: (cor) => ({
    casco: [caixa(3.8, 1.2, 2.1, FERRO), caixa(3, 0.45, 2.3, cor, { y: 0.45, x: -0.2 }), caixa(1.2, 0.8, 2.4, FERRUGEM, { x: -1.3, y: 0.2 }), caixa(0.3, 1.3, 2.2, ESCURO, { x: 0.9 }), ...cabine(1.1, 0.8, 0.95, cor)],
    asaE: asa(-1, 1.5, 2.6, cor, [caixa(2.2, 0.8, 0.35, FERRO, { z: -0.7 })]), asaD: asa(1, 1.5, 2.6, cor, [caixa(2.2, 0.8, 0.35, FERRO, { z: 0.7 })]),
    motorE: motor(0.72, 2.2, cor), motorD: motor(0.72, 2.2, cor),
    bico: [caixa(1.1, 1, 2, cor), caixa(0.45, 1.15, 2.5, ESCURO, { x: 0.7, y: -0.1 }), caixa(0.5, 0.2, 2.6, '#f4c331', { x: 0.72, y: 0.25 })],
    cauda: [caixa(0.8, 0.9, 0.2, FERRO, { z: -0.6 }), caixa(0.8, 0.9, 0.2, FERRO, { z: 0.6 }), caixa(0.7, 0.14, 2.2, cor, { y: 0.5 })],
  }),
  vespa: (cor) => ({
    casco: [peca(new THREE.SphereGeometry(0.95, 10, 7), LATA, { sx: 1.7, sy: 0.6 }), tubo(0.72, 0.66, 0.35, ESCURO, { x: -0.9 }), tubo(0.62, 0.5, 0.35, cor, { x: -1.4 }), tubo(0.8, 0.8, 0.3, cor, { x: -0.4 }), ...cabine(0.7, 0.5, 0.95, cor)],
    asaE: [caixa(1.3, 0.1, 1.9, cor, { ry: 0.45, rx: -0.2 }), caixa(0.8, 0.09, 1.3, LATA, { x: -0.9, z: 0.2, ry: 0.8, rx: -0.2 })], asaD: [caixa(1.3, 0.1, 1.9, cor, { ry: -0.45, rx: 0.2 }), caixa(0.8, 0.09, 1.3, LATA, { x: -0.9, z: -0.2, ry: -0.8, rx: 0.2 })],
    motorE: motor(0.45, 1.7, cor), motorD: motor(0.45, 1.7, cor),
    bico: [peca(new THREE.SphereGeometry(0.6, 9, 6), cor, { x: -0.4, sx: 1.3, sy: 0.7 }), tubo(0.04, 0.05, 1.3, ESCURO, { x: 0.6, z: 0.3, ry: -0.3 }), tubo(0.04, 0.05, 1.3, ESCURO, { x: 0.6, z: -0.3, ry: 0.3 })],
    cauda: [peca(new THREE.ConeGeometry(0.4, 1.5, 7).rotateZ(Math.PI / 2), FERRUGEM, { x: -0.1 }), caixa(0.6, 0.7, 0.1, cor, { y: 0.35, rz: 0.4 })],
  }),
  gemea: (cor) => ({
    casco: [tubo(0.55, 0.75, 2.4, LATA, { x: -2 }), tubo(0.55, 0.62, 0.3, ESCURO, { x: -3.3 }), tubo(0.4, 0.4, 0.1, FERRUGEM, { x: -3.45 }), tubo(0.78, 0.78, 0.25, cor, { x: -2.9 }), caixa(1.6, 0.35, 1.3, cor, { x: -2.2, y: 0.35 }), ...cabine(-1.6, 0.55, 0.95, cor), tubo(0.05, 0.05, 3.5, ESCURO, { x: 0.2, y: 0.12, z: -0.9, ry: -0.28 + Math.PI * 0 + 0.56 }), tubo(0.05, 0.05, 3.5, ESCURO, { x: 0.2, y: 0.12, z: 0.9, ry: -0.28 })],
    asaE: asa(-1, 1.3, 1.1, cor), asaD: asa(1, 1.3, 1.1, cor),
    motorE: [...motor(0.66, 3.3, cor), caixa(0.8, 0.1, 0.9, cor, { x: 1.2, z: -0.85 }), caixa(0.8, 0.9, 0.1, cor, { x: 1.2, y: 0.85 })], motorD: [...motor(0.66, 3.3, cor), caixa(0.8, 0.1, 0.9, cor, { x: 1.2, z: 0.85 }), caixa(0.8, 0.9, 0.1, cor, { x: 1.2, y: 0.85 })],
    bico: [caixa(0.25, 0.2, 2.5, FERRUGEM), caixa(0.5, 0.45, 0.6, cor), tubo(0.07, 0.07, 1.4, COBRE, { x: 0.3, z: 0.2 })],
    cauda: [caixa(0.8, 1, 0.1, cor, { rz: 0.4 }), caixa(0.5, 0.1, 1.2, FERRO, { y: 0.45 })],
  }),
};

// as armas, com o cano para +x
const ARMAS = {
  rebitadora: () => [tubo(0.24, 0.24, 0.7, ESCURO), tubo(0.07, 0.07, 1.1, FERRO, { x: 0.6, y: 0.1, z: 0.1 }), tubo(0.07, 0.07, 1.1, FERRO, { x: 0.6, y: 0.1, z: -0.1 }), tubo(0.07, 0.07, 1.1, FERRO, { x: 0.6, y: -0.08 }), caixa(0.4, 0.4, 0.25, '#f4c331', { x: -0.2, z: 0.28 })],
  bacamarte: () => [tubo(0.42, 0.2, 1.2, COBRE, { x: 0.5 }), tubo(0.24, 0.24, 0.6, ESCURO, { x: -0.2 }), tubo(0.3, 0.3, 0.12, FERRO, { x: 0.3 })],
  arpao: () => [tubo(0.15, 0.2, 1, FERRO, { x: 0.2 }), peca(new THREE.ConeGeometry(0.24, 0.6, 5).rotateZ(-Math.PI / 2), '#e9e4da', { x: 0.95 }), tubo(0.3, 0.3, 0.3, FERRUGEM, { x: -0.35, ry: Math.PI / 2 })],
  missil: () => [caixa(0.9, 0.45, 0.6, ESCURO), ...[-0.15, 0.15].flatMap((z) => [tubo(0.13, 0.13, 0.9, '#f2f2ea', { x: 0.25, y: 0.05, z }), peca(new THREE.ConeGeometry(0.13, 0.3, 7).rotateZ(-Math.PI / 2), '#e23b2a', { x: 0.85, y: 0.05, z })])],
  serra: () => [caixa(0.7, 0.3, 0.35, FERRUGEM), peca(new THREE.CylinderGeometry(0.5, 0.5, 0.07, 10), '#e9e4da', { x: 0.55, y: 0.1 }), peca(new THREE.CylinderGeometry(0.15, 0.15, 0.12, 8), '#e23b2a', { x: 0.55, y: 0.1 })],
  arco: () => [tubo(0.16, 0.24, 0.6, ESCURO), tubo(0.26, 0.26, 0.1, COBRE, { x: 0.35 }), tubo(0.22, 0.22, 0.1, COBRE, { x: 0.55 }), peca(new THREE.SphereGeometry(0.2, 8, 6), '#9ff4ff', { x: 0.85 })],
};

const prontas = new Map();
const guardar = (chave, fazer) => { if (!prontas.has(chave)) prontas.set(chave, fazer()); return prontas.get(chave); };
const chamaForma = new THREE.ConeGeometry(0.42, 1.9, 7).rotateZ(Math.PI / 2).translate(-0.95, 0, 0);
const chamaFora = new THREE.MeshBasicMaterial({ color: '#ff9a2e', transparent: true, opacity: 0.85, depthWrite: false });
const chamaDentro = new THREE.MeshBasicMaterial({ color: '#fff4c0', depthWrite: false });
const chamaNitro = new THREE.MeshBasicMaterial({ color: '#39d9ff', transparent: true, opacity: 0.9, depthWrite: false });
const sombraForma = new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2);
const sombraMaterial = new THREE.MeshBasicMaterial({ color: '#3a1c1c', transparent: true, opacity: 0.38, depthWrite: false });
const bolha = new THREE.MeshBasicMaterial({ color: '#7ff0ff', transparent: true, opacity: 0.28, depthWrite: false });
const bolhaForma = new THREE.IcosahedronGeometry(3.3, 1);

const partes = (nave, cor) => guardar(`${nave}${cor}`, () => Object.fromEntries(Object.entries(MODELOS[nave](cor)).map(([k, l]) => [k, juntar(l)])));
const comContorno = (g, e = 0.055) => { const o = new THREE.Group(); o.add(new THREE.Mesh(g, TOON), contorno(g, e)); return o; };
export const pedaco = (nave, cor, p) => comContorno(partes(nave, cor)[PECAS[p]]);

export function criarModelo(dados, armas, cor) {
  const grupo = new THREE.Group();
  const g = partes(dados.id, cor);
  grupo.add(comContorno(g.casco));
  const pecas = PECAS.map((p) => {
    const o = comContorno(g[p]);
    const q = dados.pecas[p];
    o.position.set(q.x, q.y, q.z);
    grupo.add(o);
    return o;
  });
  const chamas = [2, 3].map((i) => {
    const o = new THREE.Group();
    const dentro = new THREE.Mesh(chamaForma, chamaDentro);
    dentro.scale.set(0.6, 0.55, 0.55);
    const fora = new THREE.Mesh(chamaForma, chamaFora);
    o.add(fora, dentro);
    o.position.x = dados.id === 'gemea' ? -2 : -1.3;
    pecas[i].add(o);
    return { o, fora };
  });
  const canos = dados.encaixes.map((e, i) => {
    const o = comContorno(guardar(`arma${armas[i]}`, () => juntar(ARMAS[armas[i]]())), 0.04);
    o.position.set(e.x, e.y, e.z);
    if (e.dir === 'tras') o.rotation.y = Math.PI;
    if (e.dir === 'torre') { const pe = new THREE.Mesh(guardar('pe', () => juntar([peca(new THREE.CylinderGeometry(0.3, 0.42, 0.5, 8), FERRUGEM, { y: -0.35 })])), TOON); o.add(pe); }
    grupo.add(o);
    return o;
  });
  const sombra = new THREE.Mesh(sombraForma, sombraMaterial);
  const escudo = new THREE.Mesh(bolhaForma, bolha);
  escudo.scale.set(1.25, 0.8, 1);
  escudo.visible = false;
  grupo.add(escudo);
  return {
    grupo, pecas, canos, sombra,
    // `giros`: para onde a torre olha, em relação ao casco
    atualizar(j, t, giros) {
      pecas.forEach((o, i) => {
        o.visible = j.vida[i] > 0;
        const parte = j.vida[i] / dados.pecas[PECAS[i]].vida;
        // peça por um fio balança
        const treme = parte < 0.45 ? (0.45 - parte) * 0.35 : 0;
        o.rotation.x = Math.sin(t * 31 + i) * treme; o.rotation.z = Math.sin(t * 27 + i * 2) * treme * 0.6;
      });
      canos.forEach((o, i) => { const e = dados.encaixes[i]; o.visible = !e.peca || j.vida[PECAS.indexOf(e.peca)] > 0; if (e.dir === 'torre') o.rotation.y += (giros[i] - o.rotation.y) * 0.25; });
      for (const c of chamas) {
        const forca = j.turbo > 0 ? 1.9 : j.fraca > 0 ? 0.3 : 0.85;
        c.fora.material = j.turbo > 0 ? chamaNitro : chamaFora;
        c.o.scale.set(forca * (0.85 + 0.3 * Math.sin(t * 47 + c.o.id)), 0.9 + forca * 0.15, 0.9 + forca * 0.15);
      }
      escudo.visible = j.escudo > 0 && (j.escudo > 0.7 || Math.sin(t * 30) > 0);
      escudo.rotation.y = t * 2;
      grupo.visible = j.estado === 'voando' && !(j.protegida > 0 && Math.sin(t * 28) < -0.2);
      sombra.visible = j.estado === 'voando';
    },
  };
}
