// As provas. Pista nova entra aqui: `pontos` são [x, z, altura, meia largura]; os desvios saem do ponto `de` e voltam no
// ponto `ate`. O que fica na pista é posto por metros na fita (0 = principal, 1.. = desvios) e distância do meio (lado).
// `rios`: trecho da fita coberto de líquido, com a altura `y` do espelho.
export const PISTAS = [
  {
    id: 'volta', nome: 'Cânion do Ferro', bioma: 'deserto', resumo: '3 voltas', fechada: true, voltas: 3,
    pontos: [
      [-205, 0, 0, 30], [0, 0, 0, 30], [228, 0, 0, 30], [410, 34, 3, 28], [547, 148, 9, 27], [570, 308, 14, 27],
      [479, 445, 9, 28], [319, 490, 4, 28], [148, 456, 6, 28], [0, 376, 2, 27], [-148, 376, 6, 27], [-296, 456, 12, 28],
      [-456, 502, 16, 28], [-604, 422, 11, 28], [-673, 262, 4, 28], [-616, 103, 2, 28], [-433, 11, 0, 28],
    ],
    desvios: [
      { nome: 'Garganta', de: 2, ate: 9, pontos: [[356, 48, 0, 19], [439, 137, -3, 18], [427, 253, -5, 18], [331, 317, -4, 18], [217, 325, -2, 18], [108, 351, 0, 18]] },
      { nome: 'Salto do Cargueiro', de: 11, ate: 16, pontos: [[-393, 456, 14, 19], [-477, 376, 13, 18], [-502, 268, 9, 18], [-536, 160, 5, 19], [-502, 71, 1, 19]] },
    ],
    abismos: [{ fita: 2, em: 228, comprido: 44 }], rios: [],
  },
  {
    id: 'travessia', nome: 'Travessia do Osso', bioma: 'deserto', resumo: 'de A até B', fechada: false, voltas: 1,
    pontos: [
      [0, 0, 0, 30], [171, 0, 0, 30], [376, 23, 0, 30], [547, 125, 4, 28], [730, 194, 9, 28], [912, 137, 12, 28],
      [1037, 0, 9, 28], [1186, -137, 4, 28], [1379, -194, 2, 28], [1573, -148, 5, 28], [1710, -11, 10, 28], [1847, 137, 14, 28],
      [2041, 205, 10, 28], [2234, 160, 5, 28], [2383, 23, 2, 28], [2497, -125, 6, 28], [2668, -217, 12, 28], [2861, -205, 16, 28],
      [3021, -91, 12, 28], [3146, 68, 6, 28], [3306, 182, 3, 28], [3511, 205, 0, 30], [3716, 160, 4, 28], [3876, 34, 9, 28],
      [4036, -91, 13, 28], [4229, -137, 9, 28], [4435, -91, 4, 28], [4617, 11, 2, 30], [4822, 57, 0, 30], [5039, 57, 0, 30],
      [5267, 57, 0, 30], [5472, 57, 0, 30],
    ],
    desvios: [
      { nome: 'Costela', de: 5, ate: 11, pontos: [[1060, 68, 10, 18], [1197, 23, 6, 18], [1357, 6, 3, 18], [1516, 6, 6, 18], [1642, 0, 8, 19], [1750, 51, 11, 19]] },
      { nome: 'Fenda', de: 14, ate: 19, pontos: [[2497, -34, 0, 18], [2622, -46, -2, 18], [2759, -46, 0, 18], [2896, 0, 3, 18], [3032, 23, 5, 18]] },
      { nome: 'Salto do Osso', de: 21, ate: 27, pontos: [[3705, 245, 2, 19], [3876, 228, 6, 19], [4058, 148, 8, 19], [4241, 23, 6, 19], [4366, -46, 5, 19], [4492, -55, 4, 19]] },
    ],
    abismos: [{ fita: 2, em: 325, comprido: 44 }, { fita: 3, em: 296, comprido: 46 }], rios: [],
  },
  {
    id: 'mata', nome: 'Mata Funda', bioma: 'floresta', resumo: '2 voltas', fechada: true, voltas: 2,
    pontos: [
      [-200, 0, 0, 30], [0, 0, 0, 30], [200, -10, 2, 29], [390, -70, 7, 28], [540, -190, 12, 27], [720, -230, 14, 28],
      [880, -130, 9, 28], [920, 60, 3, 29], [840, 230, -2, 30], [670, 310, -4, 31], [480, 330, -4, 31], [310, 400, 0, 28],
      [150, 510, 6, 27], [-40, 530, 10, 27], [-200, 430, 8, 27], [-340, 330, 3, 28], [-520, 290, 0, 28], [-620, 160, 0, 28], [-540, 30, 0, 29], [-380, -10, 0, 30],
    ],
    desvios: [
      { nome: 'Ravina', de: 3, ate: 8, pontos: [[520, -50, 6, 19], [650, -20, 3, 18], [760, 30, 1, 18], [830, 125, -1, 20]] },
      { nome: 'Tronco Oco', de: 11, ate: 16, pontos: [[190, 380, 2, 19], [60, 330, 4, 18], [-90, 260, 5, 18], [-240, 215, 3, 18], [-390, 235, 1, 19]] },
    ],
    abismos: [{ fita: 1, em: 250, comprido: 40 }], rios: [{ fita: 0, de: 1800, ate: 2070, y: -4, tipo: 'agua' }],
  },
  {
    id: 'fundo', nome: 'Mar de Baixo', bioma: 'caverna', resumo: '3 voltas', fechada: true, voltas: 3,
    pontos: [
      [-180, 0, 0, 31], [0, 0, 0, 31], [190, 0, 0, 30], [370, 50, -3, 29], [480, 180, -6, 30], [500, 360, -6, 32],
      [430, 530, -6, 32], [270, 640, -6, 31], [80, 630, -2, 28], [-70, 530, 4, 27], [-220, 430, 8, 27], [-400, 440, 6, 28],
      [-560, 520, 2, 29], [-740, 470, 0, 30], [-810, 310, 0, 30], [-740, 150, 0, 30], [-570, 90, 2, 28], [-390, 40, 2, 29],
    ],
    desvios: [
      { nome: 'Garganta de Fogo', de: 3, ate: 9, pontos: [[415, 160, -4, 19], [370, 280, -5, 19], [280, 380, -5, 19], [160, 450, -2, 18], [40, 490, 1, 19]] },
      { nome: 'Fenda Cega', de: 10, ate: 16, pontos: [[-330, 340, 7, 19], [-440, 280, 5, 18], [-560, 250, 3, 18], [-630, 180, 2, 19]] },
    ],
    abismos: [{ fita: 2, em: 130, comprido: 40 }],
    rios: [{ fita: 0, de: 750, ate: 1230, y: -6, tipo: 'agua' }, { fita: 0, de: 2060, ate: 2420, y: 0, tipo: 'lava' }, { fita: 1, de: 200, ate: 360, y: -5, tipo: 'lava' }],
  },
];
// O mundo aberto. Tudo em metros; `gira` em radianos. Quem lê isto é arena.js.
export const ARENA = {
  id: 'ilha', nome: 'Ilha do Entulho', bioma: 'arena', arena: true, resumo: 'sem pista, vale tudo', fechada: false, voltas: 1,
  ceu: 122, // até onde dá para subir
  duracao: 240, meta: 15, // segundos de partida e abates para vencer antes
  mar: { y: 0, costa: 318, fim: 430 },
  vulcao: { x: 175, z: -165, raio: 135, boca: 24, alto: 48, lava: 40, rio: [[175, -190], [205, -250], [250, -300], [300, -350]] },
  montanha: {
    picos: [{ x: -185, z: -170, raio: 66, alto: 62 }, { x: -120, z: -215, raio: 48, alto: 46 }, { x: -240, z: -105, raio: 44, alto: 40 }],
    saloes: [{ x: -180, z: -165, raio: 30 }],
    tuneis: [{ meia: 11, pontos: [[-90, -130], [-140, -150], [-180, -165], [-215, -215], [-235, -250]] }, { meia: 11, pontos: [[-195, -60], [-200, -110], [-180, -165], [-130, -200], [-90, -265]] }],
  },
  morros: [{ x: 40, z: -60, rx: 46, alto: 9 }, { x: -70, z: 60, rx: 52, rz: 34, alto: 11 }, { x: 210, z: 60, rx: 44, alto: 8 }, { x: -250, z: 90, rx: 40, alto: 10 }],
  // monte de pano: `peca` diz que roupa é
  roupas: [
    { peca: 'camiseta', x: 60, z: 175, gira: 0.4, meioComp: 34, meioLarg: 26, alto: 9 }, { peca: 'calca', x: -40, z: 215, gira: -0.5, meioComp: 44, meioLarg: 15, alto: 7 },
    { peca: 'meia', x: 145, z: 140, gira: 1.2, meioComp: 26, meioLarg: 9, alto: 7 }, { peca: 'cueca', x: -20, z: 120, gira: 0.1, meioComp: 22, meioLarg: 17, alto: 6 },
  ],
  // `varal`: pano pendurado, passa por baixo; `tenis`, `lata`, `navio`, `costela`: ver cenário
  obstaculos: [
    { tipo: 'mastro', x: 20, z: 262, raio: 2.2, y1: 34 }, { tipo: 'mastro', x: 140, z: 232, raio: 2.2, y1: 34 },
    { tipo: 'varal', x: 52, z: 254, gira: -0.245, meioComp: 13, meioLarg: 0.8, y0: 7.5, y1: 27 }, { tipo: 'varal', x: 88, z: 245, gira: -0.245, meioComp: 12, meioLarg: 0.8, y0: 6.5, y1: 27 }, { tipo: 'varal', x: 118, z: 237.5, gira: -0.245, meioComp: 9, meioLarg: 0.8, y0: 8, y1: 27 },
    { tipo: 'tenis', x: -165, z: 160, gira: 0.7, meioComp: 17, meioLarg: 7, y1: 12 },
    { tipo: 'lata', x: 0, z: 0, raio: 7, y1: 22 }, { tipo: 'lata', x: 34, z: 26, raio: 5, y1: 13 }, { tipo: 'sofa', x: -38, z: -22, gira: 0.5, meioComp: 13, meioLarg: 5.5, y1: 8 },
    { tipo: 'navio', x: 255, z: 0, gira: 1.3, meioComp: 34, meioLarg: 8, y1: 15 },
    ...[0, 1, 2, 3, 4].flatMap((i) => [-1, 1].map((s) => ({ tipo: 'costela', x: -262 + i * 17 + s * 4, z: 5 - i * 3 + s * 13, gira: s, raio: 1.5, y1: 15 }))),
    { tipo: 'controle', x: 110, z: 50, gira: -0.6, meioComp: 11, meioLarg: 4, y1: 3.6 },
  ],
  espalhar: [
    { tipo: 'cacto', quantos: 16, x: -190, z: 150, raio: 95, de: 1.1, ate: 1.7, alto: 11 }, { tipo: 'sucata', quantos: 12, x: 20, z: 10, raio: 95, de: 2.4, ate: 4, alto: 7 },
    { tipo: 'barril', quantos: 14, x: 0, z: 0, raio: 260, de: 1.2, ate: 1.21, alto: 2 }, { tipo: 'pedra', quantos: 14, x: 60, z: -40, raio: 230, de: 2, ate: 4.4, alto: 6 },
  ],
  caixas: [[0, 40], [60, -10], [-60, 0], [-100, 110], [130, 95], [200, 115], [-20, 170], [60, 215], [-230, 40], [-150, -20], [40, -130], [120, -60], [260, -70], [-180, -140], [-300, 170], [0, 330], [330, 60], [-40, -330]],
  baus: [[-180, -165], [175, -128], [0, 78], [226, 42], [-230, 9], [88, 262], [-360, -40], [200, 330]],
  bausNoAr: [[12, 30, 46], [-185, -170, 104], [175, -165, 72], [250, 30, 38], [-70, 190, 54], [-255, 60, 62]], // x, z e a altura: prêmio de quem voa alto
  turbos: [[-95, -128, 3.5], [-196, -66, -1.57], [100, -110, -0.6], [150, -40, -1.2], [0, -100, 1.57], [-120, 40, 0], [70, 110, 1.2], [230, -40, 1.4]],
  pulos: [[20, -40], [-90, 20], [95, 200], [-10, 250], [180, 20], [-200, 230], [250, 120], [90, -180]],
  oficinas: [[-70, -60, 0.8], [165, 190, 0.3], [-120, 235, 1.2], [60, -260, 0]],
  nascer: [[0, -200], [280, -60], [230, 200], [60, 290], [-120, 275], [-280, 150], [-290, 40], [-60, -120], [120, 10], [-130, 90], [20, 110], [-30, -290]],
};
PISTAS.push(ARENA);
export const pistaPorId = (id) => PISTAS.find((p) => p.id === id);
