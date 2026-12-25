// Galeria funda: rocha roxa facetada, cristal aceso, lâmpadas de mineração, fendas de luz e lava.
import { ruido } from '../../../nucleo/aleatorio.js';
import { THREE, METAL, caixa, tubo, juntar } from '../base.js';
import { amassar, aoLongo, ladeira, liso, materialCor, matriz, pintar, rocha, ruido3, rumo } from './comum.js';
import { barra, trelica, no, local, tamborAceso, viva } from './pecas.js';

export const CFG = {
  trilha: ['#a583c4', '#c7a6d8'], beira: '#8464a8', chao: '#6d5398', fundo: '#160e2a', camadas: ['#6a4c9c', '#7a59ac', '#5b4090', '#8766b6', '#523a84'], camada: 4.2,
  pe: 0.14, paredeMin: 0.9, vista: 300,
};
const QUENTE = [1.3, 0.8, 0.38], AZUL = [0.3, 0.55, 0.8];
const CRISTAIS = ['#ff3fd0', '#25f0ff', '#8dff3a', '#ffd21a'];
const PEDRA = '#7d5fae', MARCO = '#c3a4dc'; // o que está na pista é mais claro que a parede: tem de saltar aos olhos no escuro

// lâmpadas em postes pelos dois lados, alternadas: mostram por onde a pista vai; a luz delas fica gravada na pedra
export function lampadas({ p, sorte }) {
  const l = [];
  p.fitas.forEach((f, k) => {
    let lado = 1;
    for (let m = 14; m < f.comprimento; m += 30) {
      lado = -lado;
      const meia = p.ponto(k, m).larga, q = p.ponto(k, m, lado * (meia + 0.7));
      if (p.parede(q.x, q.z) < 0.3 || p.abismoEm(k, m, 4)) continue;
      const pe = p.ponto(k, m, lado * (meia - 1)), y = p.superficie(pe.x, pe.z);
      l.push({ x: q.x, y: y + 6.4, z: q.z, pe: y, cor: QUENTE, poste: true, dx: q.dx, dz: q.dz, lado });
    }
  });
  // clarões frios que caem de fendas no teto
  for (let m = 130; m < p.comprimento; m += 260 + sorte() * 90) {
    const q = p.ponto(0, m, (sorte() - 0.5) * p.ponto(0, m).larga);
    l.push({ x: q.x, y: p.superficie(q.x, q.z) + 3, z: q.z, cor: AZUL, fenda: true });
  }
  return l;
}

// coluna de pedra que engrossa no alto
function colunaDePedra(raio, alto, semente) {
  const g = new THREE.CylinderGeometry(1, 1, alto, 9, Math.max(2, Math.round(alto / 4)), true).translate(0, alto / 2, 0);
  return pintar(amassar(g, (v) => {
    const a = Math.atan2(v.z, v.x), r = Math.min(raio + 0.4, raio * (0.98 + (ruido3(v.x * 1.8 + semente, v.y * 0.45, v.z * 1.8) - 0.5) * 0.5)) * (v.y > 15 ? 1 + 2 * liso((v.y - 15) / 14) ** 2 : 1);
    v.x = Math.cos(a) * r; v.z = Math.sin(a) * r;
  }), MARCO);
}
// ponta para baixo, raiz em y = 0: estalactite; virada serve de estalagmite
function agulha(semente, raio, comp, cor = '#ffffff', lados = 6) {
  const g = new THREE.CylinderGeometry(raio, raio * 0.05, comp, lados, 3, true).translate(0, -comp / 2, 0);
  return pintar(amassar(g, (v) => { const k = 1 + (ruido3(v.x * 3 + semente, v.y * 0.7, v.z * 3) - 0.5) * 0.7; v.x *= k; v.z *= k; }), cor);
}

// feixe que cai do buraco do teto: soma a poeira que o olhar atravessa dentro de um cone
const V_FEIXE = 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const F_FEIXE = 'uniform vec3 uPe; uniform float uAlto; varying vec3 vW; void main() { float y = (vW.y - uPe.y) / uAlto; gl_FragColor = vec4(vec3(0.1, 0.17, 0.24) * smoothstep(0., 0.35, y), 1.); }';

