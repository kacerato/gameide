// Kit mínimo de pixel art do Correio de Balão (sem dependências: PNG RGBA via zlib do Node).
import { deflateSync, inflateSync } from 'node:zlib';
const awaitZlib = { inflateSync };
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function crc32(buf) { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0); out.write(type, 4, 'ascii'); data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

/** cor: número 0xRRGGBB ou string '#rrggbb' */
export const hex = (c) => typeof c === 'string' ? parseInt(c.replace('#', ''), 16) : c;
export const rgbaOf = (r, g, b, a = 255) => (((r & 255) << 24) | ((g & 255) << 16) | ((b & 255) << 8) | (a & 255)) >>> 0;
export const rgb = (c) => { c = hex(c); return [(c >> 16) & 255, (c >> 8) & 255, c & 255]; };
export const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return (Math.round(A[0] + (B[0] - A[0]) * t) << 16) | (Math.round(A[1] + (B[1] - A[1]) * t) << 8) | Math.round(A[2] + (B[2] - A[2]) * t); };

// matriz de Bayer 4×4 para pontilhado
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const dither = (x, y, t) => t * 16 > BAYER[(y & 3) * 4 + (x & 3)] + 0.5;

export class Pixels {
  constructor(w, h, bg = null) {
    this.w = w; this.h = h; this.d = new Uint32Array(w * h);
    if (bg != null) this.d.fill(rgbaOf(...rgb(bg), 255));
  }
  get(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.d[y * this.w + x]; }
  on(x, y) { return (this.get(x, y) & 255) > 0; }
  set(x, y, c, a = 255) {
    x = Math.floor(x); y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.d[y * this.w + x] = c == null ? 0 : rgbaOf(...rgb(c), a);
  }
  /** set com repetição horizontal (para camadas que emendam) */
  setW(x, y, c, a = 255) { this.set(((Math.floor(x) % this.w) + this.w) % this.w, y, c, a); }
  rect(x, y, w, h, c, a = 255) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c, a); }
  frame(x, y, w, h, c) { for (let i = 0; i < w; i++) { this.set(x + i, y, c); this.set(x + i, y + h - 1, c); } for (let j = 0; j < h; j++) { this.set(x, y + j, c); this.set(x + w - 1, y + j, c); } }
  disc(cx, cy, r, c) { for (let j = -Math.ceil(r); j <= r; j++) for (let i = -Math.ceil(r); i <= r; i++) if (i * i + j * j <= r * r + 0.3) this.set(cx + i, cy + j, c); }
  ellipse(cx, cy, rx, ry, c) { for (let j = -Math.ceil(ry); j <= ry; j++) for (let i = -Math.ceil(rx); i <= rx; i++) if ((i * i) / (rx * rx + 0.01) + (j * j) / (ry * ry + 0.01) <= 1.0) this.set(cx + i, cy + j, c); }
  line(x0, y0, x1, y1, c) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    let dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, e = dx + dy;
    for (;;) { this.set(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
  }
  /** mapa de caracteres; pal: { char: cor } ('.' e ' ' = transparente) */
  draw(x, y, rows, pal, flip = false) {
    rows.forEach((row, j) => [...row].forEach((ch, i) => {
      if (ch === '.' || ch === ' ') return;
      const c = pal[ch]; if (c === undefined) return;
      this.set(flip ? x + row.length - 1 - i : x + i, y + j, c);
    }));
  }
  stamp(src, x, y, flip = false) {
    for (let j = 0; j < src.h; j++) for (let i = 0; i < src.w; i++) {
      const v = src.d[j * src.w + i]; if (!(v & 255)) continue;
      const X = flip ? x + src.w - 1 - i : x + i, Y = y + j;
      if (X >= 0 && Y >= 0 && X < this.w && Y < this.h) this.d[Y * this.w + X] = v;
    }
  }
  clone() { const o = new Pixels(this.w, this.h); o.d.set(this.d); return o; }
  /** contorno de 1 px em volta dos pixels opacos (diag = inclui diagonais) */
  outline(c, diag = false) {
    const src = this.clone();
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (src.on(x, y)) continue;
      let n = src.on(x + 1, y) || src.on(x - 1, y) || src.on(x, y + 1) || src.on(x, y - 1);
      if (diag) n = n || src.on(x + 1, y + 1) || src.on(x - 1, y - 1) || src.on(x - 1, y + 1) || src.on(x + 1, y - 1);
      if (n) this.set(x, y, c);
    }
    return this;
  }
  map(fn) { for (let i = 0; i < this.d.length; i++) { const v = this.d[i]; if (v & 255) this.d[i] = fn(v >>> 24, (v >>> 16) & 255, (v >>> 8) & 255, v & 255) >>> 0; } return this; }
  png() {
    const raw = Buffer.alloc((this.w * 4 + 1) * this.h);
    for (let y = 0; y < this.h; y++) {
      raw[y * (this.w * 4 + 1)] = 0;
      for (let x = 0; x < this.w; x++) {
        const v = this.d[y * this.w + x], o = y * (this.w * 4 + 1) + 1 + x * 4;
        raw[o] = v >>> 24; raw[o + 1] = (v >>> 16) & 255; raw[o + 2] = (v >>> 8) & 255; raw[o + 3] = v & 255;
      }
    }
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(this.w, 0); ihdr.writeUInt32BE(this.h, 4); ihdr[8] = 8; ihdr[9] = 6;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
  }
  save(file) { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, this.png()); }
}

