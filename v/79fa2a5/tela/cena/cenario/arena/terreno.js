// O chão da ilha, a montanha por fora e o teto dos túneis: pedaços de 64 m com três níveis de detalhe, num desenho só.
// Perto, a malha tem o passo da colisão (4 m), então o que se vê é onde se bate.
import { ruido } from '../../../../nucleo/aleatorio.js';
import { CELA } from '../../../../nucleo/pista.js';
import { THREE, Tinta } from '../../base.js';
import { prender } from '../comum.js';
import { texturaRuido } from '../terreno.js';
import { lotear, item } from './formas.js';

const PEDACO = 16; // celas
const doSegmento = (x, z, ax, az, bx, bz) => {
  const dx = bx - ax, dz = bz - az, t = prender(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(ax + dx * t - x, az + dz * t - z);
};

// trilhas de terra batida ligando os marcos: ajudam a achar o caminho
const TRILHAS = [
  [[0, 0], [-40, -30], [-90, -100], [-90, -130]], [[0, 0], [70, -70], [130, -105], [150, -140]],
  [[0, 0], [20, 90], [50, 175], [70, 250]], [[0, 0], [110, 40], [200, 10], [240, 5]],
  [[0, 0], [-90, 20], [-190, 10], [-262, 5]], [[-90, 20], [-130, 100], [-165, 160]],
];

// onde é areia, terra e cinza: vira textura na resolução da grade e o sombreador recorta com borda de pincel
function mapaZonas(p) {
  const { vulcao } = p.dados, a = new Uint8Array(p.nx * p.nz * 4);
  for (let k = 0; k < p.nz; k++) for (let i = 0; i < p.nx; i++) {
    const c = k * p.nx + i, x = p.x0 + i * CELA, z = p.z0 + k * CELA, y = p.altura[c];
    let trilha = 99;
    for (const t of TRILHAS) for (let j = 1; j < t.length; j++) trilha = Math.min(trilha, doSegmento(x + (ruido(z / 17, x / 17) - 0.5) * 12, z + (ruido(x / 17 + 9, z / 17) - 0.5) * 12, ...t[j - 1], ...t[j]));
    const areia = prender((3.6 - y) / 2.4, 0, 1);
    const terra = Math.max(prender((ruido(x / 38 + 5, z / 38 + 11) - 0.62) * 7 + 0.5, 0, 1), prender(1.25 - trilha / 9, 0, 1), x < -110 && z > 80 ? prender((100 - Math.hypot(x + 190, z - 150)) / 20, 0, 1) : 0);
    const cinza = prender((vulcao.raio * 1.08 - Math.hypot(x - vulcao.x, z - vulcao.z)) / 30 + (ruido(x / 29, z / 29) - 0.5) * 1.4, 0, 1);
    a.set([areia * 255, terra * 255, cinza * 255, prender((ruido(x / 60 + 40, z / 60) - 0.45) * 5 + 0.5, 0, 1) * 255], c * 4);
  }
  const t = new THREE.DataTexture(a, p.nx, p.nz);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

// ladrilho sem emenda de pinceladas e tufos, em cinza: dá grão de perto sem tingir
function pinceladas() {
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n;
  const x = c.getContext('2d');
  x.fillStyle = 'rgb(128,128,128)'; x.fillRect(0, 0, n, n);
  let s = 7;
  const sorte = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const risco = (cor, grosso, pts) => {
    for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) {
      x.strokeStyle = cor; x.lineWidth = grosso; x.lineCap = 'round'; x.beginPath();
      pts.forEach(([a, b], i) => (i ? x.lineTo(a + dx, b + dy) : x.moveTo(a + dx, b + dy)));
      x.stroke();
    }
  };
  for (let i = 0; i < 70; i++) { const a = sorte() * n, b = sorte() * n, t = 4 + sorte() * 8; risco(sorte() < 0.55 ? 'rgb(62,62,62)' : 'rgb(178,178,178)', 2.5, [[a - t * 0.6, b - t], [a, b], [a + t * 0.3, b - t * 1.3]]); }
  for (let i = 0; i < 90; i++) { const a = sorte() * n, b = sorte() * n; risco(sorte() < 0.5 ? 'rgb(96,96,96)' : 'rgb(160,160,160)', 3 + sorte() * 4, [[a, b], [a + sorte() * 3, b + 1]]); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}

function material(of, p, uRuido) {
  const m = of.dono(new Tinta({ vertexColors: true }));
  const u = {
    tRuido: uRuido, tZonas: { value: of.dono(mapaZonas(p)) }, tGrao: { value: of.dono(pinceladas()) },
    uArea: { value: new THREE.Vector4(p.x0 - CELA / 2, p.z0 - CELA / 2, 1 / (p.nx * CELA), 1 / (p.nz * CELA)) },
  };
  const cor = (h) => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)})`; };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float rocha; varying float vRocha; varying vec3 vMundo;')
      .replace('#include <fog_vertex>', `#include <fog_vertex>
