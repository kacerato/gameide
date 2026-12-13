import { Handles, multi, ident, copyMat, mulInto, mul, local, invert, arr, nz, rgbaCss, clamp01, type Mat } from './common';
import { ShaderEngine } from './shader';
import { ParticleSystem } from './particles';

type Ctx = CanvasRenderingContext2D;
type Filter = 'linear' | 'nearest';
type Color = [number, number, number, number];

export interface Texture {
  kind: 'image' | 'canvas';
  src: CanvasImageSource;
  w: number; h: number;
  min: Filter; mag: Filter;
  wrapH: string; wrapV: string;
  version: number;
  path?: string;
  ctx?: Ctx; // canvases (and images with replaced pixels)
  dispose?(): void;
}
export interface ImageDataObj { w: number; h: number; data: Uint8ClampedArray }
interface Quad { x: number; y: number; w: number; h: number; sw: number; sh: number }
interface Glyph { x: number; w: number }
export interface FontObj {
  css: string; family: string; size: number;
  ascent: number; descent: number; height: number; lineHeight: number;
  filter: Filter;
  image?: { tex: Texture; glyphs: Map<string, Glyph>; spacing: number };
  bm?: BMFont;
}
export interface BMChar { x: number; y: number; w: number; h: number; xo: number; yo: number; xa: number; page: number }
export interface BMFont { pages: Texture[]; chars: Map<number, BMChar>; lineHeight: number; base: number; kern: Map<string, number> }

/** AngelCode BMFont, text format (what Hiero, BMFont and the GameIDE font tool write) */
export function parseBMFont(text: string): { lineHeight: number; base: number; pages: Map<number, string>; chars: Map<number, BMChar>; kern: Map<string, number> } {
  const attrs = (line: string) => {
    const o: Record<string, string> = {};
    for (const m of line.matchAll(/(\w+)=("([^"]*)"|\S+)/g)) o[m[1]] = m[3] ?? m[2];
    return o;
  };
  let lineHeight = 0, base = 0;
  const pages = new Map<number, string>(), chars = new Map<number, BMChar>(), kern = new Map<string, number>();
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const tag = line.split(/\s/, 1)[0];
    const a = attrs(line);
    if (tag === 'common') { lineHeight = +a.lineHeight; base = +a.base; }
    else if (tag === 'page') pages.set(+a.id, a.file);
    else if (tag === 'char') chars.set(+a.id, { x: +a.x, y: +a.y, w: +a.width, h: +a.height, xo: +a.xoffset, yo: +a.yoffset, xa: +a.xadvance, page: +(a.page ?? 0) });
    else if (tag === 'kerning') kern.set(a.first + ',' + a.second, +a.amount);
  }
  if (!chars.size) throw new Error('Arquivo .fnt inválido ou no formato XML/binário (use o formato texto do BMFont)');
  return { lineHeight, base, pages, chars, kern };
}
interface BatchEntry { q: number; m: Mat; color: Color | null }
interface Batch { tex: number; size: number; entries: BatchEntry[]; color: Color | null; range: [number, number] | null }
interface Mesh { verts: number[][]; mode: string; tex: number; map: number[] | null; range: [number, number] | null }

interface State {
  color: Color; colorCss: string;
  bg: Color;
  lineWidth: number; lineStyle: string; lineJoin: string; pointSize: number;
  blend: string; alphaMode: string;
  font: number; shader: number;
  scissor: [number, number, number, number] | null;
  stencilTest: [string, number] | null;
  m: Mat;
}

const BLEND: Record<string, GlobalCompositeOperation> = {
  alpha: 'source-over', add: 'lighter', subtract: 'difference', multiply: 'multiply', screen: 'screen',
  replace: 'copy', lighten: 'lighten', darken: 'darken', none: 'copy',
};

export const DEFAULT_FONT_FAMILY = '"Vera Sans", "Bitstream Vera Sans", "DejaVu Sans", Verdana, Arial, sans-serif';

/**
 * love.graphics on Canvas2D. Every draw sets the full transform, so the
 * Lua-side transform stack never touches ctx.save/restore (those are only
 * used for clipping: scissor and stencil masks).
 */
export class Graphics {
  readonly h: Handles;
  screen: HTMLCanvasElement;
  screenCtx: Ctx;
  ctx: Ctx;
  target = 0; // canvas handle, 0 = screen
  st: State;
  private stack: { kind: string; s: State | Mat }[] = [];
  private defaultFilter: [Filter, Filter, number] = ['linear', 'linear', 1];
  private defaultFont = 0;
  private clipSaved = false;
  private clipDirty = false;
  private stencilPath: Path2D | null = null;
  private stencilValue = 1;
  private stencilBuilding: { path: Path2D; keep: boolean; action: string } | null = null;
  shaders: ShaderEngine;
  private warned = new Set<string>();
  stats = { drawcalls: 0, canvasswitches: 0, shaderswitches: 0, drawcallsbatched: 0 };
  /** decoded project images (path -> bitmap), filled before the game starts */
  bitmaps = new Map<string, ImageBitmap | HTMLCanvasElement>();
  fontFaces = new Map<string, string>(); // project path -> css family
  private tintCache = new Map<string, HTMLCanvasElement>();
  private scratch: HTMLCanvasElement = document.createElement('canvas');
  log: (msg: string) => void = () => {};

  constructor(h: Handles, canvas: HTMLCanvasElement) {
    this.h = h;
    this.screen = canvas;
    this.screenCtx = canvas.getContext('2d', { alpha: false })!;
    this.ctx = this.screenCtx;
    this.shaders = new ShaderEngine();
    this.st = this.freshState();
    this.defaultFont = this.h.add(this.makeFont(DEFAULT_FONT_FAMILY, 12));
    this.st.font = this.defaultFont;
  }

