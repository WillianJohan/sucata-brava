// O ar de cada bioma em volta da câmera: areia correndo no vento, esporos e folhas, pó, gotas e brasas.
import { T } from './tipos.js';
import { rgb } from './particulas.js';

const az = (n) => (Math.random() - 0.5) * 2 * n;
const FOLHAS = [rgb('#ffffff'), rgb('#d8a850'), rgb('#789860')];

export function criarAmbiente(c) {
  const { P } = c;
  let a = 0, b = 0, d = 0;
  return {
    atualizar(dt, camera, frente, vel) {
      const { pista, nivel } = c;
      if (!pista || !nivel) return;
      const q = nivel === 2 ? 1 : 0.55, corre = Math.hypot(vel.x, vel.z);
      // nasce à frente, onde a câmera ainda vai passar
      const perto = () => {
        const s = 6 + Math.random() * (25 + corre * 0.8), l = az(24);
        const x = camera.position.x + frente.x * s - frente.z * l, z = camera.position.z + frente.z * s + frente.x * l;
        return [x, pista.superficie(x, z), z];
      };
      if (c.bioma === 'deserto') {
        for (a += dt * 12 * q; a >= 1; a--) { const [x, y, z] = perto(); P.solta(T.areiaVento, x, y + 0.4 + Math.random(), z, 8, 0, az(2)); }
        for (b += dt * 30 * q; b >= 1; b--) { const [x, y, z] = perto(); P.solta(T.cisco, x, y + 0.3 + Math.random() ** 2 * 6, z, 5, az(0.5), az(1.5)); }
      } else if (c.bioma === 'floresta') {
        for (a += dt * 36 * q; a >= 1; a--) { const [x, y, z] = perto(); P.solta(T.esporo, x, y + 0.5 + Math.random() * 9, z, az(0.6), az(0.4), az(0.6)); }
        for (b += dt * 2 * q; b >= 1; b--) {
          const [x, y, z] = perto();
          for (let i = 0; i < 5; i++) P.tinge(P.solta(T.folhaCai, x + az(3), y + 5 + Math.random() * 8, z + az(3), 1 + az(2), -1, az(2)), FOLHAS[i % 3]);
        }
      } else {
        for (a += dt * 30 * q; a >= 1; a--) { const [x, y, z] = perto(); P.solta(T.poeiraCaverna, x, y + 0.5 + Math.random() * 9, z, az(0.4), az(0.4), az(0.4)); }
        for (b += dt * 9 * q; b >= 1; b--) { const [x, y, z] = perto(); P.solta(T.pingo, x, y + 4 + Math.random() * 9, z, 0, -3, 0); }
        for (d += dt * 50 * q; d >= 1; d--) { const [x, y, z] = perto(); if (pista.liquidoEm(x, z) === 2) P.solta(T.brasaAr, x, y + 0.3, z, az(1.5), 1 + Math.random() * 3, az(1.5)); }
      }
    },
  };
}
