// O piloto automático: os robôs, e quem já cruzou a chegada.
import { limitar } from './avaria.js';
import { armaPronta, mirar } from './combate.js';

const q = {};
export function sortearRota(m, j) { j.rota = m.pista.fitas.map((_, i) => i > 0 && m.sorte() < 0.45); }

export function pilotar(m, j, dt) {
  const { pista } = m;
  const e = j.entrada;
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
  if (j.chegada || m.fase !== 'corrida' || m.tempo < 4) return;
  if ((j.manha.pensa -= dt) > 0) return;
  j.manha.pensa = 0.25 + m.sorte() * 0.5;
  for (let i = 0; i < 2; i++) if (armaPronta(j, i) && podeMirar(m, j, mirar(m, j, i)) && m.sorte() < 0.5) { if (i) j.toque.b = true; else j.toque.a = true; }
  if (j.perk && m.sorte() < 0.35 && valePerk(m, j, q)) j.toque.p = true;
}

// no máximo dois robôs atirando na mesma pessoa de cada vez
function podeMirar(m, j, alvo) {
  if (!alvo) return false;
  if (alvo.robo) return true;
  return m.naves.filter((o) => o.robo && o !== j && o.visa.includes(alvo.id) && o.recarga.some((r, i) => o.visa[i] === alvo.id && o.recargaMax[i] - r < 2)).length < 2;
}

function valePerk(m, j, q) {
  const perto = (min, max, r) => m.naves.some((o) => { const d = o.dist - j.dist; return o !== j && o.estado === 'voando' && !o.chegada && d > min && d < max && Math.hypot(o.x - j.x, o.z - j.z) < r; });
  switch (j.perk) {
    case 'nitro': return Math.abs(j.entrada.d) < 0.35 && q.larga > 12;
    case 'bomba': case 'oleo': return perto(-60, -8, 70);
    case 'escudo': return m.tiros.some((t) => t.alvo === j.id) || m.tempo - j.autorEm < 1;
    case 'onda': return perto(-22, 22, 22);
    case 'solda': return j.vida.some((v) => v <= 0) || j.casco < j.dados.casco * 0.4;
  }
  return false;
}
