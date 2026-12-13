import { LuaMultiReturn } from '../../../runtime/lua';

/** handle registry shared by all love.* modules (Lua holds integer ids) */
export class Handles {
  private next = 1;
  private map = new Map<number, any>();
  add(o: any): number { const id = this.next++; this.map.set(id, o); return id; }
  get<T = any>(id: number): T | undefined { return this.map.get(id); }
  must<T = any>(id: number, what = 'objeto'): T {
    const o = this.map.get(id);
    if (o === undefined) throw new Error(`${what} inválido ou liberado (id ${id})`);
    return o;
  }
  release(id: number) { const o = this.map.get(id); o?.dispose?.(); this.map.delete(id); }
  values() { return this.map.values(); }
  clear() { for (const o of this.map.values()) o?.dispose?.(); this.map.clear(); }
}

/** several return values for Lua */
export function multi(...v: unknown[]): LuaMultiReturn { return LuaMultiReturn.of(...v.map((x) => (x === null ? undefined : x))) as LuaMultiReturn; }

/** 2D affine matrix [a c e; b d f] (same layout as CanvasRenderingContext2D.setTransform) */
export interface Mat { a: number; b: number; c: number; d: number; e: number; f: number }
export const ident = (): Mat => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 });
export const copyMat = (m: Mat): Mat => ({ a: m.a, b: m.b, c: m.c, d: m.d, e: m.e, f: m.f });
/** m = m * n */
export function mulInto(m: Mat, a: number, b: number, c: number, d: number, e: number, f: number): Mat {
  const A = m.a * a + m.c * b, B = m.b * a + m.d * b;
  const C = m.a * c + m.c * d, D = m.b * c + m.d * d;
  const E = m.a * e + m.c * f + m.e, F = m.b * e + m.d * f + m.f;
  m.a = A; m.b = B; m.c = C; m.d = D; m.e = E; m.f = F;
  return m;
}
export function mul(m: Mat, n: Mat): Mat { return mulInto(copyMat(m), n.a, n.b, n.c, n.d, n.e, n.f); }
/** LÖVE draw transform: T(x,y) R(r) S(sx,sy) K(kx,ky) T(-ox,-oy) */
export function local(x: number, y: number, r: number, sx: number, sy: number, ox: number, oy: number, kx: number, ky: number): Mat {
  const c = Math.cos(r), s = Math.sin(r);
  const a = c * sx - s * sy * ky;
  const b = s * sx + c * sy * ky;
  const cc = c * sx * kx - s * sy;
  const d = s * sx * kx + c * sy;
  return { a, b, c: cc, d, e: x - ox * a - oy * cc, f: y - ox * b - oy * d };
}
export function invert(m: Mat): Mat {
  const det = m.a * m.d - m.b * m.c || 1e-12;
  const a = m.d / det, b = -m.b / det, c = -m.c / det, d = m.a / det;
  return { a, b, c, d, e: -(a * m.e + c * m.f), f: -(b * m.e + d * m.f) };
}

/** Lua tables arrive as arrays when sequential and as objects otherwise ({} for empty) */
export function arr<T = any>(v: unknown): T[] {
  if (Array.isArray(v)) return v as T[];
  if (v && typeof v === 'object') {
    const out: T[] = [];
    for (const [k, x] of Object.entries(v as Record<string, T>)) { const i = +k; if (Number.isInteger(i) && i >= 1) out[i - 1] = x; }
    return out;
  }
  return [];
}

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const nz = (v: unknown, d = 0): number => (typeof v === 'number' && !Number.isNaN(v) ? v : d);
export function rgbaCss(r: number, g: number, b: number, a: number): string {
  return `rgba(${Math.round(clamp01(r) * 255)},${Math.round(clamp01(g) * 255)},${Math.round(clamp01(b) * 255)},${clamp01(a)})`;
}

export const IMAGE_EXT = /\.(png|jpe?g|gif|bmp|webp|tga)$/i;
export const AUDIO_EXT = /\.(ogg|mp3|wav|flac|m4a|aac|opus)$/i;
export const FONT_EXT = /\.(ttf|otf|woff2?)$/i;

export function mimeOf(path: string): string {
  const ext = path.split('.').pop()!.toLowerCase();
  return ({
    png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', webp: 'image/webp',
    ogg: 'audio/ogg', mp3: 'audio/mpeg', wav: 'audio/wav', flac: 'audio/flac', m4a: 'audio/mp4', aac: 'audio/aac', opus: 'audio/ogg',
    ttf: 'font/ttf', otf: 'font/otf', woff: 'font/woff', woff2: 'font/woff2',
  } as Record<string, string>)[ext] ?? 'application/octet-stream';
}
