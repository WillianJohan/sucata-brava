// A mobília que as três provas têm: turbos, caixas, barris, oficinas, largada, placas de atalho, abismos e avisos.
import { THREE, Tinta, METAL, caixa, tubo, juntar } from '../base.js';
import { cabe, matriz, rumo, pintar } from './comum.js';
import { texturaRuido } from './terreno.js';

export const AMBAR = [1.9, 0.72, 0.05], VERMELHO = [1.5, 0.02, 0.01], VERDE = [0.03, 1.4, 0.3];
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
export function trelica(a, b, lado, cor, grosso = 0.28, modulo = lado * 2.4) {
  const va = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(va), comp = d.length();
  d.normalize();
  const u = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const v = new THREE.Vector3().crossVectors(d, u).normalize(); u.crossVectors(v, d).normalize();
  const n = Math.max(1, Math.round(comp / modulo)), l = [];
  const em = (s, i, j) => va.clone().addScaledVector(d, s).addScaledVector(u, i * lado / 2).addScaledVector(v, j * lado / 2).toArray();
  const cantos = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  cantos.forEach(([i, j], c) => {
    l.push(barra(em(0, i, j), em(comp, i, j), grosso * 1.15, cor));
    const [i2, j2] = cantos[(c + 1) % 4];
    for (let s = 0; s < n; s++) l.push(barra(em(s * comp / n, i, j), em((s + 1) * comp / n, i2, j2), grosso * 0.7, cor));
  });
  return juntar(l);
}

