// O voo: a nave paira sobre um colchão de ar e obedece ao leme na hora. O leme pede um rumo em relação à pista e uma
// velocidade de lado; cada peça que falta tira força, entorta ou puxa.
import { calcularEixos, empurrar, explodir, ferir, intocavel, limitar } from './avaria.js';

const G = 26;
export const CRUZEIRO = 3.2, BAIXO = 1.4, ALTO = 11; // metros acima da superfície
const PULO = 14; // acima disto o colchão não alcança
const MOLA = 7; // rapidez com que chega à altura pedida
const RUMO = 0.29; // radianos de bico com o leme todo, numa nave de giro médio
const LADO = 13; // m/s para o lado com o leme todo
const ESQUIVA = 9; // e com a rolagem toda
const ADERE = 9;
const RAIO = 1.7, MEIA = 0.9; // tamanho da nave nas batidas
const COLCHAO = 10; // a que distância da parede a asa começa a segurar
const EXPLODE = 40; // m/s contra a parede
const EXPLODE_PILAR = 55; // de raspão arranca a asa, em cheio explode
const PONTA = 4.5; // quem pega só a ponta de um muro ou viga é jogado para o lado livre
const [ASA_E, ASA_D, MOTOR_E, MOTOR_D, BICO, CAUDA] = [0, 1, 2, 3, 4, 5];
const n = [0, 1, 0];

export const velocidade = (j) => Math.hypot(j.vx, j.vz);
export const alturaPedida = (h) => CRUZEIRO + (h > 0 ? h * (ALTO - CRUZEIRO) : h * (CRUZEIRO - BAIXO));

// Na ilha a nave voa para onde o bico aponta. O comando diz o ângulo do bico (`nariz`, em radianos), não a pressa de mudá-lo: soltou, a
// nave nivela sozinha e segue na altura em que está.
// `nivel` é a altura que ela persegue: rente ao chão acompanha as ladeiras; lá em cima só reage ao que vem pela frente
export const NARIZ = 0.9;
const ERGUE = 2.3, SEGUE = 7, SOLTA = 9, DESCE = 46, FREIA = 90;
const GAS = { pista: [0.4, 0.1], ilha: [0.5, 0.38] }; // quanto o freio tira e o acelerador põe na velocidade
const reto = (nivel) => { const t = limitar((nivel - SOLTA) / 9, 0, 1); return t * t * (3 - 2 * t); };
function nivelar(pista, j, superficie, dt) {
  const solto = reto(j.nivel);
  j.nivel -= (superficie - (j.base ?? superficie)) * solto;
  j.base = superficie;
  j.nariz += limitar((j.sobe * NARIZ - j.nariz) * Math.min(1, SEGUE * dt), -ERGUE * dt, ERGUE * dt);
  if (Math.abs(j.sobe) < 0.05 && Math.abs(j.nariz) < 0.09) j.nariz *= Math.exp(-14 * dt); // quase reto: firma logo, sem escorregar
  let pede = Math.hypot(j.vx, j.vz) * Math.tan(j.nariz);
  // solto rente demais, volta à altura de cruzeiro
  if (j.nivel < CRUZEIRO && j.sobe > -0.05 && pede < 5) pede = Math.max(pede, Math.min(5, (CRUZEIRO - j.nivel) * 3));
  j.taxa += limitar(pede - j.taxa, -FREIA * dt, FREIA * dt); // aos poucos, senão a nave passa do ponto e volta
  let min = BAIXO;
  if (solto) for (const s of [0.4, 0.8]) min = Math.max(min, pista.superficie(j.x + j.vx * s, j.z + j.vz * s, j.y) - superficie + (BAIXO + 2) * solto - s * 8);
  const max = Math.min(pista.dados.ceu - superficie, pista.teto(j.x, j.z, j.y) - superficie - 2);
  j.taxa = Math.min(j.taxa, Math.sqrt(FREIA * Math.max(0, max - j.nivel))); // chega macio ao céu
  const quer = Math.min(max, Math.max(min, j.nivel + j.taxa * dt));
  j.taxa = limitar((quer - j.nivel) / dt, -DESCE, 46);
  j.nivel = Math.min(Math.max(BAIXO, max), j.nivel + j.taxa * dt);
  // chão e céu devolvem o bico ao reto
  if (j.nariz < 0 && j.nivel < min + 1.5 || j.nariz > 0 && j.nivel > max - 3) j.nariz *= Math.exp(-14 * dt);
  return solto;
}