export function criar(ctx) {
  const { of, p, sorte, solo, brilha } = ctx, metal = of.metal, pedra = of.dono(materialCor()), contorno = { traco: 0.12 };
  const poe = (g, o, y = o.y) => of.lote(pedra, no(g, o, y), o.x, o.z, contorno);
  const postes = ctx.lampadas.filter((l) => l.poste), blocos = [1, 2, 3].map((i) => rocha(i * 2.9, 1, { sy: 0.8, aspero: 0.65 })), C = new THREE.Color(), L = new THREE.Color();
  // pedra solta já com a luz que chega nela: quente do poste, vermelha da lava
  function bloco(x, y, z, ry, s, sy = s, sz = s) {
    C.set(PEDRA);
    for (const l of postes) { const d = Math.hypot(x - l.x, z - l.z); if (d < 20) C.add(L.setRGB(...l.cor).multiplyScalar((1 - d / 20) ** 2 * 0.22)); }
    for (const f of ctx.focos) { const d = Math.hypot(x - f.x, z - f.z); if (d < 50) C.add(L.setRGB(0.7, 0.12, 0.02).multiplyScalar(Math.exp(-d / 15) * f.forca * 0.8)); }
    const i = Math.floor(sorte() * 3);
    of.copia(`bloco${i}`, blocos[i], pedra, { x, y, z, ry, sx: s, sy, sz, cor: `#${C.getHexString()}` }, { alcance: 240, regiao: 260 });
  }
  function pedregulhos() {
    aoLongo(p, sorte, 14, [1.5, 9], 1.6, (q) => {
      const s = Math.min((p.parede(q.x, q.z) - 0.3) * 0.7, 0.8 + sorte() ** 2 * 3.6);
      if (s > 0.6 && !p.liquidoEm(q.x, q.z)) bloco(q.x, solo(q.x, q.z) + s * (0.1 - 0.6 * Math.min(1.4, ladeira(solo, q.x, q.z))), q.z, sorte() * 6.3, s, s * (0.8 + sorte() * 0.9));
    });
  }

  function pilar(o) {
    const chao = p.chao(o.x, o.z), teto = p.teto(o.x, o.z);
    poe(colunaDePedra(o.raio, teto - chao + 5, o.id * 2.3), o, chao - 1);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4, w = local(o, Math.cos(a) * (o.raio + 0.5), chao + 5, Math.sin(a) * (o.raio + 0.5));
      of.lote(brilha, pintar(new THREE.BoxGeometry(0.4, 0.75, 0.4).translate(...w), '#ffb52e'), o.x, o.z);
      of.halo(...w, new THREE.Color(0.45, 0.22, 0.04));
    }
  }
  // crista de rocha: blocos lado a lado, na medida da colisão
  function muro(o) {
    const s = Math.sign(o.lado), alto = o.y1 - o.y, fundo = (o.meioComp ?? 1.2) + 0.25, l = [];
    const w = local(o, 0, 0, s * (o.meioLarg + 5)), ate = o.meioLarg + (p.parede(w[0], w[2]) > 0.5 ? 6 : 0);
    for (let z = -o.meioLarg + 1.5, i = 0; z < ate; z += 2.8, i++) {
      const h = alto + 0.6 + (i ? ruido(i * 3.1, o.id) * 0.5 : 0);
      l.push(amassar(new THREE.BoxGeometry(fundo * 2, h, 3.4, 1, 2, 1).translate(0, h / 2 - 0.5, s * z), (v) => { v.x *= 1 - 0.35 * (v.y / h) + (ruido(v.z, v.y + i) - 0.5) * 0.25; v.z += (ruido(v.x * 3 + i, v.y) - 0.5) * 0.8; }));
    }
    poe(pintar(juntar(l), MARCO), o);
  }
  // alternam a ponte de pedra e a passarela de ferro
  function viga(o) {
    const s = Math.sign(o.lado), meio = o.y0 - o.y + 1.3, w = local(o, 0, 0, s * (o.meioLarg + 4)), encosta = p.parede(w[0], w[2]) > 0.5;
    const entra = encosta ? 4 : 0, comp = o.meioLarg * 2 + entra, parede = s * (o.meioLarg + entra); // a ponta livre acaba onde a batida acaba
    if (o.id % 2) {
      const g = new THREE.BoxGeometry(2.4, 2.3, comp, 1, 1, Math.round(comp / 3));
      poe(pintar(amassar(g, (v) => {
        const t = (v.z * s + comp / 2) / comp;
        v.x += (ruido(v.z * 0.5 + o.id, v.y) - 0.5) * 0.9; v.y += (ruido(v.z * 0.6, v.x + 9) - 0.5) * 0.6;
        if (v.y < 0) v.y *= 1 + Math.max(0, t - 0.86) * 7; // engrossa por baixo junto da parede
      }).translate(0, 0, s * entra / 2), MARCO), o, o.y + meio);
    } else of.lote(metal, no(juntar([trelica([0, meio - 0.4, -s * o.meioLarg], [0, meio - 0.4, parede], 1.7, '#c2603a', 0.36, 3), caixa(2.6, 0.35, comp, '#8d8078', { y: meio + 0.6, z: s * entra / 2 })]), o), o.x, o.z, contorno);
    if (encosta) poe(colunaDePedra(2.2, o.y1 - o.y + 4, o.id), { ...o, x: w[0], z: w[2] }, o.y - 3);
  }
  function estalactite(o) {
    const chao = o.y0, comp = o.y1 - chao + 1;
    const g = new THREE.CylinderGeometry(1, 1, comp, 9, Math.max(3, Math.round(comp / 2.4)), false).translate(0, comp / 2, 0);
    poe(pintar(amassar(g, (v) => {
      // raio cheio quase até a ponta: é o que a colisão cobra
      const h = Math.hypot(v.x, v.z); if (h < 0.3) return;
      const r = Math.min(o.raio + 0.5, o.raio * Math.min(1.12, 0.2 + 1.1 * liso(v.y / 3.8)) * (0.98 + (ruido3(v.x * 2 + o.id, v.y * 0.6, v.z * 2) - 0.5) * 0.4)) * (1 + 1.3 * liso((v.y / comp - 0.7) / 0.3));
      v.x *= r / h; v.z *= r / h;
    }), MARCO), o, chao);
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + o.id, r = o.raio * 1.05; poe(agulha(o.id + i, 0.4, 2 + ruido(i, o.id) * 3, MARCO, 5).translate(Math.cos(a) * r, 0, Math.sin(a) * r), o, o.y1 - 2.6); }
    of.lote(brilha, no(pintar(new THREE.BoxGeometry(0.4, 0.6, 0.4), '#ffb52e'), o, chao - 0.5), o.x, o.z);
    of.halo(o.x, chao - 0.6, o.z, new THREE.Color(0.55, 0.28, 0.04));
  }

  // ---------- fendas no teto ----------
  function fendas() {
    const ceu = of.dono(new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 5, 6.6), fog: false, side: THREE.DoubleSide }));
    const poeira = of.dono(new THREE.ShaderMaterial({
      uniforms: { uT: ctx.uT }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `
uniform float uT; attribute vec4 sorte; varying float vForca;
void main() {
  vec3 q = position; float s = fract(sorte.y - uT * (0.008 + sorte.z * 0.012));
  float raio = mix(6., 2.8, s) * sqrt(sorte.x), a = sorte.w * 6.2832 + uT * 0.06 * (sorte.z - 0.5);
  q += vec3(cos(a) * raio + sin(uT * 0.6 + a * 7.) * 0.5, sin(uT * 0.3 + a * 3.) * 0.6, sin(a) * raio + cos(uT * 0.5 + a * 5.) * 0.5);
  vec4 mv = modelViewMatrix * vec4(q, 1.);
  gl_Position = projectionMatrix * mv;
  float px = (0.025 + sorte.z * 0.04) * projectionMatrix[1][1] * 450. / -mv.z;
  vForca = min(1., px) * (0.5 + 0.5 * sin(uT * (1. + sorte.x * 2.) + a * 9.));
  gl_PointSize = clamp(px, 1., 5.);
}`,
      fragmentShader: 'varying float vForca; void main() { vec2 q = gl_PointCoord - 0.5; gl_FragColor = vec4(vec3(0.9, 1.35, 1.8) * vForca * max(0., 1. - dot(q, q) * 4.), 1.); }',
    }));
    for (const l of ctx.lampadas) {
      if (!l.fenda) continue;
      const pe = l.y - 3, alto = p.teto(l.x, l.z) - 3 - pe;
      // o buraco: recorte irregular de céu, emoldurado por pedra
      const forma = new THREE.Shape();
      for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI * 2, r = 2.3 + ruido(i % 14, l.x) * 2.2; forma[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
      of.lote(ceu, new THREE.ShapeGeometry(forma).rotateX(Math.PI / 2).translate(l.x, pe + alto, l.z), l.x, l.z, { alcance: 400 });
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2 + sorte(), s = 1.3 + sorte() * 1.2;
        bloco(l.x + Math.cos(a) * 4.6, pe + alto + 1.2, l.z + Math.sin(a) * 4.6, sorte() * 6, s * 1.4);
      }
      const cone = of.dono(new THREE.CylinderGeometry(3, 6, alto, 9, 1, true).translate(0, alto / 2, 0));
      const feixe = new THREE.Mesh(cone, of.dono(new THREE.ShaderMaterial({
        vertexShader: V_FEIXE, fragmentShader: F_FEIXE, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { uAlto: { value: alto }, uPe: { value: new THREE.Vector3(l.x, pe, l.z) } },
      })));
      feixe.position.set(l.x, pe, l.z); feixe.updateMatrix();
      of.guardar(feixe, { alcance: 260 });
      feixe.userData.bola = new THREE.Sphere(feixe.position, 8);
      const P = [], S = [];
      for (let i = 0; i < 90; i++) { P.push(l.x, pe + sorte() ** 1.4 * alto, l.z); S.push(sorte(), sorte(), sorte(), sorte()); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('sorte', new THREE.Float32BufferAttribute(S, 4));
      of.guardar(new THREE.Points(of.dono(g), poeira), { alcance: 110, ordem: 3 });
    }
  }

  // cachos de cristal aceso nas paredes: é a cor que a caverna tem de sobra
  function cristais() {
    const ponta = (r, h, dx, dz, rx, rz) => {
      const fuste = new THREE.CylinderGeometry(r, r * 0.8, h, 5, 1, true).translate(0, h / 2, 0);
      const bico = new THREE.ConeGeometry(r, r * 2.2, 5, 1, true).translate(0, h + r * 1.1, 0);
      return [fuste, bico].map((g) => pintar(g.toNonIndexed(), '#ffffff', (x, y) => 0.55 + 0.55 * liso(y / (h + r))).rotateX(rx).rotateZ(rz).translate(dx, 0, dz));
    };
    const cacho = juntar([ponta(0.5, 2.6, 0, 0, 0, 0), ponta(0.36, 1.7, 0.7, 0.2, 0.2, -0.6), ponta(0.3, 1.4, -0.65, 0.3, 0.4, 0.55), ponta(0.24, 1, 0.1, -0.7, -0.7, 0)].flat());
    const vivo = viva(of);
    const poeCacho = (q, y, s, cor, deCima) => of.copia('cristal', cacho, vivo, { x: q.x, y, z: q.z, ry: sorte() * 6.3, rx: (deCima ? Math.PI : 0) + (sorte() - 0.5) * 0.7, rz: (sorte() - 0.5) * 0.7, s, cor }, { alcance: 230, regiao: 360 });
    aoLongo(p, sorte, 24, [0.4, 4], 0.3, (q) => {
      const cor = CRISTAIS[Math.floor(sorte() * sorte() * 4)], s = 0.7 + sorte() ** 2 * 1.8;
      if (p.liquidoEm(q.x, q.z)) return;
      poeCacho(q, solo(q.x, q.z) - 0.3, s, cor);
      // e um menor agarrado mais acima na parede
      if (sorte() < 0.4) poeCacho(q, solo(q.x, q.z) + 1.5 + sorte() * 4, s * 0.6, cor);
      if (sorte() < 0.35) of.halo(q.x, solo(q.x, q.z) + s * 3.4, q.z, cor);
    });
  }

  function decorar() {
    pedregulhos();
    fendas();
    // ---------- lâmpadas ----------
    const poste = juntar([
      tubo(0.1, 0.16, 7.6, '#a5673f', { y: 2.8, rz: Math.PI / 2, metal: METAL.ferrugem }, 5), caixa(0.7, 0.25, 0.7, '#6d5a63', { y: -0.9, metal: METAL.rebitado }),
      barra([0, 6.3, 0], [0, 6.95, 0.9], 0.1, '#a5673f'), 
      tubo(0.12, 0.42, 0.24, '#ffcf4a', { y: 6.62, z: 0.9, rz: Math.PI / 2, metal: METAL.gasto }, 6),
    ]);
    const bulbo = pintar(new THREE.CylinderGeometry(0.2, 0.14, 0.5, 6).translate(0, 6.26, 0.9).toNonIndexed(), new THREE.Color(14, 7, 2));
    const fio = new Map();
    for (const l of ctx.lampadas) {
      if (!l.poste) continue;
      // o braço do poste aponta para dentro da pista
      const t = matriz(l.x, l.pe - 0.2, l.z, rumo(l.dx, l.dz) + (l.lado > 0 ? Math.PI : 0));
      of.lote(metal, poste.clone().applyMatrix4(t), l.x, l.z, { alcance: 260 });
      of.lote(brilha, bulbo.clone().applyMatrix4(t), l.x, l.z);
      of.halo(l.x + l.dz * l.lado * 0.9, l.pe + 6.1, l.z - l.dx * l.lado * 0.9, new THREE.Color(0.42, 0.24, 0.09), 5);
      // fio bambo de um poste ao outro do mesmo lado, onde não atravessa a pista
      const a = fio.get(l.lado);
      fio.set(l.lado, l);
      if (!a || Math.hypot(l.x - a.x, l.z - a.z) > 75) continue;
      const pt = (u) => [a.x + (l.x - a.x) * u, a.pe + 5.9 + (l.pe - a.pe) * u - Math.sin(u * Math.PI) * 1.4, a.z + (l.z - a.z) * u];
      const trechos = Array.from({ length: 4 }, (_, i) => [pt(i / 4), pt((i + 1) / 4)]);
      if (trechos.every(([, b]) => p.parede(b[0], b[2]) > 0.3)) of.lote(metal, juntar(trechos.map(([u, v]) => barra(u, v, 0.06, '#1d1330'))), l.x, l.z, { alcance: 130 });
    }
    poste.dispose(); bulbo.dispose();
    // ---------- tambores com fogo na beira ----------
    p.fitas.forEach((f, k) => {
      for (let m = 75; m < f.comprimento; m += 150 + sorte() * 60) {
        const lado = sorte() < 0.5 ? -1 : 1, q = p.ponto(k, m, lado * (p.ponto(k, m).larga + 0.2));
        // a beira do atalho às vezes cai no meio da pista principal
        if (p.abismoEm(k, m, 5) || p.liquidoEm(q.x, q.z) || p.parede(q.x, q.z) < -0.5) continue;
        tamborAceso(ctx, q.x, p.superficie(q.x, q.z) - 0.1, q.z, m);
      }
    });
    // ---------- pedra ----------
    const pingos = [1, 2].map((i) => agulha(i * 3.7, 1, 6));
    // estalactites do teto: fora da pista descem à vontade, por cima dela param alto
    aoLongo(p, sorte, 13, [-24, 9], -40, (q) => {
      const teto = p.teto(q.x, q.z), sobra = teto - p.superficie(q.x, q.z) - (p.parede(q.x, q.z) < 1.5 ? 15 : 3);
      if (sobra < 2 || p.parede(q.x, q.z) > 12) return;
      const comp = Math.min(sobra, 2 + sorte() ** 2 * 10), i = Math.floor(sorte() * 2);
      of.copia(`pingo${i}`, pingos[i], pedra, { x: q.x, y: teto + 2.4, z: q.z, ry: sorte() * 6, sx: 0.4 + sorte() * 1.1, sz: 0.4 + sorte() * 1.1, sy: (comp + 2) / 6, cor: '#a892dc' }, { alcance: 210, regiao: 200, ralo: true });
    });
    aoLongo(p, sorte, 19, [1.2, 5], 1.4, (q) => {
      const i = Math.floor(sorte() * 2), s = 0.3 + sorte() ** 2 * 1.1;
      if (p.parede(q.x, q.z) < s * 1.3 + 0.4) return;
      if (sorte() < 0.5) of.copia(`estalagmite${i}`, pingos[i], pedra, { x: q.x, y: solo(q.x, q.z) - 0.8, z: q.z, ry: sorte() * 6, rx: Math.PI, sx: s * 0.8, sz: s * 0.8, sy: s * (0.6 + sorte() * 0.7) }, { alcance: 170, ralo: true });
      else bloco(q.x, solo(q.x, q.z) + s * (0.2 - 0.6 * Math.min(1.4, ladeira(solo, q.x, q.z))), q.z, sorte() * 6, s);
    });
    // balizas rentes ao chão: lanterna de obra num toco de cano
    const olho = pintar(new THREE.BoxGeometry(0.22, 0.2, 0.22).translate(0, 0.52, 0).toNonIndexed(), new THREE.Color(7, 2.8, 0.25));
    const toco = juntar([tubo(0.1, 0.15, 0.8, '#8b5a3f', { y: 0.05, rz: Math.PI / 2 }, 6), caixa(0.34, 0.07, 0.34, '#8b5a3f', { y: 0.66 })]);
    p.fitas.forEach((f, k) => {
      for (let m = 4; m < f.comprimento; m += 30) for (const s of [-1, 1]) {
        const q = p.ponto(k, m, s * (p.ponto(k, m).larga + 0.6));
        if (p.parede(q.x, q.z) < 0.2 || p.abismoEm(k, m, 4)) continue;
        const t = matriz(q.x, p.superficie(q.x, q.z) - 0.05, q.z, rumo(q.dx, q.dz));
        of.lote(metal, toco.clone().applyMatrix4(t), q.x, q.z, { alcance: 150 });
        of.lote(brilha, olho.clone().applyMatrix4(t), q.x, q.z);
      }
    });
    olho.dispose(); toco.dispose();
    cristais();
  }
  return { pilar, muro, viga, estalactite, decorar };
}
