// A mobília que as três provas têm: turbos, caixas, barris, oficinas, largada, placas de atalho, abismos e avisos.
import { THREE, METAL, peca, caixa, tubo, juntar } from '../base.js';
import { cabe, matriz, rumo, pintar } from './comum.js';

export const AMBAR = [1.9, 0.72, 0.05], CIANO = [0.06, 1.1, 1.9], VERMELHO = [1.5, 0.02, 0.01], VERDE = [0.03, 1.4, 0.3], FRIA = [1.5, 2.1, 2.6];
const corDe = (c) => new THREE.Color(c[0], c[1], c[2]);
// bloquinho que brilha
export const luz = (l, a, p, cor, x = 0, y = 0, z = 0) => pintar(new THREE.BoxGeometry(l, a, p).translate(x, y, z), corDe(cor));
// leva uma forma do referencial do objeto (x à frente, z à direita) para o mundo
export const no = (g, o, y = o.y) => g.applyMatrix4(matriz(o.x, y, o.z, rumo(o.dx, o.dz)));
export const local = (o, x, y, z) => [o.x + o.dx * x - o.dz * z, y, o.z + o.dz * x + o.dx * z];
// barra entre dois pontos, para treliça, cabo e escora
const A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Quaternion(), UM = new THREE.Vector3(1, 0, 0);
export function barra(a, b, grosso, cor = '#5a5550', op = {}) {
  A.set(...a); B.set(...b).sub(A);
  const g = caixa(B.length(), grosso, grosso, cor, { metal: METAL.gasto, ...op });
  g.applyQuaternion(Q.setFromUnitVectors(UM, B.clone().normalize()));
  return g.translate(A.x + B.x / 2, A.y + B.y / 2, A.z + B.z / 2);
}
// treliça de seção quadrada ao longo de um segmento
export function trelica(a, b, lado, cor, grosso = 0.28, modulo = lado * 1.3) {
  const va = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(va), comp = d.length();
  d.normalize();
  const u = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const v = new THREE.Vector3().crossVectors(d, u).normalize(); u.crossVectors(v, d).normalize();
  const n = Math.max(1, Math.round(comp / modulo)), l = [];
  const em = (s, i, j) => va.clone().addScaledVector(d, s).addScaledVector(u, i * lado / 2).addScaledVector(v, j * lado / 2).toArray();
  const cantos = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  cantos.forEach(([i, j], c) => {
    l.push(barra(em(0, i, j), em(comp, i, j), grosso, cor));
    const [i2, j2] = cantos[(c + 1) % 4];
    for (let s = 0; s < n; s++) l.push(barra(em(s * comp / n, i, j), em((s + 1) * comp / n, i2, j2), grosso * 0.55, cor));
    l.push(barra(em(0, i, j), em(0, i2, j2), grosso, cor), barra(em(comp, i, j), em(comp, i2, j2), grosso, cor));
  });
  return juntar(l);
}

