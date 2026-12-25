// A mobília que as três provas têm: turbos, caixas, barris, oficinas, largada, placas de atalho, abismos e avisos.
import { THREE, METAL, textura, peca, caixa, tubo, juntar } from '../base.js';
import { VOLUME, uFundo, GLSL_FUNDO } from '../pos.js';
import { malha, temMalha } from '../malha.js';
import { cabe, matriz, rumo, pintar } from './comum.js';
import { texturaRuido } from './terreno.js';

// as peças valem nos três biomas: vêm antes de qualquer cenário ser erguido
export const MALHAS = ['tambor', 'caixote', 'refletor', 'gerador', 'pneu', 'barreira'].map((n) => `pecas/${n}`);

export const AMBAR = [1.9, 0.72, 0.05], CIANO = [0.06, 1.1, 1.9], VERMELHO = [1.5, 0.02, 0.01], VERDE = [0.03, 1.4, 0.3], FRIA = [1.5, 2.1, 2.6];
const corDe = (c) => new THREE.Color(c[0], c[1], c[2]);
// bloquinho que brilha
export const luz = (l, a, p, cor, x = 0, y = 0, z = 0) => pintar(new THREE.BoxGeometry(l, a, p).translate(x, y, z), corDe(cor));
// leva uma forma do referencial do objeto (x à frente, z à direita) para o mundo
export const no = (g, o, y = o.y) => g.applyMatrix4(matriz(o.x, y, o.z, rumo(o.dx, o.dz)));
export const local = (o, x, y, z) => [o.x + o.dx * x - o.dz * z, y, o.z + o.dz * x + o.dx * z];
// barra entre dois pontos, para treliça, cabo e escora
const A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Quaternion(), UM = new THREE.Vector3(1, 0, 0);
export function barra(a, b, grosso, cor = '#5a5550', op = {}) {
  A.set(...a); B.set(...b).sub(A);
  const g = caixa(B.length(), grosso, grosso, cor, { metal: METAL.gasto, ...op });
  g.applyQuaternion(Q.setFromUnitVectors(UM, B.clone().normalize()));
  return g.translate(A.x + B.x / 2, A.y + B.y / 2, A.z + B.z / 2);
}
// treliça de seção quadrada ao longo de um segmento
export function trelica(a, b, lado, cor, grosso = 0.28, modulo = lado * 1.3) {
  const va = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(va), comp = d.length();
  d.normalize();
  const u = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const v = new THREE.Vector3().crossVectors(d, u).normalize(); u.crossVectors(v, d).normalize();
  const n = Math.max(1, Math.round(comp / modulo)), l = [];
  const em = (s, i, j) => va.clone().addScaledVector(d, s).addScaledVector(u, i * lado / 2).addScaledVector(v, j * lado / 2).toArray();
  const cantos = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  cantos.forEach(([i, j], c) => {
    l.push(barra(em(0, i, j), em(comp, i, j), grosso, cor));
    const [i2, j2] = cantos[(c + 1) % 4];
    for (let s = 0; s < n; s++) l.push(barra(em(s * comp / n, i, j), em((s + 1) * comp / n, i2, j2), grosso * 0.55, cor));
    l.push(barra(em(0, i, j), em(0, i2, j2), grosso, cor), barra(em(comp, i, j), em(comp, i2, j2), grosso, cor));
  });
  return juntar(l);
}

// ---------- o que é de cada oficina ----------
const guardados = new WeakMap();
function daOficina(of, nome, fazer) {
  let m = guardados.get(of);
  if (!m) guardados.set(of, (m = new Map()));
  if (!m.has(nome)) m.set(nome, fazer());
  return m.get(nome);
}
export const ruidoDe = (of) => daOficina(of, 'ruido', () => ({ value: of.dono(texturaRuido()) }));
// modelo escaneado, com a base no chão e o meio na origem, esticado para a medida pedida (x, y, z)
function escaneado(of, palco, nome, medida) {
  return daOficina(of, `${nome}|${medida}`, () => {
    const tem = temMalha(`pecas/${nome}`);
    const g = tem ? malha(`pecas/${nome}`, palco.nivel >= 2 ? 0 : 1) : new THREE.BoxGeometry(1, 1, 1);
    g.computeBoundingBox();
    const b = g.boundingBox, t = b.getSize(new THREE.Vector3());
    g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
    g.scale(medida[0] / t.x, medida[1] / t.y, medida[2] / t.z);
    const mat = daOficina(of, nome, () => {
      if (!tem) return of.dono(new THREE.MeshStandardMaterial({ color: '#4a4a3a', roughness: 0.8 }));
      const d = textura(`pecas/${nome}_d`, { cor: true }), n = textura(`pecas/${nome}_n`), a = textura(`pecas/${nome}_arm`);
      d.flipY = n.flipY = a.flipY = false;
      return of.dono(new THREE.MeshStandardMaterial({ map: d, normalMap: n, normalScale: new THREE.Vector2(1, -1), roughnessMap: a, metalnessMap: a, metalness: 1, roughness: 1, color: '#b8b4ae', envMapIntensity: 1.3 }));
    });
    return { g: of.dono(g), mat };
  });
}

