// Modelos escaneados (rocha, tronco, tambor), já reduzidos por scripts/arte/malha.mjs. Cada arquivo traz as versões da mais
// detalhada à mais simples: [tamanho do cabeçalho u32][cabeçalho JSON][números].
import * as THREE from '../../vendor/three/three.module.js';

const prontas = new Map(), vindo = new Map();
export function carregarMalha(nome) {
  if (!vindo.has(nome)) vindo.set(nome, (async () => {
    const corta = new AbortController(), prazo = setTimeout(() => corta.abort(), 25000);
    const r = await fetch(new URL(`../../arte/${nome}.malha`, import.meta.url), { signal: corta.signal });
    if (!r.ok) throw new Error(`malha ${nome}: ${r.status}`);
    const b = await r.arrayBuffer(); clearTimeout(prazo);
    const t = new DataView(b).getUint32(0, true), c = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, t)));
    let de = 4 + t;
    prontas.set(nome, c.niveis.map(({ v, i }) => {
      const g = new THREE.BufferGeometry(), q = new Uint16Array(b, de, v * 3), p = new Float32Array(v * 3); de += v * 6 + (v * 6) % 4;
      for (let k = 0; k < v * 3; k++) p[k] = c.min[k % 3] + (q[k] / 65535) * c.tam[k % 3];
      const n = new Int8Array(b, de, v * 4), nn = new Float32Array(v * 3); de += v * 4;
      for (let k = 0; k < v; k++) for (let e = 0; e < 3; e++) nn[k * 3 + e] = n[k * 4 + e] / 127;
      const w = new Uint16Array(b, de, v * 2), uv = new Float32Array(v * 2); de += v * 4;
      for (let k = 0; k < v * 2; k++) uv[k] = c.uvMin[k % 2] + (w[k] / 65535) * c.uvTam[k % 2];
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setIndex(new THREE.BufferAttribute(new Uint16Array(b.slice(de, de + i * 2)), 1)); de += i * 2 + (i * 2) % 4;
      return g;
    }));
  })().catch((e) => { vindo.delete(nome); throw e; })); // a falha não fica guardada: dá para tentar de novo
  return vindo.get(nome);
}
export const temMalha = (nome) => prontas.has(nome);
// cópia da forma, para quem usa poder girar, juntar e soltar. `nivel` 0 é a mais detalhada
export function malha(nome, nivel = 0) {
  const l = prontas.get(nome);
  if (!l) throw new Error(`malha ${nome} não foi carregada: ponha em MALHAS do bioma`);
  return l[Math.min(nivel, l.length - 1)].clone();
}
