/**
 * Troca o ícone de um executável Windows (PE32/PE32+) em TypeScript.
 * Lê a árvore de recursos (.rsrc), substitui RT_ICON/RT_GROUP_ICON pelo ícone do jogo
 * (PNG em 16, 32, 48 e 256 px, aceito pelo Windows Vista em diante) e grava a árvore
 * nova numa seção acrescentada no fim da imagem; o diretório de recursos passa a
 * apontar para ela. A seção antiga fica no arquivo, sem uso. Executáveis assinados
 * (Authenticode) são recusados: a assinatura deixaria de valer.
 */
import { iconPng } from './package';

const RT_ICON = 3, RT_GROUP_ICON = 14;

type Key = number | string;
interface Leaf { data: Uint8Array; codepage: number }
type Tree = Map<Key, Map<Key, Map<Key, Leaf>>>; // tipo → nome → idioma → dado

const align = (n: number, a: number) => Math.ceil(n / a) * a;

function readTree(d: Uint8Array, rsrcOff: number, rsrcRva: number, rvaToOff: (rva: number) => number): Tree {
  const dv = new DataView(d.buffer, d.byteOffset, d.byteLength);
  const name = (v: number): Key => {
    if (!(v & 0x80000000)) return v & 0xffff;
    const o = rsrcOff + (v & 0x7fffffff);
    const len = dv.getUint16(o, true);
    let s = ''; for (let i = 0; i < len; i++) s += String.fromCharCode(dv.getUint16(o + 2 + i * 2, true));
    return s;
  };
  const entries = (dirOff: number) => {
    const n = dv.getUint16(dirOff + 12, true) + dv.getUint16(dirOff + 14, true);
    const out: [Key, number, boolean][] = [];
    for (let i = 0; i < n; i++) {
      const e = dirOff + 16 + i * 8;
      const off = dv.getUint32(e + 4, true);
      out.push([name(dv.getUint32(e, true)), rsrcOff + (off & 0x7fffffff), !!(off & 0x80000000)]);
    }
    return out;
  };
  const tree: Tree = new Map();
  for (const [type, tOff, tDir] of entries(rsrcOff)) {
    if (!tDir) continue;
    const names = new Map<Key, Map<Key, Leaf>>();
    for (const [nm, nOff, nDir] of entries(tOff)) {
      if (!nDir) continue;
      const langs = new Map<Key, Leaf>();
      for (const [lang, lOff, lDir] of entries(nOff)) {
        if (lDir) continue;
        const rva = dv.getUint32(lOff, true), size = dv.getUint32(lOff + 4, true);
        const at = rvaToOff(rva);
        langs.set(lang, { data: d.slice(at, at + size), codepage: dv.getUint32(lOff + 8, true) });
      }
      names.set(nm, langs);
    }
    tree.set(type, names);
  }
  void rsrcRva;
  return tree;
}

