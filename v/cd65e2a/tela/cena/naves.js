// A frota: as naves montadas, as chapas presas nelas e a sucata que fica pelo caminho. As chapas saem da vida das peças, que
// todo mundo recebe igual: cada tela vê as mesmas caírem, sem a rede mandar nada.
import { rolar } from '../../nucleo/combate.js';
import { PECAS } from '../../nucleo/dados/naves.js';
import { METAL_COMUM, THREE, criarMetal } from './base.js';
import { armaDe } from './naves/armas.js';
import { DA_NAVE, modeloDe } from './naves/modelos.js';
import { FORMAS, FORMAS_LEVES } from './naves/pele.js';

export const CORES = ['#a8482c', '#2f5f70', '#b8892c', '#5f7038', '#4d5f86', '#74303c', '#c0b59c', '#3f464c'];
// cada nave com a sua cor; a do jogador vem primeiro
export function corDe(m, j) { return CORES[(m.naves.filter((o) => !o.robo).indexOf(j) >= 0 ? j.id - 1 : 7 - (m.naves.indexOf(j) % 7)) % CORES.length]; }

const LONGE = [16, 30, 48]; // daqui em diante a nave perde as miudezas
const PRESAS = 640, NO_CHAO = [160, 320, 460], VOANDO = 90, GRANDES = 20;
const M = new THREE.Matrix4(), T = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), E = new THREE.Vector3(), V = new THREE.Vector3(), W = new THREE.Vector3(), cor = new THREE.Color();
const acaso = (n) => (Math.random() - 0.5) * 2 * n;

// uma leva de chapas da mesma forma
function criarLote(cena, material, forma, quantas) {
  const g = forma.clone();
  const estado = new THREE.InstancedBufferAttribute(new Float32Array(quantas * 3), 3), recorte = new THREE.InstancedBufferAttribute(new Float32Array(quantas * 4), 4);
  g.setAttribute('estado', estado); g.setAttribute('recorte', recorte);
  const malha = new THREE.InstancedMesh(g, material, quantas);
  malha.instanceMatrix.setUsage(THREE.DynamicDrawUsage); estado.setUsage(THREE.DynamicDrawUsage);
  malha.setColorAt(0, cor.set('#fff'));
  malha.frustumCulled = false; malha.receiveShadow = true;
  malha.count = 0;
  cena.add(malha);
  return {
    malha, estado, recorte,
    pintar(i, c, fuligem) { malha.setColorAt(i, cor.set(c.cor)); estado.setXYZ(i, c.metal, c.pintura, fuligem); recorte.setXYZW(i, ...c.recorte); malha.instanceColor.needsUpdate = estado.needsUpdate = recorte.needsUpdate = true; },
  };
}

const mancha = () => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 4, 32, 32, 32);
  g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(0.55, 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
};

