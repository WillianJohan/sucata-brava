// A cara de quadrinho: a luz cai em degraus, a sombra puxa para o azul e nada passa do branco. Vale para todo material Lambert,
// porque troca o trecho de shader dele. Um sol e um céu: sem mapa de sombra, reflexo nem lâmpada, que é o que pesa no celular.
import * as THREE from '../../vendor/three/three.module.js';

const C = THREE.ShaderChunk;
C.lights_lambert_pars_fragment = C.lights_lambert_pars_fragment.replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', `
  float nl = dot(geometryNormal, directLight.direction);
  float dotNL = smoothstep(-0.03, 0.05, nl) * 0.5 + smoothstep(0.38, 0.46, nl) * 0.32 + smoothstep(0.8, 0.86, nl) * 0.18;`);
// cor forte demais clareia sem perder o matiz: fogo continua laranja
C.opaque_fragment += '\n{ float topo = max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b)); if (topo > 1.) gl_FragColor.rgb = min(gl_FragColor.rgb / topo + min(0.35, (topo - 1.) * 0.06), 1.); }';

// Material do jogo. `borda`: contraluz recortado, para o que precisa saltar do fundo (nave, bicho, arma, caixa)
export class Tinta extends THREE.MeshLambertMaterial {
  constructor({ borda = 0, ...o } = {}) {
    super(o);
    if (borda) { this.defines = { ...this.defines, BORDA: borda.toFixed(2) }; }
  }
}
C.lights_fragment_end += `
#ifdef BORDA
{ float raso = 1. - abs(dot(normal, normalize(vViewPosition))); reflectedLight.indirectDiffuse += (0.35 + diffuseColor.rgb) * smoothstep(0.62, 0.7, raso) * smoothstep(-0.2, 0.5, dot(normal, vec3(0., 1., 0.))) * BORDA; }
#endif`;