  private freshState(): State {
    return {
      color: [1, 1, 1, 1], colorCss: 'rgba(255,255,255,1)', bg: [0, 0, 0, 1],
      lineWidth: 1, lineStyle: 'smooth', lineJoin: 'miter', pointSize: 1,
      blend: 'alpha', alphaMode: 'alphamultiply', font: this.defaultFont, shader: 0,
      scissor: null, stencilTest: null, m: ident(),
    };
  }

  warnOnce(key: string, msg: string) { if (!this.warned.has(key)) { this.warned.add(key); this.log(msg); } }

  beginFrame() {
    this.stats = { drawcalls: 0, canvasswitches: 0, shaderswitches: 0, drawcallsbatched: 0 };
  }

  /** reset at the start of the main loop iteration */
  resetForRun() {
    this.setCanvas(0);
    this.st.m = ident();
    this.stack = [];
  }

  /* ------------------------------------------------------------ state */

  private applyClip(ctx: Ctx) {
    if (!this.clipDirty) return;
    this.clipDirty = false;
    if (this.clipSaved) { ctx.restore(); this.clipSaved = false; }
    const sc = this.st.scissor, stt = this.st.stencilTest;
    if (!sc && !(stt && this.stencilPath)) return;
    ctx.save();
    this.clipSaved = true;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (sc) { ctx.beginPath(); ctx.rect(sc[0], sc[1], sc[2], sc[3]); ctx.clip(); }
    if (stt && this.stencilPath) {
      const [cmp, v] = stt;
      const test = (sv: number) => cmp === 'always' || (cmp === 'equal' && sv === v) || (cmp === 'notequal' && sv !== v) ||
        (cmp === 'less' && sv < v) || (cmp === 'lequal' && sv <= v) || (cmp === 'greater' && sv > v) || (cmp === 'gequal' && sv >= v);
      const pin = test(this.stencilValue), pout = test(0);
      if (pin && !pout) ctx.clip(this.stencilPath);
      else if (!pin && pout) {
        const p = new Path2D();
        p.rect(-1e5, -1e5, 2e5, 2e5);
        p.addPath(this.stencilPath);
        ctx.clip(p, 'evenodd');
      } else if (!pin && !pout) { ctx.beginPath(); ctx.rect(0, 0, 0, 0); ctx.clip(); }
    }
  }

  /** prepare the current target for a draw call with the local transform `lm` */
  private prep(lm?: Mat): Ctx {
    const ctx = this.ctx;
    this.applyClip(ctx);
    const m = lm ? mul(this.st.m, lm) : this.st.m;
    ctx.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
    ctx.globalCompositeOperation = BLEND[this.st.blend] ?? 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = this.st.colorCss;
    ctx.strokeStyle = this.st.colorCss;
    ctx.lineWidth = this.st.lineWidth;
    ctx.lineJoin = this.st.lineJoin === 'bevel' ? 'bevel' : this.st.lineJoin === 'none' ? 'miter' : 'miter';
    ctx.lineCap = 'butt';
    this.stats.drawcalls++;
    if (this.target) this.touchCanvas();
    return ctx;
  }

  private touchCanvas() { const t = this.h.get<Texture>(this.target); if (t) t.version++; }

  setColor(r: number, g: number, b: number, a: number) {
    const c = this.st.color;
    c[0] = r; c[1] = g; c[2] = b; c[3] = a;
    this.st.colorCss = rgbaCss(r, g, b, a);
  }

  setCanvas(id: number) {
    if (id === this.target) return;
    if (this.clipSaved) { this.ctx.restore(); this.clipSaved = false; }
    this.target = id;
    if (id) {
      const t = this.h.must<Texture>(id, 'Canvas');
      this.ctx = t.ctx!;
    } else this.ctx = this.screenCtx;
    this.clipDirty = true;
    this.stats.canvasswitches++;
  }

  dims(): [number, number] {
    if (this.target) { const t = this.h.must<Texture>(this.target); return [t.w, t.h]; }
    return [this.screen.width, this.screen.height];
  }

