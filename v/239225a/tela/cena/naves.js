// A frota: as naves montadas, as chapas presas nelas e a sucata que fica pelo caminho. As chapas saem da vida das peças, que
// todo mundo recebe igual: cada tela vê as mesmas caírem, sem a rede mandar nada.
import { rolar } from '../../nucleo/combate.js';
import { ELEMENTOS, RARIDADES } from '../../nucleo/dados/armas.js';
import { CORES, NAVES, PECAS } from '../../nucleo/dados/naves.js';
import { THREE } from './base.js';
import { armaDe, elementoDe, folga } from './naves/armas.js';
import { ambientar, criarMetalNave } from './naves/material.js';
import { CAMPOS, VAGA_ARMA, VAGA_CHAPA, modeloDe } from './naves/modelos.js';
import { Molde, TIPO } from './naves/oficina.js';
import { estufar } from './tinta.js';

// cada nave com a sua cor: a que a pessoa escolheu, ou a da vaga dela; robô fica com as que sobram
// e a cor fica com a nave, mesmo que a pessoa saia e um robô assuma
export const corDaPessoa = (j) => CORES[j.cor] ?? CORES[(j.id - 1) % CORES.length];
const dela = new WeakMap();
export function corDe(m, j) {
  if (!dela.has(j)) {
    const gente = m.naves.filter((o) => o.id < 100), usadas = new Set(gente.map(corDaPessoa)), livres = CORES.filter((c) => !usadas.has(c));
    let k = 0;
    for (const o of m.naves) dela.set(o, o.id < 100 ? corDaPessoa(o) : livres[k++ % livres.length]);
  }
  return dela.get(j);
}

const LONGE = [16, 30, 48]; // daqui em diante a nave perde as miudezas
const DETALHADAS = [0, 1, 4]; // e só as mais próximas as têm: no celular, a do jogador
const NO_CHAO = [24, 60, 140], VOANDO = [16, 30, 60], GRANDES = [2, 4, 10];
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), E = new THREE.Vector3(), V = new THREE.Vector3(), W = new THREE.Vector3(), cor = new THREE.Color();
const COR_RARO = RARIDADES.map((r) => new THREE.Color(r.cor)), COR_ELEM = Object.fromEntries(Object.entries(ELEMENTOS).map(([k, e]) => [k, new THREE.Color(e.cor)])), VIDRO = new THREE.Color('#39324c');
const TRACO_NAVE = 0.045; // grossura do contorno, em metros
const acaso = (n) => (Math.random() - 0.5) * 2 * n;
// escreve na textura de estado só o que mudou de verdade
const marcar = (d, k, v) => { if (Math.abs(d[k] - v) <= 0.015) return false; d[k] = v; return true; };

// a chapa solta é uma só, esticada no tamanho de cada uma que cai
function formaSolta() {
  const g = new Molde(1);
  g.laje([[0.5, 0.03, -0.3], [0.26, 0.03, 0.5], [-0.34, 0.03, 0.44], [-0.5, 0.03, -0.08], [-0.2, 0.03, -0.5]], [0, 1, 0], 0.06, { t: TIPO.tinta, c: '#ffffff' }, { risco: 1 });
  return g.geometria();
}
// todas as chapas soltas, de todas as naves, num desenho só; a mais velha cede o lugar
function criarSoltas(cena) {
  const material = criarMetalNave();
  material.side = THREE.DoubleSide;
  const MAX = NO_CHAO[2] + VOANDO[2];
  const malha = new THREE.InstancedMesh(formaSolta(), material, MAX);
  malha.frustumCulled = false; malha.count = 0;
  malha.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const nada = new THREE.Matrix4().makeScale(0, 0, 0), livres = [];
  for (let i = 0; i < MAX; i++) { malha.setMatrixAt(i, nada); malha.setColorAt(i, cor.set('#fff')); }
  cena.add(malha);
  let feitas = 0;
  return {
    pegar() {
      let id = livres.pop();
      if (id === undefined) { if (feitas >= MAX) return -1; id = feitas++; malha.count = feitas; }
      return id;
    },
    largar(id) { malha.setMatrixAt(id, nada); malha.instanceMatrix.needsUpdate = true; livres.push(id); },
    por(id, m) { malha.setMatrixAt(id, m); malha.instanceMatrix.needsUpdate = true; },
    pintar(id, c, fuligem) { malha.setColorAt(id, cor.set(c).multiplyScalar(1 - Math.min(1, fuligem) * 0.3)); malha.instanceColor.needsUpdate = true; },
  };
}

