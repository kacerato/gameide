/** Canvas2D drawing primitives used by the Lua display list (runtime/lua/core.lua). */

type Paint =
  | { kind: 'color'; r: number; g: number; b: number; a: number; css: string; filter: string; effect: string; params: Record<string, number> }
  | { kind: 'gradient'; c1: string; c2: string; a: number; dir: string; filter: string; effect: string; params: Record<string, number> }
  | { kind: 'image'; img: number; a: number; filter: string; effect: string; params: Record<string, number> };

/** decoded image or render target (snapshot) */
export type Tex = ImageBitmap | HTMLCanvasElement;

interface Target { cv: HTMLCanvasElement; ctx: CanvasRenderingContext2D }
interface SavedCtx { ctx: CanvasRenderingContext2D; k: number; saveDepth: number; curFilter: string; missed: boolean }

interface TextRec { text: string; font: string; size: number; wrap: number; align: string; lines: string[]; widths: number[]; width: number; lineH: number }

const BLEND: Record<string, GlobalCompositeOperation> = {
  normal: 'source-over', add: 'lighter', multiply: 'multiply', screen: 'screen', dstOut: 'destination-out', srcIn: 'source-in',
};

/** fill effects mapped to CSS canvas filters (subset of Solar2D's "filter.*") */
const EFFECTS: Record<string, (p: Record<string, number>) => string> = {
  'filter.grayscale': () => 'grayscale(1)',
  'filter.desaturate': (p) => `saturate(${1 - (p.intensity ?? 0.5)})`,
  'filter.saturate': (p) => `saturate(${p.intensity ?? 2})`,
  'filter.sepia': (p) => `sepia(${p.intensity ?? 1})`,
  'filter.invert': () => 'invert(1)',
  'filter.blur': () => 'blur(2px)',
  'filter.blurGaussian': (p) => `blur(${Math.max(1, (p['horizontal.blurSize'] ?? 8) / 4)}px)`,
  'filter.brightness': (p) => `brightness(${1 + (p.intensity ?? 0)})`,
  'filter.contrast': (p) => `contrast(${p.contrast ?? 1})`,
  'filter.hue': (p) => `hue-rotate(${p.angle ?? 0}deg)`,
  'filter.opacity': (p) => `opacity(${p.opacity ?? 1})`,
  'filter.colorChannelOffset': () => 'none',
  'filter.pixelate': () => 'none',
};

export class Renderer {
  ctx: CanvasRenderingContext2D;
  k = 1;
  drawCalls = 0;
  private paints = new Map<number, Paint>();
  private nextPaint = 1;
  private paths = new Map<number, number[]>();
  private nextPath = 1;
  private texts = new Map<number, TextRec>();
  private nextText = 1;
  /** textures by id; null while the image is still being decoded (on demand, see SolarRuntime.imageId) */
  images: (Tex | null)[] = [];
  /** size of each texture, known before decoding (read from the file header) */
  sizes: [number, number][] = [];
  imageIds = new Map<string, number>();
  private targets = new Map<number, Target>();
  private stack: SavedCtx[] = [];
  /** a draw referenced an image that is not decoded yet (snapshots re-render on the next frame) */
  private missed = false;
  private tintCache = new Map<string, HTMLCanvasElement>();
  bg = 'rgb(0,0,0)';
  fontFamilies = new Map<string, string>();
  private measure: CanvasRenderingContext2D;
  private saveDepth = 0;
  private curFilter = 'none';
  smoothing = true;

  constructor(public canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.measure = document.createElement('canvas').getContext('2d')!;
  }

