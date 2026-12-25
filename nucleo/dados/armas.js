// Armas (vão em qualquer encaixe) e perks (um por vez). Números de tiro; como cada um funciona está em combate.js.
export const ARMAS = [
  { id: 'rebitadora', nome: 'Rebitadora', icone: '🔩', resumo: 'Rajada de rebites de longe', recarga: 2.6, alcance: 130, cone: 0.24, tiros: 8, cada: 0.09, dano: 6.5, rapidez: 150, vida: 0.95, impulso: 1.2 },
  { id: 'bacamarte', nome: 'Bacamarte', icone: '💥', resumo: 'Chumbo de perto que joga longe', recarga: 3.6, alcance: 46, cone: 0.34, dano: 8.5, rapidez: 130, vida: 0.36, impulso: 5 },
  { id: 'arpao', nome: 'Arpão', icone: '🪝', resumo: 'Fisga e rouba a velocidade do outro', recarga: 7, alcance: 75, cone: 0.26, dano: 12, rapidez: 130, vida: 0.7, impulso: 2 },
  { id: 'missil', nome: 'Míssil', icone: '🚀', resumo: 'Persegue o alvo; dá para despistar', recarga: 10, alcance: 170, cone: 0.45, dano: 40, rapidez: 42, vida: 4.5, impulso: 12 },
  { id: 'serra', nome: 'Serra', icone: '⚙️', resumo: 'Quica nas paredes e arranca asa', recarga: 6, alcance: 80, cone: 0.3, dano: 44, rapidez: 60, vida: 4, impulso: 5 },
  { id: 'arco', nome: 'Arco', icone: '⚡', resumo: 'Raio que enfraquece os motores', recarga: 9, alcance: 58, cone: 0.42, dano: 9, impulso: 0 },
];
export const armaPorId = (id) => ARMAS.find((a) => a.id === id);

// `frente` e `atras`: chance na caixa para quem lidera e para quem está em último (o meio mistura os dois)
export const PERKS = [
  { id: 'nitro', nome: 'Nitro', icone: '🔥', resumo: 'Um empurrão de velocidade', frente: 0.5, atras: 5 },
  { id: 'bomba', nome: 'Bomba', icone: '💣', resumo: 'Fica no chão para quem vem atrás', frente: 4, atras: 0.7 },
  { id: 'oleo', nome: 'Óleo', icone: '🛢️', resumo: 'Poça que faz escorregar', frente: 4, atras: 0.5 },
  { id: 'escudo', nome: 'Escudo', icone: '🛡️', resumo: 'Segura tudo por 3 segundos', frente: 3, atras: 1.5 },
  { id: 'pulso', nome: 'Pulso', icone: '🧲', resumo: 'Empurra todo mundo em volta', frente: 0.7, atras: 2.5 },
  { id: 'solda', nome: 'Solda', icone: '🔧', resumo: 'Conserta a nave na hora', frente: 1.5, atras: 2.5 },
];
export const perkPorId = (id) => PERKS.find((p) => p.id === id);
