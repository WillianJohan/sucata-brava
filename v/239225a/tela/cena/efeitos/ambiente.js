// Um pouco de ar em volta da câmera: ciscos no deserto e na ilha, folhas na mata, brasas na caverna.
import { T, TINTAS } from './bolotas.js';

const az = (n) => (Math.random() - 0.5) * 2 * n;

export function criarAmbiente(c) {
  const { P } = c;
  let conta = 0;
  return {
    atualizar(dt, camera, frente, vel) {
      const { pista, nivel, bioma } = c;
      if (!pista || !nivel) return;
      const taxa = bioma === 'floresta' ? 2.5 : bioma === 'caverna' ? 5 : bioma === 'arena' ? 2 : 6;
      for (conta += dt * taxa * (nivel === 2 ? 1.6 : 1); conta >= 1; conta--) {
        // nasce à frente, onde a câmera ainda vai passar
        const s = 8 + Math.random() * (22 + Math.hypot(vel.x, vel.z) * 0.6), l = az(18);
        const x = camera.position.x + frente.x * s - frente.z * l, z = camera.position.z + frente.z * s + frente.x * l, y = pista.superficie(x, z);
        if (bioma === 'floresta') P.solta(T.folha, x, y + 3 + Math.random() * 6, z, 2 + az(2), 1, az(2), 1, Math.random() < 0.5 ? TINTAS.folha : null);
        else if (bioma === 'caverna') P.solta(T.brasinha, x, y + 0.5 + Math.random() * 4, z, az(1), 1 + Math.random() * 2, az(1), 0.6);
        else P.solta(T.cisco, x, y + 0.3 + Math.random() ** 2 * 4, z, 8, az(0.5), az(2), 1, bioma === 'arena' ? TINTAS.branco : null);
      }
    },
  };
}
