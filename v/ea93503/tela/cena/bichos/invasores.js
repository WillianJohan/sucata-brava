// Os Invasores: latas de fliperama em blocos, três tipos (um por fileira) com duas poses, e a nave-mãe, uma geladeira voadora.
import { THREE, Tinta } from '../base.js';
import { geometriaTraco, virarTraco } from '../tinta.js';

// desenho de cada pose: '#' corpo, '+' corpo em relevo, 'o' olho, 'x' dente
const TIPOS = [
  { // latinha de anel, de perninhas
    cor: '#19e06a', claro: '#b4ff3a', poses: [[
      '....##.....', '...#..#....', '.#########.', '.+++++++++.', '##oo###oo##', '##oo###oo##', '.##x#x#x##.', '.#########.', '..#.....#..', '.##.....##.'], [
      '.....##....', '....#..#...', '.#########.', '#+++++++++#', '#.oo###oo.#', '#.oo###oo.#', '.##x#x#x##.', '.#########.', '...#...#...', '...##..##..']] },
  { // tomada ciclope, de dois pinos
    cor: '#ff2d95', claro: '#ff9ad2', poses: [[
      '..#.....#..', '..#.....#..', '.#########.', '###+++++###', '###+ooo+###', '.##+ooo+##.', '.###+++###.', '..#x#x#x#..', '.#..#.#..#.', '#...#.#...#'], [
      '.#.......#.', '..#.....#..', '.#########.', '.##+++++##.', '###+ooo+###', '###+ooo+###', '####+++####', '..#x#x#x#..', '..#.#.#.#..', '..#.#.#.#..']] },
  { // tampinha de chifre
    cor: '#ffb800', claro: '#fff04a', poses: [[
      '#.........#', '##..#.#..##', '.#########.', '..+++++++..', '#oo+++++oo#', '#oo#####oo#', '###########', '#.x.x.x.x.#', '#..#...#..#'], [
      '.#.......#.', '.##.#.#.##.', '.#########.', '#.+++++++.#', '#oo+++++oo#', '.oo#####oo.', '.#########.', '..x.x.x.x..', '..#.....#..']] },
];
const VOXEL = 0.57;

// só as faces que aparecem: `cheio(x, y, z)` devolve null ou {cor, brilho, olho, luz}
function voxels(nx, ny, nz, cheio, tam) {
  const pos = [], nor = [], cor = [], extra = [], C = new THREE.Color();
  const FACES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  for (let x = 0; x < nx; x++) for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) {
    const c = cheio(x, y, z);
    if (!c) continue;
    C.set(c.cor);
    for (const n of FACES) {
      if (cheio(x + n[0], y + n[1], z + n[2])) continue;
      const e = n[0] ? 0 : n[1] ? 1 : 2, a = (e + 1) % 3, b = (e + 2) % 3, s = n[e];
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
        const p = [x, y, z];
        p[e] += s / 2; p[a] += i / 2; p[b] += (s > 0 ? j : -j) / 2;
        pos.push((p[0] - (nx - 1) / 2) * tam, (p[1] - (ny - 1) / 2) * tam, (p[2] - (nz - 1) / 2) * tam);
        nor.push(...n); cor.push(C.r, C.g, C.b);
        // altura em relação ao meio do olho (para piscar), brilho e número da lâmpada
        extra.push(c.olho === undefined ? 0 : (p[1] - c.olho) * tam, c.brilho ?? 0, c.luz ?? 0);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [nome, v] of [['position', pos], ['normal', nor], ['color', cor], ['extra', extra]]) g.setAttribute(nome, new THREE.Float32BufferAttribute(v, 3));
  return g;
}

