// O que cada nave deixa no ar: a poeira no chão que ela sobrevoa, o fogo dos motores, o dano, o escudo e o que o
// elemento deixou nela.
import { PECAS } from '../../../nucleo/dados/naves.js';
import { THREE } from '../base.js';
import { CEL } from './atlas.js';
import { T, TINTAS } from './bolotas.js';
import { PO } from './explosoes.js';

const az = (n) => (Math.random() - 0.5) * 2 * n;
const sorte = (n) => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s) - 0.5; };
const q = new THREE.Vector3(), q2 = new THREE.Vector3(), BOCAS = new Map();

// sem o modelo dizer onde saem os motores, sai atrás das peças deles
function bocasDe(dados) {
  let b = BOCAS.get(dados.id);
  if (!b) BOCAS.set(dados.id, (b = [dados.pecas.motorE, dados.pecas.motorD].map((p) => ({ x: p.x - (dados.id === 'gemea' ? 2 : 1.35), y: p.y, z: p.z }))));
  return b;
}

export function criarRastros(c) {
  const { P, fitas } = c;
  const estados = new Map();
  const estado = (id) => { let s = estados.get(id); if (!s) estados.set(id, (s = { anda: Math.random(), fumo: 0, coto: 0, bateu: 0, solda: 0 })); return s; };

  // `pos` + eixos do modelo desenhado (ou os da física) para levar um ponto do corpo ao mundo
  function local(j, x, y, z, s = q) {
    const g = c.modelos?.get(j.id)?.grupo;
    if (g) return s.set(x, y, z).applyQuaternion(g.quaternion).add(g.position);
    const { f, u, r } = j.eixos;
    return s.set(j.x + (j.erroX ?? 0) + f[0] * x + u[0] * y + r[0] * z, j.y + f[1] * x + u[1] * y + r[1] * z, j.z + (j.erroZ ?? 0) + f[2] * x + u[2] * y + r[2] * z);
  }

  function esteira(j, s, x, y, z, dt, eu, dc) {
    const { pista, nivel } = c;
    const v = Math.hypot(j.vx, j.vz);
    const h = y - pista.superficie(x, z, y), liq = pista.liquidoEm(x, z);
    const k = Math.min(1, Math.max(0, (8.6 - h) / 6)) * Math.min(1, Math.max(0, (v - 12) / 45));
    if (k < 0.15 || dc > 110) return;
    s.anda += v * dt / ([9, 6, 4.5][nivel] * (dc > 45 ? 2 : 1));
    if (s.anda < 1) return;
    s.anda %= 1;
    const dx = j.vx / (v || 1), dz = j.vz / (v || 1), lado = (s.par = -(s.par || 1));
    const px = x - dx * 3.4 - dz * lado * 1.5, pz = z - dz * 3.4 + dx * lado * 1.5, chao = pista.superficie(px, pz, y);
    const fx = j.vx * 0.3 - dz * lado * (3 + Math.random() * 4), fz = j.vz * 0.3 + dx * lado * (3 + Math.random() * 4);
    // a própria poeira é menor, para quem joga continuar vendo
    const tam = (0.55 + k * 0.5) * (eu ? 0.5 : 1);
    if (liq === 1) {
      P.solta(T.fumoClaro, px, chao + 0.3, pz, fx, 1.5, fz, tam, TINTAS.agua);
      for (let i = 0; i < 2; i++) P.solta(T.agua, px, chao + 0.4, pz, fx + az(4), 5 + Math.random() * 6 * k, fz + az(4), tam);
    } else if (liq === 2) {
      P.solta(T.lingua, px, chao + 0.4, pz, fx, 2, fz, tam * 0.7);
      P.solta(T.brasinha, px, chao + 0.4, pz, fx + az(5), 4 + Math.random() * 7, fz + az(5));
    } else {
      P.solta(T.poeira, px, chao + 0.5, pz, fx, 1 + Math.random() * 2, fz, tam, PO[c.bioma]);
      if (c.bioma === 'floresta' && Math.random() < 0.6) P.solta(T.folha, px, chao + 0.6, pz, fx + az(3), 4 + Math.random() * 4, fz + az(3));
    }
  }

  function motores(j, s, modelo, t, dt, dc) {
    const bocas = modelo?.bocas ?? bocasDe(j.dados), turbo = j.turbo > 0, { f } = j.eixos;
    for (let i = 0; i < bocas.length; i++) {
      const b = bocas[i];
      const vivo = b.z < -0.1 ? j.vida[2] > 0 : b.z > 0.1 ? j.vida[3] > 0 : j.vida[2] > 0 || j.vida[3] > 0;
      const p = local(j, b.x, b.y, b.z), { x, y, z } = p;
      if (!vivo) {
        // motor arrancado: fogo e fumaça sem parar
        if (dc < 140) for (s.coto += dt * [6, 9, 13][c.nivel]; s.coto >= 1; s.coto--) {
          P.solta(T.chamaNave, x, y, z, j.vx * 0.9 + az(1), 1, j.vz * 0.9 + az(1), 0.8);
          if (Math.random() < 0.5) P.solta(T.fumoClaro, x - f[0], y + 0.3, z - f[2], j.vx * 0.65 + az(1), 2, j.vz * 0.65 + az(1), 0.6, TINTAS.fumo);
        }
        continue;
      }
      if (dc > 140) continue;
      const pulo = Math.floor(t * 18) + i * 3 + j.id;
      // apagado pelo pulso: engasga
      if (j.fraca > 0 && pulo % 3) continue;
      const treme = 0.85 + (pulo % 2) * 0.3, l = (turbo ? 2.6 : 1.15) * treme * (j.fraca > 0 ? 0.4 : 1);
      const ex = -f[0] * l, ey = -f[1] * l, ez = -f[2] * l;
      P.miudo(CEL.chama, x, y, z, turbo ? 0.85 : 0.62, turbo ? TINTAS.brasa : TINTAS.azul, 0, 0, ex, ey, ez);
      P.miudo(CEL.chama, x, y, z, turbo ? 0.48 : 0.34, turbo ? TINTAS.ouro : TINTAS.branco, 0, 0.1, ex * 0.55, ey * 0.55, ez * 0.55);
    }
  }

  function avaria(j, s, dt, dc, t) {
    if (dc > 130) return;
    const frac = j.casco / j.dados.casco;
    if (frac < 0.55) {
      s.fumo += dt * (2 + (0.55 - frac) * [8, 11, 14][c.nivel]);
      if (s.fumo >= 1) {
        s.fumo %= 1;
        const p = local(j, -0.8 + az(0.8), 0.7, az(0.6));
        P.solta(T.fumo, p.x, p.y, p.z, j.vx * 0.6 + az(1.5), 2 + Math.random(), j.vz * 0.6 + az(1.5), frac < 0.3 ? 0.42 : 0.3, frac < 0.3 ? null : TINTAS.fumoClaro);
      }
      // quase morta: fogo por um rombo atrás da cabine
      if (frac < 0.3) { const p = local(j, -0.9, 0.85, 0.2), pulo = Math.floor(t * 14) % 3; P.miudo(CEL.fogo, p.x, p.y, p.z, 0.85 + pulo * 0.18, pulo ? TINTAS.brasa : TINTAS.fogo, pulo * 1.7, 0.5); }
    }
    for (let i = 0; i < PECAS.length; i++) {
      const d = j.dados.pecas[PECAS[i]], parte = j.vida[i] / d.vida;
      if (parte >= 0.4 || Math.random() > dt * (parte > 0 ? 2.5 : 1.2)) continue;
      const p = local(j, d.x * 0.8, d.y + 0.3, d.z * 0.7);
      P.solta(T.zap, p.x, p.y, p.z, j.vx, 1, j.vz, 0.7, TINTAS.ouro);
      for (let e = 0; e < 3; e++) P.solta(T.faisca, p.x, p.y, p.z, j.vx * 0.85 + az(5), 1 + Math.random() * 5, j.vz * 0.85 + az(5), 0.8);
    }
  }

  // fogo, ácido e gelo que ainda estão agindo: desenhos presos à lataria, trocando aos pulos
  function elementos(j, t) {
    const pulo = Math.floor(t * 12);
    if (j.fogo > 0) for (let i = 0; i < 4; i++) {
      const fase = (pulo + i) % 3, p = local(j, 1.4 - i * 1.1, 0.7 + fase * 0.18, (i % 2 ? 1 : -1) * (0.4 + i * 0.2));
      P.miudo(CEL.fogo, p.x, p.y, p.z, 0.95 + fase * 0.28, fase ? TINTAS.brasa : TINTAS.fogo, sorte(pulo + i) * 2, 0.8);
    }
    if (j.acido > 0) for (let i = 0; i < 4; i++) {
      const u = (t * 1.6 + i * 0.27) % 1, p = local(j, sorte(i * 7 + j.id) * 3, 0.8 - u * 1.4, sorte(i * 3 + j.id) * 2.6);
      P.miudo(u < 0.4 ? CEL.bolha : CEL.gota, p.x, p.y, p.z, 0.75 * (1 - u * 0.5), TINTAS.verde, u < 0.4 ? 0 : 1.571, 0.9);
    }
    if (j.frio > 0) for (let i = 0; i < 5; i++) {
      const p = local(j, sorte(i * 11 + j.id) * 3.4, 0.6 + sorte(i) * 0.5, (i % 2 ? 1 : -1) * (0.5 + Math.abs(sorte(i * 5)) * 1.6));
      P.miudo(CEL.cristal, p.x, p.y, p.z, 0.85 + 0.3 * Math.abs(sorte(i + 2)), TINTAS.gelo, sorte(i * 13) * 2.2, 0.9);
      if (i === 0 && pulo % 2) P.miudo(CEL.brilho, p.x, p.y + 0.4, p.z, 0.8, TINTAS.branco, 0, 1);
    }
  }

  return {
    local,
    // o escudo engrossa onde apanhou
    bateu(id) { estado(id).bateu = 1; },
    soldar(id) { estado(id).solda = 0.8; },
    atualizar(m, dt, t) {
      const { camera } = c.palco, e = camera.matrixWorld.elements;
      for (const j of m.naves) {
        if (j.estado !== 'voando') continue;
        const s = estado(j.id), modelo = c.modelos?.get(j.id);
        const g = modelo?.grupo.position;
        const x = g ? g.x : j.x + (j.erroX ?? 0), y = g ? g.y : j.y, z = g ? g.z : j.z + (j.erroZ ?? 0);
        const dc = c.longe(x, z);
        if (dc > 220) continue;
        // o rastro de quem ficou bem para trás ninguém vê
        const atras = (x - camera.position.x) * -e[8] + (z - camera.position.z) * -e[10] < -25;
        if (c.pista && !atras) esteira(j, s, x, y, z, dt, j === c.eu, dc);
        motores(j, s, modelo, t, dt, dc);
        avaria(j, s, dt, dc, t);
        if (dc < 120) elementos(j, t);
        // riscos nas pontas das asas em curva forte
        const v = Math.hypot(j.vx, j.vz);
        if (Math.abs(j.leme) > 0.6 && v > 35 && dc < 70) for (let i = 0; i < 2; i++) {
          if (j.vida[i] <= 0) continue;
          const d = j.dados.pecas[PECAS[i]], p = local(j, d.x - 0.4, 0.1, d.z * 1.5);
          fitas.trecho(p.x - j.vx * 0.07, p.y, p.z - j.vz * 0.07, p.x, p.y, p.z, 0.02, 0.14, TINTAS.branco, 0.05);
        }
        if (j.fraca > 0 && dc < 90) {
          const pulo = Math.floor(t * 14) + j.id;
          for (let i = 0; i < 2; i++) {
            const p = local(j, sorte(pulo + i) * 4, sorte(pulo + i + 3) * 1.6 + 0.3, sorte(pulo + i + 7) * 3.4);
            P.miudo(CEL.zap, p.x, p.y, p.z, 0.9, TINTAS.raio, sorte(pulo + i) * 3, 0.9);
          }
        }
        if (j.escorrega > 0 && Math.random() < dt * 20) P.solta(T.gota, x + az(2), y - 0.5, z + az(2), j.vx * 0.6 + az(5), 3, j.vz * 0.6 + az(5), 1, TINTAS.oleo);
        if (s.solda > 0) {
          s.solda -= dt;
          const p = local(j, az(2.5), 0.7, az(1.8)), sx = p.x, sy = p.y, sz = p.z;
          P.miudo(CEL.brilho, sx, sy, sz, 0.8 + Math.random(), TINTAS.verdeSolda, az(1), 0.8);
          P.solta(T.faisca, sx, sy, sz, j.vx * 0.92 + az(4), 1 + Math.random() * 4, j.vz * 0.92 + az(4), 0.9, TINTAS.verdeSolda);
        }
        s.bateu = Math.max(0, s.bateu - dt * 3.5);
        if (j.escudo > 0 && (j.escudo > 0.7 || Math.floor(t * 9) % 2)) {
          P.miudo(CEL.escudo, x, y + 0.2, z, 5.6 + s.bateu * 1.2 + 0.25 * (Math.floor(t * 8) % 2), s.bateu > 0.3 ? TINTAS.ouro : TINTAS.azul, Math.floor(t * 7) * 0.5, 1);
        }
        // o ponto da asa arrancada solta fumaça fina
        for (let i = 0; i < 2; i++) if (j.vida[i] <= 0 && dc < 80 && Math.random() < dt * 4) {
          const d = j.dados.pecas[PECAS[i]], p = local(j, d.x, d.y, d.z * 0.7, q2);
          P.solta(T.fumoClaro, p.x, p.y, p.z, j.vx * 0.6, 1.5, j.vz * 0.6, 0.45);
        }
      }
    },
    limpar() { estados.clear(); },
  };
}
