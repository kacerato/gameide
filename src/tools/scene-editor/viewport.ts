import type { ExtensionContext, SceneCollider, SceneLayer, SceneObject } from '../../core/types';
import { AssetCache, ATLAS_RE, type Frame } from './assets';
import { drawIcon, OBJECT_ICON } from './icons';
import { apply, cssColor, invert, locate, mul, round, type Mat } from './model';
import type { SceneStore } from './store';
import { drawControl, isControlLayer } from './controls';

type Handle =
  | { kind: 'scale'; axis: 'x' | 'y' | 'xy'; sx: number; sy: number }
  | { kind: 'rotate'; sx: number; sy: number }
  | { kind: 'col-rect'; sx: number; sy: number }
  | { kind: 'col-radius'; sx: number; sy: number }
  | { kind: 'col-center'; sx: number; sy: number }
  | { kind: 'col-point'; index: number; sx: number; sy: number }
  | { kind: 'col-insert'; index: number; sx: number; sy: number };

type Drag =
  | { kind: 'move'; startWorld: [number, number]; starts: Map<string, [number, number]>; primary: string; moved: boolean; tapToggle?: string }
  | { kind: 'scale'; id: string; axis: 'x' | 'y' | 'xy'; start: [number, number]; scaleX: number; scaleY: number }
  | { kind: 'rotate'; id: string; a0: number; rot0: number; cx: number; cy: number }
  | { kind: 'pan'; sx: number; sy: number; vx: number; vy: number; moved: boolean; tapOn: string | null }
  | { kind: 'camera'; startWorld: [number, number]; cx: number; cy: number }
  | { kind: 'collider'; id: string; handle: Handle; grab: [number, number]; off0: [number, number] }
  | { kind: 'pinch'; d0: number; z0: number; mx: number; my: number; vx: number; vy: number };

const HANDLE_R = 22; // touch target radius (CSS px)

/** UI colors come from the design tokens in styles.css (read once per frame) */
interface Theme { ink: string; panel: string; raised: string; line: string; lineStrong: string; text: string; dim: string; fw: string; info: string; mono: string }

export class Viewport {
  readonly canvas = document.createElement('canvas');
  private g = this.canvas.getContext('2d')!;
  view = { x: 0, y: 0, zoom: 1 };
  private w = 1; private h = 1; private dpr = 1;
  private raf = 0;
  private pointers = new Map<number, { x: number; y: number }>();
  private drag: Drag | null = null;
  private lastTap = { t: 0, x: 0, y: 0 };
  private tileCache = new Map<string, HTMLCanvasElement | null>();
  private ro: ResizeObserver;
  /** status text callback (zoom %, cursor world pos) */
  onStatus: (s: string) => void = () => {};

