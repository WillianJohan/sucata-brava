// Efeitos de gibi: bolotas, faixas, marcas no chão, corpos pequenos, onomatopeias e números de dano. Lê o mundo e os
// eventos; não muda nada neles. Seis desenhos no total.
import { ELEMENTOS, RARIDADES, armaPorId } from '../../nucleo/dados/armas.js';
import { TIPOS } from '../../nucleo/bichos.js';
import { THREE } from './base.js';
import { criarAmbiente } from './efeitos/ambiente.js';
import { criarArmas } from './efeitos/armas.js';
import { CEL } from './efeitos/atlas.js';
import { T, TINTAS, criarBolotas, rgb } from './efeitos/bolotas.js';
import { MARCA, criarMarcas } from './efeitos/chao.js';
import { criarCorpos } from './efeitos/corpos.js';
import { ELEM, PO, TOM, criarExplosoes } from './efeitos/explosoes.js';
import { criarFitas } from './efeitos/fitas.js';
import { criarLetreiro } from './efeitos/letreiro.js';
import { criarRastros } from './efeitos/naves.js';

const az = (n) => (Math.random() - 0.5) * 2 * n;
const RARO = RARIDADES.map((r) => [rgb(r.cor), rgb(r.cor)]);
const FACHOS = RARIDADES.map((r) => [rgb('#ffffff'), rgb(r.cor)]);
const COR_DANO = Object.fromEntries(Object.entries(ELEMENTOS).map(([id, e]) => [id, rgb(e.cor)]));

