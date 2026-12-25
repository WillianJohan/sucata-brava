// O Papa-Ferro: um compactador com bocarra, faróis por olhos e braços de escavadeira. É uma malha só; cada vértice anda com um
// "osso" (matriz num vetor de uniformes), então o bicho inteiro se mexe e se desmonta num desenho.
import { THREE, Tinta } from '../base.js';
import { geometriaTraco, virarTraco } from '../tinta.js';
import { caixa, cilindro, engrenagem, forma, juntar, prisma, viga } from './formas.js';

// cores
const LATAO = '#2aa79b', LATAO2 = '#1d7f86', FERRUGEM = '#dd5f22', FERRUGEM2 = '#a8421c', ACO = '#8b93a8', ESCURO = '#2a2433',
  DENTE = '#fff0c2', AMARELO = '#ffc414', VERMELHO = '#e02b36', GOELA = '#5c0f22', FOGO = '#ff8a1c';

// ossos: [pai, pivô]. A ordem é a do vetor no sombreador
const O = { corpo: 0, cabeca: 1, pupE: 2, pupD: 3, sobE: 4, sobD: 5, bracoE: 6, anteE: 7, maoE: 8, bracoD: 9, anteD: 10, maoD: 11, pernaE: 12, pernaD: 13, turbE: 14, turbD: 15, elo: 16, engE: 22, engD: 23, chapa: 24, chamE: 28, chamD: 29, lingua: 30, chama: 31 };
const N = 32;
const OMBRO = [-1, -0.5, 6.4], COTOVELO = [-0.5, 3.6, 10], PULSO = [4.5, -0.5, 10.4];
const lado = (p, s) => [p[0], p[1], p[2] * s];
// pares (lado, ossos) percorridos a cada quadro: prontos, para não criar lista no laço
const BRACOS = [[-1, O.bracoE, O.anteE], [1, O.bracoD, O.anteD]], PERNAS = [[-1, O.pernaE], [1, O.pernaD]];
const OLHO_E = [5.2, 6.1, -3], OLHO_D = [5.6, 4.9, 3.6];
const ESQUELETO = [
  [-1, [0, 0, 0]], [0, [-5.6, 0.2, 0]],
  [1, OLHO_E], [1, OLHO_D], [1, [5.6, 8.3, -3]], [1, [6, 6.4, 3.6]],
  [0, lado(OMBRO, -1)], [6, lado(COTOVELO, -1)], [7, lado(PULSO, -1)],
  [0, OMBRO], [9, COTOVELO], [10, PULSO],
  [0, [1.5, -5.2, -2.4]], [0, [1.5, -5.2, 2.4]], [0, [-4, -4.6, -4.6]], [0, [-4, -4.6, 4.6]],
  [0, [4.2, -5, 0]], [16, [4.2, -5.8, 0]], [17, [4.2, -6.6, 0]], [18, [4.2, -7.4, 0]], [19, [4.2, -8.2, 0]], [20, [4.2, -9, 0]],
  [0, [0, -1.8, -6.4]], [0, [0, -1.8, 6.4]],
  [0, [-2, -2, 6.1]], [1, [-1, 2.6, -6.1]], [0, [-2.4, -2.4, -6.1]], [1, [-1.5, 4.8, 1]],
  [1, [-3, 5, -2.6]], [1, [-3, 5, 2.6]], [0, [-4, -3, 0]], [0, [-4, -7, 0]],
];

