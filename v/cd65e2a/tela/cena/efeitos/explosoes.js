// Explosões em camadas: clarão, bola de fogo que vira fumaça, onda, faíscas, poeira do chão e brasas que demoram.
import { THREE } from '../base.js';
import { rgb } from './particulas.js';
import { T } from './tipos.js';

const az = (n) => (Math.random() - 0.5) * 2 * n;
export const PO = { deserto: rgb('#ffffff'), floresta: rgb('#8a7c64'), caverna: rgb('#6a6c70') };
const AZUL = rgb('#2a6cff', 0.6), LILAS = rgb('#6a8aff', 0.8), BRASA = rgb('#ffd8b0');
const o = new THREE.Object3D();

export function criarExplosoes(c) {
  const { P, marcas } = c;
  const cascas = [], fogos = [];
  const esfera = () => {
    const u = Math.random() * 2 - 1, g = Math.random() * 6.283, s = Math.sqrt(1 - u * u);
    return [s * Math.cos(g), u, s * Math.sin(g)];
  };
  const onda = (x, y, z, raio, vx = 0, vz = 0, quente = 1, vida = 0.35, forca = 1) => { if (cascas.length >= 12) cascas.shift(); cascas.push({ x, y, z, vx, vz, raio, quente, vida, forca, idade: 0 }); };

  // poeira levantada em roda quando a coisa acontece perto do chão
  function doChao(x, z, chao, raio, n) {
    const cor = PO[c.bioma];
    for (let i = 0; i < n; i++) {
      const g = i / n * 6.283 + az(0.4), v = raio * (1.6 + Math.random() * 1.4);
      P.tinge(P.solta(T.areia, x + Math.cos(g), chao + 0.4, z + Math.sin(g), Math.cos(g) * v, Math.random() * 2, Math.sin(g) * v, raio / 7, 0.9), cor);
    }
    for (let i = 0; i < n * 0.6; i++) P.tinge(P.solta(T.detrito, x + az(raio * 0.3), chao + 0.6, z + az(raio * 0.3), az(raio * 1.2), 4 + Math.random() * raio * 1.6, az(raio * 1.2), raio / 7), cor);
  }

  // estilo: '', 'plasma', 'nave', 'bomba'
  function explosao(x, y, z, raio, vx = 0, vz = 0, estilo = '') {
    const q = [0.45, 0.75, 1][c.nivel], k = raio / 6, plasma = estilo === 'plasma', nave = estilo === 'nave';
    const chao = c.pista ? c.pista.superficie(x, z) : y - 3;
    const liq = c.pista?.liquidoEm(x, z) ?? 0;
    const cl = P.solta(T.clarao, x, y + 0.5, z, vx, 0, vz, raio * (nave ? 1.8 : 1.35));
    const h = P.solta(T.halo, x, y + 0.5, z, vx, 0, vz, raio * (nave ? 3.4 : 2.4), 0.55);
    if (plasma) { P.tinge(cl, AZUL); P.tinge(h, LILAS); }
    P.tinge(P.solta(T.onda, x, y + 0.5, z, vx, 0, vz, raio / (nave ? 4.5 : 6), 0.8), plasma ? AZUL : BRASA);
    for (let i = 0, n = Math.round((nave ? 22 : 5 + raio * 0.9) * q); i < n; i++) {
      const [a, b, d] = esfera(), v = raio * (0.5 + Math.random() * (nave ? 2.4 : 1.6));
      if (plasma) P.solta(i % 2 ? T.plasmaGas : T.plasmaRastro, x + a, y + b, z + d, vx + a * v * 1.6, b * v, vz + d * v * 1.6, k * 2.4, 1, 1.4);
      else P.solta(T.bolaFogo, x + a * k, y + Math.abs(b) * k, z + d * k, vx * 0.7 + a * v, Math.abs(b) * v * 0.7 + 1, vz * 0.7 + d * v, k * (nave ? 1.9 : 1.35), 1, nave ? 1.5 : 1);
    }
    if (!plasma) {
      for (let i = 0, n = Math.round((4 + raio) * q); i < n; i++) { const [a, b, d] = esfera(); P.solta(T.fogoVivo, x + a, y + b, z + d, vx * 0.8 + a * raio * 1.3, b * raio, vz * 0.8 + d * raio * 1.3, k * 2.6); }
      for (let i = 0, n = Math.round((nave ? 9 : 4) * q); i < n; i++) P.solta(i % 2 ? T.fumoNegro : T.fumoCinza, x + az(raio * 0.25), y + 0.5 + i * 0.3, z + az(raio * 0.25), vx * 0.25 + az(3), 2 + Math.random() * 5, vz * 0.25 + az(3), k * (nave ? 1.9 : 1.3), 0.85, nave ? 1.8 : 1.2);
    }
    for (let i = 0, n = Math.round((nave ? 46 : 12 + raio * 2) * q); i < n; i++) {
      const [a, b, d] = esfera(), v = 10 + Math.random() * raio * 4.5;
      P.solta(plasma ? T.faiscaAzul : T.faisca, x, y + 0.4, z, vx * 0.8 + a * v, Math.abs(b) * v * 0.9, vz * 0.8 + d * v, 2.1, 1, nave ? 1.8 : 1.2);
    }
    if (!plasma) {
      for (let i = 0, n = Math.round((nave ? 20 : 8) * q); i < n; i++) P.solta(T.brasa, x, y + 0.6, z, vx * 0.5 + az(raio * 2), 3 + Math.random() * raio * 1.8, vz * 0.5 + az(raio * 2), 1.3, 1, nave ? 1.6 : 1);
      for (let i = 0, n = Math.round((nave ? 16 : 6) * q); i < n; i++) P.solta(T.estilhaco, x, y + 0.5, z, vx * 0.6 + az(raio * 2.4), 5 + Math.random() * raio * 2, vz * 0.6 + az(raio * 2.4), nave ? 1.3 : 1);
    }
    if (y - chao < raio) {
      if (liq === 1) for (let i = 0; i < 26 * q; i++) P.solta(i % 3 ? T.spray : T.bruma, x + az(raio * 0.4), chao + 0.3, z + az(raio * 0.4), az(raio * 1.4), 5 + Math.random() * raio * 2, az(raio * 1.4), k * 2);
      else if (!liq) {
        doChao(x, z, chao, raio, Math.round((nave ? 14 : 8) * q));
        marcas.por(0, x, z, raio * (nave ? 0.95 : 0.7), estilo === 'bomba' ? 20 : 14);
        marcas.por(3, x, z, raio * 2.2, 0.45);
      }
    }
    if (estilo === 'bomba') fogo(x, chao + 0.3, z, 3.5, 'fumo', 1.6);
    c.luz(x, y + 1.5, z, plasma ? '#5aa0ff' : '#ff9440', raio * (nave ? 160 : 100), nave ? 0.7 : 0.4);
    c.tremor(x, z, nave ? 1.2 : raio / 8, 70);
  }

  // fogo ou fumaça que continua saindo de um lugar
  function fogo(x, y, z, dura, tipo = 'oleo', raio = 2) { if (fogos.length >= 10) fogos.shift(); fogos.push({ x, y, z, dura, tipo, raio, idade: 0, conta: 0 }); }

  return {
    explosao, fogo, onda,
    atualizar(dt) {
      for (let i = fogos.length - 1; i >= 0; i--) {
        const f = fogos[i];
        if ((f.idade += dt) > f.dura || c.longe(f.x, f.z) > 200) { fogos.splice(i, 1); continue; }
        const resto = 1 - f.idade / f.dura;
        for (f.conta += dt * [8, 14, 20][c.nivel]; f.conta >= 1; f.conta--) {
          const x = f.x + az(f.raio * 0.6), z = f.z + az(f.raio * 0.6);
          if (f.tipo === 'oleo') {
            P.solta(T.chamaOleo, x, f.y + 0.5, z, az(1), 3 + Math.random() * 4, az(1), f.raio * 0.7, resto);
            if (Math.random() < 0.6) P.solta(T.fumoNegro, x, f.y + 3, z, az(1.5), 5 + Math.random() * 3, az(1.5), f.raio * 0.55, resto + 0.2, 1.3);
            if (Math.random() < 0.2) P.solta(T.brasa, x, f.y + 1, z, az(4), 4 + Math.random() * 6, az(4));
          } else if (Math.random() < 0.6) P.solta(T.fumoCinza, x, f.y, z, az(1), 2.5 + Math.random() * 2, az(1), f.raio * 0.6, resto * 0.8, 1.4);
        }
        if (f.tipo === 'oleo') P.imediato(f.x, f.y + 1, f.z, f.raio * 5, 14, [0.5, 0.18, 0.04], resto * (0.8 + 0.2 * Math.sin(f.idade * 23)));
      }
      for (let i = cascas.length - 1; i >= 0; i--) {
        const w = cascas[i];
        if ((w.idade += dt) > w.vida) { cascas.splice(i, 1); continue; }
        const a = w.idade / w.vida, r = w.raio * (0.15 + 0.85 * (1 - (1 - a) ** 3));
        o.position.set(w.x += w.vx * dt, w.y, w.z += w.vz * dt); o.scale.setScalar(r); o.updateMatrix();
        c.cascas.por(o.matrix, 1, w.forca * (1 - a) ** 2, w.quente);
      }
    },
    limpar() { cascas.length = fogos.length = 0; },
  };
}