/** grava a árvore como seção .rsrc com base em `rva` */
function writeTree(tree: Tree, rva: number): Uint8Array {
  const sortKeys = (m: Map<Key, unknown>) => [...m.keys()].sort((a, b) => typeof a === typeof b ? (a < b ? -1 : a > b ? 1 : 0) : typeof a === 'string' ? -1 : 1);
  const dirs: { keys: Key[]; children: unknown[] }[] = [];
  // tamanho das tabelas de diretório
  let dirSize = 0;
  const countDir = (n: number) => 16 + n * 8;
  const types = sortKeys(tree);
  dirSize += countDir(types.length);
  for (const t of types) {
    const names = tree.get(t)!;
    dirSize += countDir(names.size);
    for (const n of names.keys()) dirSize += countDir(names.get(n)!.size);
  }
  const strings: string[] = [];
  for (const t of types) { if (typeof t === 'string') strings.push(t); for (const n of tree.get(t)!.keys()) if (typeof n === 'string') strings.push(n); }
  const strSize = align(strings.reduce((s, x) => s + 2 + x.length * 2, 0), 4);
  let leafCount = 0;
  for (const t of types) for (const n of tree.get(t)!.values()) leafCount += n.size;
  const leafSize = leafCount * 16;
  let dataSize = 0;
  for (const t of types) for (const n of tree.get(t)!.values()) for (const l of n.values()) dataSize += align(l.data.length, 8);
  const total = dirSize + strSize + leafSize + dataSize;
  const out = new Uint8Array(total);
  const dv = new DataView(out.buffer);
  let dirPos = 0, strPos = dirSize, leafPos = dirSize + strSize, dataPos = dirSize + strSize + leafSize;
  const strOff = new Map<string, number>();
  const nameField = (k: Key) => {
    if (typeof k === 'number') return k;
    if (!strOff.has(k)) {
      strOff.set(k, strPos);
      dv.setUint16(strPos, k.length, true);
      for (let i = 0; i < k.length; i++) dv.setUint16(strPos + 2 + i * 2, k.charCodeAt(i), true);
      strPos += 2 + k.length * 2;
    }
    return (0x80000000 | strOff.get(k)!) >>> 0;
  };
  // escreve um diretório; devolve sua posição. Filhos são escritos em largura (tipos, depois nomes, depois idiomas)
  const header = (keys: Key[]) => {
    const at = dirPos;
    const named = keys.filter((k) => typeof k === 'string').length;
    dv.setUint16(at + 12, named, true); dv.setUint16(at + 14, keys.length - named, true);
    dirPos += countDir(keys.length);
    return at;
  };
  const root = header(types);
  const typeDirs = types.map((t) => header(sortKeys(tree.get(t)!)));
  types.forEach((t, ti) => {
    dv.setUint32(root + 16 + ti * 8, nameField(t), true);
    dv.setUint32(root + 16 + ti * 8 + 4, (0x80000000 | typeDirs[ti]) >>> 0, true);
  });
  types.forEach((t, ti) => {
    const names = tree.get(t)!;
    const nk = sortKeys(names);
    const nameDirs = nk.map((n) => header(sortKeys(names.get(n)!)));
    nk.forEach((n, ni) => {
      dv.setUint32(typeDirs[ti] + 16 + ni * 8, nameField(n), true);
      dv.setUint32(typeDirs[ti] + 16 + ni * 8 + 4, (0x80000000 | nameDirs[ni]) >>> 0, true);
      const langs = names.get(n)!;
      sortKeys(langs).forEach((l, li) => {
        const leaf = langs.get(l)!;
        dv.setUint32(nameDirs[ni] + 16 + li * 8, nameField(l), true);
        dv.setUint32(nameDirs[ni] + 16 + li * 8 + 4, leafPos, true);
        dv.setUint32(leafPos, rva + dataPos, true); dv.setUint32(leafPos + 4, leaf.data.length, true); dv.setUint32(leafPos + 8, leaf.codepage, true);
        leafPos += 16;
        out.set(leaf.data, dataPos);
        dataPos += align(leaf.data.length, 8);
      });
    });
  });
  void dirs;
  return out;
}

