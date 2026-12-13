import { luaRequire } from '../asset-kit/codegen';

export interface AtlasFrame { name: string; x: number; y: number; w: number; h: number }
export interface AtlasGrid { cellW: number; cellH: number; margin: number; spacing: number }
export interface AtlasFile {
  format: 'gameide-atlas';
  version: 1;
  /** project-relative path of the sheet image */
  image: string;
  mode: 'slice' | 'pack';
  grid: AtlasGrid;
  /** pack mode: project-relative source images */
  sources: string[];
  padding: number;
  pot: boolean;
  frames: AtlasFrame[];
}

export function newAtlas(): AtlasFile {
  return { format: 'gameide-atlas', version: 1, image: '', mode: 'slice', grid: { cellW: 16, cellH: 16, margin: 0, spacing: 0 }, sources: [], padding: 1, pot: true, frames: [] };
}

export function normalizeAtlas(a: Partial<AtlasFile>): AtlasFile {
  const d = newAtlas();
  return { ...d, ...a, grid: { ...d.grid, ...(a.grid ?? {}) }, sources: a.sources ?? [], frames: (a.frames ?? []).map((f) => ({ name: String(f.name), x: +f.x, y: +f.y, w: +f.w, h: +f.h })) };
}

/* ------------------------------------------------------------- slicing */

export function sliceGrid(imgW: number, imgH: number, g: AtlasGrid, prefix: string, alphaAt?: (x: number, y: number, w: number, h: number) => boolean): AtlasFrame[] {
  const out: AtlasFrame[] = [];
  if (g.cellW < 1 || g.cellH < 1) return out;
  let i = 0;
  for (let y = g.margin; y + g.cellH <= imgH; y += g.cellH + g.spacing) {
    for (let x = g.margin; x + g.cellW <= imgW; x += g.cellW + g.spacing) {
      if (alphaAt && !alphaAt(x, y, g.cellW, g.cellH)) continue; // skip empty cells
      out.push({ name: `${prefix}_${i++}`, x, y, w: g.cellW, h: g.cellH });
    }
  }
  return out;
}

/** connected opaque regions -> bounding boxes (merged when closer than `gap`) */
export function autoDetect(data: Uint8ClampedArray, w: number, h: number, prefix: string, gap = 1, minArea = 4, alphaThreshold = 8): AtlasFrame[] {
  const label = new Int32Array(w * h).fill(-1);
  let boxes: { x0: number; y0: number; x1: number; y1: number }[] = [];
  const stack: number[] = [];
  for (let start = 0; start < w * h; start++) {
    if (label[start] !== -1 || data[start * 4 + 3] <= alphaThreshold) continue;
    const id = boxes.length;
    const b = { x0: w, y0: h, x1: -1, y1: -1 };
    stack.push(start); label[start] = id;
    while (stack.length) {
      const k = stack.pop()!;
      const x = k % w, y = (k / w) | 0;
      if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const nk = ny * w + nx;
        if (label[nk] !== -1 || data[nk * 4 + 3] <= alphaThreshold) continue;
        label[nk] = id; stack.push(nk);
      }
    }
    boxes.push(b);
  }
  // merge nearby boxes until stable
  let merged = true;
  while (merged) {
    merged = false;
    const out: typeof boxes = [];
    for (const b of boxes) {
      const m = out.find((o) => b.x0 <= o.x1 + gap && b.x1 >= o.x0 - gap && b.y0 <= o.y1 + gap && b.y1 >= o.y0 - gap);
      if (m) { m.x0 = Math.min(m.x0, b.x0); m.y0 = Math.min(m.y0, b.y0); m.x1 = Math.max(m.x1, b.x1); m.y1 = Math.max(m.y1, b.y1); merged = true; }
      else out.push({ ...b });
    }
    boxes = out;
  }
  boxes = boxes.filter((b) => (b.x1 - b.x0 + 1) * (b.y1 - b.y0 + 1) >= minArea);
  // reading order: rows (by vertical overlap), then x
  boxes.sort((a, b) => (a.y1 < b.y0 ? -1 : b.y1 < a.y0 ? 1 : a.x0 - b.x0));
  return boxes.map((b, i) => ({ name: `${prefix}_${i}`, x: b.x0, y: b.y0, w: b.x1 - b.x0 + 1, h: b.y1 - b.y0 + 1 }));
}

