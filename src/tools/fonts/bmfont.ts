import { newCanvas } from '../asset-kit/io';

export interface BMChar { id: number; x: number; y: number; width: number; height: number; xoffset: number; yoffset: number; xadvance: number; page: number }
export interface BMFont {
  face: string; size: number; lineHeight: number; base: number; scaleW: number; scaleH: number;
  pages: string[]; chars: Map<number, BMChar>; kernings: Map<string, number>;
}

export interface GenOptions {
  family: string;
  face: string;
  size: number;
  chars: string;
  padding: number;
  spacing: number;
  color: string;
  outline: number;
  outlineColor: string;
  /** hard edges for pixel fonts */
  pixel: boolean;
  maxWidth: number;
}

export const CHARSETS: Record<string, string> = {
  'ASCII': Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join(''),
  'ASCII + português': Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('') + 'áàâãäçéèêëíìîïñóòôõöúùûüÁÀÂÃÄÇÉÈÊËÍÌÎÏÑÓÒÔÕÖÚÙÛÜºª°¿¡€',
  'Números': '0123456789+-.,:%$ ',
  'Maiúsculas': ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,!?:-',
};

/** Renders glyphs with the browser text renderer and packs them on shelves. */
export function generateBMFont(o: GenOptions): { canvas: HTMLCanvasElement; font: BMFont } {
  const font = `${o.size}px "${o.family}"`;
  const mc = newCanvas(4, 4).getContext('2d')!;
  mc.font = font;
  const ref = mc.measureText('Hg');
  const ascent = Math.ceil(ref.fontBoundingBoxAscent ?? ref.actualBoundingBoxAscent ?? o.size * 0.8);
  const descent = Math.ceil(ref.fontBoundingBoxDescent ?? ref.actualBoundingBoxDescent ?? o.size * 0.2);
  const pad = o.padding + o.outline;
  const chars = [...new Set([...o.chars])];
  const glyphs = chars.map((ch) => {
    const m = mc.measureText(ch);
    const left = Math.ceil(m.actualBoundingBoxLeft || 0), right = Math.ceil(m.actualBoundingBoxRight || 0);
    const up = Math.ceil(m.actualBoundingBoxAscent || 0), down = Math.ceil(m.actualBoundingBoxDescent || 0);
    const blank = ch.trim() === '' || left + right <= 0 || up + down <= 0;
    return { ch, id: ch.codePointAt(0)!, left, up, w: blank ? 0 : left + right + pad * 2, h: blank ? 0 : up + down + pad * 2, adv: Math.round(m.width) };
  });
  // shelf packing sorted by height
  const order = [...glyphs].sort((a, b) => b.h - a.h);
  const totalArea = glyphs.reduce((s, g) => s + (g.w + o.spacing) * (g.h + o.spacing), 0);
  let W = 64; while (W * W < totalArea * 1.3 && W < o.maxWidth) W *= 2;
  W = Math.min(W, o.maxWidth);
  let x = o.spacing, y = o.spacing, shelf = 0;
  const pos = new Map<number, { x: number; y: number }>();
  for (const g of order) {
    if (!g.w) { pos.set(g.id, { x: 0, y: 0 }); continue; }
    if (x + g.w + o.spacing > W) { x = o.spacing; y += shelf + o.spacing; shelf = 0; }
    pos.set(g.id, { x, y });
    x += g.w + o.spacing; shelf = Math.max(shelf, g.h);
  }
  let H = 16; while (H < y + shelf + o.spacing) H *= 2;
  const canvas = newCanvas(W, H);
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  g.font = font;
  g.textBaseline = 'alphabetic';
  const out: BMFont = { face: o.face, size: o.size, lineHeight: ascent + descent, base: ascent, scaleW: W, scaleH: H, pages: [], chars: new Map(), kernings: new Map() };
  for (const gl of glyphs) {
    const p = pos.get(gl.id)!;
    if (gl.w) {
      const ox = p.x + pad + gl.left, oy = p.y + pad + gl.up;
      if (o.outline > 0) { g.lineJoin = 'round'; g.lineWidth = o.outline * 2; g.strokeStyle = o.outlineColor; g.strokeText(gl.ch, ox, oy); }
      g.fillStyle = o.color;
      g.fillText(gl.ch, ox, oy);
    }
    out.chars.set(gl.id, { id: gl.id, x: p.x, y: p.y, width: gl.w, height: gl.h, xoffset: gl.w ? -gl.left - pad : 0, yoffset: gl.w ? ascent - gl.up - pad : 0, xadvance: gl.adv, page: 0 });
  }
  if (o.pixel) {
    const d = g.getImageData(0, 0, W, H);
    for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] >= 110 ? 255 : 0;
    g.putImageData(d, 0, 0);
  }
  return { canvas, font: out };
}