const NA_ARENA = { vmax: 0.64, giro: 1.75, lado: 0.45, explode: 62 }; // sem pista o leme gira a nave, e ela anda mais devagar

// perto do fim do mar a nave faz a volta sozinha, para o lado que estiver mais fácil
const MARGEM = 48;
function daVolta(pista, j) {
  const longe = Math.hypot(j.x, j.z), perto = (longe - pista.dados.mar.fim + MARGEM) / 30;
  if (perto <= 0) return 0;
  const { f, r } = j.eixos, sai = (f[0] * j.x + f[2] * j.z) / longe;
  return (j.x * r[0] + j.z * r[2] > 0 ? -1 : 1) * 3.4 * Math.min(1, perto) * limitar(sai + 0.35, 0, 1);
}

export function voar(m, j, dt) {
  const { pista } = m, { arena } = pista;
  if (arena) { const h = Math.hypot(j.eixos.f[0], j.eixos.f[2]) || 1; j.dx = j.eixos.f[0] / h; j.dz = j.eixos.f[2] / h; }
  const { f, u, r } = j.eixos;
  const F = j.forca;
  // o puxão entra aos poucos, para dar tempo de reagir
  for (let i = 0; i < 6; i++) { const alvo = j.vida[i] > 0 ? 1 : 0; F[i] += limitar(alvo - F[i], -dt / 0.4, dt / 0.4); }
  const largada = m.fase === 'largada';
  j.leme += limitar((largada ? 0 : limitar(j.entrada.d, -1, 1)) - j.leme, -dt * 14, dt * 14);
  const quer = largada ? 0 : limitar(j.entrada.h, -1, 1);
  j.sobe += limitar(quer - j.sobe, -dt * 9, dt * 9);
  j.gas += limitar((largada ? 0 : limitar(j.entrada.g, -1, 1)) - j.gas, -dt * 4, dt * 4);
  j.rolo += limitar((largada ? 0 : limitar(j.entrada.r, -1, 1)) - j.rolo, -dt * 7, dt * 7);
  const [freio, pe] = arena ? GAS.ilha : GAS.pista, gas = 1 + j.gas * (j.gas > 0 ? pe : freio), solta = 1 - 0.28 * j.gas; // devagar vira mais
  const faltaE = 1 - F[ASA_E], faltaD = 1 - F[ASA_D];

  pista.normal(j.x, j.z, n, j.y);
  const superficie = pista.superficie(j.x, j.z, j.y);
  j.altura = j.y - superficie;
  const buraco = pista.abismoEm(j.fita, j.m) && superficie < pista.fitas[j.fita].y[j.amostra] - 6;
  // longe do chão, a inclinação dele não conta
  if (arena) { const s = 1 - nivelar(pista, j, superficie, dt), h = Math.hypot(n[0] * s, n[1], n[2] * s); n[0] *= s / h; n[1] /= h; n[2] *= s / h; }
  const apoio = arena || !buraco && j.altura < PULO;
  j.noAr = !apoio;
  let ax = 0, ay = -G, az = 0;
  if (apoio) {
    const alvo = Math.max(1.1, (arena ? j.nivel : alturaPedida(j.sobe)) - (faltaE + faltaD) * 0.45);
    const ladeira = -(n[0] * j.vx + n[2] * j.vz) / n[1]; // quanto o chão sobe por segundo debaixo da nave
    ay = limitar(MOLA * MOLA * (alvo - j.altura) - 2 * MOLA * (j.vy - ladeira - (arena ? j.taxa : 0)), arena ? -FREIA : -48, 90);
  }

  // motores
  const [a, b] = [F[MOTOR_E], F[MOTOR_D]];
  const corte = (j.fraca > 0 ? 0.5 : 1) * (j.frio > 0 ? 0.6 : 1) * (j.turbo > 0 ? 2.3 : 1);
  const E = j.dados.arranque * corte * a * (0.5 * b + 0.72 * (1 - b));
  const D = j.dados.arranque * corte * b * (0.5 * a + 0.72 * (1 - a));
  const emergencia = j.dados.arranque * corte * 0.5 * (1 - a) * (1 - b);
  // empurra ao longo do chão, para onde o bico aponta
  let fx = f[0], fz = f[2];
  let fh = Math.hypot(fx, fz) || 1; fx /= fh; fz /= fh;
  const v = Math.hypot(j.vx, j.vz);
  const teto = j.dados.vmax * gas * (arena ? NA_ARENA.vmax * (1 - 0.16 * Math.abs(j.leme)) * Math.cos(j.nariz) * (1 - 0.25 * Math.sin(j.nariz)) : 1) * (j.frio > 0 ? 0.82 : 1) * j.ajuste * (1 + j.embalo) * (j.turbo > 0 ? 1.27 : 1) * (j.vacuo > 0 ? 1.05 : 1);
  const vf = j.vx * fx + j.vz * fz;
  const toco = (faltaE + faltaD) * 0.05; // asa arrancada arrasta no ar
  let puxa = largada ? -vf * 4 : E + D + emergencia;
  puxa -= Math.sign(vf) * j.dados.arranque * (j.turbo > 0 ? 2.3 : 1) * (vf / teto) ** 2 * (1 + toco);

  // o que está quebrado puxa: entorta o rumo e exige a mão no direcional
  const solto = j.escorrega > 0 ? 1 : 0;
  let puxao = (faltaD - faltaE) * 0.085 + (F[MOTOR_E] - F[MOTOR_D]) * 0.055; // + = para a direita
  puxao += (1 - F[CAUDA]) * Math.sin(m.tempo * 4.6 + j.id) * 0.075 + solto * Math.sin(m.tempo * 7 + j.id) * 0.3;
  j.puxao = puxao;

  // de lado: persegue a velocidade que o leme pede, em vez de só frear a deriva
  const agil = (j.frio > 0 ? 0.55 : 1) * (j.dados.giro / 1.28) * (0.75 + 0.25 * F[BICO]);
  const rh = Math.hypot(r[0], r[2]) || 1, rx = r[0] / rh, rz = r[2] / rh;
  const vl = j.vx * rx + j.vz * rz;
  const cola = ADERE * (0.8 + 0.1 * (F[ASA_E] + F[ASA_D])) * (solto ? 0.22 : 1) * (apoio ? 1 : 0.35);
  const pedeLado = ((j.leme * LADO * (arena ? NA_ARENA.lado : 1) + j.rolo * ESQUIVA) * agil + puxao * 20) * Math.min(1, v / 40) * (largada ? 0 : 1);
  ax += (pedeLado - vl) * cola * rx; az += (pedeLado - vl) * cola * rz;
  if (v > 5) puxa += (vl * vl * cola / v) * 0.4;
  ax += fx * puxa; az += fz * puxa;

  // direção: o leme é um ângulo em relação à pista
  const rumoPista = Math.atan2(f[2] * j.dx - f[0] * j.dz, f[0] * j.dx + f[2] * j.dz); // + = a nave aponta para a direita da pista
  j.contra = Math.abs(rumoPista) > 1.9;
  const firme = 14 * (0.6 + 0.4 * F[CAUDA]) * (solto ? 0.6 : 1);
  const pedido = largada ? 0 : arena ? limitar(-(j.leme * NA_ARENA.giro * solta * agil + puxao * 3 + daVolta(pista, j)), -2.6, 2.6) : limitar(7 * (rumoPista - (j.contra ? 0 : j.leme * RUMO * agil + puxao)), -2.3, 2.3);
  j.wy += limitar(pedido - j.wy, -2.4, 2.4) * Math.min(1, firme * dt);

  // inclinação: acompanha o chão, deita na curva, empina ao subir e tomba para o lado da asa que falta
  const rola = limitar(j.leme * 0.42 * Math.min(1, v / 40) + (faltaD - faltaE) * 0.3 + solto * Math.sin(m.tempo * 6) * 0.2, -0.7, 0.7) + j.rolo * 0.75;
  const empina = apoio ? (arena ? j.nariz : 0) + limitar((j.vy - (arena ? j.taxa : 0) + (n[0] * j.vx + n[2] * j.vz) / n[1]) * 0.018, -0.24, 0.24) : limitar(j.vy * 0.012, -0.3, 0.3);
  const [nx, ny, nz] = apoio ? n : [0, 1, 0];
  let cx = nx + r[0] * Math.tan(rola) - fx * Math.tan(empina), cy = ny + r[1] * Math.tan(rola), cz = nz + r[2] * Math.tan(rola) - fz * Math.tan(empina);
  const ch = Math.hypot(cx, cy, cz) || 1; cx /= ch; cy /= ch; cz /= ch;
  const tx = u[1] * cz - u[2] * cy, ty = u[2] * cx - u[0] * cz, tz = u[0] * cy - u[1] * cx;
  const reto = 0.6 + 0.2 * (F[ASA_E] + F[ASA_D]);
  j.wx += ((tx * f[0] + ty * f[1] + tz * f[2]) * 75 * reto - j.wx * 13) * dt;
  j.wz += ((tx * r[0] + ty * r[1] + tz * r[2]) * 60 - j.wz * 12) * dt;
  j.wx = limitar(j.wx, -7, 7); j.wy = limitar(j.wy, -4, 4); j.wz = limitar(j.wz, -5, 5);

  j.vx += ax * dt; j.vy += ay * dt; j.vz += az * dt;
  j.x += j.vx * dt; j.y += j.vy * dt; j.z += j.vz * dt;
  girar(j, dt);

  for (const k of ['turbo', 'vacuo', 'fraca', 'fogo', 'acido', 'frio', 'escorrega', 'escudo', 'graca', 'protegida', 'imune']) if (j[k] > 0) j[k] = Math.max(0, j[k] - dt);
  baterNoChao(m, j);
  if (j.estado === 'voando') baterNaParede(m, j, dt);
  baterEmCoisas(m, j);
}