function modelar() {
  const l = [];
  const p = (g) => l.push(g);
  // queixo: a caçamba
  p(prisma([[-6, -3], [-4.5, -5.6], [3, -5.6], [3, -4], [-6, -1.8]], 11, FERRUGEM2));
  p(prisma([[2, -5.6], [3.2, -5.6], [6.8, 0], [5.4, 0]], 11.4, FERRUGEM));
  p(prisma([[-6, -3], [-4.8, -3], [-4.8, 0], [-6, 0]], 11, FERRUGEM2));
  for (const s of [-1, 1]) {
    p(prisma([[-6, 0], [6.8, 0], [3.4, -5.6], [-4.5, -5.6], [-6, -3]], 0.8, FERRUGEM, { z: s * 5.6 }));
    for (const x of [-4, -1.4, 1.2]) p(caixa(0.8, 4.8, 0.5, FERRUGEM2, { x, y: -2.7, z: s * 6.1 }));
    p(caixa(11.6, 0.7, 1.1, ACO, { x: 0.2, y: -0.2, z: s * 5.8 }));
    for (let i = 0; i < 7; i++) p(forma(new THREE.OctahedronGeometry(0.28), AMARELO, { x: -5 + i * 1.8, y: -0.2, z: s * 6.4 }));
  }
  // faixa de perigo no beiço de baixo
  p(caixa(0.3, 1.5, 11.6, ESCURO, { x: 6.1, y: -1.5, rz: -0.57 }));
  for (let i = -3; i <= 3; i++) p(prisma([[-0.55, -0.72], [0.15, -0.72], [0.55, 0.72], [-0.15, 0.72]], 0.3, AMARELO, { x: 6.27, y: -1.6, z: i * 1.6, ry: Math.PI / 2 }));
  // goela e fornalha
  p(caixa(0.4, 4.6, 10, GOELA, { x: -4.6, y: -0.8 }));
  p(cilindro(1.9, 1.9, 0.4, 8, FOGO, { x: -4.3, y: -1.2, rz: Math.PI / 2, brilho: 0.9 }));
  for (const y of [-2, -1.2, -0.4]) p(caixa(0.3, 0.3, 4.2, ESCURO, { x: -3.95, y }));
  p(caixa(9, 0.3, 10.2, GOELA, { x: -0.6, y: -3, rz: -0.14 }));
  // língua: esteira de rolo
  p(caixa(7.5, 0.6, 4.6, VERMELHO, { x: 0.3, y: -2.7, rz: 0.08, osso: O.lingua }));
  for (let i = 0; i < 6; i++) p(cilindro(0.34, 0.34, 4.9, 6, '#ff6a6a', { x: -2.6 + i * 1.3, y: -2.45 + i * 0.1, rx: Math.PI / 2, osso: O.lingua }));
  p(cilindro(1, 1, 4.8, 8, VERMELHO, { x: 4.2, y: -2.4, rx: Math.PI / 2, osso: O.lingua }));
  // dentes de baixo
  const dente = (x, y, z, alt, larg, o, baixo) => p(prisma([[-larg, 0], [larg, 0], [larg * 0.35, alt * baixo], [-larg * 0.35, alt * baixo]], larg * 1.3, DENTE, { x, y, z, ry: Math.PI / 2, osso: o, brilho: 0.4 }));
  for (let i = 0; i < 7; i++) dente(6.75, -0.1, -4.8 + i * 1.6, [2.1, 1.4, 1.8, 1.1, 2.2, 1.3, 1.9][i], 0.62, 0, 1);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) p(prisma([[-0.6, 0], [0.6, 0], [0.2, 1.3], [-0.2, 1.3]], 0.7, DENTE, { x: 4.6 - i * 2, y: 0, z: s * 5.2 }));

  // tampa: a cabeça
  const C = O.cabeca;
  p(prisma([[-6, 0.3], [-6, 3], [-3.5, 5.4], [3, 5], [6, 2.8], [6.9, 0.3], [5.6, 0.3], [5, 2.2], [2.6, 3.8], [-3.4, 4.2], [-4.8, 2.6], [-4.8, 0.3]], 11, LATAO, { osso: C }));
  for (const s of [-1, 1]) {
    p(prisma([[-6, 0.3], [6.9, 0.3], [6, 2.8], [3, 5], [-3.5, 5.4], [-6, 3]], 0.7, LATAO, { z: s * 5.7, osso: C }));
    p(caixa(11.8, 0.7, 1.1, ACO, { x: 0.4, y: 0.6, z: s * 5.9, osso: C }));
    for (let i = 0; i < 7; i++) p(forma(new THREE.OctahedronGeometry(0.28), AMARELO, { x: -5 + i * 1.8, y: 0.6, z: s * 6.5, osso: C }));
    p(engrenagem(1.5, 8, 0.6, ACO, { x: -4.6, y: 1.2, z: s * 6.4, osso: C }));
    p(cilindro(0.5, 0.5, 0.5, 6, AMARELO, { x: -4.6, y: 1.2, z: s * 6.8, rx: Math.PI / 2, osso: C }));
  }
  p(caixa(0.6, 0.7, 11.8, ACO, { x: 6.4, y: 0.7, osso: C }));
  for (let i = 0; i < 6; i++) dente(6.85, 0.6, -4 + i * 1.6, [1.5, 2.3, 1.2, 1.9, 1.3, 2.1][i], 0.62, C, -1);
  for (const s of [-1, 1]) {
    dente(6.85, 0.6, s * 5.3, 2.9, 0.75, C, -1); // presas
    for (let i = 0; i < 3; i++) p(prisma([[-0.6, 0], [0.6, 0], [0.2, -1.3], [-0.2, -1.3]], 0.7, DENTE, { x: 3.6 - i * 2, y: 0.3, z: s * 5.25, osso: C }));
  }
  p(caixa(7, 0.3, 10.2, GOELA, { x: -0.6, y: 3.9, osso: C }));
  // nervuras e remendo no teto
  for (const z of [-4.4, 0, 4.4]) p(viga([-3.4, 5.55, z], [3, 5.15, z], 0.32, LATAO2, { osso: C }));
  p(caixa(2.6, 0.3, 3.2, FERRUGEM, { x: 0.6, y: 5.35, z: 2.2, rz: -0.06, ry: 0.2, osso: C }));
  // faróis desencontrados: um grande e redondo, um pequeno e quadrado
  p(cilindro(2.5, 2.1, 2.4, 10, ACO, { x: 4, y: 6.1, z: -3, rz: -Math.PI / 2, osso: C }));
  p(cilindro(2.75, 2.75, 0.5, 10, ESCURO, { x: 5.1, y: 6.1, z: -3, rz: -Math.PI / 2, osso: C }));
  p(cilindro(2.15, 2.15, 0.2, 10, '#ffe94a', { x: 5.4, y: 6.1, z: -3, rz: -Math.PI / 2, osso: C, brilho: 0.75 }));
  p(caixa(2.2, 2.4, 2.8, FERRUGEM2, { x: 4.6, y: 4.9, z: 3.6, rx: 0.12, osso: C }));
  p(caixa(0.3, 1.85, 2.2, '#8ff4ff', { x: 5.75, y: 4.9, z: 3.6, rx: 0.12, osso: C, brilho: 0.75 }));
  p(caixa(0.3, 0.8, 0.8, ESCURO, { x: 5.62, y: 6.1, z: -3, osso: O.pupE }));
  p(cilindro(0.85, 0.85, 0.2, 7, ESCURO, { x: 5.6, y: 6.1, z: -3, rz: -Math.PI / 2, osso: O.pupE }));
  p(caixa(0.2, 0.3, 0.3, '#ffffff', { x: 5.75, y: 6.45, z: -2.7, osso: O.pupE, brilho: 0.8 }));
  p(caixa(0.2, 0.75, 0.55, ESCURO, { x: 5.98, y: 4.9, z: 3.6, osso: O.pupD }));
  p(caixa(1.2, 0.85, 5.2, ESCURO, { x: 5.4, y: 8.45, z: -3, rx: -0.08, osso: O.sobE }));
  p(caixa(0.9, 0.6, 3.6, ESCURO, { x: 5.8, y: 6.45, z: 3.6, osso: O.sobD }));
  // chaminés tortas
  for (const [s, o, alt] of [[-1, O.chamE, 4.6], [1, O.chamD, 3.4]]) {
    const a = [-3, 4.9, s * 2.6], m = [-4, 4.9 + alt * 0.6, s * 3], t = [-3.6, 4.9 + alt, s * 3.5];
    p(viga(a, m, 0.95, ESCURO, { osso: o }, 7));
    p(viga(m, t, 0.9, ACO, { osso: o }, 7));
    p(cilindro(1.3, 1.05, 0.7, 8, FERRUGEM, { x: t[0], y: t[1], z: t[2], osso: o }));
    p(cilindro(0.75, 0.75, 0.2, 8, '#120c18', { x: t[0], y: t[1] + 0.37, z: t[2], osso: o }));
  }
  // braços de escavadeira: ímã de um lado, garra do outro
  for (const [s, braco, ante, mao] of [[-1, O.bracoE, O.anteE, O.maoE], [1, O.bracoD, O.anteD, O.maoD]]) {
    const om = lado(OMBRO, s), co = lado(COTOVELO, s), pu = lado(PULSO, s);
    p(cilindro(1.5, 1.5, 1.6, 8, ESCURO, { x: om[0], y: om[1], z: om[2], rx: Math.PI / 2, osso: braco }));
    p(viga(om, co, 0.95, AMARELO, { osso: braco }));
    p(viga([om[0] + 1.4, om[1] - 0.6, om[2] + s * 0.4], [co[0] + 0.9, co[1] - 1.4, co[2] - s * 0.6], 0.34, ACO, { osso: braco }, 5));
    p(cilindro(1.15, 1.15, 2, 8, ESCURO, { x: co[0], y: co[1], z: co[2], rx: Math.PI / 2, osso: ante }));
    p(viga(co, pu, 0.75, AMARELO, { osso: ante }));
    for (const f of [0.35, 0.6]) p(viga([co[0] + (pu[0] - co[0]) * f, co[1] + (pu[1] - co[1]) * f, co[2]], [co[0] + (pu[0] - co[0]) * (f + 0.08), co[1] + (pu[1] - co[1]) * (f + 0.08), co[2]], 0.86, ESCURO, { osso: ante }));
    p(cilindro(0.85, 0.85, 1.7, 7, ACO, { x: pu[0], y: pu[1], z: pu[2], rx: Math.PI / 2, osso: mao }));
    const [x, y, z] = pu;
    if (s < 0) {
      p(cilindro(1.1, 2.3, 1.1, 10, VERMELHO, { x, y: y - 1.2, z, osso: mao }));
      p(cilindro(2.3, 2.3, 0.6, 10, ESCURO, { x, y: y - 2, z, osso: mao }));
      for (const d of [-1.3, 1.3]) p(caixa(1, 0.9, 1.1, '#f4f4ff', { x, y: y - 2.6, z: z + d, osso: mao }));
      p(caixa(0.8, 0.5, 0.8, '#7ae8ff', { x, y: y - 2.4, z, osso: mao, brilho: 0.8 }));
    } else {
      p(cilindro(1.2, 1.5, 0.9, 6, FERRUGEM, { x, y: y - 1, z, osso: mao }));
      for (let i = 0; i < 3; i++) {
        const a = i / 3 * Math.PI * 2, c = Math.cos(a), d = Math.sin(a), em = (r, h) => [x + c * r, y - h, z + d * r];
        p(viga(em(0.9, 1.1), em(2.6, 2.4), 0.48, ACO, { osso: mao }));
        p(viga(em(2.6, 2.4), em(1.7, 4.4), 0.36, ACO, { osso: mao }));
        p(forma(new THREE.ConeGeometry(0.42, 1.3, 4), DENTE, { x: x + c * 1.25, y: y - 4.7, z: z + d * 1.25, rx: Math.PI - d * -0.7, rz: -c * 0.7, osso: mao }));
      }
    }
  }
  // pernocas penduradas, com botas de ferro
  for (const [s, o] of [[-1, O.pernaE], [1, O.pernaD]]) {
    const z = s * 2.4;
    p(viga([1.5, -5.2, z], [1, -7.2, z], 0.55, ACO, { osso: o }, 6));
    p(cilindro(0.75, 0.75, 1.4, 7, ESCURO, { x: 1, y: -7.2, z, rx: Math.PI / 2, osso: o }));
    p(viga([1, -7.2, z], [1.9, -8.6, z], 0.45, ACO, { osso: o }, 6));
    p(prisma([[-0.8, 0], [2, 0], [2.1, 0.6], [0.7, 1.3], [-0.8, 1.3]], 1.8, s < 0 ? VERMELHO : FERRUGEM2, { x: 1.6, y: -9.6, z, osso: o }));
  }
  // turbinas com chama
  for (const [s, o] of [[-1, O.turbE], [1, O.turbD]]) {
    const z = s * 4.6;
    p(cilindro(1.1, 1.8, 2.6, 9, ACO, { x: -4, y: -5.6, z, osso: o }));
    p(cilindro(1.95, 1.95, 0.5, 9, AMARELO, { x: -4, y: -6.6, z, osso: o }));
    p(viga([-3.4, -4, s * 4], [-4, -5, z], 0.6, ESCURO, { osso: o }));
    p(forma(new THREE.ConeGeometry(1.35, 3.2, 7), '#59d8ff', { x: -4, y: -8.5, z, rx: Math.PI, osso: O.chama, brilho: 0.95 }));
    p(forma(new THREE.ConeGeometry(0.7, 2, 6), '#f4ffff', { x: -4, y: -8, z: z, rx: Math.PI, rz: 0, osso: O.chama, brilho: 1 }));
  }
  // corrente com gancho
  for (let i = 0; i < 6; i++) p(forma(new THREE.TorusGeometry(0.52, 0.17, 4, 6), ACO, { x: 4.2, y: -5.4 - i * 0.8, ry: i % 2 ? Math.PI / 2 : 0, osso: O.elo + i }));
  p(forma(new THREE.TorusGeometry(0.95, 0.3, 4, 8, Math.PI * 1.45), AMARELO, { x: 4.2, y: -10.6, rz: Math.PI * 0.8, ry: 0.5, osso: O.elo + 5 }));
  // engrenagens que moem nos cantos da boca
  for (const [s, o] of [[-1, O.engE], [1, O.engD]]) {
    p(engrenagem(2.2, 9, 0.7, AMARELO, { x: 0, y: -1.8, z: s * 6.65, osso: o }));
    p(cilindro(0.7, 0.7, 0.6, 7, ESCURO, { x: 0, y: -1.8, z: s * 7.1, rx: Math.PI / 2, osso: o }));
  }
  // chapas remendadas, que caem com o estrago
  const chapa = (i, x, y, z, larg, alt, cor) => {
    const o = O.chapa + i, s = Math.sign(z) || 1;
    p(caixa(larg, alt, 0.45, cor, { x, y, z, rz: 0.12 * (i % 2 ? 1 : -1), osso: o }));
    for (const [a, b] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) p(forma(new THREE.OctahedronGeometry(0.24), ESCURO, { x: x + a * larg * 0.35, y: y + b * alt * 0.32, z: z + s * 0.32, osso: o }));
  };
  chapa(0, -2.6, -2.2, 6.45, 3.4, 3, LATAO);
  chapa(1, -0.6, 2.8, -6.3, 4, 3, AMARELO);
  chapa(2, -2.8, -2.6, -6.45, 3, 2.8, ACO);
  p(caixa(3.4, 0.45, 3.6, VERMELHO, { x: -1.5, y: 5.6, z: 1, rz: -0.06, ry: 0.3, osso: O.chapa + 3 }));
  p(caixa(1.2, 0.3, 1.2, ESCURO, { x: -1.5, y: 5.9, z: 1, ry: 0.6, osso: O.chapa + 3 }));
  return juntar(l);
}