/* ------------------------------------------------------------- packing */

interface Rect { x: number; y: number; w: number; h: number }

/** MaxRects (best short side fit). Returns placements or null if it does not fit. */
export function maxRects(sizes: { w: number; h: number }[], binW: number, binH: number, pad: number): Rect[] | null {
  let free: Rect[] = [{ x: 0, y: 0, w: binW, h: binH }];
  const placed: Rect[] = new Array(sizes.length);
  const order = sizes.map((s, i) => i).sort((a, b) => Math.max(sizes[b].w, sizes[b].h) - Math.max(sizes[a].w, sizes[a].h) || sizes[b].w * sizes[b].h - sizes[a].w * sizes[a].h);
  for (const i of order) {
    const w = sizes[i].w + pad, h = sizes[i].h + pad;
    let best: Rect | null = null, bestShort = Infinity, bestLong = Infinity;
    for (const f of free) {
      if (w > f.w || h > f.h) continue;
      const short = Math.min(f.w - w, f.h - h), long = Math.max(f.w - w, f.h - h);
      if (short < bestShort || (short === bestShort && long < bestLong)) { best = { x: f.x, y: f.y, w, h }; bestShort = short; bestLong = long; }
    }
    if (!best) return null;
    placed[i] = { x: best.x, y: best.y, w: sizes[i].w, h: sizes[i].h };
    const next: Rect[] = [];
    for (const f of free) {
      if (best.x >= f.x + f.w || best.x + best.w <= f.x || best.y >= f.y + f.h || best.y + best.h <= f.y) { next.push(f); continue; }
      if (best.x > f.x) next.push({ x: f.x, y: f.y, w: best.x - f.x, h: f.h });
      if (best.x + best.w < f.x + f.w) next.push({ x: best.x + best.w, y: f.y, w: f.x + f.w - best.x - best.w, h: f.h });
      if (best.y > f.y) next.push({ x: f.x, y: f.y, w: f.w, h: best.y - f.y });
      if (best.y + best.h < f.y + f.h) next.push({ x: f.x, y: best.y + best.h, w: f.w, h: f.y + f.h - best.y - best.h });
    }
    const contains = (b: Rect, a: Rect) => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;
    const same = (a: Rect, b: Rect) => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;
    free = next.filter((a, ia) => a.w > 0 && a.h > 0 && !next.some((b, ib) => ib !== ia && contains(b, a) && (!same(a, b) || ib < ia)));
  }
  return placed;
}

/** tries bin sizes from small to large; returns placements and the bin size */
export function packAuto(sizes: { w: number; h: number }[], pad: number, pot: boolean, maxSize = 4096): { rects: Rect[]; w: number; h: number } | null {
  if (!sizes.length) return null;
  const area = sizes.reduce((s, r) => s + (r.w + pad) * (r.h + pad), 0);
  const minW = Math.max(...sizes.map((s) => s.w + pad)), minH = Math.max(...sizes.map((s) => s.h + pad));
  const candidates: [number, number][] = [];
  if (pot) {
    for (let w = 16; w <= maxSize; w *= 2) for (let h = 16; h <= maxSize; h *= 2) if (w >= minW && h >= minH && w * h >= area && h <= w * 2 && w <= h * 2) candidates.push([w, h]);
  } else {
    const base = Math.ceil(Math.sqrt(area));
    for (let k = 0; k < 40; k++) {
      const w = Math.max(minW, Math.ceil(base * (1 + k * 0.05)));
      for (const h of [w, Math.ceil(area / w * 1.1), Math.ceil(area / w * 1.3)]) if (h >= minH && w <= maxSize && h <= maxSize) candidates.push([w, h]);
    }
  }
  candidates.sort((a, b) => a[0] * a[1] - b[0] * b[1] || Math.abs(a[0] - a[1]) - Math.abs(b[0] - b[1]));
  for (const [w, h] of candidates) {
    const rects = maxRects(sizes, w, h, pad);
    if (rects) {
      if (pot) return { rects, w, h };
      // trim non-POT bins to used area
      const uw = Math.max(...rects.map((r) => r.x + r.w)), uh = Math.max(...rects.map((r) => r.y + r.h));
      return { rects, w: uw, h: uh };
    }
  }
  return null;
}