function girar(j, dt) {
  const { wx, wy, wz } = j;
  const { qx: x, qy: y, qz: z, qw: w } = j;
  const h = dt / 2;
  j.qx += (w * wx + y * wz - z * wy) * h;
  j.qy += (w * wy + z * wx - x * wz) * h;
  j.qz += (w * wz + x * wy - y * wx) * h;
  j.qw += (-x * wx - y * wy - z * wz) * h;
  const c = Math.hypot(j.qx, j.qy, j.qz, j.qw);
  j.qx /= c; j.qy /= c; j.qz /= c; j.qw /= c;
  calcularEixos(j);
}

function baterNoChao(m, j) {
  const chao = m.pista.superficie(j.x, j.z, j.y);
  const fundo = chao + 0.6 - j.y;
  if (fundo < 0) return;
  // no fundo do abismo, ou contra a beira de lá, não há volta
  if (m.pista.abismoEm(j.fita, j.m, 6) && (fundo > 3 || chao < m.pista.fitas[j.fita].y[j.amostra] - 6)) { j.y = chao + 0.6; explodir(m, j, 'abismo'); return; }
  m.pista.normal(j.x, j.z, n, j.y);
  const vn = j.vx * n[0] + j.vy * n[1] + j.vz * n[2];
  j.y = chao + 0.6;
  if (vn >= 0) return;
  j.vx -= n[0] * vn * 1.2; j.vy -= n[1] * vn * 1.2; j.vz -= n[2] * vn * 1.2;
  if (vn < -20) { ferir(m, j, BICO, (-vn - 20) * 1.5); m.eventos.push({ t: 'raspa', q: j.id, x: j.x, y: j.y, z: j.z, f: 1 }); }
}

