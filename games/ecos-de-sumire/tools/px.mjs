// Kit mínimo de pixel art para a arte temporária de Ecos de Sumirê.
// Sem dependências: PNG RGBA via zlib do Node.
import { deflateSync } from 'node:zlib';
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

/** cores como 0xRRGGBB (opacas) ou 0xRRGGBBAA quando > 0xffffff com alfa explícito via rgba() */
export const rgba = (c, a = 255) => ((c << 8) | a) >>> 0;

export class Pixels {
  constructor(w, h, bg = null) {
    this.w = w; this.h = h; this.d = new Uint32Array(w * h);
    if (bg != null) this.d.fill(rgba(bg));
  }
  get(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.d[y * this.w + x]; }
  /** c: 0xRRGGBB ou null (transparente) */
  set(x, y, c, a = 255) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.d[y * this.w + x] = c == null ? 0 : rgba(c, a);
  }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
  frame(x, y, w, h, c) { for (let i = 0; i < w; i++) { this.set(x + i, y, c); this.set(x + i, y + h - 1, c); } for (let j = 0; j < h; j++) { this.set(x, y + j, c); this.set(x + w - 1, y + j, c); } }
  disc(cx, cy, r, c) { for (let j = -Math.ceil(r); j <= r; j++) for (let i = -Math.ceil(r); i <= r; i++) if (i * i + j * j <= r * r + 0.3) this.set(cx + i, cy + j, c); }
  ring(cx, cy, r, c) { for (let a = 0; a < 360; a += 2) { const t = a * Math.PI / 180; this.set(Math.round(cx + Math.cos(t) * r), Math.round(cy + Math.sin(t) * r), c); } }
  ellipse(cx, cy, rx, ry, c) { for (let j = -ry; j <= ry; j++) for (let i = -rx; i <= rx; i++) if ((i * i) / (rx * rx + 0.01) + (j * j) / (ry * ry + 0.01) <= 1.05) this.set(cx + i, cy + j, c); }
  line(x0, y0, x1, y1, c) {
    let dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, e = dx + dy;
    for (;;) { this.set(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
  }
  /** desenha um mapa de caracteres; pal: { char: cor } ('.' e ' ' = transparente) */
  draw(x, y, rows, pal, flip = false) {
    rows.forEach((row, j) => {
      [...row].forEach((ch, i) => {
        if (ch === '.' || ch === ' ') return;
        const c = pal[ch]; if (c === undefined) return;
        this.set(flip ? x + row.length - 1 - i : x + i, y + j, c);
      });
    });
  }
  stamp(src, x, y, flip = false) {
    for (let j = 0; j < src.h; j++) for (let i = 0; i < src.w; i++) {
      const v = src.d[j * src.w + i]; if (!(v & 255)) continue;
      const X = flip ? x + src.w - 1 - i : x + i, Y = y + j;
      if (X >= 0 && Y >= 0 && X < this.w && Y < this.h) this.d[Y * this.w + X] = v;
    }
  }
  crop(x, y, w, h) { const o = new Pixels(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) o.d[j * w + i] = this.get(x + i, y + j); return o; }
  clone() { const o = new Pixels(this.w, this.h); o.d.set(this.d); return o; }
  /** contorno de 1 px em volta dos pixels opacos */
  outline(c) {
    const src = this.clone();
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (src.get(x, y) & 255) continue;
      if ((src.get(x + 1, y) | src.get(x - 1, y) | src.get(x, y + 1) | src.get(x, y - 1)) & 255) this.set(x, y, c);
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

/** "esquece" o vermelho: dessatura pixels cujo matiz está na faixa do vermelho/carmim */
export function forgetRed(img) {
  return img.clone().map((r, g, b, a) => {
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    if (mx - mn < 18) return rgbaOf(r, g, b, a);
    let h;
    const d = mx - mn;
    if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
    h *= 60; if (h < 0) h += 360;
    const redness = h < 28 ? 1 - Math.max(0, h - 14) / 14 : h > 315 ? Math.min(1, (h - 315) / 15) : 0;
    if (redness <= 0) return rgbaOf(r, g, b, a);
    const y = Math.round(0.3 * r + 0.59 * g + 0.11 * b);
    const k = redness;
    return rgbaOf(Math.round(r + (y - r) * k), Math.round(g + (y - g) * k), Math.round(b + (y - b) * k), a);
  });
}
/** "esquece" uma faixa de matiz (graus): o verde da Ilha do Bambu é 65..175 */
export function forgetHue(img, h0, h1) {
  return img.clone().map((r, g, b, a) => {
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (d < 14) return rgbaOf(r, g, b, a);
    let h; if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
    h *= 60; if (h < 0) h += 360;
    const borda = 15, k = h < h0 - borda || h > h1 + borda ? 0 : h < h0 ? (h - (h0 - borda)) / borda : h > h1 ? ((h1 + borda) - h) / borda : 1;
    if (k <= 0) return rgbaOf(r, g, b, a);
    const y = Math.round(0.3 * r + 0.59 * g + 0.11 * b);
    return rgbaOf(Math.round(r + (y - r) * k), Math.round(g + (y - g) * k), Math.round(b + (y - b) * k), a);
  });
}
/** dessatura tudo parcialmente (para a ilha cujo verde foi esquecido, etc.) */
export const rgbaOf = (r, g, b, a) => (((r & 255) << 24) | ((g & 255) << 16) | ((b & 255) << 8) | (a & 255)) >>> 0;

/** Monta uma folha em grade a partir de [{name, img}] e grava png + atlas + (opcional) anim */
export function sheet(dir, name, cells, cw, ch, cols, clips) {
  const rows = Math.ceil(cells.length / cols);
  const img = new Pixels(cw * cols, ch * rows);
  const frames = cells.map((c, i) => {
    const x = (i % cols) * cw, y = Math.floor(i / cols) * ch;
    if (c.img) img.stamp(c.img, x + Math.floor((cw - c.img.w) / 2), y + (ch - c.img.h));
    return { name: c.name, x, y, w: cw, h: ch };
  });
  img.save(`${dir}/${name}.png`);
  writeJson(`${dir}/${name}.atlas.json`, {
    format: 'gameide-atlas', version: 1, image: `assets/tmp/${name}.png`, mode: 'slice',
    grid: { cellW: cw, cellH: ch, margin: 0, spacing: 0 }, sources: [], padding: 0, pot: false, frames,
  });
  if (clips) writeJson(`${dir}/${name}.anim.json`, { format: 'gameide-anim', version: 1, atlas: `assets/tmp/${name}.atlas.json`, clips });
  return img;
}
