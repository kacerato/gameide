/**
 * Edição do AndroidManifest.xml de um App Bundle (AAB), que é um XmlNode em protobuf
 * (Resources.proto do aapt2). Mesmo contrato de axml.ts. Só decodifica as mensagens
 * que precisa (XmlNode, XmlElement, XmlAttribute); o resto passa como bytes.
 */
import { ATTR, ORIENTATION, type ManifestPatch } from './axml';

type Field = { n: number; w: number; v: number | Uint8Array };

function readVarint(b: Uint8Array, p: number): [number, number] {
  let r = 0, s = 0, c: number;
  do { c = b[p++]; r += (c & 0x7f) * 2 ** s; s += 7; } while (c & 0x80);
  return [r, p];
}
function parse(b: Uint8Array): Field[] {
  const out: Field[] = [];
  let p = 0;
  while (p < b.length) {
    let key: number; [key, p] = readVarint(b, p);
    const n = Math.floor(key / 8), w = key & 7;
    if (w === 0) { let v: number; [v, p] = readVarint(b, p); out.push({ n, w, v }); }
    else if (w === 2) { let len: number; [len, p] = readVarint(b, p); out.push({ n, w, v: b.subarray(p, p + len) }); p += len; }
    else if (w === 5) { out.push({ n, w, v: b.subarray(p, p + 4) }); p += 4; }
    else if (w === 1) { out.push({ n, w, v: b.subarray(p, p + 8) }); p += 8; }
    else throw new Error('protobuf: tipo de campo não suportado');
  }
  return out;
}
function varint(v: number): number[] {
  const out: number[] = [];
  if (v < 0) v = 2 ** 64 + v; // int32 negativo vira 10 bytes no protobuf
  while (v >= 0x80) { out.push((v % 128) | 0x80); v = Math.floor(v / 128); }
  out.push(v);
  return out;
}
function encode(fields: Field[]): Uint8Array {
  const parts: number[][] = [];
  const blobs: Uint8Array[] = [];
  let total = 0;
  for (const f of fields) {
    const head = varint(f.n * 8 + f.w);
    if (f.w === 0) { const v = varint(f.v as number); parts.push([...head, ...v]); blobs.push(new Uint8Array(0)); total += head.length + v.length; }
    else if (f.w === 2) { const d = f.v as Uint8Array; const l = varint(d.length); parts.push([...head, ...l]); blobs.push(d); total += head.length + l.length + d.length; }
    else { const d = f.v as Uint8Array; parts.push(head); blobs.push(d); total += head.length + d.length; }
  }
  const out = new Uint8Array(total);
  let p = 0;
  for (let i = 0; i < parts.length; i++) { out.set(parts[i], p); p += parts[i].length; out.set(blobs[i], p); p += blobs[i].length; }
  return out;
}
const te = new TextEncoder(), td = new TextDecoder();
const str = (f: Field | undefined) => f && f.w === 2 ? td.decode(f.v as Uint8Array) : '';
const get = (fs: Field[], n: number) => fs.find((f) => f.n === n);

/** Item { prim = 7 { int_decimal_value = 6 } } */
const intItem = (v: number) => encode([{ n: 7, w: 2, v: encode([{ n: 6, w: 0, v }]) }]);
/** Item { str = 2 { value = 1 } } */
const strItem = (s: string) => encode([{ n: 2, w: 2, v: encode([{ n: 1, w: 2, v: te.encode(s) }]) }]);

export function patchProtoManifest(input: Uint8Array, patch: ManifestPatch): Uint8Array {
  const renamePkg = (s: string) => patch.packageId && (s === patch.fromPackage || s.startsWith(patch.fromPackage + '.') || s.startsWith(patch.fromPackage + '_'))
    ? patch.packageId + s.slice(patch.fromPackage.length) : s;

  function attr(el: string, a: Field[], metaKey: string | null): Field[] {
    const id = (get(a, 5)?.v as number) ?? 0;
    const name = str(get(a, 2));
    const set = (value: string, item: Uint8Array | null) => {
      const rest = a.filter((f) => f.n !== 3 && f.n !== 6);
      rest.push({ n: 3, w: 2, v: te.encode(value) });
      if (item) rest.push({ n: 6, w: 2, v: item });
      return rest.sort((x, y) => x.n - y.n);
    };
    if (el === 'manifest' && id === ATTR.versionCode && patch.versionCode != null) return set(String(patch.versionCode), intItem(patch.versionCode));
    if (el === 'manifest' && id === ATTR.versionName && patch.versionName) return set(patch.versionName, strItem(patch.versionName));
    if ((el === 'application' || el === 'activity') && id === ATTR.label && patch.label) return set(patch.label, strItem(patch.label));
    if (el === 'uses-sdk' && id === ATTR.minSdkVersion && patch.minSdk && patch.minSdk > Number(str(get(a, 3)) || 0)) return set(String(patch.minSdk), intItem(patch.minSdk));
    if (el === 'activity' && id === ATTR.screenOrientation && patch.orientation && patch.orientation in ORIENTATION) return set(patch.orientation, intItem(ORIENTATION[patch.orientation]));
    if (el === 'meta-data' && id === ATTR.value && metaKey && patch.metaData && metaKey in patch.metaData) return set(patch.metaData[metaKey], strItem(patch.metaData[metaKey]));
    const value = str(get(a, 3));
    const renamed = renamePkg(value);
    if (renamed !== value && !get(a, 6)) return set(renamed, null);
    if (renamed !== value) return set(renamed, strItem(renamed));
    void name;
    return a;
  }

  function element(e: Field[]): Field[] {
    const name = str(get(e, 3));
    let metaKey: string | null = null;
    if (name === 'meta-data') {
      for (const f of e) if (f.n === 4) { const a = parse(f.v as Uint8Array); if (get(a, 5)?.v === ATTR.name) metaKey = str(get(a, 3)); }
    }
    return e.map((f) => {
      if (f.n === 4 && f.w === 2) return { ...f, v: encode(attr(name, parse(f.v as Uint8Array), metaKey)) };
      if (f.n === 5 && f.w === 2) return { ...f, v: encode(node(parse(f.v as Uint8Array))) };
      return f;
    });
  }
  function node(n: Field[]): Field[] {
    return n.map((f) => f.n === 1 && f.w === 2 ? { ...f, v: encode(element(parse(f.v as Uint8Array))) } : f);
  }
  return encode(node(parse(input)));
}
