import { bytesToImage, newCanvas } from '../asset-kit/io';

export interface PixelLayer { name: string; visible: boolean; opacity: number }
export interface PixelFrame { duration: number; cels: Uint8ClampedArray[] }
export interface PixelDoc {
  width: number;
  height: number;
  fps: number;
  palette: string[];
  layers: PixelLayer[];
  frames: PixelFrame[];
}

/** on-disk shape of .pixel.json (cels are PNG data URLs, '' for empty) */
export interface PixelFile {
  format: 'gameide-pixel';
  version: 1;
  width: number; height: number; fps: number;
  palette: string[];
  layers: PixelLayer[];
  frames: { duration: number; cels: string[] }[];
}

export const DEFAULT_PALETTE = [
  '#000000', '#1d1f2b', '#4a4e63', '#8b90a8', '#d9dcea', '#ffffff',
  '#6b2737', '#c23b3b', '#f0783c', '#f7c548', '#fff3a8', '#8fd14f',
  '#3d9a4c', '#1f5e4a', '#2a3f8f', '#3f7fe0', '#7cc6f2', '#b3f0ff',
  '#5c3d8f', '#a05ad8', '#f08cc8', '#7a4a2e', '#c08552', '#f2c39b',
];

export function blankCel(w: number, h: number): Uint8ClampedArray { return new Uint8ClampedArray(w * h * 4); }

export function newDoc(w = 32, h = 32): PixelDoc {
  return { width: w, height: h, fps: 8, palette: [...DEFAULT_PALETTE], layers: [{ name: 'Camada 1', visible: true, opacity: 1 }], frames: [{ duration: 125, cels: [blankCel(w, h)] }] };
}

export function newFileContent(w = 32, h = 32): string {
  const f: PixelFile = { format: 'gameide-pixel', version: 1, width: w, height: h, fps: 8, palette: [...DEFAULT_PALETTE], layers: [{ name: 'Camada 1', visible: true, opacity: 1 }], frames: [{ duration: 125, cels: [''] }] };
  return JSON.stringify(f, null, 1);
}

export function cloneDoc(d: PixelDoc): PixelDoc {
  return {
    width: d.width, height: d.height, fps: d.fps, palette: [...d.palette],
    layers: d.layers.map((l) => ({ ...l })),
    frames: d.frames.map((f) => ({ duration: f.duration, cels: f.cels.map((c) => new Uint8ClampedArray(c)) })),
  };
}

const scratch = { c: null as HTMLCanvasElement | null };
function scratchCanvas(w: number, h: number): HTMLCanvasElement {
  let c = scratch.c;
  if (!c) c = scratch.c = newCanvas(w, h);
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  return c;
}

export function celToCanvas(cel: Uint8ClampedArray, w: number, h: number, into?: HTMLCanvasElement): HTMLCanvasElement {
  const c = into ?? newCanvas(w, h);
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(cel), w, h), 0, 0);
  return c;
}

function isEmpty(cel: Uint8ClampedArray): boolean { for (let i = 3; i < cel.length; i += 4) if (cel[i]) return false; return true; }

export function serialize(d: PixelDoc): string {
  const f: PixelFile = {
    format: 'gameide-pixel', version: 1, width: d.width, height: d.height, fps: d.fps, palette: d.palette, layers: d.layers,
    frames: d.frames.map((fr) => ({ duration: fr.duration, cels: fr.cels.map((c) => (isEmpty(c) ? '' : celToCanvas(c, d.width, d.height, scratchCanvas(d.width, d.height)).toDataURL('image/png'))) })),
  };
  return JSON.stringify(f, null, 1);
}

async function decodeCel(url: string, w: number, h: number): Promise<Uint8ClampedArray> {
  if (!url) return blankCel(w, h);
  const bin = Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (ch) => ch.charCodeAt(0));
  const img = await bytesToImage(bin);
  const c = scratchCanvas(w, h);
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.clearRect(0, 0, w, h);
  g.drawImage(img, 0, 0);
  return g.getImageData(0, 0, w, h).data;
}

