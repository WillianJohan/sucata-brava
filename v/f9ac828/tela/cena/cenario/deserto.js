// Cânion no fim da tarde: paredão em camadas, sucata nas beiras, balizas, costelas de bicho por cima da pista e cargueiros.
import { THREE, peca, caixa, tubo, juntar } from '../base.js';
import { aoLongo, ladeira, materialCor, porMonte, rocha, rumo } from './comum.js';
import { barra, trelica, no, local } from './pecas.js';
import { sucatas, cargueiro, casco, pilha } from './sucata.js';

export const CFG = {
  trilha: ['#dd9f61', '#f8cf94'], beira: '#c98a55', chao: '#e3a266', fundo: '#4a2a30', camadas: ['#c4603c', '#d97a49', '#b9523a', '#e08f58', '#a84a3d'], camada: 3.4,
  pe: 0.12, paredeMin: 1, vista: 460,
};

// costela gigante: meio arco de osso, do chão ao alto
function costela() {
  const l = [], em = (a) => [Math.cos(a) * 25, Math.sin(a) * 19 - 1];
  for (let i = 0; i < 8; i++) {
    const [z0, y0] = em(i / 8 * 1.5), [z1, y1] = em((i + 1) / 8 * 1.5), grosso = 1.7 - i * 0.16;
    l.push(peca(new THREE.CylinderGeometry(grosso - 0.16, grosso, Math.hypot(z1 - z0, y1 - y0) + 0.5, 7), i % 2 ? '#fff0d6' : '#f3e0bf', { z: (z0 + z1) / 2, y: (y0 + y1) / 2, rx: Math.atan2(z1 - z0, y1 - y0) }));
  }
  return juntar(l);
}
function cacto() {
  const c = '#5f9e63', e = '#4c8a58', l = [new THREE.CylinderGeometry(0.42, 0.5, 4.4, 7).translate(0, 2.2, 0), new THREE.ConeGeometry(0.42, 0.5, 7).translate(0, 4.65, 0)].map((g) => peca(g, c));
  for (const [s, y, h] of [[1, 1.9, 1.7], [-1, 2.6, 1.2]]) l.push(caixa(1.1, 0.5, 0.5, e, { x: s * 0.8, y }), peca(new THREE.CylinderGeometry(0.28, 0.32, h, 6), c, { x: s * 1.3, y: y + h / 2 - 0.1 }), caixa(0.3, 0.3, 0.3, '#ff6f91', { x: s * 1.3, y: y + h }));
  return juntar(l);
}

