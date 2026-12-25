// Ferramentas do cenário: formas, lotes juntados por região, cópias instanciadas e os materiais próprios.
import { ruido } from '../../../nucleo/aleatorio.js';
import { THREE, METAL_COMUM, textura } from '../base.js';
import { mergeGeometries, mergeVertices } from '../../../vendor/three/BufferGeometryUtils.js';

export const liso = (t) => { const u = t < 0 ? 0 : t > 1 ? 1 : t; return u * u * (3 - 2 * u); };
export const prender = (v, a, b) => (v < a ? a : v > b ? b : v);
const REGIAO = 300;
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
export const matriz = (x, y, z, ry = 0, rx = 0, rz = 0, sx = 1, sy = sx, sz = sx) => M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(sx, sy, sz));
// rumo da pista como giro em y: o +x da forma aponta para a frente
export const rumo = (dx, dz) => -Math.atan2(dz, dx);

export function pintar(g, cor = '#ffffff', sombraEm = null) {
  const p = g.attributes.position, c = new THREE.Color(cor), a = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const s = sombraEm ? sombraEm(p.getX(i), p.getY(i), p.getZ(i)) : 1;
    a[i * 3] = c.r * s; a[i * 3 + 1] = c.g * s; a[i * 3 + 2] = c.b * s;
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
const soltar = (g) => (g.index ? g.toNonIndexed() : g);
// ruído em 3D barato, o bastante para amassar pedra e tronco
export const ruido3 = (x, y, z) => (ruido(x + y * 0.71, z - y * 0.37) + ruido(z * 1.13 + 31, y * 0.93 - x * 0.29)) / 2;
// desloca cada vértice por `f` e mistura normal lisa com facetada: pedra sem cara de massa de modelar
export function amassar(geo, f, faceta = 0.55) {
  geo.deleteAttribute('uv'); geo.deleteAttribute('normal');
  let g = mergeVertices(geo, 1e-3);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); f(V); p.setXYZ(i, V.x, V.y, V.z); }
  g.computeVertexNormals();
  const lisa = g.toNonIndexed(), dura = lisa.clone();
  dura.computeVertexNormals();
  const a = lisa.attributes.normal, b = dura.attributes.normal;
  for (let i = 0; i < a.count; i++) {
    V.fromBufferAttribute(a, i).lerp(S.fromBufferAttribute(b, i), faceta).normalize();
    a.setXYZ(i, V.x, V.y, V.z);
  }
  return lisa;
}
export function rocha(semente, detalhe = 1, { sx = 1, sy = 1, sz = 1, aspero = 0.7, cor = '#ffffff' } = {}) {
  const g = amassar(new THREE.IcosahedronGeometry(1, detalhe), (v) => {
    const r = 1 + (ruido3(v.x * 1.7 + semente, v.y * 1.7, v.z * 1.7) - 0.5) * 1.4 * aspero + (ruido3(v.x * 4 + semente, v.y * 4, v.z * 4) - 0.5) * 0.45 * aspero;
    v.multiplyScalar(r); v.x *= sx; v.y *= sy; v.z *= sz;
    if (v.y < -0.55 * sy) v.y = -0.55 * sy;
  });
  return pintar(g, cor, (x, y) => 0.55 + 0.45 * liso(y / sy + 0.6));
}

