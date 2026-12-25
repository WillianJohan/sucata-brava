// Faíscas, fumaça, tiros, bombas, cabos e a sucata que voa. Lê o mundo e os eventos; não muda nada nele.
import { rolar } from '../../nucleo/combate.js';
import { PECAS } from '../../nucleo/dados/naves.js';
import { THREE, TOON, caixa, contorno, juntar, peca, tubo } from './base.js';
import { pedaco } from './naves.js';

const MAX = 520;
const o3 = new THREE.Object3D();
const cor = new THREE.Color();
const a3 = new THREE.Vector3(), b3 = new THREE.Vector3();

export function criarEfeitos(palco) {
  const { cena } = palco;
  // bolotas (fumaça e fogo) e lascas (faíscas): dois desenhos só
  const criarLote = (forma, material) => {
    const m = new THREE.InstancedMesh(forma, material, MAX);
    m.frustumCulled = false; m.count = 0;
    for (let i = 0; i < MAX; i++) m.setColorAt(i, cor.set('#fff'));
    cena.add(m);
    return { m, l: [] };
  };
  const bolotas = criarLote(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial());
  const lascas = criarLote(new THREE.BoxGeometry(1, 0.12, 0.12), new THREE.MeshBasicMaterial());
  const soltar = (lote, p) => { if (lote.l.length >= MAX) lote.l.shift(); lote.l.push({ vx: 0, vy: 0, vz: 0, idade: 0, vida: 0.6, t0: 0.5, t1: 0, peso: 0, freio: 2, c0: '#fff', ...p }); };
  const acaso = (n) => (Math.random() - 0.5) * 2 * n;
  const faiscas = (x, y, z, n, vx = 0, vz = 0, c = '#ffd75e') => { for (let i = 0; i < n; i++) soltar(lascas, { x, y, z, vx: vx * 0.8 + acaso(16), vy: 3 + Math.random() * 12, vz: vz * 0.8 + acaso(16), vida: 0.25 + Math.random() * 0.35, t0: 1.1, peso: 30, freio: 1, c0: i % 3 ? c : '#fff' }); };
  const fogo = (x, y, z, raio, vx = 0, vz = 0) => {
    const n = Math.round(9 + raio * 2.2);
    for (let i = 0; i < n; i++) soltar(bolotas, { x: x + acaso(raio * 0.2), y: y + Math.random(), z: z + acaso(raio * 0.2), vx: vx * 0.6 + acaso(raio * 2.4), vy: Math.random() * raio * 1.8, vz: vz * 0.6 + acaso(raio * 2.4), vida: 0.35 + Math.random() * 0.5, t0: raio * (0.18 + Math.random() * 0.2), freio: 3.4, c0: ['#fff2a8', '#ffb52e', '#ff6a1f', '#e23b2a'][i % 4], c1: '#4a3436' });
    for (let i = 0; i < 4; i++) soltar(bolotas, { x: x + acaso(1), y: y + 1, z: z + acaso(1), vx: vx * 0.3 + acaso(3), vy: 4 + Math.random() * 4, vz: vz * 0.3 + acaso(3), vida: 1 + Math.random() * 0.7, t0: raio * 0.28, freio: 1.2, c0: '#5a4646', c1: '#a88d7f' });
    faiscas(x, y, z, 12, vx, vz);
  };

  // tiros: um grupo por forma, reaproveitado
  const formas = {
    rebitadora: juntar([caixa(2.6, 0.22, 0.22, '#fff0a0'), caixa(1.2, 0.36, 0.36, '#ffb52e', { x: 0.5 })]),
    bacamarte: juntar([peca(new THREE.IcosahedronGeometry(0.28, 0), '#ffce6b')]),
    arpao: juntar([tubo(0.08, 0.08, 1.6, '#7c8286'), peca(new THREE.ConeGeometry(0.35, 0.9, 5).rotateZ(-Math.PI / 2), '#f6f1e6', { x: 1.1 })]),
    missil: juntar([tubo(0.26, 0.26, 1.7, '#f2f2ea'), peca(new THREE.ConeGeometry(0.26, 0.6, 8).rotateZ(-Math.PI / 2), '#e23b2a', { x: 1.15 }), caixa(0.5, 1, 0.08, '#e23b2a', { x: -0.7 }), caixa(0.5, 0.08, 1, '#e23b2a', { x: -0.7 })]),
    serra: juntar([peca(new THREE.CylinderGeometry(1.15, 1.15, 0.14, 12), '#eee8dc'), ...Array.from({ length: 8 }, (_, i) => caixa(0.5, 0.13, 0.35, '#b8b1a6', { x: Math.cos(i * 0.785) * 1.2, z: Math.sin(i * 0.785) * 1.2, ry: -i * 0.785 + 0.5 })), peca(new THREE.CylinderGeometry(0.35, 0.35, 0.3, 8), '#e23b2a')]),
    bomba: juntar([peca(new THREE.SphereGeometry(1, 10, 8), '#3a3340', { y: 1 }), peca(new THREE.CylinderGeometry(0.25, 0.25, 0.4, 7), '#8a8d90', { y: 2 }), tubo(1.04, 1.04, 0.3, '#ff3b2e', { y: 1, rz: Math.PI / 2 })]),
    oleo: juntar([peca(new THREE.CylinderGeometry(3.6, 3.6, 0.06, 14), '#2c2233', { y: 0.25 }), peca(new THREE.CylinderGeometry(1.8, 1.8, 0.08, 10), '#5b4a78', { y: 0.27, x: 0.9, z: 0.6 })]),
  };
  const brilha = new THREE.MeshBasicMaterial({ vertexColors: true });
  const vivos = new Map(); // id -> objeto na cena
  const usar = (id, tipo) => {
    let o = vivos.get(id);
    if (!o) {
      o = new THREE.Group();
      o.add(new THREE.Mesh(formas[tipo], tipo === 'rebitadora' || tipo === 'bacamarte' ? brilha : TOON));
      if (['serra', 'missil', 'bomba'].includes(tipo)) o.add(contorno(formas[tipo], 0.07));
      cena.add(o); vivos.set(id, o);
    }
    o.usado = true;
    return o;
  };

  const caboMaterial = new THREE.MeshBasicMaterial({ color: '#4b4347' }), raioMaterial = new THREE.MeshBasicMaterial({ color: '#c8fbff' });
  const vara = new THREE.CylinderGeometry(1, 1, 1, 5).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const ligar = (o, a, b, grosso) => { o.position.copy(a); o.lookAt(b); o.scale.set(grosso, grosso, a.distanceTo(b)); };
  const cabos = [], raios = [], ondas = [], sucata = [];
  const ondaMaterial = () => new THREE.MeshBasicMaterial({ color: '#b48cff', transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false });
  const ondaForma = new THREE.RingGeometry(0.82, 1, 36).rotateX(-Math.PI / 2);
  let fumaca = 0;

  return {
    evento(e, m, modelos, foco) {
      const j = e.q ? m.naves.find((n) => n.id === e.q) : null;
      const longe = Math.hypot((e.x ?? j?.x ?? foco.x) - foco.x, (e.z ?? j?.z ?? foco.z) - foco.z);
      if (longe > 260) return;
      const perto = Math.max(0, 1 - longe / 70);
      switch (e.t) {
        case 'raspa': faiscas(e.x, e.y, e.z, Math.round(3 + e.f * 12), (j?.vx ?? 0) * 0.7, (j?.vz ?? 0) * 0.7); if (j === foco) palco.tremer(0.15 + e.f * 0.6); break;
        case 'acerto': faiscas(e.x, e.y, e.z, 5, j.vx, j.vz, '#ffe9a0'); break;
        case 'dano': if (j === foco) palco.tremer(Math.min(0.8, e.d / 50)); break;
        case 'bate': faiscas(e.x, e.y, e.z, 4); break;
        case 'tiro': {
          soltar(bolotas, { x: e.x, y: e.y, z: e.z, vx: j.vx, vz: j.vz, vida: 0.12, t0: e.arma === 'bacamarte' ? 1.3 : 0.7, freio: 0, c0: '#fff2a8' });
          if (j === foco && e.arma === 'bacamarte') palco.tremer(0.4);
          break;
        }
        case 'arco': {
          const alvo = m.naves.find((n) => n.id === e.em);
          a3.set(e.x, e.y, e.z);
          const fim = alvo ? b3.set(alvo.x, alvo.y, alvo.z) : b3.set(e.x + e.dx * 40, e.y, e.z + e.dz * 40);
          let de = a3.clone();
          for (let i = 1; i <= 7; i++) {
            const ate = a3.clone().lerp(fim, i / 7);
            if (i < 7) ate.add(new THREE.Vector3(acaso(1.6), acaso(1.2), acaso(1.6)));
            const o = new THREE.Mesh(vara, raioMaterial);
            ligar(o, de, ate, 0.13);
            cena.add(o); raios.push({ o, vida: 0.22 }); de = ate;
          }
          if (alvo) faiscas(alvo.x, alvo.y, alvo.z, 10, alvo.vx, alvo.vz, '#8df3ff');
          break;
        }
        case 'boom': fogo(e.x, e.y, e.z, e.raio * 0.8); palco.tremer(perto * 1); break;
        case 'solta': {
          const o = pedaco(j.nave, modelos.get(j.id).cor, e.p);
          o.position.set(e.x, e.y, e.z);
          cena.add(o);
          sucata.push({ o, x: e.x, y: e.y, z: e.z, vx: e.vx, vy: e.vy, vz: e.vz, vida: 8, gx: acaso(9), gy: acaso(6), gz: acaso(12) });
          faiscas(e.x, e.y, e.z, 16, j.vx, j.vz); fogo(e.x, e.y, e.z, 1.7, j.vx, j.vz);
          if (j === foco) palco.tremer(0.8);
          break;
        }
        case 'explode': {
          fogo(e.x, e.y, e.z, 6.5, e.vx * 0.3, e.vz * 0.3);
          // o que ainda estava preso voa para todo lado
          PECAS.forEach((p, i) => { if (j.vida[i] <= 0) return; const o = pedaco(j.nave, modelos.get(j.id).cor, i); cena.add(o); sucata.push({ o, x: e.x, y: e.y + 0.5, z: e.z, vx: e.vx * 0.4 + acaso(15), vy: 8 + Math.random() * 12, vz: e.vz * 0.4 + acaso(15), vida: 3.5, gx: acaso(12), gy: acaso(9), gz: acaso(12) }); });
          palco.tremer(j === foco ? 1.2 : perto);
          break;
        }
        case 'perk': if (e.perk === 'pulso') { const o = new THREE.Mesh(ondaForma, ondaMaterial()); o.position.set(e.x, e.y + 0.4, e.z); cena.add(o); ondas.push({ o, t: 0, j }); } break;
        case 'solda': for (let i = 0; i < 14; i++) soltar(lascas, { x: j.x + acaso(2), y: j.y + 0.5, z: j.z + acaso(2), vx: j.vx + acaso(4), vy: 4 + Math.random() * 5, vz: j.vz + acaso(4), vida: 0.6, t0: 0.9, peso: 4, freio: 0.2, c0: '#7dff9a' }); break;
        case 'turbo': for (let i = 0; i < 10; i++) soltar(lascas, { x: j.x, y: j.y, z: j.z, vx: j.vx * 0.5 + acaso(8), vy: Math.random() * 6, vz: j.vz * 0.5 + acaso(8), vida: 0.4, t0: 1.4, c0: '#4dfff0' }); break;
        case 'caixa': { const c = m.pista.caixas[e.i]; for (let i = 0; i < 12; i++) soltar(bolotas, { x: c.x, y: c.y + 1.7, z: c.z, vx: acaso(9), vy: Math.random() * 9, vz: acaso(9), vida: 0.45, t0: 0.42, peso: 14, c0: i % 2 ? '#39c6c0' : '#fff3cf' }); break; }
      }
    },
    atualizar(m, dt, t, foco) {
      // rastro de poeira, fumaça de avaria e faísca de toco
      if ((fumaca += dt) > 0.04) {
        fumaca = 0;
        for (const j of m.naves) {
          if (j.estado !== 'voando' || Math.hypot(j.x - foco.x, j.z - foco.z) > 150) continue;
          const v = Math.hypot(j.vx, j.vz);
          const { f, u, r } = j.eixos;
          if (v > 25 && !j.noAr) { const chao = m.pista.chao(j.x, j.z); soltar(bolotas, { x: j.x - f[0] * 3 + acaso(1.3), y: chao + 0.2, z: j.z - f[2] * 3 + acaso(1.3), vx: j.vx * 0.12 + acaso(2), vy: 1.5 + Math.random() * 2, vz: j.vz * 0.12 + acaso(2), vida: 0.5 + Math.random() * 0.3, t0: 0.22, t1: 0.75, freio: 1.5, c0: '#f3c88f' }); }
          PECAS.forEach((p, i) => {
            const q = j.dados.pecas[p], parte = j.vida[i] / q.vida;
            if (parte > 0.45 || Math.random() < 0.35) return;
            const [x, y, z] = [0, 1, 2].map((k) => [j.x, j.y, j.z][k] + f[k] * q.x * 0.7 + u[k] * q.y + r[k] * q.z * 0.6);
            if (parte > 0) soltar(bolotas, { x, y, z, vx: j.vx * 0.55, vy: 2, vz: j.vz * 0.55, vida: 0.5, t0: 0.22, t1: 0.6, c0: '#8d7d78' });
            else if (Math.random() < 0.6) soltar(lascas, { x, y, z, vx: j.vx * 0.8 + acaso(5), vy: 2 + Math.random() * 4, vz: j.vz * 0.8 + acaso(5), vida: 0.25, t0: 0.8, peso: 20, c0: '#ffc648' });
            else soltar(bolotas, { x, y, z, vx: j.vx * 0.5, vy: 2.5, vz: j.vz * 0.5, vida: 0.6, t0: 0.3, t1: 0.75, c0: '#4a3f42' });
          });
        }
        for (const p of m.tiros) if (p.tipo === 'missil') soltar(bolotas, { x: p.x, y: p.y, z: p.z, vida: 0.5, t0: 0.4, t1: 0.7, c0: '#fff3e4' });
      }
      for (const lote of [bolotas, lascas]) {
        let n = 0;
        lote.l = lote.l.filter((p) => (p.idade += dt) < p.vida);
        for (const p of lote.l) {
          const k = Math.exp(-p.freio * dt);
          p.vx *= k; p.vz *= k; p.vy = p.vy * k - p.peso * dt;
          p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
          const a = p.idade / p.vida;
          o3.position.set(p.x, p.y, p.z);
          if (lote === lascas) { o3.scale.set(p.t0 * (1 - a), 1, 1); o3.quaternion.setFromUnitVectors(a3.set(1, 0, 0), b3.set(p.vx, p.vy, p.vz).normalize()); }
          else { o3.rotation.set(p.idade * 3, p.x, 0); o3.scale.setScalar(Math.max(0.01, p.t1 ? (p.t0 + (p.t1 - p.t0) * a) * Math.min(1, (1 - a) * 2.5) : p.t0 * (1 - a * a))); }
          o3.updateMatrix(); lote.m.setMatrixAt(n, o3.matrix);
          cor.set(p.c0); if (p.c1) cor.lerp(a3b.set(p.c1), a);
          lote.m.setColorAt(n++, cor);
        }
        lote.m.count = n;
        lote.m.instanceMatrix.needsUpdate = true; lote.m.instanceColor.needsUpdate = true;
      }
      for (const o of vivos.values()) o.usado = false;
      for (const p of m.tiros) {
        const o = usar(p.id, p.tipo);
        o.position.set(p.x + (p.ex ?? 0), p.y, p.z + (p.ez ?? 0));
        o.rotation.y = p.tipo === 'serra' ? t * 24 : -Math.atan2(p.vz, p.vx);
      }
      for (const b of m.minas) { const o = usar(b.id, b.tipo); o.position.set(b.x, b.y, b.z); if (b.tipo === 'bomba') o.scale.setScalar(1.15 + 0.12 * Math.sin(t * 10)); }
      for (const [id, o] of vivos) if (!o.usado) { cena.remove(o); vivos.delete(id); }

      while (cabos.length < m.cabos.length) { const o = new THREE.Mesh(vara, caboMaterial); cena.add(o); cabos.push(o); }
      cabos.forEach((o, i) => {
        const c = m.cabos[i], de = c && m.naves.find((n) => n.id === c.de), para = c && m.naves.find((n) => n.id === c.para);
        o.visible = !!(de && para);
        if (o.visible) ligar(o, a3.set(de.x, de.y + 0.5, de.z), b3.set(para.x, para.y + 0.3, para.z), 0.09);
      });
      for (const l of [raios]) for (let i = l.length - 1; i >= 0; i--) if ((l[i].vida -= dt) <= 0) { cena.remove(l[i].o); l.splice(i, 1); }
      for (let i = ondas.length - 1; i >= 0; i--) {
        const w = ondas[i];
        w.t += dt;
        w.o.position.set(w.j.x, w.j.y, w.j.z);
        w.o.scale.setScalar(2 + w.t * 62); w.o.material.opacity = 0.7 * (1 - w.t / 0.4);
        if (w.t > 0.4) { cena.remove(w.o); w.o.material.dispose(); ondas.splice(i, 1); }
      }
      for (let i = sucata.length - 1; i >= 0; i--) {
        const d = sucata[i];
        const antes = d.vy;
        rolar(m.pista, d, dt);
        if (antes < -4 && d.vy > 0) { d.gx *= 0.6; d.gy *= 0.6; d.gz *= 0.6; faiscas(d.x, d.y, d.z, 3, d.vx * 0.5, d.vz * 0.5); }
        const v = Math.min(1, Math.hypot(d.vx, d.vz) / 12);
        d.o.position.set(d.x, d.y, d.z);
        d.o.rotation.x += d.gx * dt * v; d.o.rotation.y += d.gy * dt * v; d.o.rotation.z += d.gz * dt * v;
        if ((d.vida -= dt) < 0.4) d.o.scale.setScalar(Math.max(0.01, d.vida / 0.4));
        if (d.vida <= 0) { cena.remove(d.o); sucata.splice(i, 1); }
      }
    },
    limpar() {
      bolotas.l = []; lascas.l = [];
      for (const o of vivos.values()) cena.remove(o);
      vivos.clear();
      for (const l of [raios, ondas, sucata]) for (const d of l.splice(0)) cena.remove(d.o);
      for (const o of cabos.splice(0)) cena.remove(o);
    },
  };
}
const a3b = new THREE.Color();