export function criarFrota(palco, { quicou = () => {}, faiscas = () => {} } = {}) {
  const { cena } = palco;
  const metal = METAL_COMUM(), daChapa = criarMetal({ instancia: true, calor: true, side: THREE.DoubleSide });
  const presas = FORMAS_LEVES.map((f) => criarLote(cena, daChapa, f, PRESAS));
  const soltas = FORMAS.map((f) => criarLote(cena, daChapa, f, NO_CHAO[2]));
  // só no aparelho forte as chapas fazem a própria sombra; nos outros basta a do esqueleto
  const sombrear = (n) => { for (const l of [...presas, ...soltas]) l.malha.castShadow = n === 2; };
  sombrear(palco.nivel); palco.aoTrocarNivel(sombrear);
  const sombraForma = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), sombraMaterial = new THREE.MeshBasicMaterial({ map: mancha(), transparent: true, opacity: 0.62, depthWrite: false, color: '#000' });
  let naves = [];
  const voando = []; // chapas no ar
  const lugar = [0, 0, 0, 0]; // onde a próxima chapa solta de cada forma entra (as antigas dão lugar)
  const grandes = [];
  let pista = null, perto = P.clone();

  function criar(dados, armas, corNave) {
    const mod = modeloDe(dados.id);
    const grupo = new THREE.Group();
    const por = (forma, pai = grupo) => { const o = new THREE.Mesh(forma, metal); o.castShadow = true; o.receiveShadow = true; pai.add(o); return o; };
    const tudo = por(mod.tudo); // inteira, a nave é um desenho só
    const longe = por(mod.longe); longe.castShadow = false;
    const casco = por(mod.formas.casco);
    const pecas = PECAS.map((p) => por(mod.formas[p]));
    const canos = dados.encaixes.map((e, i) => {
      const a = armaDe(armas[i]), o = new THREE.Group();
      por(e.dir === 'torre' ? a.comPedestal() : a.forma, o).castShadow = false;
      o.position.set(e.x, e.y + 0.12, e.z);
      if (e.dir === 'tras') o.rotation.y = Math.PI;
      o.userData.boca = a.boca;
      grupo.add(o);
      return o;
    });
    const sombra = new THREE.Mesh(sombraForma, sombraMaterial);
    sombra.renderOrder = 1;
    // cada chapa tem o seu lugar no lote da forma dela
    const chapas = mod.chapas.map((c) => ({ c: c.cor === DA_NAVE ? { ...c, cor: corNave } : c, presa: true, torta: 0, vira: acaso(1), quer: 0 }));
    const nave = {
      dados, cor: corNave, grupo, tudo, casco, pecas, canos, sombra, chapas, bocas: mod.bocas, j: null, pronta: false,
      vel: { x: 0, y: 0, z: 0 },
      // `giros`: para onde a torre olha, em relação ao casco
      atualizar(j, t, giros, dt = 0.016) {
        nave.j = j;
        const inteira = j.vida.every((v) => v > 0);
        // de longe, só o corpo e as chapas
        const longinha = !!nave.distante;
        longe.visible = longinha; tudo.visible = inteira && !longinha; casco.visible = !inteira && !longinha;
        pecas.forEach((o, i) => {
          o.visible = !inteira && !longinha && j.vida[i] > 0;
          const parte = j.vida[i] / dados.pecas[PECAS[i]].vida;
          // peça por um fio balança
          const treme = o.visible && parte < 0.4 ? (0.4 - parte) * 0.12 : 0;
          o.rotation.x = Math.sin(t * 37 + i) * treme; o.rotation.z = Math.sin(t * 29 + i * 2) * treme * 0.5;
        });
        canos.forEach((o, i) => {
          const e = dados.encaixes[i];
          o.visible = !longinha && (!e.peca || j.vida[PECAS.indexOf(e.peca)] > 0);
          if (e.dir === 'torre') { let f = giros[i] - o.rotation.y; f = Math.atan2(Math.sin(f), Math.cos(f)); o.rotation.y += f * Math.min(1, dt * 14); }
        });
        // logo depois de voltar, pisca devagar: ninguém acerta nem é acertado
        nave.visivel = j.estado === 'voando' && !(j.protegida > 0 && Math.sin(t * 22) < -0.35);
        grupo.visible = nave.visivel;
        sombra.visible = j.estado === 'voando';
        sombraMaterial.opacity = palco.bioma === 'deserto' ? 0.62 : 0.72;
      },
      tirar() { cena.remove(grupo, sombra); naves = naves.filter((n) => n !== nave); },
    };
    cena.add(grupo, sombra);
    naves.push(nave);
    return nave;
  }

  // a chapa descola: leva quase toda a velocidade da nave e abre para fora
  function largar(nave, k, forca = 1) {
    const { c } = nave.chapas[k];
    M.multiplyMatrices(nave.grupo.matrix, c.m).decompose(P, Q, E);
    if (P.distanceToSquared(perto) > 180 * 180) return;
    V.set(0, 1, 0).applyQuaternion(Q); // para fora
    if (voando.length >= VOANDO) pousar(voando.shift());
    const { vel } = nave, leva = 0.84 + Math.random() * 0.09;
    voando.push({
      c, x: P.x, y: P.y, z: P.z, q: Q.clone(), e: E.clone(), fuligem: Math.min(1.6, c.fuligem + 0.75),
      vx: vel.x * leva + V.x * (4 + Math.random() * 4) * forca, vy: vel.y * 0.5 + V.y * 4 * forca + 3 + Math.random() * 3.5, vz: vel.z * leva + V.z * (4 + Math.random() * 4) * forca,
      eixo: new THREE.Vector3(acaso(1), acaso(1), acaso(1)).normalize(), giro: 6 + Math.random() * 9, quiques: 0, idade: 0,
    });
  }
  const reserva = () => NO_CHAO[palco.nivel] >> 2;
  function pousar(d) {
    const f = d.c.forma, lote = soltas[f], n = Math.min(reserva() * 2, NO_CHAO[2]);
    const i = lugar[f] % n; lugar[f] = i + 1;
    lote.malha.count = Math.max(lote.malha.count, i + 1);
    // deita no chão, um pouco enterrada
    pista?.normal(d.x, d.z, chao); W.set(...chao);
    V.set(0, 1, 0).applyQuaternion(d.q); if (V.dot(W) < 0) W.negate();
    d.q.premultiply(Q.setFromUnitVectors(V, W.addScaledVector(V, 0.18).normalize()));
    M.compose(P.set(d.x, (pista?.superficie(d.x, d.z) ?? d.y) + 0.03, d.z), d.q, d.e);
    lote.malha.setMatrixAt(i, M); lote.pintar(i, d.c, Math.min(0.75, d.fuligem));
    lote.malha.instanceMatrix.needsUpdate = true;
  }
  const chao = [0, 1, 0];

  // peça grande arrancada: o esqueleto dela rola pela pista
  function soltarPeca(id, i, e) {
    const nave = naves.find((n) => n.j?.id === id);
    if (!nave) return;
    const forma = modeloDe(nave.dados.id).formas[PECAS[i]], q = nave.dados.pecas[PECAS[i]];
    const o = new THREE.Group(), malha = new THREE.Mesh(forma, metal);
    malha.position.set(-q.x, -q.y, -q.z); malha.castShadow = true;
    o.add(malha); o.position.set(e.x, e.y, e.z); o.quaternion.copy(nave.grupo.quaternion);
    cena.add(o);
    grandes.push({ o, x: e.x, y: e.y, z: e.z, vx: e.vx * 1.25, vy: e.vy * 0.8, vz: e.vz * 1.25, eixo: new THREE.Vector3(acaso(0.4), acaso(0.5), 1).normalize(), giro: 7 + Math.random() * 5 });
    if (grandes.length > GRANDES) cena.remove(grandes.shift().o);
  }

  function atualizar(m, dt, eu) {
    pista = m.pista;
    if (eu) perto.set(eu.x, eu.y, eu.z);
    const n = presas.map(() => 0);
    for (const nave of naves) {
      const { j } = nave;
      if (!j) continue;
      if (j.vx !== undefined && j.estado === 'voando') { nave.vel.x = j.vx; nave.vel.y = j.vy; nave.vel.z = j.vz; }
      nave.grupo.updateMatrix();
      const foi = nave.pronta && j.estado === 'fora' && nave.antes === 'voando';
      nave.antes = j.estado;
      const dist = P.setFromMatrixPosition(nave.grupo.matrix).distanceTo(perto), longe = dist > 130;
      nave.distante = dist > LONGE[palco.nivel] + (nave.distante ? 0 : 5);
      const casco = Math.max(0, j.casco ?? nave.dados.casco) / nave.dados.casco;
      const parte = nave.dados.pecas;
      for (let k = 0; k < nave.chapas.length; k++) {
        const s = nave.chapas[k], { c } = s;
        const vida = c.p < 0 ? casco : j.vida[c.p] / parte[PECAS[c.p]].vida;
        const fica = vida > c.limiar;
        if (foi) { if (s.presa && k % 2) largar(nave, k, 2.4); continue; } // explodiu: metade vira sucata, o resto queima
        if (fica !== s.presa) {
          if (!fica && nave.pronta && j.estado === 'voando') { largar(nave, k); if (c.tam[0] * c.tam[1] > 0.3) faiscas(P.x, P.y, P.z, 5, nave.vel.x * 0.8, 3, nave.vel.z * 0.8); }
          s.presa = fica; s.torta = 0;
        }
        if (!fica || !nave.visivel || ((longe || (nave.distante && !palco.nivel)) && k % 3 === 0)) continue;
        // a próxima da fila já está meio solta: empena e bate no vento
        s.torta += ((vida < c.limiar + 0.09 && vida < 0.999 ? 1 : 0) - s.torta) * Math.min(1, dt * 6);
        const lote = presas[c.forma], i = n[c.forma]++;
        if (i >= PRESAS) continue;
        if (s.torta > 0.02) {
          const bate = s.torta * (0.3 + 0.14 * Math.sin(performance.now() * 0.047 + k * 1.7));
          T.makeRotationZ(bate); T.setPosition(-0.5 + 0.5 * Math.cos(bate), 0.5 * Math.sin(bate) , 0);
          M.multiplyMatrices(nave.grupo.matrix, c.m).multiply(T);
        } else M.multiplyMatrices(nave.grupo.matrix, c.m);
        M.toArray(lote.malha.instanceMatrix.array, i * 16);
        const suja = Math.min(1, c.fuligem + (1 - vida) * 0.35 + s.torta * 0.2);
        const marca = nave.serie * 1000 + k;
        if (lote.dono?.[i] !== marca || Math.abs(lote.suja[i] - suja) > 0.04) { (lote.dono ??= [])[i] = marca; (lote.suja ??= [])[i] = suja; lote.pintar(i, c, suja); }
      }
      nave.pronta = true;
    }
    presas.forEach((l, f) => { l.malha.count = Math.min(PRESAS, n[f]); l.malha.instanceMatrix.needsUpdate = true; });

    // no ar: giram para o reflexo piscar, quicam duas ou três vezes e ficam
    for (let i = voando.length - 1; i >= 0; i--) {
      const d = voando[i];
      d.idade += dt;
      const k = Math.exp(-0.55 * dt);
      d.vx *= k; d.vz *= k; d.vy -= 19 * dt;
      d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      d.q.premultiply(Q.setFromAxisAngle(d.eixo, d.giro * dt));
      d.fuligem = Math.max(d.c.fuligem + 0.3, d.fuligem - dt * 0.7);
      if (pista.parede(d.x, d.z) > 0) { d.vx *= -0.3; d.vz *= -0.3; d.x += d.vx * dt * 3; d.z += d.vz * dt * 3; }
      const y = pista.superficie(d.x, d.z);
      if (d.y < y + 0.05) {
        const liquido = pista.liquidoEm(d.x, d.z);
        if (liquido) { faiscas(d.x, y, d.z, liquido === 2 ? 3 : 0, 0, 4, 0); voando.splice(i, 1); continue; }
        d.y = y + 0.05;
        const forte = -d.vy, v = Math.hypot(d.vx, d.vz);
        if (d.quiques < 3) { quicou(d.x, d.y, d.z, Math.min(1, (forte + v * 0.12) / 14) * Math.min(1, d.c.tam[0] * d.c.tam[1] + 0.3)); if (v > 14) faiscas(d.x, d.y, d.z, 3, d.vx * 0.5, 2, d.vz * 0.5); }
        d.quiques++;
        d.vy = Math.abs(d.vy) * 0.38 + (v > 12 ? Math.random() * 2.5 : 0); d.vx *= 0.62; d.vz *= 0.62; d.giro *= 0.7;
        if (d.quiques > 6 || (v < 3 && forte < 3)) { voando.splice(i, 1); pousar(d); continue; }
      }
      if (d.idade > 6) { voando.splice(i, 1); pousar(d); }
    }
    // as que voam usam o fim do lote das soltas
    const ar = soltas.map((l) => l.malha.count); // depois do laço: alguma pode ter pousado agora
    for (const d of voando) {
      const f = d.c.forma, i = ar[f]++;
      if (i >= NO_CHAO[2]) continue;
      M.compose(P.set(d.x, d.y, d.z), d.q, d.e);
      soltas[f].malha.setMatrixAt(i, M); soltas[f].pintar(i, d.c, d.fuligem);
    }
    soltas.forEach((l, f) => { if (voando.length || l.sobra) l.malha.instanceMatrix.needsUpdate = true; l.sobra = voando.length; });
    soltas.forEach((l, f) => { l.fixas = l.malha.count; l.malha.count = Math.min(NO_CHAO[2], ar[f]); });

    for (const d of grandes) {
      const antes = d.vy;
      if (d.parou) continue;
      rolar(pista, d, dt);
      if (antes < -4 && d.vy > 0) { d.giro *= 0.6; faiscas(d.x, d.y, d.z, 8, d.vx * 0.5, 4, d.vz * 0.5); quicou(d.x, d.y, d.z, 1); }
      const v = Math.hypot(d.vx, d.vz);
      d.o.position.set(d.x, d.y, d.z);
      d.o.quaternion.premultiply(Q.setFromAxisAngle(d.eixo, d.giro * dt * Math.min(1, v / 12)));
      if (v < 0.6 && Math.abs(d.vy) < 0.5) d.parou = true;
    }
  }

  let serie = 0;
  return {
    criar(...a) { const n = criar(...a); n.serie = ++serie; return n; },
    soltarPeca,
    // depois de desenhar, o fim do lote volta a ficar livre para as que ainda voam
    atualizar(m, dt, eu) { soltas.forEach((l) => { if (l.fixas !== undefined) l.malha.count = l.fixas; }); atualizar(m, dt, eu); },
    limpar() {
      for (const n of [...naves]) n.tirar();
      voando.length = 0; lugar.fill(0);
      for (const l of [...presas, ...soltas]) { l.malha.count = 0; l.fixas = 0; l.dono = []; l.suja = []; }
      for (const d of grandes.splice(0)) cena.remove(d.o);
    },
    get contas() { return { voando: voando.length, noChao: soltas.map((l) => l.fixas), presas: presas.map((l) => l.malha.count) }; },
  };
}
