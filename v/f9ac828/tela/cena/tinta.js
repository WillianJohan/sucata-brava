// A cara de desenho animado: cor lisa e sombra em três tons, sem mapa de sombra nem reflexo. Vale para todo material Lambert,
// porque troca o trecho de shader dele. `liso` tira os tons: chão e paredão ficam em gradiente suave.
import * as THREE from '../../vendor/three/three.module.js';
import { mergeVertices } from '../../vendor/three/BufferGeometryUtils.js';

const C = THREE.ShaderChunk;
C.lights_lambert_pars_fragment = C.lights_lambert_pars_fragment.replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', `
  float dotNL = dot(geometryNormal, directLight.direction);
#ifdef LISO
  dotNL = saturate(dotNL);
#else
  dotNL = 0.36 + smoothstep(-0.36, -0.3, dotNL) * 0.3 + smoothstep(0.3, 0.36, dotNL) * 0.34;
#endif`);
// cor forte demais clareia sem perder o matiz: fogo continua laranja
C.opaque_fragment += '\n{ float topo = max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b)); if (topo > 1.) gl_FragColor.rgb = min(gl_FragColor.rgb / topo + min(0.35, (topo - 1.) * 0.06), 1.); }';

export class Tinta extends THREE.MeshLambertMaterial {
  constructor({ liso = false, ...o } = {}) {
    super(o);
    if (liso) this.defines = { ...this.defines, LISO: '' };
  }
}

// ---------- contorno ----------
// Traço em volta de uma forma: a mesma forma, estufada e vista pelo avesso. Fica nítido em qualquer resolução.
export const TRACO = '#24161a';
const cascas = new WeakMap(), tracos = new Map();
export function casca(geometria) {
  if (cascas.has(geometria)) return cascas.get(geometria);
  const so = new THREE.BufferGeometry().setAttribute('position', geometria.attributes.position.clone());
  if (geometria.index) so.setIndex(geometria.index.clone());
  const g = mergeVertices(so, 1e-3);
  g.computeVertexNormals();
  cascas.set(geometria, g);
  geometria.addEventListener('dispose', () => g.dispose());
  return g;
}
// quem entra na forma veria o avesso inteiro, tapando a tela: a menos de `d` metros da câmera não há traço
const semPerto = (d) => `if (gl_FragCoord.w > ${(1 / d).toFixed(4)}) discard;`;
export function materialTraco(grosso = 0.08, cor = TRACO) {
  const id = `traco${grosso}${cor}`;
  if (!tracos.has(id)) {
    const m = new THREE.MeshBasicMaterial({ color: cor, side: THREE.BackSide });
    m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal) * ${grosso.toFixed(3)};`); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', semPerto(10)); };
    m.customProgramCacheKey = () => id;
    tracos.set(id, m);
  }
  return tracos.get(id);
}

// Forma que se mexe no sombreador (nave, bicho): o traço usa os mesmos atributos, só com a posição já estufada.
// `p`: triângulos soltos [x, y, z...]; os cantos que se tocam andam juntos, para o traço não abrir fresta
export function estufar(p, grosso, ate = p.length / 3) {
  const cantos = new Map(), de = new Array(ate), r = new Float32Array(p);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < ate; i += 3) {
    a.fromArray(p, i * 3); b.fromArray(p, i * 3 + 3).sub(a); c.fromArray(p, i * 3 + 6).sub(a);
    const n = b.cross(c).normalize();
    for (let k = i; k < i + 3; k++) {
      const id = `${Math.round(p[k * 3] * 500)},${Math.round(p[k * 3 + 1] * 500)},${Math.round(p[k * 3 + 2] * 500)}`;
      if (!cantos.has(id)) cantos.set(id, { faces: [], soma: new THREE.Vector3() });
      const o = (de[k] = cantos.get(id));
      // cada lado conta uma vez, por mais triângulos que tenha
      if (!o.faces.some((f) => f.dot(n) > 0.98)) { o.faces.push(n.clone()); o.soma.add(n); }
    }
  }
  for (const o of cantos.values()) o.soma.normalize().multiplyScalar(grosso);
  for (let k = 0; k < ate; k++) { r[k * 3] += de[k].soma.x; r[k * 3 + 1] += de[k].soma.y; r[k * 3 + 2] += de[k].soma.z; }
  return r;
}
export function geometriaTraco(g, grosso) {
  const t = new THREE.BufferGeometry();
  for (const [nome, a] of Object.entries(g.attributes)) t.setAttribute(nome, a);
  t.setAttribute('position', new THREE.BufferAttribute(estufar(g.attributes.position.array, grosso), 3));
  t.boundingSphere = g.boundingSphere;
  return t;
}
// o mesmo material, visto pelo avesso e numa cor só
export function virarTraco(m, perto = 4, cor = TRACO) {
  const antes = m.onBeforeCompile, chave = m.customProgramCacheKey(), c = new THREE.Color(cor);
  m.side = THREE.BackSide;
  m.onBeforeCompile = (s, r) => {
    antes.call(m, s, r);
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `${semPerto(perto)}
gl_FragColor = vec4(${c.toArray().map((v) => v.toFixed(4)).join(', ')}, 1.);`);
  };
  m.customProgramCacheKey = () => `${chave}|traco${perto}`;
  return m;
}
