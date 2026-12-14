/**
 * Edição do AndroidManifest.xml binário (formato AXML do aapt2) de um runner.
 * Troca o ID do pacote (em todas as strings que começam com o ID do runner, como
 * authorities de providers), versionCode/versionName, rótulo (vira texto literal),
 * orientação e valores de <meta-data>. Os índices de strings existentes nunca mudam:
 * strings novas entram no fim do pool, então os nós XML e o mapa de recursos continuam válidos.
 */

export interface ManifestPatch {
  /** ID do pacote no runner (ex.: org.gameide.runner.love) */
  fromPackage: string;
  packageId?: string;
  versionCode?: number;
  versionName?: string;
  label?: string;
  /** android:minSdkVersion (a assinatura v1 com SHA-256 exige 18+) */
  minSdk?: number;
  /** valor de android:screenOrientation */
  orientation?: string;
  /** android:value de <meta-data android:name="..."> */
  metaData?: Record<string, string>;
}

export const ATTR = {
  label: 0x01010001, name: 0x01010003, value: 0x01010024, screenOrientation: 0x0101001e,
  versionCode: 0x0101021b, versionName: 0x0101021c, minSdkVersion: 0x0101020c, targetSdkVersion: 0x01010270,
} as const;

export const ORIENTATION: Record<string, number> = {
  landscape: 0, portrait: 1, user: 2, behind: 3, sensor: 4, nosensor: 5, sensorLandscape: 6, sensorPortrait: 7,
  reverseLandscape: 8, reversePortrait: 9, fullSensor: 10, userLandscape: 11, userPortrait: 12, fullUser: 13, locked: 14,
};

const TYPE_STRING = 0x03, TYPE_INT_DEC = 0x10;

interface Pool { strings: string[]; utf8: boolean; styles: Uint8Array; styleOffsets: number[]; flags: number }

function readPool(b: Uint8Array, at: number): Pool {
  const dv = new DataView(b.buffer, b.byteOffset + at);
  const headerSize = dv.getUint16(2, true);
  const count = dv.getUint32(8, true), styleCount = dv.getUint32(12, true), flags = dv.getUint32(16, true);
  const stringsStart = dv.getUint32(20, true), stylesStart = dv.getUint32(24, true), size = dv.getUint32(4, true);
  const utf8 = (flags & 0x100) !== 0;
  const strings: string[] = [];
  const dec8 = new TextDecoder('utf-8'), dec16 = new TextDecoder('utf-16le');
  for (let i = 0; i < count; i++) {
    let p = stringsStart + dv.getUint32(headerSize + i * 4, true);
    if (utf8) {
      p += dv.getUint8(p) & 0x80 ? 2 : 1; // comprimento em caracteres
      let len = dv.getUint8(p);
      if (len & 0x80) { len = ((len & 0x7f) << 8) | dv.getUint8(p + 1); p += 2; } else p += 1;
      strings.push(dec8.decode(b.subarray(at + p, at + p + len)));
    } else {
      let len = dv.getUint16(p, true);
      if (len & 0x8000) { len = ((len & 0x7fff) << 16) | dv.getUint16(p + 2, true); p += 4; } else p += 2;
      strings.push(dec16.decode(b.subarray(at + p, at + p + len * 2)));
    }
  }
  const styleOffsets: number[] = [];
  for (let i = 0; i < styleCount; i++) styleOffsets.push(dv.getUint32(headerSize + count * 4 + i * 4, true));
  const styles = styleCount ? b.slice(at + stylesStart, at + size) : new Uint8Array(0);
  return { strings, utf8, styles, styleOffsets, flags };
}

