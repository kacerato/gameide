/** love.math helpers: LÖVE-compatible RandomGenerator, simplex noise, triangulation */

const M64 = (1n << 64n) - 1n;

/** xorshift64* exactly like LÖVE's RandomGenerator (same sequences for the same seed) */
export class Rng {
  private state = 0n;
  private seedLo = 0; private seedHi = 0;
  private lastNormal: number | null = null;

  setSeed(lo: number, hi?: number | null) {
    let s: bigint;
    if (hi == null) { s = BigInt.asUintN(64, BigInt(Math.trunc(lo))); this.seedLo = Number(s & 0xffffffffn); this.seedHi = Number(s >> 32n); }
    else { this.seedLo = lo >>> 0; this.seedHi = hi >>> 0; s = (BigInt(this.seedHi) << 32n) | BigInt(this.seedLo); }
    for (let i = 0; i < 2; i++) {
      s ^= s >> 33n; s = (s * 0xff51afd7ed558ccdn) & M64;
      s ^= s >> 33n; s = (s * 0xc4ceb9fe1a85ec53n) & M64;
      s ^= s >> 33n;
    }
    this.state = s;
    this.lastNormal = null;
  }
  private rand(): bigint {
    let s = this.state;
    s ^= s >> 12n; s ^= (s << 25n) & M64; s ^= s >> 27n;
    this.state = s;
    return (s * 2685821657736338717n) & M64;
  }
  random(): number {
    const r = this.rand();
    const bits = (0x3ffn << 52n) | (r >> 12n);
    const buf = new DataView(new ArrayBuffer(8));
    buf.setBigUint64(0, bits);
    return buf.getFloat64(0) - 1;
  }
  normal(sd: number, mean: number): number {
    if (this.lastNormal != null) { const r = this.lastNormal; this.lastNormal = null; return r * sd + mean; }
    const r = Math.sqrt(-2 * Math.log(1 - this.random()));
    const phi = 2 * Math.PI * (1 - this.random());
    this.lastNormal = r * Math.cos(phi);
    return r * Math.sin(phi) * sd + mean;
  }
  getSeed(): [number, number] { return [this.seedLo, this.seedHi]; }
  getState(): string { return '0x' + this.state.toString(16).padStart(16, '0'); }
  setState(s: string) { this.state = BigInt.asUintN(64, BigInt(s.startsWith('0x') ? s : '0x' + s)); this.lastNormal = null; }
}

/* ----------------------------------------------- simplex noise (Gustavson) */
const grad3 = [[1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0], [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1], [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1]];
const p = [151, 160, 137, 91, 90, 15, 131, 13, 201, 95, 96, 53, 194, 233, 7, 225, 140, 36, 103, 30, 69, 142, 8, 99, 37, 240, 21, 10, 23, 190, 6, 148, 247, 120, 234, 75, 0, 26, 197, 62, 94, 252, 219, 203, 117, 35, 11, 32, 57, 177, 33, 88, 237, 149, 56, 87, 174, 20, 125, 136, 171, 168, 68, 175, 74, 165, 71, 134, 139, 48, 27, 166, 77, 146, 158, 231, 83, 111, 229, 122, 60, 211, 133, 230, 220, 105, 92, 41, 55, 46, 245, 40, 244, 102, 143, 54, 65, 25, 63, 161, 1, 216, 80, 73, 209, 76, 132, 187, 208, 89, 18, 169, 200, 196, 135, 130, 116, 188, 159, 86, 164, 100, 109, 198, 173, 186, 3, 64, 52, 217, 226, 250, 124, 123, 5, 202, 38, 147, 118, 126, 255, 82, 85, 212, 207, 206, 59, 227, 47, 16, 58, 17, 182, 189, 28, 42, 223, 183, 170, 213, 119, 248, 152, 2, 44, 154, 163, 70, 221, 153, 101, 155, 167, 43, 172, 9, 129, 22, 39, 253, 19, 98, 108, 110, 79, 113, 224, 232, 178, 185, 112, 104, 218, 246, 97, 228, 251, 34, 242, 193, 238, 210, 144, 12, 191, 179, 162, 241, 81, 51, 145, 235, 249, 14, 239, 107, 49, 192, 214, 31, 181, 199, 106, 157, 184, 84, 204, 176, 115, 121, 50, 45, 127, 4, 150, 254, 138, 236, 205, 93, 222, 114, 67, 29, 24, 72, 243, 141, 128, 195, 78, 66, 215, 61, 156, 180];
const perm = new Uint8Array(512);
for (let i = 0; i < 512; i++) perm[i] = p[i & 255];

