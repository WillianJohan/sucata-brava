// Explosões de gibi: estrela, anel, bolotas de fogo, fumaça roxa que sobe depois, riscos, estilhaços e a marca no
// chão. Também os cacos sólidos que voam e o fogo que fica.
import { CEL } from './atlas.js';
import { T, TINTAS, rgb } from './bolotas.js';
import { MARCA } from './chao.js';

const az = (n) => (Math.random() - 0.5) * 2 * n;
export const PO = { deserto: TINTAS.areia, floresta: TINTAS.mata, caverna: TINTAS.pedra, arena: TINTAS.areia };
export const ELEM = { fogo: TINTAS.brasa, choque: TINTAS.raio, acido: TINTAS.verde, gelo: TINTAS.gelo };
const FUMO_ELEM = { acido: TINTAS.mata, gelo: TINTAS.fumoClaro, choque: TINTAS.pedra };
const CACOS = 48, S = 13;
export const TOM = { papaferro: [rgb('#c8552a'), rgb('#6a6880'), rgb('#f0a020')], invasor: [rgb('#ff3cb4'), rgb('#3ce0ff'), rgb('#ffe23c'), rgb('#7cf03c')], metal: [rgb('#8a8ea0'), rgb('#4a4658'), rgb('#c8552a')] };