export function criarEfeitos(palco) {
  const { cena, camera } = palco;
  const P = criarBolotas(cena);
  const c = { palco, P, pista: null, modelos: null, eu: null, bioma: 'deserto', nivel: palco.nivel, fitas: criarFitas(cena), marcas: criarMarcas(cena), corpos: criarCorpos(cena) };
  const letreiro = criarLetreiro(cena);
  const frente = new THREE.Vector3();
  c.longe = (x, z) => Math.hypot(x - camera.position.x, z - camera.position.z);
  c.tremor = (x, z, forca, alcance) => { if (c.eu) palco.tremer(forca * Math.max(0, 1 - Math.hypot(x - c.eu.x, z - c.eu.z) / alcance)); };
  // só o que está perto e à vista ganha grito
  c.palavra = (nome, x, y, z, escala) => {
    if (c.longe(x, z) < 75 && (x - camera.position.x) * frente.x + (z - camera.position.z) * frente.z > 4) letreiro.palavra(nome, x, y, z, escala);
  };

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

  // rajada de eventos: os pequenos têm cota que se refaz no tempo
  let cota = 40;
  const paga = (n = 1) => cota >= n && ((cota -= n), true);
  const faiscas = (x, y, z, n, vx = 0, vy = 0, vz = 0) => {
    for (let i = 0, k = Math.min(10, Math.ceil(n / 2)); i < k; i++) P.solta(T.faisca, x, y, z, vx * 0.75 + az(9), vy + 1 + Math.random() * 9, vz * 0.75 + az(9));
  };
  const poeira = (x, y, z, forca = 1) => {
    const f = Math.min(2.5, forca), liq = c.pista?.liquidoEm(x, z) ?? 0;
    for (let i = 0, n = 1 + Math.round(f); i < n; i++) {
      if (liq === 1) P.solta(T.agua, x, y, z, az(4), 3 + Math.random() * 4 * f, az(4), 0.6 + f * 0.3);
      else P.solta(T.poeira, x + az(0.4), y, z + az(0.4), az(3 + f * 2), Math.random() * 2 * f, az(3 + f * 2), 0.4 + f * 0.3, PO[c.bioma]);
    }
  };

  // ---------- premiação: facho na cor da raridade em volta da nave ----------
  const premios = Array.from({ length: 4 }, () => ({ resta: 0, q: 0, raro: 0 }));
  let vezPremio = 0;
  function fachos(m, dt, t) {
    for (const s of premios) {
      if (s.resta <= 0) continue;
      s.resta -= dt;
      let j = null;
      for (const n of m.naves) if (n.id === s.q) j = n;
      if (!j || j.estado !== 'voando') continue;
      const p = c.pos(j), k = Math.min(1, s.resta * 2.5), lenda = s.raro > 3, { x, y, z } = p;
      // quatro colunas em volta, para não tapar a nave
      for (let i = 0; i < 4; i++) {
        const g = t * 2.5 + i * 1.571, px = x + Math.cos(g) * 3.8, pz = z + Math.sin(g) * 3.8;
        c.fitas.trecho(px, y - 1.2, pz, px, y + (lenda ? 3.8 : 2.6) * k, pz, (lenda ? 0.32 : 0.22) * k, 0.05, FACHOS[s.raro], 0.06);
        const u = (t * 2 + i * 0.25) % 1;
        P.miudo(CEL.brilho, x - Math.cos(g) * 2.6, y - 1 + u * 5, z - Math.sin(g) * 2.6, (lenda ? 1.5 : 1) * (1 - u) * k + 0.2, RARO[s.raro]);
      }
    }
  }

  function contexto(m, modelos, eu) {
    c.pista = m.pista; c.marcas.pista = m.pista; c.bioma = m.pista.dados.bioma;
    if (modelos) c.modelos = modelos;
    if (eu) c.eu = eu;
    c.nivel = palco.nivel; P.nivel = c.nivel;
  }

  // ---------- números de dano ----------
  let minhaArma = '';
  const corDaArma = (arma) => {
    const i = c.eu?.armas.indexOf(arma) ?? -1;
    return COR_DANO[(i >= 0 && c.eu.elem[i]) || armaPorId(arma)?.elem] ?? null;
  };
  function acompanhar(m) {
    for (const s of letreiro.numeros) {
      if (!s.viva) continue;
      for (const j of m.naves) if (j.id === s.alvo) { const p = c.pos(j); s.x = p.x; s.y = p.y + 1.2; s.z = p.z; }
      for (const b of m.bichos) if (b.id === -s.alvo) { s.x = b.x + (b.ex ?? 0); s.y = b.y + b.raio * 0.6; s.z = b.z + (b.ez ?? 0); }
    }
  }

  // o que vale mesmo longe
  const DE_LONGE = new Set(['erupcao', 'dano', 'bicho']);

  function evento(e, m, modelos, eu) {
    contexto(m, modelos, eu);
    const j = e.q ? m.naves.find((n) => n.id === e.q) : null;
    const x = e.x ?? j?.x, z = e.z ?? j?.z;
    const dist = x === undefined || !c.eu ? 0 : Math.hypot(x - c.eu.x, z - c.eu.z);
    if (dist > 260 && !DE_LONGE.has(e.t)) return;
    const meu = j && j === c.eu;
    switch (e.t) {
      case 'raspa': {
        if (meu) palco.tremer(0.12 + e.f * 0.5);
        if (!paga()) break;
        faiscas(e.x, e.y, e.z, Math.round(2 + e.f * 10), j?.vx ?? 0, 0, j?.vz ?? 0);
        if (e.f > 0.3) poeira(e.x, e.y, e.z, e.f);
        if (meu && e.f > 0.7) c.palavra('POU!', e.x, e.y + 1, e.z, 0.8);
        break;
      }
      case 'tiro': armas.eventos.tiro(e, m, j); break;
      case 'acerto': {
        if (c.eu && e.a === c.eu.id) minhaArma = e.arma;
        if (paga()) armas.eventos.acerto(e, m, j);
        break;
      }
      case 'bate': if (paga()) armas.eventos.bate(e); break;
      case 'canhao': armas.eventos.canhao(e, m, j); break;
      case 'pulso': armas.eventos.pulso(e); break;
      case 'salto': armas.eventos.pulso(e, e.q); break;
      case 'quica': if (paga()) armas.eventos.quica(e); break;
      case 'ralo': armas.eventos.ralo(e); break;
      case 'dano': {
        if (meu) palco.tremer(Math.min(0.7, e.d / 55));
        else if (j && c.eu && e.a === c.eu.id && j.estado === 'voando') { const p = c.pos(j); letreiro.dano(j.id, e.d, p.x, p.y + 1.2, p.z, corDaArma(minhaArma)); }
        break;
      }
      case 'bicho': {
        if (c.eu && e.a === c.eu.id) letreiro.dano(-e.i, e.d, e.x, e.y + 1.5, e.z, corDaArma(e.arma === 'boom' ? minhaArma : e.arma));
        if (paga()) { P.solta(T.impacto, e.x, e.y, e.z, 0, 0, 0, 1.4, TINTAS.branco); P.solta(T.lasca, e.x, e.y, e.z, az(9), 3 + Math.random() * 6, az(9)); }
        break;
      }
      case 'bichoCai': {
        const nome = TIPOS[e.tipo], { y, raio } = e;
        if (nome === 'invasor') {
          P.solta(T.estouro, e.x, y, e.z, 0, 0, 0, 1.4, TINTAS.rosa);
          P.solta(T.choque, e.x, y, e.z, 0, 0, 0, 0.9);
          ex.cacos(e.x, y, e.z, 14, 10, TOM.invasor, 0.85);
          for (let i = 0; i < 4; i++) P.solta(T.fogo, e.x + az(2), y + az(2), e.z + az(2), az(6), az(4), az(6), 0.6, i % 2 ? TINTAS.rosa : TINTAS.azul);
          c.palavra('POU!', e.x, y + 2, e.z, 0.9);
        } else {
          // o grandão cai aos pedaços: várias explosões em cima dele
          ex.explosao(e.x, y, e.z, raio * 1.3, 0, 0, '', true);
          for (let i = 0; i < 7; i++) P.solta(T.fogo, e.x + az(raio), y + az(raio * 0.7), e.z + az(raio), az(5), 2 + az(4), az(5), raio * 0.3, null, 0.15 + i * 0.11);
          ex.cacos(e.x, y, e.z, 26, 16, TOM.papaferro, raio * 0.2);
          c.palavra(nome === 'mae' ? 'CRÁS!' : 'BUM!', e.x, y + raio * 0.6, e.z, 1.3);
        }
        break;
      }
      case 'agarra': {
        P.solta(T.estouro, e.x, e.y + 1, e.z, j?.vx ?? 0, 0, j?.vz ?? 0, 1.5, TINTAS.vermelho);
        for (let i = 0; i < 8; i++) P.solta(T.linha, e.x + az(3), e.y + az(2), e.z + az(3), az(25), az(12), az(25), 1.5);
        c.palavra('CRÁS!', e.x, e.y + 2.5, e.z);
        break;
      }
      case 'premio': {
        if (!j) break;
        const s = premios[vezPremio = (vezPremio + 1) % premios.length];
        s.resta = e.raro > 3 ? 1.8 : 1.1; s.q = e.q; s.raro = e.raro;
        const p = c.pos(j);
        P.solta(T.choque, p.x, p.y, p.z, j.vx * 0.85, 0, j.vz * 0.85, 0.7, RARO[e.raro]);
        for (let i = 0; i < 8; i++) P.solta(T.brilho, p.x + az(3), p.y + az(2), p.z + az(3), j.vx * 0.9 + az(8), 3 + az(6), j.vz * 0.9 + az(8), 1.2, RARO[e.raro]);
        break;
      }
      case 'elemento': {
        if (!j) break;
        const p = c.pos(j), cor = ELEM[e.elem];
        P.solta(T.impacto, p.x, p.y + 1, p.z, j.vx, 0, j.vz, 2, cor);
        for (let i = 0; i < 6; i++) P.solta(e.elem === 'gelo' ? T.cristal : e.elem === 'acido' ? T.gota : T.faisca, p.x + az(1), p.y + az(1), p.z + az(1), j.vx * 0.85 + az(8), 3 + az(5), j.vz * 0.85 + az(8), 1, cor);
        break;
      }
      case 'pulo': {
        c.marcas.por(MARCA.anel, e.x, e.z, 9, 0.45);
        for (let i = 0; i < 6; i++) { const g = i / 6 * 6.283; P.solta(T.poeira, e.x + Math.cos(g) * 2, e.y + 0.8, e.z + Math.sin(g) * 2, Math.cos(g) * 9, 1, Math.sin(g) * 9, 0.9, PO[c.bioma]); }
        for (let i = 0; i < 6; i++) P.solta(T.linha, e.x + az(3), e.y + 1, e.z + az(3), j?.vx * 0.6 || 0, 26 + Math.random() * 10, j?.vz * 0.6 || 0, 1.4);
        if (meu) c.palavra('TÓIN!', e.x, e.y + 3, e.z);
        break;
      }
      case 'erupcao': {
        // coluna alta que se vê de longe
        for (let i = 0; i < 6; i++) P.solta(T.fogo, e.x + az(8), e.y + 4 + i * 3, e.z + az(8), az(8), 26 + az(8), az(8), 4.5, null, i * 0.06);
        for (let i = 0; i < 9; i++) P.solta(T.fumo, e.x + az(9), e.y + 8 + i * 2, e.z + az(9), az(9), 20 + az(8), az(9), 4, null, 0.2 + i * 0.09);
        for (let i = 0; i < 14; i++) P.solta(T.brasinha, e.x, e.y + 5, e.z, az(34), 30 + Math.random() * 25, az(34), 7);
        palco.tremer(0.6 * Math.max(0, 1 - dist / 500));
        break;
      }
      case 'escudo': {
        rastros.bateu(e.q);
        if (paga() && j) { const p = c.pos(j); for (let i = 0; i < 6; i++) P.solta(T.faisca, p.x + az(2.5), p.y + az(1), p.z + az(2.5), j.vx + az(12), az(12), j.vz + az(12), 1, TINTAS.azul); }
        break;
      }
      case 'boom': {
        if (!paga(3) && dist > 60) break;
        const origem = armas.origem(e.x, e.z, m.tempo);
        ex.explosao(e.x, e.y, e.z, e.raio, 0, 0, e.elem ?? '');
        if (origem === 'morteiro') c.palavra('TÓIN!', e.x, e.y + 3, e.z);
        else if (origem === 'galinha') {
          for (let i = 0; i < 16; i++) P.solta(T.pena, e.x + az(1), e.y + 1 + az(1), e.z + az(1), az(14), 4 + Math.random() * 10, az(14), 1.3);
          c.palavra('CÓÓÓ!', e.x, e.y + 3.5, e.z, 1.2);
        } else if (origem === 'pixel') { ex.cacos(e.x, e.y, e.z, 12, 9, TOM.invasor, 0.6); c.palavra('POU!', e.x, e.y + 3, e.z); }
        else if (e.raio >= 8) c.palavra('BUM!', e.x, e.y + 3, e.z);
        break;
      }
      case 'barril': {
        const o = m.pista.obstaculos[e.i];
        if (!o) break;
        ex.cacos(o.x, o.y + 1.5, o.z, 8, 11, TOM.papaferro, 0.6);
        ex.fogo(o.x, o.y, o.z, 5, 2.4);
        break;
      }
      case 'explode': {
        ex.explosao(e.x, e.y, e.z, 8.5, e.vx * 0.3, e.vz * 0.3, '', true);
        ex.fogo(e.x, Math.max(m.pista.superficie(e.x, e.z, e.y), e.y - 3), e.z, 2.5, 1.6);
        c.palavra('BUM!', e.x, e.y + 3.5, e.z, 1.2);
        if (meu) palco.tremer(1.3);
        break;
      }
      case 'solta': {
        const vx = j?.vx ?? 0, vz = j?.vz ?? 0;
        P.solta(T.estouro, e.x, e.y, e.z, vx * 0.85, 0, vz * 0.85, 0.9);
        for (let i = 0; i < 3; i++) P.solta(T.fumo, e.x + az(0.6), e.y + az(0.4), e.z + az(0.6), vx * 0.7 + az(4), 2 + az(2), vz * 0.7 + az(4), 0.5);
        for (let i = 0; i < 6; i++) P.solta(T.lasca, e.x, e.y, e.z, vx * 0.7 + az(10), 3 + Math.random() * 8, vz * 0.7 + az(10), 1.2);
        faiscas(e.x, e.y, e.z, 14, vx, 3, vz);
        if (meu || dist < 30) c.palavra('CRÁS!', e.x, e.y + 2, e.z, 0.9);
        if (meu) palco.tremer(0.75);
        break;
      }
      case 'perk': {
        if (!j) break;
        const p = c.pos(j);
        if (e.perk === 'onda') {
          P.solta(T.choque, p.x, p.y, p.z, j.vx * 0.85, 0, j.vz * 0.85, 0.75, TINTAS.azul);
          c.marcas.por(MARCA.anel, p.x, p.z, 26, 0.5);
          for (let i = 0; i < 10; i++) { const g = i / 10 * 6.283; P.solta(T.poeira, p.x + Math.cos(g) * 3, c.pista.superficie(p.x, p.z, p.y) + 0.6, p.z + Math.sin(g) * 3, j.vx * 0.8 + Math.cos(g) * 30, 2, j.vz * 0.8 + Math.sin(g) * 30, 1.3, PO[c.bioma]); }
          if (meu) palco.tremer(0.5);
        } else if (e.perk === 'nitro') {
          const bx = p.x - j.eixos.f[0] * 3, bz = p.z - j.eixos.f[2] * 3;
          P.solta(T.choque, bx, p.y, bz, j.vx * 0.7, 0, j.vz * 0.7, 0.8, TINTAS.ouro);
          for (let i = 0; i < 8; i++) P.solta(T.linha, bx + az(2), p.y + az(1.5), bz + az(2), j.vx * 0.4, az(3), j.vz * 0.4, 1.3);
        } else if (e.perk === 'escudo') {
          rastros.bateu(e.q);
          for (let i = 0; i < 8; i++) P.solta(T.brilho, p.x + az(2.5), p.y + az(1.2), p.z + az(2), j.vx + az(5), az(5), j.vz + az(5), 1, TINTAS.azul);
        } else if (e.perk === 'oleo') for (let i = 0; i < 8; i++) P.solta(T.gota, p.x - j.eixos.f[0] * 3, p.y - 0.5, p.z - j.eixos.f[2] * 3, j.vx * 0.5 + az(5), 2, j.vz * 0.5 + az(5), 1.2, TINTAS.oleo);
        break;
      }
      case 'solda': rastros.soldar(e.q); break;
      case 'turbo': {
        if (!j || !paga()) break;
        const p = c.pos(j), bx = p.x - j.eixos.f[0] * 3, bz = p.z - j.eixos.f[2] * 3;
        P.solta(T.choque, bx, p.y, bz, j.vx * 0.7, 0, j.vz * 0.7, 0.55, TINTAS.ouro);
        for (let i = 0; i < 5; i++) P.solta(T.linha, bx + az(2), p.y + az(1), bz + az(2), j.vx * 0.4, 0, j.vz * 0.4);
        break;
      }
      case 'caixa': {
        const o = m.pista.caixas[e.i];
        if (!o || !paga()) break;
        const y = o.y + (o.alt ?? 2.6), vx = j?.vx ?? 0, vz = j?.vz ?? 0;
        P.solta(T.impacto, o.x, y, o.z, vx * 0.8, 0, vz * 0.8, 1.8);
        for (let i = 0; i < 5; i++) P.solta(T.lasca, o.x, y, o.z, vx * 0.5 + az(8), az(8), vz * 0.5 + az(8), 0.9, TINTAS.ouro);
        break;
      }
      case 'escorrega': if (j && paga()) { const p = c.pos(j); for (let i = 0; i < 8; i++) P.solta(T.gota, p.x + az(2), p.y - 0.8, p.z + az(2), j.vx * 0.6 + az(8), 3 + az(3), j.vz * 0.6 + az(8), 1.3, TINTAS.oleo); } break;
      case 'chuta': if (paga()) { faiscas(e.x, e.y, e.z, 10); poeira(e.x, e.y, e.z, 1); } break;
      case 'queima': {
        if (!j || !paga()) break;
        const p = c.pos(j);
        P.solta(T.lingua, p.x, p.y - 0.8, p.z, j.vx * 0.8, 2, j.vz * 0.8, 0.8);
        for (let i = 0; i < 3; i++) P.solta(T.brasinha, p.x + az(2), p.y - 0.8, p.z + az(2), j.vx * 0.5 + az(3), 2 + Math.random() * 4, j.vz * 0.5 + az(3), 1.4);
        break;
      }
      case 'voltou': {
        if (!j) break;
        const p = c.pos(j);
        P.solta(T.choque, p.x, p.y, p.z, j.vx * 0.9, 0, j.vz * 0.9, 1);
        for (let i = 0; i < 6; i++) P.solta(T.brilho, p.x + az(3), p.y + az(2), p.z + az(3), j.vx + az(3), az(3), j.vz + az(3));
        break;
      }
    }
  }

  const velCam = new THREE.Vector3(), antes = new THREE.Vector3(), naveEu = new THREE.Vector3();
  let primeiro = true;
  return {
    evento, faiscas,
    atualizar(m, dt, t, eu, modelos) {
      contexto(m, modelos, eu);
      dt = Math.min(0.06, Math.max(0, dt));
      cota = Math.min(40, cota + dt * 80);
      camera.getWorldDirection(frente);
      frente.y = 0; frente.normalize();
      // velocidade da câmera: a faísca risca o que anda em relação a ela
      if (primeiro || camera.position.distanceTo(antes) > 12) velCam.set(0, 0, 0);
      else if (dt > 0) velCam.lerp(antes.subVectors(camera.position, antes).divideScalar(dt), 0.35);
      antes.copy(camera.position); primeiro = false;
      P.velBase.x = velCam.x; P.velBase.z = velCam.z;

      P.comecar(); c.fitas.comecar(camera); c.corpos.comecar();
      armas.atualizar(m, dt, t);
      ex.atualizar(dt, t);
      rastros.atualizar(m, dt, t);
      fachos(m, dt, t);
      ambiente.atualizar(dt, camera, frente, velCam);
      P.mover(dt, m.pista);
      const eg = eu && eu.estado === 'voando' ? c.pos(eu) : null, minha = eg && naveEu.set(eg.x, eg.y, eg.z);
      P.fim(minha, cena.fog);
      acompanhar(m);
      letreiro.atualizar(dt, minha);
      c.marcas.atualizar(dt, t, cena.fog);
      c.fitas.fim(); c.corpos.fim();
    },
    limpar() {
      P.limpar(); c.fitas.limpar(); c.marcas.limpar(); c.corpos.limpar(); letreiro.limpar();
      ex.limpar(); armas.limpar(); rastros.limpar();
      for (const s of premios) s.resta = 0;
      c.modelos = null; c.eu = null; primeiro = true; minhaArma = '';
    },
    get medida() { return { ...P.medida, corpos: c.corpos.triangulos }; },
  };
}