function noise2(xin: number, yin: number): number {
  const F2 = 0.5 * (Math.sqrt(3) - 1), G2 = (3 - Math.sqrt(3)) / 6;
  const s = (xin + yin) * F2;
  const i = Math.floor(xin + s), j = Math.floor(yin + s);
  const t = (i + j) * G2;
  const x0 = xin - (i - t), y0 = yin - (j - t);
  const [i1, j1] = x0 > y0 ? [1, 0] : [0, 1];
  const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2, x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
  const ii = i & 255, jj = j & 255;
  const c = (x: number, y: number, gi: number) => { let tt = 0.5 - x * x - y * y; if (tt < 0) return 0; tt *= tt; const g = grad3[gi]; return tt * tt * (g[0] * x + g[1] * y); };
  const n0 = c(x0, y0, perm[ii + perm[jj]] % 12), n1 = c(x1, y1, perm[ii + i1 + perm[jj + j1]] % 12), n2 = c(x2, y2, perm[ii + 1 + perm[jj + 1]] % 12);
  return 70 * (n0 + n1 + n2);
}

function noise3(xin: number, yin: number, zin: number): number {
  const F3 = 1 / 3, G3 = 1 / 6;
  const s = (xin + yin + zin) * F3;
  const i = Math.floor(xin + s), j = Math.floor(yin + s), k = Math.floor(zin + s);
  const t = (i + j + k) * G3;
  const x0 = xin - (i - t), y0 = yin - (j - t), z0 = zin - (k - t);
  let i1, j1, k1, i2, j2, k2;
  if (x0 >= y0) {
    if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; } else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; } else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; }
  } else {
    if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; } else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; } else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
  }
  const x1 = x0 - i1 + G3, y1 = y0 - j1 + G3, z1 = z0 - k1 + G3;
  const x2 = x0 - i2 + 2 * G3, y2 = y0 - j2 + 2 * G3, z2 = z0 - k2 + 2 * G3;
  const x3 = x0 - 1 + 3 * G3, y3 = y0 - 1 + 3 * G3, z3 = z0 - 1 + 3 * G3;
  const ii = i & 255, jj = j & 255, kk = k & 255;
  const c = (x: number, y: number, z: number, gi: number) => { let tt = 0.6 - x * x - y * y - z * z; if (tt < 0) return 0; tt *= tt; const g = grad3[gi]; return tt * tt * (g[0] * x + g[1] * y + g[2] * z); };
  const n0 = c(x0, y0, z0, perm[ii + perm[jj + perm[kk]]] % 12);
  const n1 = c(x1, y1, z1, perm[ii + i1 + perm[jj + j1 + perm[kk + k1]]] % 12);
  const n2 = c(x2, y2, z2, perm[ii + i2 + perm[jj + j2 + perm[kk + k2]]] % 12);
  const n3 = c(x3, y3, z3, perm[ii + 1 + perm[jj + 1 + perm[kk + 1]]] % 12);
  return 32 * (n0 + n1 + n2 + n3);
}

/** love.math.noise: simplex noise mapped to [0, 1] */
export function loveNoise(x: number, y?: number | null, z?: number | null, w?: number | null): number {
  let n: number;
  if (y == null) n = noise2(x, 0.5);
  else if (z == null) n = noise2(x, y);
  else if (w == null) n = noise3(x, y, z);
  else n = (noise3(x, y, z) + noise3(y + 31.7, z + 17.3, w)) / 2;
  return Math.max(0, Math.min(1, n * 0.5 + 0.5));
}