export async function replaceExeIcon(exe: Uint8Array, image: Blob): Promise<Uint8Array> {
  const dv = new DataView(exe.buffer, exe.byteOffset, exe.byteLength);
  const pe = dv.getUint32(0x3c, true);
  if (dv.getUint32(pe, true) !== 0x4550) throw new Error('não é um executável PE');
  const nsec = dv.getUint16(pe + 6, true), optSize = dv.getUint16(pe + 20, true);
  const opt = pe + 24;
  const pe32plus = dv.getUint16(opt, true) === 0x20b;
  const dd = opt + (pe32plus ? 112 : 96);
  const secAlign = dv.getUint32(opt + 32, true), fileAlign = dv.getUint32(opt + 36, true);
  if (dv.getUint32(dd + 4 * 8 + 4, true)) throw new Error('executável assinado (Authenticode): o ícone não pode ser trocado sem invalidar a assinatura');
  const sh = opt + optSize;
  const secs = [...Array(nsec)].map((_, i) => {
    const o = sh + i * 40;
    return { o, vsize: dv.getUint32(o + 8, true), va: dv.getUint32(o + 12, true), rawSize: dv.getUint32(o + 16, true), raw: dv.getUint32(o + 20, true) };
  });
  const rvaToOff = (rva: number) => { const s = secs.find((x) => rva >= x.va && rva < x.va + Math.max(x.vsize, x.rawSize)); if (!s) throw new Error('RVA fora das seções'); return rva - s.va + s.raw; };
  const rsrcRva = dv.getUint32(dd + 2 * 8, true);
  const tree: Tree = rsrcRva ? readTree(exe, rvaToOff(rsrcRva), rsrcRva, rvaToOff) : new Map();

  // ícone novo
  const oldGroups = tree.get(RT_GROUP_ICON);
  const groupName: Key = oldGroups?.size ? [...oldGroups.keys()][0] : 1;
  const lang: Key = oldGroups?.size ? [...[...oldGroups.values()][0].keys()][0] : 1033;
  const sizes = [16, 32, 48, 256];
  const icons = new Map<Key, Map<Key, Leaf>>();
  const grp = new Uint8Array(6 + sizes.length * 14);
  const gv = new DataView(grp.buffer);
  gv.setUint16(2, 1, true); gv.setUint16(4, sizes.length, true);
  for (let i = 0; i < sizes.length; i++) {
    const png = await iconPng(image, sizes[i]);
    icons.set(i + 1, new Map([[lang, { data: png, codepage: 0 }]]));
    const e = 6 + i * 14;
    grp[e] = sizes[i] >= 256 ? 0 : sizes[i]; grp[e + 1] = sizes[i] >= 256 ? 0 : sizes[i];
    gv.setUint16(e + 4, 1, true); gv.setUint16(e + 6, 32, true); gv.setUint32(e + 8, png.length, true); gv.setUint16(e + 12, i + 1, true);
  }
  tree.set(RT_ICON, icons);
  tree.set(RT_GROUP_ICON, new Map([[groupName, new Map([[lang, { data: grp, codepage: 0 }]])]]));

  // seção nova no fim
  const last = secs.reduce((a, b) => (b.va > a.va ? b : a));
  const newRva = align(last.va + Math.max(last.vsize, last.rawSize), secAlign);
  const body = writeTree(tree, newRva);
  const headerEnd = sh + (nsec + 1) * 40;
  const firstRaw = Math.min(...secs.map((s) => s.raw).filter(Boolean));
  if (headerEnd > firstRaw) throw new Error('sem espaço no cabeçalho PE para uma seção nova');
  const imageEnd = Math.max(...secs.map((s) => s.raw + s.rawSize));
  const rawAt = align(imageEnd, fileAlign);
  const rawSize = align(body.length, fileAlign);
  const out = new Uint8Array(rawAt + rawSize);
  out.set(exe.subarray(0, imageEnd)); // descarta overlay antigo (o .love é anexado depois)
  out.set(body, rawAt);
  const ov = new DataView(out.buffer);
  const s = sh + nsec * 40;
  out.set(new TextEncoder().encode('.rsrc2\0\0'), s);
  ov.setUint32(s + 8, body.length, true); ov.setUint32(s + 12, newRva, true);
  ov.setUint32(s + 16, rawSize, true); ov.setUint32(s + 20, rawAt, true);
  ov.setUint32(s + 36, 0x40000040, true); // dados inicializados, leitura
  ov.setUint16(pe + 6, nsec + 1, true);
  ov.setUint32(opt + 56, align(newRva + body.length, secAlign), true); // SizeOfImage
  ov.setUint32(dd + 2 * 8, newRva, true); ov.setUint32(dd + 2 * 8 + 4, body.length, true);
  ov.setUint32(opt + 64, 0, true); // CheckSum (opcional em .exe)
  return out;
}