  clear(r: number, g: number, b: number, a: number, has: boolean) {
    const ctx = this.ctx;
    if (this.clipSaved) { ctx.restore(); this.clipSaved = false; this.clipDirty = true; }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    const [w, h] = this.dims();
    if (this.target || !has) ctx.clearRect(0, 0, w, h);
    if (has && (a > 0 || !this.target)) {
      ctx.fillStyle = rgbaCss(r, g, b, this.target ? a : 1);
      ctx.fillRect(0, 0, w, h);
    } else if (!this.target && !has) {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, w, h);
    }
    if (this.target) this.touchCanvas();
  }

  push(kind: string) {
    if (this.stack.length > 128) throw new Error('Estouro da pilha de transformações (push sem pop?)');
    if (kind === 'all') this.stack.push({ kind, s: { ...this.st, color: [...this.st.color] as Color, bg: [...this.st.bg] as Color, m: copyMat(this.st.m), scissor: this.st.scissor ? [...this.st.scissor] as State['scissor'] : null } });
    else this.stack.push({ kind, s: copyMat(this.st.m) });
  }
  pop() {
    const top = this.stack.pop();
    if (!top) throw new Error('Mínimo da pilha atingido (pop sem push correspondente)');
    if (top.kind === 'all') {
      const s = top.s as State;
      const clipChanged = JSON.stringify(s.scissor) !== JSON.stringify(this.st.scissor) || JSON.stringify(s.stencilTest) !== JSON.stringify(this.st.stencilTest);
      this.st = s;
      this.shaders.current = s.shader;
      if (clipChanged) this.clipDirty = true;
    } else this.st.m = top.s as Mat;
  }
  stackDepth() { return this.stack.length; }

  setScissor(x?: number, y?: number, w?: number, h?: number) {
    this.st.scissor = x == null ? null : [x, y!, Math.max(0, w!), Math.max(0, h!)];
    this.clipDirty = true;
  }
  intersectScissor(x: number, y: number, w: number, h: number) {
    const s = this.st.scissor;
    if (!s) return this.setScissor(x, y, w, h);
    const x1 = Math.max(s[0], x), y1 = Math.max(s[1], y), x2 = Math.min(s[0] + s[2], x + w), y2 = Math.min(s[1] + s[3], y + h);
    this.setScissor(x1, y1, Math.max(0, x2 - x1), Math.max(0, y2 - y1));
  }

  /* ---------------------------------------------------------- stencil */

  stencilBegin(action: string, value: number, keep: boolean) {
    this.stencilBuilding = { path: new Path2D(), keep, action };
    this.stencilValue = action === 'replace' ? value : 1;
  }
  stencilEnd() {
    const b = this.stencilBuilding;
    this.stencilBuilding = null;
    if (!b) return;
    if (b.keep && this.stencilPath) { const p = new Path2D(this.stencilPath); p.addPath(b.path); this.stencilPath = p; }
    else this.stencilPath = b.path;
    this.clipDirty = true;
  }
  setStencilTest(cmp?: string, value?: number) {
    this.st.stencilTest = cmp ? [cmp, value ?? 0] : null;
    this.clipDirty = true;
  }

  /** while building a stencil, shapes are added to the mask instead of drawn */
  private stencilAdd(p: Path2D, lm?: Mat): boolean {
    if (!this.stencilBuilding) return false;
    const m = lm ? mul(this.st.m, lm) : this.st.m;
    this.stencilBuilding.path.addPath(p, new DOMMatrix([m.a, m.b, m.c, m.d, m.e, m.f]));
    return true;
  }

  /* ------------------------------------------------------- primitives */

  private shaderPrimitiveWarn() {
    if (this.shaders.current) this.warnOnce('shader-prim', 'Shaders no preview web se aplicam a imagens/canvas desenhados; formas primitivas são desenhadas sem o shader.');
  }

  rect(mode: string, x: number, y: number, w: number, h: number, rx: number, ry: number) {
    const p = new Path2D();
    if (rx > 0 || ry > 0) {
      const r = Math.min(Math.max(rx, ry), Math.abs(w) / 2, Math.abs(h) / 2);
      if ((p as any).roundRect) (p as any).roundRect(x, y, w, h, r);
      else p.rect(x, y, w, h);
    } else p.rect(x, y, w, h);
    if (this.stencilAdd(p)) return;
    this.shaderPrimitiveWarn();
    const ctx = this.prep();
    if (mode === 'fill') ctx.fill(p); else ctx.stroke(p);
  }

  ellipse(mode: string, x: number, y: number, rx: number, ry: number) {
    const p = new Path2D();
    p.ellipse(x, y, Math.abs(rx), Math.abs(ry), 0, 0, Math.PI * 2);
    if (this.stencilAdd(p)) return;
    this.shaderPrimitiveWarn();
    const ctx = this.prep();
    if (mode === 'fill') ctx.fill(p); else ctx.stroke(p);
  }

  arc(mode: string, type: string, x: number, y: number, r: number, a1: number, a2: number) {
    const p = new Path2D();
    const ccw = a2 < a1;
    if (type === 'pie' || mode === 'fill' && type !== 'open' && type !== 'closed') { p.moveTo(x, y); p.arc(x, y, r, a1, a2, ccw); p.closePath(); }
    else { p.arc(x, y, r, a1, a2, ccw); if (type === 'closed' || mode === 'fill') p.closePath(); }
    if (this.stencilAdd(p)) return;
    const ctx = this.prep();
    if (mode === 'fill') ctx.fill(p); else ctx.stroke(p);
  }

  polygon(mode: string, pts: number[]) {
    if (pts.length < 6) throw new Error('Polígono precisa de pelo menos 3 vértices');
    const p = new Path2D();
    p.moveTo(pts[0], pts[1]);
    for (let i = 2; i + 1 < pts.length; i += 2) p.lineTo(pts[i], pts[i + 1]);
    p.closePath();
    if (this.stencilAdd(p)) return;
    this.shaderPrimitiveWarn();
    const ctx = this.prep();
    if (mode === 'fill') ctx.fill(p); else ctx.stroke(p);
  }

  line(pts: number[]) {
    if (pts.length < 4) throw new Error('Linha precisa de pelo menos 2 pontos');
    const p = new Path2D();
    p.moveTo(pts[0], pts[1]);
    for (let i = 2; i + 1 < pts.length; i += 2) p.lineTo(pts[i], pts[i + 1]);
    if (this.stencilBuilding) return;
    const ctx = this.prep();
    ctx.stroke(p);
  }

  points(pts: number[]) {
    const ctx = this.prep();
    const m = this.st.m;
    const s = this.st.pointSize;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = 0; i + 1 < pts.length; i += 2) {
      const x = m.a * pts[i] + m.c * pts[i + 1] + m.e, y = m.b * pts[i] + m.d * pts[i + 1] + m.f;
      ctx.fillRect(x - s / 2, y - s / 2, s, s);
    }
  }

  /* ---------------------------------------------------------- textures */

  newTexture(kind: 'image' | 'canvas', src: CanvasImageSource, w: number, h: number, path?: string): number {
    const t: Texture = { kind, src, w, h, min: this.defaultFilter[0], mag: this.defaultFilter[1], wrapH: 'clamp', wrapV: 'clamp', version: 0, path };
    if (kind === 'canvas') t.ctx = (src as HTMLCanvasElement).getContext('2d')!;
    return this.h.add(t);
  }

  newImage(path: string): number {
    const bmp = this.bitmaps.get(path);
    if (!bmp) throw new Error(`Não foi possível abrir a imagem "${path}": arquivo não existe ou formato não suportado`);
    return this.newTexture('image', bmp, bmp.width, bmp.height, path);
  }

  newCanvas(w: number, h: number): number {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.floor(w));
    c.height = Math.max(1, Math.floor(h));
    return this.newTexture('canvas', c, c.width, c.height);
  }

  imageFromData(d: ImageDataObj): number {
    const c = document.createElement('canvas');
    c.width = d.w; c.height = d.h;
    const ctx = c.getContext('2d')!;
    ctx.putImageData(new ImageData(new Uint8ClampedArray(d.data), d.w, d.h), 0, 0);
    const id = this.newTexture('image', c, d.w, d.h);
    this.h.get<Texture>(id)!.ctx = ctx;
    return id;
  }

  replacePixels(texId: number, d: ImageDataObj) {
    const t = this.h.must<Texture>(texId, 'Image');
    if (!t.ctx) {
      const c = document.createElement('canvas');
      c.width = t.w; c.height = t.h;
      t.ctx = c.getContext('2d')!;
      t.src = c;
    }
    t.ctx.putImageData(new ImageData(new Uint8ClampedArray(d.data), d.w, d.h), 0, 0);
    t.version++;
  }

  /** swap the bitmap of every Image loaded from `path` (hot reload of assets) */
  reloadImage(path: string, bmp: ImageBitmap) {
    this.bitmaps.set(path, bmp);
    for (const o of this.h.values()) {
      const t = o as Texture;
      if (t && t.kind === 'image' && t.path === path) { t.src = bmp; t.w = bmp.width; t.h = bmp.height; t.version++; }
    }
  }

  setDefaultFilter(min: Filter, mag: Filter, an: number) { this.defaultFilter = [min, mag, an]; }
  getDefaultFilter() { return multi(...this.defaultFilter); }

  /** source image multiplied by the current color (Canvas2D has no tint) */
  private tinted(t: Texture, texId: number): CanvasImageSource {
    const [r, g, b] = this.st.color;
    if (r >= 0.999 && g >= 0.999 && b >= 0.999) return t.src;
    const key = `${texId}:${t.version}:${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)}`;
    let c = this.tintCache.get(key);
    if (c) { this.tintCache.delete(key); this.tintCache.set(key, c); return c; }
    c = document.createElement('canvas');
    c.width = t.w; c.height = t.h;
    const x = c.getContext('2d')!;
    x.drawImage(t.src, 0, 0);
    x.globalCompositeOperation = 'multiply';
    x.fillStyle = rgbaCss(r, g, b, 1);
    x.fillRect(0, 0, t.w, t.h);
    x.globalCompositeOperation = 'destination-in';
    x.drawImage(t.src, 0, 0);
    this.tintCache.set(key, c);
    if (this.tintCache.size > 96) this.tintCache.delete(this.tintCache.keys().next().value!);
    return c;
  }

  private quadOf(qid: number, t: Texture): [number, number, number, number] {
    if (!qid) return [0, 0, t.w, t.h];
    const q = this.h.must<Quad>(qid, 'Quad');
    const fx = t.w / (q.sw || t.w), fy = t.h / (q.sh || t.h);
    return [q.x * fx, q.y * fy, q.w * fx, q.h * fy];
  }

  /** draw a texture region with the full LÖVE pipeline (tint, shader, wrap, filter) */
  private blit(texId: number, t: Texture, qid: number, lm: Mat, qwOverride?: [number, number]) {
    let [sx, sy, sw, sh] = this.quadOf(qid, t);
    if (qwOverride) { sw = qwOverride[0]; sh = qwOverride[1]; }
    if (this.stencilBuilding) { const p = new Path2D(); p.rect(0, 0, sw, sh); this.stencilAdd(p, lm); return; }
    const ctx = this.prep(lm);
    const a = this.st.color[3];
    ctx.globalAlpha = clamp01(a);
    ctx.imageSmoothingEnabled = t.mag !== 'nearest';
    let src: CanvasImageSource = t.src;
    if (this.shaders.current) {
      const out = this.shaders.apply(this.shaders.current, t, texId, sx, sy, sw, sh, this.st.color, this.st.m, lm, this.screen.width, this.screen.height, (id) => this.h.get<Texture>(id));
      if (out) { ctx.globalAlpha = 1; ctx.drawImage(out, 0, 0, sw, sh, 0, 0, sw, sh); return; }
    }
    src = this.tinted(t, texId);
    const repeat = (t.wrapH === 'repeat' || t.wrapH === 'mirroredrepeat') && (sx < 0 || sy < 0 || sx + sw > t.w + 0.01 || sy + sh > t.h + 0.01);
    if (repeat) {
      const pat = ctx.createPattern(src, 'repeat');
      if (pat) {
        pat.setTransform(new DOMMatrix([1, 0, 0, 1, -sx, -sy]));
        ctx.fillStyle = pat;
        ctx.fillRect(0, 0, sw, sh);
        return;
      }
    }
    // clamp the source rect to the texture (spec-compliant drawImage)
    const cx = Math.max(0, sx), cy = Math.max(0, sy);
    const cw = Math.min(t.w, sx + sw) - cx, ch = Math.min(t.h, sy + sh) - cy;
    if (cw <= 0 || ch <= 0) return;
    ctx.drawImage(src, cx, cy, cw, ch, cx - sx, cy - sy, cw, ch);
  }

  draw(id: number, qid: number, lm: Mat) {
    const o = this.h.must<any>(id, 'Drawable');
    if (o.kind === 'image' || o.kind === 'canvas') {
      if (o.kind === 'canvas' && id === this.target) throw new Error('Não é possível desenhar um Canvas nele mesmo');
      this.blit(id, o as Texture, qid, lm);
    } else if (o.kind === 'batch') this.drawBatch(o as Batch & { kind: string }, lm);
    else if (o.kind === 'mesh') this.drawMesh(o as Mesh & { kind: string }, lm);
    else if (o instanceof ParticleSystem) this.drawParticles(o, lm);
    else throw new Error('Objeto não pode ser desenhado');
  }

  /* -------------------------------------------------------- batches */

  newBatch(tex: number, size: number): number {
    const b: Batch & { kind: string } = { kind: 'batch', tex, size, entries: [], color: null, range: null };
    return this.h.add(b);
  }
  batchAdd(id: number, q: number, index: number, m: Mat): number {
    const b = this.h.must<Batch>(id, 'SpriteBatch');
    const e: BatchEntry = { q, m, color: b.color ? [...b.color] as Color : null };
    if (index > 0) { if (b.entries[index - 1]) b.entries[index - 1] = e; return index; }
    if (b.entries.length >= b.size) b.size = Math.max(b.size * 2, 1);
    b.entries.push(e);
    return b.entries.length;
  }
  private drawBatch(b: Batch, lm: Mat) {
    const t = this.h.must<Texture>(b.tex, 'Texture');
    const base = this.st.color.slice() as Color;
    const from = b.range ? b.range[0] - 1 : 0, to = b.range ? b.range[1] : b.entries.length;
    const saveCss = this.st.colorCss;
    const dc = this.stats.drawcalls;
    for (let i = Math.max(0, from); i < Math.min(to, b.entries.length); i++) {
      const e = b.entries[i];
      if (e.color) this.setColor(base[0] * e.color[0], base[1] * e.color[1], base[2] * e.color[2], base[3] * e.color[3]);
      this.blit(b.tex, t, e.q, mul(lm, e.m));
      if (e.color) { this.st.color = base.slice() as Color; this.st.colorCss = saveCss; }
    }
    this.stats.drawcallsbatched += this.stats.drawcalls - dc;
    this.stats.drawcalls = dc + 1;
  }

  /* ----------------------------------------------------------- meshes */

  newMesh(verts: unknown, mode: string): number {
    const v = arr<unknown>(verts).map((x) => normVertex(arr<number>(x)));
    const m: Mesh & { kind: string } = { kind: 'mesh', verts: v, mode, tex: 0, map: null, range: null };
    return this.h.add(m);
  }
  private meshTris(m: Mesh): number[][] {
    let idx = m.map ? m.map.map((i) => i - 1) : m.verts.map((_, i) => i);
    if (m.range) idx = idx.slice(m.range[0] - 1, m.range[1]);
    const tris: number[][] = [];
    if (m.mode === 'triangles') for (let i = 0; i + 2 < idx.length; i += 3) tris.push([idx[i], idx[i + 1], idx[i + 2]]);
    else if (m.mode === 'strip') for (let i = 0; i + 2 < idx.length; i++) tris.push(i % 2 ? [idx[i + 1], idx[i], idx[i + 2]] : [idx[i], idx[i + 1], idx[i + 2]]);
    else if (m.mode === 'fan') for (let i = 1; i + 1 < idx.length; i++) tris.push([idx[0], idx[i], idx[i + 1]]);
    return tris;
  }
  private drawMesh(m: Mesh, lm: Mat) {
    const tex = m.tex ? this.h.get<Texture>(m.tex) : undefined;
    if (m.mode === 'points') {
      const pts: number[] = [];
      for (const v of m.verts) pts.push(v[0], v[1]);
      const save = copyMat(this.st.m);
      this.st.m = mul(this.st.m, lm);
      this.points(pts);
      this.st.m = save;
      return;
    }
    const tris = this.meshTris(m);
    const ctx = this.prep(lm);
    const [cr, cg, cb, ca] = this.st.color;
    for (const [i0, i1, i2] of tris) {
      const a = m.verts[i0], b = m.verts[i1], c = m.verts[i2];
      if (!a || !b || !c) continue;
      if (this.stencilBuilding) { const p = new Path2D(); p.moveTo(a[0], a[1]); p.lineTo(b[0], b[1]); p.lineTo(c[0], c[1]); p.closePath(); this.stencilAdd(p, lm); continue; }
      const r = (a[4] + b[4] + c[4]) / 3 * cr, g = (a[5] + b[5] + c[5]) / 3 * cg, bl = (a[6] + b[6] + c[6]) / 3 * cb, al = (a[7] + b[7] + c[7]) / 3 * ca;
      if (!tex) {
        ctx.fillStyle = rgbaCss(r, g, bl, al);
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.closePath(); ctx.fill();
        continue;
      }
      drawTexturedTriangle(ctx, tex.src, tex.w, tex.h, a, b, c, mul(this.st.m, lm), al);
    }
  }

  /* -------------------------------------------------------- particles */

  private drawParticles(ps: ParticleSystem, lm: Mat) {
    const t = this.h.get<Texture>(ps.tex);
    if (!t) return;
    const base = this.st.color.slice() as Color;
    const css = this.st.colorCss;
    const dc = this.stats.drawcalls;
    for (const p of ps.live()) {
      this.setColor(base[0] * p.color[0], base[1] * p.color[1], base[2] * p.color[2], base[3] * p.color[3]);
      const [qx, qy, qw, qh] = this.quadOf(p.quad, t);
      void qx; void qy;
      const ox = ps.offsetX ?? qw / 2, oy = ps.offsetY ?? qh / 2;
      this.blit(ps.tex, t, p.quad, mul(lm, local(p.x, p.y, p.rotation, p.size, p.size, ox, oy, 0, 0)));
    }
    this.st.color = base; this.st.colorCss = css;
    this.stats.drawcalls = dc + 1;
  }

  /* --------------------------------------------------------- fonts */

  makeFont(family: string, size: number): FontObj {
    const css = `${size}px ${family}`;
    const x = this.scratch.getContext('2d')!;
    x.font = css;
    const mm = x.measureText('ÁMgjy|');
    const ascent = Math.ceil((mm as any).fontBoundingBoxAscent ?? mm.actualBoundingBoxAscent ?? size * 0.8);
    const descent = Math.ceil((mm as any).fontBoundingBoxDescent ?? mm.actualBoundingBoxDescent ?? size * 0.2);
    return { css, family, size, ascent, descent, height: ascent + descent, lineHeight: 1, filter: this.defaultFilter[1] };
  }

  /** BMFont (.fnt + page images); `readText` reads project files */
  newBMFont(path: string, readText: (p: string) => string | undefined): number {
    const text = readText(path);
    if (text == null) throw new Error(`Não foi possível carregar a fonte "${path}": arquivo não existe`);
    const d = parseBMFont(text);
    const dir = path.includes('/') ? path.slice(0, path.lastIndexOf('/') + 1) : '';
    const pages: Texture[] = [];
    for (const [id, file] of d.pages) {
      const p = (dir + file).replace(/\/\.\//g, '/');
      const bmp = this.bitmaps.get(p);
      if (!bmp) throw new Error(`Imagem da fonte não encontrada: ${p}`);
      pages[id] = this.h.get<Texture>(this.newTexture('image', bmp, bmp.width, bmp.height, p))!;
    }
    const f: FontObj = { css: '', family: 'bmfont', size: d.lineHeight, ascent: d.base, descent: Math.max(0, d.lineHeight - d.base), height: d.lineHeight, lineHeight: 1, filter: this.defaultFilter[1],
      bm: { pages, chars: d.chars, lineHeight: d.lineHeight, base: d.base, kern: d.kern } };
    return this.h.add(f);
  }

  newFont(path: string | null, size: number): number {
    if (path == null) return this.h.add(this.makeFont(DEFAULT_FONT_FAMILY, size));
    const fam = this.fontFaces.get(path);
    if (!fam) throw new Error(`Não foi possível carregar a fonte "${path}"`);
    return this.h.add(this.makeFont(`"${fam}", ${DEFAULT_FONT_FAMILY}`, size));
  }

  newImageFont(src: string | number, glyphs: string, spacing: number, imgdata: (id: number) => ImageDataObj): number {
    let tex: Texture; let data: ImageDataObj;
    if (typeof src === 'number') {
      data = imgdata(src);
      tex = this.h.get<Texture>(this.imageFromData(data))!;
    } else {
      const bmp = this.bitmaps.get(src);
      if (!bmp) throw new Error(`Não foi possível abrir a imagem "${src}"`);
      tex = this.h.get<Texture>(this.newTexture('image', bmp, bmp.width, bmp.height, src))!;
      const c = document.createElement('canvas');
      c.width = bmp.width; c.height = bmp.height;
      const x = c.getContext('2d', { willReadFrequently: true })!;
      x.drawImage(bmp, 0, 0);
      data = { w: c.width, h: c.height, data: x.getImageData(0, 0, c.width, c.height).data };
    }
    // the separator color is the top-left pixel; glyphs are the runs between separators
    const d = data.data;
    const sep = [d[0], d[1], d[2], d[3]];
    const isSep = (x: number) => { const i = x * 4; return d[i] === sep[0] && d[i + 1] === sep[1] && d[i + 2] === sep[2] && d[i + 3] === sep[3]; };
    const map = new Map<string, Glyph>();
    const chars = Array.from(glyphs);
    let x = 0, gi = 0;
    while (x < data.w && gi < chars.length) {
      while (x < data.w && isSep(x)) x++;
      const start = x;
      while (x < data.w && !isSep(x)) x++;
      if (x > start) map.set(chars[gi++], { x: start, w: x - start });
    }
    const f: FontObj = { css: '', family: 'imagefont', size: data.h, ascent: data.h, descent: 0, height: data.h, lineHeight: 1, filter: tex.mag, image: { tex, glyphs: map, spacing } };
    tex.min = 'nearest'; tex.mag = this.defaultFilter[1];
    return this.h.add(f);
  }

  textWidth(fid: number, s: string): number {
    const f = this.h.must<FontObj>(fid, 'Font');
    let max = 0;
    for (const line of s.split('\n')) max = Math.max(max, this.lineWidthOf(f, line));
    return Math.ceil(max);
  }
  private lineWidthOf(f: FontObj, s: string): number {
    if (f.bm) {
      let w = 0, prev = 0;
      for (const ch of s) { const code = ch.codePointAt(0)!; const g = f.bm.chars.get(code); w += (g ? g.xa : 0) + (f.bm.kern.get(prev + ',' + code) ?? 0); prev = code; }
      return w;
    }
    if (f.image) {
      let w = 0;
      for (const ch of s) { const g = f.image.glyphs.get(ch); w += (g ? g.w : 0) + f.image.spacing; }
      return w;
    }
    const x = this.scratch.getContext('2d')!;
    x.font = f.css;
    return x.measureText(s).width;
  }

  wrap(fid: number, text: string, limit: number): string[] {
    const f = this.h.must<FontObj>(fid, 'Font');
    const out: string[] = [];
    for (const para of text.split('\n')) {
      if (limit >= 1e8) { out.push(para); continue; }
      const words = para.split(/(\s+)/);
      let line = '';
      for (const w of words) {
        if (!w) continue;
        const cand = line + w;
        if (line && /\S/.test(w) && this.lineWidthOf(f, cand.trimEnd()) > limit) {
          out.push(line.trimEnd());
          line = w;
          // break very long words
          while (this.lineWidthOf(f, line) > limit && line.length > 1) {
            let cut = line.length - 1;
            while (cut > 1 && this.lineWidthOf(f, line.slice(0, cut)) > limit) cut--;
            out.push(line.slice(0, cut));
            line = line.slice(cut);
          }
        } else line = cand;
      }
      out.push(line.trimEnd());
    }
    return out;
  }

  /** spans = [colorOrFalse, text, colorOrFalse, text...] */
  print(fid: number, spansRaw: unknown, lm: Mat, limit: number, align: string) {
    const f = this.h.must<FontObj>(fid, 'Font');
    const spansArr = arr<unknown>(spansRaw);
    const spans: { color: Color | null; text: string }[] = [];
    if (spansArr.length === 1) spans.push({ color: null, text: String(spansArr[0] ?? '') });
    else for (let i = 0; i + 1 < spansArr.length; i += 2) {
      const c = spansArr[i];
      spans.push({ color: c ? arr<number>(c) as Color : null, text: String(spansArr[i + 1] ?? '') });
    }
    const full = spans.map((s) => s.text).join('');
    if (!full) return;
    const lines = limit > 0 && limit < 1e8 ? this.wrap(fid, full, limit) : full.split('\n');
    const lh = f.height * f.lineHeight;
    const base = this.st.color.slice() as Color;
    const baseCss = this.st.colorCss;
    if (this.stencilBuilding) {
      lines.forEach((l, i) => { const p = new Path2D(); p.rect(0, i * lh, this.lineWidthOf(f, l), f.height); this.stencilAdd(p, lm); });
      return;
    }
    const ctx = this.prep(lm);
    ctx.font = f.css;
    ctx.textBaseline = 'alphabetic';
    ctx.imageSmoothingEnabled = f.filter !== 'nearest';
    // map character offsets back to spans for colored text
    let offset = 0;
    const colorAt = (pos: number): Color | null => {
      let acc = 0;
      for (const s of spans) { if (pos < acc + s.text.length) return s.color; acc += s.text.length; }
      return null;
    };
    const multiColor = spans.some((s) => s.color);
    const consumed = (l: string) => { const i = full.indexOf(l, offset); offset = (i >= 0 ? i : offset) + l.length; return i >= 0 ? i : offset - l.length; };
    lines.forEach((line, li) => {
      const start = consumed(line);
      const w = this.lineWidthOf(f, line);
      let x = 0;
      const lim = limit > 0 && limit < 1e8 ? limit : 0;
      if (lim && align === 'center') x = Math.floor((lim - w) / 2);
      else if (lim && align === 'right') x = lim - w;
      const y = li * lh;
      const justify = lim && align === 'justify' && li < lines.length - 1;
      const extra = justify ? (lim - w) / Math.max(1, (line.match(/ /g) ?? []).length) : 0;
      if (!multiColor && !justify && !f.image && !f.bm) {
        ctx.fillText(line, x, y + f.ascent);
        return;
      }
      // per character (colored / justified / image font)
      let cx = x;
      let i = 0;
      for (const ch of line) {
        const col = colorAt(start + i);
        const c = col ? [base[0] * col[0], base[1] * col[1], base[2] * col[2], base[3] * (col[3] ?? 1)] as Color : base;
        if (f.bm) {
          const code = ch.codePointAt(0)!;
          const g = f.bm.chars.get(code);
          if (g) {
            const tex = f.bm.pages[g.page];
            if (tex && g.w > 0 && g.h > 0) {
              this.setColor(c[0], c[1], c[2], c[3]);
              ctx.globalAlpha = clamp01(c[3]);
              ctx.drawImage(this.tinted(tex, -fid - 1000 * (g.page + 1)), g.x, g.y, g.w, g.h, cx + g.xo, y + g.yo, g.w, g.h);
            }
            cx += g.xa;
          }
        } else if (f.image) {
          const g = f.image.glyphs.get(ch);
          if (g) {
            this.setColor(c[0], c[1], c[2], c[3]);
            const tex = f.image.tex;
            const src = this.tinted(tex, -fid);
            ctx.globalAlpha = clamp01(c[3]);
            ctx.drawImage(src, g.x, 0, g.w, tex.h, cx, y, g.w, tex.h);
            cx += g.w + f.image.spacing;
          } else cx += f.image.spacing;
        } else {
          ctx.fillStyle = rgbaCss(c[0], c[1], c[2], c[3]);
          ctx.fillText(ch, cx, y + f.ascent);
          cx += ctx.measureText(ch).width;
        }
        if (ch === ' ') cx += extra;
        i += ch.length;
      }
    });
    this.st.color = base; this.st.colorCss = baseCss;
  }

  /* --------------------------------------------------------- misc */

  screenshot(): ImageDataObj {
    const c = this.screen;
    const x = this.screenCtx;
    return { w: c.width, h: c.height, data: x.getImageData(0, 0, c.width, c.height).data };
  }

  canvasImageData(id: number, x: number, y: number, w: number, h: number): ImageDataObj {
    const t = this.h.must<Texture>(id, 'Canvas');
    if (!w) w = t.w; if (!h) h = t.h;
    return { w, h, data: t.ctx!.getImageData(x, y, w, h).data };
  }

  textureMemoryKB(): number {
    let n = 0;
    for (const o of this.h.values()) if (o && (o.kind === 'image' || o.kind === 'canvas')) n += o.w * o.h * 4;
    return Math.round(n / 1024);
  }

  counts() {
    let images = 0, canvases = 0, fonts = 0;
    for (const o of this.h.values()) {
      if (o?.kind === 'image') images++;
      else if (o?.kind === 'canvas') canvases++;
      else if (o && 'ascent' in o) fonts++;
    }
    return { images, canvases, fonts };
  }

  /** error screen in the style of LÖVE's default error handler */
  drawError(msg: string, trace: string) {
    this.setCanvas(0);
    const ctx = this.screenCtx;
    if (this.clipSaved) { ctx.restore(); this.clipSaved = false; }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgb(89,157,220)';
    ctx.fillRect(0, 0, this.screen.width, this.screen.height);
    ctx.fillStyle = '#fff';
    ctx.font = `14px ${DEFAULT_FONT_FAMILY}`;
    ctx.textBaseline = 'top';
    const text = `Error\n\n${msg}\n\n${trace}`;
    const maxW = this.screen.width - 140;
    let y = 70;
    for (const para of text.split('\n')) {
      let line = '';
      for (const w of para.split(' ')) {
        const cand = line ? line + ' ' + w : w;
        if (ctx.measureText(cand).width > maxW && line) { ctx.fillText(line, 70, y); y += 18; line = w; } else line = cand;
      }
      ctx.fillText(line, 70, y); y += 18;
      if (y > this.screen.height - 20) break;
    }
  }

  /* -------------------------------------------------- bridge helpers */

  transformPoint(x: number, y: number) { const m = this.st.m; return multi(m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f); }
  inverseTransformPoint(x: number, y: number) { const m = invert(this.st.m); return multi(m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f); }
  mulTransform(a: number, b: number, c: number, d: number, e: number, f: number) { mulInto(this.st.m, a, b, c, d, e, f); }
  origin() { this.st.m = ident(); }
  /** love.graphics.reset */
  reset() {
    this.setCanvas(0);
    const bg = this.st.bg;
    this.st = this.freshState();
    this.st.bg = bg;
    this.shaders.current = 0;
    this.stack = [];
    this.clipDirty = true;
  }
  nz = nz;
}