// ---------- pintura ----------
// uma só tela com faixas de aviso, quadriculado e letreiros; cada linha tem 1024 x 128
function atlas(linhas) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 128 * 16;
  const x = c.getContext('2d');
  let semente = 3;
  const sorte = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
  linhas.forEach((linha, i) => {
    const y = i * 128;
    x.save(); x.beginPath(); x.rect(0, y, 1024, 128); x.clip();
    if (linha === 'aviso') {
      x.fillStyle = '#b98512'; x.fillRect(0, y, 1024, 128);
      x.fillStyle = '#17130f';
      for (let k = -1; k < 8; k++) { x.beginPath(); x.moveTo(k * 146, y + 128); x.lineTo(k * 146 + 73, y + 128); x.lineTo(k * 146 + 201, y); x.lineTo(k * 146 + 128, y); x.fill(); }
    } else if (linha === 'xadrez') {
      for (let k = 0; k < 16; k++) for (let j = 0; j < 2; j++) { x.fillStyle = (k + j) % 2 ? '#a8a294' : '#1c1a18'; x.fillRect(k * 64, y + j * 64, 64, 64); }
      for (let k = 0; k < 2600; k++) { x.fillStyle = 'rgba(120,96,70,0.3)'; x.fillRect(sorte() * 1024, y + sorte() * 128, 2 + sorte() * 9, 2 + sorte() * 4); }
    } else if (linha) {
      x.fillStyle = '#24201c'; x.fillRect(0, y, 1024, 128);
      x.strokeStyle = '#c99a2c'; x.lineWidth = 8; x.strokeRect(8, y + 8, 1008, 112);
      x.fillStyle = '#e8c878'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = "76px 'Saira Stencil One', 'Saira Condensed', Impact, sans-serif";
      x.fillText(linha.texto, 512 + (linha.seta ? -linha.seta * 70 : 0), y + 68, 760);
      if (linha.seta) for (let k = 0; k < 2; k++) {
        const cx = 512 + linha.seta * (380 + k * 62), s = linha.seta;
        x.beginPath(); x.moveTo(cx - 30 * s, y + 24); x.lineTo(cx + 30 * s, y + 64); x.lineTo(cx - 30 * s, y + 104); x.lineTo(cx - 2 * s, y + 64); x.fill();
      }
    }
    // tinta descascada e ferrugem
    for (let k = 0; k < (linha === 'xadrez' ? 0 : 420); k++) {
      const px = sorte() * 1024, py = y + sorte() * 128, r = sorte() ** 3 * 16 + 1;
      x.fillStyle = sorte() < 0.5 ? 'rgba(74,44,28,0.75)' : 'rgba(30,26,22,0.5)';
      x.beginPath(); x.ellipse(px, py, r, r * (0.3 + sorte()), sorte() * 3, 0, 7); x.fill();
    }
    x.restore();
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = THREE.RepeatWrapping;
  return t;
}

export function criarMobilia(ctx, bioma) {
  const { of, p, solo } = ctx;
  const metal = of.metal, brilha = ctx.brilha;
  const linhas = ['aviso', 'xadrez', { texto: 'OFICINA' }, { texto: 'LARGADA' }, { texto: 'CHEGADA' },
    ...p.fitas.slice(1).map((f) => ({ texto: f.nome.toUpperCase(), seta: f.lado || 1 }))];
  const tinta = of.dono(new THREE.MeshStandardMaterial({ map: of.dono(atlas(linhas)), roughness: 0.65, metalness: 0.2, emissive: '#ffffff', emissiveIntensity: 0.14, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide }));
  tinta.emissiveMap = tinta.map;
  // retângulo pintado com a linha `i` da tela, de u0 a u1
  const placa = (i, l, a, u0 = 0, u1 = 1) => {
    const g = new THREE.PlaneGeometry(l, a).toNonIndexed(), uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + uv.getX(k) * (u1 - u0), 1 - (i + 1 - uv.getY(k) * 0.96 - 0.02) / 16);
    return pintar(g);
  };
  // tira pintada no chão, atravessada na pista e seguindo o terreno
  function noChao(o, largura, comp, linha, x = 0) {
    const n = Math.ceil(largura / 4);
    for (let i = 0; i < n; i++) {
      const g = placa(linha, largura / n, comp, (i * largura / n) / (comp * 8), ((i + 1) * largura / n) / (comp * 8));
      // plano deitado: o comprimento atravessa a pista
      g.rotateX(-Math.PI / 2).rotateY(Math.PI / 2);
      const z = -largura / 2 + (i + 0.5) * largura / n, pos = g.attributes.position;
      for (let k = 0; k < pos.count; k++) {
        const w = local(o, pos.getX(k) + x, 0, pos.getZ(k) + z);
        pos.setXYZ(k, w[0], p.superficie(w[0], w[2]) + 0.14, w[2]);
      }
      g.computeVertexNormals();
      of.lote(tinta, g, o.x, o.z);
    }
  }
  const luzEm = (o, x, y, z, cor, tam, l = 0.5, a = 0.3, c = 0.5) => {
    of.lote(brilha, no(luz(l, a, c, cor, x, y, z), o, 0), o.x, o.z);
    if (tam) of.halo(...local(o, x - l * 0.6, y, z), corDe(cor).multiplyScalar(0.16), tam);
  };

  // ---------- turbos ----------
  {
    const chapa = [caixa(8.4, 0.14, 7, '#3c3a37', { metal: METAL.xadrez, pintura: 0.35, escala: 2.5 })];
    for (const z of [-3.4, 3.4]) {
      chapa.push(caixa(8.8, 0.4, 0.45, '#6a5638', { z, y: 0.12, metal: METAL.gasto }));
      for (const x of [-3, 0, 3]) chapa.push(caixa(1.5, 0.55, 0.9, '#2e3032', { x, y: 0.2, z: z * 1.08, metal: METAL.rebitado }), tubo(0.2, 0.2, 1.7, '#7a4a28', { x, y: 0.55, z: z * 1.08 }, 8));
    }
    const setas = [];
    for (const x of [-2.6, 0, 2.6]) for (const s of [-1, 1]) setas.push(pintar(new THREE.BoxGeometry(0.55, 0.08, 3.1).rotateY(s * 0.72).translate(x, 0.13, s * 1.05), corDe(AMBAR)));
    for (const z of [-2.95, 2.95]) setas.push(luz(8, 0.08, 0.16, AMBAR, 0, 0.14, z));
    const base = juntar(chapa), seta = juntar(setas.map((g) => g.toNonIndexed()));
    ctx.pulso = of.dono(new THREE.MeshBasicMaterial({ vertexColors: true }));
    const n = [0, 1, 0], f = new THREE.Vector3(), u = new THREE.Vector3(), r = new THREE.Vector3(), m = new THREE.Matrix4();
    for (const t of p.turbos) {
      p.normal(t.x, t.z, n);
      u.set(...n); f.set(t.dx, -(n[0] * t.dx + n[2] * t.dz) / n[1], t.dz).normalize(); r.crossVectors(f, u);
      m.makeBasis(f, u, r).setPosition(t.x, t.y + 0.12, t.z);
      of.lote(metal, base.clone().applyMatrix4(m), t.x, t.z);
      of.lote(ctx.pulso, seta.clone().applyMatrix4(m), t.x, t.z);
    }
    base.dispose(); seta.dispose();
  }

  // ---------- caixas de perk ----------
  const caixas = [];
  {
    const corpo = [caixa(1.5, 1.2, 1.5, '#4d5a54', { metal: METAL.ondulado, pintura: 0.7 })];
    for (const x of [-0.75, 0.75]) for (const z of [-0.75, 0.75]) corpo.push(caixa(0.24, 1.45, 0.24, '#8a6a2a', { x, z, metal: METAL.gasto }));
    for (const y of [-0.66, 0.66]) corpo.push(caixa(1.75, 0.16, 0.24, '#33302c', { y, z: -0.75 }), caixa(1.75, 0.16, 0.24, '#33302c', { y, z: 0.75 }), caixa(0.24, 0.16, 1.5, '#33302c', { y, x: -0.75 }), caixa(0.24, 0.16, 1.5, '#33302c', { y, x: 0.75 }));
    const luzes = [new THREE.TorusGeometry(1.5, 0.07, 6, 24).rotateX(Math.PI / 2).translate(0, -1, 0), new THREE.BoxGeometry(1.54, 0.18, 1.54), new THREE.BoxGeometry(0.34, 0.34, 0.34).translate(0, 0.85, 0)];
    const forma = juntar(corpo), lamp = juntar(luzes.map((g) => pintar(g.toNonIndexed(), corDe(CIANO))));
    for (const c of p.caixas) {
      const o = { x: c.x, y: c.y + c.alt, z: c.z, s: 1.2 };
      caixas.push({ c, a: of.copia('caixa', forma, metal, o, { sombra: true }), b: of.copia('caixaLuz', lamp, brilha, { ...o }) });
    }
  }

  // ---------- barris ----------
  const barris = [];
  {
    const l = [tubo(1.1, 1.1, 2, '#b0301a', { y: 1, rz: Math.PI / 2, metal: METAL.ferrugem, pintura: 0.85 }, 16)];
    for (const y of [0.06, 0.7, 1.35, 1.96]) l.push(tubo(1.17, 1.17, 0.11, '#2f2a27', { y, rz: Math.PI / 2, metal: METAL.gasto }, 16));
    l.push(tubo(0.2, 0.2, 0.14, '#888078', { x: 0.5, y: 2.05, rz: Math.PI / 2 }, 8), tubo(1.125, 1.125, 0.34, '#b08018', { y: 1.03, rz: Math.PI / 2 }, 16));
    const forma = juntar(l);
    for (const o of p.obstaculos) if (o.tipo === 'barril') barris.push({ o, a: of.copia('barril', forma, metal, { x: o.x, y: o.y - 0.05, z: o.z, ry: o.id * 2.3 }, { sombra: true }) });
  }

  // ---------- pórticos ----------
  // vão livre de 14 m: nada do pórtico entra na altura de voo
  function portico(o, linha, cor) {
    const l = o.larga + 2.4, l2 = [];
    for (const s of [-1, 1]) {
      const pe = local(o, 0, 0, s * l), y = solo(pe[0], pe[2]) - 1.5;
      l2.push(trelica(local(o, 0, y, s * l), local(o, 0, o.y + 17, s * l), 1.5, cor, 0.34));
      l2.push(barra(local(o, -4.5, y, s * (l + 0.8)), local(o, 0, o.y + 11, s * l), 0.4, cor), barra(local(o, 4.5, y, s * (l + 0.8)), local(o, 0, o.y + 11, s * l), 0.4, cor));
    }
    l2.push(trelica(local(o, 0, o.y + 16, -l), local(o, 0, o.y + 16, l), 1.8, cor, 0.3, 2.6));
    of.lote(metal, juntar(l2), o.x, o.z, { sombra: true });
    const larg = Math.min(20, o.larga * 1.2);
    of.lote(tinta, no(placa(linha, larg, larg / 8).rotateY(-Math.PI / 2).translate(-1.3, 16, 0), o), o.x, o.z);
    for (const s of [-1, 1]) for (let y = 2.5; y < 16; y += 4.5) luzEm(o, -1, o.y + y, s * (l - 0.2), AMBAR, 5, 0.3, 0.7, 0.3);
  }
  for (const o of p.oficinas) {
    portico(o, 2, '#4f5b52');
    for (let z = -o.larga + 3; z < o.larga - 1; z += 7) {
      luzEm(o, -0.9, o.y + 14.9, z, FRIA, 7, 0.3, 0.3, 1.8);
      // braço de solda pendurado, com a tocha
      const dobra = local(o, 1.6, o.y + 14.8, z + 1.5), ponta = local(o, 0.4, o.y + 13.6, z + 2.6);
      of.lote(metal, juntar([barra(local(o, 0, o.y + 15.2, z), dobra, 0.4, '#9a6a20'), barra(dobra, ponta, 0.28, '#3a3836'), tubo(0.16, 0.3, 0.8, '#222', { x: ponta[0], y: ponta[1], z: ponta[2], rz: Math.PI / 2 }, 6)]), o.x, o.z);
      of.halo(ponta[0], ponta[1] - 0.3, ponta[2], new THREE.Color(0.5, 0.75, 1), 5, `solda${Math.abs(Math.round(z)) % 3}`);
    }
    noChao(o, o.larga * 2, 1.6, 0, -5);
    noChao(o, o.larga * 2, 1.6, 0, 5);
  }
  // o semáforo muda de cor quando a corrida solta
  const farois = [];
  for (const [m, linha] of p.fechada ? [[p.largada, 3]] : [[p.largada, 3], [p.meta, 4]]) {
    const q = { ...p.ponto(0, m) };
    q.y = p.superficie(q.x, q.z); q.larga = p.ponto(0, m).larga;
    portico(q, linha, '#6a5d4a');
    noChao(q, q.larga * 2, 2.4, 1);
    if (linha !== 3) continue;
    for (const s of [-0.5, 0.5]) {
      of.lote(metal, no(juntar([caixa(0.8, 1.5, 5.4, '#191817', { y: 14.3, z: s * q.larga })]), q), q.x, q.z);
      [-1.6, 0, 1.6].forEach((dz) => {
        for (const [cor, quando] of [[VERMELHO, 0], [VERDE, 1]]) farois.push({ quando, g: no(luz(0.2, 0.9, 1.1, cor, -0.5, 14.3, s * q.larga + dz), q) });
      });
    }
  }
  const sinais = [0, 1].map((quando) => {
    const l = farois.filter((f) => f.quando === quando).map((f) => f.g.toNonIndexed());
    return of.guardar(new THREE.Mesh(of.dono(juntar(l)), brilha), {});
  });
  farois.forEach((f) => f.g.dispose());

  // ---------- atalhos ----------
  p.fitas.forEach((f, k) => {
    if (!k) return;
    const lado = f.lado || 1;
    // duas placas: uma na beira antes da boca e outra no bico entre as pistas, do maior tamanho que couber sem invadir
    const achar = (de, ate, passo, tamanhos) => {
      for (const grande of tamanhos) for (let m = de; (ate - m) * passo >= 0; m += passo) {
        const meia = p.ponto(0, m).larga, larg = 11 * grande;
        for (let d = meia + larg / 2; d < meia + larg / 2 + 18; d += 2) {
          const w = p.ponto(0, m, lado * d);
          if (!cabe(p, w, -w.dz, w.dx, larg / 2 + 0.6)) continue;
          // no alto do barranco a placa sairia do quadro: só vale onde o chão está perto da altura da pista
          const x = w.x, z = w.z, pista = p.ponto(0, m, lado * (meia - 1)), base = p.superficie(pista.x, pista.z);
          if (solo(x, z) - base < 4.5) return [{ x, z, dx: w.dx, dz: w.dz, y: Math.max(base, solo(x, z)) }, grande];
        }
      }
    };
    for (const achado of [achar(f.sai + 20, f.sai + 220, 4, [1.8, 1.3, 1])]) {
      if (!achado) continue;
      const [q, grande] = achado;
      const larg = 11 * grande, alt = larg / 8 * 1.5, y = q.y;
      const o = { x: q.x, y, z: q.z, dx: q.dx, dz: q.dz };
      const l = [caixa(0.25, alt + 0.5, larg + 0.5, '#4a3628', { x: 0.2, y: 4.6, metal: METAL.ferrugem })];
      for (const s of [-0.38, 0.38]) l.push(caixa(0.45, 8, 0.45, '#3c3833', { x: 0.45, y: 1.2, z: s * larg, metal: METAL.gasto }));
      of.lote(metal, no(juntar(l), o), q.x, q.z, { sombra: true });
      of.lote(tinta, no(placa(4 + k, larg, alt).rotateY(-Math.PI / 2).translate(0, 4.6, 0), o), q.x, q.z);
      for (const s of [-0.5, 0, 0.5]) luzEm(o, -0.2, y + 4.6 + alt / 2 + 0.6, s * larg, AMBAR, 6, 0.25, 0.3, 0.6);
    }
  });

  // antes de cada boca, um braço sobre a pista com a placa pendurada acima da altura de voo
  p.fitas.forEach((f, k) => {
    if (!k) return;
    const lado = f.lado || 1;
    for (let m = f.sai - 30; m > f.sai - 200; m -= 10) {
      const meia = p.ponto(0, m).larga, pe = p.ponto(0, m, lado * (meia + 1.8));
      if (p.parede(pe.x, pe.z) < 0.6) continue;
      const q = { ...p.ponto(0, m) }, o = { x: q.x, y: p.superficie(q.x, q.z), z: q.z, dx: q.dx, dz: q.dz };
      const larg = 14, alt = larg / 8 * 1.4, z = lado * (meia - larg / 2 - 2), chao = solo(pe.x, pe.z) - 1;
      const l = [
        trelica(local(o, 0, chao, lado * (meia + 1.8)), local(o, 0, o.y + 18.6, lado * (meia + 1.8)), 1.1, '#5a4c3c', 0.26),
        trelica(local(o, 0, o.y + 18, lado * (meia + 1.8)), local(o, 0, o.y + 18, z - lado * larg / 2), 0.9, '#5a4c3c', 0.2, 2),
      ];
      for (const s of [-0.4, 0.4]) l.push(barra(local(o, 0, o.y + 18, z + s * larg), local(o, 0, o.y + 14.4 + alt, z + s * larg), 0.16, '#222'));
      of.lote(metal, juntar(l), o.x, o.z, { sombra: true });
      of.lote(tinta, no(placa(4 + k, larg, alt).rotateY(-Math.PI / 2).translate(-0.2, 14.4 + alt / 2, z), o), o.x, o.z);
      for (const s of [-0.5, 0, 0.5]) luzEm(o, -0.4, o.y + 14.2, z + s * larg, AMBAR, 6, 0.25, 0.3, 0.7);
      break;
    }
  });

  // ---------- abismos ----------
  for (const a of p.abismos) for (const [m, sentido] of [[a.em, 1], [a.fim, -1]]) {
    const meia = p.ponto(a.fita, m).larga;
    let n = 0;
    for (let z = -meia + 1.6; z < meia - 1; z += 3.3, n++) {
      const q = { ...p.ponto(a.fita, m - sentido * 4, z) };
      const y = p.chao(q.x, q.z);
      const o = { x: q.x, y, z: q.z, dx: q.dx * sentido, dz: q.dz * sentido };
      const torto = Math.sin(n * 12.9 + m) * 0.5;
      const l = [
        caixa(5, 0.16, 3.15, '#5b4a3c', { x: -1, y: 0.16, metal: METAL.xadrez, pintura: 0.3, escala: 2 }),
        caixa(2.6 + torto, 0.14, 2.6, '#4a372a', { x: 2.6, y: -0.5 - Math.abs(torto), z: torto * 0.5, rz: -0.55 + torto * 0.5, rx: torto * 0.3, metal: METAL.ferrugem }),
        caixa(0.35, 0.35, 0.35, '#2c2723', { x: 3.9, y: -1.2, z: -1 }), tubo(0.09, 0.09, 3.4, '#6a3c22', { x: 2.8, y: -0.9, z: 1.2, rz: -0.8 + torto }, 6),
      ];
      of.lote(metal, no(juntar(l), o), q.x, q.z);
      if (n % 2 === 0) luzEm(o, 1.2, y + 0.3, 0, AMBAR, 0, 0.3, 0.12, 1.6);
    }
    for (const s of [-1, 1]) {
      const q = { ...p.ponto(a.fita, m - sentido * 2, s * (meia + 1.8)) };
      const o = { x: q.x, y: p.chao(q.x, q.z), z: q.z, dx: q.dx, dz: q.dz };
      of.lote(metal, no(juntar([caixa(0.5, 6, 0.5, '#4a4038', { y: 2 }), caixa(0.7, 0.25, 0.7, '#777', { y: 5 })]), o), q.x, q.z);
      luzEm(o, 0, o.y + 5.3, 0, VERMELHO, 8);
    }
  }

  // ---------- avisos nos obstáculos ----------
  for (const o of p.obstaculos) {
    if (o.tipo !== 'muro' && o.tipo !== 'viga') continue;
    const s = Math.sign(o.lado), comp = o.meioLarg * 2, muro = o.tipo === 'muro';
    const y = muro ? o.y1 - 0.55 : o.y0 + 0.5, x = -o.meioComp - 0.32;
    // faixa gasta na face de quem chega
    const faixa = Math.min(comp - 1, 9);
    of.lote(tinta, no(placa(0, faixa, 0.55, 0, faixa / 9).rotateY(-Math.PI / 2).translate(x, y - o.y, s * (faixa / 2 - o.meioLarg + 0.4)), o), o.x, o.z);
    for (let d = 0.3; d < comp - 3; d += 11) luzEm(o, x, muro ? o.y1 + 0.12 : o.y0 - 0.1, s * (d - o.meioLarg), AMBAR, d < 1 ? 7 : 3.5, 0.3, 0.28, d < 1 ? 1 : 0.5);
    luzEm(o, x, muro ? o.y + 1.4 : o.y1 - 0.2, s * (0.3 - o.meioLarg), AMBAR, 5, 0.3, 0.8, 0.3);
  }
  for (const o of p.obstaculos) if (o.tipo !== 'barril') bioma[o.tipo]?.(o);

  const escondidas = new THREE.Matrix4().makeScale(0, 0, 0), M = new THREE.Matrix4();
  const por = ([lote, j], m) => { const i = lote.l[j].i; lote.malha.setMatrixAt(i, m); lote.malha.instanceMatrix.needsUpdate = true; };
  return {
    atualizar(m, t) {
      ctx.pulso.color.setScalar(0.6 + 0.55 * Math.max(0, Math.sin(t * 6)));
      // a garagem também vê o vermelho
      sinais[0].visible &&= m.tempo <= 0;
      sinais[1].visible &&= m.tempo > 0;
      for (const { c, a, b } of caixas) {
        const pega = m.caixas[c.id] > m.tempo;
        const y = c.y + c.alt + Math.sin(t * 2.1 + c.id) * 0.2;
        const mat = pega ? escondidas : matriz(c.x, y, c.z, t * 0.9 + c.id, 0, 0, 1.2);
        M.copy(mat); por(a, M); por(b, M);
      }
      for (const { o, a } of barris) {
        const some = m.barris[o.id] > m.tempo;
        por(a, some ? escondidas : matriz(o.x, o.y - 0.05, o.z, o.id * 2.3));
      }
    },
  };
}
