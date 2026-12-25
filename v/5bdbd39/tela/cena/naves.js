// A frota: as naves montadas, as chapas presas nelas e a sucata que fica pelo caminho. As chapas saem da vida das peças, que
// todo mundo recebe igual: cada tela vê as mesmas caírem, sem a rede mandar nada.
import { rolar } from '../../nucleo/combate.js';
import { NAVES, PECAS } from '../../nucleo/dados/naves.js';
import { THREE } from './base.js';
import { armaDe } from './naves/armas.js';
import { ambientar, criarMetalNave, profundidade } from './naves/material.js';
import { modeloDe } from './naves/modelos.js';

export const CORES = ['#b4472a', '#1c848c', '#cf981e', '#637f2a', '#8a3a7c', '#9a2036', '#d6cbac', '#2f6b42'];
// cada nave com a sua cor; a do jogador vem primeiro
export function corDe(m, j) { return CORES[(m.naves.filter((o) => !o.robo).indexOf(j) >= 0 ? j.id - 1 : 7 - (m.naves.indexOf(j) % 7)) % CORES.length]; }

const LONGE = [16, 30, 48]; // daqui em diante a nave perde as miudezas
const DETALHADAS = [0, 1, 4]; // e só as mais próximas as têm: no celular, a do jogador
const NO_CHAO = [160, 320, 460], VOANDO = 90, GRANDES = 20;
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), E = new THREE.Vector3(), V = new THREE.Vector3(), W = new THREE.Vector3(), cor = new THREE.Color();
const acaso = (n) => (Math.random() - 0.5) * 2 * n;