/* ------------------------------------------------------------- exports */

const header = (src: string) => `-- Gerado pelo GameIDE a partir de ${src}. Edite o .atlas.json, não este arquivo.\n`;
const luaStr = (s: string) => JSON.stringify(s);

export function exportLove(a: AtlasFile, src: string): string {
  return header(src) +
`local image = love.graphics.newImage(${luaStr(a.image)})
image:setFilter("nearest", "nearest")
local W, H = image:getDimensions()

local frames = {
${a.frames.map((f) => `  { name = ${luaStr(f.name)}, x = ${f.x}, y = ${f.y}, w = ${f.w}, h = ${f.h} },`).join('\n')}
}

local M = { image = image, frames = frames, quads = {}, list = {} }
for i, f in ipairs(frames) do
  local q = love.graphics.newQuad(f.x, f.y, f.w, f.h, W, H)
  M.quads[f.name] = q
  M.list[i] = q
end

-- uso: love.graphics.draw(M.image, M.quads["nome"], x, y)
return M
`;
}

export function exportSolar(a: AtlasFile, src: string, imgW: number, imgH: number, moduleRel = ''): string {
  return header(src) +
`local SheetInfo = {}

SheetInfo.image = ${luaStr(a.image)}

SheetInfo.sheet = {
  frames = {
${a.frames.map((f) => `    { x = ${f.x}, y = ${f.y}, width = ${f.w}, height = ${f.h} }, -- ${f.name}`).join('\n')}
  },
  sheetContentWidth = ${imgW},
  sheetContentHeight = ${imgH},
}

SheetInfo.frameIndex = {
${a.frames.map((f, i) => `  [${luaStr(f.name)}] = ${i + 1},`).join('\n')}
}

function SheetInfo:getSheet() return self.sheet end
function SheetInfo:getFrameIndex(name) return self.frameIndex[name] end

-- uso:
-- local info = require("${luaRequire(moduleRel) || 'este_modulo'}")
-- local sheet = graphics.newImageSheet(info.image, info:getSheet())
-- local img = display.newImage(sheet, info:getFrameIndex("nome"))
return SheetInfo
`;
}

export function exportMonoGame(a: AtlasFile, imgW: number, imgH: number): string {
  const frames: Record<string, { x: number; y: number; w: number; h: number }> = {};
  for (const f of a.frames) frames[f.name] = { x: f.x, y: f.y, w: f.w, h: f.h };
  return JSON.stringify({ image: a.image, width: imgW, height: imgH, frames }, null, 2);
}

export function monoGameExample(jsonRel: string): string {
  return `using System.Collections.Generic;
using System.IO;
using System.Text.Json;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

public class AtlasRect { public int x { get; set; } public int y { get; set; } public int w { get; set; } public int h { get; set; }
    public Rectangle ToRectangle() => new Rectangle(x, y, w, h); }

public class TextureAtlas
{
    public string image { get; set; } = "";
    public int width { get; set; }
    public int height { get; set; }
    public Dictionary<string, AtlasRect> frames { get; set; } = new();
    public Texture2D Texture { get; private set; } = null!;

    public static TextureAtlas Load(GraphicsDevice gd, string path = "${jsonRel}")
    {
        var atlas = JsonSerializer.Deserialize<TextureAtlas>(File.ReadAllText(path))!;
        atlas.Texture = Texture2D.FromFile(gd, atlas.image);
        return atlas;
    }

    public void Draw(SpriteBatch sb, string frame, Vector2 pos, Color? tint = null) =>
        sb.Draw(Texture, pos, frames[frame].ToRectangle(), tint ?? Color.White);
}

// Game1.LoadContent:  _atlas = TextureAtlas.Load(GraphicsDevice);
// Game1.Draw:         _atlas.Draw(_spriteBatch, "nome_do_frame", new Vector2(10, 10));
`;
}

export function solarRequireHint(rel: string): string { return luaRequire(rel); }
