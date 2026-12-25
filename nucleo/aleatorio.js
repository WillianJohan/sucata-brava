// Sorteio com semente: a mesma semente dá a mesma corrida.
export function criarSorteio(semente) {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const canto = (x, z) => { let h = Math.imul(x, 374761393) + Math.imul(z, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// ruído suave de 0 a 1, igual em qualquer aparelho
export function ruido(x, z) {
  const i = Math.floor(x), k = Math.floor(z);
  let u = x - i, v = z - k;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return (canto(i, k) * (1 - u) + canto(i + 1, k) * u) * (1 - v) + (canto(i, k + 1) * (1 - u) + canto(i + 1, k + 1) * u) * v;
}