// ---------- fogo ----------
const V_FOGO = `
uniform float uT; varying vec2 vUv; varying float vFase, vDist;
void main() {
  vUv = uv; vFase = fract(modelMatrix[3].x * 0.37 + modelMatrix[3].z * 0.61);
  vec3 pe = modelMatrix[3].xyz, lado = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0]));
  vec4 mv = viewMatrix * vec4(pe + lado * position.x + vec3(0., position.y, 0.), 1.);
  vDist = -mv.z; gl_Position = projectionMatrix * mv;
}`;
const F_FOGO = `
uniform sampler2D tRuido; uniform float uT; varying vec2 vUv; varying float vFase, vDist; ${GLSL_FUNDO}
void main() {
  float x = vUv.x * 2. - 1., y = vUv.y;
  float a = texture2D(tRuido, vec2(x * 0.3 + vFase * 7., y * 0.42 - uT * 0.85)).b, b = texture2D(tRuido, vec2(x * 0.75 - vFase * 3., y * 0.9 - uT * 1.7)).a;
  float torce = x + (a - 0.5) * 1.3 * y;
  float forma = 1. - abs(torce) / max(0.08, 0.85 - y * 0.55);
  float f = smoothstep(0.05, 0.75, forma + (a * 0.6 + b * 0.8 - 0.75) * 1.5 - y * 0.85) * smoothstep(0., 0.09, y);
  f *= smoothstep(0., 0.6, fundoDaCena() - vDist + 0.5);
  vec3 cor = mix(vec3(1.6, 0.12, 0.005), vec3(7., 1.7, 0.08), smoothstep(0.1, 0.6, f));
  cor = mix(cor, vec3(14., 7.5, 1.6), smoothstep(0.65, 1., f) * (1. - y));
  gl_FragColor = vec4(cor * f, f * 0.25);
}`;
const V_BRASA = `
uniform float uT; attribute vec4 sorte; varying vec3 vCor;
void main() {
  float s = fract(uT * (0.35 + sorte.y * 0.5) + sorte.x), a = sorte.w * 6.2832;
  vec3 q = vec3((sorte.z - 0.5) * 0.6 + sin(s * 7. + a) * s * 0.7, 0.2 + s * (2.5 + sorte.z * 3.), (sorte.y - 0.5) * 0.6 + cos(s * 6. + a) * s * 0.7);
  vec4 mv = modelViewMatrix * vec4(q, 1.);
  gl_Position = projectionMatrix * mv;
  float px = 0.07 * (1. - s) * projectionMatrix[1][1] * 450. / -mv.z;
  vCor = vec3(9., 2.6, 0.2) * (1. - s) * min(1., px);
  gl_PointSize = clamp(px, 1., 6.);
}`;
// chama larga com brasas subindo, com o pé em (x, y, z)
export function fogo(ctx, x, y, z, tam = 1) {
  const { of, uT } = ctx;
  const k = daOficina(of, 'fogo', () => {
    const chama = of.dono(new THREE.PlaneGeometry(1.5, 2.3).translate(0, 1, 0));
    const m = of.dono(new THREE.ShaderMaterial({
      vertexShader: V_FOGO, fragmentShader: F_FOGO, transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uProf: uFundo.uProf, uProfTela: uFundo.uProfTela, uCorte: uFundo.uCorte, tRuido: ruidoDe(of), uT },
    }));
    const brasas = of.dono(new THREE.BufferGeometry()), S = [];
    for (let i = 0; i < 64; i++) S.push((i * 0.618) % 1, (i * 0.377) % 1, (i * 0.729) % 1, (i * 0.213) % 1);
    brasas.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(48), 3));
    brasas.setAttribute('sorte', new THREE.Float32BufferAttribute(S.slice(0, 64), 4));
    const b = of.dono(new THREE.ShaderMaterial({ vertexShader: V_BRASA, fragmentShader: 'varying vec3 vCor; void main() { gl_FragColor = vec4(vCor, 1.); }', uniforms: { uT }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    return { chama, m, brasas, b };
  });
  const c = new THREE.Mesh(k.chama, k.m), f = new THREE.Points(k.brasas, k.b);
  for (const o of [c, f]) { o.position.set(x, y, z); o.scale.setScalar(tam); o.updateMatrix(); }
  c.layers.set(VOLUME);
  of.guardar(c, { recebe: false, alcance: 170 });
  of.guardar(f, { recebe: false, alcance: 70, ordem: 3 });
  // `ver` mede a distância pela esfera: a destas está em volta do próprio objeto
  for (const o of [c, f]) o.userData.bola = new THREE.Sphere(o.position, 3);
}
// mancha de luz quente que o fogo ou o refletor jogam no chão
function claraoNoChao(ctx, x, z, raio, cor) {
  const { of, p } = ctx;
  const mat = daOficina(of, 'clarao', () => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const q = c.getContext('2d'), g = q.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, '#fff'); g.addColorStop(0.35, '#666'); g.addColorStop(1, '#000');
    q.fillStyle = g; q.fillRect(0, 0, 64, 64);
    return of.dono(new THREE.MeshBasicMaterial({ map: of.dono(new THREE.CanvasTexture(c)), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  });
  const g = new THREE.PlaneGeometry(raio * 2, raio * 2, 6, 6).rotateX(-Math.PI / 2).translate(x, 0, z), v = g.attributes.position;
  // segue o chão, mas não sobe paredão
  const meio = p.superficie(x, z);
  for (let i = 0; i < v.count; i++) v.setY(i, Math.min(meio + 0.4, p.superficie(v.getX(i), v.getZ(i))) + 0.12);
  of.lote(mat, pintar(g.toNonIndexed(), new THREE.Color(...cor)), x, z, { alcance: 170 });
}
export function tamborAceso(ctx, x, y, z, giro = 0) {
  const { of, palco } = ctx;
  const t = escaneado(of, palco, 'tambor', [1.1, 1.5, 1.1]);
  of.copia('tamborFogo', t.g, t.mat, { x, y, z, ry: giro }, { alcance: 170 });
  fogo(ctx, x, y + 1.3, z);
  of.halo(x, y + 2, z, new THREE.Color(0.35, 0.13, 0.02), 6);
  claraoNoChao(ctx, x, z, 5.5, [0.3, 0.09, 0.012]);
}
// cabo grosso largado no chão, em curva
function cabo(ctx, a, b, sobe = 0.16) {
  const { of, p } = ctx, l = [];
  const pt = (u) => {
    const x = a[0] + (b[0] - a[0]) * u + Math.sin(u * 9.4) * 0.45 * Math.sin(u * Math.PI), z = a[1] + (b[1] - a[1]) * u + Math.cos(u * 7.1) * 0.45 * Math.sin(u * Math.PI);
    return [x, p.superficie(x, z) + sobe, z];
  };
  for (let i = 0; i < 9; i++) l.push(barra(pt(i / 9), pt((i + 1) / 9), 0.13, '#0d0c0b', { pintura: 0.9 }));
  of.lote(of.metal, juntar(l), a[0], a[1], { alcance: 130 });
}

// uma só tela com faixas de aviso, quadriculado e letreiros; cada linha tem 1024 x 128
function atlas(linhas) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 128 * 16;
  const x = c.getContext('2d');
  let semente = 3;
  const sorte = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
  linhas.forEach((linha, i) => {
    const y = i * 128;
    x.save(); x.beginPath(); x.rect(0, y, 1024, 128); x.clip();
    if (linha === 'aviso') {
      x.fillStyle = '#b98512'; x.fillRect(0, y, 1024, 128);
      x.fillStyle = '#17130f';
      for (let k = -1; k < 8; k++) { x.beginPath(); x.moveTo(k * 146, y + 128); x.lineTo(k * 146 + 73, y + 128); x.lineTo(k * 146 + 201, y); x.lineTo(k * 146 + 128, y); x.fill(); }
    } else if (linha === 'xadrez') {
      for (let k = 0; k < 16; k++) for (let j = 0; j < 2; j++) { x.fillStyle = (k + j) % 2 ? '#a8a294' : '#1c1a18'; x.fillRect(k * 64, y + j * 64, 64, 64); }
      for (let k = 0; k < 2600; k++) { x.fillStyle = 'rgba(120,96,70,0.3)'; x.fillRect(sorte() * 1024, y + sorte() * 128, 2 + sorte() * 9, 2 + sorte() * 4); }
    } else if (linha) {
      x.fillStyle = '#24201c'; x.fillRect(0, y, 1024, 128);
      x.strokeStyle = '#c99a2c'; x.lineWidth = 8; x.strokeRect(8, y + 8, 1008, 112);
      x.fillStyle = '#e8c878'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = "76px 'Saira Stencil One', 'Saira Condensed', Impact, sans-serif";
      x.fillText(linha.texto, 512 + (linha.seta ? -linha.seta * 70 : 0), y + 68, 760);
      if (linha.seta) for (let k = 0; k < 2; k++) {
        const cx = 512 + linha.seta * (380 + k * 62), s = linha.seta;
        x.beginPath(); x.moveTo(cx - 30 * s, y + 24); x.lineTo(cx + 30 * s, y + 64); x.lineTo(cx - 30 * s, y + 104); x.lineTo(cx - 2 * s, y + 64); x.fill();
      }
    }
    // tinta descascada e ferrugem
    for (let k = 0; k < (linha === 'xadrez' ? 0 : 420); k++) {
      const px = sorte() * 1024, py = y + sorte() * 128, r = sorte() ** 3 * 16 + 1;
      x.fillStyle = sorte() < 0.5 ? 'rgba(74,44,28,0.75)' : 'rgba(30,26,22,0.5)';
      x.beginPath(); x.ellipse(px, py, r, r * (0.3 + sorte()), sorte() * 3, 0, 7); x.fill();
    }
    x.restore();
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = THREE.RepeatWrapping;
  return t;
}

export function criarMobilia(ctx, bioma) {
  const { of, p, solo } = ctx;
  const metal = of.metal, brilha = ctx.brilha;
  const linhas = ['aviso', 'xadrez', { texto: 'OFICINA' }, { texto: 'LARGADA' }, { texto: 'CHEGADA' },
    ...p.fitas.slice(1).map((f) => ({ texto: f.nome.toUpperCase(), seta: f.lado || 1 }))];
  const tinta = of.dono(new THREE.MeshStandardMaterial({ map: of.dono(atlas(linhas)), roughness: 0.65, metalness: 0.2, emissive: '#ffffff', emissiveIntensity: 0.07, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide }));
  tinta.emissiveMap = tinta.map;
  // retângulo pintado com a linha `i` da tela, de u0 a u1
  const placa = (i, l, a, u0 = 0, u1 = 1) => {
    const g = new THREE.PlaneGeometry(l, a).toNonIndexed(), uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + uv.getX(k) * (u1 - u0), 1 - (i + 1 - uv.getY(k) * 0.96 - 0.02) / 16);
    return pintar(g);
  };
  // tira pintada no chão, atravessada na pista e seguindo o terreno
  function noChao(o, largura, comp, linha, x = 0) {
    const n = Math.ceil(largura / 4);
    for (let i = 0; i < n; i++) {
      const g = placa(linha, largura / n, comp, (i * largura / n) / (comp * 8), ((i + 1) * largura / n) / (comp * 8));
      // plano deitado: o comprimento atravessa a pista
      g.rotateX(-Math.PI / 2).rotateY(Math.PI / 2);
      const z = -largura / 2 + (i + 0.5) * largura / n, pos = g.attributes.position;
      for (let k = 0; k < pos.count; k++) {
        const w = local(o, pos.getX(k) + x, 0, pos.getZ(k) + z);
        pos.setXYZ(k, w[0], p.superficie(w[0], w[2]) + 0.14, w[2]);
      }
      g.computeVertexNormals();
      of.lote(tinta, g, o.x, o.z);
    }
  }
  const luzEm = (o, x, y, z, cor, tam, l = 0.5, a = 0.3, c = 0.5) => {
    of.lote(brilha, no(luz(l, a, c, [cor[0] * 2.5, cor[1] * 2.5, cor[2] * 2.5], x, y, z), o, 0), o.x, o.z);
    if (tam) of.halo(...local(o, x - l * 0.6, y, z), corDe(cor).multiplyScalar(0.12), tam * 0.8);
  };

  const palco = ctx.palco;
  const monta = (nome, medida, o, op = { sombra: true, alcance: 220 }) => {
    const e = escaneado(of, palco, nome, medida);
    return of.copia(`${nome}${medida}`, e.g, e.mat, o, op);
  };

  // ---------- turbos ----------
  {
    // chapa gasta parafusada no chão, com três fitas de luz que correm para a frente
    const chapa = [caixa(8.4, 0.12, 6.8, '#2b2a28', { metal: METAL.xadrez, pintura: 0.3, escala: 2.5 })];
    for (const z of [-3.55, 3.55]) {
      chapa.push(caixa(9, 0.3, 0.4, '#4a453c', { z, y: 0.08, metal: METAL.gasto }));
      for (let x = -4; x <= 4; x += 2) chapa.push(tubo(0.13, 0.13, 0.14, '#6a655c', { x, y: 0.27, z, rz: Math.PI / 2, metal: METAL.gasto }, 6));
      // postes baixos com lanterna: é o que se vê de longe
      for (const x of [-4.2, 4.2]) chapa.push(caixa(0.22, 0.95, 0.22, '#35302a', { x, y: 0.5, z: z * 1.1, metal: METAL.ferrugem }), caixa(0.5, 0.1, 0.5, '#24211d', { x, y: 0.06, z: z * 1.1, metal: METAL.rebitado }));
    }
    for (const x of [-4.3, -1.45, 1.45, 4.3]) chapa.push(caixa(0.55, 0.14, 6.7, '#3d3a34', { x, y: 0.07, metal: METAL.rebitado }));
    chapa.push(caixa(1.4, 0.5, 0.7, '#3a3a34', { x: -2.6, y: 0.22, z: 4.3, metal: METAL.ondulado, pintura: 0.6 }), tubo(0.09, 0.09, 6, '#141210', { x: -1, y: 0.18, z: 4 }, 6));
    const fitas = [0, 1, 2].map((i) => {
      const x = -2.9 + i * 2.9;
      return juntar([luz(0.24, 0.06, 5.9, [0.2, 2, 4], x, 0.12, 0), luz(0.12, 0.06, 1.6, [0.3, 2, 3.6], x - 0.4, 0.12, -2.1), luz(0.12, 0.06, 1.6, [0.3, 2, 3.6], x - 0.4, 0.12, 2.1)].map((g) => g.toNonIndexed()));
    });
    const lanternas = juntar([-3.9, 3.9].flatMap((z) => [-4.2, 4.2].map((x) => luz(0.3, 0.3, 0.3, [1, 5.5, 9], x, 1.08, z).toNonIndexed())));
    const base = juntar(chapa);
    ctx.pulso = [0, 1, 2].map(() => of.dono(new THREE.MeshBasicMaterial({ vertexColors: true })));
    const n = [0, 1, 0], f = new THREE.Vector3(), u = new THREE.Vector3(), r = new THREE.Vector3(), m = new THREE.Matrix4();
    for (const t of p.turbos) {
      p.normal(t.x, t.z, n);
      u.set(...n); f.set(t.dx, -(n[0] * t.dx + n[2] * t.dz) / n[1], t.dz).normalize(); r.crossVectors(f, u);
      m.makeBasis(f, u, r).setPosition(t.x, t.y + 0.12, t.z);
      of.lote(metal, base.clone().applyMatrix4(m), t.x, t.z);
      fitas.forEach((g, i) => of.lote(ctx.pulso[i], g.clone().applyMatrix4(m), t.x, t.z));
      of.lote(brilha, lanternas.clone().applyMatrix4(m), t.x, t.z);
      for (const s of [-3.9, 3.9]) of.halo(...local(t, -4.2, t.y + 1.2, s), new THREE.Color(0.04, 0.22, 0.36), 3.5);
      claraoNoChao(ctx, t.x, t.z, 6.5, [0.012, 0.09, 0.16]);
    }
    base.dispose(); lanternas.dispose(); fitas.forEach((g) => g.dispose());
  }

  // ---------- caixas de perk ----------
  // caixa de carga militar presa numa armação com quatro propulsores
  const caixas = [];
  {
    const c0 = escaneado(of, palco, 'caixote', [1.9, 1.15, 1.35]);
    const armacao = [];
    for (const x of [-0.55, 0.55]) armacao.push(caixa(0.14, 1.28, 1.48, '#3a3a32', { x, metal: METAL.gasto }));
    for (const z of [-0.95, 0.95]) armacao.push(caixa(2.5, 0.14, 0.14, '#2a2926', { y: -0.6, z, metal: METAL.gasto }), ...[-1.2, 1.2].flatMap((x) => [tubo(0.24, 0.18, 0.46, '#1d1e1e', { x, y: -0.6, z, rz: Math.PI / 2, metal: METAL.gasto, pintura: 0.8 }, 10), barra([x, -0.55, z], [x * 0.45, -0.1, z * 0.7], 0.09, '#2a2926')]));
    armacao.push(tubo(0.06, 0.06, 0.55, '#222', { y: 0.82, rz: Math.PI / 2 }, 6));
    const jatos = [-0.95, 0.95].flatMap((z) => [-1.2, 1.2].map((x) => new THREE.ConeGeometry(0.14, 0.8, 8, 1, true).rotateX(Math.PI).translate(x, -1.25, z)));
    const jato = juntar(jatos.map((g) => pintar(g.toNonIndexed(), '#ffffff', (x, y) => Math.max(0, (y + 1.65) / 0.8) ** 2)));
    const acesas = [new THREE.BoxGeometry(0.3, 0.26, 0.3).translate(0, 1.18, 0), ...[-0.72, 0.72].map((z) => new THREE.BoxGeometry(1.7, 0.09, 0.05).translate(0, 0, z)), ...[-0.99, 0.99].map((x) => new THREE.BoxGeometry(0.05, 0.09, 1.1).translate(x, 0, 0))];
    const forma = juntar(armacao), lamp = juntar(acesas.map((g) => pintar(g.toNonIndexed(), new THREE.Color(0.7, 5, 8))));
    const chama = of.dono(new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(0.03, 0.3, 0.8), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    // o modelo tem a base em y = 0; a armação, o meio
    c0.g.translate(0, -0.575, 0);
    for (const c of p.caixas) {
      const o = { x: c.x, y: c.y + c.alt, z: c.z, s: 1.15 };
      caixas.push({ c, l: [of.copia('caixa', c0.g, c0.mat, o, { sombra: true, alcance: 220 }), of.copia('caixaFerro', forma, metal, { ...o }, { alcance: 220 }), of.copia('caixaLuz', lamp, brilha, { ...o }), of.copia('caixaJato', jato, chama, { ...o }, { alcance: 160, recebe: false })] });
    }
  }

  // ---------- barris ----------
  // tambor de combustível escaneado, com cinta de perigo e lâmpada vermelha
  const barris = [];
  {
    const cintas = [0.34, 1.62].map((y) => tubo(1.13, 1.13, 0.1, '#8a6a10', { y, rz: Math.PI / 2, metal: METAL.gasto, pintura: 0.7 }, 18));
    cintas.push(caixa(0.3, 0.16, 0.3, '#222', { y: 2.05 }));
    const forma = juntar(cintas);
    const acesa = juntar([new THREE.TorusGeometry(1.14, 0.035, 4, 24).rotateX(Math.PI / 2).translate(0, 1, 0), new THREE.BoxGeometry(0.22, 0.2, 0.22).translate(0, 2.2, 0)].map((g) => pintar(g.toNonIndexed(), new THREE.Color(8, 0.5, 0.05))));
    for (const o of p.obstaculos) if (o.tipo === 'barril') {
      const q = { x: o.x, y: o.y - 0.05, z: o.z, ry: o.id * 2.3 };
      barris.push({ o, l: [monta('tambor', [2.15, 2, 2.15], q), of.copia('barrilCinta', forma, metal, { ...q }, { alcance: 220 }), of.copia('barrilLuz', acesa, brilha, { ...q })] });
      of.halo(o.x, o.y + 2.2, o.z, new THREE.Color(0.5, 0.03, 0.01), 4);
    }
  }

  // ---------- pórticos ----------
  const lona = of.dono(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, map: textura('nave/metal_d', { cor: true }) }));
  // pano preso por dois cantos no alto, com a barriga do vento
  function pano(o, z, larg, de, ate, cor) {
    const g = new THREE.PlaneGeometry(larg, ate - de, 8, 8), v = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < v.count; i++) {
      const a = v.getX(i) / larg + 0.5, h = v.getY(i) / (ate - de) + 0.5;
      v.setXYZ(i, Math.sin(a * Math.PI) * (1 - h) * 1.1 + Math.sin(a * 17 + h * 3) * 0.12, de + h * (ate - de) - Math.sin(a * Math.PI) * 0.5 * h + (h < 0.01 ? Math.sin(a * 23) * 0.4 : 0), z + (a - 0.5) * larg);
      uv.setXY(i, a * 0.2 + 0.77, h * 0.45 + 0.02);
    }
    g.computeVertexNormals();
    of.lote(lona, no(pintar(g.toNonIndexed(), cor), o), o.x, o.z, { sombra: true });
  }
  // refletor de obra: o modelo escaneado, com o vidro aceso
  function refletor(o, x, y, z, alvoX, alvoZ, tam = 1) {
    const w = local(o, x, y, z), a = local(o, alvoX, y, alvoZ);
    const giro = Math.atan2(a[0] - w[0], a[2] - w[2]);
    monta('refletor', [0.95, 1.9, 1.45], { x: w[0], y: w[1], z: w[2], ry: giro, s: tam });
    const fx = Math.sin(giro), fz = Math.cos(giro);
    of.lote(brilha, pintar(new THREE.BoxGeometry(0.6 * tam, 0.34 * tam, 0.08), new THREE.Color(16, 13, 9)).rotateY(giro).translate(w[0] + fx * 0.3 * tam, w[1] + 1.62 * tam, w[2] + fz * 0.3 * tam), o.x, o.z);
    of.halo(w[0] + fx * 0.5, w[1] + 1.62 * tam, w[2] + fz * 0.5, new THREE.Color(0.3, 0.26, 0.2), 5);
  }
  // tralha de box na beira, fora da pista: gerador, caixas, pneus, barreira e fogo
  function tralha(o, s, z) {
    // no nível da pista: no alto do barranco a tralha pareceria voar
    const em = (x, dz, y = 0) => { const w = local(o, x, 0, s * (z + dz)), b = local(o, x, 0, s * (o.larga - 1)); return { x: w[0], y: Math.min(solo(w[0], w[2]), p.superficie(b[0], b[2])) + y, z: w[2] }; };
    const g = rumo(o.dx, o.dz);
    monta('gerador', [1.8, 1.3, 1.25], { ...em(-2.4, 0.4, -0.05), ry: g + s });
    monta('caixote', [2, 1.1, 1.3], { ...em(1.6, 0.9, -0.05), ry: g + 0.2 * s });
    monta('caixote', [1.6, 0.9, 1.1], { ...em(1.8, 1, 1), ry: g - 0.4 });
    for (let i = 0; i < 3; i++) monta('pneu', [1.3, 1.3, 0.4], { ...em(4.2, 0.6, 0.2 + i * 0.36), rx: Math.PI / 2, ry: i * 0.7 });
    for (const x of [-7, -5]) monta('barreira', [1.95, 1.05, 0.6], { ...em(x, -0.4, -0.05), ry: g });
    const a = em(-2.4, 0.4), b = em(-0.5, -1);
    cabo(ctx, [a.x, a.z], [b.x, b.z]);
    const f = em(0, -0.2, -0.1);
    tamborAceso(ctx, f.x, f.y, f.z, o.id ?? 0);
  }
  // vão livre de 14 m: nada do pórtico entra na altura de voo
  function portico(o, linha, cor) {
    const l = o.larga + 2.4, l2 = [];
    for (const s of [-1, 1]) {
      const pe = local(o, 0, 0, s * l), y = solo(pe[0], pe[2]) - 1.5;
      l2.push(trelica(local(o, 0, y, s * l), local(o, 0, o.y + 17, s * l), 1.5, cor, 0.3));
      l2.push(barra(local(o, -4.5, y, s * (l + 0.8)), local(o, 0, o.y + 11, s * l), 0.3, cor), barra(local(o, 4.5, y, s * (l + 0.8)), local(o, 0, o.y + 11, s * l), 0.3, cor));
      pano(o, s * (l + 1.9), 2.6, o.y + 4, o.y + 14, s > 0 ? '#3b4232' : '#4a2a1c');
      // refletores virados para a pista
      refletor(o, -1.6, solo(pe[0], pe[2]) - 0.1, s * (l - 1), -30, 0);
    }
    l2.push(trelica(local(o, 0, o.y + 16, -l), local(o, 0, o.y + 16, l), 1.8, cor, 0.26, 2.6));
    of.lote(metal, juntar(l2), o.x, o.z, { sombra: true });
    const larg = Math.min(20, o.larga * 1.2);
    of.lote(tinta, no(placa(linha, larg, larg / 8).rotateY(-Math.PI / 2).translate(-1.3, 16, 0), o), o.x, o.z);
    for (const s of [-0.38, 0, 0.38]) luzEm(o, -1.7, o.y + 16 + larg / 16 + 0.5, s * larg, [4, 3.2, 2.1], 4, 0.3, 0.2, 0.9);
    for (const s of [-1, 1]) for (let y = 2.5; y < 16; y += 4.5) luzEm(o, -1, o.y + y, s * (l - 0.2), AMBAR, 4, 0.2, 0.4, 0.2);
  }
  for (const o of p.oficinas) {
    portico(o, 2, '#3c443c');
    for (const s of [-1, 1]) tralha(o, s, o.larga + 1.9);
    for (let z = -o.larga + 3; z < o.larga - 1; z += 7) {
      luzEm(o, -0.9, o.y + 14.9, z, [0.7, 0.95, 1.2], 2.5, 0.3, 0.16, 1.8);
      // braço de solda pendurado, com a tocha
      const dobra = local(o, 1.6, o.y + 14.8, z + 1.5), ponta = local(o, 0.4, o.y + 13.6, z + 2.6);
      of.lote(metal, juntar([barra(local(o, 0, o.y + 15.2, z), dobra, 0.3, '#6a4a1c'), barra(dobra, ponta, 0.2, '#2c2a28'), tubo(0.16, 0.3, 0.8, '#222', { x: ponta[0], y: ponta[1], z: ponta[2], rz: Math.PI / 2 }, 6)]), o.x, o.z);
      of.halo(ponta[0], ponta[1] - 0.3, ponta[2], new THREE.Color(0.5, 0.75, 1), 5, `solda${Math.abs(Math.round(z)) % 3}`);
    }
    noChao(o, o.larga * 2, 1.2, 0, -5);
    noChao(o, o.larga * 2, 1.2, 0, 5);
  }
  // o semáforo muda de cor quando a corrida solta
  const farois = [];
  for (const [m, linha] of p.fechada ? [[p.largada, 3]] : [[p.largada, 3], [p.meta, 4]]) {
    const q = { ...p.ponto(0, m) };
    q.y = p.superficie(q.x, q.z); q.larga = p.ponto(0, m).larga;
    portico(q, linha, '#4a4236');
    noChao(q, q.larga * 2, 2.4, 1);
    for (const lado of [-1, 1]) tralha(q, lado, q.larga + 1.9);
    if (linha !== 3) continue;
    for (const s of [-0.5, 0.5]) {
      of.lote(metal, no(juntar([caixa(0.8, 1.5, 5.4, '#191817', { y: 14.3, z: s * q.larga })]), q), q.x, q.z);
      [-1.6, 0, 1.6].forEach((dz) => {
        for (const [cor, quando] of [[VERMELHO, 0], [VERDE, 1]]) farois.push({ quando, g: no(luz(0.2, 0.9, 1.1, cor, -0.5, 14.3, s * q.larga + dz), q) });
      });
    }
  }
  const sinais = [0, 1].map((quando) => {
    const l = farois.filter((f) => f.quando === quando).map((f) => f.g.toNonIndexed());
    return of.guardar(new THREE.Mesh(of.dono(juntar(l)), brilha), {});
  });
  farois.forEach((f) => f.g.dispose());

  // ---------- atalhos ----------
  p.fitas.forEach((f, k) => {
    if (!k) return;
    const lado = f.lado || 1;
    // duas placas: uma na beira antes da boca e outra no bico entre as pistas, do maior tamanho que couber sem invadir
    const achar = (de, ate, passo, tamanhos) => {
      for (const grande of tamanhos) for (let m = de; (ate - m) * passo >= 0; m += passo) {
        const meia = p.ponto(0, m).larga, larg = 11 * grande;
        for (let d = meia + larg / 2; d < meia + larg / 2 + 18; d += 2) {
          const w = p.ponto(0, m, lado * d);
          if (!cabe(p, w, -w.dz, w.dx, larg / 2 + 0.6)) continue;
          // no alto do barranco a placa sairia do quadro: só vale onde o chão está perto da altura da pista
          const x = w.x, z = w.z, pista = p.ponto(0, m, lado * (meia - 1)), base = p.superficie(pista.x, pista.z);
          if (solo(x, z) - base < 4.5) return [{ x, z, dx: w.dx, dz: w.dz, y: Math.max(base, solo(x, z)) }, grande];
        }
      }
    };
    for (const achado of [achar(f.sai + 20, f.sai + 220, 4, [1.8, 1.3, 1])]) {
      if (!achado) continue;
      const [q, grande] = achado;
      const larg = 11 * grande, alt = larg / 8 * 1.5, y = q.y;
      const o = { x: q.x, y, z: q.z, dx: q.dx, dz: q.dz };
      const l = [caixa(0.25, alt + 0.5, larg + 0.5, '#4a3628', { x: 0.2, y: 4.6, metal: METAL.ferrugem })];
      for (const s of [-0.38, 0.38]) l.push(caixa(0.45, 8, 0.45, '#3c3833', { x: 0.45, y: 1.2, z: s * larg, metal: METAL.gasto }));
      of.lote(metal, no(juntar(l), o), q.x, q.z, { sombra: true });
      of.lote(tinta, no(placa(4 + k, larg, alt).rotateY(-Math.PI / 2).translate(0, 4.6, 0), o), q.x, q.z);
      for (const s of [-0.5, 0, 0.5]) luzEm(o, -0.2, y + 4.6 + alt / 2 + 0.6, s * larg, AMBAR, 6, 0.25, 0.3, 0.6);
    }
  });

  // antes de cada boca, um braço sobre a pista com a placa pendurada acima da altura de voo
  p.fitas.forEach((f, k) => {
    if (!k) return;
    const lado = f.lado || 1;
    for (let m = f.sai - 30; m > f.sai - 200; m -= 10) {
      const meia = p.ponto(0, m).larga, pe = p.ponto(0, m, lado * (meia + 1.8));
      if (p.parede(pe.x, pe.z) < 0.6) continue;
      const q = { ...p.ponto(0, m) }, o = { x: q.x, y: p.superficie(q.x, q.z), z: q.z, dx: q.dx, dz: q.dz };
      const larg = 14, alt = larg / 8 * 1.4, z = lado * (meia - larg / 2 - 2), chao = solo(pe.x, pe.z) - 1;
      const l = [
        trelica(local(o, 0, chao, lado * (meia + 1.8)), local(o, 0, o.y + 18.6, lado * (meia + 1.8)), 1.1, '#5a4c3c', 0.26),
        trelica(local(o, 0, o.y + 18, lado * (meia + 1.8)), local(o, 0, o.y + 18, z - lado * larg / 2), 0.9, '#5a4c3c', 0.2, 2),
      ];
      for (const s of [-0.4, 0.4]) l.push(barra(local(o, 0, o.y + 18, z + s * larg), local(o, 0, o.y + 14.4 + alt, z + s * larg), 0.16, '#222'));
      of.lote(metal, juntar(l), o.x, o.z, { sombra: true });
      of.lote(tinta, no(placa(4 + k, larg, alt).rotateY(-Math.PI / 2).translate(-0.2, 14.4 + alt / 2, z), o), o.x, o.z);
      for (const s of [-0.5, 0, 0.5]) luzEm(o, -0.4, o.y + 14.2, z + s * larg, AMBAR, 6, 0.25, 0.3, 0.7);
      break;
    }
  });

  // ---------- abismos ----------
  for (const a of p.abismos) for (const [m, sentido] of [[a.em, 1], [a.fim, -1]]) {
    const meia = p.ponto(a.fita, m).larga;
    let n = 0;
    for (let z = -meia + 1.6; z < meia - 1; z += 3.3, n++) {
      const q = { ...p.ponto(a.fita, m - sentido * 4, z) };
      const y = p.chao(q.x, q.z);
      const o = { x: q.x, y, z: q.z, dx: q.dx * sentido, dz: q.dz * sentido };
      const torto = Math.sin(n * 12.9 + m) * 0.5;
      const l = [
        caixa(5, 0.16, 3.15, '#5b4a3c', { x: -1, y: 0.16, metal: METAL.xadrez, pintura: 0.3, escala: 2 }),
        caixa(2.6 + torto, 0.14, 2.6, '#4a372a', { x: 2.6, y: -0.5 - Math.abs(torto), z: torto * 0.5, rz: -0.55 + torto * 0.5, rx: torto * 0.3, metal: METAL.ferrugem }),
        caixa(0.35, 0.35, 0.35, '#2c2723', { x: 3.9, y: -1.2, z: -1 }), tubo(0.09, 0.09, 3.4, '#6a3c22', { x: 2.8, y: -0.9, z: 1.2, rz: -0.8 + torto }, 6),
      ];
      of.lote(metal, no(juntar(l), o), q.x, q.z);
      if (n % 2 === 0) luzEm(o, 1.2, y + 0.3, 0, AMBAR, 0, 0.3, 0.12, 1.6);
    }
    for (const s of [-1, 1]) {
      const q = { ...p.ponto(a.fita, m - sentido * 2, s * (meia + 1.8)) };
      const o = { x: q.x, y: p.chao(q.x, q.z), z: q.z, dx: q.dx, dz: q.dz };
      of.lote(metal, no(juntar([caixa(0.5, 6, 0.5, '#4a4038', { y: 2 }), caixa(0.7, 0.25, 0.7, '#777', { y: 5 })]), o), q.x, q.z);
      luzEm(o, 0, o.y + 5.3, 0, VERMELHO, 8);
    }
  }

  // ---------- avisos nos obstáculos ----------
  for (const o of p.obstaculos) {
    if (o.tipo !== 'muro' && o.tipo !== 'viga') continue;
    const s = Math.sign(o.lado), comp = o.meioLarg * 2, muro = o.tipo === 'muro';
    const y = muro ? o.y1 - 0.55 : o.y0 + 0.5, x = -o.meioComp - 0.32;
    // faixa gasta na face de quem chega
    const faixa = Math.min(comp - 1, 9);
    of.lote(tinta, no(placa(0, faixa, 0.55, 0, faixa / 9).rotateY(-Math.PI / 2).translate(x, y - o.y, s * (faixa / 2 - o.meioLarg + 0.4)), o), o.x, o.z);
    for (let d = 0.3; d < comp - 3; d += 11) luzEm(o, x, muro ? o.y1 + 0.12 : o.y0 - 0.1, s * (d - o.meioLarg), AMBAR, d < 1 ? 7 : 3.5, 0.3, 0.28, d < 1 ? 1 : 0.5);
    luzEm(o, x, muro ? o.y + 1.4 : o.y1 - 0.2, s * (0.3 - o.meioLarg), AMBAR, 5, 0.3, 0.8, 0.3);
  }
  for (const o of p.obstaculos) if (o.tipo !== 'barril') bioma[o.tipo]?.(o);

  const escondidas = new THREE.Matrix4().makeScale(0, 0, 0), M = new THREE.Matrix4();
  const por = ([lote, j], m) => { const i = lote.l[j].i; lote.malha.setMatrixAt(i, m); lote.malha.instanceMatrix.needsUpdate = true; };
  return {
    atualizar(m, t) {
      ctx.pulso.forEach((c, i) => c.color.setScalar(0.25 + 1.5 * Math.max(0, Math.sin(t * 7 - i * 1.5)) ** 3));
      // a garagem também vê o vermelho
      sinais[0].visible &&= m.tempo <= 0;
      sinais[1].visible &&= m.tempo > 0;
      for (const { c, l } of caixas) {
        const pega = m.caixas[c.id] > m.tempo;
        const y = c.y + c.alt + Math.sin(t * 2.1 + c.id) * 0.2;
        M.copy(pega ? escondidas : matriz(c.x, y, c.z, t * 0.9 + c.id, 0, 0, 1.15));
        for (const parte of l) por(parte, M);
      }
      for (const { o, l } of barris) {
        M.copy(m.barris[o.id] > m.tempo ? escondidas : matriz(o.x, o.y - 0.05, o.z, o.id * 2.3));
        for (const parte of l) por(parte, M);
      }
    },
  };
}