function lata({ cor, claro, poses }, pose) {
  const d = poses[pose], ny = d.length, nx = d[0].length;
  const em = (x, y) => d[ny - 1 - y]?.[x] ?? '.';
  // meio de cada olho, na vertical
  const meio = (x, y) => { let a = y, b = y; while (em(x, a - 1) === 'o') a--; while (em(x, b + 1) === 'o') b++; return (a + b) / 2; };
  // z do desenho vira a largura; x é a grossura (3 camadas: fundo, meio e o relevo da frente, voltado para +x)
  return voxels(3, ny, nx, (prof, y, z) => {
    const c = em(nx - 1 - z, y);
    if (c === '.' || prof < 0 || prof > 2) return null;
    if (prof === 2) {
      if (c === '+') return { cor: claro, brilho: 0.45 };
      if (c === 'x') return { cor: '#fff8e0', brilho: 0.3 };
      if (c !== 'o') return null;
      const olho = meio(nx - 1 - z, y), pupila = em(nx - 1 - z, y - 1) === 'o' && em(nx - 1 - z - (z < nx / 2 ? 1 : -1), y) !== 'o';
      return pupila ? { cor: '#14081c', olho } : { cor: '#ffffff', brilho: 0.7, olho };
    }
    return { cor, brilho: prof === 1 ? 0.32 : 0.1 };
  }, VOXEL);
}

// a mãe: disco de blocos com uma geladeira de porta de cara em cima e lâmpadas correndo na beira
function mae() {
  const N = 13, meio = 6, raios = [2.6, 4.6, 6.4, 5.2], PORTA = 9;
  return voxels(N, 12, N, (x, y, z) => {
    if (x < 0 || y < 0 || z < 0 || x >= N || y >= 12 || z >= N) return null;
    const dx = x - meio, dz = z - meio, r = Math.hypot(dx, dz);
    if (y < 4) {
      if (r > raios[y]) return null;
      if (y === 2 && r > 5.3) { const i = Math.round((Math.atan2(dz, dx) / (Math.PI * 2) + 0.5) * 24); return i % 2 ? { cor: '#fff27a', luz: 1 + i / 2 % 4 } : { cor: '#3a2a66' }; }
      if (y === 0) return { cor: '#38f0ff', brilho: 0.8 };
      return { cor: y === 3 ? '#b05cff' : '#7a3cd8', brilho: 0.2 };
    }
    // geladeira
    if (Math.abs(dz) > 3 || x < meio - 2 || x > PORTA || y > 11) return null;
    if (y === 11) return Math.abs(dz) === 3 && x === meio ? { cor: '#ff3f5a', brilho: 0.8 } : null;
    if (x === PORTA) {
      if (y >= 7 && y <= 9 && (Math.abs(dz) === 2 || Math.abs(dz) === 1)) return Math.abs(dz) === 1 && y === 7 ? { cor: '#14081c', olho: 8 } : { cor: '#fff36a', brilho: 0.75, olho: 8 };
      if (y === 4 || y === 5) return Math.abs(dz) < 3 ? { cor: y === 5 && dz % 2 === 0 ? '#fff8e0' : '#3a0a24' } : null;
      if (dz === 3 && y > 5 && y < 9) return { cor: '#8b93a8' };
      return null;
    }
    if (x === PORTA - 1 && y === 6) return { cor: '#20808e' };
    return { cor: '#d8fbff', brilho: 0.15 };
  }, 0.78);
}