function writePool(pool: Pool): Uint8Array {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let len = 0;
  for (const s of pool.strings) {
    offsets.push(len);
    let chunk: Uint8Array;
    if (pool.utf8) {
      const bytes = enc.encode(s);
      const n = [...s].length; // aapt2 grava o número de unidades UTF-16; usado só como dica
      const u16 = s.length;
      const lenField = (v: number) => v > 0x7f ? [0x80 | (v >> 8), v & 0xff] : [v];
      void n;
      chunk = new Uint8Array([...lenField(u16), ...lenField(bytes.length), ...bytes, 0]);
    } else {
      const head = s.length > 0x7fff ? [0x8000 | (s.length >> 16), s.length & 0xffff] : [s.length];
      chunk = new Uint8Array((head.length + s.length + 1) * 2);
      const dv = new DataView(chunk.buffer);
      head.forEach((v, i) => dv.setUint16(i * 2, v, true));
      for (let i = 0; i < s.length; i++) dv.setUint16((head.length + i) * 2, s.charCodeAt(i), true);
    }
    parts.push(chunk); len += chunk.length;
  }
  const pad = (4 - (len % 4)) % 4;
  const headerSize = 28;
  const stringsStart = headerSize + pool.strings.length * 4 + pool.styleOffsets.length * 4;
  const stylesStart = pool.styleOffsets.length ? stringsStart + len + pad : 0;
  const size = stringsStart + len + pad + pool.styles.length;
  const out = new Uint8Array(size);
  const dv = new DataView(out.buffer);
  dv.setUint16(0, 0x0001, true); dv.setUint16(2, headerSize, true); dv.setUint32(4, size, true);
  dv.setUint32(8, pool.strings.length, true); dv.setUint32(12, pool.styleOffsets.length, true);
  dv.setUint32(16, pool.flags & ~1, true); // strings novas: o pool deixa de estar ordenado
  dv.setUint32(20, stringsStart, true); dv.setUint32(24, stylesStart, true);
  offsets.forEach((o, i) => dv.setUint32(headerSize + i * 4, o, true));
  pool.styleOffsets.forEach((o, i) => dv.setUint32(headerSize + offsets.length * 4 + i * 4, o, true));
  let p = stringsStart;
  for (const c of parts) { out.set(c, p); p += c.length; }
  if (pool.styles.length) out.set(pool.styles, stylesStart);
  return out;
}

interface Attr { at: number; ns: number; name: number; raw: number; type: number; data: number }
interface Element { name: string; attrs: Attr[] }

/** lê os elementos e atributos (posições absolutas para edição) */
function scan(b: Uint8Array, pool: Pool, resMap: number[]): Element[] {
  const dv = new DataView(b.buffer, b.byteOffset);
  const out: Element[] = [];
  let p = dv.getUint16(2, true);
  while (p < b.length) {
    const type = dv.getUint16(p, true), hsize = dv.getUint16(p + 2, true), size = dv.getUint32(p + 4, true);
    if (type === 0x0102) {
      const ext = p + hsize;
      const name = pool.strings[dv.getUint32(ext + 4, true)];
      const aStart = dv.getUint16(ext + 8, true), aSize = dv.getUint16(ext + 10, true), aCount = dv.getUint16(ext + 12, true);
      const attrs: Attr[] = [];
      for (let i = 0; i < aCount; i++) {
        const a = ext + aStart + i * aSize;
        attrs.push({ at: a, ns: dv.getInt32(a, true), name: dv.getUint32(a + 4, true), raw: dv.getInt32(a + 8, true), type: dv.getUint8(a + 15), data: dv.getUint32(a + 16, true) });
      }
      out.push({ name, attrs });
    }
    p += size;
  }
  void resMap;
  return out;
}