// pancada contra algo parado, com a normal (nx, nz) apontando para longe dele
function chocar(m, j, nx, nz, x, z, limite = EXPLODE) {
  const vn = j.vx * nx + j.vz * nz;
  if (vn >= 0) return;
  const forte = -vn;
  if (forte > limite && !intocavel(m, j) && j.escudo <= 0) return explodir(m, j, 'batida');
  const volta = forte > limite ? 1.1 : 1.3;
  j.vx -= nx * vn * volta; j.vz -= nz * vn * volta;
  // vira o bico para sair da parede
  const { f, r } = j.eixos;
  const lado = nx * r[0] + nz * r[2]; // + = a saída está à direita
  j.wy = limitar(j.wy - Math.sign(lado) * Math.min(1.5, 0.25 + forte * 0.06), -2.2, 2.2);
  if (forte > 12) {
    const deFrente = Math.abs(nx * f[0] + nz * f[2]) > 0.75;
    ferir(m, j, deFrente ? BICO : lado > 0 ? ASA_E : ASA_D, (forte - 8) * 1.7);
    j.wx += (lado > 0 ? -1 : 1) * Math.min(2, forte * 0.08);
  }
  if (forte > 2.5) m.eventos.push({ t: 'raspa', q: j.id, x, y: j.y, z, f: Math.min(1, forte / 25) });
}