  /* ------------------------------------------------------------- paints */
  private addPaint(p: Paint): number { const id = this.nextPaint++; this.paints.set(id, p); return id; }
  paintColor(r: number, g: number, b: number, a: number): number {
    return this.addPaint({ kind: 'color', r, g, b, a, css: rgba(r, g, b, 1), filter: 'none', effect: '', params: {} });
  }
  paintGradient(r1: number, g1: number, b1: number, a1: number, r2: number, g2: number, b2: number, a2: number, dir: string): number {
    return this.addPaint({ kind: 'gradient', c1: rgba(r1, g1, b1, a1), c2: rgba(r2, g2, b2, a2), a: 1, dir: String(dir), filter: 'none', effect: '', params: {} });
  }
  paintImage(img: number): number { return this.addPaint({ kind: 'image', img, a: 1, filter: 'none', effect: '', params: {} }); }
  paintFree(id: number) { this.paints.delete(id); }
  paintEffect(id: number, name: string): boolean {
    const p = this.paints.get(id);
    if (!p) return false;
    p.effect = name;
    p.params = {};
    const fn = EFFECTS[name];
    p.filter = fn ? fn(p.params) : 'none';
    return !!fn || !name;
  }
  paintEffectParam(id: number, key: string, v: number) {
    const p = this.paints.get(id);
    if (!p || !p.effect) return;
    p.params[key] = v;
    const fn = EFFECTS[p.effect];
    if (fn) p.filter = fn(p.params);
  }

  /* -------------------------------------------------------------- paths */
  pathNew(): number { const id = this.nextPath++; this.paths.set(id, []); return id; }
  pathPoint(id: number, x: number, y: number) { this.paths.get(id)?.push(x, y); }
  pathFree(id: number) { this.paths.delete(id); }

  /* --------------------------------------------------------------- text */
  textNew(): number { const id = this.nextText++; this.texts.set(id, { text: '', font: '', size: 14, wrap: 0, align: 'left', lines: [], widths: [], width: 0, lineH: 14 }); return id; }
  textFree(id: number) { this.texts.delete(id); }
  resolveFont(name: string, size: number): string {
    let family = 'sans-serif', weight = '';
    if (name === '__systemFontBold') weight = 'bold ';
    else if (name && name !== '__systemFont') {
      const base = name.replace(/\\/g, '/').split('/').pop()!.replace(/\.(ttf|otf|woff2?)$/i, '');
      family = this.fontFamilies.get(name) ?? this.fontFamilies.get(base) ?? `"${base}", sans-serif`;
    }
    return `${weight}${size}px ${family}`;
  }
  textSet(id: number, text: string, font: string, size: number, wrap: number, align: string): number {
    const t = this.texts.get(id);
    if (!t) return 0;
    t.text = text; t.font = this.resolveFont(font, size); t.size = size; t.wrap = wrap || 0; t.align = align;
    t.lineH = Math.ceil(size * 1.2);
    const m = this.measure;
    m.font = t.font;
    const lines: string[] = [];
    for (const para of text.split('\n')) {
      if (!t.wrap) { lines.push(para); continue; }
      let cur = '';
      for (const word of para.split(/(\s+)/)) {
        const next = cur + word;
        if (cur && m.measureText(next).width > t.wrap) { lines.push(cur.trimEnd()); cur = word.trimStart(); }
        else cur = next;
      }
      lines.push(cur);
    }
    t.lines = lines;
    t.widths = lines.map((l) => m.measureText(l).width);
    t.width = Math.ceil(Math.max(0, ...t.widths));
    return t.width;
  }
  textHeight(id: number): number { const t = this.texts.get(id); return t ? t.lines.length * t.lineH : 0; }

  /* ------------------------------------------------------------- frames */
  begin() {
    while (this.stack.length) this.targetEnd(); // erro no meio de um snapshot no quadro anterior
    this.missed = false;
    const c = this.ctx;
    while (this.saveDepth > 0) { c.restore(); this.saveDepth--; }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    c.filter = 'none';
    this.curFilter = 'none';
    c.imageSmoothingEnabled = this.smoothing;
    c.fillStyle = this.bg;
    c.fillRect(0, 0, this.canvas.width, this.canvas.height);
    this.drawCalls = 0;
  }
  end() {
    while (this.stack.length) this.targetEnd();
    while (this.saveDepth > 0) { this.ctx.restore(); this.saveDepth--; }
  }