export function patchBinaryManifest(input: Uint8Array, patch: ManifestPatch): Uint8Array {
  const b = input.slice();
  const dv = new DataView(b.buffer);
  if (dv.getUint16(0, true) !== 0x0003) throw new Error('AndroidManifest.xml não está no formato binário');
  const poolAt = dv.getUint16(2, true);
  if (dv.getUint16(poolAt, true) !== 0x0001) throw new Error('AndroidManifest.xml sem tabela de strings');
  const poolSize = dv.getUint32(poolAt + 4, true);
  const pool = readPool(b, poolAt);
  const after = poolAt + poolSize;
  const resMap: number[] = [];
  if (dv.getUint16(after, true) === 0x0180) {
    const n = (dv.getUint32(after + 4, true) - 8) / 4;
    for (let i = 0; i < n; i++) resMap.push(dv.getUint32(after + 8 + i * 4, true));
  }
  const attrId = (a: Attr) => a.name < resMap.length ? resMap[a.name] : 0;
  const attrName = (a: Attr) => pool.strings[a.name];
  const added = new Map<string, number>();
  const str = (s: string) => {
    if (!added.has(s)) { added.set(s, pool.strings.length); pool.strings.push(s); }
    return added.get(s)!;
  };
  const setString = (a: Attr, s: string) => {
    const i = str(s);
    dv.setInt32(a.at + 8, i, true); dv.setUint8(a.at + 15, TYPE_STRING); dv.setUint32(a.at + 16, i, true);
  };
  const setInt = (a: Attr, v: number) => {
    dv.setInt32(a.at + 8, -1, true); dv.setUint8(a.at + 15, TYPE_INT_DEC); dv.setUint32(a.at + 16, v >>> 0, true);
  };

  const elements = scan(b, pool, resMap);
  // pacote: troca o prefixo em todas as strings (package, authorities, permissões dinâmicas)
  if (patch.packageId && patch.packageId !== patch.fromPackage) {
    const from = patch.fromPackage;
    pool.strings = pool.strings.map((s) => s === from || s.startsWith(from + '.') || s.startsWith(from + '_')
      ? patch.packageId + s.slice(from.length) : s);
  }
  for (const el of elements) {
    for (const a of el.attrs) {
      const id = attrId(a);
      if (el.name === 'manifest' && id === ATTR.versionCode && patch.versionCode != null) setInt(a, patch.versionCode);
      if (el.name === 'manifest' && id === ATTR.versionName && patch.versionName) setString(a, patch.versionName);
      if ((el.name === 'application' || el.name === 'activity') && id === ATTR.label && patch.label) {
        // só o rótulo do app e da activity principal (que têm rótulo); outras activities ficam como estão
        setString(a, patch.label);
      }
      if (el.name === 'uses-sdk' && id === ATTR.minSdkVersion && patch.minSdk && patch.minSdk > a.data) setInt(a, patch.minSdk); // só sobe: o runner sabe o mínimo dele
      if (el.name === 'activity' && id === ATTR.screenOrientation && patch.orientation && patch.orientation in ORIENTATION) {
        setInt(a, ORIENTATION[patch.orientation]);
      }
    }
    if (el.name === 'meta-data' && patch.metaData) {
      const nameAttr = el.attrs.find((a) => attrId(a) === ATTR.name);
      const key = nameAttr && nameAttr.type === TYPE_STRING ? pool.strings[nameAttr.data] : '';
      const valueAttr = el.attrs.find((a) => attrId(a) === ATTR.value);
      if (key && valueAttr && key in patch.metaData) setString(valueAttr, patch.metaData[key]);
    }
    void attrName;
  }
  const newPool = writePool(pool);
  const rest = b.subarray(after);
  const out = new Uint8Array(poolAt + newPool.length + rest.length);
  out.set(b.subarray(0, poolAt));
  out.set(newPool, poolAt);
  out.set(rest, poolAt + newPool.length);
  new DataView(out.buffer).setUint32(4, out.length, true);
  return out;
}

/** leitura simples para conferência/testes: pacote, versões e rótulo */
export function readManifestInfo(input: Uint8Array): { package: string; versionCode: number; versionName: string; label: string; orientation: number | null } {
  const dv = new DataView(input.buffer, input.byteOffset, input.byteLength);
  const poolAt = dv.getUint16(2, true);
  const pool = readPool(input, poolAt);
  const after = poolAt + dv.getUint32(poolAt + 4, true);
  const resMap: number[] = [];
  if (dv.getUint16(after, true) === 0x0180) {
    const n = (dv.getUint32(after + 4, true) - 8) / 4;
    for (let i = 0; i < n; i++) resMap.push(dv.getUint32(after + 8 + i * 4, true));
  }
  const info = { package: '', versionCode: 0, versionName: '', label: '', orientation: null as number | null };
  for (const el of scan(input, pool, resMap)) {
    for (const a of el.attrs) {
      const id = a.name < resMap.length ? resMap[a.name] : 0;
      const s = a.type === TYPE_STRING ? pool.strings[a.data] : '';
      if (el.name === 'manifest' && pool.strings[a.name] === 'package') info.package = s;
      if (el.name === 'manifest' && id === ATTR.versionCode) info.versionCode = a.data;
      if (el.name === 'manifest' && id === ATTR.versionName) info.versionName = s;
      if (el.name === 'application' && id === ATTR.label) info.label = s;
      if (el.name === 'activity' && id === ATTR.screenOrientation && info.orientation === null) info.orientation = a.data;
    }
  }
  return info;
}
