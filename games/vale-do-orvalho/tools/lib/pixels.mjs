// Kit mínimo de pixel art para a arte TEMPORÁRIA do Vale do Orvalho.
// Gera PNG sem dependências (zlib do Node) e escreve .atlas.json/.anim.json no formato do GameIDE.
import { crc32, deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export const P = {
  contorno: '3f2631', marrom: '763b36', terra: 'bd6c4a', bege: 'eaa56c', creme: 'f7c282',
  tijolo: 'c34b35', laranja2: 'cf8254', vinho: 'aa2c23', vermelho: 'e84537', salmao: 'f28462',
  pessego: 'e19a65', laranja: 'e38628', amarelo: 'fdbe53', verdeclaro: 'c6e58d', verde: '84c669',
  verdemedio: '479f4a', verdeazul: '25956a', musgo: '4e974c', azul: '297aae', azulvivo: '0099db',
  celeste: '99d8f8', neve: 'ebeff8', branco: 'ffffff', cinza1: 'c0cbdc', cinza2: '8b9bb4',
  cinza3: '5a6988', cinza4: '52607c', noite: '262b44', roxo: '9b4ca3', rosa: 'd176d0',
  pele: 'fdd6b4', menta: '43e1b3', peleescura: '8a4f3a', pelemedia: 'c98a5e', preto: '1d1a26',
};

export function rgba(hex, a = 255) {
  if (hex == null) return [0, 0, 0, 0];
  if (Array.isArray(hex)) return hex;
  const h = P[hex] ?? hex;
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), a];
}

/** RNG determinístico (mulberry32) para que a arte seja reprodutível */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Img {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint8Array(w * h * 4); }
  inside(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  get(x, y) { if (!this.inside(x, y)) return [0, 0, 0, 0]; const i = (y * this.w + x) * 4; return [...this.d.subarray(i, i + 4)]; }
  alpha(x, y) { return this.inside(x, y) ? this.d[(y * this.w + x) * 4 + 3] : 0; }
  px(x, y, c) {
    x = Math.round(x); y = Math.round(y);
    if (!this.inside(x, y) || c == null) return;
    const [r, g, b, a] = rgba(c); const i = (y * this.w + x) * 4;
    this.d[i] = r; this.d[i + 1] = g; this.d[i + 2] = b; this.d[i + 3] = a;
  }
  clear(x, y) { if (!this.inside(x, y)) return; const i = (y * this.w + x) * 4; this.d.fill(0, i, i + 4); }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c); }
  frame(x, y, w, h, c) { this.rect(x, y, w, 1, c); this.rect(x, y + h - 1, w, 1, c); this.rect(x, y, 1, h, c); this.rect(x + w - 1, y, 1, h, c); }
  hline(x, y, w, c) { this.rect(x, y, w, 1, c); }
  vline(x, y, h, c) { this.rect(x, y, 1, h, c); }
  disc(cx, cy, r, c) { for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r + 0.3) this.px(x, y, c); }
  ellipse(cx, cy, rx, ry, c) { for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.02) this.px(x, y, c); }
  line(x0, y0, x1, y1, c) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    for (;;) { this.px(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
  }
  /** desenha um mapa de caracteres: cada char -> cor (via tabela), '.' = vazio */
  pattern(x, y, rows, map) { rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.' && ch !== ' ' && map[ch]) this.px(x + i, y + j, map[ch]); })); }
  /** contorno de 1 px em volta de tudo que for opaco dentro da região */
  outline(x0 = 0, y0 = 0, w = this.w, h = this.h, c = 'contorno') {
    const add = [];
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      if (this.alpha(x, y)) continue;
      const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
        const nx = x + dx, ny = y + dy;
        return nx >= x0 && ny >= y0 && nx < x0 + w && ny < y0 + h && this.alpha(nx, ny) > 0;
      });
      if (n) add.push([x, y]);
    }
    for (const [x, y] of add) this.px(x, y, c);
  }
  blit(src, sx, sy, sw, sh, dx, dy) { for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) { const c = src.get(sx + i, sy + j); if (c[3]) this.px(dx + i, dy + j, c); } }
  png() {
    const raw = Buffer.alloc((this.w * 4 + 1) * this.h);
    for (let y = 0; y < this.h; y++) { raw[y * (this.w * 4 + 1)] = 0; Buffer.from(this.d.subarray(y * this.w * 4, (y + 1) * this.w * 4)).copy(raw, y * (this.w * 4 + 1) + 1); }
    const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32BE(n >>> 0); return b; };
    const chunk = (t, body) => { const tb = Buffer.concat([Buffer.from(t, 'ascii'), body]); return Buffer.concat([u32(body.length), tb, u32(crc32(tb))]); };
    const hdr = Buffer.alloc(13); hdr.writeUInt32BE(this.w, 0); hdr.writeUInt32BE(this.h, 4); hdr[8] = 8; hdr[9] = 6;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
  }
}

export function save(path, data) { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, data); }

/** Folha com frames de tamanhos variados, empacotados em prateleiras */
export class Sheet {
  constructor(width = 256) { this.width = width; this.items = []; }
  add(name, w, h, draw) { this.items.push({ name, w, h, draw }); return this; }
  build() {
    let x = 0, y = 0, rowH = 0;
    for (const it of this.items) {
      if (x + it.w > this.width) { x = 0; y += rowH; rowH = 0; }
      it.x = x; it.y = y; x += it.w; rowH = Math.max(rowH, it.h);
    }
    const img = new Img(this.width, y + rowH);
    for (const it of this.items) {
      const sub = new Img(it.w, it.h); it.draw(sub);
      img.blit(sub, 0, 0, it.w, it.h, it.x, it.y);
    }
    return { img, frames: this.items.map(({ name, x, y, w, h }) => ({ name, x, y, w, h })) };
  }
}

export function atlasJson(image, frames, cellW = 16, cellH = 16) {
  return JSON.stringify({ format: 'gameide-atlas', version: 1, image, mode: 'slice', grid: { cellW, cellH, margin: 0, spacing: 0 }, sources: [], padding: 0, pot: false, frames }, null, 1);
}
export function animJson(atlas, clips) {
  return JSON.stringify({ format: 'gameide-anim', version: 1, atlas, clips }, null, 1);
}