// ---------- materiais ----------
// projeção em três planos no mundo: serve a pedra solta, coluna e crista sem uv
export function materialRocha(tex, nor, { escala = 9, cor = '#ffffff', rugoso = 0.95, forca = 1.3, musgo = null } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rugoso, color: cor });
  const u = { tRocha: { value: textura(tex, { cor: true }) }, tRochaN: { value: textura(nor) }, tMusgo: { value: musgo ? textura(musgo, { cor: true }) : null } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo;\nvarying vec3 vNm;')
      .replace('#include <fog_vertex>', `#include <fog_vertex>
vec4 pm = vec4(transformed, 1.); vec3 nm = objectNormal;
#ifdef USE_INSTANCING
pm = instanceMatrix * pm; nm = mat3(instanceMatrix) * (nm / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz)));
#endif
vMundo = (modelMatrix * pm).xyz; vNm = normalize(mat3(modelMatrix) * nm);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D tRocha, tRochaN, tMusgo;
varying vec3 vMundo; varying vec3 vNm;`)
      .replace('#include <map_fragment>', `
vec3 pw = pow(abs(vNm), vec3(4.)); pw /= pw.x + pw.y + pw.z;
vec2 ux = vMundo.zy / ${escala.toFixed(1)}, uy = vMundo.xz / ${escala.toFixed(1)}, uz = vMundo.xy / ${escala.toFixed(1)};
vec3 tri = texture2D(tRocha, ux).rgb * pw.x + texture2D(tRocha, uy).rgb * pw.y + texture2D(tRocha, uz).rgb * pw.z;
vec3 media = textureLod(tRocha, ux, 12.).rgb;
vec3 grande = texture2D(tRocha, uz * 0.23 + ux.yx * 0.11).rgb;
tri *= 0.5 + 0.5 * grande / max(media, vec3(0.02));
${musgo ? 'tri = mix(tri, texture2D(tMusgo, uy * 1.7).rgb * vec3(0.5, 0.75, 0.3), smoothstep(0.45, 0.85, vNm.y + grande.g - media.g));' : ''}
diffuseColor.rgb *= tri;`)
      .replace('#include <normal_fragment_maps>', `
vec3 wn = normalize(vNm);
vec3 a = texture2D(tRochaN, ux).xyz * 2. - 1., b = texture2D(tRochaN, uz).xyz * 2. - 1., c = texture2D(tRochaN, uy).xyz * 2. - 1.;
wn = normalize(wn + (vec3(0., a.y, a.x) * pw.x + vec3(b.x, b.y, 0.) * pw.z + vec3(c.x, 0., -c.y) * pw.y) * ${forca.toFixed(2)});
normal = normalize(mat3(viewMatrix) * wn);`);
  };
  m.customProgramCacheKey = () => `rocha${escala}${forca}${!!musgo}`;
  return m;
}
export const materialLuz = () => new THREE.MeshBasicMaterial({ vertexColors: true });

let discoDe = null;
function disco() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 1, 32, 32, 32);
  g.addColorStop(0, '#fff'); g.addColorStop(0.18, '#aaa'); g.addColorStop(0.5, '#222'); g.addColorStop(1, '#000');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// ---------- sombra do sol ao longe ----------