  constructor(private host: HTMLElement, private store: SceneStore, private assets: AssetCache, private ctx: ExtensionContext) {
    this.canvas.className = 'se-canvas';
    host.append(this.canvas);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => this.down(e));
    c.addEventListener('pointermove', (e) => this.move(e));
    c.addEventListener('pointerup', (e) => this.up(e));
    c.addEventListener('pointercancel', (e) => this.up(e, true));
    c.addEventListener('wheel', (e) => this.wheel(e), { passive: false });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    this.fit();
  }

  dispose() { this.ro.disconnect(); cancelAnimationFrame(this.raf); }
  invalidateTiles() { this.tileCache.clear(); }

  /* ------------------------------------------------------------ view */

  private resize() {
    const r = this.host.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.w = Math.max(1, r.width); this.h = Math.max(1, r.height);
    this.canvas.width = Math.round(this.w * this.dpr); this.canvas.height = Math.round(this.h * this.dpr);
    this.canvas.style.width = this.w + 'px'; this.canvas.style.height = this.h + 'px';
    this.render();
  }

  fit() {
    const d = this.store.doc;
    const r = this.host.getBoundingClientRect();
    const w = r.width || 360, h = r.height || 400;
    this.view = { x: d.width / 2, y: d.height / 2, zoom: Math.min(w / (d.width + 80), h / (d.height + 80)) || 1 };
    this.render();
  }

  focus(ids: string[]) {
    if (!ids.length) return this.fit();
    const b = this.boundsOf(ids);
    if (!b) return;
    this.view.x = (b[0] + b[2]) / 2; this.view.y = (b[1] + b[3]) / 2;
    this.view.zoom = Math.min(4, Math.min(this.w / ((b[2] - b[0]) + 160), this.h / ((b[3] - b[1]) + 160)));
    this.render();
  }

  center(): [number, number] { return [this.view.x, this.view.y]; }

  private viewMat(): Mat { const z = this.view.zoom; return [z, 0, 0, z, this.w / 2 - this.view.x * z, this.h / 2 - this.view.y * z]; }
  toWorld(sx: number, sy: number): [number, number] { return apply(invert(this.viewMat()), sx, sy); }

  private layerOffset(l: SceneLayer | null): [number, number] {
    if (!l || (!this.store.opts.parallax && !isControlLayer(l))) return [0, 0];
    const cam = this.store.doc.camera;
    return [cam.x * (1 - l.parallaxX), cam.y * (1 - l.parallaxY)];
  }

  /** object local -> screen (CSS px) */
  screenMat(o: SceneObject): Mat {
    const off = this.layerOffset(this.store.layerOf(o.id));
    return mul(this.viewMat(), mul([1, 0, 0, 1, off[0], off[1]], this.store.world(o.id)));
  }

  render() { if (!this.raf) this.raf = requestAnimationFrame(() => { this.raf = 0; this.draw(); }); }

  /* ----------------------------------------------------------- sizes */

  spriteSource(o: SceneObject): { img: HTMLImageElement | null; f: Frame | null } | null {
    const a = o.sprite?.asset;
    if (!a) return null;
    if (ATLAS_RE.test(a)) {
      const atlas = this.assets.atlas(a);
      if (!atlas) return { img: null, f: null };
      let f: Frame | undefined;
      const anim = o.sprite?.animation ? atlas.animations[o.sprite.animation] : undefined;
      const fr = anim?.length && o.sprite?.frame == null ? anim[0] : o.sprite?.frame;
      if (typeof fr === 'number') f = atlas.frames[fr];
      else if (fr != null) f = atlas.frames.find((x) => x.name === fr) ?? atlas.frames[Number(fr)];
      f ??= atlas.frames[0];
      return { img: this.assets.image(atlas.image), f: f ?? null };
    }
    const img = this.assets.image(a);
    return { img, f: img ? { name: '', x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight } : null };
  }

  size(o: SceneObject): [number, number] {
    switch (o.type) {
      case 'sprite': {
        // Tiled objects keep their own rectangle (the sprite is drawn anchored at its bottom center)
        if ((o as any).tiled && o.width && o.height) return [o.width, o.height];
        const s = this.spriteSource(o);
        if (s?.f) return [s.f.w, s.f.h];
        return [o.width ?? 64, o.height ?? 64];
      }
      case 'text': {
        const size = o.text?.size ?? 24;
        this.g.save(); this.g.font = `${size}px ${o.text?.font && !/\./.test(o.text.font) ? o.text.font : 'sans-serif'}`;
        const lines = (o.text?.value ?? '').split('\n');
        const w = Math.max(8, ...lines.map((l) => this.g.measureText(l).width));
        this.g.restore();
        return [Math.ceil(w), Math.ceil(lines.length * size * 1.2)];
      }
      case 'tilemap': {
        const t = o.tilemap?.asset ? this.assets.tilemap(o.tilemap.asset) : null;
        return t ? [t.width * t.tileW, t.height * t.tileH] : [o.width ?? 256, o.height ?? 256];
      }
      case 'rect': case 'circle': return [o.width ?? 64, o.height ?? 64];
      default: return [o.width ?? 32, o.height ?? 32];
    }
  }

  box(o: SceneObject): [number, number, number, number] {
    const [w, h] = this.size(o);
    return [-o.originX * w, -o.originY * h, w, h];
  }

  corners(o: SceneObject): [number, number][] {
    const m = this.screenMat(o);
    const [x, y, w, h] = this.box(o);
    return [apply(m, x, y), apply(m, x + w, y), apply(m, x + w, y + h), apply(m, x, y + h)];
  }

  /** world AABB of several objects (no parallax) */
  boundsOf(ids: string[]): [number, number, number, number] | null {
    let b: [number, number, number, number] | null = null;
    for (const id of ids) {
      const l = locate(this.store.doc, id); if (!l) continue;
      const m = this.store.world(id);
      const [x, y, w, h] = this.box(l.obj);
      for (const p of [apply(m, x, y), apply(m, x + w, y), apply(m, x + w, y + h), apply(m, x, y + h)]) {
        if (!b) b = [p[0], p[1], p[0], p[1]];
        else { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); }
      }
    }
    return b;
  }

  /* ------------------------------------------------------------ draw */

  projectRes(): [number, number] {
    const m = this.ctx.project.manifest;
    let w = m?.resolution.width ?? 800, h = m?.resolution.height ?? 600;
    if (m && (m.orientation === 'landscape') !== (w > h) && w !== h) [w, h] = [h, w];
    return [w, h];
  }

  private t!: Theme;
  private readTheme(): Theme {
    const cs = getComputedStyle(this.canvas);
    const v = (n: string, f: string) => cs.getPropertyValue(n).trim() || f;
    return {
      ink: v('--ink', '#141822'), panel: v('--panel', '#1b202c'), raised: v('--raised', '#242a38'), line: v('--line', '#2f3647'),
      lineStrong: v('--line-strong', '#3d4559'), text: v('--text', '#e3e6ec'), dim: v('--dim', '#9aa1b1'), fw: v('--fw', '#e8a93b'),
      info: v('--info', '#7fb2e5'), mono: v('--mono', 'monospace'),
    };
  }

  private draw() {
    const g = this.g, d = this.store.doc, o = this.store.opts;
    const t = (this.t = this.readTheme());
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.fillStyle = t.ink; g.fillRect(0, 0, this.w, this.h);
    const V = this.viewMat();
    // scene area
    g.setTransform(...scaleMat(V, this.dpr));
    g.fillStyle = cssColor(d.background, '#1e2a38'); g.fillRect(0, 0, d.width, d.height);
    // grid
    if (o.showGrid && o.grid > 0) {
      let step = o.grid;
      while (step * this.view.zoom < 8) step *= 2;
      const [x0, y0] = this.toWorld(0, 0), [x1, y1] = this.toWorld(this.w, this.h);
      g.lineWidth = 1 / this.view.zoom;
      g.beginPath();
      for (let x = Math.floor(x0 / step) * step; x <= x1; x += step) { g.moveTo(x, y0); g.lineTo(x, y1); }
      for (let y = Math.floor(y0 / step) * step; y <= y1; y += step) { g.moveTo(x0, y); g.lineTo(x1, y); }
      g.globalAlpha = document.documentElement.dataset.theme === 'light' ? 0.23 : 0.5;
      g.strokeStyle = t.line; g.stroke(); g.globalAlpha = 1;
      g.beginPath(); g.moveTo(0, y0); g.lineTo(0, y1); g.moveTo(x0, 0); g.lineTo(x1, 0);
      g.strokeStyle = t.lineStrong; g.stroke();
    }
    g.lineWidth = 1 / this.view.zoom; g.strokeStyle = t.dim; g.strokeRect(0, 0, d.width, d.height);

    // objects
    for (const layer of d.layers) {
      if (!layer.visible) continue;
      const drawList = (list: SceneObject[], alpha: number) => {
        for (const ob of list) {
          if (!ob.visible) continue;
          const a = alpha * ob.opacity;
          g.setTransform(...scaleMat(this.screenMat(ob), this.dpr));
          g.globalAlpha = Math.max(0, Math.min(1, a));
          this.drawObject(ob);
          g.globalAlpha = 1;
          if (ob.children) drawList(ob.children, a);
        }
      };
      drawList(layer.objects, layer.opacity);
    }

    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    // colliders
    if (o.showColliders || this.store.tool === 'collider') {
      for (const layer of d.layers) {
        if (!layer.visible) continue;
        const rec = (list: SceneObject[]) => { for (const ob of list) { if (ob.visible && ob.collider) this.drawCollider(ob, ob.collider); if (ob.children) rec(ob.children); } };
        rec(layer.objects);
      }
    }
    // camera frame
    if (o.showCamera || this.store.tool === 'camera') this.drawCamera();
    // selection + gizmos
    this.drawSelection();
  }

  private drawObject(o: SceneObject) {
    const g = this.g;
    const [x, y, w, h] = this.box(o);
    if (drawControl(g, o, x, y, w, h)) return;
    switch (o.type) {
      case 'rect': g.fillStyle = cssColor(o.color, '#4fa3ff'); g.fillRect(x, y, w, h); break;
      case 'circle': g.fillStyle = cssColor(o.color, '#ef8f5b'); g.beginPath(); g.ellipse(x + w / 2, y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, Math.PI * 2); g.fill(); break;
      case 'sprite': {
        const s = this.spriteSource(o);
        if (s?.img && s.f && (o as any).tiled) {
          // Tiled object: frame at its own size, bottom center on the bottom center of the object rect
          const fw = s.f.w, fh = s.f.h;
          g.save();
          g.globalAlpha *= 0.12; g.fillStyle = cssColor(o.color, '#ffffff'); g.fillRect(x, y, w, h); g.globalAlpha /= 0.12;
          g.translate(x + w / 2, y + h - fh / 2);
          g.scale(o.sprite?.flipX ? -1 : 1, o.sprite?.flipY ? -1 : 1);
          g.imageSmoothingEnabled = false;
          g.drawImage(s.img, s.f.x, s.f.y, fw, fh, -fw / 2, -fh / 2, fw, fh);
          g.restore();
        } else if (s?.img && s.f) {
          g.save();
          g.translate(x + w / 2, y + h / 2);
          g.scale(o.sprite?.flipX ? -1 : 1, o.sprite?.flipY ? -1 : 1);
          g.globalAlpha *= o.color ? colorAlpha(o.color) : 1;
          g.imageSmoothingEnabled = this.view.zoom * Math.max(Math.abs(o.scaleX), Math.abs(o.scaleY)) < 1;
          g.drawImage(s.img, s.f.x, s.f.y, s.f.w, s.f.h, -w / 2, -h / 2, w, h);
          g.restore();
        } else this.placeholder(x, y, w, h, 'image');
        break;
      }
      case 'text': {
        const t = o.text ?? { value: '' };
        const size = t.size ?? 24;
        g.font = `${size}px ${t.font && !/\./.test(t.font) ? t.font : 'sans-serif'}`;
        g.fillStyle = cssColor(o.color, '#ffffff'); g.textBaseline = 'top';
        g.textAlign = t.align ?? 'left';
        const tx = t.align === 'center' ? x + w / 2 : t.align === 'right' ? x + w : x;
        (t.value ?? '').split('\n').forEach((line, i) => g.fillText(line, tx, y + i * size * 1.2));
        g.textAlign = 'left';
        break;
      }
      case 'tilemap': {
        const c = o.tilemap?.asset ? this.tilemapCanvas(o.tilemap.asset) : null;
        if (c) { g.imageSmoothingEnabled = false; g.drawImage(c, x, y, w, h); }
        else this.placeholder(x, y, w, h, 'tilemap');
        break;
      }
      default: {
        const t = this.t;
        g.strokeStyle = t.dim; g.lineWidth = 1; g.setLineDash([4, 3]);
        if (o.type === 'emitter') { g.beginPath(); g.arc(x + w / 2, y + h / 2, w / 2, 0, Math.PI * 2); g.stroke(); }
        else g.strokeRect(x, y, w, h);
        g.setLineDash([]);
        drawIcon(g, OBJECT_ICON[o.type] ?? 'empty', x + w / 2, y + h / 2, Math.min(w, h) * 0.6, t.text);
      }
    }
  }

  private placeholder(x: number, y: number, w: number, h: number, iconName: string) {
    const g = this.g, t = this.t;
    g.fillStyle = t.raised; g.fillRect(x, y, w, h);
    g.strokeStyle = t.lineStrong; g.lineWidth = 1; g.strokeRect(x, y, w, h);
    drawIcon(g, iconName, x + w / 2, y + h / 2, Math.min(w, h) * 0.45, t.dim);
  }

  private tilemapCanvas(asset: string): HTMLCanvasElement | null {
    if (this.tileCache.has(asset)) return this.tileCache.get(asset)!;
    const t = this.assets.tilemap(asset);
    if (!t) return null;
    const sets = t.sets.map(ts => {
      const img = ts.image ? this.assets.image(ts.image) : null;
      const cols = ts.columns ?? (img ? Math.floor((img.naturalWidth - ts.margin * 2 + ts.spacing) / (ts.w + ts.spacing)) : 1);
      return { ...ts, img, cols };
    });
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.min(8192, t.width * t.tileW)); c.height = Math.max(1, Math.min(8192, t.height * t.tileH));
    const g = c.getContext('2d')!;
    for (const layer of t.layers) {
      for (let i = 0; i < layer.length; i++) {
        const gid = layer[i] & 0x1fffffff;
        const set = sets.find(ts => gid >= ts.firstGid);
        if (!set || gid >= set.firstGid + set.count) continue;
        const { img, cols, margin, spacing, w, h } = set;
        const id = gid - set.firstGid;
        const dx = (i % t.width) * t.tileW, dy = Math.floor(i / t.width) * t.tileH;
        if (img && cols > 0) {
          const sx = margin + (id % cols) * (w + spacing), sy = margin + Math.floor(id / cols) * (h + spacing);
          g.drawImage(img, sx, sy, w, h, dx, dy + t.tileH - h, w, h);
        } else { g.fillStyle = (id & 1) ? this.t.raised : this.t.lineStrong; g.fillRect(dx, dy, t.tileW, t.tileH); }
      }
    }
    if (!t.layers.length) {
      g.strokeStyle = this.t.lineStrong;
      for (let x = 0; x <= t.width; x++) { g.beginPath(); g.moveTo(x * t.tileW + 0.5, 0); g.lineTo(x * t.tileW + 0.5, c.height); g.stroke(); }
      for (let y = 0; y <= t.height; y++) { g.beginPath(); g.moveTo(0, y * t.tileH + 0.5); g.lineTo(c.width, y * t.tileH + 0.5); g.stroke(); }
    }
    this.tileCache.set(asset, c);
    return c;
  }

  /** collider outline in object-local (pre-scale) coordinates */
  colliderPoints(c: SceneCollider): [number, number][] {
    const ox = c.offsetX ?? 0, oy = c.offsetY ?? 0;
    if (c.shape === 'rect') {
      const w = (c.width ?? 32) / 2, h = (c.height ?? 32) / 2;
      return [[ox - w, oy - h], [ox + w, oy - h], [ox + w, oy + h], [ox - w, oy + h]];
    }
    if (c.shape === 'circle') {
      const r = c.radius ?? 16, out: [number, number][] = [];
      for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; out.push([ox + Math.cos(a) * r, oy + Math.sin(a) * r]); }
      return out;
    }
    const p = c.points ?? [], out: [number, number][] = [];
    for (let i = 0; i + 1 < p.length; i += 2) out.push([ox + p[i], oy + p[i + 1]]);
    return out;
  }

  private drawCollider(o: SceneObject, c: SceneCollider) {
    const g = this.g, m = this.screenMat(o);
    const pts = this.colliderPoints(c).map(([x, y]) => apply(m, x, y));
    if (!pts.length) return;
    const col = this.t.info;
    g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    if (c.shape !== 'edge') g.closePath();
    // static = solid, kinematic = long dashes, dynamic = solid + fill; sensor = short dashes
    g.setLineDash(c.sensor ? [4, 4] : c.body === 'kinematic' ? [10, 4] : []);
    g.lineWidth = 2; g.strokeStyle = col; g.stroke();
    if (c.shape !== 'edge' && c.body !== 'static') { g.globalAlpha = 0.15; g.fillStyle = col; g.fill(); g.globalAlpha = 1; }
    g.setLineDash([]);
  }

  private drawCamera() {
    const g = this.g, cam = this.store.doc.camera;
    const [rw, rh] = this.projectRes();
    const z = cam.zoom || 1, w = rw / z, h = rh / z;
    const r = ((cam.rotation ?? 0) * Math.PI) / 180, cs = Math.cos(r), sn = Math.sin(r);
    const V = this.viewMat();
    const pts = ([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]] as [number, number][])
      .map(([x, y]) => apply(V, cam.x + x * cs - y * sn, cam.y + x * sn + y * cs));
    g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
    const active = this.store.tool === 'camera';
    const col = active ? this.t.fw : this.t.text;
    g.setLineDash([8, 5]); g.lineWidth = active ? 2.5 : 1.5; g.strokeStyle = col; g.globalAlpha = active ? 1 : 0.75; g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
    const y = pts[0][1] < 20 ? pts[0][1] + 22 : pts[0][1];
    const label = `${rw}×${rh}${z !== 1 ? ` ${z}x` : ''}`;
    g.font = `12px ${this.t.mono}`; g.textBaseline = 'bottom';
    g.fillStyle = this.t.ink; g.fillRect(pts[0][0] + 1, y - 21, g.measureText(label).width + 25, 20);
    drawIcon(g, 'camera', pts[0][0] + 10, y - 10, 12, col);
    g.fillStyle = col; g.fillText(label, pts[0][0] + 20, y - 3);
    const [cx, cy] = apply(V, cam.x, cam.y);
    g.beginPath(); g.moveTo(cx - 8, cy); g.lineTo(cx + 8, cy); g.moveTo(cx, cy - 8); g.lineTo(cx, cy + 8); g.strokeStyle = col; g.lineWidth = 1.5; g.stroke();
    if (cam.follow && locate(this.store.doc, cam.follow)) {
      const [fx, fy] = this.store.worldPos(cam.follow);
      const [sx, sy] = apply(V, fx, fy);
      g.setLineDash([3, 3]); g.beginPath(); g.moveTo(cx, cy); g.lineTo(sx, sy); g.stroke(); g.setLineDash([]);
    }
    if (cam.bounds) { g.setTransform(...scaleMat(V, this.dpr)); g.lineWidth = 3 / this.view.zoom; g.globalAlpha = 0.35; g.strokeStyle = col; g.strokeRect(0, 0, this.store.doc.width, this.store.doc.height); g.globalAlpha = 1; g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); }
  }

  private drawSelection() {
    const g = this.g;
    const sel = this.store.selected();
    for (const o of sel) {
      const c = this.corners(o);
      g.beginPath(); c.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
      g.lineWidth = 1.5; g.strokeStyle = this.t.fw; g.stroke();
      const m = this.screenMat(o);
      const [px, py] = apply(m, 0, 0);
      g.beginPath(); g.arc(px, py, 4, 0, Math.PI * 2); g.fillStyle = this.t.text; g.fill(); g.strokeStyle = this.t.fw; g.stroke();
    }
    for (const hd of this.handles()) {
      g.beginPath();
      if (hd.kind === 'rotate') {
        g.arc(hd.sx, hd.sy, 10, 0, Math.PI * 2); g.fillStyle = this.t.fw; g.fill();
        drawIcon(g, 'rotate', hd.sx, hd.sy, 12, this.t.ink);
      } else if (hd.kind === 'col-insert') {
        g.arc(hd.sx, hd.sy, 7, 0, Math.PI * 2); g.fillStyle = this.t.info; g.globalAlpha = 0.7; g.fill(); g.globalAlpha = 1;
        drawIcon(g, 'plus', hd.sx, hd.sy, 8, this.t.ink);
      } else if (hd.kind === 'col-center') {
        g.rect(hd.sx - 7, hd.sy - 7, 14, 14); g.fillStyle = this.t.info; g.fill(); g.strokeStyle = this.t.ink; g.lineWidth = 1.5; g.stroke();
      } else {
        const col = hd.kind.startsWith('col') ? this.t.info : this.t.fw;
        g.arc(hd.sx, hd.sy, hd.kind === 'scale' && hd.axis !== 'xy' ? 6 : 8, 0, Math.PI * 2);
        g.fillStyle = this.t.ink; g.fill(); g.lineWidth = 2.5; g.strokeStyle = col; g.stroke();
      }
    }
    if (this.store.tool === 'move' && sel.length) {
      const p = this.store.primary();
      if (p && sel.length === 1) {
        const c = this.corners(p);
        const top = mid(c[0], c[1]);
        const rh = this.handles().find((x) => x.kind === 'rotate');
        if (rh) { g.beginPath(); g.moveTo(top[0], top[1]); g.lineTo(rh.sx, rh.sy); g.strokeStyle = this.t.fw; g.lineWidth = 1.5; g.stroke(); }
      }
    }
  }

  /** touch handles for the current tool / selection (screen coordinates) */
  private handles(): Handle[] {
    const p = this.store.primary();
    if (!p || this.store.selection.length !== 1) return [];
    const layer = this.store.layerOf(p.id);
    if (layer?.locked) return [];
    if (this.store.tool === 'move') {
      const c = this.corners(p);
      const small = this.screenMin(p) < 40;
      const out: Handle[] = c.map(([x, y], i) => {
        const opposite = c[(i + 2) % 4];
        const offset = small ? 13 / (Math.hypot(x - opposite[0], y - opposite[1]) || 1) : 0;
        return { kind: 'scale', axis: 'xy', sx: x + (x - opposite[0]) * offset, sy: y + (y - opposite[1]) * offset };
      });
      if (this.screenMin(p) >= 48) {
        const r = mid(c[1], c[2]), b = mid(c[2], c[3]);
        out.push({ kind: 'scale', axis: 'x', sx: r[0], sy: r[1] }, { kind: 'scale', axis: 'y', sx: b[0], sy: b[1] });
      }
      const top = mid(c[0], c[1]), cen = mid(c[0], c[2]);
      let dx = top[0] - cen[0], dy = top[1] - cen[1];
      const len = Math.hypot(dx, dy) || 1;
      dx /= len; dy /= len;
      if (len < 1) { dx = 0; dy = -1; }
      out.push({ kind: 'rotate', sx: top[0] + dx * 38, sy: top[1] + dy * 38 });
      return out;
    }
    if (this.store.tool === 'collider' && p.collider) {
      const c = p.collider, m = this.screenMat(p);
      const ox = c.offsetX ?? 0, oy = c.offsetY ?? 0;
      const [cx, cy] = apply(m, ox, oy);
      const out: Handle[] = [];
      if (c.shape === 'rect') {
        const [sx, sy] = apply(m, ox + (c.width ?? 32) / 2, oy + (c.height ?? 32) / 2);
        out.push({ kind: 'col-rect', sx, sy });
      } else if (c.shape === 'circle') {
        const [sx, sy] = apply(m, ox + (c.radius ?? 16), oy);
        out.push({ kind: 'col-radius', sx, sy });
      } else {
        const pts = this.colliderPoints(c).map(([x, y]) => apply(m, x, y));
        const n = pts.length;
        const segs = c.shape === 'edge' ? n - 1 : n;
        for (let i = 0; i < segs; i++) { const a = pts[i], b = pts[(i + 1) % n]; const q = mid(a, b); out.push({ kind: 'col-insert', index: i + 1, sx: q[0], sy: q[1] }); }
        pts.forEach(([sx, sy], index) => out.push({ kind: 'col-point', index, sx, sy }));
      }
      out.push({ kind: 'col-center', sx: cx, sy: cy });
      return out;
    }
    return [];
  }

  /* ----------------------------------------------------------- input */

  /** screen-space size of an object's box (shortest side) */
  private screenMin(o: SceneObject): number {
    const c = this.corners(o);
    return Math.min(Math.hypot(c[1][0] - c[0][0], c[1][1] - c[0][1]), Math.hypot(c[3][0] - c[0][0], c[3][1] - c[0][1]));
  }

  private insideBox(o: SceneObject, x: number, y: number): boolean {
    const [lx, ly] = apply(invert(this.screenMat(o)), x, y);
    const [bx, by, bw, bh] = this.box(o);
    return lx >= Math.min(bx, bx + bw) && lx <= Math.max(bx, bx + bw) && ly >= Math.min(by, by + bh) && ly <= Math.max(by, by + bh);
  }

  private hitHandle(x: number, y: number): Handle | null {
    let best: Handle | null = null, bd = HANDLE_R;
    const p = this.store.primary();
    // on small objects the scale handles would cover the body: a touch inside means "move"
    const preferMove = !!p && this.store.tool === 'move' && this.screenMin(p) < 72 && this.insideBox(p, x, y);
    for (const hd of this.handles()) {
      if (preferMove && hd.kind === 'scale') continue;
      const d = Math.hypot(hd.sx - x, hd.sy - y) - (hd.kind === 'col-point' || hd.kind === 'rotate' ? 4 : 0);
      if (d < bd) { bd = d; best = hd; }
    }
    return best;
  }

  /** top-most object under screen point */
  hit(x: number, y: number): SceneObject | null {
    const d = this.store.doc;
    for (let li = d.layers.length - 1; li >= 0; li--) {
      const layer = d.layers[li];
      if (!layer.visible || layer.locked) continue;
      const rec = (list: SceneObject[]): SceneObject | null => {
        for (let i = list.length - 1; i >= 0; i--) {
          const o = list[i];
          if (!o.visible) continue;
          if (o.children) { const c = rec(o.children); if (c) return c; }
          const [lx, ly] = apply(invert(this.screenMat(o)), x, y);
          const [bx, by, bw, bh] = this.box(o);
          // small objects get a minimum touch area
          const m = this.screenMat(o);
          const sc = Math.hypot(m[0], m[1]) || 1;
          const pad = Math.max(0, (24 - Math.min(Math.abs(bw), Math.abs(bh)) * sc) / 2) / sc;
          if (o.type === 'circle' && !pad) {
            const nx = (lx - (bx + bw / 2)) / (bw / 2), ny = (ly - (by + bh / 2)) / (bh / 2);
            if (nx * nx + ny * ny <= 1) return o;
          } else if (lx >= bx - pad && lx <= bx + bw + pad && ly >= by - pad && ly <= by + bh + pad) return o;
        }
        return null;
      };
      const r = rec(layer.objects);
      if (r) return r;
    }
    return null;
  }

  private pos(e: PointerEvent): [number, number] { const r = this.canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }

  private snap(v: number): number { const s = this.store.opts; return s.snap && s.grid > 0 ? Math.round(v / s.grid) * s.grid : round(v); }

  private down(e: PointerEvent) {
    this.canvas.setPointerCapture(e.pointerId);
    const [x, y] = this.pos(e);
    this.pointers.set(e.pointerId, { x, y });
    if (this.pointers.size === 2) {
      this.finishDrag();
      const [a, b] = [...this.pointers.values()];
      this.drag = { kind: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: this.view.zoom, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, vx: this.view.x, vy: this.view.y };
      return;
    }
    if (this.pointers.size > 2) return;
    this.drag = null;
    const s = this.store;
    const now = performance.now();
    const dbl = now - this.lastTap.t < 320 && Math.hypot(x - this.lastTap.x, y - this.lastTap.y) < 20;
    this.lastTap = { t: now, x, y };

    if (s.tool === 'pan' || e.button === 1 || e.button === 2) { this.drag = { kind: 'pan', sx: x, sy: y, vx: this.view.x, vy: this.view.y, moved: false, tapOn: null }; return; }
    if (s.tool === 'camera') {
      const cam = s.doc.camera;
      s.begin();
      this.drag = { kind: 'camera', startWorld: this.toWorld(x, y), cx: cam.x, cy: cam.y };
      return;
    }
    const hd = this.hitHandle(x, y);
    const p = s.primary();
    if (hd && p) {
      if (hd.kind === 'col-point' && dbl && p.collider?.points && p.collider.points.length > (p.collider.shape === 'edge' ? 4 : 6)) {
        s.edit(() => p.collider!.points!.splice(hd.index * 2, 2));
        return;
      }
      s.begin();
      if (hd.kind === 'scale') {
        this.drag = { kind: 'scale', id: p.id, axis: hd.axis, start: this.unscaledLocal(p, x, y), scaleX: p.scaleX, scaleY: p.scaleY };
      } else if (hd.kind === 'rotate') {
        const [cx, cy] = apply(this.screenMat(p), 0, 0);
        this.drag = { kind: 'rotate', id: p.id, a0: Math.atan2(y - cy, x - cx), rot0: p.rotation, cx, cy };
      } else {
        const c = p.collider!;
        let handle = hd;
        if (hd.kind === 'col-insert') {
          const [lx, ly] = apply(invert(this.screenMat(p)), x, y);
          c.points!.splice(hd.index * 2, 0, round(lx - (c.offsetX ?? 0)), round(ly - (c.offsetY ?? 0)));
          handle = { kind: 'col-point', index: hd.index, sx: x, sy: y };
          s.emit('values');
        }
        const [lx, ly] = apply(invert(this.screenMat(p)), x, y);
        this.drag = { kind: 'collider', id: p.id, handle, grab: [lx, ly], off0: [c.offsetX ?? 0, c.offsetY ?? 0] };
      }
      return;
    }
    const hit = this.hit(x, y);
    if (hit) {
      let tapToggle: string | undefined;
      if (s.multi) { if (!s.selection.includes(hit.id)) s.toggle(hit.id); else tapToggle = hit.id; }
      else if (!s.selection.includes(hit.id)) s.select([hit.id]);
      if (s.tool === 'collider') return;
      const starts = new Map<string, [number, number]>();
      for (const o of s.roots()) { if (!s.layerOf(o.id)?.locked) starts.set(o.id, s.worldPos(o.id)); }
      s.begin();
      this.drag = { kind: 'move', startWorld: this.toWorld(x, y), starts, primary: hit.id, moved: false, tapToggle };
      return;
    }
    this.drag = { kind: 'pan', sx: x, sy: y, vx: this.view.x, vy: this.view.y, moved: false, tapOn: null };
  }

  /** pointer in the object's rotated-but-unscaled frame around its pivot */
  private unscaledLocal(o: SceneObject, x: number, y: number): [number, number] {
    const m = this.screenMat(o);
    const sx = o.scaleX || 1e-6, sy = o.scaleY || 1e-6;
    const r: Mat = [m[0] / sx, m[1] / sx, m[2] / sy, m[3] / sy, m[4], m[5]];
    return apply(invert(r), x, y);
  }

  private move(e: PointerEvent) {
    const [x, y] = this.pos(e);
    if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, { x, y });
    const [wx, wy] = this.toWorld(x, y);
    this.onStatus(`${Math.round(this.view.zoom * 100)}%  ·  ${Math.round(wx)}, ${Math.round(wy)}`);
    const d = this.drag, s = this.store;
    if (!d) return;
    switch (d.kind) {
      case 'pinch': {
        if (this.pointers.size < 2) return;
        const [a, b] = [...this.pointers.values()];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        const z = clamp(d.z0 * (dist / d.d0), 0.05, 32);
        // keep the world point that was under the initial midpoint under the current midpoint
        const wx0 = d.vx + (d.mx - this.w / 2) / d.z0, wy0 = d.vy + (d.my - this.h / 2) / d.z0;
        this.view = { zoom: z, x: wx0 - (mx - this.w / 2) / z, y: wy0 - (my - this.h / 2) / z };
        break;
      }
      case 'pan': {
        if (Math.hypot(x - d.sx, y - d.sy) > 6) d.moved = true;
        if (!d.moved) return;
        this.view.x = d.vx - (x - d.sx) / this.view.zoom; this.view.y = d.vy - (y - d.sy) / this.view.zoom;
        break;
      }
      case 'camera': {
        const cam = s.doc.camera;
        cam.x = this.snap(d.cx + wx - d.startWorld[0]); cam.y = this.snap(d.cy + wy - d.startWorld[1]);
        s.emit('values');
        break;
      }
      case 'move': {
        let dx = wx - d.startWorld[0], dy = wy - d.startWorld[1];
        if (!d.moved && Math.hypot(dx * this.view.zoom, dy * this.view.zoom) < 6) return;
        d.moved = true;
        const p0 = d.starts.get(d.primary) ?? [...d.starts.values()][0];
        if (p0 && s.opts.snap) { dx = this.snap(p0[0] + dx) - p0[0]; dy = this.snap(p0[1] + dy) - p0[1]; }
        for (const [id, [sx0, sy0]] of d.starts) { const l = locate(s.doc, id); if (l) s.setWorldPos(l.obj, sx0 + dx, sy0 + dy); }
        s.emit('values');
        break;
      }
      case 'scale': {
        const o = locate(s.doc, d.id)?.obj; if (!o) return;
        const [lx, ly] = this.unscaledLocal(o, x, y);
        const st = d.start;
        const q = (v: number) => (s.opts.snap ? Math.round(v * 20) / 20 : round(v, 1000));
        if (d.axis === 'xy') {
          const den = st[0] * st[0] + st[1] * st[1];
          const k = den > 1e-6 ? (lx * st[0] + ly * st[1]) / den : 1;
          o.scaleX = q(d.scaleX * k) || 0.05; o.scaleY = q(d.scaleY * k) || 0.05;
        } else if (d.axis === 'x' && Math.abs(st[0]) > 1e-6) o.scaleX = q(d.scaleX * (lx / st[0])) || 0.05;
        else if (d.axis === 'y' && Math.abs(st[1]) > 1e-6) o.scaleY = q(d.scaleY * (ly / st[1])) || 0.05;
        s.emit('values');
        break;
      }
      case 'rotate': {
        const o = locate(s.doc, d.id)?.obj; if (!o) return;
        let r = d.rot0 + ((Math.atan2(y - d.cy, x - d.cx) - d.a0) * 180) / Math.PI;
        r = ((r % 360) + 540) % 360 - 180;
        o.rotation = s.opts.snap ? Math.round(r / s.opts.rotSnap) * s.opts.rotSnap : round(r, 10);
        s.emit('values');
        break;
      }
      case 'collider': {
        const o = locate(s.doc, d.id)?.obj; const c = o?.collider; if (!o || !c) return;
        const [lx, ly] = apply(invert(this.screenMat(o)), x, y);
        const ox = c.offsetX ?? 0, oy = c.offsetY ?? 0;
        const sn = (v: number) => (s.opts.snap ? Math.round(v) : round(v));
        const hd = d.handle;
        if (hd.kind === 'col-rect') { c.width = Math.max(1, sn(Math.abs(lx - ox) * 2)); c.height = Math.max(1, sn(Math.abs(ly - oy) * 2)); }
        else if (hd.kind === 'col-radius') c.radius = Math.max(1, sn(Math.hypot(lx - ox, ly - oy)));
        else if (hd.kind === 'col-center') { c.offsetX = sn(d.off0[0] + lx - d.grab[0]); c.offsetY = sn(d.off0[1] + ly - d.grab[1]); }
        else if (hd.kind === 'col-point' && c.points) { c.points[hd.index * 2] = sn(lx - ox); c.points[hd.index * 2 + 1] = sn(ly - oy); }
        s.emit('values');
        break;
      }
    }
    this.render();
  }

  private up(e: PointerEvent, cancel = false) {
    this.pointers.delete(e.pointerId);
    const d = this.drag;
    if (d?.kind === 'pinch') { if (this.pointers.size === 0) this.drag = null; return; }
    if (d?.kind === 'pan' && !d.moved && !cancel) {
      if (d.tapOn) this.store.toggle(d.tapOn);
      else if (!this.store.multi && this.store.tool !== 'camera') this.store.select([]);
    }
    if (d?.kind === 'move' && !d.moved && d.tapToggle && !cancel) this.store.toggle(d.tapToggle);
    this.finishDrag();
  }

  private finishDrag() {
    const d = this.drag;
    this.drag = null;
    if (d && d.kind !== 'pan' && d.kind !== 'pinch') { this.store.end(); this.store.emit('values'); }
    this.render();
  }

  private wheel(e: WheelEvent) {
    e.preventDefault();
    const [x, y] = this.pos(e as unknown as PointerEvent);
    if (e.ctrlKey || !e.shiftKey) {
      const [wx, wy] = this.toWorld(x, y);
      const z = clamp(this.view.zoom * Math.exp(-e.deltaY * 0.0015), 0.05, 32);
      this.view = { zoom: z, x: wx - (x - this.w / 2) / z, y: wy - (y - this.h / 2) / z };
    } else { this.view.x += e.deltaY / this.view.zoom; }
    this.onStatus(`${Math.round(this.view.zoom * 100)}%`);
    this.render();
  }
}

function mid(a: [number, number], b: [number, number]): [number, number] { return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }
function clamp(v: number, a: number, b: number) { return Math.max(a, Math.min(b, v)); }
function scaleMat(m: Mat, k: number): Mat { return [m[0] * k, m[1] * k, m[2] * k, m[3] * k, m[4] * k, m[5] * k]; }
function colorAlpha(c: string): number { const s = c.replace('#', ''); return s.length >= 8 ? parseInt(s.slice(6, 8), 16) / 255 : 1; }