function material(tempo) {
  const m = new Tinta({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = tempo;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 extra;\nattribute vec2 estado;\nuniform float uT;\nvarying float vBrilho, vFlash;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
float fecha = step(fract(uT * 0.37 + estado.y), 0.06);
transformed.y -= extra.x * fecha * 0.85;
vBrilho = extra.y;
if (extra.z > 0.) vBrilho = step(0.55, fract(uT * 1.8 - extra.z * 0.25));
vFlash = estado.x;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vBrilho, vFlash;')
      .replace('#include <emissivemap_fragment>', `
totalEmissiveRadiance += diffuseColor.rgb * vBrilho;
diffuseColor.rgb *= 1. - vBrilho * 0.85;
totalEmissiveRadiance = mix(totalEmissiveRadiance, vec3(1.), vFlash);
diffuseColor.rgb *= 1. - vFlash;`);
  };
  m.customProgramCacheKey = () => 'invasores';
  return m;
}

export function criarInvasores(palco, cacos) {
  const tempo = { value: 0 }, mat = material(tempo), matTraco = virarTraco(material(tempo));
  const malhas = [...TIPOS.map((tipo) => ({ poses: [lata(tipo, 0), lata(tipo, 1)], max: 16 })), { poses: [mae()], max: 1 }].map(({ poses, max }) => {
    const estado = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2).setUsage(THREE.DynamicDrawUsage);
    for (const g of poses) g.setAttribute('estado', estado);
    const malha = new THREE.InstancedMesh(poses[0], mat, max);
    malha.frustumCulled = false; malha.count = 0; malha.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // o traço divide os lugares e o estado com a lata, e troca de pose junto
    const tracos = poses.map((g) => geometriaTraco(g, 0.07)), traco = new THREE.InstancedMesh(tracos[0], matTraco, 0);
    traco.instanceMatrix = malha.instanceMatrix; traco.frustumCulled = false;
    palco.cena.add(malha, traco);
    return { malha, traco, poses, tracos, estado, max };
  });
  const MAE = 3;
  // o que se sabe de cada lata na tela, para piscar, desmontar e dar o bote
  const vistos = new Map();
  let base = 0, desde = -1, bote = -1, agora = 0;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), S = new THREE.Vector3(), v = new THREE.Vector3();
  const pegos = [], NADA = new THREE.Vector3();

  function zerar() { vistos.clear(); base = 0; desde = -1; bote = -1; pegos.length = 0; for (const k of malhas) k.malha.count = k.traco.count = 0; }

  function por(e, x, y, z, giro, sx, sy, rola = 0) {
    const k = malhas[e.tipo];
    if (k.malha.count >= k.max) return;
    const i = k.malha.count++;
    E.set(rola, -e.rumo, giro);
    k.malha.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E), S.set(sx, sy, sx)));
    k.estado.setXY(i, e.flash > agora ? 0.7 : 0, (e.id * 0.618) % 1);
  }

  return {
    zerar,
    levou(id, m) { const e = vistos.get(id); if (e && m.tempo > e.flash + 0.12) e.flash = m.tempo + 0.07; if (e) e.dor = m.tempo; },
    // desmonta em cubos, na cor de cada bloco
    caiu(id, m) {
      const e = vistos.get(id);
      if (!e) return;
      vistos.delete(id);
      const g = malhas[e.tipo].poses[0], p = g.attributes.position, c = g.attributes.color, chao = m.pista.superficie(e.x, e.z), tam = e.tipo === MAE ? 0.95 : VOXEL;
      const total = p.count, n = e.tipo === MAE ? 110 : 34, co = Math.cos(-e.rumo), se = Math.sin(-e.rumo), cor = new THREE.Color();
      for (let i = 0; i < n; i++) {
        const k = Math.floor((i + 0.5) / n * total);
        const lx = p.getX(k), ly = p.getY(k), lz = p.getZ(k), dx = lx * co + lz * se, dz = -lx * se + lz * co;
        cacos.caco(e.x + dx, e.y + ly, e.z + dz, e.vx * 0.7 + dx * 4 + (Math.random() - 0.5) * 7, ly * 4 + 4 + Math.random() * 7, e.vz * 0.7 + dz * 4 + (Math.random() - 0.5) * 7, cor.fromBufferAttribute(c, k), tam, tam, tam, chao, 1.7);
      }
      for (let i = 0; i < (e.tipo === MAE ? 8 : 3); i++) cacos.fumo(e.x + (Math.random() - 0.5) * 3, e.y + (Math.random() - 0.5) * 3, e.z + (Math.random() - 0.5) * 3, e.tipo === MAE ? 2.2 : 1.2, i % 2 ? '#fff8d0' : '#8a5cff', 0.7);
    },
    // no bote tudo é medido a partir da câmera: quem corre não deixa o salto para trás
    bote() {
      if (!vistos.size) return;
      bote = 0;
      const c = palco.camera.position;
      let x = 0, z = 0;
      for (const e of vistos.values()) { e.x -= c.x; e.y -= c.y; e.z -= c.z; x += e.x / vistos.size; z += e.z / vistos.size; }
      // formação que ficou para trás ou longe dá o bote na frente da câmera: ninguém pode perder
      palco.camera.getWorldDirection(v);
      const h = Math.hypot(v.x, v.z) || 1, frente = (x * v.x + z * v.z) / h;
      if (frente < 24 || frente > 60) for (const e of vistos.values()) { e.x += v.x / h * 34 - x; e.z += v.z / h * 34 - z; }
    },
    agarrou(x, y, z) { if (bote >= 0) pegos.push(new THREE.Vector3(x, y, z).sub(palco.camera.position)); },
    atualizar(m, dt, t) {
      tempo.value = t % 1000; agora = m.tempo;
      for (const k of malhas) k.malha.count = k.traco.count = 0;
      let mae = 0, menor = Infinity, ha = false;
      for (const b of m.bichos) {
        if (b.tipo === 'papaferro' || b.estado !== 'voando') continue;
        ha = true;
        if (b.tipo === 'mae') mae = b.id; else menor = Math.min(menor, b.id);
      }
      if (ha) {
        if (bote >= 0) zerar(); // chegou outra leva
        // as latas nascem em fileiras de 5, antes da mãe: o número diz a fileira
        if (mae) base = mae - 15; else if (!base || base > menor) base = menor;
        if (m.ameaca) desde = m.ameaca.desde;
        const passo = (agora - desde) / 0.42, pose = Math.floor(passo) & 1, fim = m.ameaca ? Math.max(0, 1 - (m.ameaca.ate - agora) / 4) : 0;
        for (let i = 0; i < 3; i++) { malhas[i].malha.geometry = malhas[i].poses[pose]; malhas[i].traco.geometry = malhas[i].tracos[pose]; }
        for (const b of m.bichos) {
          if (b.tipo === 'papaferro' || b.estado !== 'voando') continue;
          let e = vistos.get(b.id);
          if (!e) vistos.set(b.id, e = { id: b.id, tipo: b.tipo === 'mae' ? MAE : Math.abs(Math.floor((b.id - base) / 5)) % 3, x: 0, y: 0, z: 0, vx: 0, vz: 0, rumo: 0, flash: 0, dor: -9, vez: 0 });
          e.x = b.x + (b.ex ?? 0); e.y = b.y + (b.ey ?? 0); e.z = b.z + (b.ez ?? 0); e.rumo = b.rumo; e.vx = b.vx; e.vz = b.vz; e.vez = agora;
          const dor = Math.max(0, 1 - (agora - e.dor) / 0.2), treme = dor * 0.3 + fim * 0.25;
          const amassa = Math.max(0, 1 - (passo % 1) * 4) * 0.14;
          if (e.tipo === MAE) por(e, e.x, e.y + Math.sin(t * 2.3) * 0.5, e.z, Math.sin(t * 1.9) * 0.09 + Math.sin(t * 60) * dor * 0.08, 1 + dor * 0.06, 1 - dor * 0.06);
          else por(e, e.x + Math.sin(t * 67 + b.id) * treme, e.y + Math.sin(t * 79 + b.id) * treme, e.z, (pose ? 0.09 : -0.09) * (b.id % 2 ? 1 : -1), 1.05 + amassa + fim * 0.18, 1.05 - amassa + fim * 0.18);
        }
        for (const e of vistos.values()) if (e.vez !== agora) vistos.delete(e.id);
      } else if (bote >= 0) {
        // o bote: cada lata pula em cima de um agarrado (ou de quem estiver perto da câmera) e sobe com tudo
        bote += dt;
        let i = 0;
        for (const e of vistos.values()) {
          const alvo = pegos.length ? pegos[i % pegos.length] : NADA, vai = Math.min(1, bote / 0.45), sobe = Math.max(0, bote - 0.55);
          v.set(e.x, e.y, e.z);
          if (i < pegos.length || e.tipo !== MAE) v.lerp(alvo, vai * vai * (i < pegos.length ? 1 : 0.35));
          v.add(palco.camera.position);
          por(e, v.x, v.y + Math.sin(vai * Math.PI) * 7 + sobe * sobe * 90, v.z, 0.15, 1.2, 1.2, bote * (i % 2 ? 4 : -4)); // gira de cara para quem olha
          i++;
        }
        if (bote > 1.5) zerar();
      } else if (vistos.size) zerar();
      for (const k of malhas) k.traco.count = k.malha.count;
      for (const k of malhas) if (k.malha.count) { k.malha.instanceMatrix.needsUpdate = true; k.estado.needsUpdate = true; }
    },
  };
}