// ---------- tinta chapada ----------
// formas simples com a cor no vértice: tudo o que é da pista sai de dois materiais
export const AMARELO = '#ffd000', NANQUIM = '#17121f';
const lisa = (g, cor) => { const s = g.index ? g.toNonIndexed() : g; s.deleteAttribute('uv'); s.deleteAttribute('estado'); return pintar(s, cor); };
export const bloco = (l, a, p, cor, x = 0, y = 0, z = 0, ry = 0, rz = 0, rx = 0) => lisa(new THREE.BoxGeometry(l, a, p).rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z), cor);
export const cil = (r1, r2, h, cor, lados = 10, x = 0, y = 0, z = 0, rx = 0, rz = 0, aberto = false) => lisa(new THREE.CylinderGeometry(r1, r2, h, lados, 1, aberto).rotateX(rx).rotateZ(rz).translate(x, y, z), cor);
const aro = (r, t, cor, y, lados = 12) => lisa(new THREE.TorusGeometry(r, t, 4, lados).rotateX(Math.PI / 2).translate(0, y, 0), cor);
// figura chapada a partir de [x, y, x, y...], no plano xy
const figura = (pontos, cor) => {
  const f = new THREE.Shape();
  for (let i = 0; i < pontos.length; i += 2) f[i ? 'lineTo' : 'moveTo'](pontos[i], pontos[i + 1]);
  return lisa(new THREE.ShapeGeometry(f), cor);
};
// cinta de perigo em volta de um cilindro: listras tortas amarelas e pretas
export function anel(r, alto, y = 0, lados = 14) {
  const g = new THREE.CylinderGeometry(r, r, alto, lados, 1, true).toNonIndexed(), p = g.attributes.position, torce = Math.PI * 2 / lados;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { const x = p.getX(i), z = p.getZ(i); p.setXYZ(i, x * Math.cos(torce) + z * Math.sin(torce), p.getY(i), z * Math.cos(torce) - x * Math.sin(torce)); }
  g.computeVertexNormals();
  const s = lisa(g, AMARELO), c = s.attributes.color, escuro = new THREE.Color(NANQUIM);
  for (let i = 0; i < c.count; i++) if (Math.floor(i / 6) % 2) c.setXYZ(i, escuro.r, escuro.g, escuro.b);
  return s.translate(0, y, 0);
}
// a mesma cinta reta, no plano xy
export function faixa(comp, alto, passo = alto * 1.1) {
  const l = [], n = Math.max(2, Math.round(comp / passo)), d = comp / n, m = comp / 2;
  for (let i = 0; i < n; i++) {
    const x = -m + i * d;
    l.push(figura([x, -alto / 2, x + d, -alto / 2, Math.min(m, x + d + d * 0.8), alto / 2, Math.min(m, x + d * 0.8), alto / 2], i % 2 ? NANQUIM : AMARELO));
  }
  l.push(figura([-m, -alto / 2, -m + d * 0.8, alto / 2, -m, alto / 2], NANQUIM));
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
export const chapada = (of) => daOficina(of, 'chapada', () => of.dono(new Tinta({ vertexColors: true, side: THREE.DoubleSide })));
// a que se acende sozinha: o que o piloto tem de ver de longe
export const viva = (of) => daOficina(of, 'viva', () => {
  const m = of.dono(new Tinta({ vertexColors: true, side: THREE.DoubleSide }));
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.42;'); };
  m.customProgramCacheKey = () => 'viva';
  return m;
});

// ---------- fogo ----------
const V_FOGO = `
uniform float uT; varying vec2 vUv; varying float vFase;
void main() {
  vec3 pe = (modelMatrix * instanceMatrix[3]).xyz, lado = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0]));
  vUv = uv; vFase = fract(pe.x * 0.37 + pe.z * 0.61);
  float tam = length(instanceMatrix[0].xyz);
  gl_Position = projectionMatrix * viewMatrix * vec4(pe + (lado * position.x + vec3(0., position.y, 0.)) * tam, 1.);
}`;
const F_FOGO = `
uniform sampler2D tRuido; uniform float uT; varying vec2 vUv; varying float vFase;
void main() {
  float x = vUv.x * 2. - 1., y = vUv.y;
  float a = texture2D(tRuido, vec2(x * 0.3 + vFase * 7., y * 0.42 - uT * 0.85)).b, b = texture2D(tRuido, vec2(x * 0.75 - vFase * 3., y * 0.9 - uT * 1.7)).a;
  float torce = x + (a - 0.5) * 1.3 * y;
  float forma = 1. - abs(torce) / max(0.08, 0.85 - y * 0.55);
  float f = smoothstep(0.05, 0.75, forma + (a * 0.6 + b * 0.8 - 0.75) * 1.5 - y * 0.85) * smoothstep(0., 0.09, y);
  // três tintas chapadas e o contorno
  if (f < 0.12) discard;
  vec3 cor = f < 0.22 ? vec3(0.09, 0.0, 0.02) : f < 0.45 ? vec3(1., 0.16, 0.01) : f < 0.75 ? vec3(1., 0.52, 0.01) : vec3(1., 0.93, 0.25);
  gl_FragColor = vec4(cor, 1.);
}`;
// chama larga, com o pé em (x, y, z)
export function fogo(ctx, x, y, z, tam = 1) {
  const { of, uT } = ctx;
  const k = daOficina(of, 'fogo', () => ({
    chama: of.dono(new THREE.PlaneGeometry(1.6, 2.5).translate(0, 1.05, 0)),
    m: of.dono(new THREE.ShaderMaterial({ vertexShader: V_FOGO, fragmentShader: F_FOGO, side: THREE.DoubleSide, uniforms: { tRuido: ruidoDe(of), uT } })),
  }));
  of.copia('chama', k.chama, k.m, { x, y, z, s: tam }, { alcance: 170 });
}
export function tamborAceso(ctx, x, y, z, giro = 0) {
  const { of } = ctx;
  const g = daOficina(of, 'tamborFogo', () => juntar([cil(0.6, 0.55, 1.45, '#7a3bd0', 9, 0, 0.72, 0, 0, 0, true), anel(0.63, 0.3, 0.35, 10), aro(0.6, 0.07, NANQUIM, 1.45, 10)]));
  of.copia('tamborFogo', g, chapada(of), { x, y, z, ry: giro }, { alcance: 170 });
  fogo(ctx, x, y + 1.3, z);
  of.halo(x, y + 3.6, z, new THREE.Color(1, 0.45, 0.05));
}

// ---------- letreiros ----------
// uma só tela para tudo o que é escrito; cada linha tem 1024 x 128 e um letreiro pode ocupar duas
const TINTAS = [['#ffd000', '#17121f'], ['#e8252f', '#fff6dc'], ['#0fb5ae', '#17121f'], ['#7b2fd0', '#ffe14d'], ['#ff7a00', '#17121f'], ['#2463d8', '#fff6dc']];
const PIADAS = [['FREIO? VENDEMOS', 'SEPARADO'], ['SE CAIU NA PISTA,', 'É NOSSO'], ['SOLDA A PRAZO', 'FUGA À VISTA'], ['PARAFUSO SOBRANDO', 'É LUCRO'], ['NÃO DÊ COMIDA', 'AO PAPA-FERRO']];
function atlas(letreiros) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 128 * 16;
  const x = c.getContext('2d');
  let linha = 0;
  const onde = letreiros.map(({ textos, seta = 0 }, i) => {
    const alto = textos.length * 128, y = linha * 128, [fundo, tinta] = TINTAS[i % TINTAS.length];
    x.fillStyle = NANQUIM; x.fillRect(0, y, 1024, alto);
    x.fillStyle = fundo; x.fillRect(14, y + 14, 996, alto - 28);
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    x.font = "84px Estencil, Saira, sans-serif";
    textos.forEach((t, k) => {
      const px = 512 - seta * 70, py = y + 68 + k * (textos.length > 1 ? 118 : 0) + (textos.length > 1 ? 4 : 0);
      // sombra dura deslocada: letra de gibi
      if (tinta !== NANQUIM) { x.fillStyle = NANQUIM; x.fillText(t, px + 6, py + 6, seta ? 720 : 930); }
      x.fillStyle = tinta; x.fillText(t, px, py, seta ? 720 : 930);
    });
    if (seta) for (let k = 0; k < 2; k++) {
      const cx = 512 + seta * (380 + k * 62);
      x.beginPath(); x.moveTo(cx - 30 * seta, y + 24); x.lineTo(cx + 30 * seta, y + 64); x.lineTo(cx - 30 * seta, y + 104); x.lineTo(cx - 2 * seta, y + 64); x.fill();
    }
    const de = linha;
    linha += textos.length;
    return [de, textos.length];
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return { t, onde };
}

export function criarMobilia(ctx, bioma) {
  const { of, p, solo, uT } = ctx;
  const metal = of.metal, brilha = ctx.brilha, chapa = chapada(of), vivo = viva(of);
  const atalhos = p.fitas.slice(1);
  const piadas = PIADAS.slice(0, Math.floor((13 - atalhos.length) / 2));
  const { t: tela, onde } = atlas([{ textos: ['LARGADA'] }, { textos: ['CHEGADA'] }, { textos: ['OFICINA'] },
    ...atalhos.map((f) => ({ textos: [f.nome.toUpperCase()], seta: f.lado || 1 })), ...piadas.map((textos) => ({ textos }))]);
  const tinta = of.dono(new Tinta({ map: of.dono(tela), emissive: '#ffffff', emissiveIntensity: p.dados.bioma === 'caverna' ? 0.55 : 0.18, side: THREE.DoubleSide }));
  tinta.emissiveMap = tinta.map;
  // retângulo com o letreiro `i` da tela, virado para quem chega (x à frente)
  const placa = (i, l, a) => {
    const [de, n] = onde[i];
    const g = new THREE.PlaneGeometry(l, a).toNonIndexed(), uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - (de + n - uv.getY(k) * n) / 16);
    return pintar(g).rotateY(-Math.PI / 2);
  };
  // xadrez pintado no chão, atravessado na pista e seguindo o terreno
  function noChao(o, largura, comp, x = 0) {
    const n = Math.round(largura / 2), d = largura / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) {
      const g = lisa(new THREE.PlaneGeometry(comp / 2, d).rotateX(-Math.PI / 2), (i + j) % 2 ? '#f4efe0' : NANQUIM);
      const z = -largura / 2 + (i + 0.5) * d, pos = g.attributes.position;
      for (let k = 0; k < pos.count; k++) {
        const w = local(o, pos.getX(k) + x + (j - 0.5) * comp / 2, 0, pos.getZ(k) + z);
        pos.setXYZ(k, w[0], p.superficie(w[0], w[2]) + 0.16, w[2]);
      }
      of.lote(chapa, g, o.x, o.z);
    }
  }
  const luzEm = (o, x, y, z, cor, tam, l = 0.5, a = 0.3, c = 0.5) => {
    of.lote(brilha, no(luz(l, a, c, [cor[0] * 2.5, cor[1] * 2.5, cor[2] * 2.5], x, y, z), o, 0), o.x, o.z);
    if (tam) of.halo(...local(o, x - l, y, z), corDe(cor));
  };
  const poe = (l, o, mat = chapa, y = o.y) => of.lote(mat, no(juntar(l), o, y), o.x, o.z);

  // ---------- turbos ----------
  {
    // chapa parafusada com três setas que acendem para a frente
    const base = [bloco(8.6, 0.14, 6.8, '#2d2150')];
    for (const z of [-3.6, 3.6]) {
      for (let i = 0; i < 8; i++) base.push(bloco(1.12, 0.34, 0.55, i % 2 ? NANQUIM : AMARELO, -3.93 + i * 1.12, 0.12, z));
      for (const x of [-4.4, 4.4]) base.push(bloco(0.26, 1.2, 0.26, NANQUIM, x, 0.6, z * 1.1), bloco(0.55, 0.45, 0.55, '#35f0ff', x, 1.35, z * 1.1));
    }
    const chapaTurbo = juntar(base);
    const setas = juntar([0, 1, 2].map((i) => {
      const g = figura([-0.9, -2.7, 0.7, 0, -0.9, 2.7, 0.3, 2.7, 1.9, 0, 0.3, -2.7], '#2ff4ff').rotateX(-Math.PI / 2).translate(-3 + i * 2.4, 0.12, 0);
      g.setAttribute('fase', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(i), 1));
      return g;
    }));
    const pisca = of.dono(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    pisca.onBeforeCompile = (s) => {
      s.uniforms.uT = uT;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float fase; uniform float uT; varying float vAcende;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAcende = step(0.55, sin(uT * 9. - fase * 1.8));');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAcende;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb * 0.75, vec3(0.92, 1., 1.), vAcende);');
    };
    pisca.customProgramCacheKey = () => 'turbo';
    const n = [0, 1, 0], f = new THREE.Vector3(), u = new THREE.Vector3(), r = new THREE.Vector3(), m = new THREE.Matrix4();
    for (const t of p.turbos) {
      p.normal(t.x, t.z, n);
      u.set(...n); f.set(t.dx, -(n[0] * t.dx + n[2] * t.dz) / n[1], t.dz).normalize(); r.crossVectors(f, u);
      m.makeBasis(f, u, r).setPosition(t.x, t.y + 0.12, t.z);
      of.lote(vivo, chapaTurbo.clone().applyMatrix4(m), t.x, t.z);
      of.lote(pisca, setas.clone().applyMatrix4(m), t.x, t.z);
    }
    chapaTurbo.dispose(); setas.dispose();
  }

  // ---------- caixas de perk e baús de arma ----------
  const caixas = [];
  {
    // caixa azul de cantos amarelos, com um raio em cada face
    const l = [bloco(1.6, 1.6, 1.6, '#00b9f2'), cil(0.45, 0.2, 0.5, NANQUIM, 8, 0, -1.05, 0), cil(0.28, 0.02, 0.5, '#9ffcff', 6, 0, -1.55, 0)];
    for (const a of [-0.8, 0.8]) for (const b of [-0.8, 0.8]) {
      l.push(bloco(0.2, 1.3, 0.2, NANQUIM, a, 0, b));
      for (const c of [-0.8, 0.8]) l.push(bloco(0.4, 0.4, 0.4, AMARELO, a, b, c));
    }
    for (let i = 0; i < 4; i++) l.push(figura([0.2, 0.65, -0.4, -0.06, -0.02, -0.06, -0.2, -0.65, 0.4, 0.06, 0.02, 0.06], '#ffffff').translate(0, 0, 0.82).rotateY(i * Math.PI / 2));
    const caixaPerk = juntar(l);
    // o baú é um cofre de sucata remendado, de tampa redonda, com um facho subindo
    const tampa = (r, comp, cor, x) => lisa(new THREE.CylinderGeometry(r, r, comp, 8, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(x, 0.5, 0), cor);
    const b = [bloco(2.4, 1.1, 1.6, '#8a2fe0', 0, -0.05, 0), tampa(0.8, 2.4, '#ff8a00', 0), bloco(2.5, 0.14, 1.7, '#fff27a', 0, 0.54, 0)];
    for (const x of [-0.75, 0.75]) b.push(tampa(0.87, 0.3, AMARELO, x), bloco(0.3, 1.14, 1.68, AMARELO, x, -0.05, 0));
    for (const s of [-1, 1]) b.push(bloco(0.6, 0.55, 0.08, AMARELO, 0, 0.3, s * 0.84), bloco(0.14, 0.26, 0.06, NANQUIM, 0, 0.26, s * 0.89),
      bloco(0.5, 0.4, 0.06, s > 0 ? '#12c4b0' : '#e8252f', s * 0.3 - 0.5 * s, -0.3, s * 0.82, 0, 0.2), bloco(0.14, 0.5, 0.7, NANQUIM, s * 1.26, 0.1, 0));
    b.push(bloco(2.6, 0.22, 1.76, NANQUIM, 0, -0.66, 0));
    const cofre = juntar(b);
    // baú no céu: três balões remendados seguram o cofre, e as cordas fazem as vezes do facho
    const baloes = [];
    for (const [cor, x, y, z, r] of [['#ff3d6e', -1.5, 5.4, 0.3, 1.35], ['#ffc41f', 1.4, 5.9, 0.7, 1.45], ['#12c4b0', 0.1, 6.9, -1, 1.55]]) {
      baloes.push(lisa(new THREE.SphereGeometry(r, 10, 7).scale(1, 1.18, 1).translate(x, y, z), cor), lisa(new THREE.ConeGeometry(0.28, 0.45, 5).translate(x, y - r * 1.18 - 0.1, z), NANQUIM));
      const corda = new THREE.CylinderGeometry(0.045, 0.045, 1, 4), de = new THREE.Vector3(x * 0.4, 1, z * 0.4), ate = new THREE.Vector3(x, y - r * 1.2, z), reta = ate.clone().sub(de);
      baloes.push(lisa(corda.scale(1, reta.length(), 1).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), reta.clone().normalize())).translate(...de.add(ate).multiplyScalar(0.5).toArray()), NANQUIM));
    }
    const balao = juntar(baloes);
    const facho = new THREE.CylinderGeometry(0.08, 0.17, 18, 5, 1, true).translate(0, 10.4, 0);
    const luzFacho = of.dono(new THREE.MeshBasicMaterial({ color: '#ffe93a', side: THREE.DoubleSide }));
    luzFacho.onBeforeCompile = (s) => {
      s.uniforms.uT = uT;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vSobe;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSobe = position.y;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT; varying float vSobe;')
        .replace('#include <color_fragment>', 'float passo = fract(vSobe * 0.42 - uT * 1.4);\nif (passo < 0.3) discard;\ndiffuseColor.rgb = passo > 0.82 ? vec3(1., 1., 0.9) : diffuseColor.rgb;');
    };
    luzFacho.customProgramCacheKey = () => 'facho';
    const op = { alcance: 260, regiao: 600 }, comTraco = { ...op, traco: 0.09 };
    for (const c of p.caixas) {
      const o = { x: c.x, y: c.y + c.alt, z: c.z, s: 1.15 };
      caixas.push({ c, l: c.bau ? [of.copia('bau', cofre, vivo, o, comTraco), c.noAr ? of.copia('balao', balao, vivo, { ...o }, { alcance: 420, regiao: 600, traco: 0.09 }) : of.copia('facho', facho, luzFacho, { ...o }, op)] : [of.copia('caixa', caixaPerk, vivo, o, comTraco)] });
    }
  }

  // ---------- barris ----------
  const barris = [];
  {
    const l = [cil(1.05, 1.05, 2, '#f0222a', 10, 0, 1, 0), cil(0.75, 0.75, 0.16, '#ff8a1e', 10, 0, 2.05, 0), cil(0.2, 0.24, 0.3, AMARELO, 6, 0.3, 2.25, 0), anel(1.12, 0.36, 0.28), anel(1.12, 0.36, 1.72)];
    for (let i = 0; i < 2; i++) l.push(...[bloco(0.72, 0.72, 0.08, AMARELO, 0, 1, 1.07, 0, Math.PI / 4), bloco(0.14, 0.42, 0.06, NANQUIM, 0, 1.1, 1.13), bloco(0.14, 0.14, 0.06, NANQUIM, 0, 0.72, 1.13)].map((g) => g.rotateY(i * Math.PI)));
    const forma = juntar(l);
    for (const o of p.obstaculos) if (o.tipo === 'barril') {
      barris.push({ o, l: [of.copia('barril', forma, vivo, { x: o.x, y: o.y - 0.05, z: o.z, ry: o.id * 2.3 }, { alcance: 260, regiao: 500, traco: 0.09 })] });
      of.halo(o.x, o.y + 3.1, o.z, new THREE.Color(1, 0.1, 0.02));
    }
  }

  // ---------- trampolins ----------
  if (p.pulos.length) {
    const mola = juntar([anel(3.4, 0.7, 0.35, 18), cil(3.3, 3.3, 0.2, NANQUIM, 18, 0, 0.7, 0),
      ...[1.2, 1.95, 2.7].map((y, i) => aro(2.3, 0.38, i % 2 ? AMARELO : '#ff2e63', y, 14)),
      cil(3.1, 3.1, 0.5, '#00c8f0', 18, 0, 3.35, 0), cil(2, 2, 0.16, '#fff6dc', 14, 0, 3.66, 0),
      ...[0, 1].map((i) => figura([0, 8.6, -2, 6.2, -0.8, 6.2, -0.8, 4.4, 0.8, 4.4, 0.8, 6.2, 2, 6.2], '#ffe21a').rotateY(i * Math.PI / 2))]);
    for (const q of p.pulos) of.copia('pulo', mola, vivo, { x: q.x, y: q.y - 0.1, z: q.z }, { alcance: 600, regiao: 600 });
  }

  // ---------- pórticos ----------
  // bandeirinhas num cordão bambo de `a` a `b`
  function cordao(o, a, b, barriga) {
    const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 1.9)), l = [];
    const em = (u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - Math.sin(u * Math.PI) * barriga, a[2] + (b[2] - a[2]) * u];
    for (let i = 0; i < n; i++) {
      const u = em(i / n), v = em((i + 0.75) / n);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([...u, ...v, (u[0] + v[0]) / 2, Math.min(u[1], v[1]) - 1.5, (u[2] + v[2]) / 2], 3));
      g.computeVertexNormals();
      l.push(pintar(g, TINTAS[i % TINTAS.length][0]));
      const meio = em((i + 1) / n);
      l.push(lisa(barra(u, meio, 0.1), NANQUIM));
    }
    of.lote(vivo, juntar(l), o.x, o.z);
  }
  // holofote de obra, com o vidro aceso virado para quem chega
  function refletor(o, x, y, z) {
    poe([bloco(0.6, 0.9, 1.3, '#3a2f55', x, y, z), bloco(0.2, 1.1, 0.2, NANQUIM, x + 0.2, y - 0.9, z)], o, chapa, 0);
    of.lote(brilha, no(luz(0.1, 0.66, 1.05, [16, 13, 7], x - 0.34, y, z), o, 0), o.x, o.z);
  }
  // tralha de box na beira, fora da pista: gerador, caixas, pneus, barreira e fogo
  function tralha(o, s, z) {
    // no nível da pista: no alto do barranco a tralha pareceria voar
    const em = (x, dz) => { const w = local(o, x, 0, s * (z + dz)), b = local(o, x, 0, s * (o.larga - 1)); return { x: w[0], y: Math.min(solo(w[0], w[2]), p.superficie(b[0], b[2])) - 0.05, z: w[2], dx: o.dx, dz: o.dz }; };
    poe([bloco(1.8, 1.2, 1.25, '#ffb200', 0, 0.6, 0), ...[-0.5, 0, 0.5].map((x) => bloco(0.22, 0.6, 1.3, NANQUIM, x, 0.6, 0)), cil(0.22, 0.22, 0.5, '#e8252f', 8, 0.4, 1.4, 0)], em(-2.4, 0.4));
    poe([bloco(2, 1.1, 1.3, '#12b8a6', 0, 0.55, 0), bloco(2.05, 0.18, 1.35, NANQUIM, 0, 0.55, 0, 0, 0.45), bloco(1.5, 0.9, 1.1, '#ff6a2b', 0.2, 1.55, 0, -0.45)], em(1.7, 0.9));
    poe([0, 1, 2].map((i) => aro(0.55, 0.22, i === 1 ? '#4a3f6a' : NANQUIM, 0.22 + i * 0.42, 9)), em(4.2, 0.6));
    for (const x of [-7, -5]) poe([0, 1, 2, 3].map((i) => bloco(0.49, 1.05, 0.6, i % 2 ? '#fff6dc' : '#e8252f', (i - 1.5) * 0.49, 0.52, 0)), em(x, -0.4));
    const f = em(0, -0.2);
    tamborAceso(ctx, f.x, f.y, f.z, o.id ?? 0);
  }
  // vão livre de 14 m: nada do pórtico entra na altura de voo
  function portico(o, letreiro, cor) {
    const l = o.larga + 2.4, l2 = [], pes = [];
    for (const s of [-1, 1]) {
      const pe = local(o, 0, 0, s * l), y = solo(pe[0], pe[2]) - 1.5;
      l2.push(trelica(local(o, 0, y, s * l), local(o, 0, o.y + 17, s * l), 1.5, cor, 0.34));
      pes.push(anel(1.25, 1.2, 0, 10).translate(0, y + 3.4, s * l));
      cordao(o, local(o, 0, o.y + 17.2, s * l), local(o, 9, solo(pe[0], pe[2]) + 5, s * (l + 7)), 0.8);
      refletor(o, -1.4, o.y + 12, s * (l - 0.6));
    }
    l2.push(trelica(local(o, 0, o.y + 16, -l), local(o, 0, o.y + 16, l), 1.8, cor, 0.3, 3.4));
    of.lote(metal, juntar(l2), o.x, o.z);
    of.lote(vivo, no(juntar(pes), o, 0), o.x, o.z);
    const larg = Math.min(20, o.larga * 1.2);
    of.lote(tinta, no(placa(letreiro, larg, larg / 8).translate(-1.3, 16, 0), o), o.x, o.z);
    for (const s of [-0.38, 0, 0.38]) luzEm(o, -1.7, o.y + 16 + larg / 16 + 0.5, s * larg, [4, 3.2, 1.2], 1, 0.3, 0.3, 0.9);
  }
  for (const o of p.oficinas) {
    portico(o, 2, '#1fa595');
    for (const s of [-1, 1]) tralha(o, s, o.larga + 1.9);
    for (let z = -o.larga + 3; z < o.larga - 1; z += 7) {
      luzEm(o, -0.9, o.y + 14.9, z, [0.7, 0.95, 1.2], 0, 0.3, 0.16, 1.8);
      // braço de solda pendurado, com a tocha
      const dobra = local(o, 1.6, o.y + 14.8, z + 1.5), ponta = local(o, 0.4, o.y + 13.6, z + 2.6);
      of.lote(chapa, juntar([lisa(barra(local(o, 0, o.y + 15.2, z), dobra, 0.34), AMARELO), lisa(barra(dobra, ponta, 0.24), '#ff6a2b'), cil(0.16, 0.34, 0.8, NANQUIM, 6, ...ponta)]), o.x, o.z);
      of.halo(ponta[0], ponta[1] - 0.6, ponta[2], new THREE.Color(0.5, 0.75, 1));
    }
    noChao(o, o.larga * 2, 1.4, -5);
    noChao(o, o.larga * 2, 1.4, 5);
  }
  // o semáforo muda de cor quando a corrida solta
  const farois = [];
  for (const [m, letreiro] of p.arena ? [] : p.fechada ? [[p.largada, 0]] : [[p.largada, 0], [p.meta, 1]]) {
    const q = { ...p.ponto(0, m) };
    q.y = p.superficie(q.x, q.z); q.larga = p.ponto(0, m).larga;
    portico(q, letreiro, '#d8462c');
    noChao(q, q.larga * 2, 2.8);
    for (const lado of [-1, 1]) tralha(q, lado, q.larga + 1.9);
    if (letreiro) continue;
    for (const s of [-0.5, 0.5]) {
      poe([bloco(0.8, 1.6, 5.4, NANQUIM, 0, 14.3 + q.y, s * q.larga)], q, chapa, 0);
      [-1.6, 0, 1.6].forEach((dz) => {
        for (const [cor, quando] of [[VERMELHO, 0], [VERDE, 1]]) farois.push({ quando, g: no(luz(0.2, 1, 1.2, cor, -0.5, 14.3, s * q.larga + dz), q) });
      });
    }
  }
  const sinais = [0, 1].map((quando) => {
    const l = farois.filter((f) => f.quando === quando).map((f) => f.g.toNonIndexed());
    return l.length ? of.guardar(new THREE.Mesh(of.dono(juntar(l)), brilha)) : null;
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
    const achado = achar(f.sai + 20, f.sai + 220, 4, [1.8, 1.3, 1]);
    if (achado) {
      const [o, grande] = achado;
      const larg = 11 * grande, alt = larg / 8 * 1.5;
      poe([...[-0.38, 0.38].map((s) => bloco(0.45, 8, 0.45, NANQUIM, 0.45, 1.2, s * larg))], o);
      of.lote(tinta, no(placa(3 + k - 1, larg, alt).translate(0, 4.6, 0), o), o.x, o.z);
      for (const s of [-0.5, 0, 0.5]) luzEm(o, -0.2, o.y + 4.6 + alt / 2 + 0.6, s * larg, AMBAR, 1, 0.3, 0.4, 0.6);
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
      const larg = 14, alt = larg / 8 * 1.6, z = lado * (meia - larg / 2 - 2), chao = solo(pe.x, pe.z) - 1;
      const l = [
        trelica(local(o, 0, chao, lado * (meia + 1.8)), local(o, 0, o.y + 18.6, lado * (meia + 1.8)), 1.1, '#e8a200', 0.3),
        trelica(local(o, 0, o.y + 18, lado * (meia + 1.8)), local(o, 0, o.y + 18, z - lado * larg / 2), 0.9, '#e8a200', 0.24),
      ];
      for (const s of [-0.4, 0.4]) l.push(barra(local(o, 0, o.y + 18, z + s * larg), local(o, 0, o.y + 14.4 + alt, z + s * larg), 0.18, '#222'));
      of.lote(metal, juntar(l), o.x, o.z);
      of.lote(tinta, no(placa(3 + k - 1, larg, alt).translate(-0.2, 14.4 + alt / 2, z), o), o.x, o.z);
      for (const s of [-0.5, 0, 0.5]) luzEm(o, -0.4, o.y + 14.2, z + s * larg, AMBAR, 1, 0.3, 0.4, 0.7);
      break;
    }
  });

  // ---------- faixas e bandeirolas por cima da pista, setas nas curvas ----------
  if (!p.arena) {
    const perto = (m) => [p.largada, p.meta].some((a) => Math.abs(a - m) < 80) || p.oficinas.some((o) => Math.hypot(o.x - p.ponto(0, m).x, o.z - p.ponto(0, m).z) < 80);
    let vez = 0;
    for (let m = 190; m < p.fitas[0].comprimento - 60; m += 170) {
      const q = { ...p.ponto(0, m) }, o = { x: q.x, y: p.superficie(q.x, q.z), z: q.z, dx: q.dx, dz: q.dz }, l = q.larga + 1.4;
      if (perto(m) || p.abismoEm(0, m, 10) || (p.dados.bioma === 'caverna' && p.teto(q.x, q.z) - o.y < 23)) continue;
      const beira = (s) => local(o, 0, 0, s * l), pe = (s) => { const w = beira(s); return solo(w[0], w[2]); };
      // na boca de um atalho a beira de uma pista é o meio da outra: ali não vai poste
      if ([-1, 1].some((s) => { const w = beira(s); return p.parede(w[0], w[2]) < 0.4; })) continue;
      for (const s of [-1, 1]) poe([cil(0.32, 0.42, o.y + 20 - pe(s) + 1.5, '#5a3f8f', 6, 0, (o.y + 20 + pe(s) - 1.5) / 2, s * l), anel(0.55, 1.4, 0, 8).translate(0, pe(s) + 2.6, s * l)], o, chapa, 0);
      const alto = o.y + 19.6;
      if (vez++ % 2 || !piadas.length) cordao(o, local(o, 0, alto, -l), local(o, 0, alto, l), 2);
      else {
        of.lote(tinta, no(placa(3 + atalhos.length + ((vez >> 1) % piadas.length), 16, 4).translate(0, o.y + 17.2, 0), o), o.x, o.z);
        of.lote(chapa, lisa(barra(local(o, 0, alto, -l), local(o, 0, alto, l), 0.22), NANQUIM), o.x, o.z);
      }
    }
    let ultima = -200;
    for (let m = 60; m < p.fitas[0].comprimento - 60; m += 18) {
      if (m - ultima < 150) continue;
      const a = p.ponto(0, m), dx = a.dx, dz = a.dz, b = p.ponto(0, m + 55), vira = dx * b.dz - dz * b.dx;
      if (Math.abs(vira) < 0.36 || p.abismoEm(0, m, 30)) continue;
      ultima = m;
      const s = Math.sign(vira);
      // placas do lado de fora da curva, apontando para onde ela vira
      for (let i = 0; i < 3; i++) {
        const meio = p.ponto(0, m + i * 16), meia = meio.larga, q = p.ponto(0, m + i * 16, -s * (meia + 0.6));
        const dentro = p.ponto(0, m + i * 16, -s * (meia - 1));
        const o = { x: q.x, y: p.superficie(dentro.x, dentro.z), z: q.z, dx: q.dx, dz: q.dz };
        const ang = Math.atan2(0.85, 0.9);
        poe([bloco(0.22, 2.7, 2.7, NANQUIM, 0, 2.9, 0), bloco(0.26, 2.35, 2.35, AMARELO, -0.03, 2.9, 0),
          ...[1, -1].map((c) => bloco(0.08, 0.55, 1.35, NANQUIM, -0.2, 2.9 + c * 0.42, 0, 0, 0, s * c * ang)),
          bloco(0.3, 1.8, 0.3, NANQUIM, 0.1, 0.8, 0)], o);
      }
    }
  }

  // ---------- abismos ----------
  for (const a of p.abismos) for (const [m, sentido] of [[a.em, 1], [a.fim, -1]]) {
    const meia = p.ponto(a.fita, m).larga;
    let n = 0;
    for (let z = -meia + 1.6; z < meia - 1; z += 3.3, n++) {
      const q = { ...p.ponto(a.fita, m - sentido * 4, z) };
      const y = p.chao(q.x, q.z);
      const o = { x: q.x, y, z: q.z, dx: q.dx * sentido, dz: q.dz * sentido };
      const torto = Math.sin(n * 12.9 + m) * 0.5;
      poe([bloco(5, 0.18, 3.15, n % 2 ? AMARELO : NANQUIM, -1, 0.16, 0), bloco(2.6 + torto, 0.16, 2.6, '#c4522a', 2.6, -0.5 - Math.abs(torto), torto * 0.5, 0, -0.55 + torto * 0.5, torto * 0.3)], o);
      if (n % 2 === 0) luzEm(o, 1.2, y + 0.4, 0, AMBAR, 0, 0.3, 0.16, 1.6);
    }
    for (const s of [-1, 1]) {
      const q = { ...p.ponto(a.fita, m - sentido * 2, s * (meia + 1.8)) };
      const o = { x: q.x, y: p.chao(q.x, q.z), z: q.z, dx: q.dx, dz: q.dz };
      poe([bloco(0.5, 6, 0.5, NANQUIM, 0, 2, 0), anel(0.5, 1.6, 3.6, 8)], o);
      luzEm(o, 0, o.y + 5.3, 0, VERMELHO, 1, 0.6, 0.6, 0.6);
    }
  }

  // ---------- avisos nos obstáculos ----------
  // a ilha tem os marcos dela; nas pistas, o que derruba ganha cinta amarela e preta
  if (!p.arena) for (const o of p.obstaculos) {
    if (o.tipo === 'barril') continue;
    if (o.tipo === 'pilar' || o.tipo === 'estalactite') {
      const base = o.tipo === 'pilar' ? p.chao(o.x, o.z) : o.y0, r = o.raio + 0.6;
      const l = o.tipo === 'pilar' ? [anel(r, 1.4, 2.4, 16), anel(r, 1, 7.6, 16)] : [anel(r, 1.1, 2.4, 16)];
      of.lote(vivo, juntar(l).translate(o.x, base, o.z), o.x, o.z);
      continue;
    }
    const s = Math.sign(o.lado), comp = o.meioLarg * 2, muro = o.tipo === 'muro';
    const y = muro ? o.y1 - 0.6 : o.y0 + 0.6, x = -o.meioComp - 0.4;
    // faixa inteira na face de quem chega, e um batente na ponta livre
    const l = [faixa(comp, 1.2).rotateY(-Math.PI / 2).translate(x, y - o.y, 0)];
    l.push(faixa((o.y1 - o.y0) * (muro ? 0.7 : 1), 1.1).rotateZ(Math.PI / 2).rotateY(-Math.PI / 2).translate(x - 0.05, (muro ? (o.y1 - o.y) * 0.5 : (o.y0 + o.y1) / 2 - o.y), -s * (o.meioLarg - 0.6)));
    poe(l, o, vivo);
    for (let d = 0.3; d < comp - 3; d += 11) luzEm(o, x, muro ? o.y1 + 0.2 : o.y0 - 0.2, s * (d - o.meioLarg), AMBAR, d < 1 ? 1 : 0, 0.3, 0.4, d < 1 ? 1 : 0.6);
  }
  for (const o of p.obstaculos) if (o.tipo !== 'barril') bioma[o.tipo]?.(o);

  const escondidas = new THREE.Matrix4().makeScale(0, 0, 0), M = new THREE.Matrix4();
  const por = ([lote, j], m) => { const i = lote.l[j].i; lote.malha.setMatrixAt(i, m); lote.malha.instanceMatrix.needsUpdate = true; };
  return {
    atualizar(m, t) {
      // a garagem também vê o vermelho
      if (sinais[0]) { sinais[0].visible = m.tempo <= 0; sinais[1].visible = m.tempo > 0; }
      for (const { c, l } of caixas) {
        const y = c.y + c.alt + Math.sin(t * 2.1 + c.id) * 0.25;
        M.copy(m.caixas[c.id] > m.tempo ? escondidas : matriz(c.x, y, c.z, t * (c.bau ? 0.5 : 1.1) + c.id, 0, 0, c.bau ? 1.3 : 1.15));
        for (const parte of l) por(parte, M);
      }
      for (const { o, l } of barris) {
        M.copy(m.barris[o.id] > m.tempo ? escondidas : matriz(o.x, o.y - 0.05, o.z, o.id * 2.3));
        for (const parte of l) por(parte, M);
      }
    },
  };
}