// a malha de uma nave num nível de detalhe: o casco do modelo e folga para duas armas quaisquer
function malhaDe(mod, det) {
  const atributos = det ? mod.perto : mod.simples, casco = atributos.vaga.length, total = casco + folga(det) * 2;
  const g = new THREE.BufferGeometry();
  for (const [nome, k] of CAMPOS) {
    const a = new Float32Array(total * k);
    a.set(atributos[nome]);
    g.setAttribute(nome, new THREE.BufferAttribute(a, k));
  }
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 6.5);
  // o traço divide tudo com a nave, menos a posição
  const t = new THREE.BufferGeometry();
  for (const [nome] of CAMPOS) t.setAttribute(nome, g.attributes[nome]);
  t.setAttribute('position', new THREE.BufferAttribute(new Float32Array(total * 3), 3));
  t.attributes.position.array.set((mod.traco ??= {})[det] ??= estufar(atributos.position, TRACO_NAVE));
  t.boundingSphere = g.boundingSphere;
  g.userData = { casco, det, traco: t };
  return g;
}
// copia uma arma para o fim da malha, já no encaixe, com a cor da raridade e o brilho do elemento
function copiar(g, de, a, vaga, pos, tras, raro, elem) {
  const { position, normal, color, dados, vaga: vagas, gonzo } = g.attributes;
  const fora = g.userData.traco.attributes.position.array, gordo = (a.traco ??= estufar(a.p, TRACO_NAVE));
  const n = a.ate[raro], s = tras ? -1 : 1, corRaro = COR_RARO[raro], corElem = COR_ELEM[elem];
  for (let i = 0; i < n; i++) {
    const v = de + i, i3 = i * 3, tipo = a.d[i * 4];
    position.array[v * 3] = a.p[i3] * s + pos.x; position.array[v * 3 + 1] = a.p[i3 + 1] + pos.y; position.array[v * 3 + 2] = a.p[i3 + 2] * s + pos.z;
    fora[v * 3] = gordo[i3] * s + pos.x; fora[v * 3 + 1] = gordo[i3 + 1] + pos.y; fora[v * 3 + 2] = gordo[i3 + 2] * s + pos.z;
    normal.array[v * 3] = a.n[i3] * s; normal.array[v * 3 + 1] = a.n[i3 + 1]; normal.array[v * 3 + 2] = a.n[i3 + 2] * s;
    let t = tipo, f = a.d[i * 4 + 3], c = null;
    if (tipo === TIPO.raro) { t = TIPO.tinta; c = corRaro; } else if (tipo === TIPO.elem) { t = corElem ? TIPO.luz : TIPO.vidro; f = corElem ? 0.07 : 0; c = corElem ?? VIDRO; }
    color.array[v * 3] = c ? c.r : a.c[i3]; color.array[v * 3 + 1] = c ? c.g : a.c[i3 + 1]; color.array[v * 3 + 2] = c ? c.b : a.c[i3 + 2];
    dados.array[v * 4] = t; dados.array[v * 4 + 1] = a.d[i * 4 + 1]; dados.array[v * 4 + 2] = a.d[i * 4 + 2]; dados.array[v * 4 + 3] = f;
    vagas.array[v] = vaga; gonzo.array[v * 3] = pos.x; gonzo.array[v * 3 + 1] = pos.y; gonzo.array[v * 3 + 2] = pos.z;
  }
  return n;
}

const mancha = () => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  // disco chapado, de borda limpa
  for (const [r, a] of [[30, 0.8]]) { x.fillStyle = `rgba(0,0,0,${a})`; x.beginPath(); x.arc(32, 32, r, 0, Math.PI * 2); x.fill(); }
  return new THREE.CanvasTexture(c);
};