function baterNaParede(m, j, dt) {
  const { pista } = m, { y } = j, b = pista.parede(j.x, j.z, y) + RAIO;
  // a testa da boca do túnel: por dentro não é parede, então quem chega alto demais bate aqui
  if (pista.arena && y > pista.teto(j.x, j.z, y) + 1) {
    const v = Math.hypot(j.vx, j.vz) || 1, nx = -j.vx / v, nz = -j.vz / v;
    j.x -= j.vx * dt * 1.5; j.z -= j.vz * dt * 1.5;
    chocar(m, j, nx, nz, j.x - nx * RAIO, j.z - nz * RAIO, NA_ARENA.explode);
    return;
  }
  if (b <= -COLCHAO) return;
  let gx = pista.parede(j.x + 2, j.z) - pista.parede(j.x - 2, j.z), gz = pista.parede(j.x, j.z + 2) - pista.parede(j.x, j.z - 2);
  const h = Math.hypot(gx, gz);
  if (pista.arena && h < 1e-3) { const k = Math.hypot(j.x, j.z) || 1; gx = j.x / k; gz = j.z / k; } else if (h < 1e-3) { gx = j.x - m.pista.fitas[j.fita].x[j.amostra]; gz = j.z - m.pista.fitas[j.fita].z[j.amostra]; const k = Math.hypot(gx, gz) || 1; gx /= k; gz /= k; } else { gx /= h; gz /= h; }
  if (b <= 0) {
    // colchão de ar: a asa inteira amortece a chegada na parede; sem ela, quase nada segura
    const vai = j.vx * gx + j.vz * gz;
    if (vai <= 0) return;
    const asa = 0.3 + 0.7 * j.forca[gx * j.eixos.r[0] + gz * j.eixos.r[2] > 0 ? ASA_D : ASA_E];
    const freia = Math.min(vai, 105 * (1 + b / COLCHAO) * asa * dt);
    j.vx -= gx * freia; j.vz -= gz * freia;
    return;
  }
  j.x -= gx * Math.min(b, 3); j.z -= gz * Math.min(b, 3);
  const atrito = Math.exp(-0.7 * dt);
  j.vx *= atrito; j.vz *= atrito;
  chocar(m, j, -gx, -gz, j.x + gx * RAIO, j.z + gz * RAIO, pista.arena ? NA_ARENA.explode : EXPLODE);
}