vec4 pm = vec4(transformed, 1.);
#ifdef USE_BATCHING
pm = batchingMatrix * pm;
#endif
vMundo = pm.xyz; vRocha = rocha;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tRuido, tZonas, tGrao; uniform vec4 uArea; varying float vRocha; varying vec3 vMundo;')
      .replace('#include <color_fragment>', `
vec4 n = texture2D(tRuido, vMundo.xz / 97.);
vec4 zona = texture2D(tZonas, (vMundo.xz - uArea.xy) * uArea.zw);
float jit = (n.b - 0.5) * 1.1;
float pedra = step(0.5, vRocha + jit * 0.5);
float grao = texture2D(tGrao, mix(vMundo.xz, vec2(vMundo.x + vMundo.z, vMundo.y * 1.6), pedra) / 17.).r;
vec3 c = mix(${cor('#63b52c')}, ${cor('#93cc30')}, step(0.5, zona.a + jit));
c = mix(c, ${cor('#3f9a34')}, step(0.66, n.a));
// cada mancha com a beira escurecida, como recorte a nanquim
float terra = zona.g + jit * 0.6, areia = zona.r + jit * 0.5, cinza = zona.b + jit * 0.5;
c = mix(c, ${cor('#c98940')}, step(0.5, terra));
c = mix(c, ${cor('#ffd873')}, step(0.5, areia));
c = mix(c, mix(${cor('#9a808c')}, ${cor('#76606e')}, step(0.55, n.a)), step(0.5, cinza));
float beira = min(min(abs(terra - 0.5), abs(areia - 0.5)), abs(cinza - 0.5));
c *= 1. - 0.38 * (1. - smoothstep(0.02, 0.07, beira));
// rocha: a cor do vértice em camadas
float camada = fract((vMundo.y + n.b * 7.) / 9.);
vec3 r = vColor.rgb * (camada < 0.12 ? 0.5 : camada < 0.55 ? 0.86 : 1.08);
diffuseColor.rgb = mix(c, r, pedra) * (0.55 + 0.9 * grao);`);
  };
  m.customProgramCacheKey = () => 'ilha-chao';
  return m;
}

