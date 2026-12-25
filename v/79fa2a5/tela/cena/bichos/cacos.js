// O que se solta dos bichos: cubos e elos de ferro (um desenho) e a fumaça de gibi, em bolotas opacas (outro).
import { THREE, Tinta } from '../base.js';

const CACOS = 220, FUMOS = 36;
export function criarCacos(cena) {
  const malha = (geo, mat, max) => {
    const m = new THREE.InstancedMesh(geo, mat, max);
    m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < max; i++) m.setColorAt(i, new THREE.Color('#fff'));
    m.count = 0; cena.add(m);
    return m;
  };
  const cubos = malha(new THREE.BoxGeometry(1, 1, 1), new Tinta({ borda: 0.9 }), CACOS);
  const bolas = malha(new THREE.IcosahedronGeometry(1, 1), new Tinta({ borda: 0.5, emissive: '#2a2238' }), FUMOS);
  const roda = (n) => Array.from({ length: n }, () => ({ vida: 0, dura: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, chao: 0, a: 0, w: 0, sx: 1, sy: 1, sz: 1, cor: new THREE.Color(), eixo: new THREE.Vector3(1, 0, 0) }));
  const soltos = roda(CACOS), fumos = roda(FUMOS), fixos = roda(48);
  let vc = 0, vf = 0, nf = 0;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0);
  const az = () => Math.random() * 2 - 1;
  function por(malhaDe, i, c, k) {
    malhaDe.setMatrixAt(i, M.compose(P.set(c.x, c.y, c.z), Q, S.set(c.sx * k, c.sy * k, c.sz * k)));
    malhaDe.setColorAt(i, c.cor);
  }
  const fim = (m, n) => { m.count = n; if (n) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } };
  return {
    // um pedaço que voa, gira, quica no chão e some
    caco(x, y, z, vx, vy, vz, cor, sx, sy = sx, sz = sx, chao = -1e9, dura = 2.2) {
      const c = soltos[vc = (vc + 1) % CACOS];
      c.x = x; c.y = y; c.z = z; c.vx = vx; c.vy = vy; c.vz = vz; c.sx = sx; c.sy = sy; c.sz = sz; c.chao = chao;
      c.cor.set(cor); c.vida = c.dura = dura * (0.7 + Math.random() * 0.6); c.a = Math.random() * 6; c.w = az() * 9;
      c.eixo.set(az(), az(), az()).normalize();
    },
    estouro(n, x, y, z, forca, cor, tam, chao) {
      for (let i = 0; i < n; i++) this.caco(x + az() * tam, y + az() * tam, z + az() * tam, az() * forca, Math.random() * forca, az() * forca, cor, tam * (0.35 + Math.random() * 0.6), tam * 0.3, tam * (0.3 + Math.random() * 0.4), chao);
    },
    // fumaça que fica onde nasceu
    fumo(x, y, z, raio, cor, dura = 1.6, sobe = 1.5) {
      const c = fumos[vf = (vf + 1) % FUMOS];
      c.x = x; c.y = y; c.z = z; c.vy = sobe; c.sx = c.sy = c.sz = raio; c.cor.set(cor); c.vida = c.dura = dura; c.a = Math.random() * 6; c.eixo.set(az(), 1, az()).normalize();
    },
    // vale um quadro só: elo de corrente, esticado de um ponto a outro
    elo(x, y, z, dir, comp, grosso, gira, cor) {
      if (nf >= fixos.length) return;
      Q.setFromUnitVectors(X, dir);
      const c = fixos[nf];
      c.x = x; c.y = y; c.z = z; c.sx = comp; c.sy = gira ? grosso : grosso * 0.3; c.sz = gira ? grosso * 0.3 : grosso; c.cor.set(cor);
      por(cubos, nf++, c, 1);
    },
    atualizar(dt) {
      let n = nf; nf = 0;
      for (let i = 0; i < CACOS && n < CACOS; i++) {
        const c = soltos[i];
        if (c.vida <= 0) continue;
        c.vida -= dt; c.vy -= 26 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.a += c.w * dt;
        if (c.y < c.chao + 0.3) { c.y = c.chao + 0.3; c.vy *= -0.4; c.vx *= 0.7; c.vz *= 0.7; c.w *= 0.7; }
        Q.setFromAxisAngle(c.eixo, c.a);
        por(cubos, n++, c, Math.min(1, c.vida / c.dura * 3));
      }
      fim(cubos, n);
      let k = 0;
      for (const c of fumos) {
        if (c.vida <= 0) continue;
        c.vida -= dt; c.y += c.vy * dt;
        const t = 1 - Math.max(0, c.vida) / c.dura;
        Q.setFromAxisAngle(c.eixo, c.a + t);
        por(bolas, k++, c, Math.min(1, t * 5 + 0.3) * (1 + t * 0.8) * Math.min(1, (1 - t) * 2.5));
      }
      fim(bolas, k);
    },
    limpar() { for (const c of soltos) c.vida = 0; for (const c of fumos) c.vida = 0; nf = 0; cubos.count = bolas.count = 0; },
  };
}
