// As naves. Eixos do corpo: x para a frente, y para cima, z para a direita (E = esquerda = z negativo).
// `pecas` são o que pode cair: posição, massa e vida. `encaixes` dizem onde a arma vai, para onde aponta e em que peça
// ela está presa (a peça cai, a arma vai junto).
const pecas = ({ asa = 2.1, motorX = -1.9, motorZ = 0.95, vida = 1, massa = 1, asaX = -0.3 }) => ({
  asaE: { x: asaX, y: 0, z: -asa, massa: 0.9 * massa, vida: 46 * vida },
  asaD: { x: asaX, y: 0, z: asa, massa: 0.9 * massa, vida: 46 * vida },
  motorE: { x: motorX, y: 0.3, z: -motorZ, massa: 1.3 * massa, vida: 56 * vida },
  motorD: { x: motorX, y: 0.3, z: motorZ, massa: 1.3 * massa, vida: 56 * vida },
  bico: { x: 2.6, y: 0, z: 0, massa: 0.7 * massa, vida: 50 * vida },
  cauda: { x: -2.7, y: 0.7, z: 0, massa: 0.5 * massa, vida: 40 * vida },
});
// A pintura que se escolhe na oficina. A rede manda a posição: cor nova entra no fim
export const CORES = ['#f5252f', '#00bfe8', '#ffc800', '#4fd414', '#e32ec4', '#2f62ff', '#fff0c4', '#0fd29a', '#ff7a14', '#8a3df0', '#ff8fb8', '#4a4658'];

export const PECAS = ['asaE', 'asaD', 'motorE', 'motorD', 'bico', 'cauda'];
export const NOME_PECA = { asaE: 'Asa esquerda', asaD: 'Asa direita', motorE: 'Motor esquerdo', motorD: 'Motor direito', bico: 'Bico', cauda: 'Cauda' };
export const EFEITO_PECA = {
  asaE: 'tomba e puxa para a esquerda', asaD: 'tomba e puxa para a direita', motorE: 'mais lenta, puxa para a esquerda',
  motorD: 'mais lenta, puxa para a direita', bico: 'vira menos', cauda: 'o rabo balança',
};
const ENCAIXE = {
  asaE: { nome: 'Asa esquerda', peca: 'asaE', dir: 'frente', recarga: 0.8, x: 0.6, y: 0.35, z: -1.9 },
  asaD: { nome: 'Asa direita', peca: 'asaD', dir: 'frente', recarga: 0.8, x: 0.6, y: 0.35, z: 1.9 },
  bico: { nome: 'Bico', peca: 'bico', dir: 'frente', recarga: 1, x: 2.4, y: 0.45, z: 0 },
  torre: { nome: 'Torre', peca: null, dir: 'torre', recarga: 1.1, x: -0.4, y: 1.15, z: 0 },
  cauda: { nome: 'Cauda', peca: 'cauda', dir: 'tras', recarga: 0.9, x: -2.9, y: 0.8, z: 0 },
};
export const MIRA = { frente: 'atira para a frente', tras: 'atira para trás', torre: 'gira para o alvo, dano menor' };

const nave = (d) => ({ ...d, encaixes: d.encaixes.map((e) => ({ id: e, ...ENCAIXE[e], ...d.ajuste?.[e] })) });
export const NAVES = [
  nave({ id: 'caranguejo', nome: 'Caranguejo', resumo: 'Faz de tudo. Armas nas asas recarregam rápido.', cor: '#e2572b', vmax: 71, arranque: 30, giro: 1.28, casco: 105, massa: 4, pecas: pecas({}), encaixes: ['asaE', 'asaD'], armas: ['metralhadora', 'misseis'] }),
  nave({ id: 'agulha', nome: 'Agulha', resumo: 'Corre muito, aguenta pouco. Atira para trás.', cor: '#e8b32c', vmax: 72.5, arranque: 32, giro: 1.2, casco: 80, massa: 3, pecas: pecas({ vida: 0.78, massa: 0.8, asa: 1.7, motorZ: 0.7 }), encaixes: ['bico', 'cauda'], armas: ['canhao', 'morteiro'] }),
  nave({ id: 'bigorna', nome: 'Bigorna', resumo: 'Tanque com turbina. Empurra todo mundo.', cor: '#5d7f8c', vmax: 68.5, arranque: 27, giro: 1.14, casco: 150, massa: 6.5, pecas: pecas({ vida: 1.45, massa: 1.6, asa: 2.2, motorZ: 1.15 }), encaixes: ['bico', 'torre'], armas: ['plasma', 'metralhadora'] }),
  nave({ id: 'vespa', nome: 'Vespa', resumo: 'Vira num palmo. Boa nos atalhos.', cor: '#58a644', vmax: 72.4, arranque: 34, giro: 1.55, casco: 85, massa: 2.8, pecas: pecas({ vida: 0.85, massa: 0.75, asa: 1.8, motorZ: 0.75 }), encaixes: ['bico', 'torre'], armas: ['pulso', 'laser'] }),
  nave({ id: 'gemea', nome: 'Gêmea', resumo: 'Dois motorzões e uma cabine a reboque. A mais rápida; sem um motor, sofre.', cor: '#a5509c', vmax: 73.4, arranque: 28, giro: 1.12, casco: 90, massa: 3.4, pecas: pecas({ vida: 0.95, massa: 1.1, motorX: 2.6, motorZ: 1.75, asa: 1.6, asaX: -2 }), encaixes: ['asaE', 'cauda'], ajuste: { asaE: { nome: 'Cabine', x: -0.6, z: -1.2 } }, armas: ['laser', 'arpao'] }),
];
// o bico da Gêmea é a trave entre os motores
export const navePorId = (id) => NAVES.find((n) => n.id === id);