/** ear clipping; returns [{x1,y1,x2,y2,x3,y3}...] as Lua-friendly arrays */
export function triangulate(flat: number[]): number[][] {
  const pts: [number, number][] = [];
  for (let i = 0; i + 1 < flat.length; i += 2) pts.push([flat[i], flat[i + 1]]);
  if (pts.length < 3) throw new Error('Polígono precisa de pelo menos 3 vértices');
  if (pts.length === 3) return [flat.slice(0, 6)];
  let area = 0;
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; }
  const idx = pts.map((_, i) => i);
  if (area < 0) idx.reverse();
  const out: number[][] = [];
  const cross = (a: [number, number], b: [number, number], c: [number, number]) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const inside = (p: [number, number], a: [number, number], b: [number, number], c: [number, number]) => cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0;
  let guard = 0;
  while (idx.length > 3 && guard++ < 10000) {
    let clipped = false;
    for (let i = 0; i < idx.length; i++) {
      const ia = idx[(i + idx.length - 1) % idx.length], ib = idx[i], ic = idx[(i + 1) % idx.length];
      const a = pts[ia], b = pts[ib], c = pts[ic];
      if (cross(a, b, c) <= 0) continue;
      let ok = true;
      for (const j of idx) if (j !== ia && j !== ib && j !== ic && inside(pts[j], a, b, c)) { ok = false; break; }
      if (!ok) continue;
      out.push([a[0], a[1], b[0], b[1], c[0], c[1]]);
      idx.splice(i, 1);
      clipped = true;
      break;
    }
    if (!clipped) throw new Error('Não foi possível triangular o polígono (auto-interseção?)');
  }
  const [a, b, c] = idx.map((i) => pts[i]);
  out.push([a[0], a[1], b[0], b[1], c[0], c[1]]);
  return out;
}

/** small sync hashes for love.data.hash (sha1 / sha256), returned as hex (Lua converts to raw bytes) */
export function hash(fn: string, s: string): string | undefined {
  const bytes = new TextEncoder().encode(s);
  let out: number[] | undefined;
  if (fn === 'sha256') out = sha256(bytes);
  else if (fn === 'sha1') out = sha1(bytes);
  if (!out) return undefined;
  return out.map((b) => b.toString(16).padStart(2, '0')).join('');
}

function pad(bytes: Uint8Array, bigEndian = true): DataView {
  const l = bytes.length;
  const n = ((l + 9 + 63) >> 6) << 6;
  const buf = new Uint8Array(n);
  buf.set(bytes);
  buf[l] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(n - 4, (l * 8) >>> 0, !bigEndian ? true : false);
  dv.setUint32(n - 8, Math.floor((l * 8) / 2 ** 32), !bigEndian ? true : false);
  return dv;
}
function sha256(bytes: Uint8Array): number[] {
  const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const dv = pad(bytes);
  const W = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < dv.byteLength; o += 64) {
    for (let i = 0; i < 16; i++) W[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) >>> 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }
  return H.flatMap((x) => [x >>> 24, (x >>> 16) & 255, (x >>> 8) & 255, x & 255]);
}
function sha1(bytes: Uint8Array): number[] {
  const H = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0];
  const dv = pad(bytes);
  const W = new Uint32Array(80);
  const rotl = (x: number, n: number) => (x << n) | (x >>> (32 - n));
  for (let o = 0; o < dv.byteLength; o += 64) {
    for (let i = 0; i < 16; i++) W[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 80; i++) W[i] = rotl(W[i - 3] ^ W[i - 8] ^ W[i - 14] ^ W[i - 16], 1);
    let [a, b, c, d, e] = H;
    for (let i = 0; i < 80; i++) {
      const [f, k] = i < 20 ? [(b & c) | (~b & d), 0x5a827999] : i < 40 ? [b ^ c ^ d, 0x6ed9eba1] : i < 60 ? [(b & c) | (b & d) | (c & d), 0x8f1bbcdc] : [b ^ c ^ d, 0xca62c1d6];
      const t = (rotl(a, 5) + f + e + k + W[i]) >>> 0;
      e = d; d = c; c = rotl(b, 30) >>> 0; b = a; a = t;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0; H[4] = (H[4] + e) >>> 0;
  }
  return H.flatMap((x) => [x >>> 24, (x >>> 16) & 255, (x >>> 8) & 255, x & 255]);
}
