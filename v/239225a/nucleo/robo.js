// O piloto automático: os robôs, e quem já cruzou a chegada.
import { limitar } from './avaria.js';
import { NARIZ } from './voo.js';
import { acharAlvo, armaPronta, mirar } from './combate.js';

const CRUZEIRO = 3.2;
const q = {};
export function sortearRota(m, j) { j.rota = m.pista.fitas.map((_, i) => i > 0 && m.sorte() < 0.45); }

export function pilotar(m, j, dt) {
  const { pista } = m;
  if (pista.arena) { cacar(m, j, dt); return; }
  const e = j.entrada;
  e.g = e.r = 0;
  const v = Math.hypot(j.vx, j.vz);
  const larga = j.larga - 4;
  let olho = 16 + v * 0.42;
  let lado = j.manha.lado * larga;
  // quer caixa ou turbo que esteja no caminho
  for (const c of [...(j.perk ? [] : pista.caixas), ...pista.turbos]) {
    const a = c.m - j.m;
    if (c.fita === j.fita && a > 8 && a < olho + 25 && Math.abs(c.lado - lado) < 9 * j.manha.pericia) { lado = c.lado; olho = Math.min(olho, Math.max(18, a)); break; }
  }
  // passa pelo lado com mais espaço de cada obstáculo à frente; muro e viga também se vencem na altura
  let perto = 105, sobe = 0;
  const cabe = (l) => Math.abs(l) < larga;
  const ver = (a, l, raio) => {
    if (a < 2 || a > perto || Math.abs(lado - l) >= raio) return;
    perto = a;
    const esquerda = cabe(l - raio) && (!cabe(l + raio) || Math.abs(j.lado - (l - raio)) < Math.abs(j.lado - (l + raio)));
    lado = l + (esquerda ? -raio : raio);
    olho = Math.min(olho, Math.max(18, a));
  };
  for (const o of pista.obstaculos) {
    if (o.fita !== j.fita || m.barris[o.id] > m.tempo || o.tipo === 'estalactite') continue;
    const a = o.m - j.m;
    // o piloto bom decide pela altura; o outro sempre dá a volta
    if (o.forma === 'caixa' && a > -4 && a < 80 && (j.manha.pericia > 0.62 || Math.abs(j.lado - o.lado) + 6 < o.meioLarg && a < 45)) { if (Math.abs(j.lado - o.lado) < o.meioLarg + 5) sobe = o.tipo === 'muro' ? 0.75 : -1; continue; }
    ver(a, o.lado, (o.raio ?? o.meioLarg) + 3.6);
  }
  if (!sobe && pista.liquidoEm(j.x, j.z) === 2) sobe = 0.12;
  e.h = sobe;
  if (j.manha.pericia > 0.6) for (const o of m.minas) if (o.dono !== j.id && Math.abs(o.x - j.x) < 95 && Math.abs(o.z - j.z) < 95) { pista.localizar(o.x, o.z, q); if (q.fita === j.fita) ver(q.m - j.m, q.lado, 5.5); }
  pista.adiante(j.fita, j.m, olho, j.rota, q);
  lado = limitar(lado, 4 - q.larga, q.larga - 4);
  // o leme é velocidade de lado: pede a que leva até o ponto, contando com a curva que vem
  const falta = (q.x - q.dz * lado - j.x) * -j.dz + (q.z + q.dx * lado - j.z) * j.dx;
  const chega = Math.max(0.35, olho / Math.max(25, v));
  e.d = limitar(falta / chega / 11, -1, 1);

  e.a = e.b = e.p = false;
  atirar(m, j, dt);
}

function atirar(m, j, dt) {
  if (j.chegada || m.fase !== 'corrida' || m.tempo < 4) return;
  if ((j.manha.pensa -= dt) > 0) return;
  j.manha.pensa = 0.25 + m.sorte() * 0.5;
  for (let i = 0; i < 2; i++) if (armaPronta(j, i) && podeMirar(m, j, mirar(m, j, i)) && m.sorte() < 0.5) { if (i) j.toque.b = true; else j.toque.a = true; }
  if (j.perk && m.sorte() < 0.35 && valePerk(m, j)) j.toque.p = true;
}

// no máximo dois robôs atirando na mesma pessoa de cada vez
function podeMirar(m, j, alvo) {
  if (!alvo) return false;
  if (alvo.robo || alvo.bicho) return true;
  return m.naves.filter((o) => o.robo && o !== j && o.visa.includes(alvo.id) && o.recarga.some((r, i) => o.visa[i] === alvo.id && o.recargaMax[i] - r < 2)).length < 2;
}

function valePerk(m, j) {
  if (m.pista.arena && j.perk !== 'solda' && j.perk !== 'escudo') return j.perk === 'nitro' ? Math.abs(j.entrada.d) < 0.2 : m.naves.some((o) => o !== j && o.estado === 'voando' && Math.hypot(o.x - j.x, o.z - j.z) < 24);
  const perto = (min, max, r) => m.naves.some((o) => { const d = o.dist - j.dist; return o !== j && o.estado === 'voando' && !o.chegada && d > min && d < max && Math.hypot(o.x - j.x, o.z - j.z) < r; });
  switch (j.perk) {
    case 'nitro': return Math.abs(j.entrada.d) < 0.35 && j.larga > 12;
    case 'bomba': case 'oleo': return perto(-60, -8, 70);
    case 'escudo': return m.tiros.some((t) => t.alvo === j.id) || m.tempo - j.autorEm < 1;
    case 'onda': return perto(-22, 22, 22);
    case 'solda': return j.vida.some((v) => v <= 0) || j.casco < j.dados.casco * 0.4;
  }
  return false;
}