export function writeJson(file, data) { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(data, null, 1) + '\n'); }

/**
 * Empacota quadros de tamanhos variados em prateleiras e grava png + .atlas.json (+ .anim.json).
 * cells: [{ name, img }]; clips: [{ name, frames: [nomes], fps, mode }]
 */
export function pack(dir, rel, name, cells, clips, largura = 256, manterPng = false) {
  let x = 1, y = 1, linha = 0;
  const pos = [];
  for (const c of cells) {
    if (x + c.img.w + 1 > largura) { x = 1; y += linha + 1; linha = 0; }
    pos.push({ x, y }); x += c.img.w + 1; linha = Math.max(linha, c.img.h);
  }
  const h = y + linha + 1;
  const img = new Pixels(largura, h);
  const frames = cells.map((c, i) => { img.stamp(c.img, pos[i].x, pos[i].y); return { name: c.name, x: pos[i].x, y: pos[i].y, w: c.img.w, h: c.img.h }; });
  if (!manterPng) img.save(`${dir}/${name}.png`);
  writeJson(`${dir}/${name}.atlas.json`, { format: 'gameide-atlas', version: 1, image: `${rel}/${name}.png`, mode: 'manual', grid: { cellW: 16, cellH: 16, margin: 0, spacing: 0 }, sources: [], padding: 1, pot: false, frames });
  if (clips) writeJson(`${dir}/${name}.anim.json`, { format: 'gameide-anim', version: 1, atlas: `${rel}/${name}.atlas.json`, clips });
  return { img, frames };
}

/** gerador pseudoaleatório determinístico */
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

/** lê um PNG RGBA/RGB 8 bits (com filtros), para pós-processar capturas */
export function lerPng(buf) {
  const { inflateSync } = awaitZlib;
  let o = 8, w, h, tipo, id = [];
  while (o < buf.length) {
    const len = buf.readUInt32BE(o), t = buf.toString('ascii', o + 4, o + 8);
    if (t === 'IHDR') { w = buf.readUInt32BE(o + 8); h = buf.readUInt32BE(o + 12); tipo = buf[o + 17]; }
    if (t === 'IDAT') id.push(buf.subarray(o + 8, o + 8 + len));
    o += 12 + len;
  }
  const bpp = tipo === 6 ? 4 : 3, stride = w * bpp;
  const raw = inflateSync(Buffer.concat(id));
  const px = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, dst = y * stride;
    for (let i = 0; i < stride; i++) {
      const x = raw[src + i], a = i >= bpp ? px[dst + i - bpp] : 0, b = y > 0 ? px[dst - stride + i] : 0, c = (i >= bpp && y > 0) ? px[dst - stride + i - bpp] : 0;
      let v;
      if (f === 0) v = x; else if (f === 1) v = x + a; else if (f === 2) v = x + b; else if (f === 3) v = x + ((a + b) >> 1);
      else { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v = x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c); }
      px[dst + i] = v & 255;
    }
  }
  const img = new Pixels(w, h);
  for (let i = 0; i < w * h; i++) img.d[i] = rgbaOf(px[i * bpp], px[i * bpp + 1], px[i * bpp + 2], bpp === 4 ? px[i * bpp + 3] : 255);
  return img;
}
/** amplia por vizinho mais próximo */
export function ampliar(img, z) {
  const o = new Pixels(img.w * z, img.h * z);
  for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) o.d[y * o.w + x] = img.d[Math.floor(y / z) * img.w + Math.floor(x / z)];
  return o;
}