// Textura da grade da pista: r = altura abaixo da qual o sol não chega, g = chão do pé. Serve a tudo que fica além da sombra
// dinâmica (pedra, poste, carcaça) sem gravar nada por vértice. `p.nx`×`p.nz`, meia precisão para filtrar no celular.
export function mapaSombra(p, dirSol) {
  const h = Math.hypot(dirSol.x, dirSol.z) || 1, ux = dirSol.x / h, uz = dirSol.z / h, sobe = dirSol.y / h;
  const a = new Uint16Array(p.nx * p.nz * 2), meia = THREE.DataUtils.toHalfFloat;
  for (let k = 0; k < p.nz; k++) for (let i = 0; i < p.nx; i++) {
    const x = p.x0 + i * 4, z = p.z0 + k * 4, c = k * p.nx + i;
    let teto = -100;
    for (let d = 5; d < 130; d *= 1.3) teto = Math.max(teto, p.chao(x + ux * d, z + uz * d) - sobe * d);
    // o chão é o do pé da parede: quem está encaixado no barranco mede a altura dali, não do topo dele
    let px = x, pz = z;
    for (let v = 0; v < 3; v++) {
      const b = p.parede(px, pz);
      if (b <= 0.5 || b > 30) break;
      const gx = p.parede(px + 4, pz) - p.parede(px - 4, pz), gz = p.parede(px, pz + 4) - p.parede(px, pz - 4), g = Math.hypot(gx, gz) || 1;
      px -= gx / g * b; pz -= gz / g * b;
    }
    a[c * 2] = meia(teto); a[c * 2 + 1] = meia(p.chao(px, pz));
  }
  const t = new THREE.DataTexture(a, p.nx, p.nz, THREE.RGFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return { textura: t, area: new THREE.Vector4(p.x0 - 2, p.z0 - 2, 1 / (p.nx * 4), 1 / (p.nz * 4)) };
}
// trechos de shader: `solDoMapa(mundo)` devolve 0 (sombra) a 1 (sol), `chaoDoMapa(mundo)` a altura do chão no pé da parede
export const GLSL_SOMBRA = `
uniform sampler2D tSombra; uniform vec4 uArea;
vec2 noMapa(vec3 m) { return texture2D(tSombra, (m.xz - uArea.xy) * uArea.zw).rg; }
float solDoMapa(vec3 m) { return smoothstep(-0.8, 2.6, m.y - noMapa(m).r); }
float chaoDoMapa(vec3 m) { return noMapa(m).g; }`;
// acrescenta a qualquer MeshStandardMaterial (instanciado, em lote ou solto): tira a luz direta de quem está na sombra
export function comSombra(m, mapa, nome = '') {
  const antes = m.onBeforeCompile, chave = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    antes.call(m, s, r);
    s.uniforms.tSombra = { value: mapa.textura }; s.uniforms.uArea = { value: mapa.area };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNoSol;')
      .replace('#include <fog_vertex>', `#include <fog_vertex>
{ vec4 ms = vec4(transformed, 1.);
#ifdef USE_BATCHING
ms = batchingMatrix * ms;
#endif
#ifdef USE_INSTANCING
ms = instanceMatrix * ms;
#endif
vNoSol = (modelMatrix * ms).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vNoSol;${GLSL_SOMBRA}`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{ float aoSol = solDoMapa(vNoSol); reflectedLight.directDiffuse *= aoSol; reflectedLight.directSpecular *= aoSol; }');
  };
  m.customProgramCacheKey = () => `${chave}|sombra${nome}`;
  return m;
}

// ---------- o conjunto ----------
// tudo o que o cenário cria passa por aqui: é o que garante que `remover` não deixa nada para trás
export function criarOficina(cena) {
  const grupo = new THREE.Group(), meus = new Set(), lotes = new Map(), copias = new Map(), luzes = new Map(), brilhos = new Map(), malhas = [], acervos = [];
  const dono = (x) => (meus.add(x), x);
  discoDe = dono(disco());
  const metal = METAL_COMUM();
  function guardar(o, { sombra = false, recebe = true, detalhe = 0, alcance = 0, ordem = 0, ralo = false } = {}) {
    o.castShadow = sombra; o.receiveShadow = recebe; o.renderOrder = ordem;
    o.userData = { detalhe, alcance, ralo };
    o.matrixAutoUpdate = false;
    if (o.isBatchedMesh) { o.computeBoundingSphere(); o.userData.bola = o.boundingSphere; }
    else if (o.isInstancedMesh) { o.computeBoundingSphere(); o.userData.total = o.count; o.userData.bola = o.boundingSphere; }
    else { o.geometry.computeBoundingSphere(); o.userData.bola = o.geometry.boundingSphere; }
    grupo.add(o); malhas.push(o);
    return o;
  }
  const chave = (x, z, r = REGIAO) => `${Math.floor(x / r)},${Math.floor(z / r)}`;
  return {
    grupo, metal, dono, guardar, malhas,
    // forma já posta no mundo; as do mesmo material e da mesma região viram um desenho só
    lote(material, geo, x, z, op = {}) {
      const k = `${material.id}|${chave(x, z, op.regiao)}|${op.sombra ? 1 : 0}|${op.detalhe ?? 0}|${op.alcance ?? 0}`;
      if (!lotes.has(k)) lotes.set(k, { material, op, l: [] });
      lotes.get(k).l.push(geo);
    },
    // cópia de uma forma: `o` = {x,y,z,ry,rx,rz,s,sx,sy,sz,cor}
    copia(nome, geo, material, o, op = {}) {
      dono(geo);
      const k = `${nome}|${chave(o.x, o.z, op.regiao)}`;
      if (!copias.has(k)) copias.set(k, { geo, material, op, l: [] });
      const c = copias.get(k);
      c.l.push(o);
      return [c, c.l.length - 1];
    },
    // Muitas formas diferentes num material só (um atlas): um desenho por região, corte por cópia e nível de detalhe
    // pela distância. `formas` = {nome: [perto, meio, longe]}, indexadas e com os mesmos atributos; ficam do acervo.
    // por(nome, matriz, cor, {ate: [d0, d1], some: distância em que desaparece, ralo: metade no nível 0})
    acervo(material, formas, op = {}) {
      const itens = new Map();
      for (const l of Object.values(formas)) for (const g of l) dono(g);
      acervos.push({ material, formas, op, itens });
      return {
        por(nome, m, cor, { ate = [50, 140], some = 1e9, ralo = false } = {}) {
          const e = m.elements, k = chave(e[12], e[14], op.regiao ?? 320);
          if (!itens.has(k)) itens.set(k, []);
          const g = formas[nome][0];
          if (!g.boundingSphere) g.computeBoundingSphere();
          const l = itens.get(k);
          l.push({ nome, m: m.clone(), cor: cor && new THREE.Color().copy(cor), x: e[12], z: e[14], raio: g.boundingSphere.radius * m.getMaxScaleOnAxis() * 0.8, d0: ate[0], d1: ate[1], some, ralo: ralo && l.length % 2 === 1 });
        },
      };
    },
    // halo aditivo de lâmpada, faísca ou brasa
    halo(x, y, z, cor, tam, grupoDe = '') {
      const k = `${tam}|${grupoDe}|${chave(x, z, 640)}`;
      if (!luzes.has(k)) luzes.set(k, { tam, grupoDe, p: [], c: [] });
      const l = luzes.get(k);
      C.set(cor); l.p.push(x, y, z); l.c.push(C.r, C.g, C.b);
    },
    fechar() {
      for (const { material, op, l } of lotes.values()) {
        const soltas = l.map(soltar);
        const g = mergeGeometries(soltas);
        for (const a of new Set([...l, ...soltas])) a.dispose();
        guardar(new THREE.Mesh(dono(g), material), op);
      }
      for (const c of copias.values()) {
        const m = new THREE.InstancedMesh(c.geo, c.material, c.l.length);
        // ordem embaralhada: o nível baixo desenha só a primeira metade
        const ordem = c.l.map((_, i) => i).sort((a, b) => ((a * 7919) % 101) - ((b * 7919) % 101));
        ordem.forEach((de, i) => {
          const o = c.l[de], s = o.s ?? 1;
          m.setMatrixAt(i, matriz(o.x, o.y, o.z, o.ry, o.rx, o.rz, o.sx ?? s, o.sy ?? s, o.sz ?? s));
          if (o.cor) m.setColorAt(i, C.set(o.cor));
          o.i = i;
        });
        c.malha = guardar(dono(m), c.op);
      }
      for (const { material, formas, op, itens } of acervos) for (const l of itens.values()) {
        const usadas = [...new Set(l.map((o) => o.nome))].flatMap((n) => formas[n]);
        const soma = (f) => usadas.reduce((t, g) => t + f(g), 0);
        const m = new THREE.BatchedMesh(l.length, soma((g) => g.attributes.position.count), soma((g) => g.index.count), material);
        const ids = new Map();
        for (const o of l) {
          if (!ids.has(o.nome)) ids.set(o.nome, formas[o.nome].map((g) => m.addGeometry(g)));
          o.ids = ids.get(o.nome); o.n = 2; o.visto = true;
          o.i = m.addInstance(o.ids[2]);
          m.setMatrixAt(o.i, o.m);
          if (o.cor) m.setColorAt(o.i, o.cor);
          delete o.m; delete o.cor;
        }
        guardar(dono(m), op);
        m.userData.itens = l;
      }
      for (const l of luzes.values()) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(l.p, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(l.c, 3));
        if (!brilhos.has(l.tam)) brilhos.set(l.tam, dono(new THREE.PointsMaterial({ map: discoDe, size: l.tam, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })));
        const pontos = guardar(new THREE.Points(dono(g), brilhos.get(l.tam)), { recebe: false, ordem: 3 });
        pontos.userData.pisca = l.grupoDe;
      }
      cena.add(grupo);
    },
    // esconde o que está além da névoa e, no nível baixo, o enfeite
    ver(c, vista, nivel) {
      const curto = nivel ? 1 : 0.7;
      for (const o of malhas) {
        const e = o.userData.bola, d = o.userData.detalhe;
        const longe = Math.hypot(e.center.x - c.x, e.center.z - c.z) - e.radius;
        o.visible = longe < (o.userData.alcance || vista) * curto && !(d > nivel);
        if (o.isInstancedMesh && o.userData.ralo) o.count = nivel ? o.userData.total : Math.ceil(o.userData.total / 2);
        if (!o.isBatchedMesh || !o.visible) continue;
        const perto = nivel === 2 ? 1.6 : 1;
        for (const i of o.userData.itens) {
          const h = Math.hypot(i.x - c.x, i.z - c.z) - i.raio;
          const visto = h < i.some * curto && !(i.ralo && !nivel);
          if (visto !== i.visto) o.setVisibleAt(i.i, (i.visto = visto));
          if (!visto) continue;
          const n = Math.min(2, (h < i.d0 * perto ? 0 : h < i.d1 * perto ? 1 : 2) + (nivel ? 0 : 1));
          if (n !== i.n) o.setGeometryIdAt(i.i, i.ids[(i.n = n)]);
        }
      }
    },
    remover() {
      cena.remove(grupo);
      for (const o of malhas) if (o.isInstancedMesh) o.dispose();
      acervos.length = 0;
      for (const x of meus) x.dispose();
      meus.clear(); malhas.length = 0; grupo.clear();
    },
  };
}

