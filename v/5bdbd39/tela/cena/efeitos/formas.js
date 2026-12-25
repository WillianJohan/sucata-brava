// O que não é partícula: marcas no chão, cascas de energia e os corpos pequenos (míssil, bomba, arpão, mina).
import { mergeGeometries } from '../../../vendor/three/BufferGeometryUtils.js';
import { THREE } from '../base.js';
import { CALOR, GLSL_FUNDO, uFundo } from '../pos.js';
import { atlas } from './atlas.js';

// ---------- marcas no chão ----------
// Cada marca é uma grade que se deita sobre o relevo. tipo 0 queimado, 1 óleo, 2 alerta de morteiro, 3 anel de choque
const LADO = 8, VERT = (LADO + 1) ** 2;
export function criarMarcas(cena, max = 26) {
  const pos = new Float32Array(max * VERT * 3), dado = new Float32Array(max * VERT * 4), extra = new Float32Array(max * VERT * 2);
  const indice = [];
  for (let m = 0; m < max; m++) for (let j = 0; j < LADO; j++) for (let i = 0; i < LADO; i++) {
    const a = m * VERT + j * (LADO + 1) + i, b = a + 1, c = a + LADO + 1, d = c + 1;
    indice.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  const at = (a, n) => new THREE.BufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', at(pos, 3)); g.setAttribute('dado', at(dado, 4)); g.setAttribute('extra', at(extra, 2));
  g.setIndex(indice);
  const material = new THREE.ShaderMaterial({
    uniforms: { uAtlas: { value: atlas() }, uSol: { value: new THREE.Vector3() }, uCeu: { value: new THREE.Color() }, uNevoa: { value: new THREE.Color() }, uDenso: { value: 0 } },
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'attribute vec4 dado; attribute vec2 extra; varying vec4 vD; varying vec2 vE; varying vec3 vM; void main() { vD = dado; vE = extra; vM = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
uniform sampler2D uAtlas; uniform vec3 uSol, uCeu, uNevoa; uniform float uDenso; varying vec4 vD; varying vec2 vE; varying vec3 vM;
float borr(vec2 q) { return texture2D(uAtlas, vec2(0.25, 0.0) + clamp(q * 0.5 + 0.5, 0.0, 1.0) * 0.25).a; }
void main() {
  vec2 q = vD.xy; float tipo = floor(vD.z + 0.5), k = vD.w, r = length(q);
  float cs = cos(vE.y), sn = sin(vE.y); vec2 g = mat2(cs, sn, -sn, cs) * q;
  vec3 cor; float a; vec3 luz = vec3(0.0);
  if (tipo == 0.0) {
    float b = borr(g * 0.85), f = texture2D(uAtlas, vec2(0.75, 0.0) + (g * 0.5 + 0.5) * 0.25).r;
    a = clamp(b * 1.5 + exp(-r * r * 5.0) * 0.6, 0.0, 0.9) * smoothstep(1.0, 0.7, r);
    cor = mix(vec3(0.004), vec3(0.03, 0.022, 0.016), f);
    luz = vec3(2.0, 0.45, 0.06) * pow(clamp(f, 0.0, 1.0), 4.0) * k * exp(-r * r * 4.0);
  } else if (tipo == 1.0) {
    float b = borr(g * 0.75) + borr(g.yx * 1.1 + 0.15) * 0.6;
    float m = smoothstep(0.1, 0.42, b + exp(-r * r * 4.0) * 0.55) * smoothstep(1.0, 0.82, r);
    vec3 olho = normalize(cameraPosition - vM);
    vec3 n = normalize(vec3((borr(g * 1.7 + 0.03) - borr(g * 1.7)) * 1.2, 1.0, (borr(g.yx * 1.7 + 0.03) - borr(g.yx * 1.7)) * 1.2));
    float fr = 0.03 + 0.6 * pow(1.0 - max(0.0, dot(n, olho)), 4.0), esp = pow(max(0.0, dot(reflect(-olho, n), uSol)), 60.0);
    cor = vec3(0.006, 0.005, 0.004); a = m * 0.93 * k;
    float veio = smoothstep(0.55, 0.9, borr(g * 2.3 + vec2(0.1, -0.2))) * (1.0 - r);
    luz = (uCeu * (fr * 1.2 + 0.035 + veio * 0.16) + vec3(1.0, 0.85, 0.65) * esp * 4.0 + vec3(0.012, 0.006, 0.016) * (0.5 + 0.5 * sin(b * 24.0 + r * 9.0))) * m * k;
  } else if (tipo == 2.0) {
    // mira a laser projetada na poeira: só luz, sem tapar o chão. O traço de fora é o alcance; o de dentro fecha até a bomba cair
    float grao = 0.45 + 0.9 * borr(fract(g * 2.7) * 1.6 - 0.8), larg = fwidth(r) + 0.006;
    float traco = step(0.22, fract(atan(q.y, q.x) * 5.0930));
    float fora = smoothstep(larg * 2.0, larg * 0.4, abs(r - 0.93)) * traco, dentro = smoothstep(larg * 2.4, larg * 0.5, abs(r - mix(0.88, 0.05, k)));
    float cruz = smoothstep(larg * 1.8, 0.0, min(abs(g.x), abs(g.y))) * step(r, 0.2);
    float pisca = k > 0.7 ? 0.6 + 0.4 * sin(k * 90.0) : 1.0;
    vec3 tom = mix(vec3(1.0, 0.16, 0.02), vec3(1.0, 0.03, 0.01), k);
    cor = vec3(0.0); a = 0.0;
    luz = tom * ((fora * 4.0 + dentro * 7.0 + cruz * 4.0) * grao + smoothstep(1.0, 0.0, r) * (0.10 + 0.5 * k * k)) * pisca * step(r, 0.99);
  } else {
    float m = exp(-pow((r - 0.84) * 7.0, 2.0)) * (1.0 - k) * (0.6 + borr(g * 1.3));
    cor = vec3(0.75, 0.68, 0.56); a = min(0.85, m * 0.85);
  }
  float d = length(vM - cameraPosition), nev = 1.0 - exp(-uDenso * uDenso * d * d);
  gl_FragColor = vec4(mix(cor, uNevoa, nev), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a + luz * (1.0 - nev), a);
}`,
  });
  const malha = new THREE.Mesh(g, material);
  malha.frustumCulled = false; malha.visible = false; malha.renderOrder = 2;
  cena.add(malha);
  const marcas = Array.from({ length: max }, () => ({ vivo: false, id: null, tipo: 0, idade: 0, vida: 0, k: 0, raio: 0 }));
  let mexeu = false, pista = null;
  function deitar(i, x, z, raio, giro) {
    for (let j = 0; j <= LADO; j++) for (let e = 0; e <= LADO; e++) {
      const v = i * VERT + j * (LADO + 1) + e, u = e / LADO * 2 - 1, w = j / LADO * 2 - 1;
      const px = x + u * raio, pz = z + w * raio;
      pos[v * 3] = px; pos[v * 3 + 1] = (pista ? pista.superficie(px, pz) : 0) + 0.1; pos[v * 3 + 2] = pz;
      dado[v * 4] = u; dado[v * 4 + 1] = w; extra[v * 2 + 1] = giro;
    }
  }
  function pintar(i, k) {
    const m = marcas[i];
    for (let v = i * VERT; v < (i + 1) * VERT; v++) { dado[v * 4 + 2] = m.tipo; dado[v * 4 + 3] = k; }
    mexeu = true;
  }
  return {
    set pista(p) { pista = p; },
    // `vida` em s; com `id`, a marca fica até alguém deixar de pedir
    por(tipo, x, z, raio, vida, id = null) {
      let i = id === null ? -1 : marcas.findIndex((m) => m.vivo && m.id === id);
      if (i >= 0) return i;
      let velho = 0, nota = -1;
      for (let k = 0; k < max; k++) {
        const m = marcas[k];
        const n = !m.vivo ? 9 : m.id !== null ? -0.5 : m.idade / m.vida;
        if (n > nota) { nota = n; velho = k; }
      }
      i = velho;
      Object.assign(marcas[i], { vivo: true, id, tipo, idade: 0, vida, k: 0, raio, visto: true });
      deitar(i, x, z, raio, Math.random() * 6.283);
      pintar(i, tipo === 0 ? 1 : tipo === 1 ? 1 : 0);
      g.attributes.position.needsUpdate = g.attributes.extra.needsUpdate = true;
      return i;
    },
    progresso(i, k) { marcas[i].visto = true; pintar(i, k); },
    atualizar(dt, sol, ceu, nevoa) {
      material.uniforms.uSol.value.copy(sol); material.uniforms.uCeu.value.copy(ceu);
      if (nevoa) { material.uniforms.uNevoa.value.copy(nevoa.color); material.uniforms.uDenso.value = nevoa.density; }
      let algum = false;
      marcas.forEach((m, i) => {
        if (!m.vivo) return;
        m.idade += dt;
        const fim = m.id !== null ? !m.visto : m.idade > m.vida;
        m.visto = false;
        if (fim) { m.vivo = false; pos.fill(0, i * VERT * 3, (i + 1) * VERT * 3); g.attributes.position.needsUpdate = true; return; }
        algum = true;
        if (m.id !== null) return;
        const falta = m.vida - m.idade;
        // queimado esfria e some; o anel abre; o óleo seca no fim
        if (m.tipo === 0) { if (m.idade < 3) pintar(i, 1 - m.idade / 3); if (falta < 3) for (let v = i * VERT; v < (i + 1) * VERT; v++) { dado[v * 4] *= 1 + dt * 0.15; dado[v * 4 + 1] *= 1 + dt * 0.15; mexeu = true; } }
        else if (m.tipo === 3) pintar(i, m.idade / m.vida);
      });
      if (mexeu) { g.attributes.dado.needsUpdate = true; mexeu = false; }
      malha.visible = algum;
    },
    limpar() { for (const m of marcas) m.vivo = false; pos.fill(0); g.attributes.position.needsUpdate = true; malha.visible = false; },
  };
}

// ---------- cascas de energia ----------
// Escudo (descargas rasgando a superfície e o ar dobrado) e ondas de choque (quase só o ar dobrado).
const V_CASCA = `
attribute vec4 dado; varying vec4 vD; varying vec3 vN, vV, vP; varying float vFundo;
void main() {
  vD = dado; vP = position;
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  mat3 m = mat3(instanceMatrix);
  vN = normalize(m * (position / vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2]))));
  vV = cameraPosition - w.xyz;
  vec4 mv = viewMatrix * w;
  vFundo = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const RUIDO = `
float sorte(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float ruido(vec3 p) {
  vec3 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f);
  return mix(mix(mix(sorte(i), sorte(i + vec3(1, 0, 0)), f.x), mix(sorte(i + vec3(0, 1, 0)), sorte(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(sorte(i + vec3(0, 0, 1)), sorte(i + vec3(1, 0, 1)), f.x), mix(sorte(i + vec3(0, 1, 1)), sorte(i + 1.0), f.x), f.y), f.z);
}`;
export function criarCascas(cena, max = 16) {
  const g = new THREE.IcosahedronGeometry(1, 10);
  const dados = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('dado', dados);
  const material = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: V_CASCA,
    fragmentShader: `
uniform float uT; varying vec4 vD; varying vec3 vN, vV, vP;
${RUIDO}
void main() {
  float fr = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.6);
  vec3 c;
  if (vD.x < 0.5) {
    // fios de descarga: as cristas de um ruído, que saltam de lugar, acesos só em manchas
    float salta = floor(uT * 14.0);
    vec3 p = vP * 3.6 + vec3(salta * 1.7, -salta * 2.3, salta * 0.9);
    float n = ruido(p) * 0.65 + ruido(p * 2.7) * 0.35;
    float fio = pow(max(0.0, 1.0 - abs(n - 0.5) * 36.0), 2.0);
    float mancha = smoothstep(0.66 - vD.z * 0.3, 0.84, ruido(vP * 2.1 + vec3(0.0, uT * 2.6, uT * 1.3)));
    c = vec3(0.3, 0.55, 1.0) * (fio * mancha * (1.8 + vD.z * 8.0) + vD.z * fr * fr * 0.12) * vD.y;
  } else {
    float ar = ruido(vP * 6.0 + uT * 9.0);
    c = mix(vec3(0.5, 0.55, 0.65), vec3(1.0, 0.6, 0.35), vD.z) * pow(fr, 6.0) * ar * ar * vD.y * 0.09;
  }
  gl_FragColor = vec4(c, 1.0);
}`,
  });
  // a mesma casca, no canal que desvia a imagem
  const calor = new THREE.ShaderMaterial({
    uniforms: { uT: material.uniforms.uT, ...uFundo }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: V_CASCA,
    fragmentShader: `
uniform float uT; varying vec4 vD; varying vec3 vN, vV, vP; varying float vFundo;
${GLSL_FUNDO}
${RUIDO}
void main() {
  if (fundoDaCena() < vFundo - 0.5) discard;
  vec3 n = normalize(vN), v = normalize(vV);
  float fr = 1.0 - abs(dot(n, v));
  vec2 lado = (mat3(viewMatrix) * n).xy;
  float treme = ruido(vP * 4.0 + vec3(0.0, -uT * 7.0, uT * 5.0)) - 0.5;
  float mancha = smoothstep(0.35, 0.75, ruido(vP * 2.1 + vec3(0.0, uT * 2.6, uT * 1.3)));
  vec2 d = vD.x < 0.5 ? lado * treme * (0.006 + vD.z * 0.016) * mancha * (1.0 - fr * fr) : -lado * fr * fr * smoothstep(1.0, 0.8, fr) * 0.05;
  gl_FragColor = vec4(d * vD.y, 0.0, 0.0);
}`,
  });
  const malha = new THREE.InstancedMesh(g, material, max), bafo = new THREE.InstancedMesh(g, calor, max);
  bafo.instanceMatrix = malha.instanceMatrix;
  bafo.layers.set(CALOR);
  for (const m of [malha, bafo]) { m.frustumCulled = false; m.count = 0; m.renderOrder = 13; cena.add(m); }
  let n = 0;
  return {
    comecar(t) { n = 0; material.uniforms.uT.value = t % 100; },
    // `modo` 0 escudo, 1 onda; `bate` 0..1 pancada no escudo ou tom quente na onda
    por(matriz, modo, forca, bate = 0) { if (n >= max) return; malha.setMatrixAt(n, matriz); dados.setXYZW(n++, modo, forca, bate, 0); },
    fim() { malha.count = bafo.count = n; if (n) { malha.instanceMatrix.needsUpdate = true; dados.needsUpdate = true; } },
    limpar() { n = 0; malha.count = bafo.count = 0; },
  };
}

