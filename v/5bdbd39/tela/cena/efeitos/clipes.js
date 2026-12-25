// Onde está cada sequência em arte/efeitos/atlas.webp (grade de 16×16 ladrilhos de 128). Sequências CC0 do Unity Labs,
// canais: R calor (vira fogo no shader), G sombreado da matéria, A cobertura. fluxo.webp: deslocamento entre quadros.
// `vaga` é o lugar na grade de 256 (8 por linha); `w`,`h` em ladrilhos.
const clipe = (quadros, w, h, vaga, laco = false) => {
  const uv = new Float32Array(quadros * 2), porVaga = 4 / (w * h);
  for (let i = 0; i < quadros; i++) {
    const v = vaga + Math.floor(i / porVaga), k = i % porVaga;
    const x = (v % 8) * 2 + (w === 2 ? 0 : k % 2), y = Math.floor(v / 8) * 2 + (h === 2 ? 0 : Math.floor(k / 2));
    uv[i * 2] = x / 16; uv[i * 2 + 1] = 1 - (y + h) / 16;
  }
  return { quadros, uv, rw: w / 16, rh: h / 16, laco };
};
export const C = {
  explosao: clipe(25, 2, 2, 0),
  estouro: clipe(16, 2, 2, 25),
  chama: clipe(16, 1, 2, 41, true),
  bola: clipe(16, 1, 1, 49, true),
  fumo: clipe(16, 1, 1, 53, true),
  po: clipe(16, 1, 1, 57, true),
  lingua: clipe(12, 1, 1, 61, true),
};
