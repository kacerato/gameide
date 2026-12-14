/**
 * Zip mínimo para reempacotar runners sem recomprimir: lê as entradas como estão
 * (dados já comprimidos + atributos), permite trocar/remover/adicionar e grava de
 * novo alinhando as entradas sem compressão (zipalign: 4 bytes, .so em 16 KiB).
 * Preserva atributos Unix (bit de execução, links simbólicos do .app do macOS).
 */

export interface ZipEntry {
  name: string;
  /** 0 = STORE, 8 = DEFLATE */
  method: number;
  crc: number;
  size: number;
  /** dados como ficam no arquivo (comprimidos se method = 8) */
  raw: Uint8Array;
  time: number;
  date: number;
  /** atributos externos (Unix nos 16 bits altos quando madeBy >> 8 = 3) */
  attr: number;
  madeBy: number;
}

const te = new TextEncoder();
const td = new TextDecoder();

let CRC_TABLE: Uint32Array | null = null;
export function crc32(data: Uint8Array, crc = 0): number {
  if (!CRC_TABLE) {
    CRC_TABLE = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      CRC_TABLE[n] = c >>> 0;
    }
  }
  let c = ~crc >>> 0;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return ~c >>> 0;
}

async function stream(data: Uint8Array, t: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Response(new Blob([data as BlobPart]).stream().pipeThrough(t));
  return new Uint8Array(await out.arrayBuffer());
}
export const deflateRaw = (d: Uint8Array) => stream(d, new CompressionStream('deflate-raw'));
export const inflateRaw = (d: Uint8Array) => stream(d, new DecompressionStream('deflate-raw'));

/** conteúdo descomprimido da entrada */
export async function entryData(e: ZipEntry): Promise<Uint8Array> {
  if (e.method === 0) return e.raw;
  if (e.method === 8) return inflateRaw(e.raw);
  throw new Error(`${e.name}: método de compressão ${e.method} não suportado`);
}

export function readZip(buf: Uint8Array): ZipEntry[] {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 0xffff); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('Arquivo zip inválido (fim do diretório não encontrado)');
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const entries: ZipEntry[] = [];
  for (let i = 0; i < count; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('Diretório central do zip corrompido');
    const madeBy = dv.getUint16(p + 4, true);
    const flags = dv.getUint16(p + 8, true);
    const method = dv.getUint16(p + 10, true);
    const time = dv.getUint16(p + 12, true), date = dv.getUint16(p + 14, true);
    const crc = dv.getUint32(p + 16, true);
    const csize = dv.getUint32(p + 20, true), size = dv.getUint32(p + 24, true);
    const nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
    const attr = dv.getUint32(p + 38, true);
    const local = dv.getUint32(p + 42, true);
    const name = (flags & 0x800 ? td : new TextDecoder('latin1')).decode(buf.subarray(p + 46, p + 46 + nlen));
    if (csize === 0xffffffff || local === 0xffffffff) throw new Error('Zip64 não suportado');
    const lnlen = dv.getUint16(local + 26, true), lxlen = dv.getUint16(local + 28, true);
    const start = local + 30 + lnlen + lxlen;
    entries.push({ name, method, crc, size, raw: buf.subarray(start, start + csize), time, date, attr, madeBy });
    p += 46 + nlen + xlen + clen;
  }
  return entries;
}

function dosTime(d = new Date(1981, 0, 1, 1, 1, 2)) {
  return {
    time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
    date: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  };
}

/** nova entrada a partir do conteúdo; comprime com DEFLATE quando vale a pena */
export async function makeEntry(name: string, data: Uint8Array, opts: { store?: boolean; mode?: number } = {}): Promise<ZipEntry> {
  const { time, date } = dosTime();
  const crc = crc32(data);
  let method = 0, raw = data;
  if (!opts.store && data.length > 64) {
    const c = await deflateRaw(data);
    if (c.length < data.length * 0.95) { method = 8; raw = c; }
  }
  // sem modo: entrada "DOS" (APK/AAB); com modo: atributos Unix (pacotes desktop)
  if (opts.mode == null) return { name, method, crc, size: data.length, raw, time, date, attr: 0, madeBy: 20 };
  return { name, method, crc, size: data.length, raw, time, date, attr: (opts.mode << 16) >>> 0, madeBy: (3 << 8) | 20 };
}

export interface WriteOptions {
  /** alinhamento de entradas STORE (apk: 4, .so: 16384). 0 = não alinha */
  align?: (e: ZipEntry) => number;
}

export const apkAlign = (e: ZipEntry) => e.method !== 0 ? 0 : e.name.endsWith('.so') ? 16384 : 4;

export function writeZip(entries: ZipEntry[], opts: WriteOptions = {}): Uint8Array {
  const names = entries.map((e) => te.encode(e.name));
  let total = 22;
  for (let i = 0; i < entries.length; i++) total += 30 + names[i].length + entries[i].raw.length + 46 + names[i].length + 16400;
  const out = new Uint8Array(total);
  const dv = new DataView(out.buffer);
  let p = 0;
  const offsets: number[] = [];
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i], n = names[i];
    offsets.push(p);
    const a = opts.align?.(e) ?? 0;
    let pad = 0;
    if (a > 1) {
      const dataAt = p + 30 + n.length;
      pad = (a - (dataAt % a)) % a;
    }
    dv.setUint32(p, 0x04034b50, true);
    dv.setUint16(p + 4, e.method === 8 ? 20 : 10, true);
    dv.setUint16(p + 6, 0x800, true);
    dv.setUint16(p + 8, e.method, true);
    dv.setUint16(p + 10, e.time, true); dv.setUint16(p + 12, e.date, true);
    dv.setUint32(p + 14, e.crc, true);
    dv.setUint32(p + 18, e.raw.length, true); dv.setUint32(p + 22, e.size, true);
    dv.setUint16(p + 26, n.length, true); dv.setUint16(p + 28, pad, true);
    out.set(n, p + 30);
    p += 30 + n.length + pad; // padding = zeros no campo extra
    out.set(e.raw, p);
    p += e.raw.length;
  }
  const cd = p;
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i], n = names[i];
    dv.setUint32(p, 0x02014b50, true);
    dv.setUint16(p + 4, e.madeBy, true);
    dv.setUint16(p + 6, e.method === 8 ? 20 : 10, true);
    dv.setUint16(p + 8, 0x800, true);
    dv.setUint16(p + 10, e.method, true);
    dv.setUint16(p + 12, e.time, true); dv.setUint16(p + 14, e.date, true);
    dv.setUint32(p + 16, e.crc, true);
    dv.setUint32(p + 20, e.raw.length, true); dv.setUint32(p + 24, e.size, true);
    dv.setUint16(p + 28, n.length, true);
    dv.setUint32(p + 38, e.attr, true);
    dv.setUint32(p + 42, offsets[i], true);
    out.set(n, p + 46);
    p += 46 + n.length;
  }
  dv.setUint32(p, 0x06054b50, true);
  dv.setUint16(p + 8, entries.length, true); dv.setUint16(p + 10, entries.length, true);
  dv.setUint32(p + 12, p - cd, true); dv.setUint32(p + 16, cd, true);
  p += 22;
  return out.slice(0, p);
}

/** atalhos */
export const utf8 = (s: string) => te.encode(s);
export const text = (b: Uint8Array) => td.decode(b);
