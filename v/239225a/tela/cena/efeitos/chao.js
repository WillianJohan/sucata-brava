// Marcas pintadas no chão: grade deitada sobre o relevo, forma e nanquim feitos no sombreador. Um desenho.
import { THREE } from '../base.js';

export const MARCA = { queimado: 0, oleo: 1, morteiro: 2, garra: 3, pixel: 4, lava: 5, anel: 6, acido: 7, ralo: 8, gelo: 9 };
const LADO = 5, NO = LADO + 1, VERT = NO * NO, CANTOS = LADO * LADO * 6;
const NOS = [0, NO, 1, 1, NO, NO + 1];

export function criarMarcas(cena, max = 20) {
  const pos = new Float32Array(max * CANTOS * 3), dado = new Float32Array(max * CANTOS * 4);
  const g = new THREE.BufferGeometry();
  const at = (a, n) => new THREE.BufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', at(pos, 3)); g.setAttribute('dado', at(dado, 4));
  const material = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uNevoa: { value: new THREE.Color() }, uDenso: { value: 0 } },
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide,
    vertexShader: 'attribute vec4 dado; uniform float uDenso; varying vec4 vD; varying float vNev; void main() { vD = dado; vec4 mv = viewMatrix * vec4(position, 1.0); vNev = 1.0 - exp(-uDenso * uDenso * mv.z * mv.z); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `
uniform float uT; uniform vec3 uNevoa; varying vec4 vD; varying float vNev;
const vec3 NANQUIM = vec3(0.012, 0.008, 0.02);
vec4 marca(vec2 q) {
  float tipo = floor(vD.z + 0.5), k = vD.w, r = length(q), a = atan(q.y, q.x);
  vec3 c;
  if (tipo < 1.5 || tipo > 6.5 && tipo < 7.5 || tipo > 8.5) {
    // manchas: queimado, óleo, ácido e gelo, cada uma com a sua borda
    float ponta = tipo == 0.0 || tipo == 9.0 ? abs(fract(a * 1.75) - 0.5) * 0.4 - 0.1 : sin(a * 5.0 + tipo) * 0.1 + sin(a * 3.0 - 1.7) * 0.08;
    float borda = (0.78 + ponta) * min(1.0, 0.4 + k * 6.0) * min(1.0, (1.0 - k) * 6.0);
    if (r > borda) return vec4(0.0);
    vec3 claro = tipo == 0.0 ? vec3(0.085, 0.04, 0.03) : tipo == 1.0 ? vec3(0.045, 0.025, 0.08) : tipo == 7.0 ? vec3(0.35, 0.72, 0.03) : vec3(0.62, 0.86, 1.0);
    c = borda - r < 0.08 ? NANQUIM : claro;
    if (tipo == 0.0 && r < borda * 0.45) c = vec3(0.022, 0.012, 0.018);
    // o brilho desenhado da poça
    if ((tipo == 1.0 || tipo == 7.0) && abs(length(q - vec2(0.08, -0.05)) - 0.4) < 0.05 && a > 1.9 && a < 3.2) c = tipo == 1.0 ? vec3(0.5, 0.45, 0.7) : vec3(0.85, 1.0, 0.4);
    if (tipo == 7.0 && abs(length(q + vec2(0.2, 0.15)) - 0.12) < 0.03) c = NANQUIM;
  } else if (tipo < 5.5) {
    // aviso de queda: a borda é o alcance, o miolo enche até bater
    float d = r; vec2 p = q;
    if (tipo == 4.0) { p = (floor(q * 8.0) + 0.5) / 8.0; d = max(abs(p.x), abs(p.y)); }
    if (d > 0.99) return vec4(0.0);
    vec3 tom = tipo == 2.0 ? vec3(1.0, 0.25, 0.0) : tipo == 3.0 ? vec3(0.8, 0.005, 0.01) : tipo == 4.0 ? vec3(1.0, 0.04, 0.5) : vec3(1.0, 0.09, 0.0);
    vec3 luz = tipo == 4.0 ? vec3(0.1, 0.9, 1.0) : vec3(1.0, 0.75, 0.02);
    float pisca = step(0.7, k) * step(0.5, fract(uT * 7.0));
    float cheio = k * 0.76;
    float giro = tipo == 4.0 ? p.x + p.y : a * 1.2732;
    if (d > 0.91) c = NANQUIM;
    else if (d > 0.77) c = fract(giro + uT * 1.5) > 0.5 ? luz : tom;
    else if (d > 0.70) c = NANQUIM;
    else if (d < cheio) c = d > cheio - 0.08 ? luz : mix(tom, luz, pisca);
    else if (tipo == 3.0 && d < 0.66 && abs(fract((q.x + q.y * 0.45) * 2.6) - 0.5) < 0.17 - abs(q.y) * 0.16) c = tom;
    else if (tipo != 3.0 && min(abs(p.x), abs(p.y)) < 0.07 && d < 0.4) c = tom;
    else return vec4(0.0);
    if (tipo == 4.0 && c == tom && mod(floor(q.x * 8.0) + floor(q.y * 8.0), 2.0) > 0.5) c = tom * 0.55;
  } else if (tipo < 6.5) {
    float raio = 0.2 + 0.78 * (1.0 - (1.0 - k) * (1.0 - k)), grosso = 0.075 * (1.0 - k) + 0.008;
    float d = abs(r - raio);
    if (d > grosso) return vec4(0.0);
    c = d > grosso * 0.55 ? NANQUIM : vec3(1.0, 0.92, 0.7);
  } else {
    // o ralo risca o chão: braços que rodam para dentro
    if (r > 0.98) return vec4(0.0);
    float s = fract(a * 0.4775 + r * 2.6 + uT * 2.2);
    if (s > 0.34 || r < 0.08) return vec4(0.0);
    c = s < 0.07 || s > 0.27 ? NANQUIM : vec3(0.36, 0.05, 0.8);
  }
  return vec4(c, 1.0);
}
// quatro amostras por ponto da tela: as formas são de borda dura, e é isto que tira o serrilhado
void main() {
  vec2 x = dFdx(vD.xy), y = dFdy(vD.xy);
  vec4 t = marca(vD.xy + x * 0.125 + y * 0.375) + marca(vD.xy - x * 0.125 - y * 0.375) + marca(vD.xy + x * 0.375 - y * 0.125) + marca(vD.xy - x * 0.375 + y * 0.125);
  if (t.a < 0.5) discard;
  gl_FragColor = vec4(mix(t.rgb / t.a, uNevoa, vNev), t.a * 0.25);
  #include <colorspace_fragment>
}`,
  });
  const malha = new THREE.Mesh(g, material);
  malha.name = 'efeito'; malha.frustumCulled = false; malha.visible = false; malha.renderOrder = 2;
  cena.add(malha);
  const grade = new Float32Array(max * VERT * 5); // x, y, z, u, v de cada nó
  const marcas = Array.from({ length: max }, () => ({ vivo: false, id: null, tipo: 0, idade: 0, vida: 0, k: 0, visto: false }));
  let pista = null;

  function deitar(i, x, z, raio) {
    const tipo = marcas[i].tipo, torto = tipo === MARCA.queimado || tipo === MARCA.oleo || tipo === MARCA.acido || tipo === MARCA.gelo;
    const giro = i * 2.4, cs = Math.cos(giro), sn = Math.sin(giro);
    for (let j = 0; j <= LADO; j++) for (let e = 0; e <= LADO; e++) {
      const v = (i * VERT + j * NO + e) * 5, u = e / LADO * 2 - 1, w = j / LADO * 2 - 1;
      // o aviso fica alinhado; a mancha gira para não repetir
      const px = x + (torto ? u * cs - w * sn : u) * raio, pz = z + (torto ? u * sn + w * cs : w) * raio;
      grade[v] = px; grade[v + 1] = (pista ? pista.superficie(px, pz) : 0) + 0.18; grade[v + 2] = pz; grade[v + 3] = u; grade[v + 4] = w;
    }
  }

  return {
    set pista(p) { pista = p; },
    // `vida` em s; com `id`, a marca fica enquanto alguém a pedir a cada quadro, no andamento `k`
    por(tipo, x, z, raio, vida, id = null, k = 0) {
      let i = -1;
      if (id !== null) for (let e = 0; e < max; e++) if (marcas[e].vivo && marcas[e].id === id) { i = e; break; }
      if (i >= 0) { marcas[i].visto = true; marcas[i].k = k; return; }
      let nota = -2;
      for (let e = 0; e < max; e++) {
        const m = marcas[e], v = !m.vivo ? 9 : m.id !== null ? -1 : m.idade / m.vida;
        if (v > nota) { nota = v; i = e; }
      }
      const m = marcas[i];
      m.vivo = true; m.id = id; m.tipo = tipo; m.idade = 0; m.vida = vida; m.k = k; m.visto = true;
      deitar(i, x, z, raio);
    },
    atualizar(dt, t, nevoa) {
      material.uniforms.uT.value = t % 100;
      if (nevoa) { material.uniforms.uNevoa.value.copy(nevoa.color); material.uniforms.uDenso.value = nevoa.density; }
      let n = 0;
      for (let i = 0; i < max; i++) {
        const m = marcas[i];
        if (!m.vivo) continue;
        m.idade += dt;
        if (m.id !== null ? !m.visto : m.idade > m.vida) { m.vivo = false; continue; }
        m.visto = false;
        const k = m.id !== null ? m.k : m.idade / m.vida;
        for (let j = 0; j < LADO; j++) for (let e = 0; e < LADO; e++) for (let c = 0; c < 6; c++, n++) {
          const v = (i * VERT + j * NO + e + NOS[c]) * 5;
          pos[n * 3] = grade[v]; pos[n * 3 + 1] = grade[v + 1]; pos[n * 3 + 2] = grade[v + 2];
          dado[n * 4] = grade[v + 3]; dado[n * 4 + 1] = grade[v + 4]; dado[n * 4 + 2] = m.tipo; dado[n * 4 + 3] = k;
        }
      }
      malha.visible = n > 0;
      g.setDrawRange(0, n);
      if (!n) return;
      for (const [nome, passo] of [['position', 3], ['dado', 4]]) { const a = g.attributes[nome]; a.clearUpdateRanges(); a.addUpdateRange(0, n * passo); a.needsUpdate = true; }
    },
    limpar() { for (const m of marcas) m.vivo = false; malha.visible = false; },
  };
}