export async function deserialize(text: string): Promise<PixelDoc> {
  const f = JSON.parse(text) as PixelFile;
  if (f.format !== 'gameide-pixel') throw new Error('Arquivo não é um .pixel.json do GameIDE');
  const w = f.width, h = f.height;
  const frames: PixelFrame[] = [];
  for (const fr of f.frames) {
    const cels: Uint8ClampedArray[] = [];
    for (let i = 0; i < f.layers.length; i++) cels.push(await decodeCel(fr.cels[i] ?? '', w, h));
    frames.push({ duration: fr.duration ?? 125, cels });
  }
  return { width: w, height: h, fps: f.fps ?? 8, palette: f.palette?.length ? f.palette : [...DEFAULT_PALETTE], layers: f.layers, frames };
}

export async function fromImageBytes(bytes: Uint8Array): Promise<PixelDoc> {
  const img = await bytesToImage(bytes);
  const c = newCanvas(img.width, img.height);
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  const d = newDoc(img.width, img.height);
  d.frames[0].cels[0] = g.getImageData(0, 0, img.width, img.height).data;
  return d;
}

/** flattened RGBA of a frame (visible layers, with opacity) drawn into ctx at (dx,dy) */
export function drawFrame(g: CanvasRenderingContext2D, d: PixelDoc, frame: number, dx = 0, dy = 0, layerCanvas?: HTMLCanvasElement) {
  const fr = d.frames[frame];
  if (!fr) return;
  const lc = layerCanvas ?? newCanvas(d.width, d.height);
  const prev = g.globalAlpha;
  for (let i = 0; i < d.layers.length; i++) {
    const l = d.layers[i];
    if (!l.visible || l.opacity <= 0) continue;
    celToCanvas(fr.cels[i], d.width, d.height, lc);
    g.globalAlpha = prev * l.opacity;
    g.drawImage(lc, dx, dy);
  }
  g.globalAlpha = prev;
}

/** horizontal strip of all frames */
export function flattenStrip(d: PixelDoc): HTMLCanvasElement {
  const c = newCanvas(d.width * d.frames.length, d.height);
  const g = c.getContext('2d')!;
  const lc = newCanvas(d.width, d.height);
  d.frames.forEach((_f, i) => drawFrame(g, d, i, i * d.width, 0, lc));
  return c;
}

export function resizeDoc(d: PixelDoc, w: number, h: number, ax = 0, ay = 0): void {
  const offX = Math.round((w - d.width) * ax), offY = Math.round((h - d.height) * ay);
  for (const fr of d.frames) fr.cels = fr.cels.map((cel) => {
    const out = blankCel(w, h);
    for (let y = 0; y < d.height; y++) {
      const ty = y + offY; if (ty < 0 || ty >= h) continue;
      for (let x = 0; x < d.width; x++) {
        const tx = x + offX; if (tx < 0 || tx >= w) continue;
        const s = (y * d.width + x) * 4, t = (ty * w + tx) * 4;
        out[t] = cel[s]; out[t + 1] = cel[s + 1]; out[t + 2] = cel[s + 2]; out[t + 3] = cel[s + 3];
      }
    }
    return out;
  });
  d.width = w; d.height = h;
}

/* ------------------------------------------------------------ palettes */

export function parsePalette(name: string, text: string): string[] {
  const out: string[] = [];
  if (/\.gpl$/i.test(name) || text.startsWith('GIMP Palette')) {
    for (const line of text.split(/\r?\n/)) {
      const m = /^\s*(\d+)\s+(\d+)\s+(\d+)/.exec(line);
      if (m) out.push('#' + [m[1], m[2], m[3]].map((v) => (+v).toString(16).padStart(2, '0')).join(''));
    }
  } else {
    for (const line of text.split(/\r?\n/)) {
      const m = /#?([0-9a-f]{6}|[0-9a-f]{8})\b/i.exec(line.trim());
      if (m) out.push('#' + m[1].toLowerCase().slice(m[1].length === 8 ? 2 : 0)); // .hex may be AARRGGBB (paint.net)
    }
  }
  return [...new Set(out)];
}

export function paletteToGpl(name: string, colors: string[]): string {
  return `GIMP Palette\nName: ${name}\nColumns: 8\n#\n` + colors.map((c) => {
    const n = parseInt(c.slice(1, 7), 16);
    return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}\t${c}`;
  }).join('\n') + '\n';
}