  private setT(a: number, b: number, c: number, d: number, e: number, f: number) {
    const k = this.k;
    this.ctx.setTransform(a * k, b * k, c * k, d * k, e * k, f * k);
  }
  private setState(alpha: number, blend: string, filter: string) {
    const c = this.ctx;
    c.globalAlpha = Math.max(0, Math.min(1, alpha));
    c.globalCompositeOperation = BLEND[blend] ?? 'source-over';
    if (filter !== this.curFilter) { c.filter = filter; this.curFilter = filter; }
  }

  /** sets fillStyle/strokeStyle for a paint; returns false when nothing should be drawn */
  private style(id: number, al: number, blend: string, x0: number, y0: number, w: number, h: number, stroke: boolean): Paint | null {
    const p = this.paints.get(id);
    if (!p) return null;
    const c = this.ctx;
    if (p.kind === 'color') {
      if (p.a <= 0) return null;
      this.setState(al * p.a, blend, p.filter);
      if (stroke) c.strokeStyle = p.css; else c.fillStyle = p.css;
    } else if (p.kind === 'gradient') {
      this.setState(al, blend, p.filter);
      let gx0 = x0, gy0 = y0, gx1 = x0, gy1 = y0 + h;
      const dir = p.dir;
      if (dir === 'up') { gy0 = y0 + h; gy1 = y0; }
      else if (dir === 'right') { gx1 = x0 + w; gy1 = y0; }
      else if (dir === 'left') { gx0 = x0 + w; gx1 = x0; gy1 = y0; }
      else if (!isNaN(Number(dir))) {
        const ang = (Number(dir) * Math.PI) / 180, cx = x0 + w / 2, cy = y0 + h / 2, r = Math.max(w, h) / 2;
        gx0 = cx - Math.sin(ang) * r; gy0 = cy - Math.cos(ang) * r; gx1 = cx + Math.sin(ang) * r; gy1 = cy + Math.cos(ang) * r;
      }
      const g = c.createLinearGradient(gx0, gy0, gx1, gy1);
      g.addColorStop(0, p.c1); g.addColorStop(1, p.c2);
      if (stroke) c.strokeStyle = g; else c.fillStyle = g;
    } else {
      this.setState(al, blend, p.filter);
    }
    return p;
  }

  private fillShape(fill: number, al: number, blend: string, x0: number, y0: number, w: number, h: number) {
    const p = this.style(fill, al, blend, x0, y0, w, h, false);
    if (!p) return;
    const c = this.ctx;
    if (p.kind === 'image') {
      const img = this.images[p.img];
      if (!img) { this.missed = true; return; }
      c.save();
      c.clip();
      c.drawImage(img, x0, y0, w, h);
      c.restore();
      this.curFilter = String(c.filter);
    } else c.fill();
    this.drawCalls++;
  }
  private strokeShape(stroke: number, sw: number, al: number, blend: string, x0: number, y0: number, w: number, h: number) {
    if (sw <= 0) return;
    const p = this.style(stroke, al, blend, x0, y0, w, h, true);
    if (!p || p.kind === 'image') return;
    this.ctx.lineWidth = sw;
    this.ctx.stroke();
    this.drawCalls++;
  }

  drawRect(a: number, b: number, c: number, d: number, e: number, f: number, al: number, x0: number, y0: number, w: number, h: number, radius: number, fill: number, sw: number, stroke: number, blend: string) {
    this.setT(a, b, c, d, e, f);
    const ctx = this.ctx;
    ctx.beginPath();
    if (radius > 0) ctx.roundRect(x0, y0, w, h, Math.min(radius, Math.abs(w) / 2, Math.abs(h) / 2));
    else ctx.rect(x0, y0, w, h);
    this.fillShape(fill, al, blend, x0, y0, w, h);
    this.strokeShape(stroke, sw, al, blend, x0, y0, w, h);
  }

