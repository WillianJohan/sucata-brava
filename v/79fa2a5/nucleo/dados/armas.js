// Armas (vão em qualquer encaixe) e perks (um por vez). Números de tiro; como cada um funciona está em combate.js.
// `aviso`: segundos entre apertar e o estrago começar, para quem está na mira poder sair.
// `elem`: o que ela traz de fábrica (ELEMENTOS). Arma nova entra no FIM da lista: a rede manda a posição.
export const ARMAS = [
  { id: 'metralhadora', nome: 'Matraca', resumo: 'Rajada longa de bala barulhenta', recarga: 2.4, alcance: 140, cone: 0.24, tiros: 14, cada: 0.065, dano: 4.5, rapidez: 170, vida: 0.95, impulso: 0.8, tamanho: 2.1 },
  { id: 'laser', nome: 'Maçarico', resumo: 'Feixe contínuo que corta e põe fogo', elem: 'fogo', recarga: 5.5, alcance: 110, cone: 0.3, aviso: 0.35, dura: 1, dano: 48, giro: 0.32, impulso: 0 },
  { id: 'plasma', nome: 'Cuspe Ácido', resumo: 'Bola de gosma que derrete a chapa', elem: 'acido', recarga: 4, alcance: 120, cone: 0.3, dano: 38, area: 20, raio: 6, rapidez: 95, vida: 1.7, impulso: 6, tamanho: 2.6 },
  { id: 'misseis', nome: 'Trio Fogueteiro', resumo: 'Três foguetes; curva fechada despista', recarga: 9, alcance: 180, cone: 0.45, aviso: 0.5, tiros: 3, cada: 0.18, dano: 20, rapidez: 45, vida: 4.2, impulso: 7, tamanho: 2.6 },
  { id: 'canhao', nome: 'Fura-Fila', resumo: 'Carrega e atravessa dois de longe', recarga: 7, alcance: 220, cone: 0.2, aviso: 0.8, trava: 0.3, dano: 46, segundo: 28, giro: 0.6, impulso: 14 },
  { id: 'morteiro', nome: 'Chuva de Bigorna', resumo: 'Três bombas caem no caminho do outro', recarga: 7, alcance: 130, cone: 0.5, aviso: 1.1, tiros: 3, dano: 30, raio: 7, impulso: 0 },
  { id: 'arpao', nome: 'Arpão', resumo: 'Fisga e rouba a velocidade do outro', recarga: 7, alcance: 85, cone: 0.28, dano: 22, rapidez: 130, vida: 0.75, impulso: 2, tamanho: 2.5 },
  { id: 'pulso', nome: 'Choque de Gerador', resumo: 'Descarga curta que apaga os motores', elem: 'choque', recarga: 9, alcance: 34, cone: 0.6, aviso: 0.35, dano: 14, impulso: 0 },
  { id: 'serra', nome: 'Cospe-Serra', resumo: 'Discos que quicam na parede e voltam', recarga: 4.2, alcance: 120, cone: 0.35, tiros: 3, cada: 0.16, dano: 17, rapidez: 88, vida: 2.6, impulso: 3, tamanho: 2.7, quica: 4 },
  { id: 'galinha', nome: 'Galinha Brava', resumo: 'Galinha de corda que persegue e explode', recarga: 8, alcance: 170, cone: 0.7, dano: 44, rapidez: 30, vida: 6, impulso: 9, tamanho: 2.8, raio: 5.5 },
  { id: 'geladeira', nome: 'Geladeira', resumo: 'Bafo de gelo de perto: o outro trava', elem: 'gelo', recarga: 3.6, alcance: 48, cone: 0.42, estilhas: 7, dano: 6, rapidez: 120, vida: 0.42, impulso: 1, tamanho: 2.4 },
  { id: 'ralo', nome: 'Ralo do Espaço', resumo: 'Abre um buraco que suga todo mundo e estoura', recarga: 10, alcance: 130, cone: 0.35, dano: 34, rapidez: 70, vida: 1.2, impulso: 0, tamanho: 3, raio: 24 },
];
export const armaPorId = (id) => ARMAS.find((a) => a.id === id);
// tudo o que voa, com o que só bicho atira
export const TIROS = [...ARMAS, { id: 'cuspe', nome: 'Cuspe', tamanho: 2.6, raio: 4, impulso: 5 }];
export const tiroPorId = (id) => TIROS.find((a) => a.id === id);

// O que a arma deixa em quem acerta. `dura` em segundos.
export const ELEMENTOS = {
  fogo: { nome: 'Fogo', cor: '#ff7a1a', dura: 2.6 }, // casco queimando
  choque: { nome: 'Choque', cor: '#4fd8ff', dura: 0.5 }, // salta para quem está perto
  acido: { nome: 'Ácido', cor: '#9be22d', dura: 4 }, // chapa mole: todo dano dói mais
  gelo: { nome: 'Gelo', cor: '#bfeaff', dura: 1.4 }, // motor e leme lentos
};
export const NOMES_ELEMENTO = ['', ...Object.keys(ELEMENTOS)];
// Quanto mais rara, mais forte e mais rápida. A lendária ainda atira em dobro.
export const RARIDADES = [
  { nome: 'Comum', cor: '#e4e0d4', dano: 1, recarga: 1 },
  { nome: 'Incomum', cor: '#57d94c', dano: 1.12, recarga: 0.94 },
  { nome: 'Rara', cor: '#3f8dff', dano: 1.25, recarga: 0.88 },
  { nome: 'Épica', cor: '#b65cff', dano: 1.4, recarga: 0.82 },
  { nome: 'Lendária', cor: '#ff9d1c', dano: 1.55, recarga: 0.75 },
];

// `frente` e `atras`: chance na caixa para quem lidera e para quem está em último (o meio mistura os dois)
export const PERKS = [
  { id: 'nitro', nome: 'Nitro', resumo: 'Um empurrão de velocidade', frente: 0.5, atras: 5 },
  { id: 'bomba', nome: 'Mina', resumo: 'Fica no chão para quem vem atrás', frente: 4, atras: 0.7 },
  { id: 'oleo', nome: 'Óleo', resumo: 'Poça que faz escorregar', frente: 4, atras: 0.5 },
  { id: 'escudo', nome: 'Escudo', resumo: 'Segura tudo por 3 segundos', frente: 3, atras: 1.5 },
  { id: 'onda', nome: 'Onda', resumo: 'Empurra todo mundo em volta', frente: 0.7, atras: 2.5 },
  { id: 'solda', nome: 'Solda', resumo: 'Refaz a nave na hora', frente: 1.5, atras: 2.5 },
];
export const perkPorId = (id) => PERKS.find((p) => p.id === id);
