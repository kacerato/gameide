// Tela de pixels + PNG RGBA mínimo, sem dependências (node:zlib). Usado por todos os geradores de arte.
import { deflateSync, inflateSync } from 'node:zlib';
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc32 = (buf) => { let c = -1; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0); out.write(type, 4, 'ascii'); data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

/** '#rrggbb' ou '#rrggbbaa' -> [r,g,b,a] */
export function hex(h) {
  if (!h) return [0, 0, 0, 0];
  if (Array.isArray(h)) return h;
  const s = h.replace('#', '');
  const n = parseInt(s.length === 6 ? s + 'ff' : s, 16);
  return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
}
export const toHex = ([r, g, b, a = 255]) => '#' + [r, g, b, a].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
/** mistura duas cores (t = 0 -> a, 1 -> b) */
export function mix(a, b, t) { const x = hex(a), y = hex(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); }

/** gerador determinístico (LCG) */
export function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

export class Px {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint8ClampedArray(w * h * 4); }
  get(x, y) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return [0, 0, 0, 0]; const i = (y * this.w + x) * 4; return [this.d[i], this.d[i + 1], this.d[i + 2], this.d[i + 3]]; }
  a(x, y) { return this.get(x, y)[3]; }
  /** pinta um pixel; cores com alfa são misturadas por cima */
  set(x, y, c) {
    x = Math.floor(x); y = Math.floor(y);
    if (!c || x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const [r, g, b, a] = hex(c);
    if (a === 0) return;
    const i = (y * this.w + x) * 4;
    if (a === 255 || this.d[i + 3] === 0) { this.d[i] = r; this.d[i + 1] = g; this.d[i + 2] = b; this.d[i + 3] = a; return; }
    const t = a / 255;
    this.d[i] = r * t + this.d[i] * (1 - t); this.d[i + 1] = g * t + this.d[i + 1] * (1 - t); this.d[i + 2] = b * t + this.d[i + 2] * (1 - t);
    this.d[i + 3] = Math.max(this.d[i + 3], a);
  }
  /** substitui sem misturar (inclusive transparente) */
  put(x, y, c) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = (y * this.w + x) * 4; this.d.set(hex(c), i); }
  clear(x, y) { this.put(x, y, [0, 0, 0, 0]); }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
  hline(x, y, w, c) { this.rect(x, y, w, 1, c); }
  vline(x, y, h, c) { this.rect(x, y, 1, h, c); }
  line(x0, y0, x1, y1, c) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) this.set(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), c);
  }
  /** elipse cheia */
  oval(cx, cy, rx, ry, c) {
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++)
      for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
        const dx = (x + 0.5 - cx) / (rx + 0.01), dy = (y + 0.5 - cy) / (ry + 0.01);
        if (dx * dx + dy * dy <= 1) this.set(x, y, c);
      }
  }
  circle(cx, cy, r, c) { this.oval(cx, cy, r, r, c); }
  /** anel de 1 px */
  ring(cx, cy, r, c) {
    for (let k = 0; k < 360; k += 2) { const a = (k * Math.PI) / 180; this.set(Math.round(cx + Math.cos(a) * r - 0.5), Math.round(cy + Math.sin(a) * r - 0.5), c); }
  }
  /** polígono cheio (lista de [x,y]) */
  poly(pts, c) {
    const ys = pts.map((p) => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
      const xs = [];
      for (let i = 0; i < pts.length; i++) {
        const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
        const yc = y + 0.5;
        if ((y0 <= yc && y1 > yc) || (y1 <= yc && y0 > yc)) xs.push(x0 + ((yc - y0) / (y1 - y0)) * (x1 - x0));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x < Math.round(xs[i + 1]); x++) this.set(x, y, c);
    }
  }
  /** contorno de 1 px em volta do que já foi pintado, dentro da caixa */
  outline(c, x0 = 0, y0 = 0, w = this.w, h = this.h, diag = false) {
    const mark = [];
    const dirs = diag ? [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      if (this.a(x, y) > 0) continue;
      if (dirs.some(([dx, dy]) => { const nx = x + dx, ny = y + dy; return nx >= x0 && ny >= y0 && nx < x0 + w && ny < y0 + h && this.a(nx, ny) > 128; })) mark.push([x, y]);
    }
    for (const [x, y] of mark) this.set(x, y, c);
  }
  /** copia (com transparência) uma região de outra tela */
  blit(src, sx, sy, sw, sh, dx, dy, flip = false) {
    for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) {
      const p = src.get(sx + (flip ? sw - 1 - i : i), sy + j);
      if (p[3]) this.set(dx + i, dy + j, p);
    }
  }
  /** desenha a tela inteira em (dx, dy) */
  draw(src, dx, dy, flip = false) { this.blit(src, 0, 0, src.w, src.h, dx, dy, flip); }
  /** troca cada pixel opaco por uma cor (silhueta) */
  silhouette(c) { const o = new Px(this.w, this.h); for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (this.a(x, y) > 0) o.put(x, y, c); return o; }
  /** cópia girada (vizinho mais próximo) em torno de (cx, cy) */
  rotated(ang, cx = this.w / 2, cy = this.h / 2) {
    const o = new Px(this.w, this.h), c = Math.cos(-ang), s = Math.sin(-ang);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      const sx = Math.floor(cx + dx * c - dy * s), sy = Math.floor(cy + dx * s + dy * c);
      const p = this.get(sx, sy);
      if (p[3]) o.put(x, y, p);
    }
    return o;
  }
  /** cópia reduzida por um fator inteiro (pega o pixel mais frequente de cada bloco) */
  down(k) {
    const o = new Px(Math.floor(this.w / k), Math.floor(this.h / k));
    for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) {
      const cnt = new Map();
      for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const p = this.get(x * k + i, y * k + j); const key = p.join(','); cnt.set(key, (cnt.get(key) ?? 0) + 1); }
      let best = null, bn = 0;
      for (const [key, n] of cnt) { const al = +key.split(',')[3]; const score = al ? n + 0.5 : n * 0.9; if (score > bn) { bn = score; best = key; } }
      o.put(x, y, best.split(',').map(Number));
    }
    return o;
  }
  save(path) {
    mkdirSync(dirname(path), { recursive: true });
    const raw = Buffer.alloc((this.w * 4 + 1) * this.h);
    for (let y = 0; y < this.h; y++) {
      raw[y * (this.w * 4 + 1)] = 0;
      Buffer.from(this.d.buffer, y * this.w * 4, this.w * 4).copy(raw, y * (this.w * 4 + 1) + 1);
    }
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(this.w, 0); ihdr.writeUInt32BE(this.h, 4); ihdr[8] = 8; ihdr[9] = 6;
    writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
  }
}

/** lê PNG RGBA/RGB 8 bits não entrelaçado (para recompor arte retocada no editor de pixel art da IDE) */
export function readPng(path) {
  const b = readFileSync(path);
  let p = 8, w = 0, h = 0, ct = 6; const idat = [];
  while (p < b.length) {
    const len = b.readUInt32BE(p), type = b.toString('ascii', p + 4, p + 8), data = b.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); ct = data[9]; }
    if (type === 'IDAT') idat.push(data);
    p += 12 + len;
  }
  const bpp = ct === 6 ? 4 : 3, raw = inflateSync(Buffer.concat(idat)), out = new Px(w, h), stride = w * bpp;
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], line = Buffer.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? line[i - bpp] : 0, up = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      const pa = Math.abs(up - c), pb = Math.abs(a - c), pc = Math.abs(a + up - 2 * c);
      line[i] = (line[i] + [0, a, up, (a + up) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? up : c][f]) & 255;
    }
    for (let x = 0; x < w; x++) out.d.set([line[x * bpp], line[x * bpp + 1], line[x * bpp + 2], bpp === 4 ? line[x * bpp + 3] : 255], (y * w + x) * 4);
    prev = line;
  }
  return out;
}
