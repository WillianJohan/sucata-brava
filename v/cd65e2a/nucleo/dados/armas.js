// Armas (vão em qualquer encaixe) e perks (um por vez). Números de tiro; como cada um funciona está em combate.js.
// `aviso`: segundos entre apertar e o estrago começar, para quem está na mira poder sair.
export const ARMAS = [
  { id: 'metralhadora', nome: 'Metralhadora', resumo: 'Rajada longa de balas traçantes', recarga: 2.4, alcance: 140, cone: 0.24, tiros: 14, cada: 0.065, dano: 4.5, rapidez: 170, vida: 0.95, impulso: 0.8, tamanho: 2.1 },
  { id: 'laser', nome: 'Laser', resumo: 'Feixe contínuo que corta chapa', recarga: 5.5, alcance: 110, cone: 0.3, aviso: 0.35, dura: 1, dano: 48, giro: 0.32, impulso: 0 },
  { id: 'plasma', nome: 'Plasma', resumo: 'Bola quente que estoura em volta', recarga: 4, alcance: 120, cone: 0.3, dano: 38, area: 20, raio: 6, rapidez: 95, vida: 1.7, impulso: 6, tamanho: 2.6 },
  { id: 'misseis', nome: 'Salva de mísseis', resumo: 'Três de uma vez; curva fechada despista', recarga: 9, alcance: 180, cone: 0.45, aviso: 0.5, tiros: 3, cada: 0.18, dano: 20, rapidez: 45, vida: 4.2, impulso: 7, tamanho: 2.6 },
  { id: 'canhao', nome: 'Canhão magnético', resumo: 'Carrega e atravessa dois de longe', recarga: 7, alcance: 220, cone: 0.2, aviso: 0.8, trava: 0.3, dano: 46, segundo: 28, giro: 0.6, impulso: 14 },
  { id: 'morteiro', nome: 'Morteiro', resumo: 'Três bombas caem no caminho do outro', recarga: 7, alcance: 130, cone: 0.5, aviso: 1.1, tiros: 3, dano: 30, raio: 7, impulso: 0 },
  { id: 'arpao', nome: 'Arpão', resumo: 'Fisga e rouba a velocidade do outro', recarga: 7, alcance: 85, cone: 0.28, dano: 22, rapidez: 130, vida: 0.75, impulso: 2, tamanho: 2.5 },
  { id: 'pulso', nome: 'Pulso elétrico', resumo: 'Descarga curta que apaga os motores', recarga: 9, alcance: 34, cone: 0.6, aviso: 0.35, dano: 14, impulso: 0 },
];
export const armaPorId = (id) => ARMAS.find((a) => a.id === id);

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