// todas as chapas soltas, de todas as naves, num lote só
function criarSoltas(cena) {
  const material = criarMetalNave();
  material.side = THREE.DoubleSide;
  const malha = new THREE.BatchedMesh(NO_CHAO[2] + VOANDO + 1, 90000, 3, material);
  malha.frustumCulled = false; malha.receiveShadow = true; malha.sortObjects = false;
  const formas = new Map(), livres = [];
  let feitas = 0;
  cena.add(malha);
  return {
    malha, livres,
    // as formas de um modelo entram no lote na primeira vez que ele aparece
    formasDe(mod) {
      let l = formas.get(mod);
      if (!l) formas.set(mod, (l = mod.chapas.map((c) => malha.addGeometry(c.geoLonge))));
      return l;
    },
    pegar(forma) {
      let id = livres.pop();
      if (id === undefined) { if (feitas >= NO_CHAO[2] + VOANDO) return -1; id = malha.addInstance(forma); feitas++; } else malha.setGeometryIdAt(id, forma);
      malha.setVisibleAt(id, true);
      return id;
    },
    largar(id) { malha.setVisibleAt(id, false); livres.push(id); },
    pintar(id, c, fuligem) { malha.setColorAt(id, cor.set(c.cor).multiplyScalar(1 - Math.min(1, fuligem) * 0.3)); },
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
  const soltas = criarSoltas(cena);
  // sem desenho múltiplo cada chapa solta vira um desenho: guarda bem menos
  const multiplo = palco.renderizador.extensions.has('WEBGL_multi_draw');
  const sombraForma = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), sombraMaterial = new THREE.MeshBasicMaterial({ map: mancha(), transparent: true, opacity: 0.62, depthWrite: false, color: '#000' });
  let naves = [];
  const voando = [], noChao = []; // chapas no ar e as que já pousaram
  const grandes = [];
  let pista = null, perto = P.clone();

  function criar(dados, armas, corNave) {
    const mod = modeloDe(dados.id);
    const metal = criarMetalNave({ cor: corNave, pivo: mod.pivo });
    // um texel por chapa: está lá, quanto empenou, quanta fuligem
    const vagas = mod.chapas.length, estado = new THREE.DataTexture(new Float32Array(vagas * 4), vagas, 1, THREE.RGBAFormat, THREE.FloatType);
    for (let i = 0; i < mod.chapas.length; i++) estado.image.data[i * 4] = 1;
    estado.needsUpdate = true;
    const metalChapa = criarMetalNave({ chapas: true, estado, cor: corNave });
    const grupo = new THREE.Group();
    const por = (forma, material = metal, pai = grupo) => { const o = new THREE.Mesh(forma, material); o.castShadow = true; o.receiveShadow = true; pai.add(o); return o; };
    const tudo = por(mod.tudo); // inteira, o esqueleto é um desenho só
    const casco = por(mod.formas.casco);
    const pecas = PECAS.map((p) => por(mod.formas[p]));
    const chapeado = por(mod.chapeado, metalChapa);
    chapeado.customDepthMaterial = profundidade(metalChapa);
    const canos = dados.encaixes.map((e, i) => {
      const a = armaDe(armas[i]), o = new THREE.Group();
      por(e.dir === 'torre' ? a.comPedestal() : a.forma, metal, o).castShadow = false;
      o.position.set(e.x, e.y + 0.12, e.z);
      if (e.dir === 'tras') o.rotation.y = Math.PI;
      o.userData.boca = a.boca;
      grupo.add(o);
      return o;
    });
    const sombra = new THREE.Mesh(sombraForma, sombraMaterial);
    sombra.renderOrder = 1;
    const chapas = mod.chapas.map((c) => ({ presa: true, torta: 0, vira: acaso(1) }));
    const nave = {
      dados, mod, cor: corNave, metal, grupo, tudo, casco, pecas, chapeado, estado, canos, sombra, chapas, bocas: mod.bocas, j: null, pronta: false,
      vel: { x: 0, y: 0, z: 0 },
      // `giros`: para onde a torre olha, em relação ao casco
      atualizar(j, t, giros, dt = 0.016) {
        nave.j = j;
        const inteira = j.vida.every((v) => v > 0);
        const longinha = !!nave.distante, formas = longinha ? mod.simples : mod.formas;
        tudo.geometry = longinha ? mod.longe : mod.tudo; casco.geometry = formas.casco; chapeado.geometry = longinha ? mod.chapeadoLonge : mod.chapeado;
        chapeado.castShadow = palco.nivel === 2;
        // no aparelho comum as de longe ficam só com a mancha no chão: a sombra delas custa um desenho a mais cada
        for (const o of [tudo, casco, ...pecas]) o.castShadow = palco.nivel === 2 || !longinha;
        tudo.visible = inteira; casco.visible = !inteira;
        pecas.forEach((o, i) => {
          o.geometry = formas[PECAS[i]];
          o.visible = !inteira && j.vida[i] > 0;
          const parte = j.vida[i] / dados.pecas[PECAS[i]].vida;
          // peça por um fio balança
          const treme = o.visible && parte < 0.4 ? (0.4 - parte) * 0.12 : 0;
          o.rotation.x = Math.sin(t * 37 + i) * treme; o.rotation.z = Math.sin(t * 29 + i * 2) * treme * 0.5;
        });
        canos.forEach((o, i) => {
          const e = dados.encaixes[i];
          o.visible = !(nave.dist > LONGE[palco.nivel] + 5) && (!e.peca || j.vida[PECAS.indexOf(e.peca)] > 0);
          if (e.dir === 'torre') { let f = giros[i] - o.rotation.y; f = Math.atan2(Math.sin(f), Math.cos(f)); o.rotation.y += f * Math.min(1, dt * 14); }
        });
        // o piloto deita o corpo para dentro da curva
        const inclina = metal.userData.uniformes.uPiloto.value;
        inclina.w += ((j.leme ?? 0) * 0.28 - inclina.w) * Math.min(1, dt * 7);
        // logo depois de voltar, pisca devagar: ninguém acerta nem é acertado
        nave.visivel = j.estado === 'voando' && !(j.protegida > 0 && Math.sin(t * 22) < -0.35);
        grupo.visible = nave.visivel;
        sombra.visible = j.estado === 'voando';
        sombraMaterial.opacity = palco.bioma === 'deserto' ? 0.62 : 0.72;
      },
      tirar() {
        cena.remove(grupo, sombra); naves = naves.filter((n) => n !== nave);
        metal.dispose(); metalChapa.dispose(); chapeado.customDepthMaterial.dispose(); estado.dispose();
      },
    };
    nave.formas = soltas.formasDe(mod);
    cena.add(grupo, sombra);
    naves.push(nave);
    return nave;
  }

  // a chapa descola: leva quase toda a velocidade da nave e abre para fora
  function largar(nave, k, forca = 1) {
    const c = nave.mod.chapas[k];
    M.multiplyMatrices(nave.grupo.matrix, c.m).decompose(P, Q, E);
    if (P.distanceToSquared(perto) > 180 * 180) return;
    V.set(0, 1, 0).applyQuaternion(Q); // para fora
    if (voando.length >= VOANDO) pousar(voando.shift());
    const id = soltas.pegar(nave.formas[k]);
    if (id < 0) return;
    const { vel } = nave, leva = 0.84 + Math.random() * 0.09;
    const d = {
      id, c: { cor: c.pintada ? nave.cor : '#ffffff', area: c.area }, x: P.x, y: P.y, z: P.z, q: Q.clone(), e: E.clone(), fuligem: 0.75,
      vx: vel.x * leva + V.x * (4 + Math.random() * 4) * forca, vy: vel.y * 0.5 + V.y * 4 * forca + 3 + Math.random() * 3.5, vz: vel.z * leva + V.z * (4 + Math.random() * 4) * forca,
      eixo: new THREE.Vector3(acaso(1), acaso(1), acaso(1)).normalize(), giro: 6 + Math.random() * 9, quiques: 0, idade: 0,
    };
    soltas.malha.setMatrixAt(id, M); soltas.pintar(id, d.c, d.fuligem);
    voando.push(d);
  }
  function pousar(d) {
    // deita no chão, um pouco enterrada
    pista?.normal(d.x, d.z, chao); W.set(...chao);
    V.set(0, 1, 0).applyQuaternion(d.q); if (V.dot(W) < 0) W.negate();
    d.q.premultiply(Q.setFromUnitVectors(V, W.addScaledVector(V, 0.18).normalize()));
    d.y = (pista?.superficie(d.x, d.z) ?? d.y) + 0.05;
    soltas.malha.setMatrixAt(d.id, M.compose(P.set(d.x, d.y, d.z), d.q, d.e));
    soltas.pintar(d.id, d.c, 0.55);
    noChao.push(d);
    while (noChao.length > (multiplo ? NO_CHAO[palco.nivel] : 40)) soltas.largar(noChao.shift().id);
  }
  const chao = [0, 1, 0];

  // peça grande arrancada: o esqueleto dela rola pela pista
  function soltarPeca(id, i, e) {
    const nave = naves.find((n) => n.j?.id === id);
    if (!nave) return;
    const q = nave.dados.pecas[PECAS[i]];
    const o = new THREE.Group(), malha = new THREE.Mesh(nave.mod.formas[PECAS[i]], nave.metal);
    malha.position.set(-q.x, -q.y, -q.z); malha.castShadow = true;
    o.add(malha); o.position.set(e.x, e.y, e.z); o.quaternion.copy(nave.grupo.quaternion);
    cena.add(o);
    grandes.push({ o, x: e.x, y: e.y, z: e.z, vx: e.vx * 1.25, vy: e.vy * 0.8, vz: e.vz * 1.25, eixo: new THREE.Vector3(acaso(0.4), acaso(0.5), 1).normalize(), giro: 7 + Math.random() * 5 });
    if (grandes.length > GRANDES) cena.remove(grandes.shift().o);
  }

  function atualizar(m, dt, eu) {
    pista = m.pista;
    if (eu) perto.set(eu.x, eu.y, eu.z);
    ambientar(palco.bioma, performance.now() / 1000);
    // quem ganha as miudezas: as mais próximas, até o limite do aparelho
    for (const n of naves) n.dist = n.grupo.position.distanceTo(perto);
    [...naves].sort((a, b) => a.dist - b.dist).forEach((n, i) => { n.distante = naves.length > 1 && (i >= DETALHADAS[palco.nivel] || n.dist > LONGE[palco.nivel] + (n.distante ? 0 : 5)); });
    for (const nave of naves) {
      const { j } = nave;
      if (!j) continue;
      if (j.vx !== undefined && j.estado === 'voando') { nave.vel.x = j.vx; nave.vel.y = j.vy; nave.vel.z = j.vz; }
      nave.grupo.updateMatrix();
      const foi = nave.pronta && j.estado === 'fora' && nave.antes === 'voando';
      nave.antes = j.estado;
      const casco = Math.max(0, j.casco ?? nave.dados.casco) / nave.dados.casco;
      const parte = nave.dados.pecas, dados = nave.estado.image.data;
      let mudou = false;
      for (let k = 0; k < nave.chapas.length; k++) {
        const s = nave.chapas[k], c = nave.mod.chapas[k];
        const vida = c.p < 0 ? casco : j.vida[c.p] / parte[PECAS[c.p]].vida;
        const fica = vida > c.limiar;
        if (foi) { if (s.presa && k % 2) largar(nave, k, 2.4); continue; } // explodiu: metade vira sucata, o resto queima
        if (fica !== s.presa) {
          if (!fica && nave.pronta && j.estado === 'voando') { largar(nave, k); if (c.area > 0.14) faiscas(P.x, P.y, P.z, 5, nave.vel.x * 0.8, 3, nave.vel.z * 0.8); }
          s.presa = fica; s.torta = 0;
        }
        // a próxima da fila já está meio solta: empena e bate no vento
        if (fica) s.torta += ((vida < c.limiar + 0.09 && vida < 0.999 ? 1 : 0) - s.torta) * Math.min(1, dt * 6);
        const v = fica ? 1 : 0, torta = s.torta > 0.02 ? s.torta : 0, suja = fica ? Math.min(0.8, (1 - vida) * 0.55 + torta * 0.2) : 0;
        if (dados[k * 4] !== v || Math.abs(dados[k * 4 + 1] - torta) > 0.02 || Math.abs(dados[k * 4 + 2] - suja) > 0.04) { dados[k * 4] = v; dados[k * 4 + 1] = torta; dados[k * 4 + 2] = suja; mudou = true; }
      }
      if (mudou) nave.estado.needsUpdate = true;
      nave.pronta = true;
    }

    // no ar: giram para o reflexo piscar, quicam duas ou três vezes e ficam
    for (let i = voando.length - 1; i >= 0; i--) {
      const d = voando[i];
      d.idade += dt;
      const k = Math.exp(-0.55 * dt);
      d.vx *= k; d.vz *= k; d.vy -= 19 * dt;
      d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      d.q.premultiply(Q.setFromAxisAngle(d.eixo, d.giro * dt));
      if (pista.parede(d.x, d.z) > 0) { d.vx *= -0.3; d.vz *= -0.3; d.x += d.vx * dt * 3; d.z += d.vz * dt * 3; }
      const y = pista.superficie(d.x, d.z);
      if (d.y < y + 0.05) {
        const liquido = pista.liquidoEm(d.x, d.z);
        if (liquido) { faiscas(d.x, y, d.z, liquido === 2 ? 3 : 0, 0, 4, 0); voando.splice(i, 1); soltas.largar(d.id); continue; }
        d.y = y + 0.05;
        const forte = -d.vy, v = Math.hypot(d.vx, d.vz);
        if (d.quiques < 3) { quicou(d.x, d.y, d.z, Math.min(1, (forte + v * 0.12) / 14) * Math.min(1, d.c.area * 3 + 0.3)); if (v > 14) faiscas(d.x, d.y, d.z, 3, d.vx * 0.5, 2, d.vz * 0.5); }
        d.quiques++;
        d.vy = Math.abs(d.vy) * 0.38 + (v > 12 ? Math.random() * 2.5 : 0); d.vx *= 0.62; d.vz *= 0.62; d.giro *= 0.7;
        if (d.quiques > 6 || (v < 3 && forte < 3)) { voando.splice(i, 1); pousar(d); continue; }
      }
      if (d.idade > 6) { voando.splice(i, 1); pousar(d); continue; }
      soltas.malha.setMatrixAt(d.id, M.compose(P.set(d.x, d.y, d.z), d.q, d.e));
    }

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

  // monta as outras naves aos poucos enquanto se está na garagem, para a largada não engasgar
  const faltam = NAVES.map((n) => n.id);
  let quente = null;
  const aquecer = () => (quente ??= (async () => { for (const id of faltam) { await new Promise((ok) => setTimeout(ok, 30)); soltas.formasDe(modeloDe(id)); } })());
  // um material de cada tipo fica sempre vivo: sem dono, o Three.js joga fora o programa e a próxima corrida compila de novo
  const viveiro = new THREE.Group(), um = new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RGBAFormat, THREE.FloatType);
  um.needsUpdate = true;
  for (const m of [criarMetalNave(), criarMetalNave({ chapas: true, estado: um })]) { const o = new THREE.Mesh(sombraForma, m); o.visible = false; o.receiveShadow = true; viveiro.add(o); }
  cena.add(viveiro);

  return {
    criar, aquecer,
    soltarPeca,
    atualizar,
    limpar() {
      for (const n of [...naves]) n.tirar();
      for (const d of [...voando.splice(0), ...noChao.splice(0)]) soltas.largar(d.id);
      for (const d of grandes.splice(0)) cena.remove(d.o);
    },
    get contas() { return { voando: voando.length, noChao: noChao.length, presas: naves.map((n) => n.chapas.filter((c) => c.presa).length) }; },
    get pousadas() { return noChao.map((d) => [d.x, d.y, d.z]); },
  };
}