export function materialOssos(u) {
  const m = new Tinta({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float osso, brilho;\nuniform mat4 uOsso[${N}];\nvarying float vBrilho;`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nmat4 mo = uOsso[int(osso + 0.5)];\nobjectNormal = mat3(mo) * objectNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = (mo * vec4(transformed, 1.)).xyz;\nvBrilho = brilho;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vBrilho;\nuniform vec4 uTom, uLuz;')
      .replace('#include <emissivemap_fragment>', `
diffuseColor.rgb = mix(diffuseColor.rgb, uTom.rgb * (0.25 + diffuseColor.g), uTom.a);
totalEmissiveRadiance += diffuseColor.rgb * vBrilho;
diffuseColor.rgb *= 1. - vBrilho;
totalEmissiveRadiance = mix(totalEmissiveRadiance, uLuz.rgb, uLuz.a);
diffuseColor.rgb *= 1. - uLuz.a;`);
  };
  m.customProgramCacheKey = () => 'papaferro';
  return m;
}

const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mistura = (a, b, t) => a + (b - a) * t;

export function criarPapaFerro(palco, cacos) {
  const matrizes = Array.from({ length: N }, () => new THREE.Matrix4());
  const u = { uOsso: { value: matrizes }, uTom: { value: new THREE.Vector4(1, 0, 0, 0) }, uLuz: { value: new THREE.Vector4(1, 1, 1, 0) } };
  const malha = new THREE.Mesh(modelar(), materialOssos(u));
  malha.frustumCulled = false; malha.visible = false; malha.rotation.order = 'YXZ';
  const traco = new THREE.Mesh(geometriaTraco(malha.geometry, 0.13), virarTraco(materialOssos(u), 9));
  traco.frustumCulled = false;
  malha.add(traco);
  palco.cena.add(malha);

  // pose de cada osso no quadro: deslocamento, giro e tamanho em volta do pivô
  const pose = Array.from({ length: N }, () => ({ d: new THREE.Vector3(), r: new THREE.Euler(), s: new THREE.Vector3(1, 1, 1) }));
  // ossos soltos: caem pelo mundo, por conta própria
  const soltos = Array.from({ length: N }, () => ({ ativo: false, t: 0, m: new THREE.Matrix4(), p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3(), v: new THREE.Vector3(), eixo: new THREE.Vector3(), w: 0, centro: new THREE.Vector3() }));
  const A = new THREE.Matrix4(), B = new THREE.Matrix4(), inv = new THREE.Matrix4(), q = new THREE.Quaternion(), um = new THREE.Vector3(1, 1, 1);
  const v = new THREE.Vector3(), w = new THREE.Vector3(), alvoL = new THREE.Vector3(), dir = new THREE.Vector3(), ponta = new THREE.Vector3(), olhar = new THREE.Vector2();

  const E = { modo: '', desde: 0, vx: 0, vz: 0, x: 0, y: 0, z: 0, rumo: 0, vida: 1, chao: 0, acertou: -9, flash: -9, nflash: 0, cuspiu: -9, cuspeId: 0, golpe: null, ngolpes: 0, fumega: 0, chapas: 0, prep: 0, subiu: 0 };
  const golpe = { sai: 0, cai: 1, x: 0, y: 0, z: 0, braco: 0, bateu: false };
  const pegos = [];

  function zerar() {
    E.modo = ''; E.golpe = null; E.chapas = 0; E.cuspeId = 0; E.ngolpes = 0; E.cuspiu = E.acertou = E.flash = -9; pegos.length = 0;
    malha.visible = false;
    for (const s of soltos) s.ativo = false;
  }

  // solta o osso de onde ele está, com um empurrão
  function soltar(i, vx, vy, vz) {
    const s = soltos[i];
    if (s.ativo) return;
    s.ativo = true; s.t = 0;
    s.centro.fromArray(ESQUELETO[i][1]);
    A.multiplyMatrices(malha.matrixWorld, matrizes[i]);
    B.makeTranslation(s.centro.x, s.centro.y, s.centro.z);
    A.multiply(B).decompose(s.p, s.q, s.s);
    s.v.set(vx + E.vx * 0.7, vy, vz + E.vz * 0.7);
    s.eixo.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); s.w = 1 + Math.random() * 4;
  }
  function cair(i, dt) {
    const s = soltos[i];
    s.t += dt; s.v.y -= 24 * dt; s.p.addScaledVector(s.v, dt);
    const chao = E.chao + (i === O.corpo || i === O.cabeca ? 4 : 1);
    if (s.p.y < chao) { s.p.y = chao; s.v.y = Math.abs(s.v.y) * 0.35; s.v.x *= 0.6; s.v.z *= 0.6; s.w *= 0.5; }
    s.q.premultiply(q.setFromAxisAngle(s.eixo, s.w * dt));
    const k = 1 - suave(1.8, 2.8, s.t);
    s.m.compose(s.p, s.q, w.copy(s.s).multiplyScalar(Math.max(0.001, k)));
    B.makeTranslation(-s.centro.x, -s.centro.y, -s.centro.z);
    matrizes[i].multiplyMatrices(inv, s.m).multiply(B);
  }

  function montar(dt) {
    malha.updateMatrixWorld();
    inv.copy(malha.matrixWorld).invert();
    for (let i = 0; i < N; i++) {
      if (soltos[i].ativo) { cair(i, dt); continue; }
      const [pai, piv] = ESQUELETO[i], p = pose[i], m = matrizes[i];
      v.fromArray(piv).add(p.d);
      m.compose(v, q.setFromEuler(p.r), p.s);
      m.multiply(B.makeTranslation(-piv[0], -piv[1], -piv[2]));
      if (pai >= 0) m.premultiply(matrizes[pai]);
    }
  }
  const limparPose = () => { for (const p of pose) { p.d.set(0, 0, 0); p.r.set(0, 0, 0); p.s.copy(um); } };

  // corrente esticada entre o pulso e a mão que voou
  function corrente(de, ate) {
    dir.subVectors(ate, de);
    const d = dir.length(), n = Math.min(22, Math.ceil(d / 1.7));
    if (d < 1) return;
    dir.divideScalar(d);
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n;
      cacos.elo(de.x + (ate.x - de.x) * f, de.y + (ate.y - de.y) * f - Math.sin(f * Math.PI) * d * 0.04, de.z + (ate.z - de.z) * f, dir, d / n * 1.25, 0.9, i % 2, i % 2 ? '#8b93a8' : '#565b70');
    }
  }

  // leva a mão do braço (0 esquerdo, 1 direito) a um ponto do mundo
  function lancar(braco, alvo, k, sobe, tam) {
    const mao = braco ? O.maoD : O.maoE, piv = ESQUELETO[mao][1], m = matrizes[mao];
    ponta.fromArray(piv).applyMatrix4(matrizes[mao - 1]).applyMatrix4(malha.matrixWorld);
    v.lerpVectors(ponta, alvo, k); v.y += Math.sin(k * Math.PI) * sobe;
    alvoL.copy(v);
    corrente(ponta, alvoL);
    v.applyMatrix4(inv);
    const s = mistura(1, tam, Math.min(1, k * 1.5));
    q.setFromEuler(pose[mao].r);
    m.compose(v, q, w.set(s, s, s)).multiply(B.makeTranslation(-piv[0], -piv[1], -piv[2]));
  }
  const alvoG = new THREE.Vector3();

  function animar(m, dt, t) {
    limparPose();
    const agora = m.tempo, raiva = E.vida < 0.45 ? 1 : 0, pressa = raiva ? 1.8 : 1;
    const dor = Math.max(0, 1 - (agora - E.acertou) / 0.22);
    const prep = E.prep;
    // boca: respira, mastiga, escancara ao cuspir e na preparação
    const c = agora - E.cuspiu, cuspe = c < 0.7 ? suave(0, 0.1, c) * (1 - suave(0.4, 0.7, c)) : 0;
    const mastiga = Math.max(0, Math.sin(t * 9 * pressa)) * suave(0.55, 1, Math.sin(t * 1.3 * pressa)) * 0.16;
    const abre = 0.42 + Math.sin(t * 2.3 * pressa) * 0.06 + mastiga + cuspe * 0.42 + prep * 0.3 + dor * 0.08;
    pose[O.cabeca].r.z = abre;
    pose[O.lingua].d.set(cuspe * 1.6 + Math.sin(t * 3) * 0.3, cuspe * 0.4, 0); pose[O.lingua].r.z = Math.sin(t * 4.1) * 0.05 - abre * 0.1;
    // olhos atrás da câmera (que anda atrás da nave do jogador)
    v.copy(palco.camera.position); malha.worldToLocal(v);
    olhar.set(Math.atan2(v.z, Math.max(8, v.x)), Math.atan2(v.y - 6, Math.max(8, v.x))).multiplyScalar(2.2);
    olhar.x = Math.max(-1, Math.min(1, olhar.x)); olhar.y = Math.max(-1, Math.min(1, olhar.y));
    const pisca = (t % 3.7) < 0.12 ? 0.1 : 1;
    pose[O.pupE].d.set(0, olhar.y * 0.9, olhar.x * 1.1); pose[O.pupE].s.set(1, pisca * (raiva ? 0.7 : 1 + dor * 0.4), raiva ? 0.7 : 1);
    pose[O.pupD].d.set(0, olhar.y * 0.45, olhar.x * 0.6); pose[O.pupD].s.y = pisca;
    pose[O.sobE].r.x = raiva ? 0.36 : -0.12 + Math.sin(t * 1.7) * 0.1; pose[O.sobE].d.y = raiva ? -0.7 : dor * 0.5;
    pose[O.sobD].r.x = raiva ? -0.4 : 0.1 - Math.sin(t * 2.2) * 0.15; pose[O.sobD].d.y = raiva ? -0.45 : 0;
    // braços, pernas, turbinas, corrente e engrenagens
    for (const [s, braco, ante] of BRACOS) {
      pose[braco].r.set(s * (Math.sin(t * 1.7 + s) * 0.12 - prep * 0.35), s * -prep * 0.3, Math.sin(t * 2.1 * pressa + s * 2) * 0.14 + prep * 0.35);
      pose[ante].r.z = Math.sin(t * 2.1 * pressa + s * 2 - 1) * 0.22 + prep * 0.3;
    }
    pose[O.maoD].r.y = t * 0.8; pose[O.maoE].r.z = Math.sin(t * 2.6) * 0.2;
    for (const [s, o] of PERNAS) pose[o].r.z = Math.sin(t * 3.1 + s * 1.4) * 0.35 - prep * 0.5;
    pose[O.turbE].r.x = Math.sin(t * 2.7) * 0.1; pose[O.turbD].r.x = -Math.sin(t * 2.3) * 0.1;
    pose[O.chama].s.y = 0.75 + Math.sin(t * 37) * 0.14 + Math.sin(t * 23) * 0.1 + prep * 0.7;
    for (let i = 0; i < 6; i++) { pose[O.elo + i].r.z = Math.sin(t * 3.3 - i * 0.6) * 0.16; pose[O.elo + i].r.x = Math.sin(t * 2.2 - i * 0.5) * 0.09; }
    pose[O.engE].r.z = t * 2.4 * pressa; pose[O.engD].r.z = -t * 3 * pressa;
    pose[O.chamE].r.z = Math.sin(t * 8 * pressa) * 0.03; pose[O.chamE].s.y = 1 + Math.sin(t * 6 * pressa) * 0.05; pose[O.chamD].s.y = 1 - Math.sin(t * 6 * pressa) * 0.07;
    for (let i = 0; i < 4; i++) pose[O.chapa + i].r.z = Math.sin(t * 13 + i * 2) * 0.03 * (1 - E.vida) * 3;

    // a garra: o braço sobe (sai), a mão voa na corrente e bate (cai), depois volta
    const g = E.golpe;
    let k = 0, sobe = 0;
    if (g) {
      const f = (agora - g.sai) / (g.cai - g.sai), depois = agora - g.cai;
      if (depois > 0.8 || f < -0.5) E.golpe = null;
      else {
        const braco = g.braco ? O.bracoD : O.bracoE, s = g.braco ? 1 : -1;
        const ergue = suave(0, 0.45, f) * (1 - suave(0.55, 0.85, f)), desce = suave(0.55, 0.85, f) * (1 - suave(0.3, 0.7, depois));
        pose[braco].r.z += ergue * 1.1 - desce * 0.35; pose[braco].r.x -= s * ergue * 0.5;
        pose[braco + 1].r.z += ergue * 0.7 - desce * 0.6;
        pose[O.cabeca].r.z += ergue * 0.2;
        k = depois < 0.2 ? suave(0.45, 1, f) ** 1.6 : 1 - suave(0.2, 0.75, depois);
        sobe = depois < 0 ? 9 : 0;
        if (depois >= 0 && !g.bateu) {
          g.bateu = true;
          cacos.estouro(14, g.x, g.y + 1, g.z, 16, '#7a5a48', 1.6, g.y);
          for (let i = 0; i < 7; i++) cacos.fumo(g.x + Math.cos(i) * 4, g.y + 0.6, g.z + Math.sin(i) * 4, 1.8, '#e8d2b0', 0.9, 1);
          palco.tremer(Math.max(0, 0.9 - palco.camera.position.distanceTo(v.set(g.x, g.y, g.z)) / 90));
        }
      }
    }
    montar(dt);
    if (E.golpe && k > 0.001) { alvoG.set(g.x, g.y + 4.4 * 2.2 * 0.8, g.z); lancar(g.braco, alvoG, k, sobe, 2.2); }
    // no bote, as mãos vão atrás de quem foi agarrado
    if (E.modo === 'bote') for (let i = 0; i < pegos.length && i < 2; i++) {
      const b = t - E.desde;
      lancar(i, alvoG.copy(pegos[i]).add(palco.camera.position), suave(0, 0.22, b) * (1 - suave(0.55, 1, b)), 3, 1.2);
    }
  }

  function tingir(m, t) {
    const raiva = E.vida < 0.45 && E.modo === 'vivo';
    u.uTom.value.set(1, 0.03, 0.02, raiva ? 0.38 + Math.sin(t * 9) * 0.14 : E.prep * (Math.sin(t * (12 + E.prep * 18)) > 0 ? 0.45 : 0));
    const f = m.tempo - E.flash;
    if (f < 0.07) u.uLuz.value.set(1, E.nflash % 3 ? 1 : 0.08, E.nflash % 3 ? 1 : 0.05, E.nflash % 3 ? 0.42 : 0.5); else u.uLuz.value.w = 0;
  }

  return {
    zerar,
    levou(m) {
      E.acertou = m.tempo;
      if (m.tempo - E.flash > 0.2) { E.flash = m.tempo; E.nflash++; }
    },
    caiu() {
      if (E.modo !== 'vivo') return;
      E.modo = 'morre'; E.golpe = null;
      u.uTom.value.w = 0;
      const c = malha.position;
      for (let i = 0; i < N; i++) {
        // cada peça grande voa; o que é filho de outra (pupila, mão) vai por conta própria também
        v.fromArray(ESQUELETO[i][1]).applyMatrix4(malha.matrixWorld).sub(c);
        soltar(i, v.x * 1.4 + (Math.random() - 0.5) * 8, 6 + Math.random() * 13 + v.y * 0.6, v.z * 1.4 + (Math.random() - 0.5) * 8);
      }
      for (const cor of ['#2aa79b', '#dd5f22', '#8b93a8', '#ffc414']) cacos.estouro(18, c.x, c.y, c.z, 24, cor, 2, E.chao);
      for (let i = 0; i < 14; i++) cacos.fumo(c.x + (Math.random() - 0.5) * 13, c.y + (Math.random() - 0.5) * 9, c.z + (Math.random() - 0.5) * 13, 2, i % 3 ? '#a99cb8' : '#ff9a2a', 1.3 + Math.random(), 3);
      E.desde = -1;
    },
    // no bote tudo é medido a partir da câmera: quem corre não deixa o salto para trás
    bote() {
      if (E.modo !== 'vivo') return;
      E.modo = 'bote'; E.desde = -1; E.golpe = null; u.uTom.value.w = 0.2; u.uLuz.value.w = 0;
      E.x -= palco.camera.position.x; E.y -= palco.camera.position.y; E.z -= palco.camera.position.z;
      // se ficou para trás ou longe demais, o salto é dado na frente da câmera: ninguém pode perder
      palco.camera.getWorldDirection(v);
      const h = Math.hypot(v.x, v.z) || 1, frente = (E.x * v.x + E.z * v.z) / h;
      if (frente < 28 || frente > 60) { E.x = v.x / h * 38; E.z = v.z / h * 38; E.y = 2; }
      E.rumo = Math.atan2(-E.z, -E.x);
    },
    agarrou(x, y, z) { if (E.modo === 'bote' && pegos.length < 2) pegos.push(new THREE.Vector3(x, y, z).sub(palco.camera.position)); },
    atualizar(m, b, dt, t) {
      if (b) {
        if (E.modo !== 'vivo') { zerar(); E.modo = 'vivo'; E.vida = 1; E.prep = 0; }
        E.x = b.x + (b.ex ?? 0); E.y = b.y + (b.ey ?? 0); E.z = b.z + (b.ez ?? 0); E.rumo = b.rumo; E.vida = b.vida / b.max; E.vx = b.vx; E.vz = b.vz;
        E.chao = m.pista.superficie(E.x, E.z);
        E.prep = m.ameaca ? suave(4, 0.3, m.ameaca.ate - m.tempo) : 0;
      } else if (E.modo === 'vivo') zerar();
      if (!E.modo) return;
      malha.visible = true;
      if ((E.modo === 'morre' || E.modo === 'bote') && E.desde < 0) E.desde = t;

      if (E.modo === 'vivo') {
        const dor = Math.max(0, 1 - (m.tempo - E.acertou) / 0.22), raiva = E.vida < 0.45;
        const treme = dor * 0.45 + (raiva ? 0.16 : 0) + E.prep * 0.35;
        malha.position.set(E.x + Math.sin(t * 71) * treme, E.y + Math.sin(t * 89) * treme * 0.7, E.z + Math.cos(t * 63) * treme);
        malha.rotation.set(Math.sin(t * 1.6) * 0.07 + Math.sin(t * 53) * dor * 0.04, -E.rumo, Math.sin(t * 2.1) * 0.05 - E.prep * 0.3 + dor * 0.09);
        const gordo = E.prep * (0.22 + Math.sin(t * 17) * 0.025);
        malha.scale.set(1 + gordo, 1 + gordo * 0.8 - E.prep * Math.max(0, Math.sin(t * 8)) * 0.07, 1 + gordo * 1.4);
      } else if (E.modo === 'bote') {
        // encolhe, salta por cima de todos e some no alto
        const s = t - E.desde, pulo = Math.max(0, s - 0.3);
        const c = palco.camera.position;
        malha.position.set(c.x + E.x + Math.cos(E.rumo) * s * 4, c.y + E.y - Math.sin(Math.min(1, s / 0.3) * Math.PI) * 3 + pulo * pulo * 55, c.z + E.z + Math.sin(E.rumo) * s * 4);
        malha.rotation.z = -0.3 + pulo * 0.5;
        const estica = s < 0.3 ? -Math.sin(s / 0.3 * Math.PI) * 0.3 : Math.min(0.45, pulo);
        malha.scale.set(1.2 - estica * 0.4, 1.15 + estica, 1.25 - estica * 0.4);
        if (s > 1.5) return zerar();
      } else if (t - E.desde > 2.8) return zerar();

      if (E.modo !== 'morre') {
        for (const q of m.quedas) if (q.tipo === 'garra' && q.cai > m.tempo && (!E.golpe || q.sai > golpe.sai + 0.1)) {
          golpe.sai = q.sai; golpe.cai = q.cai; golpe.x = q.x; golpe.y = q.y; golpe.z = q.z; golpe.braco = E.ngolpes++ % 2; golpe.bateu = false;
          E.golpe = golpe;
        }
        for (const s of m.tiros) if (s.tipo === 'cuspe' && s.id > E.cuspeId) { E.cuspeId = s.id; E.cuspiu = m.tempo; }
        animar(m, dt, t);
        tingir(m, t);
      } else { u.uLuz.value.w = t - E.desde < 0.12 ? 0.9 : 0; montar(dt); }

      if (E.modo !== 'vivo') return;
      // estrago: as chapas caem uma a uma, e o resto solta fumaça parada
      const devem = Math.min(4, Math.floor((1 - E.vida) * 5));
      while (E.chapas < devem) {
        const i = O.chapa + E.chapas++;
        v.fromArray(ESQUELETO[i][1]).applyMatrix4(malha.matrixWorld);
        cacos.estouro(10, v.x, v.y, v.z, 14, '#8b93a8', 1.1, E.chao);
        cacos.fumo(v.x, v.y, v.z, 2.2, '#8d7f9c');
        dir.copy(v).sub(malha.position).normalize();
        soltar(i, dir.x * 11, 7, dir.z * 11);
      }
      if ((E.fumega -= dt) < 0) {
        E.fumega = 0.16 + E.vida * 0.22;
        const i = Math.random() < 0.5 ? O.chamE : O.chamD;
        v.set(-3.6, i === O.chamE ? 10 : 8.8, i === O.chamE ? -3.5 : 3.5).applyMatrix4(matrizes[i]).applyMatrix4(malha.matrixWorld);
        cacos.fumo(v.x, v.y, v.z, 0.8 + (1 - E.vida) * 0.6, E.vida < 0.45 ? '#6a5266' : '#e4dcec', 1.2, 3);
        if (E.vida < 0.6) {
          v.set((Math.random() - 0.5) * 10, (Math.random() - 0.3) * 7, (Math.random() < 0.5 ? -1 : 1) * 6.5).applyMatrix4(malha.matrixWorld);
          cacos.fumo(v.x, v.y, v.z, 0.7 + (0.6 - E.vida) * 1.3, '#75687f', 1.5, 1);
          if (E.vida < 0.3) cacos.caco(v.x, v.y, v.z, (Math.random() - 0.5) * 9, 6, (Math.random() - 0.5) * 9, '#ffb020', 0.5, 0.5, 0.5, E.chao, 1);
        }
      }
    },
  };
}
