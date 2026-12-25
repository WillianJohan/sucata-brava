// Efeitos: partículas, armas, explosões, esteiras e o ar de cada bioma. Lê o mundo e os eventos; não muda nada neles.
import { THREE, AMBIENTES } from './base.js';
import { criarAmbiente } from './efeitos/ambiente.js';
import { criarChamas } from './efeitos/chamas.js';
import { criarArmas } from './efeitos/armas.js';
import { PO, criarExplosoes } from './efeitos/explosoes.js';
import { criarFitas } from './efeitos/fitas.js';
import { criarCascas, criarCorpos, criarMarcas } from './efeitos/formas.js';
import { criarRastros } from './efeitos/naves.js';
import { criarParticulas, LUZES, rgb } from './efeitos/particulas.js';
import { Q } from './efeitos/atlas.js';
import { T } from './efeitos/tipos.js';

const az = (n) => (Math.random() - 0.5) * 2 * n;
const VERDE = rgb('#9ff0c0', 5), OLEO = rgb('#181410');

export function criarEfeitos(palco) {
  const { cena, camera } = palco;
  const P = criarParticulas(cena);
  const c = {
    palco, P, pista: null, modelos: null, eu: null, bioma: 'deserto', nivel: palco.nivel,
    fitas: criarFitas(cena), cabos: criarFitas(cena, { max: 96, soma: false }), marcas: criarMarcas(cena), cascas: criarCascas(cena), corpos: criarCorpos(cena), chamas: criarChamas(cena),
  };
  // luzes que existem desde o começo e são reaproveitadas: mudar a quantidade recompilaria os materiais
  const luzes = Array.from({ length: LUZES }, (_, i) => i).map(() => { const l = new THREE.PointLight('#fff', 0, 40, 1.7); cena.add(l); return { l, forte: 0, resta: 0, dura: 1 }; });
  c.luz = (x, y, z, cor, forte, dura) => {
    if (!c.nivel || (c.eu && Math.hypot(x - c.eu.x, z - c.eu.z) > 70)) return;
    // a que está acesa no mesmo lugar é a mesma fonte; senão, a mais fraca
    let v = null, menor = Infinity;
    for (const l of luzes) {
      const agora = l.resta > 0 ? l.forte * l.resta / l.dura : 0, p = l.l.position;
      if (Math.abs(p.x - x) + Math.abs(p.z - z) < 3 && agora > 0) { v = l; menor = agora; break; }
      if (agora < menor) { v = l; menor = agora; }
    }
    if (menor > forte * 1.2) return;
    v.l.position.set(x, y, z); v.l.color.set(cor); v.forte = forte; v.resta = v.dura = dura;
  };
  c.longe = (x, z) => Math.hypot(x - camera.position.x, z - camera.position.z);
  c.tremor = (x, z, forca, alcance) => { if (c.eu) palco.tremer(forca * Math.max(0, 1 - Math.hypot(x - c.eu.x, z - c.eu.z) / alcance)); };

  const rastros = criarRastros(c), ex = criarExplosoes(c), armas = criarArmas(c, ex), ambiente = criarAmbiente(c);
  const posicao = new THREE.Vector3();
  // rascunhos em roda: quem pede usa logo e não guarda
  const rascunhos = Array.from({ length: 8 }, () => ({ x: 0, y: 0, z: 0 }));
  let vez = 0;
  const ponto = (x, y, z) => { const p = rascunhos[vez = (vez + 1) & 7]; p.x = x; p.y = y; p.z = z; return p; };
  c.pos = (j) => { const g = c.modelos?.get(j.id)?.grupo.position; return g ? ponto(g.x, g.y, g.z) : ponto(j.x + (j.erroX ?? 0), j.y, j.z + (j.erroZ ?? 0)); };
  // ponta do cano da arma i, no mundo
  c.boca = (j, i) => {
    if (i < 0) return null;
    const cano = c.modelos?.get(j.id)?.canos?.[i], e = j.dados.encaixes[i];
    let x = e.x + (e.dir === 'tras' ? -1.2 : 1.2), y = e.y, z = e.z;
    if (cano) { posicao.set(cano.userData.boca ?? 1.2, 0, 0).applyQuaternion(cano.quaternion).add(cano.position); ({ x, y, z } = posicao); }
    const p = rastros.local(j, x, y, z);
    return ponto(p.x, p.y, p.z);
  };

  const solC = new THREE.Color(), ambC = new THREE.Color(), terra = new THREE.Color();
  let biomaLuz = '';
  function luzDoBioma() {
    if (c.bioma === biomaLuz) return;
    biomaLuz = c.bioma;
    const a = AMBIENTES[c.bioma];
    solC.set(a.corSol).multiplyScalar(a.forca * 0.34);
    ambC.set(a.ceu).lerp(terra.set(a.terra), 0.45).multiplyScalar(a.hemi + a.env * 0.6);
    // no escuro da caverna a matéria sumiria; os faróis e a lava a iluminam
    if (c.bioma === 'caverna') ambC.multiplyScalar(2.6);
  }

  // rajada de eventos: os pequenos têm cota que se refaz no tempo
  let cota = 60;
  const paga = (n = 1) => cota >= n && ((cota -= n), true);
  const faiscas = (x, y, z, n, vx = 0, vy = 0, vz = 0) => {
    for (let i = 0, k = Math.min(30, n); i < k; i++) P.solta(T.faisca, x, y, z, vx * 0.75 + az(9), vy + 1 + Math.random() * 9, vz * 0.75 + az(9));
  };
  const brasa = (x, y, z) => { P.solta(T.brasa, x, y, z, az(2), 1 + Math.random() * 2, az(2)); if (Math.random() < 0.3) P.solta(T.fumoCinza, x, y, z, 0, 1.2, 0, 0.4, 0.4, 0.6); };
  const poeira = (x, y, z, forca = 1) => {
    const f = Math.min(2.5, forca), liq = c.pista?.liquidoEm(x, z) ?? 0;
    for (let i = 0, n = 1 + Math.round(f * 2); i < n; i++) {
      if (liq === 1) P.solta(T.spray, x, y, z, az(4), 2 + Math.random() * 4 * f, az(4), 0.5 + f * 0.3);
      else P.tinge(P.solta(T.areiaBaixa, x + az(0.4), y, z + az(0.4), az(3 + f * 2), Math.random() * 2 * f, az(3 + f * 2), 0.4 + f * 0.4, Math.min(1, 0.4 + f * 0.4)), PO[c.bioma]);
    }
  };

  function contexto(m, modelos, eu) {
    c.pista = m.pista; c.marcas.pista = m.pista; c.bioma = m.pista.dados.bioma;
    if (modelos) c.modelos = modelos;
    if (eu) c.eu = eu;
    c.nivel = palco.nivel; P.nivel = c.nivel;
  }

  const velCam = new THREE.Vector3(), antes = new THREE.Vector3(), frente = new THREE.Vector3(), naveEu = new THREE.Vector3();
  let primeiro = true;

  function evento(e, m, modelos, eu) {
    contexto(m, modelos, eu);
    const j = e.q ? m.naves.find((n) => n.id === e.q) : null;
    const x = e.x ?? j?.x, z = e.z ?? j?.z;
    const dist = x === undefined || !c.eu ? 0 : Math.hypot(x - c.eu.x, z - c.eu.z);
    if (dist > 280) return;
    const meu = j && j === c.eu;
    switch (e.t) {
      case 'raspa': {
        if (meu) palco.tremer(0.12 + e.f * 0.5);
        if (!paga()) break;
        faiscas(e.x, e.y, e.z, Math.round(2 + e.f * 10), j?.vx ?? 0, 0, j?.vz ?? 0);
        if (e.f > 0.3) poeira(e.x, e.y, e.z, e.f);
        break;
      }
      case 'acerto': if (paga()) armas.eventos.acerto(e, m, j); break;
      case 'bate': if (paga()) armas.eventos.bate(e, m); break;
      case 'canhao': armas.eventos.canhao(e, m, j); break;
      case 'pulso': armas.eventos.pulso(e); break;
      case 'dano': if (meu) palco.tremer(Math.min(0.7, e.d / 55)); break;
      case 'escudo': {
        rastros.bateu(e.q);
        if (paga() && j) { const p = c.pos(j); for (let i = 0; i < 14; i++) P.solta(T.faiscaAzul, p.x + az(2.5), p.y + az(1), p.z + az(2.5), j.vx + az(12), az(12), j.vz + az(12)); c.luz(p.x, p.y + 1, p.z, '#6aa0ff', 80, 0.2); }
        break;
      }
      case 'boom': {
        if (!paga(3) && dist > 60) break;
        ex.explosao(e.x, e.y, e.z, e.raio, 0, 0, armas.plasmaEm(e, m) ? 'plasma' : e.raio === 7 ? 'bomba' : '');
        break;
      }
      case 'barril': {
        const o = m.pista.obstaculos[e.i];
        if (!o) break;
        P.solta(T.clarao, o.x, o.y + 1.5, o.z, 0, 0, 0, 7);
        P.solta(T.choque, o.x, o.y + 1.5, o.z, 0, 0, 0, 0.9);
        P.solta(T.explosao, o.x, o.y + 2.2, o.z, 0, 2, 0, 2.2);
        for (let i = 0; i < 8; i++) P.solta(T.chamaOleo, o.x + az(1.5), o.y + 1, o.z + az(1.5), az(9), 4 + Math.random() * 10, az(9), 2);
        for (let i = 0; i < 14; i++) P.solta(T.gota, o.x, o.y + 1.5, o.z, az(16), 5 + Math.random() * 14, az(16), 1.6, 1, 1.5);
        for (let i = 0; i < 4; i++) P.solta(T.pedacoBrasa, o.x, o.y + 1.5, o.z, az(12), 7 + Math.random() * 9, az(12), 1.1);
        c.luz(o.x, o.y + 2, o.z, '#ff8a30', 800, 0.6);
        ex.fogo(o.x, o.y, o.z, 6, 'oleo', 2.4);
        c.marcas.por(0, o.x, o.z, 5, 18);
        break;
      }
      case 'explode': {
        ex.explosao(e.x, e.y, e.z, 8.5, e.vx * 0.3, e.vz * 0.3, 'nave');
        ex.fogo(e.x, Math.max(m.pista.superficie(e.x, e.z), e.y - 3), e.z, 3, 'oleo', 1.6);
        if (meu) palco.tremer(1.3);
        break;
      }
      case 'solta': {
        const vx = j?.vx ?? 0, vz = j?.vz ?? 0;
        faiscas(e.x, e.y, e.z, 22, vx, 3, vz);
        P.solta(T.clarao, e.x, e.y, e.z, vx * 0.9, 0, vz * 0.9, 4);
        P.solta(T.estouro, e.x, e.y, e.z, vx * 0.75, 1, vz * 0.75, 1.4);
        for (let i = 0; i < 4; i++) P.solta(T.bolaFogo, e.x + az(0.6), e.y + az(0.4), e.z + az(0.6), vx * 0.8 + az(5), 1 + az(3), vz * 0.8 + az(5), 0.8, 0.9, 0.8);
        for (let i = 0; i < 3; i++) P.solta(T.pedacoBrasa, e.x, e.y, e.z, vx * 0.7 + az(8), 4 + Math.random() * 7, vz * 0.7 + az(8), 0.9);
        for (let i = 0; i < 6; i++) P.solta(T.estilhaco, e.x, e.y, e.z, vx * 0.7 + az(10), 3 + Math.random() * 8, vz * 0.7 + az(10));
        c.luz(e.x, e.y + 1, e.z, '#ff9440', 260, 0.3);
        if (meu) palco.tremer(0.75);
        break;
      }
      case 'perk': {
        if (!j) break;
        const p = c.pos(j);
        if (e.perk === 'onda') {
          for (let i = 0; i < 3; i++) P.solta(T.choque, p.x, p.y, p.z, j.vx * 0.85, 0, j.vz * 0.85, 2.4 - i * 0.6, 1.4, 1 + i * 0.25);
          ex.onda(p.x, p.y, p.z, 24, j.vx, j.vz, 0, 0.45, 1.2);
          for (let i = 0; i < 18; i++) { const g = i / 18 * 6.283; P.tinge(P.solta(T.areiaBaixa, p.x + Math.cos(g) * 3, c.pista.superficie(p.x, p.z) + 0.5, p.z + Math.sin(g) * 3, j.vx * 0.8 + Math.cos(g) * 30, 2, j.vz * 0.8 + Math.sin(g) * 30, 2), PO[c.bioma]); }
          c.luz(p.x, p.y + 1, p.z, '#9ab8ff', 300, 0.3);
          if (meu) palco.tremer(0.5);
        } else if (e.perk === 'nitro') {
          const x = p.x - j.eixos.f[0] * 3, z = p.z - j.eixos.f[2] * 3;
          P.solta(T.lampejo, x, p.y, z, j.vx, 0, j.vz, 3.5);
          for (let i = 0; i < 18; i++) P.solta(T.faiscaAzul, x, p.y + 0.3, z, j.vx * 0.5 + az(7), az(5), j.vz * 0.5 + az(7));
          P.solta(T.choque, x, p.y, z, j.vx * 0.6, 0, j.vz * 0.6, 0.5);
          c.luz(x, p.y, z, '#6ab0ff', 200, 0.35);
        } else if (e.perk === 'escudo') {
          rastros.bateu(e.q);
          for (let i = 0; i < 16; i++) P.solta(T.faiscaAzul, p.x + az(2.5), p.y + az(1.2), p.z + az(2), j.vx + az(5), az(5), j.vz + az(5));
          c.luz(p.x, p.y + 1, p.z, '#6aa0ff', 140, 0.4);
        } else if (e.perk === 'oleo') for (let i = 0; i < 10; i++) P.tinge(P.solta(T.detrito, p.x - j.eixos.f[0] * 3, p.y - 0.5, p.z - j.eixos.f[2] * 3, j.vx * 0.5 + az(5), 2, j.vz * 0.5 + az(5), 0.6), OLEO);
        break;
      }
      case 'solda': {
        if (!j) break;
        for (let i = 0, p = c.pos(j); i < 36; i++) P.solta(T.faiscaSolda, p.x + az(2), p.y + 0.4 + az(0.5), p.z + az(2), j.vx * 0.9 + az(6), 2 + Math.random() * 7, j.vz * 0.9 + az(6), 1, 1, 0.6 + Math.random() * 1.2);
        soldando.set(j.id, 0.8);
        break;
      }
      case 'turbo': {
        if (!j || !paga()) break;
        const p = c.pos(j), x = p.x - j.eixos.f[0] * 3, z = p.z - j.eixos.f[2] * 3;
        P.solta(T.lampejo, x, p.y, z, j.vx, 0, j.vz, 2.4);
        P.solta(T.choque, x, p.y, z, j.vx * 0.7, 0, j.vz * 0.7, 0.35, 0.8);
        break;
      }
      case 'caixa': {
        const o = m.pista.caixas[e.i];
        if (!o || !paga()) break;
        const y = o.y + (o.alt ?? 2.6);
        P.solta(T.lampejo, o.x, y, o.z, 0, 0, 0, 3);
        c.luz(o.x, y, o.z, '#9ac0ff', 120, 0.25);
        for (let i = 0; i < 5; i++) P.solta(T.estilhaco, o.x, y, o.z, (j?.vx ?? 0) * 0.5 + az(8), az(8), (j?.vz ?? 0) * 0.5 + az(8), 0.55);
        faiscas(o.x, y, o.z, 6, j?.vx ?? 0, 0, j?.vz ?? 0);
        break;
      }
      case 'chuta': if (paga()) { faiscas(e.x, e.y, e.z, 10); poeira(e.x, e.y, e.z, 1); } break;
      case 'queima': {
        if (!j || !paga()) break;
        const p = c.pos(j);
        for (let i = 0; i < 6; i++) P.solta(T.brasa, p.x + az(2), p.y - 0.8, p.z + az(2), j.vx * 0.5 + az(3), 2 + Math.random() * 4, j.vz * 0.5 + az(3), 1.4);
        P.solta(T.fogoVivo, p.x, p.y - 0.8, p.z, j.vx * 0.7, 1, j.vz * 0.7, 1.4, 0.7);
        break;
      }
      case 'voltou': {
        if (!j) break;
        const p = c.pos(j);
        ex.onda(p.x, p.y, p.z, 6, j.vx, j.vz, 0, 0.4, 0.8);
        break;
      }
    }
  }

  const soldando = new Map();
  return {
    evento, faiscas, brasa, poeira,
    atualizar(m, dt, t, eu, modelos) {
      contexto(m, modelos, eu);
      dt = Math.min(0.06, Math.max(0, dt));
      cota = Math.min(60, cota + dt * 120);
      luzDoBioma();
      camera.getWorldDirection(frente);
      frente.y = 0; frente.normalize();
      // velocidade da câmera: a faísca risca o que anda em relação a ela
      if (primeiro || camera.position.distanceTo(antes) > 12) velCam.set(0, 0, 0);
      else if (dt > 0) velCam.lerp(antes.subVectors(camera.position, antes).divideScalar(dt), 0.35);
      antes.copy(camera.position); primeiro = false;
      P.velBase.x = velCam.x; P.velBase.z = velCam.z;

      c.fitas.comecar(camera, t); c.cabos.comecar(camera, t); c.cascas.comecar(t); c.corpos.comecar(); c.chamas.comecar(t);
      armas.atualizar(m, dt, t);
      ex.atualizar(dt);
      rastros.atualizar(m, dt, t);
      ambiente.atualizar(dt, camera, frente, velCam);
      for (const [id, resta] of soldando) {
        const j = m.naves.find((n) => n.id === id);
        if (!j || resta < 0 || j.estado !== 'voando') { soldando.delete(id); continue; }
        soldando.set(id, resta - dt);
        const p = rastros.local(j, az(2.5), 0.6, az(1.8)), x = p.x, y = p.y, z = p.z;
        for (let i = 0; i < 3; i++) P.solta(T.faiscaSolda, x, y, z, j.vx * 0.92 + az(4), 1 + Math.random() * 4, j.vz * 0.92 + az(4), 0.8, 1, 0.5);
        P.imediato(x, y, z, 0.3 + Math.random() * 0.5, Q.halo, VERDE);
        c.luz(x, y, z, '#9ff0c0', 10 + Math.random() * 20, 0.05);
      }
      P.mover(dt, m.pista);
      const eg = eu && eu.estado === 'voando' ? c.pos(eu) : null;
      P.luzes(solC, ambC, palco.dirSol, cena.fog);
      P.desenhar(dt, camera, eg && naveEu.set(eg.x, eg.y, eg.z));
      c.marcas.atualizar(dt, palco.dirSol, ambC, cena.fog);
      c.fitas.fim(); c.cabos.fim(); c.cascas.fim(); c.corpos.fim(); c.chamas.fim();
      for (let i = 0; i < luzes.length; i++) { const v = luzes[i]; v.l.intensity = c.nivel && v.resta > 0 ? v.forte * v.resta / v.dura : 0; v.resta = Math.max(0, v.resta - dt); P.fogo(i, v.l); }
    },
    limpar() {
      P.limpar(); c.fitas.limpar(); c.cabos.limpar(); c.marcas.limpar(); c.cascas.limpar(); c.corpos.limpar(); c.chamas.limpar();
      ex.limpar(); armas.limpar(); rastros.limpar(); soldando.clear();
      for (const v of luzes) { v.resta = 0; v.l.intensity = 0; }
      c.modelos = null; c.eu = null; primeiro = true;
    },
    get medida() { return P.medida; },
  };
}
