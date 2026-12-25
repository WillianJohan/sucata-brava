// Mata velha: abetos gigantes, copas redondas, samambaia, cogumelo e a sucata que o mato engoliu, tudo em cor lisa.
import { THREE, caixa, peca, juntar } from '../base.js';
import { aoLongo, cabe, ladeira, materialCor, pintar, porMonte, rocha, rumo } from './comum.js';
import { materialFolha, abeto, redonda, tronco, tora, leque, cogumelos, criarBosque } from './planta.js';
import { no, local } from './pecas.js';
import { sucatas } from './sucata.js';

export const CFG = {
  trilha: ['#d79b5e', '#edbd80'], beira: '#b98a4c', chao: '#79bf55', fundo: '#24423c', camadas: ['#9a6a48', '#a97650', '#8a5d42', '#b58259', '#7d533d'], camada: 2.6,
  pe: 0.12, paredeMin: 0, vista: 320, semSombra: true, gramado: true,
};

export function criar(ctx) {
  const { of, p, sorte, solo, brilha } = ctx, metal = of.metal, nivel = () => ctx.palco.nivel;
  const lenho = of.dono(materialCor()), folha = of.dono(materialFolha(ctx.uT, 0.006)), erva = of.dono(materialFolha(ctx.uT, 0.1));
  const contorno = { traco: 0.11 };
  const bosque = criarBosque(of, nivel);
  const altas = []; // as copas dos troncos da pista entram no mesmo bosque das árvores
  const coords = (o, x, z) => { const [a, , b] = local(o, x, 0, z); return { x: a, z: b }; };
  const poe = (g, o, y = o.y) => of.lote(lenho, no(g, o, y), o.x, o.z, contorno);
  function pilar(o) {
    const chao = p.chao(o.x, o.z), r = o.raio * 0.98;
    poe(tronco(o.id * 1.3, { lados: 9, alto: 46, raiz: 0.2, afina: 0.25, cor: '#b4774c' }).scale(r, 1, r), o, chao - 0.3);
    altas.push({ x: o.x, y: chao - 0.3, z: o.z, ry: o.id, sx: 1.1, sz: 1.1, sy: 1 });
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4, w = local(o, Math.cos(a) * r * 1.14, chao + 5, Math.sin(a) * r * 1.14);
      of.lote(brilha, pintar(new THREE.BoxGeometry(0.4, 0.75, 0.4).translate(...w), '#ffb52e'), o.x, o.z);
      of.halo(...w, new THREE.Color(0.45, 0.22, 0.03));
    }
  }
  function muro(o) {
    const s = Math.sign(o.lado);
    poe(tora(1.95, o.meioLarg * 2 + 5, o.id, { lados: 10, cor: '#b4774c' }), { ...o, ...coords(o, 0, s * 2.5) }, o.y + 1.8);
    for (let i = 0; i < 3; i++) poe(tora(0.4, 1.8, i + o.id, { lados: 6, cor: '#a06a45' }).rotateX(-Math.PI / 2 + (i - 1) * 0.5), { ...o, ...coords(o, (i - 1) * 0.6, s * (i * 6 - 4)) }, o.y + 3.5);
  }
  function viga(o) {
    const s = Math.sign(o.lado);
    poe(tora(1.28, o.meioLarg * 2 + 6, o.id * 3, { cor: '#b4774c' }), { ...o, ...coords(o, 0, s * 3) }, o.y0 + 1.3);
    // o tronco de onde o galho sai
    const w = coords(o, 0, s * (o.meioLarg + 3.5));
    of.lote(lenho, tronco(o.id, { alto: 30, raiz: 0.5 }).scale(2.4, 1, 2.4).translate(w.x, o.y - 1, w.z), o.x, o.z, contorno);
  }

  // raízes grossas descendo o barranco até a beira da pista
  function raizes(q, r) {
    let gx = p.parede(q.x + 3, q.z) - p.parede(q.x - 3, q.z), gz = p.parede(q.x, q.z + 3) - p.parede(q.x, q.z - 3);
    const g = Math.hypot(gx, gz);
    if (g < 0.5 || p.parede(q.x, q.z) > 10) return;
    gx /= g; gz /= g;
    for (const giro of [-0.55, 0.7]) {
      if (sorte() < 0.5) continue;
      const a = giro + (sorte() - 0.5) * 0.4, dx = -gx * Math.cos(a) + gz * Math.sin(a), dz = -gz * Math.cos(a) - gx * Math.sin(a);
      const pontos = [];
      for (let i = 0; i < 6; i++) {
        const d = r * 0.7 + i * (r * 0.7 + 0.5), vira = Math.sin(i * 1.7 + giro * 9) * 0.6;
        const x = q.x + dx * d - dz * vira, z = q.z + dz * d + dx * vira;
        if (p.parede(x, z) < 1) break;
        pontos.push(new THREE.Vector3(x, solo(x, z) + (i ? 0.12 : r), z));
      }
      if (pontos.length < 3) continue;
      const curva = new THREE.CatmullRomCurve3(pontos), t = new THREE.TubeGeometry(curva, 5, r * 0.28, 4);
      const pos = t.attributes.position, c = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        const u = Math.floor(i / 5) / 5;
        curva.getPointAt(u, c);
        pos.setXYZ(i, c.x + (pos.getX(i) - c.x) * (1 - 0.75 * u), c.y + (pos.getY(i) - c.y) * (1 - 0.75 * u), c.z + (pos.getZ(i) - c.z) * (1 - 0.75 * u));
      }
      t.deleteAttribute('uv');
      of.lote(lenho, pintar(t, '#7a4f38'), q.x, q.z, { alcance: 160 });
    }
  }
  function decorar() {
    const alea = (a, b) => a + sorte() * (b - a), um = (l) => l[Math.floor(sorte() * l.length)];
    const chaoEm = (x, z) => Math.min(solo(x, z), p.chao(x, z));
    const item = (q, y, s, extra) => ({ x: q.x, y, z: q.z, ry: sorte() * 6.3, s, ...extra });
    const fustes = [], copas = [], jovens = [], redondas = [], samambaias = [], capins = [], pedras = [], tocos = [], caidos = [], fungos = [];
    const CASCA = ['#ffffff', '#e8d6c4', '#ffe9d2', '#d2bcac'], VERDES = ['#ffffff', '#e4f2d0', '#d2ecd8', '#fff3c4'];
    // as árvores velhas da beira
    aoLongo(p, sorte, 17, [3, 15], 3, (q) => {
      const r = 0.9 + sorte() ** 1.6 * 1.9;
      if (p.parede(q.x, q.z) < r * 1.9 + 1) return;
      const sy = alea(0.8, 1.15), y = chaoEm(q.x, q.z) - 0.5, e = 0.8 + r * 0.13;
      fustes.push({ x: q.x, y, z: q.z, ry: sorte() * 6.3, sx: r, sz: r, sy, cor: um(CASCA) });
      copas.push({ x: q.x, y, z: q.z, ry: sorte() * 6.3, sx: e, sz: e, sy, cor: um(VERDES) });
      raizes(q, r);
    });
    aoLongo(p, sorte, 21, [5, 30], 4, (q) => {
      const s = alea(0.6, 1.2);
      if (p.parede(q.x, q.z) >= s * 4.5) (sorte() < 0.6 ? jovens : redondas).push(item(q, chaoEm(q.x, q.z) - 0.3, s, { cor: um(VERDES) }));
    });
    // fundo: o miolo dos circuitos e o que fica além da beira
    for (let k = 2; k < p.nz - 2; k += 4) for (let i = 2; i < p.nx - 2; i += 4) {
      const b = p.borda[k * p.nx + i];
      if (b < 17 || sorte() < (b < 60 ? 0.55 : 0.78)) continue;
      const q = { x: p.x0 + (i + alea(-1.6, 1.6)) * 4, z: p.z0 + (k + alea(-1.6, 1.6)) * 4 }, e = alea(0.9, 1.5);
      const arvore = { x: q.x, y: chaoEm(q.x, q.z) - 1.5, z: q.z, ry: sorte() * 6.3, sx: e, sz: e, sy: alea(0.6, 1.1) };
      fustes.push(arvore); copas.push({ ...arvore, cor: um(VERDES) });
    }
    // chão da mata, denso na beira
    const samambaia = (q) => { const s = alea(0.8, 1.9); if (p.parede(q.x, q.z) >= s * 0.8) samambaias.push(item(q, solo(q.x, q.z) - 0.05, s, { cor: um(VERDES) })); };
    aoLongo(p, sorte, 7, [0.5, 8], 0.7, samambaia);
    aoLongo(p, sorte, 14, [6, 24], 2, samambaia);
    aoLongo(p, sorte, 6, [0, 3.5], 0.5, (q) => capins.push(item(q, p.chao(q.x, q.z) - 0.08, alea(0.8, 1.6), { cor: um(VERDES) })));
    aoLongo(p, sorte, 16, [1, 11], 1, (q) => {
      const s = 0.4 + sorte() ** 2 * 1.7;
      if (p.parede(q.x, q.z) >= s * 1.6 + 0.3) pedras.push(item(q, chaoEm(q.x, q.z) + s * (0.1 - 0.5 * Math.min(1.4, ladeira(solo, q.x, q.z))), s, { cor: um(['#9fb0a4', '#8c9c96', '#b4bfae']) }));
    });
    aoLongo(p, sorte, 30, [1, 9], 1.2, (q) => fungos.push(item(q, solo(q.x, q.z) - 0.05, alea(0.8, 2.4))));
    aoLongo(p, sorte, 60, [2.5, 12], 2.5, (q) => tocos.push(item(q, chaoEm(q.x, q.z) - 0.2, alea(0.8, 1.6))));
    aoLongo(p, sorte, 56, [3, 12], 2.6, (q) => {
      const s = alea(0.7, 1.2);
      if (cabe(p, q, q.dx, q.dz, s * 5)) caidos.push(item(q, chaoEm(q.x, q.z) + s * 0.6, s, { ry: rumo(q.dx, q.dz) + Math.PI / 2 + alea(-0.3, 0.3), rx: alea(-0.08, 0.08) }));
    });
    // ---------- espécies: poucas faces, então uma forma só serve de perto e de longe ----------
    const toco = juntar([tronco(2, { alto: 1.5, gomos: 2, raiz: 0.7, afina: 0.1 }), pintar(new THREE.CylinderGeometry(0.92, 0.92, 0.1, 8).toNonIndexed().translate(0, 1.5, 0), '#e8c48a')].map((g) => { g.deleteAttribute('uv'); return g; }));
    const arvoreRedonda = juntar([redonda(9.5, 4), tronco(5, { lados: 6, alto: 8, gomos: 2, raiz: 0.5 }).scale(0.55, 1, 0.55)]);
    const arvoreNova = juntar([abeto({ de: 2, ate: 13, raio: 4.2, saias: 3, lados: 6 }), tronco(3, { lados: 5, alto: 4, gomos: 1, raiz: 0.4 }).scale(0.45, 1, 0.45)]);
    bosque.especie(fustes, [{ ate: 60, malhas: [[tronco(1, { lados: 9 }), lenho]] }, { de: 60, ate: 320, malhas: [[tronco(1, { lados: 5, gomos: 2, raiz: 0.5 }), lenho]] }], { atras: 30, folga: 20 });
    bosque.especie([...copas, ...altas], [{ ate: 330, malhas: [[abeto({ de: 17, ate: 50, raio: 10.5, saias: 5, lados: 8 }), folha]] }], { folga: 20 });
    bosque.especie(jovens, [{ ate: 220, malhas: [[arvoreNova, folha]] }]);
    bosque.especie(redondas, [{ ate: 220, malhas: [[arvoreRedonda, folha]] }]);
    bosque.especie(samambaias, [{ ate: 110, malhas: [[leque(8, 1.5, 0.26, 0.8, ['#4bb869', '#63c971', '#3aa562']), erva]] }], { ralo: true });
    bosque.especie(capins, [{ ate: 80, malhas: [[leque(5, 0.4, 0.12, 0.75, ['#9bd65c', '#b6e36c']), erva]] }], { ralo: true });
    bosque.especie(pedras, [{ ate: 160, malhas: [[rocha(3.3, 1, { sy: 0.75, aspero: 0.6 }), lenho]] }], { atras: 20 });
    bosque.especie(tocos, [{ ate: 120, malhas: [[toco, lenho]] }]);
    bosque.especie(caidos, [{ ate: 160, malhas: [[tora(1, 9, 4), lenho]] }], { atras: 20 });
    bosque.especie(fungos, [{ ate: 90, malhas: [[cogumelos(), lenho]] }]);
    ctx.aoDesenhar.push(bosque.atualizar);

    // o ferro-velho que a mata engoliu
    const montes = sucatas();
    aoLongo(p, sorte, 150, [3, 6], 2.6, (q) => {
      porMonte(ctx, montes, q, 1 + sorte() * 0.5, { alcance: 300 });
    });
    // balizas nas beiras
    const baliza = juntar([caixa(0.36, 1.7, 0.36, '#ffffff', { y: 0.8 }), peca(new THREE.CylinderGeometry(0.34, 0.4, 0.4, 6), '#5c4a4c', { y: 0.1 })]);
    p.fitas.forEach((fita, k) => {
      for (let m = 6; m < fita.comprimento; m += 20) for (const s of [-1, 1]) {
        const q = p.ponto(k, m, s * (p.ponto(k, m).larga - 0.1));
        if (p.parede(q.x, q.z) < -1.6 || p.abismoEm(k, m, 4)) continue;
        of.copia('baliza', baliza, metal, { x: q.x, y: p.chao(q.x, q.z), z: q.z, ry: rumo(q.dx, q.dz), cor: Math.round(m / 20) % 2 ? '#ff7a45' : '#fff1d8' }, { alcance: 280 });
      }
    });
  }
  return { pilar, muro, viga, decorar };
}