export function writeFnt(f: BMFont, pageFile: string, opts: { padding: number; spacing: number; outline: number; pixel: boolean }): string {
  const chars = [...f.chars.values()].sort((a, b) => a.id - b.id);
  const p = opts.padding;
  return [
    `info face="${f.face}" size=${f.size} bold=0 italic=0 charset="" unicode=1 stretchH=100 smooth=${opts.pixel ? 0 : 1} aa=${opts.pixel ? 0 : 1} padding=${p},${p},${p},${p} spacing=${opts.spacing},${opts.spacing} outline=${opts.outline}`,
    `common lineHeight=${f.lineHeight} base=${f.base} scaleW=${f.scaleW} scaleH=${f.scaleH} pages=1 packed=0 alphaChnl=0 redChnl=0 greenChnl=0 blueChnl=0`,
    `page id=0 file="${pageFile}"`,
    `chars count=${chars.length}`,
    ...chars.map((c) => `char id=${c.id} x=${c.x} y=${c.y} width=${c.width} height=${c.height} xoffset=${c.xoffset} yoffset=${c.yoffset} xadvance=${c.xadvance} page=0 chnl=15`),
    `kernings count=0`,
    '',
  ].join('\n');
}

/** Parses BMFont text or XML format. */
export function parseFnt(text: string): BMFont {
  const f: BMFont = { face: '', size: 0, lineHeight: 0, base: 0, scaleW: 0, scaleH: 0, pages: [], chars: new Map(), kernings: new Map() };
  const attrs = (s: string) => {
    const o: Record<string, string> = {};
    for (const m of s.matchAll(/(\w+)=("([^"]*)"|\S+)/g)) o[m[1]] = m[3] ?? m[2];
    return o;
  };
  const isXml = text.trimStart().startsWith('<');
  const lines: [string, Record<string, string>][] = [];
  if (isXml) {
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    for (const el of Array.from(doc.querySelectorAll('info, common, page, char, kerning'))) {
      const o: Record<string, string> = {};
      for (const a of Array.from(el.attributes)) o[a.name] = a.value;
      lines.push([el.nodeName, o]);
    }
  } else {
    for (const line of text.split(/\r?\n/)) { const m = /^(\w+)\s+(.*)$/.exec(line.trim()); if (m) lines.push([m[1], attrs(m[2])]); }
  }
  for (const [tag, a] of lines) {
    if (tag === 'info') { f.face = a.face ?? ''; f.size = Math.abs(+a.size || 0); }
    else if (tag === 'common') { f.lineHeight = +a.lineHeight; f.base = +a.base; f.scaleW = +a.scaleW; f.scaleH = +a.scaleH; }
    else if (tag === 'page') f.pages[+a.id || 0] = a.file;
    else if (tag === 'char') f.chars.set(+a.id, { id: +a.id, x: +a.x, y: +a.y, width: +a.width, height: +a.height, xoffset: +a.xoffset, yoffset: +a.yoffset, xadvance: +a.xadvance, page: +a.page || 0 });
    else if (tag === 'kerning') f.kernings.set(`${a.first},${a.second}`, +a.amount);
  }
  return f;
}

/** Draws text with a parsed BMFont. Returns the width in pixels. */
export function drawBMText(g: CanvasRenderingContext2D, f: BMFont, pages: (CanvasImageSource | undefined)[], text: string, x: number, y: number, scale = 1): number {
  let cx = x, cy = y, prev = 0, maxX = x;
  for (const ch of text) {
    const id = ch.codePointAt(0)!;
    if (ch === '\n') { cx = x; cy += f.lineHeight * scale; prev = 0; continue; }
    const c = f.chars.get(id) ?? f.chars.get(63);
    if (!c) continue;
    cx += (f.kernings.get(`${prev},${id}`) ?? 0) * scale;
    const img = pages[c.page];
    if (img && c.width && c.height) g.drawImage(img, c.x, c.y, c.width, c.height, cx + c.xoffset * scale, cy + c.yoffset * scale, c.width * scale, c.height * scale);
    cx += c.xadvance * scale;
    maxX = Math.max(maxX, cx);
    prev = id;
  }
  return maxX - x;
}
