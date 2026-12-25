// O que cada nave deixa no ar: a esteira no chão que ela sobrevoa, o fogo dos motores, o vapor das asas, o dano e o escudo.
import { PECAS } from '../../../nucleo/dados/naves.js';
import { THREE } from '../base.js';
import { Q } from './atlas.js';
import { rgb } from './particulas.js';
import { T } from './tipos.js';

const az = (n) => (Math.random() - 0.5) * 2 * n;
const lim = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const NUCLEO = rgb('#dcecff', 3.5), DIAMANTE = rgb('#ffd8a8', 8), FALHA = rgb('#ff6a18', 6);
const VAPOR = [0.17, 0.19, 0.21], VAPOR_ESCURO = [0.09, 0.11, 0.13], ESTEIRA = [0.07, 0.09, 0.1], ELETRICO = [0.8, 2, 7], MATA = [rgb('#ffffff'), rgb('#e0b060'), rgb('#90a870')], PO_MATA = [0.55, 0.5, 0.4], PO_PEDRA = [0.6, 0.7, 0.9];
const q = new THREE.Vector3(), q2 = new THREE.Vector3(), pos = new THREE.Vector3(), m4 = new THREE.Matrix4(), escala = new THREE.Vector3(4.3, 2.1, 3.7), BOCAS = new Map();

// sem o modelo dizer onde saem os motores, sai atrás das peças deles
function bocasDe(dados) {
  let b = BOCAS.get(dados.id);
  if (!b) BOCAS.set(dados.id, (b = [dados.pecas.motorE, dados.pecas.motorD].map((p) => ({ x: p.x - (dados.id === 'gemea' ? 2 : 1.35), y: p.y, z: p.z }))));
  return b;
}