// ---------- espalhar ----------
// percorre as duas beiras de todas as pistas; `d` metros além da borda, só onde sobra `folga` até qualquer pista
export function aoLongo(p, sorte, passo, [de, ate], folga, fn, fitas = null) {
  p.fitas.forEach((f, k) => {
    if (fitas && !fitas.includes(k)) return;
    for (let m = sorte() * passo; m < f.comprimento; m += passo * (0.6 + sorte() * 0.8)) for (const lado of [-1, 1]) {
      const meia = p.ponto(k, m).larga, d = de + sorte() * (ate - de);
      const q = p.ponto(k, m + (sorte() - 0.5) * passo * 0.7, lado * (meia + d));
      if (p.parede(q.x, q.z) >= folga) fn(q, lado, k, m, d);
    }
  });
}
// coisa comprida ao longo de (dx, dz): o centro e as duas pontas fora de todas as pistas
export const cabe = (p, q, dx, dz, meio, folga = 1.2) => [-1, -0.5, 0, 0.5, 1].every((t) => p.parede(q.x + dx * meio * t, q.z + dz * meio * t) >= folga);
// cartões com um pedaço do atlas de folhas: retângulo em pixels de 1024
export function cartao(larg, alt, [x0, y0, x1, y1], { dobras = 1, curva = 0 } = {}) {
  const g = new THREE.PlaneGeometry(larg, alt, 1, dobras).translate(0, alt / 2, 0);
  const uv = g.attributes.uv, p = g.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (x0 + uv.getX(i) * (x1 - x0)) / 1024, 1 - (y1 - uv.getY(i) * (y1 - y0)) / 1024);
  if (curva) for (let i = 0; i < p.count; i++) { const t = p.getY(i) / alt; p.setZ(i, p.getZ(i) + curva * t * t * alt); p.setY(i, p.getY(i) * (1 - 0.35 * curva * t)); }
  return g.toNonIndexed();
}
// folhagem: recorte pelo mapa de alfa, iluminada como se a normal apontasse para cima, com vento leve
export function materialFolha(uT, cor = '#ffffff', { luz = 0.12, vento = 0.12 } = {}) {
  const m = new THREE.MeshStandardMaterial({
    map: textura('floresta/folhas_d', { cor: true }), alphaMap: textura('floresta/folhas_a'), color: cor, alphaTest: 0.28,
    side: THREE.DoubleSide, roughness: 0.85, vertexColors: true, emissive: cor, emissiveIntensity: luz,
  });
  m.emissiveMap = m.map;
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = uT;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
float fase = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.53;
transformed.x += sin(uT * 1.7 + fase + position.y * 0.6) * ${vento.toFixed(2)} * uv.y;
#endif`);
    // o verso não escurece: folha deixa a luz passar
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n#ifdef DOUBLE_SIDED\nnormal *= faceDirection;\n#endif');
  };
  m.customProgramCacheKey = () => `folha${vento}`;
  return m;
}