export function criarFrota(palco, { quicou = () => {}, faiscas = () => {} } = {}) {
  const { cena } = palco;
  const soltas = criarSoltas(cena);
  const sombraForma = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), sombraMaterial = new THREE.MeshBasicMaterial({ map: mancha(), transparent: true, opacity: 0.62, depthWrite: false, color: '#000' });
  const sombras = new THREE.InstancedMesh(sombraForma, sombraMaterial, 16);
  sombras.frustumCulled = false; sombras.renderOrder = 1; sombras.count = 0;
  sombras.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  cena.add(sombras);
  let naves = [], ordem = [];
  const voando = [], noChao = []; // chapas no ar e as que já pousaram
  const grandes = [];
  let pista = null, perto = P.clone();

  function criar(dados, armas, corNave) {
    const mod = modeloDe(dados.id);
    // um texel por vaga: está lá, quanto empenou ou treme, quanta fuligem e o giro da torre
    const vagas = VAGA_CHAPA + mod.chapas.length, estado = new THREE.DataTexture(new Float32Array(vagas * 4), vagas, 1, THREE.RGBAFormat, THREE.FloatType);
    for (let i = 0; i < vagas; i++) estado.image.data[i * 4] = 1;
    estado.needsUpdate = true;
    const metal = criarMetalNave({ estado, cor: corNave, pivo: mod.pivo });
    const sucata = criarMetalNave({ cor: corNave });
    const detalhada = malhaDe(mod, 1), simples = malhaDe(mod, 0);
    const casco = new THREE.Mesh(detalhada, metal), contorno = new THREE.Mesh(detalhada.userData.traco, criarMetalNave({ estado, pivo: mod.pivo, traco: true }));
    contorno.material.userData.uniformes.uPiloto.value = metal.userData.uniformes.uPiloto.value; // o piloto deita com o traço dele
    const grupo = new THREE.Group();
    grupo.add(casco, contorno);
    // os canos não são desenhados à parte: guardam onde fica a boca, para os efeitos
    const canos = dados.encaixes.map((e) => {
      const o = new THREE.Object3D();
      o.position.set(e.x, e.y + 0.12, e.z);
      if (e.dir === 'tras') o.rotation.y = Math.PI;
      return o;
    });
    const vestida = canos.map(() => ({ arma: '', raro: -1, pedido: '', elem: '' }));
    function escrever(g) {
      let fim = g.userData.casco;
      vestida.forEach((v, i) => {
        const e = dados.encaixes[i], a = armaDe(v.arma, g.userData.det, e.dir === 'torre');
        fim += copiar(g, fim, a, VAGA_ARMA + i, canos[i].position, e.dir === 'tras', v.raro, v.elem);
        canos[i].userData.boca = a.boca;
      });
      const t = g.userData.traco;
      g.setDrawRange(0, fim); t.setDrawRange(0, fim);
      for (const [a, k] of [...CAMPOS.map(([nome, k]) => [g.attributes[nome], k]), [t.attributes.position, 3]]) {
        a.clearUpdateRanges(); a.addUpdateRange(g.userData.casco * k, (fim - g.userData.casco) * k); a.needsUpdate = true;
      }
    }
    const sombra = new THREE.Object3D();
    const chapas = mod.chapas.map(() => ({ presa: true, torta: 0 }));
    const nave = {
      dados, mod, cor: corNave, metal, sucata, grupo, estado, canos, sombra, chapas, bocas: mod.bocas, j: null, pronta: false, distante: true, // a malha cheia só sobe para quem vai usá-la
     
      vel: { x: 0, y: 0, z: 0 },
      // chamado todo quadro: só mexe na malha quando a arma, a raridade ou o elemento mudam
      vestirArma(i, arma, raro = 0, elem = '') {
        const v = vestida[i];
        if (!v) return;
        if (v.arma === arma && v.raro === raro && v.pedido === elem) return;
        v.arma = arma; v.raro = raro; v.pedido = elem; v.elem = elementoDe(arma, elem);
        if (vestida.every((o) => o.arma)) { escrever(detalhada); escrever(simples); }
      },
      // `giros`: para onde a torre olha, em relação ao casco
      atualizar(j, t, giros, dt = 0.016) {
        nave.j = j;
        casco.geometry = nave.distante || palco.nivel === 0 ? simples : detalhada;
        contorno.geometry = casco.geometry.userData.traco;
        const d = estado.image.data;
        let mudou = false;
        for (let i = 0; i < PECAS.length; i++) {
          const parte = j.vida[i] / dados.pecas[PECAS[i]].vida, k = (i + 1) * 4;
          // peça por um fio balança
          mudou = marcar(d, k, j.vida[i] > 0 ? 1 : 0) || mudou;
          mudou = marcar(d, k + 1, j.vida[i] > 0 && parte < 0.4 ? (0.4 - parte) * 0.14 : 0) || mudou;
        }
        for (let i = 0; i < canos.length; i++) {
          const e = dados.encaixes[i], o = canos[i], k = (VAGA_ARMA + i) * 4;
          if (e.dir === 'torre') { let f = giros[i] - o.rotation.y; f = Math.atan2(Math.sin(f), Math.cos(f)); o.rotation.y += f * Math.min(1, dt * 14); mudou = marcar(d, k + 3, o.rotation.y) || mudou; }
          o.visible = !e.peca || j.vida[PECAS.indexOf(e.peca)] > 0;
          mudou = marcar(d, k, o.visible ? 1 : 0) || mudou;
        }
        if (mudou) estado.needsUpdate = true;
        const u = metal.userData.uniformes;
        u.uEfeito.value.set(Math.min(1, (j.fogo ?? 0) * 2.5), Math.min(1, (j.acido ?? 0) * 2.5), Math.min(1, (j.frio ?? 0) * 2.5));
        sucata.userData.uniformes.uEfeito.value.copy(u.uEfeito.value);
        // o piloto deita o corpo para dentro da curva
        const inclina = u.uPiloto.value;
        inclina.w += ((j.leme ?? 0) * 0.28 - inclina.w) * Math.min(1, dt * 7);
        // logo depois de voltar, pisca devagar: ninguém acerta nem é acertado
        nave.visivel = j.estado === 'voando' && !(j.protegida > 0 && Math.sin(t * 22) < -0.35);
        grupo.visible = nave.visivel;
        sombra.visible = j.estado === 'voando';
        sombraMaterial.opacity = palco.bioma === 'deserto' ? 0.3 : 0.38;
      },
      tirar() {
        cena.remove(grupo); naves = naves.filter((n) => n !== nave);
        for (const g of [detalhada, simples]) { g.userData.traco.dispose(); g.dispose(); }
        metal.dispose(); contorno.material.dispose(); sucata.dispose(); estado.dispose();
        sombrear();
      },
    };
    armas.forEach((a, i) => nave.vestirArma(i, a, 0, ''));
    cena.add(grupo);
    naves.push(nave);
    return nave;
  }
  // as sombras de todas num desenho só
  function sombrear() {
    let n = 0;
    for (const nave of naves) {
      if (!nave.sombra.visible || n >= 16) continue;
      nave.sombra.updateMatrix();
      sombras.setMatrixAt(n++, nave.sombra.matrix);
    }
    sombras.count = n;
    sombras.instanceMatrix.needsUpdate = true;
  }

  // a chapa descola: leva quase toda a velocidade da nave e abre para fora
  function largar(nave, k, forca = 1) {
    const c = nave.mod.chapas[k];
    M.multiplyMatrices(nave.grupo.matrix, c.m).decompose(P, Q, E);
    if (P.distanceToSquared(perto) > 140 * 140) return;
    V.set(0, 1, 0).applyQuaternion(Q); // para fora
    while (voando.length >= VOANDO[palco.nivel]) pousar(voando.shift());
    let id = soltas.pegar();
    if (id < 0) { if (!noChao.length) return; soltas.largar(noChao.shift().id); id = soltas.pegar(); }
    const { vel } = nave, leva = 0.84 + Math.random() * 0.09;
    const d = {
      id, c: { cor: c.cor ?? nave.cor, area: c.area }, x: P.x, y: P.y, z: P.z, q: Q.clone(), e: new THREE.Vector3(c.larga, 1, c.funda), fuligem: 0.5,
      vx: vel.x * leva + V.x * (4 + Math.random() * 4) * forca, vy: vel.y * 0.5 + V.y * 4 * forca + 3 + Math.random() * 3.5, vz: vel.z * leva + V.z * (4 + Math.random() * 4) * forca,
      eixo: new THREE.Vector3(acaso(1), acaso(1), acaso(1)).normalize(), giro: 6 + Math.random() * 9, quiques: 0, idade: 0,
    };
    soltas.por(id, M.compose(P, d.q, d.e)); soltas.pintar(id, d.c.cor, d.fuligem);
    voando.push(d);
  }
  function pousar(d) {
    // deita no chão, um pouco enterrada
    pista?.normal(d.x, d.z, chao, d.y); W.set(...chao);
    V.set(0, 1, 0).applyQuaternion(d.q); if (V.dot(W) < 0) W.negate();
    d.q.premultiply(Q.setFromUnitVectors(V, W.addScaledVector(V, 0.18).normalize()));
    d.y = (pista?.superficie(d.x, d.z, d.y) ?? d.y) + 0.05;
    soltas.por(d.id, M.compose(P.set(d.x, d.y, d.z), d.q, d.e));
    soltas.pintar(d.id, d.c.cor, 0.55);
    noChao.push(d);
    while (noChao.length > NO_CHAO[palco.nivel]) soltas.largar(noChao.shift().id);
  }
  const chao = [0, 1, 0];

  // peça grande arrancada: o esqueleto dela rola pela pista
  function soltarPeca(id, i, e) {
    const nave = naves.find((n) => n.j?.id === id);
    if (!nave) return;
    const q = nave.dados.pecas[PECAS[i]];
    const o = new THREE.Group(), malha = new THREE.Mesh(nave.mod.partes[PECAS[i]], nave.sucata);
    malha.position.set(-q.x, -q.y, -q.z);
    o.add(malha); o.position.set(e.x, e.y, e.z); o.quaternion.copy(nave.grupo.quaternion);
    cena.add(o);
    grandes.push({ o, x: e.x, y: e.y, z: e.z, vx: e.vx * 1.25, vy: e.vy * 0.8, vz: e.vz * 1.25, eixo: new THREE.Vector3(acaso(0.4), acaso(0.5), 1).normalize(), giro: 7 + Math.random() * 5 });
    while (grandes.length > GRANDES[palco.nivel]) cena.remove(grandes.shift().o);
  }

  function atualizar(m, dt, eu) {
    pista = m.pista;
    if (eu) perto.set(eu.x, eu.y, eu.z);
    ambientar(performance.now() / 1000 % 1000);
    // quem ganha as miudezas: as mais próximas, até o limite do aparelho
    for (const n of naves) n.dist = n.grupo.position.distanceToSquared(perto);
    ordem.length = 0;
    for (const n of naves) ordem.push(n);
    ordem.sort(porDistancia);
    for (let i = 0; i < ordem.length; i++) {
      const n = ordem[i], ate = LONGE[palco.nivel] + (n.distante ? 0 : 5);
      n.distante = naves.length > 1 && (i >= DETALHADAS[palco.nivel] || n.dist > ate * ate);
    }
    sombrear();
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
        if (foi) { if (s.presa && k % 4 === 1) largar(nave, k, 2.4); continue; } // explodiu: parte vira sucata, o resto queima
        if (fica !== s.presa) {
          if (!fica && nave.pronta && j.estado === 'voando') { largar(nave, k); if (c.area > 0.14) faiscas(P.x, P.y, P.z, 5, nave.vel.x * 0.8, 3, nave.vel.z * 0.8); }
          s.presa = fica; s.torta = 0;
        }
        // a próxima da fila já está meio solta: empena e bate no vento
        if (fica) s.torta += ((vida < c.limiar + 0.09 && vida < 0.999 ? 1 : 0) - s.torta) * Math.min(1, dt * 6);
        const v = fica ? 1 : 0, torta = s.torta > 0.02 ? s.torta : 0, suja = fica ? Math.min(0.8, (1 - vida) * 0.55 + torta * 0.2) : 0;
        const b = (VAGA_CHAPA + k) * 4;
        if (dados[b] !== v || Math.abs(dados[b + 1] - torta) > 0.08 || Math.abs(dados[b + 2] - suja) > 0.04) { dados[b] = v; dados[b + 1] = torta; dados[b + 2] = suja; mudou = true; }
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
      if (pista.parede(d.x, d.z, d.y) > 0) { d.vx *= -0.3; d.vz *= -0.3; d.x += d.vx * dt * 3; d.z += d.vz * dt * 3; }
      const y = pista.superficie(d.x, d.z, d.y);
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
      soltas.por(d.id, M.compose(P.set(d.x, d.y, d.z), d.q, d.e));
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
  let quente = null;
  const aquecer = () => (quente ??= (async () => { for (const { id } of NAVES) { await new Promise((ok) => setTimeout(ok, 30)); modeloDe(id); } folga(0); folga(1); })());
  // um material de cada tipo fica sempre vivo: sem dono, o Three.js joga fora o programa e a próxima corrida compila de novo
  const viveiro = new THREE.Group(), um = new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RGBAFormat, THREE.FloatType), molde = malhaDe(modeloDe(NAVES[0].id), 0);
  um.needsUpdate = true;
  for (const m of [criarMetalNave(), criarMetalNave({ estado: um }), criarMetalNave({ estado: um, traco: true })]) { const o = new THREE.Mesh(molde, m); o.visible = false; viveiro.add(o); }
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
const porDistancia = (a, b) => a.dist - b.dist;