export function criarRastros(c) {
  const { P, fitas } = c;
  const estados = new Map();
  const estado = (id) => { let s = estados.get(id); if (!s) estados.set(id, (s = { anda: Math.random(), fumo: 0, asa: 0, coto: 0, bateu: 0 })); return s; };

  // `pos` + eixos do modelo desenhado (ou os da física) para levar um ponto do corpo ao mundo
  function local(j, x, y, z, s = q) {
    const g = c.modelos?.get(j.id)?.grupo;
    if (g) return s.set(x, y, z).applyQuaternion(g.quaternion).add(g.position);
    const { f, u, r } = j.eixos;
    return s.set(j.x + (j.erroX ?? 0) + f[0] * x + u[0] * y + r[0] * z, j.y + f[1] * x + u[1] * y + r[1] * z, j.z + (j.erroZ ?? 0) + f[2] * x + u[2] * y + r[2] * z);
  }

  function esteira(j, s, pos, dt, eu) {
    const { pista, nivel } = c;
    const v = Math.hypot(j.vx, j.vz);
    const chao = pista.superficie(pos.x, pos.z), h = pos.y - chao, liq = pista.liquidoEm(pos.x, pos.z);
    const baixo = lim((8.6 - h) / 6.6), k = baixo ** 0.8 * lim((v - 6) / 55) * (j.turbo > 0 ? 1.35 : 1);
    if (k < 0.03) return;
    // os dois riscos de espuma do V, presos à popa
    if (liq === 1) {
      const dx = j.vx / (v || 1), dz = j.vz / (v || 1), y = chao + 0.12, x = pos.x - dx * 2, z = pos.z - dz * 2;
      for (const l of [-1, 1]) {
        const mx = x - dx * 9 - dz * l * 4, mz = z - dz * 9 + dx * l * 4;
        fitas.trecho(x - dz * l, y, z + dx * l, mx, y, mz, 1, 3, ESTEIRA, k, k * 0.6);
        fitas.trecho(mx, y, mz, x - dx * 24 - dz * l * 10, y, z - dz * 24 + dx * l * 10, 3, 6, ESTEIRA, k * 0.6, 0);
      }
    }
    // longe, menos nuvens: o teto de partículas fica para o que está na cara
    const passo = [6.5, 3.4, 2.4][nivel] * (1 + Math.max(0, c.longe(pos.x, pos.z) - 45) / 70);
    s.anda += v * dt / passo;
    if (s.anda < 1) return;
    const n = Math.min(3, Math.floor(s.anda));
    s.anda %= 1;
    const dx = j.vx / (v || 1), dz = j.vz / (v || 1), rx = -dz, rz = dx;
    // a própria poeira é menor e mais rala, para quem joga continuar vendo
    const meu = eu ? 0.7 : 1, ralo = eu ? 0.55 : 1;
    for (let i = 0; i < n; i++) {
      const atras = 3 + i * passo / n * 1.6 + Math.random() * 1.5, lado = az(1.6);
      const x = pos.x - dx * atras + rx * lado, z = pos.z - dz * atras + rz * lado, y = pista.superficie(x, z);
      const fora = (lado > 0 ? 1 : -1) * (2 + Math.random() * 6), par = (s.par = !s.par);
      if (liq === 1) {
        // duas asas de água em V e a bruma no meio
        for (const l of [-1, 1]) {
          P.solta(T.spray, x + rx * l * 1.2, y + 0.2, z + rz * l * 1.2, j.vx * 0.3 + rx * l * (6 + az(3)), 3 + Math.random() * 6 * k, j.vz * 0.3 + rz * l * (6 + az(3)), (0.7 + k * 0.8) * meu, k * ralo + 0.2);
          P.solta(T.gotas, x + rx * l * 1.4, y + 0.3, z + rz * l * 1.4, j.vx * 0.4 + rx * l * (5 + az(3)), 4 + Math.random() * 5 * k, j.vz * 0.4 + rz * l * (5 + az(3)), meu, k);
          for (let e = 0; e < 2; e++) P.solta(T.espuma, x + rx * l * (1.6 + e) - dx * e * 1.7, y + 0.15, z + rz * l * (1.6 + e) - dz * e * 1.7, rx * l * (9 + az(3)), 0, rz * l * (9 + az(3)), meu, k);
        }
        P.solta(T.bruma, x, y + 0.6, z, j.vx * 0.2 + rx * fora * 0.4, 1 + Math.random() * 2, j.vz * 0.2 + rz * fora * 0.4, (0.7 + k * 0.5) * meu, k * ralo);
      } else if (liq === 2) {
        for (let e = 0; e < 4; e++) P.solta(T.brasa, x + az(2.5), y + 0.3, z + az(2.5), j.vx * 0.25 + az(6), 3 + Math.random() * 9 * k, j.vz * 0.25 + az(6), 1.8, k);
        if (par) P.solta(T.fumoNegro, x, y + 1, z, j.vx * 0.2 + rx * fora * 0.4, 3, j.vz * 0.2 + rz * fora * 0.4, 1.5 * meu, 0.22 * k * ralo, 0.7);
        if (par) P.solta(T.fogoVivo, x + az(1), y + 0.2, z + az(1), j.vx * 0.3, 2 + Math.random() * 3, j.vz * 0.3, 1.2 * meu, 0.7 * k * ralo);
        P.calor(x, y + 1.2, z, 3.5, 0.006 * k, 0, i * 2.7);
      } else if (c.bioma === 'deserto') {
        P.solta(T.areia, x, y + 1.2, z, j.vx * 0.3 + rx * fora, 2 + Math.random() ** 1.5 * 13 * k, j.vz * 0.3 + rz * fora, (0.6 + k * 0.65) * meu, lim(k * 1.35) * ralo);
        if (par) P.solta(T.areiaBaixa, x + rx * lado, y + 0.6, z + rz * lado, j.vx * 0.3 + rx * fora * 1.4, Math.random() * 1.5, j.vz * 0.3 + rz * fora * 1.4, (0.8 + k * 0.4) * meu, k * ralo);
        else if (nivel) P.solta(T.graos, x, y + 0.5, z, j.vx * 0.35 + rx * fora, 3 + Math.random() * 5 * k, j.vz * 0.35 + rz * fora, meu, k * ralo);
      } else if (c.bioma === 'floresta') {
        for (let e = 0; e < (nivel ? 2 : 1); e++) if (Math.random() < 0.8 * k) P.tinge(P.solta(T.folhaVoa, x + az(2), y + 0.4, z + az(2), j.vx * 0.3 + rx * fora, 3 + Math.random() * 6 * k, j.vz * 0.3 + rz * fora), MATA[(Math.random() * 3) | 0]);
        P.solta(T.nevoaMata, x, y + 0.8, z, j.vx * 0.15 + rx * fora * 0.5, 0.8, j.vz * 0.15 + rz * fora * 0.5, meu, k * ralo);
        if (Math.random() < 0.5) P.tinge(P.solta(T.poPista, x, y + 0.4, z, j.vx * 0.15 + rx * fora * 0.6, 1, j.vz * 0.15 + rz * fora * 0.6, meu, k * ralo), PO_MATA);
      } else {
        P.tinge(P.solta(T.poPista, x, y + 0.5, z, j.vx * 0.16 + rx * fora * 0.7, 0.5 + Math.random() * 1.6, j.vz * 0.16 + rz * fora * 0.7, (0.7 + k * 0.4) * meu, k * ralo), PO_PEDRA);
        if (nivel && Math.random() < 0.3) P.solta(T.estilhaco, x, y + 0.2, z, j.vx * 0.3 + rx * fora, 2 + Math.random() * 4, j.vz * 0.3 + rz * fora, 0.45);
      }
    }
  }

  function motores(j, s, modelo, t, dt, dc) {
    const bocas = modelo?.bocas ?? bocasDe(j.dados), turbo = j.turbo > 0, { f } = j.eixos;
    for (let i = 0; i < bocas.length; i++) {
      const b = bocas[i];
      const vivo = b.z < -0.1 ? j.vida[2] > 0 : b.z > 0.1 ? j.vida[3] > 0 : j.vida[2] > 0 || j.vida[3] > 0;
      const p = local(j, b.x, b.y, b.z), { x, y, z } = p;
      if (!vivo) {
        // motor arrancado: fogo e fumaça preta sem parar, e curto
        if (dc < 180) {
          for (s.coto += dt * [12, 22, 32][c.nivel]; s.coto >= 1; s.coto--) {
            P.solta(T.bolaFogo, x + az(0.2), y + az(0.2), z + az(0.2), j.vx * 0.9 + az(1), 0.6 + az(0.8), j.vz * 0.9 + az(1), 0.55, 1, 0.45);
            if (Math.random() < 0.7) P.solta(T.fumoMotor, x - f[0], y + 0.2, z - f[2], j.vx * 0.7 + az(1), 1 + az(1), j.vz * 0.7 + az(1));
          }
          if (Math.random() < dt * 18) P.solta(T.faisca, x, y, z, j.vx * 0.85 + az(5), az(5), j.vz * 0.85 + az(5), 0.8, 1, 0.6);
          if (i === 0 && j === c.eu) c.luz(x, y + 0.5, z, '#ff7020', 25 + Math.random() * 25, 0.07);
        }
        continue;
      }
      if (j.fraca > 0) {
        // apagado pelo pulso: engasga
        if (Math.random() < 0.65) continue;
        c.chamas.por(x, y, z, -f[0] * 0.8, -f[1] * 0.8, -f[2] * 0.8, 0.3, 0, 0.5, i * 7 + az(3));
        P.imediato(x, y, z, 0.5, Q.halo, FALHA, Math.random());
        if (Math.random() < dt * 20) P.solta(T.fumoMotor, x, y, z, j.vx * 0.5, 1, j.vz * 0.5, 0.6, 0.6, 0.5);
        continue;
      }
      const treme = 0.9 + Math.random() * 0.2, l = (turbo ? 3.2 : 1.7) * treme;
      const ex = -f[0] * l, ey = -f[1] * l, ez = -f[2] * l;
      // de perto o halo do bocal é pequeno: quem faz o brilho é a câmera
      P.imediato(x, y, z, turbo ? 0.48 : 0.36, Q.halo, NUCLEO, treme);
      if (dc > 160) continue;
      c.chamas.por(x, y, z, ex, ey, ez, turbo ? 0.44 : 0.34, turbo ? 1 : 0, dc > 90 ? 0.7 : 1, i * 7 + j.id * 3);
      // ar quente tremendo atrás
      if (c.nivel && dc < 70) {
        P.calor(x + ex * 0.7, y + ey * 0.7, z + ez * 0.7, turbo ? 1.7 : 1.15, turbo ? 0.006 : 0.0035, 0, i * 3 + j.id);
        if (turbo) P.calor(x + ex * 1.4, y + ey * 1.4, z + ez * 1.4, 2.6, 0.005, 0, i * 5 + j.id);
      }
    }
  }

  function avaria(j, s, dt, dc) {
    if (dc > 170) return;
    const frac = j.casco / j.dados.casco;
    if (frac < 0.6) {
      const f = lim((0.6 - frac) / 0.55);
      for (s.fumo += dt * (5 + f * [10, 20, 30][c.nivel]); s.fumo >= 1; s.fumo--) {
        const p = local(j, -0.8 + az(1), 0.6, az(0.7));
        P.solta(f > 0.55 ? T.fumoMotor : T.fumoCinza, p.x, p.y, p.z, j.vx * 0.6 + az(1.5), 1.5 + Math.random(), j.vz * 0.6 + az(1.5), 0.5 + f * 0.7, 0.35 + f * 0.6, 0.7);
      }
      if (frac < 0.3) {
        // quase morta: queima de verdade, por um rombo fixo atrás da cabine
        for (s.asa += dt * [10, 18, 26][c.nivel]; s.asa >= 1; s.asa--) {
          const p = local(j, -0.9 + az(0.35), 0.55, az(0.45));
          P.solta(T.fogoVivo, p.x, p.y, p.z, j.vx * 0.92 + az(0.6), 1.2 + Math.random(), j.vz * 0.92 + az(0.6), 0.85 + (0.3 - frac) * 1.5, 1, 1);
        }
        if (Math.random() < dt * 8) { const p = local(j, az(1.5), 0.6, az(0.9)); P.solta(T.faisca, p.x, p.y, p.z, j.vx * 0.8 + az(6), 3 + Math.random() * 6, j.vz * 0.8 + az(6)); }
        if (j === c.eu) { const p = local(j, -0.9, 1, 0); c.luz(p.x, p.y, p.z, '#ff7a28', 14 + Math.random() * 16, 0.07); }
      }
    }
    for (let i = 0; i < PECAS.length; i++) {
      const d = j.dados.pecas[PECAS[i]], parte = j.vida[i] / d.vida;
      if (parte >= 0.45 || Math.random() > dt * (parte > 0 ? 4.5 : 2)) continue;
      const p = local(j, d.x * 0.8, d.y + 0.2, d.z * 0.7);
      for (let e = 0; e < 4; e++) P.solta(T.faisca, p.x, p.y, p.z, j.vx * 0.85 + az(5), 1 + Math.random() * 5, j.vz * 0.85 + az(5), 0.8, 1, 0.7);
      P.imediato(p.x, p.y, p.z, 1.1, Q.halo, DIAMANTE, 0.8);
    }
  }

  return {
    local,
    // o escudo pisca mais forte onde apanhou
    bateu(id) { estado(id).bateu = 1; },
    atualizar(m, dt, t) {
      for (const j of m.naves) {
        if (j.estado !== 'voando') continue;
        const s = estado(j.id), modelo = c.modelos?.get(j.id);
        const g = modelo?.grupo.position;
        const x = g ? g.x : j.x + (j.erroX ?? 0), y = g ? g.y : j.y, z = g ? g.z : j.z + (j.erroZ ?? 0);
        const dc = c.longe(x, z);
        if (dc > 260) continue;
        pos.set(x, y, z);
        // a esteira de quem ficou bem para trás ninguém vê
        const { camera } = c.palco, atras = (x - camera.position.x) * -camera.matrixWorld.elements[8] + (z - camera.position.z) * -camera.matrixWorld.elements[10] < -25;
        if (c.pista && !atras) esteira(j, s, pos, dt, j === c.eu);
        motores(j, s, modelo, t, dt, dc);
        avaria(j, s, dt, dc);
        // vapor nas pontas das asas em curva forte
        const v = Math.hypot(j.vx, j.vz), curva = Math.abs(j.leme);
        if (curva > 0.55 && v > 35 && dc < 90) {
          const f = lim((curva - 0.5) * 2.2) * (0.85 + Math.random() * 0.3), VAP = c.bioma === 'caverna' ? VAPOR_ESCURO : VAPOR;
          for (let i = 0; i < 2; i++) {
            if (j.vida[i] <= 0) continue;
            const d = j.dados.pecas[PECAS[i]];
            const p = local(j, d.x - 0.4, 0.1, d.z * 1.45), ax = p.x, ay = p.y, az_ = p.z;
            fitas.trecho(ax, ay, az_, ax - j.vx * 0.035, ay, az_ - j.vz * 0.035, 0.1, 0.45, VAP, f, f * 0.45);
            fitas.trecho(ax - j.vx * 0.035, ay, az_ - j.vz * 0.035, ax - j.vx * 0.08, ay, az_ - j.vz * 0.08, 0.45, 0.9, VAP, f * 0.45, 0);
            if (Math.random() < dt * 14) P.solta(T.vapor, ax, ay, az_, j.vx * 0.3, 0, j.vz * 0.3, 1, f);
          }
        }
        if (j.fraca > 0 && dc < 100 && Math.random() < 0.7) {
          const p = local(j, az(2.6), az(0.8), az(2)), ax = p.x, ay = p.y, az_ = p.z, o = local(j, az(2.6), az(0.8), az(2), q2);
          const mx = (ax + o.x) / 2 + az(0.7), my = (ay + o.y) / 2 + az(0.7), mz = (az_ + o.z) / 2 + az(0.7);
          fitas.trecho(ax, ay, az_, mx, my, mz, 0.09, 0.09, ELETRICO, 1, 1, 0.7); fitas.trecho(mx, my, mz, o.x, o.y, o.z, 0.09, 0.05, ELETRICO, 1, 0.4, 0.7);
        }
        if (j.escorrega > 0 && Math.random() < dt * 30) P.solta(T.detrito, x + az(2), y - 0.5, z + az(2), j.vx * 0.6 + az(5), 2, j.vz * 0.6 + az(5), 0.25);
        s.bateu = Math.max(0, s.bateu - dt * 3.5);
        if (j.escudo > 0) {
          if (modelo) m4.compose(modelo.grupo.position, modelo.grupo.quaternion, escala); else m4.makeScale(escala.x, escala.y, escala.z).setPosition(x, y, z);
          const fim = j.escudo > 0.7 ? 1 : 0.3 + 0.7 * (Math.sin(t * 34) > 0);
          c.cascas.por(m4, 0, (0.75 + s.bateu * 0.5) * fim * (j === c.eu ? 0.7 : 1), s.bateu);
        }
      }
    },
    limpar() { estados.clear(); },
  };
}