export function criarExplosoes(c) {
  const { P, marcas, corpos } = c;
  // x y z, velocidade, idade, vida, tamanho, giro
  const F = new Float32Array(CACOS * S), tons = new Array(CACOS);
  let vez = 0;
  const fogos = Array.from({ length: 8 }, () => ({ vivo: false, x: 0, y: 0, z: 0, dura: 0, idade: 0, raio: 1, conta: 0 }));
  let proximo = 0;

  // pedaços de verdade (cubos), com peso e quique
  function cacos(x, y, z, n, forca, tons_, tam, vx = 0, vz = 0) {
    for (let e = 0; e < n; e++) {
      const i = vez = (vez + 1) % CACOS, k = i * S;
      F[k] = x + az(0.6); F[k + 1] = y + az(0.6); F[k + 2] = z + az(0.6);
      F[k + 3] = vx + az(forca); F[k + 4] = forca * (0.4 + Math.random()); F[k + 5] = vz + az(forca);
      F[k + 6] = 0; F[k + 7] = 0.9 + Math.random() * 0.8; F[k + 8] = tam * (0.6 + Math.random() * 0.7); F[k + 9] = Math.random() * 6;
      tons[i] = tons_[e % tons_.length];
    }
  }

  function explosao(x, y, z, raio, vx = 0, vz = 0, elem = '', nave = false) {
    const q = [0.55, 0.8, 1][c.nivel], k = raio / 4.8;
    const chao = c.pista ? c.pista.superficie(x, z, y) : y - 3, liq = c.pista?.liquidoEm(x, z) ?? 0;
    const cor = ELEM[elem] && elem !== 'fogo' ? ELEM[elem] : null;
    P.solta(T.estouro, x, y + 0.4, z, vx, 0, vz, k * (nave ? 2.1 : 1.6), cor);
    // perto do chão quem marca o choque é o anel deitado
    if (y - chao >= raio) P.solta(T.choque, x, y + 0.4, z, vx * 0.5, 0, vz * 0.5, k * (nave ? 1.2 : 0.9), cor);
    // miolo grande e gomos em volta, cada um nascendo um instante depois
    P.solta(T.fogo, x, y + raio * 0.2, z, vx * 0.5, 1, vz * 0.5, k * (nave ? 1.7 : 1.45), cor);
    for (let i = 0, n = Math.round((nave ? 7 : 5) * q); i < n; i++) {
      const g = i / n * 6.283 + az(0.4), v = raio * (1.6 + Math.random());
      P.solta(i % 3 ? T.fogo : T.lingua, x + Math.cos(g) * k, y + az(k), z + Math.sin(g) * k, vx * 0.6 + Math.cos(g) * v, Math.random() * v * 0.7, vz * 0.6 + Math.sin(g) * v, k * (0.75 + Math.random() * 0.35), cor, 0.02 + i * 0.012);
    }
    for (let i = 0, n = Math.round((nave ? 7 : 4) * q); i < n; i++) {
      P.solta(T.fumo, x + az(raio * 0.35), y + raio * 0.2 + i * raio * 0.08, z + az(raio * 0.35), vx * 0.2 + az(raio * 0.5), 1 + Math.random() * 3, vz * 0.2 + az(raio * 0.5), k * (nave ? 1.05 : 0.85), FUMO_ELEM[elem] ?? null, 0.14 + i * 0.05);
    }
    for (let i = 0, n = Math.round((nave ? 12 : 7) * q); i < n; i++) {
      const g = Math.random() * 6.283, v = 14 + Math.random() * raio * 4;
      P.solta(T.faisca, x, y + 0.4, z, vx * 0.8 + Math.cos(g) * v, Math.random() * v * 0.9, vz * 0.8 + Math.sin(g) * v, 1.3, cor);
    }
    for (let i = 0, n = Math.round((nave ? 9 : 3) * q); i < n; i++) P.solta(T.lasca, x, y + 0.5, z, vx * 0.6 + az(raio * 2.2), 4 + Math.random() * raio * 2, vz * 0.6 + az(raio * 2.2), nave ? 1.3 : 1);
    if (nave) cacos(x, y, z, Math.round(10 * q), 11, TOM.metal, 0.55, vx * 0.6, vz * 0.6);
    if (y - chao < raio) {
      if (liq === 1) for (let i = 0; i < 16 * q; i++) P.solta(T.agua, x + az(raio * 0.3), chao + 0.3, z + az(raio * 0.3), az(raio), 6 + Math.random() * raio * 1.6, az(raio), k * 1.6);
      else if (!liq) {
        for (let i = 0, n = Math.round(7 * q); i < n; i++) {
          const g = i / n * 6.283, v = raio * 2.6;
          P.solta(T.poeira, x + Math.cos(g) * raio * 0.4, chao + 0.6, z + Math.sin(g) * raio * 0.4, Math.cos(g) * v, 0.6, Math.sin(g) * v, k * 0.9, PO[c.bioma]);
        }
        marcas.por(MARCA.anel, x, z, raio * 1.4, 0.4);
        marcas.por(elem === 'acido' ? MARCA.acido : elem === 'gelo' ? MARCA.gelo : MARCA.queimado, x, z, raio * (nave ? 0.85 : 0.65), 9);
      }
    }
    c.tremor(x, z, nave ? 1.2 : raio / 8, 70);
  }

  // fogo e fumaça que continuam saindo de um lugar
  function fogo(x, y, z, dura, raio = 2) {
    const f = fogos[proximo = (proximo + 1) % fogos.length];
    f.vivo = true; f.x = x; f.y = y; f.z = z; f.dura = dura; f.raio = raio; f.idade = f.conta = 0;
  }

  return {
    explosao, fogo, cacos,
    atualizar(dt, t) {
      for (const f of fogos) {
        if (!f.vivo) continue;
        if ((f.idade += dt) > f.dura || c.longe(f.x, f.z) > 180) { f.vivo = false; continue; }
        const resto = 1 - f.idade / f.dura;
        for (let i = 0; i < 3; i++) {
          const g = i * 2.1, pulo = Math.floor(t * 12 + i * 3) % 3;
          P.grande(CEL.fogo, f.x + Math.cos(g) * f.raio * 0.6, f.y + 0.7 + pulo * 0.15, f.z + Math.sin(g) * f.raio * 0.6, f.raio * (0.55 + pulo * 0.14) * (0.4 + resto * 0.6), pulo ? TINTAS.brasa : TINTAS.fogo, pulo * 0.9 + i);
        }
        for (f.conta += dt * [2.5, 4, 5][c.nivel]; f.conta >= 1; f.conta--) P.solta(T.fumo, f.x + az(1), f.y + f.raio, f.z + az(1), az(1), 3, az(1), f.raio * 0.3);
      }
      for (let i = 0; i < CACOS; i++) {
        const k = i * S;
        if (!tons[i]) continue;
        if ((F[k + 6] += dt) > F[k + 7]) { tons[i] = null; continue; }
        F[k + 4] -= 26 * dt;
        F[k] += F[k + 3] * dt; F[k + 1] += F[k + 4] * dt; F[k + 2] += F[k + 5] * dt;
        const chao = c.pista ? c.pista.superficie(F[k], F[k + 2], F[k + 1]) + 0.2 : -1e4;
        if (F[k + 1] < chao && F[k + 4] < 0) { F[k + 1] = chao; F[k + 4] *= -0.45; F[k + 3] *= 0.65; F[k + 5] *= 0.65; }
        const giro = F[k + 9] + F[k + 6] * 9, some = Math.min(1, (F[k + 7] - F[k + 6]) * 4);
        corpos.por('bloco', F[k], F[k + 1], F[k + 2], Math.cos(giro), 0.4, Math.sin(giro), giro, F[k + 8] * some, tons[i]);
      }
    },
    limpar() { tons.fill(null); for (const f of fogos) f.vivo = false; },
  };
}
