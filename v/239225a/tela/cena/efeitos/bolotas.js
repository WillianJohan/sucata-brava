// As bolotas: toda fumaça, fogo, faísca, gota e estrela é um quadrado virado para a câmera com uma forma chapada e
// contorno. Dois desenhos: as grandes gravam profundidade (tapam umas às outras), as miúdas não. Vetores tipados de tamanho fixo: nada de objeto por quadro.
import { THREE } from '../base.js';
import { CEL, COLUNAS, LINHAS, atlasFormas } from './atlas.js';

const hex = new THREE.Color();
export const rgb = (h) => { hex.set(h); return Float32Array.of(hex.r, hex.g, hex.b); };
// [cor, sombra]
export const par = (a, b) => [rgb(a), rgb(b)];
export const TINTAS = {
  brasa: par('#ffd21f', '#ff7a12'), fogo: par('#ff8a14', '#e0331a'), rubro: par('#e8341c', '#8e1426'),
  fumo: par('#5b4a63', '#33263f'), fumoClaro: par('#c9bfc4', '#8d7f90'), branco: par('#ffffff', '#c4d4f0'), ouro: par('#fff27a', '#ffb216'),
  azul: par('#63d8ff', '#2478e8'), raio: par('#d8fbff', '#38c8ff'), verde: par('#a8ef2c', '#4c9a10'), verdeSolda: par('#b8ffd0', '#2fc98a'),
  areia: par('#ffd9a8', '#e0a468'), mata: par('#9cae62', '#5d7038'), pedra: par('#8c88a8', '#565274'), folha: par('#e0a030', '#9a6418'), folhaVerde: par('#7cc83c', '#3f8526'),
  agua: par('#e8fbff', '#62bfe0'), oleo: par('#3a2d44', '#1c1424'), metal: par('#b8bcc8', '#6a6c80'), rosa: par('#ff5ac8', '#a8209c'), roxo: par('#a45cff', '#4b1e9a'),
  pena: par('#fffbe8', '#e0b878'), gelo: par('#e6faff', '#7cc4f4'), vermelho: par('#ff4028', '#a81018'),
};

// `tam` em metros; `sai` é quando começa a encolher (fração da vida); `risco` estica contra a velocidade
const tipo = (cel, vida, tam, o = {}) => ({ cel: CEL[cel], vida, tam, miudo: false, cores: null, cor: TINTAS.branco, peso: 0, freio: 0, giro: 0, risco: 0, max: 5, sai: 0.5, cresce: 0, frente: 0, quica: false, gira: true, ...o });
export const T = {
  // explosão
  estouro: tipo('estrela', 0.16, 4, { cor: TINTAS.ouro, frente: 1.2, sai: 0.7, cresce: 0.3 }),
  fogo: tipo('bola', 0.55, 2.4, { cores: [[0.18, TINTAS.ouro], [0.42, TINTAS.brasa], [0.7, TINTAS.fogo], [1, TINTAS.rubro]], freio: 4.5, peso: -3, giro: 1.5, sai: 0.55, cresce: 0.35, frente: 0.3 }),
  lingua: tipo('fogo', 0.3, 2.4, { cores: [[0.4, TINTAS.ouro], [0.75, TINTAS.brasa], [1, TINTAS.fogo]], freio: 3, giro: 4, sai: 0.45 }),
  fumo: tipo('bola2', 1.15, 2.6, { cor: TINTAS.fumo, freio: 2.2, peso: -4, giro: 0.8, sai: 0.35, cresce: 0.7 }),
  fumoClaro: tipo('bola', 0.7, 1.4, { cor: TINTAS.fumoClaro, freio: 2.5, peso: -2, giro: 1, sai: 0.35, cresce: 0.8 }),
  poeira: tipo('po', 0.5, 1.9, { miudo: true, cor: TINTAS.areia, freio: 2.6, peso: -0.8, sai: 0.25, cresce: 1, giro: 1.5 }),
  choque: tipo('anel', 0.18, 4.6, { cor: TINTAS.branco, cresce: 1.1, sai: 0.8, gira: false }),
  impacto: tipo('estrela', 0.14, 1.8, { cor: TINTAS.ouro, sai: 0.6, cresce: 0.4, frente: 0.8 }),
  chamaNave: tipo('fogo', 0.28, 1.2, { cores: [[0.4, TINTAS.ouro], [0.75, TINTAS.fogo], [1, TINTAS.rubro]], peso: -5, giro: 6, sai: 0.3 }),
  respingo: tipo('respingo', 0.24, 3.2, { cor: TINTAS.verde, sai: 0.5, cresce: 0.4, frente: 0.8 }),
  // o que voa miúdo
  bolha: tipo('bolha', 0.5, 0.6, { miudo: true, cor: TINTAS.verde, peso: -2, freio: 2, sai: 0.6 }),
  faisca: tipo('risco', 0.38, 0.34, { miudo: true, cor: TINTAS.ouro, peso: 18, freio: 1.2, risco: 0.05, max: 2.6, sai: 0.55, quica: true }),
  lasca: tipo('caco', 0.75, 0.55, { miudo: true, cor: TINTAS.metal, peso: 24, freio: 0.5, giro: 12, sai: 0.7, quica: true }),
  gota: tipo('gota', 0.55, 0.55, { miudo: true, cor: TINTAS.verde, peso: 22, freio: 0.6, risco: 0.04, max: 1.6, sai: 0.6 }),
  agua: tipo('gota', 0.6, 0.8, { miudo: true, cor: TINTAS.agua, peso: 20, freio: 1, risco: 0.05, max: 2, sai: 0.5 }),
  linha: tipo('risco', 0.2, 0.5, { miudo: true, cor: TINTAS.branco, freio: 3, risco: 0.09, max: 6, sai: 0.4 }),
  brilho: tipo('brilho', 0.45, 0.9, { miudo: true, cor: TINTAS.ouro, freio: 3, giro: 3, sai: 0.4 }),
  pena: tipo('pena', 1.2, 0.95, { miudo: true, cor: TINTAS.pena, peso: 5, freio: 3.5, giro: 7, sai: 0.7 }),
  folha: tipo('folha', 0.9, 0.5, { miudo: true, cor: TINTAS.folhaVerde, peso: 9, freio: 1.8, giro: 9, sai: 0.7 }),
  cristal: tipo('cristal', 0.5, 0.8, { miudo: true, cor: TINTAS.gelo, peso: 14, freio: 1.5, giro: 8, sai: 0.6 }),
  zap: tipo('zap', 0.22, 1.1, { miudo: true, cor: TINTAS.raio, freio: 4, sai: 0.6 }),
  brasinha: tipo('ponto', 0.8, 0.26, { miudo: true, cor: TINTAS.brasa, peso: -1.5, freio: 1, sai: 0.4 }),
  cisco: tipo('risco', 0.7, 0.14, { miudo: true, cor: TINTAS.areia, risco: 0.12, max: 2.4, sai: 0.6 }),
};