export function criar(ctx) {
  const { of, p, sorte, solo } = ctx, metal = of.metal, pedra = of.dono(materialCor());
  const contorno = { traco: 0.12 };

  function pilar(o) {
    const chao = p.chao(o.x, o.z);
    of.lote(metal, no(pilha(o.raio, 15), o, chao - 0.3), o.x, o.z, contorno);
    of.halo(o.x, chao + 16, o.z, new THREE.Color(0.9, 0.06, 0.02));
  }
  // casco atravessado e meio enterrado: o bico fica do lado livre
  function muro(o) {
    const s = Math.sign(o.lado), w = local(o, 0, 0, s * (o.meioLarg + 4));
    const entra = p.parede(w[0], w[2]) > 0.5 ? 4 : 0; // entra na parede, se houver parede ali
    const g = casco(o.meioLarg * 2 + entra, 2.25).scale(1, 1, 0.82).rotateY(s * Math.PI / 2).translate(0, 1.5, s * entra / 2);
    of.lote(metal, no(g, o), o.x, o.z, contorno);
  }
  // viga de treliça com tubo, saindo da parede
  function viga(o) {
    const s = Math.sign(o.lado), w = local(o, 0, 0, s * (o.meioLarg + 3)), encosta = p.parede(w[0], w[2]) > 0.5;
    const meio = o.y0 - o.y + 1.3, de = -s * o.meioLarg, ate = s * (o.meioLarg + (encosta ? 5 : 0)), cano = encosta ? 4 : 0;
    of.lote(metal, no(juntar([
      trelica([0, meio, de], [0, meio, ate], 2.3, '#c2603a', 0.42, 3.4), tubo(0.8, 0.8, o.meioLarg * 2 + cano, '#8d8078', { y: meio, z: s * cano / 2, ry: Math.PI / 2 }, 8), caixa(2.7, 2.7, 0.5, '#54474b', { y: meio, z: de + s * 0.2 }),
    ]), o), o.x, o.z, contorno);
    if (encosta) of.lote(metal, trelica([w[0], solo(w[0], w[2]) - 3, w[2]], [w[0], o.y1 + 0.3, w[2]], 2, '#8b5a3f', 0.4), o.x, o.z);
  }

  function decorar() {
    const longeDaMobilia = (q, d) => [...p.oficinas, p.ponto(0, p.largada)].every((o) => (o.x - q.x) ** 2 + (o.z - q.z) ** 2 > d * d);
    // balizas nas beiras: passam rápido e desenham a curva
    const baliza = juntar([caixa(0.36, 1.7, 0.36, '#ffffff', { y: 0.8 }), caixa(0.55, 0.4, 0.55, '#5c4a4c', { y: 0.1 })]);
    p.fitas.forEach((f, k) => {
      for (let m = 6; m < f.comprimento; m += 16) for (const s of [-1, 1]) {
        const q = p.ponto(k, m, s * (p.ponto(k, m).larga - 0.2));
        if (p.parede(q.x, q.z) < -1.6 || p.abismoEm(k, m, 4)) continue;
        of.copia('baliza', baliza, metal, { x: q.x, y: p.chao(q.x, q.z), z: q.z, ry: rumo(q.dx, q.dz), cor: Math.round(m / 16) % 2 ? '#ff7a45' : '#fff1d8' }, { alcance: 300 });
      }
    });
    // sucata, pedra e cacto espalhados pelo pé do paredão
    const montes = sucatas(), pedras = [1, 2, 3].map((i) => rocha(i * 3.1, 1, { sy: 0.75, aspero: 0.6 })), planta = cacto();
    aoLongo(p, sorte, 17, [3, 11], 2.4, (q) => {
      const o = { x: q.x, z: q.z, ry: sorte() * 6.3, y: solo(q.x, q.z) - 0.4 }, qual = sorte(), sobe = ladeira(solo, q.x, q.z);
      if (qual < 0.42 && porMonte(ctx, montes, q, 0.8 + sorte() * 0.8, { alcance: 330 })) return;
      if (qual < 0.75 && sobe < 1.4) {
        const s = Math.min(p.parede(q.x, q.z) * 0.6, 0.8 + sorte() ** 2 * 3.4), i = Math.floor(sorte() * 3);
        of.copia(`pedra${i}`, pedras[i], pedra, { ...o, y: o.y - sobe * s * 0.75, s, cor: ['#b9643f', '#d08455', '#c4603c'][Math.floor(sorte() * 3)] }, { alcance: 330 });
      } else if (qual < 0.9 && sobe < 0.6) of.copia('cacto', planta, metal, { ...o, y: o.y + 0.2 - sobe * 0.4, s: 0.7 + sorte() * 0.7 }, { alcance: 260 });
    });
    // costelas gigantes por cima da pista
    const osso = costela();
    for (const t of p.fechada ? [0.3, 0.62] : [0.17, 0.44, 0.7]) for (let i = 0; i < 6; i++) {
      const q = p.ponto(0, p.comprimento * t + i * 15), s = (q.larga + 6) / 25 * (1 - Math.abs(i - 2.5) * 0.03);
      if (!longeDaMobilia(q, 45)) continue;
      for (const l of [0, Math.PI]) {
        const ry = rumo(q.dx, q.dz) + l;
        // o osso não bate: enquanto está baixo, tem de ficar fora de todas as pistas
        if ([1, 0.97, 0.93].some((c) => p.parede(q.x + Math.sin(ry) * 25 * s * c, q.z + Math.cos(ry) * 25 * s * c) < 0.5)) continue;
        of.copia('costela', osso, metal, { x: q.x, y: p.superficie(q.x, q.z) - 1, z: q.z, ry, s, sy: Math.max(s, 1.05) }, { regiao: 600 });
      }
    }
    // cargueiros enterrados do lado de fora
    const nave = cargueiro();
    let lado = 1;
    for (let m = 150; m < p.comprimento; m += 330) {
      lado = -lado;
      const q = p.ponto(0, m), o = p.ponto(0, m, lado * (q.larga + 46));
      if (p.parede(o.x, o.z) < 24) continue;
      of.copia('cargueiro', nave, metal, { x: o.x, y: solo(o.x, o.z) + 3, z: o.z, ry: rumo(q.dx, q.dz) + 0.5 * lado, rz: 0.16, rx: 0.25 * lado }, { alcance: 620 });
    }
    // postes e cabos bambos de um lado só
    const poste = juntar([barra([0, -1.5, 0], [0, 11, 0], 0.4, '#6f4a3a'), caixa(0.3, 0.3, 3.6, '#6f4a3a', { y: 10.2 }), ...[-1.5, 1.5].map((z) => caixa(0.3, 0.5, 0.3, '#39c6c0', { y: 10.6, z })), tubo(0.45, 0.45, 1.2, '#7c8286', { x: 0.5, y: 8.2, rz: Math.PI / 2 }, 8)]);
    p.fitas.forEach((f, k) => {
      let antes = null;
      lado = -lado;
      for (let m = 20; m < f.comprimento; m += 68) {
        const q = { ...p.ponto(k, m, lado * (p.ponto(k, m).larga + 1.4)) };
        if (p.parede(q.x, q.z) < 0.5 || sorte() < 0.07) { antes = null; continue; }
        const y = solo(q.x, q.z), topo = [q.x, y + 10.4, q.z];
        of.copia('poste', poste, metal, { x: q.x, y, z: q.z, ry: rumo(q.dx, q.dz), rx: (sorte() - 0.5) * 0.16 }, { alcance: 330 });
        if (antes && Math.hypot(antes[0] - q.x, antes[2] - q.z) < 100) {
          const meio = [(antes[0] + topo[0]) / 2, (antes[1] + topo[1]) / 2 - 2.2, (antes[2] + topo[2]) / 2];
          of.lote(metal, juntar([barra(antes, meio, 0.12, '#3b2f33'), barra(meio, topo, 0.12, '#3b2f33')]), q.x, q.z, { alcance: 280 });
        }
        antes = topo;
      }
    });
  }
  return { pilar, muro, viga, decorar };
}
