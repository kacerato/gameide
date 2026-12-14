/**
 * resource.car do Solar2D: arquivo "rac" com os scripts Lua do jogo, que o
 * runner Android lê de assets/resource.car. Cada módulo vira "pasta.arquivo.lu".
 * O Solar2D compila para bytecode Lua 5.1 no build oficial; aqui o código-fonte
 * vai como está (o liblua do runner inclui o parser e luaL_loadbuffer aceita texto).
 *
 * Formato (little-endian):
 *   "rac\x01" u32 versão=1  u32 tamanhoDoÍndice  u32 n
 *   n × { u32 1, u32 offsetDoDado, u32 tamanhoDoNome, nome\0 alinhado a 4 }
 *   n × { u32 2, u32 alinhado4(tamanho+4), u32 tamanho, dados alinhados a 4 }
 *   u32 0xFFFFFFFF u32 0
 */
const align4 = (n: number) => (n + 3) & ~3;

/** 'cenas/voo.lua' → 'cenas.voo.lu' */
export const carName = (path: string) => path.replace(/\.lua$/i, '').split('/').join('.') + '.lu';

export function makeCar(files: { name: string; data: Uint8Array }[]): Uint8Array {
  const te = new TextEncoder();
  const names = files.map((f) => te.encode(f.name));
  const indexSize = 4 + names.reduce((s, n) => s + 12 + align4(n.length + 1), 0);
  const dataStart = 12 + indexSize;
  const offsets: number[] = [];
  let p = dataStart;
  for (const f of files) { offsets.push(p); p += 8 + align4(f.data.length + 4); }
  const total = p + 8;
  const out = new Uint8Array(total);
  const dv = new DataView(out.buffer);
  out.set([0x72, 0x61, 0x63, 0x01]);
  dv.setUint32(4, 1, true); dv.setUint32(8, indexSize, true); dv.setUint32(12, files.length, true);
  let q = 16;
  files.forEach((_, i) => {
    dv.setUint32(q, 1, true); dv.setUint32(q + 4, offsets[i], true); dv.setUint32(q + 8, names[i].length, true);
    out.set(names[i], q + 12);
    q += 12 + align4(names[i].length + 1);
  });
  files.forEach((f, i) => {
    const o = offsets[i];
    dv.setUint32(o, 2, true); dv.setUint32(o + 4, align4(f.data.length + 4), true); dv.setUint32(o + 8, f.data.length, true);
    out.set(f.data, o + 12);
  });
  dv.setUint32(p, 0xffffffff, true); dv.setUint32(p + 4, 0, true);
  return out;
}