function normVertex(v: number[]): number[] {
  return [nz(v[0]), nz(v[1]), nz(v[2]), nz(v[3]), v[4] ?? 1, v[5] ?? 1, v[6] ?? 1, v[7] ?? 1];
}

/** affine texture mapping of one triangle (classic canvas technique) */
function drawTexturedTriangle(ctx: Ctx, img: CanvasImageSource, tw: number, th: number, a: number[], b: number[], c: number[], m: Mat, alpha: number) {
  const x0 = a[0], y0 = a[1], x1 = b[0], y1 = b[1], x2 = c[0], y2 = c[1];
  const u0 = a[2] * tw, v0 = a[3] * th, u1 = b[2] * tw, v1 = b[3] * th, u2 = c[2] * tw, v2 = c[3] * th;
  const det = u0 * v1 + v0 * u2 + u1 * v2 - v1 * u2 - v0 * u1 - u0 * v2;
  if (!det) return;
  const A = (x0 * v1 + v0 * x2 + x1 * v2 - v1 * x2 - v0 * x1 - x0 * v2) / det;
  const B = (y0 * v1 + v0 * y2 + y1 * v2 - v1 * y2 - v0 * y1 - y0 * v2) / det;
  const C = (u0 * x1 + x0 * u2 + u1 * x2 - x1 * u2 - x0 * u1 - u0 * x2) / det;
  const D = (u0 * y1 + y0 * u2 + u1 * y2 - y1 * u2 - y0 * u1 - u0 * y2) / det;
  const E = (u0 * v1 * x2 + v0 * x1 * u2 + x0 * u1 * v2 - x0 * v1 * u2 - v0 * u1 * x2 - u0 * x1 * v2) / det;
  const F = (u0 * v1 * y2 + v0 * y1 * u2 + y0 * u1 * v2 - y0 * v1 * u2 - v0 * u1 * y2 - u0 * y1 * v2) / det;
  ctx.save();
  ctx.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
  ctx.beginPath();
  // expand slightly to hide seams between triangles
  const cx = (x0 + x1 + x2) / 3, cy = (y0 + y1 + y2) / 3;
  const grow = (x: number, y: number): [number, number] => { const dx = x - cx, dy = y - cy, l = Math.hypot(dx, dy) || 1; return [x + dx / l * 0.5, y + dy / l * 0.5]; };
  ctx.moveTo(...grow(x0, y0)); ctx.lineTo(...grow(x1, y1)); ctx.lineTo(...grow(x2, y2));
  ctx.closePath();
  ctx.clip();
  ctx.transform(A, B, C, D, E, F);
  ctx.globalAlpha = clamp01(alpha);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}
