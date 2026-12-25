// O voo: corpo rígido sobre quatro molas de ar. Cada peça presa põe a sua força no lugar onde está; a que caiu, não.
import { calcularEixos, empurrar, explodir, ferir, intocavel, limitar } from './avaria.js';

const G = 26;
const ALTURA = 1.7; // distância do chão em repouso
const SOLO = 4.2; // acima disto a mola não alcança
const RIGIDEZ = 3.4;
const AMORTECE = 6.5;
const DIRECAO = 7; // quão firme a nave persegue o giro pedido
const RAIO = 1.7;
const COLCHAO = 8; // a que distância da parede a asa começa a segurar
const EXPLODE = 33; // m/s contra a parede
const EXPLODE_PILAR = 46; // pilar é fino: de raspão arranca a asa, em cheio explode
const [ASA_E, ASA_D, MOTOR_E, MOTOR_D, BICO, CAUDA] = [0, 1, 2, 3, 4, 5];
const MOLAS = [[2.1, -1.7], [2.1, 1.7], [-2.1, -1.7], [-2.1, 1.7]];
const n = [0, 1, 0];

export const velocidade = (j) => Math.hypot(j.vx, j.vz);

export function voar(m, j, dt) {
  const { pista } = m;
  const { f, u, r } = j.eixos;
  const F = j.forca;
  // o puxão entra aos poucos, para dar tempo de reagir
  for (let i = 0; i < 6; i++) { const alvo = j.vida[i] > 0 ? 1 : 0; F[i] += limitar(alvo - F[i], -dt / 0.4, dt / 0.4); }
  const M = j.massa;
  const d = m.fase === 'largada' ? 0 : limitar(j.entrada.d, -1, 1);
  j.leme += limitar(d - j.leme, -dt * 5.5, dt * 5.5);

  pista.normal(j.x, j.z, n);
  let ax = 0, ay = -G, az = 0;
  let tx = 0, ty = 0, tz = 0; // torque por unidade de massa, nos eixos do corpo

  // molas: sem a asa, aquele lado segura menos e a nave tomba para ele
  let apoio = 0;
  // empurra no meio do caminho entre a normal do chão e o teto da nave: nave tombada escorrega para o lado
  let ex = u[0] * 0.55 + n[0] * 0.45, ey = u[1] * 0.55 + n[1] * 0.45, ez = u[2] * 0.55 + n[2] * 0.45;
  const eh = Math.hypot(ex, ey, ez) || 1; ex /= eh; ey /= eh; ez /= eh;
  for (const [a, b] of MOLAS) {
    const px = f[0] * a + r[0] * b, py = f[1] * a + r[1] * b, pz = f[2] * a + r[2] * b;
    const vao = j.y + py - pista.chao(j.x + px, j.z + pz);
    if (vao > SOLO) continue;
    // velocidade daquele canto contra o chão
    const wx = j.wx * f[0] + j.wy * u[0] + j.wz * r[0], wy = j.wx * f[1] + j.wy * u[1] + j.wz * r[1], wz = j.wx * f[2] + j.wy * u[2] + j.wz * r[2];
    const vn = (j.vx + wy * pz - wz * py) * n[0] + (j.vy + wz * px - wx * pz) * n[1] + (j.vz + wx * py - wy * px) * n[2];
    const alvo = ALTURA - Math.sign(b) * j.leme * 0.5; // na curva, abaixa o lado de dentro
    const asa = 0.36 + 0.64 * F[b < 0 ? ASA_E : ASA_D];
    const forca = limitar((G / 4) * (1 + RIGIDEZ * (alvo - vao) / ALTURA) * asa - (AMORTECE / 4) * vn * (0.5 + 0.5 * asa), 0, G * 2.2) * (vao > ALTURA * 1.6 ? (SOLO - vao) / (SOLO - ALTURA * 1.6) : 1);
    apoio += 0.25;
    ax += ex * forca; ay += ey * forca; az += ez * forca;
    tx += -b * forca * 0.8; tz += a * forca * 0.8;
  }

  // motores
  const [a, b] = [F[MOTOR_E], F[MOTOR_D]];
  const corte = (j.fraca > 0 ? 0.5 : 1) * (j.turbo > 0 ? 2.3 : 1);
  const E = j.dados.arranque * corte * a * (0.5 * b + 0.72 * (1 - b));
  const D = j.dados.arranque * corte * b * (0.5 * a + 0.72 * (1 - a));
  const emergencia = j.dados.arranque * corte * 0.5 * (1 - a) * (1 - b);
  // empurra ao longo do chão, para onde o bico aponta
  let fx = f[0], fy = f[1], fz = f[2];
  const cai = fx * n[0] + fy * n[1] + fz * n[2];
  if (apoio) { fx -= n[0] * cai; fy -= n[1] * cai; fz -= n[2] * cai; }
  const fh = Math.hypot(fx, fy, fz) || 1; fx /= fh; fy /= fh; fz /= fh;
  const v = Math.hypot(j.vx, j.vz);
  const teto = j.dados.vmax * j.ajuste * (1 + j.embalo) * (j.turbo > 0 ? 1.27 : 1) * (j.vacuo > 0 ? 1.05 : 1);
  const vf = j.vx * fx + j.vy * fy + j.vz * fz;
  const toco = (2 - F[ASA_E] - F[ASA_D]) * 0.05; // asa arrancada arrasta no ar
  let puxa = m.fase === 'largada' ? -vf * 4 : E + D + emergencia;
  puxa -= Math.sign(vf) * j.dados.arranque * (j.turbo > 0 ? 2.3 : 1) * (vf / teto) ** 2 * (1 + toco);

  // aderência: tira a velocidade de lado e devolve parte dela para a frente
  const rh = Math.hypot(r[0], r[2]) || 1, rx = r[0] / rh, rz = r[2] / rh;
  const vl = j.vx * rx + j.vz * rz;
  const cola = 7 * (0.8 + 0.1 * (F[ASA_E] + F[ASA_D])) * (j.escorrega > 0 ? 0.16 : 1) * (apoio ? 1 : 0.22);
  ax -= vl * cola * rx; az -= vl * cola * rz;
  if (v > 5) puxa += (vl * vl * cola / v) * 0.5;
  ax += fx * puxa; ay += fy * puxa; az += fz * puxa;

  // direção
  const giro = j.dados.giro * (0.7 + 0.3 * F[BICO]);
  const firme = DIRECAO * (0.6 + 0.4 * F[CAUDA]);
  let pedido = -j.leme * giro * (j.escorrega > 0 ? 0.75 : 1);
  const rumoPista = Math.atan2(f[2] * j.dx - f[0] * j.dz, f[0] * j.dx + f[2] * j.dz); // + = a pista está à esquerda
  j.contra = Math.abs(rumoPista) > 1.9;
  // apontar demais para a parede vai ficando difícil: dá para raspar, não para se jogar nela sem querer
  const torto = -rumoPista * Math.sign(j.leme);
  if (torto > 0.2) pedido *= limitar(1 - (torto - 0.2) / 0.35, 0, 1);
  // muito atravessada na pista, a nave se endireita sozinha
  if (m.fase !== 'largada' && !j.contra) pedido += Math.sign(rumoPista) * Math.max(0, Math.abs(rumoPista) - 0.32) * 3.2 * F[CAUDA];
  if (Math.abs(d) < 0.12 && m.fase !== 'largada') pedido += limitar(rumoPista * 1.7, -0.45, 0.45);
  else if (j.contra) pedido += Math.sign(rumoPista) * 0.8;
  ty += 2.4 * firme * limitar(pedido - j.wy, -2.4, 2.4);
  // o que está quebrado puxa: a força fora do centro, com um teto para a nave sempre poder ser corrigida
  const p = j.dados.pecas;
  let avaria = (E * p.motorE.z + D * p.motorD.z) * 0.2 / corte;
  avaria += j.dados.arranque * 0.14 * Math.min(1.2, (v / j.dados.vmax) ** 2) * ((1 - F[ASA_E]) * 1.8 - (1 - F[ASA_D]) * 1.8);
  avaria += (1 - F[CAUDA]) * Math.sin(m.tempo * 4.6 + j.id) * 4.2;
  if (j.escorrega > 0) avaria += Math.sin(m.tempo * 9 + j.id) * 5;
  const maximo = 0.4 * 2.4 * DIRECAO * giro;
  j.puxao = limitar(avaria, -maximo, maximo);
  ty += j.puxao;

  // no ar, ou de lado, o giroscópio endireita aos poucos
  const cima = apoio ? 5 : 9;
  const [vx, vy, vz] = apoio ? n : [0, 1, 0];
  const cx = u[1] * vz - u[2] * vy, cy = u[2] * vx - u[0] * vz, cz = u[0] * vy - u[1] * vx;
  const reto = 0.5 + 0.25 * (F[ASA_E] + F[ASA_D]);
  tx += (cx * f[0] + cy * f[1] + cz * f[2]) * cima * reto; tz += (cx * r[0] + cy * r[1] + cz * r[2]) * cima;

  j.wx = limitar((j.wx + tx / 1.7 * dt) * Math.exp(-3.4 * dt), -6, 6);
  j.wy = limitar(j.wy + ty / 2.4 * dt, -4, 4);
  j.wz = limitar((j.wz + tz / 3 * dt) * Math.exp(-3.4 * dt), -5, 5);
  j.vx += ax * dt; j.vy += ay * dt; j.vz += az * dt;
  j.x += j.vx * dt; j.y += j.vy * dt; j.z += j.vz * dt;
  girar(j, dt);
  j.noAr = apoio === 0;

  for (const k of ['turbo', 'vacuo', 'fraca', 'escorrega', 'escudo', 'graca', 'protegida', 'imune']) if (j[k] > 0) j[k] = Math.max(0, j[k] - dt);
  baterNoChao(m, j);
  baterNaParede(m, j, dt);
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
  const chao = m.pista.chao(j.x, j.z);
  if (j.y - chao > 0.55) return;
  m.pista.normal(j.x, j.z, n);
  const vn = j.vx * n[0] + j.vy * n[1] + j.vz * n[2];
  // no fundo do abismo não há volta
  const a = m.pista.abismoEm(j.fita, j.m, 6);
  if (a && chao < m.pista.fitas[j.fita].y[j.amostra] - 6) { j.y = chao + 0.55; explodir(m, j, 'abismo'); return; }
  j.y = chao + 0.55;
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
  const b = m.pista.parede(j.x, j.z) + RAIO;
  if (b <= -COLCHAO) return;
  let gx = m.pista.parede(j.x + 2, j.z) - m.pista.parede(j.x - 2, j.z), gz = m.pista.parede(j.x, j.z + 2) - m.pista.parede(j.x, j.z - 2);
  const h = Math.hypot(gx, gz);
  if (h < 1e-3) { gx = j.x - m.pista.fitas[j.fita].x[j.amostra]; gz = j.z - m.pista.fitas[j.fita].z[j.amostra]; const k = Math.hypot(gx, gz) || 1; gx /= k; gz /= k; } else { gx /= h; gz /= h; }
  if (b <= 0) {
    // colchão de ar: a asa inteira amortece a chegada na parede; sem ela, quase nada segura
    const vai = j.vx * gx + j.vz * gz;
    if (vai <= 0) return;
    const asa = 0.3 + 0.7 * j.forca[gx * j.eixos.r[0] + gz * j.eixos.r[2] > 0 ? ASA_D : ASA_E];
    const freia = Math.min(vai, 95 * (1 + b / COLCHAO) * asa * dt);
    j.vx -= gx * freia; j.vz -= gz * freia;
    return;
  }
  j.x -= gx * Math.min(b, 3); j.z -= gz * Math.min(b, 3);
  const atrito = Math.exp(-0.7 * dt);
  j.vx *= atrito; j.vz *= atrito;
  chocar(m, j, -gx, -gz, j.x + gx * RAIO, j.z + gz * RAIO);
}

function baterEmCoisas(m, j) {
  if (j.estado !== 'voando') return;
  for (const o of m.pista.obstaculos) {
    const dx = j.x - o.x, dz = j.z - o.z;
    if (Math.abs(dx) > 8 || Math.abs(dz) > 8) continue;
    const d = Math.hypot(dx, dz), junto = o.raio + RAIO;
    if (d >= junto || j.y - o.y > 9) continue;
    if (o.tipo === 'barril') { if (!m.espelho && !(m.barris[o.id] > m.tempo)) m.estourar.push([o.id, j.id]); continue; }
    const nx = dx / (d || 1), nz = dz / (d || 1);
    j.x = o.x + nx * junto; j.z = o.z + nz * junto;
    chocar(m, j, nx, nz, o.x + nx * o.raio, o.z + nz * o.raio, EXPLODE_PILAR);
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
    const d = Math.hypot(dx, dy, dz);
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