function baterEmCoisas(m, j) {
  if (j.estado !== 'voando') return;
  for (const o of m.pista.obstaculos) {
    const dx = j.x - o.x, dz = j.z - o.z;
    const longe = (o.raio ?? o.meioLarg + o.meioComp) + RAIO;
    if (Math.abs(dx) > longe || Math.abs(dz) > longe) continue;
    const porCima = o.y1 + MEIA - j.y, porBaixo = j.y + MEIA - o.y0;
    if (porCima <= 0 || porBaixo <= 0) continue;
    let nx, nz, x, z, dentro;
    if (o.forma === 'caixa') {
      const a = dx * o.dx + dz * o.dz, b = -dx * o.dz + dz * o.dx;
      const da = o.meioComp + RAIO - Math.abs(a), db = o.meioLarg + RAIO - Math.abs(b);
      if (da <= 0 || db <= 0) continue;
      // bate de frente ou pela ponta: vale o lado por onde entrou menos
      const deLado = db < da + 1.2 || (db < PONTA && Math.sign(b) === -Math.sign(o.lado)), s = Math.sign(deLado ? b : a) || 1;
      dentro = deLado ? db : da;
      nx = deLado ? -o.dz * s : o.dx * s; nz = deLado ? o.dx * s : o.dz * s;
      x = j.x - nx * RAIO; z = j.z - nz * RAIO;
    } else {
      const d = Math.hypot(dx, dz);
      dentro = o.raio + RAIO - d;
      if (dentro <= 0) continue;
      nx = dx / (d || 1); nz = dz / (d || 1); x = o.x + nx * o.raio; z = o.z + nz * o.raio;
    }
    if (o.tipo === 'barril') { if (!m.espelho && !(m.barris[o.id] > m.tempo)) m.estourar.push([o.id, j.id]); continue; }
    // de raspão por cima ou por baixo: arranha e segue
    if (Math.min(porCima, porBaixo) < 1.9) {
      const s = porCima < porBaixo ? 1 : -1;
      j.y += s * Math.min(porCima, porBaixo);
      if (j.vy * s < 2) j.vy = 2 * s;
      if (!(j.raspou > m.tempo)) {
        j.raspou = m.tempo + 0.4;
        ferir(m, j, s > 0 ? BICO : CAUDA, 9);
        m.eventos.push({ t: 'raspa', q: j.id, x: j.x, y: j.y - s * MEIA, z: j.z, f: 0.7 });
      }
      continue;
    }
    j.x += nx * dentro; j.z += nz * dentro;
    if (dentro > 1.7) { // bateu a ponta de frente: o golpe é forte, mas quem empurra é o canto
      ferir(m, j, nx * j.eixos.r[0] + nz * j.eixos.r[2] > 0 ? ASA_E : ASA_D, 26);
      j.vx = j.vx * 0.72 + nx * 14; j.vz = j.vz * 0.72 + nz * 14;
      m.eventos.push({ t: 'raspa', q: j.id, x, y: j.y, z, f: 1 });
      continue;
    }
    chocar(m, j, nx, nz, x, z, m.pista.arena ? NA_ARENA.explode : EXPLODE_PILAR);
    if (j.estado !== 'voando') return;
  }
}

// nave com nave: troca de velocidade pelo peso; pancada forte machuca o lado que bateu
export function trombar(m) {
  const l = m.naves;
  for (let i = 0; i < l.length; i++) for (let k = i + 1; k < l.length; k++) {
    const a = l[i], b = l[k];
    if (a.estado !== 'voando' || b.estado !== 'voando' || a.protegida > 0 || b.protegida > 0 || a.chegada || b.chegada) continue;
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    const d = Math.hypot(dx, dy * 1.5, dz);
    if (d >= 4 || d < 1e-4) continue;
    const nx = dx / d, nz = dz / d, soma = a.massa + b.massa;
    a.x -= nx * (4 - d) * b.massa / soma; a.z -= nz * (4 - d) * b.massa / soma;
    b.x += nx * (4 - d) * a.massa / soma; b.z += nz * (4 - d) * a.massa / soma;
    const vn = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
    if (vn >= 0) continue;
    const j = -1.45 * vn * a.massa * b.massa / soma / 6;
    const x = a.x + nx * 2, y = (a.y + b.y) / 2, z = a.z + nz * 2;
    empurrar(a, x, y, z, -nx * j, 0, -nz * j); empurrar(b, x, y, z, nx * j, 0, nz * j);
    if (vn < -3) m.eventos.push({ t: 'raspa', q: a.id, x, y, z, f: Math.min(1, -vn / 20) });
    if (vn < -7) for (const [e, o] of [[a, b], [b, a]]) ferir(m, e, perto(e, x, z), (-vn - 5) * 1.6 * Math.min(1.6, o.massa / e.massa), o.id);
  }
}
function perto(j, x, z) {
  const { f, r } = j.eixos;
  const a = (x - j.x) * f[0] + (z - j.z) * f[2], b = (x - j.x) * r[0] + (z - j.z) * r[2];
  if (Math.abs(b) > Math.abs(a) * 0.6) return b < 0 ? ASA_E : ASA_D;
  return a > 0 ? BICO : CAUDA;
}