  drawCircle(a: number, b: number, c: number, d: number, e: number, f: number, al: number, cx: number, cy: number, r: number, fill: number, sw: number, stroke: number, blend: string) {
    this.setT(a, b, c, d, e, f);
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(0, r), 0, Math.PI * 2);
    this.fillShape(fill, al, blend, cx - r, cy - r, r * 2, r * 2);
    this.strokeShape(stroke, sw, al, blend, cx - r, cy - r, r * 2, r * 2);
  }

  drawPath(a: number, b: number, c: number, d: number, e: number, f: number, al: number, path: number, dx: number, dy: number, fill: number, sw: number, stroke: number, closed: boolean, blend: string) {
    const pts = this.paths.get(path);
    if (!pts || pts.length < 4) return;
    this.setT(a, b, c, d, e, f);
    const ctx = this.ctx;
    ctx.beginPath();
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let i = 0; i < pts.length; i += 2) {
      const x = pts[i] + dx, y = pts[i + 1] + dy;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
    if (closed) { ctx.closePath(); if (fill) this.fillShape(fill, al, blend, minX, minY, maxX - minX, maxY - minY); }
    ctx.lineJoin = 'round';
    ctx.lineCap = closed ? 'butt' : 'round';
    this.strokeShape(stroke, sw, al, blend, minX, minY, maxX - minX, maxY - minY);
  }

  drawImage(a: number, b: number, c: number, d: number, e: number, f: number, al: number, img: number, sx: number, sy: number, sw: number, sh: number, x0: number, y0: number, w: number, h: number, tint: number, blend: string) {
    const bmp = this.images[img];
    if (!bmp) { if (img >= 0) this.missed = true; return; }
    if (sw < 0) { sx = 0; sy = 0; sw = bmp.width; sh = bmp.height; }
    const p = this.paints.get(tint);
    let alpha = al, filter = 'none';
    let src: CanvasImageSource = bmp;
    let rx = sx, ry = sy;
    if (p) {
      filter = p.filter;
      if (p.kind === 'color') {
        alpha *= p.a;
        if (p.r < 0.999 || p.g < 0.999 || p.b < 0.999) { src = this.tinted(img, bmp, sx, sy, sw, sh, p.r, p.g, p.b); rx = 0; ry = 0; }
      }
    }
    if (alpha <= 0) return;
    this.setState(alpha, blend, filter);
    if (b === 0 && c === 0 && a > 0 && d > 0) {
      // sem rotação: alinha as bordas ao pixel do dispositivo; tiles vizinhos com câmera em posição
      // fracionária passam a dividir a mesma borda (sem linhas finas entre eles)
      const k = this.k;
      const X0 = Math.round((a * x0 + e) * k), X1 = Math.round((a * (x0 + w) + e) * k);
      const Y0 = Math.round((d * y0 + f) * k), Y1 = Math.round((d * (y0 + h) + f) * k);
      if (X1 <= X0 || Y1 <= Y0) return;
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.ctx.drawImage(src, rx, ry, sw, sh, X0, Y0, X1 - X0, Y1 - Y0);
    } else {
      this.setT(a, b, c, d, e, f);
      this.ctx.drawImage(src, rx, ry, sw, sh, x0, y0, w, h);
    }
    this.drawCalls++;
  }

  private tinted(img: number, bmp: Tex, sx: number, sy: number, sw: number, sh: number, r: number, g: number, b: number): HTMLCanvasElement {
    const q = (v: number) => Math.round(v * 32);
    const key = `${img}:${sx},${sy},${sw},${sh}:${q(r)},${q(g)},${q(b)}`;
    let cv = this.tintCache.get(key);
    if (cv) return cv;
    if (this.tintCache.size > 300) this.tintCache.clear();
    cv = document.createElement('canvas');
    cv.width = Math.max(1, sw); cv.height = Math.max(1, sh);
    const t = cv.getContext('2d')!;
    t.drawImage(bmp, sx, sy, sw, sh, 0, 0, sw, sh);
    t.globalCompositeOperation = 'multiply';
    t.fillStyle = rgba(r, g, b, 1);
    t.fillRect(0, 0, sw, sh);
    t.globalCompositeOperation = 'destination-in';
    t.drawImage(bmp, sx, sy, sw, sh, 0, 0, sw, sh);
    this.tintCache.set(key, cv);
    return cv;
  }

  drawText(a: number, b: number, c: number, d: number, e: number, f: number, al: number, id: number, x0: number, y0: number, fill: number, blend: string) {
    const t = this.texts.get(id);
    if (!t || !t.text) return;
    this.setT(a, b, c, d, e, f);
    const w = t.wrap || t.width;
    const p = this.style(fill, al, blend, x0, y0, w, t.lines.length * t.lineH, false);
    if (!p || p.kind === 'image') return;
    const ctx = this.ctx;
    ctx.font = t.font;
    ctx.textBaseline = 'top';
    for (let i = 0; i < t.lines.length; i++) {
      const lw = t.widths[i];
      const x = t.align === 'center' ? x0 + (w - lw) / 2 : t.align === 'right' ? x0 + w - lw : x0;
      ctx.fillText(t.lines[i], x, y0 + i * t.lineH + t.size * 0.1);
    }
    this.drawCalls++;
  }

  drawParticle(a: number, b: number, c: number, d: number, e: number, f: number, al: number, x: number, y: number, size: number, r: number, g: number, bl: number, pa: number, tex: number, additive: boolean) {
    if (size <= 0 || pa <= 0) return;
    this.setT(a, b, c, d, e, f);
    this.setState(al * pa, additive ? 'add' : 'normal', 'none');
    const bmp = tex >= 0 ? this.images[tex] : null;
    if (tex >= 0 && !bmp) this.missed = true;
    if (bmp) {
      const src = this.tinted(tex, bmp, 0, 0, bmp.width, bmp.height, clamp01(r), clamp01(g), clamp01(bl));
      this.ctx.drawImage(src, x - size / 2, y - size / 2, size, size);
    } else {
      const ctx = this.ctx;
      ctx.fillStyle = rgba(r, g, bl, 1);
      ctx.beginPath();
      ctx.arc(x, y, size / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    this.drawCalls++;
  }

  clipPush(a: number, b: number, c: number, d: number, e: number, f: number, x0: number, y0: number, w: number, h: number) {
    const ctx = this.ctx;
    ctx.save();
    this.saveDepth++;
    this.setT(a, b, c, d, e, f);
    ctx.beginPath();
    ctx.rect(x0, y0, w, h);
    ctx.clip();
  }
  clipPop() {
    if (this.saveDepth <= 0) return;
    this.ctx.restore();
    this.saveDepth--;
    this.curFilter = String(this.ctx.filter);
  }

  debugShapes(a: number, b: number, c: number, d: number, e: number, f: number, info: { type: string; sensor: boolean; shapes: ({ shape: 'circle'; x: number; y: number; r: number; ax: number; ay: number } | { shape: 'poly'; pts: number[] })[] }) {
    this.setT(a, b, c, d, e, f);
    const ctx = this.ctx;
    this.setState(1, 'normal', 'none');
    const col = info.sensor ? '255,255,255' : info.type === 'static' ? '80,220,120' : info.type === 'kinematic' ? '90,150,255' : '255,160,60';
    ctx.lineWidth = 1 / Math.max(0.0001, Math.hypot(a, b));
    ctx.fillStyle = `rgba(${col},0.25)`;
    ctx.strokeStyle = `rgba(${col},0.9)`;
    for (const s of info.shapes) {
      ctx.beginPath();
      if (s.shape === 'circle') {
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.moveTo(s.x, s.y); ctx.lineTo(s.ax, s.ay); // shows rotation
      } else {
        for (let i = 0; i < s.pts.length; i += 2) { if (i === 0) ctx.moveTo(s.pts[i], s.pts[i + 1]); else ctx.lineTo(s.pts[i], s.pts[i + 1]); }
        ctx.closePath();
        ctx.fill();
      }
      ctx.stroke();
    }
  }

  /** red error screen, similar to the Solar2D simulator runtime error alert */
  drawError(message: string) {
    const ctx = this.ctx;
    this.end();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.filter = 'none';
    ctx.globalCompositeOperation = 'source-over';
    const W = this.canvas.width, H = this.canvas.height;
    ctx.fillStyle = 'rgba(20,0,0,0.85)';
    ctx.fillRect(0, 0, W, H);
    const size = Math.max(11, Math.round(W / 34));
    ctx.font = `bold ${size + 2}px sans-serif`;
    ctx.fillStyle = '#ff6b6b';
    ctx.textBaseline = 'top';
    ctx.fillText('Erro de execução', size, size);
    ctx.font = `${size}px monospace`;
    ctx.fillStyle = '#fff';
    let y = size * 3;
    const maxW = W - size * 2;
    for (const para of message.split('\n').slice(0, 30)) {
      let cur = '';
      for (const ch of para) {
        if (ctx.measureText(cur + ch).width > maxW) { ctx.fillText(cur, size, y); y += size * 1.3; cur = ''; }
        cur += ch;
      }
      ctx.fillText(cur, size, y);
      y += size * 1.3;
      if (y > H - size) break;
    }
  }

  /* ------------------------------------------------ render targets (snapshot) */
  targetNew(): number {
    const cv = document.createElement('canvas');
    cv.width = 1; cv.height = 1;
    const id = this.images.length;
    this.images.push(cv);
    this.sizes[id] = [0, 0];
    this.targets.set(id, { cv, ctx: cv.getContext('2d')! });
    return id;
  }
  targetFree(id: number) {
    const t = this.targets.get(id);
    if (!t) return;
    t.cv.width = 0; t.cv.height = 0;
    this.targets.delete(id);
    this.images[id] = null;
    this.dropTint(id);
  }
  /** redirects drawing into the target; w,h in content units, res = pixels per content unit (before k) */
  targetBegin(id: number, w: number, h: number, res: number, clear: boolean, cr: number, cg: number, cb: number, ca: number): boolean {
    const t = this.targets.get(id);
    if (!t || !(w > 0) || !(h > 0)) return false;
    const baseK = this.stack.length ? this.stack[0].k : this.k;
    let scale = Math.max(0.01, res) * baseK;
    scale = Math.min(scale, 4096 / Math.max(w, h));
    const pw = Math.max(1, Math.ceil(w * scale)), ph = Math.max(1, Math.ceil(h * scale));
    this.stack.push({ ctx: this.ctx, k: this.k, saveDepth: this.saveDepth, curFilter: this.curFilter, missed: this.missed });
    if (t.cv.width !== pw || t.cv.height !== ph) { t.cv.width = pw; t.cv.height = ph; }
    const c = t.ctx;
    this.ctx = c;
    this.k = pw / w;
    this.saveDepth = 0;
    this.missed = false;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    c.filter = 'none';
    this.curFilter = 'none';
    c.imageSmoothingEnabled = this.smoothing;
    if (clear) {
      c.clearRect(0, 0, pw, ph);
      if (ca > 0) { c.fillStyle = rgba(cr, cg, cb, ca); c.fillRect(0, 0, pw, ph); }
    }
    this.sizes[id] = [pw, ph];
    this.dropTint(id);
    return true;
  }
  /** back to the previous surface; true when some image was not decoded yet (render again later) */
  targetEnd(): boolean {
    const prev = this.stack.pop();
    if (!prev) return false;
    while (this.saveDepth > 0) { this.ctx.restore(); this.saveDepth--; }
    const incomplete = this.missed;
    this.ctx = prev.ctx; this.k = prev.k; this.saveDepth = prev.saveDepth; this.curFilter = prev.curFilter;
    this.missed = prev.missed || incomplete;
    return incomplete;
  }
  private dropTint(id: number) {
    const pre = `${id}:`;
    for (const k of this.tintCache.keys()) if (k.startsWith(pre)) this.tintCache.delete(k);
  }

  textureMemoryKB(): number {
    let n = 0;
    for (const im of this.images) if (im) n += im.width * im.height * 4;
    return Math.round(n / 1024);
  }
}

function clamp01(v: number) { return Math.max(0, Math.min(1, v)); }
function rgba(r: number, g: number, b: number, a: number) {
  return `rgba(${Math.round(clamp01(r) * 255)},${Math.round(clamp01(g) * 255)},${Math.round(clamp01(b) * 255)},${clamp01(a)})`;
}
