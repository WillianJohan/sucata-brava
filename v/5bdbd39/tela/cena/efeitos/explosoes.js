// Explosões em camadas: clarão, bola de fogo que vira fumaça, onda, faíscas, poeira do chão e brasas que demoram.
import { THREE } from '../base.js';
import { T } from './tipos.js';

const az = (n) => (Math.random() - 0.5) * 2 * n;
// multiplica a cor de areia: a terra da mata e a pedra da caverna são mais escuras e frias
export const PO = { deserto: [1, 1, 1], floresta: [0.45, 0.46, 0.42], caverna: [0.3, 0.36, 0.46] };
const o = new THREE.Object3D();

export function criarExplosoes(c) {
  const { P, marcas } = c;
  const cascas = [], fogos = [];
  const esfera = () => {
    const u = Math.random() * 2 - 1, g = Math.random() * 6.283, s = Math.sqrt(1 - u * u);
    return [s * Math.cos(g), u, s * Math.sin(g)];
  };
  const onda = (x, y, z, raio, vx = 0, vz = 0, quente = 1, vida = 0.35, forca = 1) => { if (cascas.length >= 12) cascas.shift(); cascas.push({ x, y, z, vx, vz, raio, quente, vida, forca, idade: 0 }); };

  // poeira varrida em anel quando a coisa acontece perto do chão
  function doChao(x, z, chao, raio, n) {
    const cor = PO[c.bioma];
    for (let i = 0; i < n; i++) {
      const g = i / n * 6.283 + az(0.25), v = raio * (3 + Math.random() * 1.6);
      P.tinge(P.solta(T.areia, x + Math.cos(g) * raio * 0.3, chao + 0.5, z + Math.sin(g) * raio * 0.3, Math.cos(g) * v, Math.random() * 1.2, Math.sin(g) * v, raio / 9, 0.85, 1.1), cor);
    }
    for (let i = 0; i < n * 0.6; i++) P.tinge(P.solta(T.detrito, x + az(raio * 0.3), chao + 0.6, z + az(raio * 0.3), az(raio * 1.2), 4 + Math.random() * raio * 1.6, az(raio * 1.2), raio / 7), cor);
  }

  // estilo: '', 'plasma', 'nave', 'bomba'. Em camadas: clarão, bola de fogo, estouros, fumaça preta que fica, choque, poeira, faíscas e brasa
  function explosao(x, y, z, raio, vx = 0, vz = 0, estilo = '') {
    const q = [0.45, 0.75, 1][c.nivel], k = raio / 6, plasma = estilo === 'plasma', nave = estilo === 'nave';
    const chao = c.pista ? c.pista.superficie(x, z) : y - 3;
    const liq = c.pista?.liquidoEm(x, z) ?? 0;
    P.solta(plasma ? T.lampejo : T.clarao, x, y + 0.5, z, vx, 0, vz, raio * (nave ? 1.2 : 0.9));
    P.solta(T.choque, x, y + 0.5, z, vx * 0.5, 0, vz * 0.5, k * (nave ? 1.3 : 1));
    if (plasma) {
      for (let i = 0, n = Math.round(12 * q); i < n; i++) { const [a, b, d] = esfera(), v = raio * (1 + Math.random() * 2); P.solta(i % 2 ? T.plasmaGas : T.plasmaRastro, x + a, y + b, z + d, vx + a * v, b * v, vz + d * v, k * 2.2, 1, 1.3); }
    } else {
      // a bola principal e os gomos que saltam dela
      for (let i = 0, n = nave ? 3 : 2; i < n; i++) P.solta(T.explosao, x + (i ? az(raio * 0.35) : 0), y + raio * 0.3 + (i ? az(raio * 0.2) : 0), z + (i ? az(raio * 0.35) : 0), vx * 0.55 + (i ? az(raio) : 0), 1.5, vz * 0.55 + (i ? az(raio) : 0), k * (i ? 1.45 : 1.9), 1, nave ? 1.15 : 1);
      for (let i = 0, n = Math.round((nave ? 8 : 4) * q); i < n; i++) { const [a, b, d] = esfera(), v = raio * (0.9 + Math.random() * 1.4); P.solta(T.estouro, x + a * k, y + Math.abs(b) * k, z + d * k, vx * 0.65 + a * v, Math.abs(b) * v * 0.6 + 1, vz * 0.65 + d * v, k * (nave ? 1.3 : 1), 1, nave ? 1.3 : 1); }
      for (let i = 0, n = Math.round((nave ? 6 : 3) * q); i < n; i++) P.solta(T.fumoAlto, x + az(raio * 0.3), y + raio * 0.2 + i * raio * 0.2, z + az(raio * 0.3), vx * 0.15 + az(2.5), 2 + Math.random() * 4, vz * 0.15 + az(2.5), k * (nave ? 1.2 : 0.85), 1, nave ? 1.3 : 0.9);
    }
    for (let i = 0, n = Math.round((nave ? 70 : 18 + raio * 3) * q); i < n; i++) {
      const [a, b, d] = esfera(), v = 12 + Math.random() * raio * 5;
      P.solta(plasma ? T.faiscaAzul : T.faisca, x, y + 0.4, z, vx * 0.8 + a * v, Math.abs(b) * v * 0.9, vz * 0.8 + d * v, 1.6, 1, 0.5 + Math.random() * (nave ? 2 : 1.3));
    }
    if (!plasma) {
      for (let i = 0, n = Math.round((nave ? 24 : 9) * q); i < n; i++) P.solta(T.brasa, x, y + 0.6, z, vx * 0.5 + az(raio * 2), 3 + Math.random() * raio * 1.8, vz * 0.5 + az(raio * 2), 1.3, 1, nave ? 1.6 : 1);
      for (let i = 0, n = Math.round((nave ? 9 : 3) * q); i < n; i++) P.solta(T.pedacoBrasa, x, y + 0.5, z, vx * 0.6 + az(raio * 2.2), 5 + Math.random() * raio * 1.8, vz * 0.6 + az(raio * 2.2), nave ? 1.2 : 0.85, 1, nave ? 1.3 : 1);
      for (let i = 0, n = Math.round((nave ? 14 : 5) * q); i < n; i++) P.solta(T.estilhaco, x, y + 0.5, z, vx * 0.6 + az(raio * 2.4), 5 + Math.random() * raio * 2, vz * 0.6 + az(raio * 2.4), nave ? 1.3 : 1);
    }
    if (y - chao < raio) {
      if (liq === 1) for (let i = 0; i < 26 * q; i++) P.solta(i % 3 ? T.spray : T.bruma, x + az(raio * 0.4), chao + 0.3, z + az(raio * 0.4), az(raio * 1.4), 5 + Math.random() * raio * 2, az(raio * 1.4), k * 2);
      else if (!liq) {
        doChao(x, z, chao, raio, Math.round((nave ? 14 : 9) * q));
        marcas.por(0, x, z, raio * (nave ? 0.95 : 0.7), estilo === 'bomba' ? 20 : 14);
      }
    }
    if (estilo === 'bomba') fogo(x, chao + 0.3, z, 3.5, 'fumo', 1.6);
    c.luz(x, y + 1.5, z, plasma ? '#5aa0ff' : '#ff8a3a', raio * (nave ? 180 : 120), nave ? 0.9 : 0.55);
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
        for (f.conta += dt * [5, 8, 11][c.nivel]; f.conta >= 1; f.conta--) {
          const x = f.x + az(f.raio * 0.7), z = f.z + az(f.raio * 0.7);
          if (f.tipo === 'oleo') {
            P.solta(T.labareda, x, f.y + 0.1, z, 0, 0.4, 0, f.raio * (0.35 + 0.4 * resto), 1);
            if (Math.random() < 0.6) P.solta(T.fumoNegro, x, f.y + f.raio, z, az(1), 3.5 + Math.random() * 2.5, az(1), f.raio * 0.5, 0.4 + resto * 0.6, 1.5);
            if (Math.random() < 0.25) P.solta(T.brasa, x, f.y + 1, z, az(3), 3 + Math.random() * 5, az(3));
          } else if (Math.random() < 0.7) P.solta(T.fumoCinza, x, f.y, z, az(1), 2.5 + Math.random() * 2, az(1), f.raio * 0.6, resto * 0.8, 1.6);
        }
        if (f.tipo === 'oleo') {
          P.calor(f.x, f.y + f.raio * 1.6, f.z, f.raio * 2.6, 0.006, 0, i * 2.3);
          if (i === 0) c.luz(f.x, f.y + 1.5, f.z, '#ff7a28', 60 * f.raio * resto * (0.75 + 0.25 * Math.sin(f.idade * 23) * Math.sin(f.idade * 9)), 0.08);
        }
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