// ---------- na arena ----------
const RUMOS = [0, 0.35, -0.35, 0.75, -0.75, 1.3, -1.3, 2.1, -2.1];
// escolhe um alvo por alguns segundos e vai até ele pelo rumo mais livre
function cacar(m, j, dt) {
  const { pista } = m, { manha, entrada: e } = j;
  e.r = 0;
  manha.troca = (manha.troca ?? 0) - dt;
  let alvo = manha.caixa !== undefined ? pista.caixas[manha.caixa] : acharAlvo(m, manha.alvo);
  if (manha.troca <= 0 || !alvo || alvo.estado === 'fora' || (manha.caixa !== undefined && m.caixas[manha.caixa] > m.tempo)) {
    manha.troca = 3 + m.sorte() * 4;
    manha.caixa = undefined;
    const perto = (l, d) => l.map((o) => [d(o), o]).sort((a, b) => a[0] - b[0])[0]?.[1];
    const dist = (o) => Math.hypot(o.x - j.x, o.z - j.z);
    if (m.bichos.length && m.sorte() < 0.55) alvo = perto(m.bichos, dist);
    // robô prefere um pouco a gente, mas não faz fila atrás de uma pessoa só
    else if (m.sorte() < 0.6) alvo = perto(m.naves.filter((o) => o !== j && o.estado === 'voando'), (o) => dist(o) * (o.robo ? 1.1 : 1) * (1 + 0.5 * m.naves.filter((k) => k !== j && k.robo && k.manha.alvo === o.id).length) * (0.8 + m.sorte() * 0.5));
    else { alvo = perto(pista.caixas.filter((c) => !(m.caixas[c.id] > m.tempo) && dist(c) > 15), (c) => dist(c) * (0.7 + m.sorte() * 0.6)); manha.caixa = alvo?.id; }
    manha.alvo = manha.caixa === undefined ? alvo?.id : 0;
  }
  const rumo = Math.atan2(j.eixos.f[2], j.eixos.f[0]);
  const virarPara = (falta) => { e.d = limitar(Math.atan2(Math.sin(falta), Math.cos(falta)) * 1.9, -1, 1) * (0.75 + 0.25 * manha.pericia); e.a = e.b = e.p = false; };
  let quer = alvo ? Math.atan2(alvo.z - j.z, alvo.x - j.x) : rumo;
  const d = alvo ? Math.hypot(alvo.x - j.x, alvo.z - j.z) : 99;
  if ((manha.olha = (manha.olha ?? 0) - dt) > 0) { virarPara(manha.vai - rumo); atirar(m, j, dt); return; }
  manha.olha = 0.12;
  // passou rente: abre antes de voltar, em vez de girar em volta
  if (d < 26 && manha.caixa === undefined) quer = rumo + manha.lado * 0.8;
  let melhor = quer, nota = Infinity;
  for (const r of RUMOS) {
    const a = quer + r, c = Math.cos(a), s = Math.sin(a);
    let ruim = Math.abs(r);
    for (const l of [12, 26, 42]) {
      const x = j.x + c * l, z = j.z + s * l, b = pista.parede(x, z, j.y);
      if (b > -3) ruim += (6 + b * 0.2) * (50 - l) / 40;
      if (pista.liquidoEm(x, z) === 2) ruim += 1.5;
      for (const o of pista.obstaculos) if (o.y0 < j.y + 1 && o.y1 > j.y - 1 && Math.hypot(o.x - x, o.z - z) < (o.raio ?? Math.max(o.meioComp, o.meioLarg)) + 4 && !(o.tipo === 'barril' && m.barris[o.id] > m.tempo)) ruim += 4;
    }
    if (ruim < nota) { nota = ruim; melhor = a; }
  }
  manha.vai = melhor;
  virarPara(melhor - rumo);
  // sobe ou desce atrás do que quer; perto do chão, vale a altura sobre ele
  const falta = Math.abs(Math.atan2(Math.sin(melhor - rumo), Math.cos(melhor - rumo)));
  e.g = falta > 0.9 ? -0.5 : d > 70 && falta < 0.4 ? 0.5 * manha.pericia : 0; // freia para virar, corre para chegar
  const alto = !alvo ? CRUZEIRO - j.altura : alvo.noAr || alvo.altura > 11 ? alvo.y + (alvo.alt ?? 0) - j.y : Math.max(CRUZEIRO, alvo.altura ?? alvo.alt ?? 0) - j.altura;
  const bico = Math.abs(alto) < 1.2 ? 0 : limitar(Math.atan2(alto, Math.max(14, Math.min(d, 60))), -0.75, 0.75);
  e.h = limitar(bico / NARIZ, -1, 1);
  if (pista.liquidoEm(j.x, j.z) === 2 && j.altura < 6) e.h = Math.max(e.h, 0.28);
  atirar(m, j, dt);
}