export function criarChao(ctx) {
  const { of, p } = ctx, { vulcao } = p.dados;
  ctx.uRuido = { value: of.dono(texturaRuido()) };
  const mat = material(of, p, ctx.uRuido);
  const idx = (i, k) => prender(k, 0, p.nz - 1) * p.nx + prender(i, 0, p.nx - 1);
  const coberto = (c) => p.tetos[c] < 999, naMontanha = (c) => p.monte[c] > -900;
  // vala: o começo do túnel, a céu aberto
  const vala = (c) => naMontanha(c) && !coberto(c) && p.borda[c] <= 0;
  // por fora da montanha
  const fora = (i, k) => { const c = idx(i, k); return Math.max(p.altura[c], p.monte[c], coberto(c) ? p.tetos[c] + 3 : -99); };
  const teto = (i, k) => {
    const c = idx(i, k);
    if (coberto(c)) return p.tetos[c] + 0.3;
    let s = 0, n = 0;
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const v = idx(i + a, k + b); if (coberto(v)) { s += p.tetos[v]; n++; } }
    return n ? s / n : p.altura[c] + 14;
  };
  const C = new THREE.Color(), ROXO = [new THREE.Color('#8a5c9e'), new THREE.Color('#a86a72')], NEVE = new THREE.Color('#f4fbff'), MATO = new THREE.Color('#5fae38'), DENTRO = new THREE.Color('#5a3f78');
  const VULC = ['#8a4a3c', '#6e3440', '#4e2a44'].map((h) => new THREE.Color(h)), BOCA = new THREE.Color('#e0561c'), PEDRA = new THREE.Color('#8b7a86');
  function corDe(c, x, y, z, ny, tipo) {
    const dv = Math.hypot(x - vulcao.x, z - vulcao.z);
    if (tipo === 'teto') return [C.copy(DENTRO).multiplyScalar(0.55 + 0.5 * ruido(x / 9, z / 9)), 1];
    if (naMontanha(c) || p.borda[c] > 0.5 && Math.hypot(x, z) < p.dados.mar.fim - 30) {
      if (coberto(c) && tipo === 'chao') return [C.copy(DENTRO), 1];
      if (y > 66 + ruido(x / 11, z / 11) * 12) return [NEVE, 1];
      if (ny > 0.83 && y > 12) return [MATO, 1];
      return [ROXO[ruido(x / 33, z / 33) > 0.52 ? 1 : 0], 1];
    }
    if (dv < vulcao.raio * 0.9) {
      const t = 1 - dv / vulcao.raio;
      if (dv < vulcao.boca + 9) return [BOCA, 1];
      return [VULC[prender(Math.floor(t * 4 + ruido(x / 19, z / 19) * 1.4 - 0.5), 0, 2)], t > 0.16 + ruido(x / 23, z / 23) * 0.2 ? 1 : 0];
    }
    return [PEDRA, ny < 0.8 && y > 1 ? 1 : 0];
  }

  // uma folha do pedaço: `alt` dá a altura no ponto da grade, `vale` se o quadrado existe
  function folha(i0, k0, passo, alt, vale, tipo, P, N, K, R, ind, centro) {
    const n = PEDACO / passo, mapa = new Int32Array((n + 1) * (n + 1)).fill(-1);
    const por = (i, k, y, nx, ny, nz) => {
      const x = p.x0 + i * CELA, z = p.z0 + k * CELA, [cor, r] = corDe(idx(i, k), x, y, z, ny, tipo);
      P.push(x - centro[0], y, z - centro[1]); N.push(nx, ny, nz); K.push(cor.r, cor.g, cor.b); R.push(r);
      return P.length / 3 - 1;
    };
    const v = (a, b) => {
      const chave = b * (n + 1) + a;
      if (mapa[chave] >= 0) return mapa[chave];
      const i = i0 + a * passo, k = k0 + b * passo, y = alt(i, k);
      let nx = alt(i - passo, k) - alt(i + passo, k), ny = 2 * passo * CELA, nz = alt(i, k - passo) - alt(i, k + passo);
      const h = Math.hypot(nx, ny, nz); nx /= h; ny /= h; nz /= h;
      if (tipo === 'teto') { nx = -nx; ny = -ny; nz = -nz; }
      return (mapa[chave] = por(i, k, y, nx, ny, nz));
    };
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
      if (!vale(i0 + a * passo, k0 + b * passo, passo)) continue;
      const q = [v(a, b), v(a, b + 1), v(a + 1, b), v(a + 1, b + 1)];
      if (tipo === 'teto') ind.push(q[0], q[2], q[1], q[2], q[3], q[1]); else ind.push(q[0], q[1], q[2], q[2], q[1], q[3]);
      // saia na divisa do pedaço, para níveis diferentes não abrirem fresta
      if (tipo === 'chao') for (const [naBorda, s, t] of [[a === 0, 0, 1], [a === n - 1, 3, 2], [b === 0, 2, 0], [b === n - 1, 1, 3]]) {
        if (!naBorda) continue;
        const [d, e] = [q[s], q[t]].map((o) => { const j = P.length / 3; P.push(P[o * 3], P[o * 3 + 1] - passo * 1.6, P[o * 3 + 2]); N.push(N[o * 3], N[o * 3 + 1], N[o * 3 + 2]); K.push(K[o * 3], K[o * 3 + 1], K[o * 3 + 2]); R.push(R[o]); return j; });
        ind.push(q[s], d, q[t], q[t], d, e);
      }
    }
  }
  const cantos = (i, k, s) => [idx(i, k), idx(i + s, k), idx(i, k + s), idx(i + s, k + s)];
  // embaixo da casca da montanha o chão não se vê
  const temChao = (i, k, s) => {
    const q = cantos(i, k, s);
    if (q.every((c) => p.altura[c] < -1.2)) return false;
    return !q.every((c) => naMontanha(c) && !coberto(c) && p.borda[c] > 0.5);
  };
  const temCasca = (i, k, s) => { const q = cantos(i, k, s); return q.every(naMontanha) && !q.some(vala); };
  const temTeto = (i, k, s) => { const q = cantos(i, k, s); return q.some(coberto) && !q.some(vala); };

  // a fachada: fecha o vão entre o teto (ou o chão) e a casca em toda beira dela, inclusive nas bocas
  function fachada(i0, k0, P, N, K, R, ind, centro) {
    for (let k = k0; k < k0 + PEDACO; k++) for (let i = i0; i < i0 + PEDACO; i++) {
      if (!temCasca(i, k, 1)) continue;
      for (const [a, b, c, d, vi, vk] of [[0, 0, 1, 0, 0, -1], [1, 1, 0, 1, 0, 1], [0, 1, 0, 0, -1, 0], [1, 0, 1, 1, 1, 0]]) {
        if (temCasca(i + vi, k + vk, 1)) continue;
        const pontas = [[i + a, k + b], [i + c, k + d]];
        const vao = pontas.every(([x, z]) => coberto(idx(x, z)));
        const pes = pontas.map(([x, z]) => (vao ? p.tetos[idx(x, z)] : p.altura[idx(x, z)] - 1));
        const topos = pontas.map(([x, z]) => fora(x, z));
        if (topos[0] - pes[0] < 1.5 && topos[1] - pes[1] < 1.5) continue;
        const j = P.length / 3;
        pontas.forEach(([x, z], n) => {
          for (const y of [pes[n], topos[n]]) {
            const wx = p.x0 + x * CELA, wz = p.z0 + z * CELA, [cor] = corDe(idx(x, z), wx, y, wz, 0, 'casca');
            P.push(wx - centro[0], y, wz - centro[1]); N.push(vi, 0, vk); K.push(cor.r, cor.g, cor.b); R.push(1);
          }
        });
        ind.push(j, j + 2, j + 1, j + 2, j + 3, j + 1, j, j + 1, j + 2, j + 2, j + 1, j + 3);
      }
    }
  }

  const itens = [];
  for (let k0 = 0; k0 < p.nz - 1; k0 += PEDACO) for (let i0 = 0; i0 < p.nx - 1; i0 += PEDACO) {
    const centro = [p.x0 + (i0 + PEDACO / 2) * CELA, p.z0 + (k0 + PEDACO / 2) * CELA];
    // na montanha a casca e a fachada têm de casar quadrado a quadrado: fica sempre no passo fino
    let serra = false;
    for (let k = k0; k < k0 + PEDACO && !serra; k += 2) for (let i = i0; i < i0 + PEDACO; i += 2) if (naMontanha(idx(i, k))) { serra = true; break; }
    // o cone do vulcão não pode engordar de longe, senão engole os escorridos
    const cone = Math.hypot(centro[0] - vulcao.x, centro[1] - vulcao.z) < vulcao.raio;
    const formas = (serra ? [1] : cone ? [1, 2] : [1, 2, 4]).map((passo) => {
      const P = [], N = [], K = [], R = [], ind = [];
      folha(i0, k0, passo, (i, k) => p.altura[idx(i, k)], temChao, 'chao', P, N, K, R, ind, centro);
      folha(i0, k0, passo, fora, temCasca, 'casca', P, N, K, R, ind, centro);
      folha(i0, k0, passo, teto, temTeto, 'teto', P, N, K, R, ind, centro);
      fachada(i0, k0, P, N, K, R, ind, centro);
      if (!ind.length) return null;
      const g = new THREE.BufferGeometry();
      for (const [nome, a, t] of [['position', P, 3], ['normal', N, 3], ['color', K, 3], ['rocha', R, 1]]) g.setAttribute(nome, new THREE.Float32BufferAttribute(a, t));
      g.setIndex(ind);
      return g;
    });
    if (formas.every(Boolean)) itens.push(item(formas, centro[0], 0, centro[1], { ate: [40, 150] }));
  }
  // a distância do nível de detalhe é até a beira do pedaço
  for (const o of itens) o.raio = PEDACO * CELA * 0.6;
  lotear(of, mat, itens, { alcance: 2000 });
  return { solo: (x, z) => p.chao(x, z), focos: [] };
}