export const TETO = [120, 220, 400];
const MAX = 400, FIXAS = 220, S = 11, D = 16;

const VERT = `
attribute vec3 iPos, iEixo, iC1, iC2; attribute vec4 iCfg;
uniform vec4 uEu; uniform float uDenso;
varying vec2 vUv; varying vec3 vC1, vC2; varying float vNev;
void main() {
  vec4 mv = viewMatrix * vec4(iPos, 1.0);
  float d = -mv.z, s = iCfg.x * smoothstep(0.8, 3.0, d);
  // nuvem na frente da nave de quem joga encolhe: ela tem de continuar à vista
  if (uEu.w > 0.0 && s > 1.0) {
    vec3 eu = (viewMatrix * vec4(uEu.xyz, 1.0)).xyz;
    if (d < -eu.z - 0.5) {
      float longe = length(mv.xy / max(d, 1.0) - eu.xy / -eu.z) * -eu.z;
      s = mix(min(s, 1.0), s, smoothstep(uEu.w * 0.6, uEu.w + s * 0.7, longe));
    }
  }
  vec2 c = position.xy, q;
  if (dot(iEixo, iEixo) > 0.0) {
    vec3 b = mv.xyz + mat3(viewMatrix) * iEixo;
    b.z = min(b.z, -0.5);
    vec2 a = (b.xy / -b.z - mv.xy / max(d, 0.5)) * d;
    float l = length(a);
    vec2 dir = l > 1e-4 ? a / l : vec2(1.0, 0.0);
    q = dir * c.x * (l + s) + vec2(-dir.y, dir.x) * c.y * s;
    mv.xy += dir * l * 0.5;
  } else {
    float cs = cos(iCfg.y), sn = sin(iCfg.y);
    q = mat2(cs, sn, -sn, cs) * c * s;
  }
  mv.xy += q;
  // passa à frente sem mudar de tamanho na tela
  mv.xyz *= 1.0 - iCfg.w / max(d, abs(iCfg.w) * 2.0 + 0.01);
  gl_Position = projectionMatrix * mv;
  float cel = iCfg.z;
  vUv = (vec2(mod(cel, ${COLUNAS}.0), ${LINHAS - 1}.0 - floor(cel / ${COLUNAS}.0)) + c * 0.98 + 0.5) / vec2(${COLUNAS}.0, ${LINHAS}.0);
  vC1 = iC1; vC2 = iC2;
  vNev = 1.0 - exp(-uDenso * uDenso * d * d);
  if (s <= 0.001) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
const FRAG = `
uniform sampler2D uAtlas; uniform vec3 uNevoa;
varying vec2 vUv; varying vec3 vC1, vC2; varying float vNev;
void main() {
  vec4 t = texture2D(uAtlas, vUv);
  // cada tinta tem borda dura, alisada na largura de um ponto da tela
  float a = clamp((t.a - 0.5) / max(fwidth(t.a), 0.01) + 0.5, 0.0, 1.0), w = clamp(fwidth(t.r), 0.01, 0.1);
  if (a < 0.02) discard;
  vec3 c = mix(vec3(0.018, 0.008, 0.01), vC2, smoothstep(0.22 - w, 0.22 + w, t.r));
  c = mix(mix(c, vC1, smoothstep(0.62 - w, 0.62 + w, t.r)), mix(vC1, vec3(1.0), 0.7), smoothstep(0.88 - w, 0.88 + w, t.r));
  gl_FragColor = vec4(mix(c, uNevoa, vNev), a);
  #include <colorspace_fragment>
}`;

export function criarBolotas(cena) {
  const uniforms = { uAtlas: { value: atlasFormas() }, uEu: { value: new THREE.Vector4() }, uNevoa: { value: new THREE.Color() }, uDenso: { value: 0 } };
  const semEu = { ...uniforms, uEu: { value: new THREE.Vector4() } };
  function desenho(cap, miudo) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const b = new THREE.InstancedInterleavedBuffer(new Float32Array(cap * D), D).setUsage(THREE.DynamicDrawUsage);
    for (const [nome, t, de] of [['iPos', 3, 0], ['iEixo', 3, 3], ['iCfg', 4, 6], ['iC1', 3, 10], ['iC2', 3, 13]]) g.setAttribute(nome, new THREE.InterleavedBufferAttribute(b, t, de));
    g.instanceCount = 0;
    const material = new THREE.ShaderMaterial({ uniforms: miudo ? semEu : uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: miudo, depthWrite: !miudo, alphaToCoverage: !miudo });
    const m = new THREE.Mesh(g, material);
    m.name = 'efeito'; m.frustumCulled = false; m.visible = false; m.renderOrder = miudo ? 12 : 1;
    cena.add(m);
    return { g, b, v: b.array, n: 0, cap, malha: m };
  }
  const grandes = desenho(MAX + FIXAS, false), miudas = desenho(MAX + FIXAS, true);

  // x y z, velocidade, idade, vida, tamanho, giro, giro por segundo
  const F = new Float32Array(MAX * S), tipos = new Array(MAX), tintas = new Array(MAX);
  let n = 0, teto = TETO[1], roda = 0, pista = null;
  const velBase = { x: 0, z: 0 };

  // nasce em `atraso` segundos; `cor` troca as tintas do tipo
  function solta(t, x, y, z, vx = 0, vy = 0, vz = 0, escala = 1, cor = null, atraso = 0) {
    let i;
    if (n < teto) i = n++;
    else if (n) i = roda = (roda + 7) % n;
    else return;
    const k = i * S;
    tipos[i] = t; tintas[i] = cor;
    F[k] = x; F[k + 1] = y; F[k + 2] = z; F[k + 3] = vx; F[k + 4] = vy; F[k + 5] = vz;
    F[k + 6] = -atraso; F[k + 7] = t.vida * (0.85 + 0.3 * Math.random());
    F[k + 8] = t.tam * escala * (0.85 + 0.3 * Math.random());
    F[k + 9] = t.gira ? Math.random() * 6.283 : 0;
    F[k + 10] = t.giro * (Math.random() - 0.5) * 2;
  }

  function escreve(d, x, y, z, ex, ey, ez, tam, rot, cel, frente, cor) {
    if (d.n >= d.cap) return;
    const v = d.v, o = d.n++ * D, a = cor[0], b = cor[1];
    v[o] = x; v[o + 1] = y; v[o + 2] = z; v[o + 3] = ex; v[o + 4] = ey; v[o + 5] = ez;
    v[o + 6] = tam; v[o + 7] = rot; v[o + 8] = cel; v[o + 9] = frente;
    v[o + 10] = a[0]; v[o + 11] = a[1]; v[o + 12] = a[2]; v[o + 13] = b[0]; v[o + 14] = b[1]; v[o + 15] = b[2];
  }

  return {
    solta, velBase,
    // desenhos que valem um quadro só: (ex,ey,ez) estica até lá
    grande(cel, x, y, z, tam, cor, rot = 0, frente = 0, ex = 0, ey = 0, ez = 0) { escreve(grandes, x, y, z, ex, ey, ez, tam, rot, cel, frente, cor); },
    miudo(cel, x, y, z, tam, cor, rot = 0, frente = 0, ex = 0, ey = 0, ez = 0) { escreve(miudas, x, y, z, ex, ey, ez, tam, rot, cel, frente, cor); },
    comecar() { grandes.n = miudas.n = 0; },
    mover(dt, p) {
      pista = p;
      for (let i = 0; i < n; i++) {
        const k = i * S, t = tipos[i];
        const idade = (F[k + 6] += dt);
        if (idade >= F[k + 7]) {
          if (i !== --n) { F.copyWithin(k, n * S, (n + 1) * S); tipos[i] = tipos[n]; tintas[i] = tintas[n]; i--; }
          continue;
        }
        if (idade < 0) continue;
        const freio = t.freio ? Math.exp(-t.freio * dt) : 1;
        F[k + 3] *= freio; F[k + 5] *= freio; F[k + 4] = F[k + 4] * freio - t.peso * dt;
        F[k] += F[k + 3] * dt; F[k + 1] += F[k + 4] * dt; F[k + 2] += F[k + 5] * dt;
        F[k + 9] += F[k + 10] * dt;
        if (t.quica && pista && F[k + 4] < 0) {
          const chao = pista.superficie(F[k], F[k + 2], F[k + 1]) + 0.1;
          if (F[k + 1] < chao) { F[k + 1] = chao; F[k + 4] *= -0.4; F[k + 3] *= 0.6; F[k + 5] *= 0.6; }
        }
      }
    },
    fim(eu, nevoa) {
      for (let i = 0; i < n; i++) {
        const k = i * S, t = tipos[i], idade = F[k + 6];
        if (idade < 0) continue;
        const a = idade / F[k + 7];
        // o tamanho anda aos pulos, como desenho animado: nasce estourando, segura e murcha
        const q = t.miudo ? a : Math.min(1, (Math.floor(idade * 15) + 0.5) / 15 / F[k + 7]);
        const pula = q < 0.14 ? 0.5 + q / 0.14 * 0.65 : q < 0.26 ? 1.15 - (q - 0.14) / 0.12 * 0.15 : 1;
        const some = a > t.sai ? Math.max(0, 1 - (a - t.sai) / (1 - t.sai)) : 1;
        const tam = F[k + 8] * pula * (1 + t.cresce * q) * (0.15 + 0.85 * some);
        let cor = tintas[i] ?? t.cor;
        if (!tintas[i] && t.cores) for (let e = 0; e < t.cores.length; e++) if (a <= t.cores[e][0]) { cor = t.cores[e][1]; break; }
        let ex = 0, ey = 0, ez = 0;
        if (t.risco) {
          const vx = F[k + 3] - velBase.x, vy = F[k + 4], vz = F[k + 5] - velBase.z, v = Math.hypot(vx, vy, vz) || 1, l = Math.min(t.max, v * t.risco) / v * some;
          ex = -vx * l; ey = -vy * l; ez = -vz * l;
        }
        // cada uma um fio à frente da outra: duas no mesmo lugar não ficam brigando
        escreve(t.miudo ? miudas : grandes, F[k], F[k + 1], F[k + 2], ex, ey, ez, tam, F[k + 9], t.cel, t.frente + (i & 31) * 0.004, cor);
      }
      uniforms.uEu.value.set(eu ? eu.x : 0, eu ? eu.y : 0, eu ? eu.z : 0, eu ? 2.6 : 0);
      if (nevoa) { uniforms.uNevoa.value.copy(nevoa.color); uniforms.uDenso.value = nevoa.density; }
      for (const d of [grandes, miudas]) {
        d.g.instanceCount = d.n; d.malha.visible = d.n > 0;
        if (d.n) { d.b.clearUpdateRanges(); d.b.addUpdateRange(0, d.n * D); d.b.needsUpdate = true; }
      }
    },
    set nivel(v) { teto = TETO[v]; if (n > teto) n = teto; },
    limpar() { n = grandes.n = miudas.n = 0; for (const d of [grandes, miudas]) { d.g.instanceCount = 0; d.malha.visible = false; } },
    get medida() { return { vivas: n, teto, grandes: grandes.n, miudas: miudas.n }; },
  };
}
