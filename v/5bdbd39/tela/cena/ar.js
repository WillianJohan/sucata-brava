// O ar entre a câmera e as coisas: névoa que afina com a altura e que o sol tinge. Vale para todo material do Three.js que
// tenha névoa, porque troca o trecho de shader dela. Os números vão num vetor tipado, que os materiais guardam por referência.
import * as THREE from '../../vendor/three/three.module.js';

// [0..2] direção do sol, [3] quanto afina por metro de altura; [4..6] cor da névoa contra o sol, [7] força; [8] altura do chão
export const AR = new Float32Array(12);
AR.set([0, 1, 0, 0.02, 1, 0.9, 0.7, 0.6, 0]);
export const GLSL_AR = `
uniform vec4 uAr[3];
// \`raio\`: do olho ao ponto, em metros do mundo. Devolve cor e quanto cobre
vec4 oAr(vec3 raio, vec3 corNevoa, float denso) {
  float d = length(raio), k = uAr[0].w, h = k * raio.y;
  float fino = abs(h) > 1e-3 ? (1. - exp(-clamp(h, -20., 20.))) / h : 1.;
  float cobre = 1. - exp(-denso * d * min(6., exp(-k * (cameraPosition.y - uAr[2].x)) * fino) * smoothstep(0., 60., d));
  float s = max(0., dot(raio / max(d, 1e-3), uAr[0].xyz));
  return vec4(mix(corNevoa, uAr[1].rgb, uAr[1].w * (0.25 * s * s + 0.75 * pow(s, 12.))), cobre);
}`;
const C = THREE.ShaderChunk;
C.fog_pars_vertex = '#ifdef USE_FOG\nvarying float vFogDepth;\nvarying vec3 vRaio;\n#endif';
C.fog_vertex = '#ifdef USE_FOG\nvFogDepth = -mvPosition.z;\nvRaio = mvPosition.xyz * mat3(viewMatrix);\n#endif';
C.fog_pars_fragment = `#ifdef USE_FOG\nuniform vec3 fogColor;\nuniform float fogDensity;\nvarying float vFogDepth;\nvarying vec3 vRaio;\n${GLSL_AR}\n#endif`;
C.fog_fragment = '#ifdef USE_FOG\nvec4 noAr = oAr(vRaio, fogColor, fogDensity);\ngl_FragColor.rgb = mix(gl_FragColor.rgb, noAr.rgb, noAr.a);\n#endif';
for (const s of Object.values(THREE.ShaderLib)) if (s.uniforms?.fogColor) s.uniforms.uAr = { value: AR };
THREE.UniformsLib.fog.uAr = { value: AR };