// ---------- corpos ----------
const pintada = (g, cor) => {
  const c = new THREE.Color(cor), q = g.index ? g.toNonIndexed() : g;
  const a = new Float32Array(q.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
  q.setAttribute('color', new THREE.BufferAttribute(a, 3));
  q.deleteAttribute('uv');
  return q;
};
const cil = (r1, r2, l, cor, x = 0, lados = 10) => pintada(new THREE.CylinderGeometry(r1, r2, l, lados).rotateZ(-Math.PI / 2).translate(x, 0, 0), cor);
const placa = (l, a, p, cor, x = 0, y = 0, z = 0) => pintada(new THREE.BoxGeometry(l, a, p).translate(x, y, z), cor);

export function criarCorpos(cena) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.45 });
  const lote = (partes, max) => {
    const m = new THREE.InstancedMesh(mergeGeometries(partes), material, max);
    m.frustumCulled = false; m.count = 0;
    cena.add(m);
    return m;
  };
  const lotes = {
    // todos com a frente em +x
    misseis: lote([
      cil(0.13, 0.13, 1.3, '#8f9496'), cil(0.001, 0.13, 0.34, '#3d3f42', 0.82), cil(0.137, 0.137, 0.09, '#b07a20', 0.45), cil(0.1, 0.13, 0.12, '#25221f', -0.7),
      placa(0.3, 0.5, 0.02, '#54585c', -0.5), placa(0.3, 0.02, 0.5, '#54585c', -0.5), placa(0.16, 0.34, 0.02, '#54585c', 0.3), placa(0.16, 0.02, 0.34, '#54585c', 0.3),
    ], 32),
    bomba: lote([cil(0.3, 0.3, 0.6, '#8c9178'), cil(0.08, 0.3, 0.4, '#6d715e', 0.5), cil(0.3, 0.14, 0.34, '#6d715e', -0.47), cil(0.315, 0.315, 0.07, '#a86a18', 0.12), placa(0.34, 0.72, 0.03, '#55584c', -0.68), placa(0.34, 0.03, 0.72, '#55584c', -0.68)], 32),
    arpao: lote([cil(0.07, 0.07, 2, '#777b7e'), cil(0.001, 0.17, 0.6, '#b6babd', 1.3, 6), placa(0.45, 0.05, 0.5, '#5d5248', 0.85), placa(0.45, 0.5, 0.05, '#5d5248', 0.85), cil(0.13, 0.13, 0.16, '#6e4a30', -0.95)], 16),
    mina: lote([
      pintada(new THREE.CylinderGeometry(0.95, 1.25, 0.34, 16), '#4a4c46'), pintada(new THREE.CylinderGeometry(0.55, 0.72, 0.2, 16).translate(0, 0.26, 0), '#66685f'),
      pintada(new THREE.CylinderGeometry(0.17, 0.2, 0.16, 10).translate(0, 0.43, 0), '#2a1210'),
      ...Array.from({ length: 6 }, (_, i) => pintada(new THREE.BoxGeometry(0.3, 0.2, 0.22).translate(1.14, -0.03, 0).rotateY(i * Math.PI / 3), '#2d2e2a')),
    ], 24),
  };
  const o = new THREE.Object3D(), eixo = new THREE.Vector3(1, 0, 0), dir = new THREE.Vector3();
  return {
    comecar() { for (const m of Object.values(lotes)) m.count = 0; },
    // aponta +x para (dx,dy,dz)
    por(tipo, x, y, z, dx = 1, dy = 0, dz = 0, giro = 0, escala = 1) {
      const m = lotes[tipo];
      if (m.count >= m.instanceMatrix.count) return;
      o.position.set(x, y, z);
      o.quaternion.setFromUnitVectors(eixo, dir.set(dx, dy, dz).normalize());
      if (giro) o.rotateX(giro);
      o.scale.setScalar(escala);
      o.updateMatrix();
      m.setMatrixAt(m.count++, o.matrix);
    },
    fim() { for (const m of Object.values(lotes)) if (m.count) m.instanceMatrix.needsUpdate = true; },
    limpar() { for (const m of Object.values(lotes)) m.count = 0; },
  };
}
