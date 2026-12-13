import { h } from '../../ui/dom';
import { token } from './ui';

export interface ToolHandler {
  /** world coordinates (unscaled pixels of the document) */
  down(x: number, y: number, e: PointerEvent): void;
  move(x: number, y: number, e: PointerEvent): void;
  up(x: number, y: number, e: PointerEvent): void;
  /** a second finger landed: revert whatever down/move did (it becomes a pinch) */
  cancel?(): void;
  /** mouse hover without buttons (optional, never required on touch) */
  hover?(x: number, y: number): void;
}

export interface CanvasViewOptions {
  draw(g: CanvasRenderingContext2D, v: CanvasView): void;
  tool?: ToolHandler;
  minScale?: number;
  maxScale?: number;
  onViewChange?(v: CanvasView): void;
}

/**
 * Zoomable/pannable canvas used by pixel art, atlas and tilemap editors.
 * One finger (or left mouse) = tool; two fingers = pinch zoom + pan;
 * mouse wheel = zoom; middle/right drag or "hand" mode = pan.
 */
export class CanvasView {
  readonly canvas: HTMLCanvasElement;
  readonly g: CanvasRenderingContext2D;
  scale = 1;
  ox = 0;
  oy = 0;
  dpr = Math.max(1, window.devicePixelRatio || 1);
  /** when true one finger pans instead of using the tool */
  panMode = false;
  cssW = 1;
  cssH = 1;
  private pointers = new Map<number, { x: number; y: number }>();
  private mode: 'none' | 'tool' | 'pan' | 'pinch' = 'none';
  private toolPointer = -1;
  private pinch0 = { d: 1, cx: 0, cy: 0, s: 1, ox: 0, oy: 0 };
  private raf = 0;
  private ro: ResizeObserver;
  private space = false;
  private fitted = false;
  private fitSize: { w: number; h: number; pad: number } | null = null;

  constructor(readonly host: HTMLElement, private opts: CanvasViewOptions) {
    this.canvas = h('canvas', { class: 'ak-view' }) as HTMLCanvasElement;
    this.g = this.canvas.getContext('2d')!;
    host.append(this.canvas);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    const c = this.canvas;
    c.addEventListener('pointerdown', this.onDown);
    c.addEventListener('pointermove', this.onMove);
    c.addEventListener('pointerup', this.onUp);
    c.addEventListener('pointercancel', this.onUp);
    c.addEventListener('wheel', this.onWheel, { passive: false });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKey);
  }

  get minScale() { return this.opts.minScale ?? 0.05; }
  get maxScale() { return this.opts.maxScale ?? 64; }

  setTool(t: ToolHandler | undefined) { this.opts.tool = t; }

  /** fit a w×h document in the viewport (re-applied on first real resize) */
  fit(w: number, hh: number, pad = 16) {
    this.fitSize = { w, h: hh, pad };
    if (this.cssW < 4 || this.cssH < 4) return;
    this.fitted = true;
    const s = Math.min((this.cssW - pad * 2) / w, (this.cssH - pad * 2) / hh);
    this.scale = Math.max(this.minScale, Math.min(this.maxScale, s >= 1 ? Math.floor(s) || s : s));
    this.ox = Math.round((this.cssW - w * this.scale) / 2);
    this.oy = Math.round((this.cssH - hh * this.scale) / 2);
    this.changed();
  }

  zoomBy(f: number, cx = this.cssW / 2, cy = this.cssH / 2) {
    const s = Math.max(this.minScale, Math.min(this.maxScale, this.scale * f));
    const wx = (cx - this.ox) / this.scale, wy = (cy - this.oy) / this.scale;
    this.scale = s;
    this.ox = cx - wx * s; this.oy = cy - wy * s;
    this.changed();
  }

  toWorld(clientX: number, clientY: number): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    return { x: (clientX - r.left - this.ox) / this.scale, y: (clientY - r.top - this.oy) / this.scale };
  }

  /** set the context transform so world units map to the screen */
  worldTransform() { const d = this.dpr; this.g.setTransform(d * this.scale, 0, 0, d * this.scale, d * this.ox, d * this.oy); }
  screenTransform() { this.g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); }

  render = () => {
    if (this.raf) return;
    this.raf = requestAnimationFrame(() => {
      this.raf = 0;
      const g = this.g;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, this.canvas.width, this.canvas.height);
      this.worldTransform();
      g.imageSmoothingEnabled = false;
      this.opts.draw(g, this);
    });
  };

  dispose() {
    this.ro.disconnect();
    cancelAnimationFrame(this.raf);
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('keyup', this.onKey);
    this.canvas.remove();
  }

  private changed() { this.opts.onViewChange?.(this); this.render(); }

  private resize() {
    const r = this.host.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    this.cssW = r.width; this.cssH = r.height;
    this.dpr = Math.max(1, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(r.width * this.dpr);
    this.canvas.height = Math.round(r.height * this.dpr);
    if (!this.fitted && this.fitSize) this.fit(this.fitSize.w, this.fitSize.h, this.fitSize.pad);
    this.render();
  }

  private local(e: PointerEvent) { const r = this.canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }

  private onKey = (e: KeyboardEvent) => { if (e.code === 'Space' && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLTextAreaElement)) this.space = e.type === 'keydown'; };

  private onDown = (e: PointerEvent) => {
    try { this.canvas.setPointerCapture(e.pointerId); } catch { /* synthetic or already released pointer */ }
    this.pointers.set(e.pointerId, this.local(e));
    if (this.pointers.size === 1) {
      if (e.button === 1 || e.button === 2 || this.panMode || this.space || !this.opts.tool) { this.mode = 'pan'; return; }
      this.mode = 'tool';
      this.toolPointer = e.pointerId;
      const w = this.toWorld(e.clientX, e.clientY);
      this.opts.tool!.down(w.x, w.y, e);
    } else if (this.pointers.size === 2) {
      if (this.mode === 'tool') { this.opts.tool?.cancel?.(); this.toolPointer = -1; }
      this.mode = 'pinch';
      const [a, b] = [...this.pointers.values()];
      this.pinch0 = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, s: this.scale, ox: this.ox, oy: this.oy };
    }
  };

  private onMove = (e: PointerEvent) => {
    const prev = this.pointers.get(e.pointerId);
    if (!prev) {
      if (e.pointerType === 'mouse' && this.opts.tool?.hover) { const w = this.toWorld(e.clientX, e.clientY); this.opts.tool.hover(w.x, w.y); }
      return;
    }
    const p = this.local(e);
    this.pointers.set(e.pointerId, p);
    if (this.mode === 'pan') { this.ox += p.x - prev.x; this.oy += p.y - prev.y; this.changed(); }
    else if (this.mode === 'tool' && e.pointerId === this.toolPointer) {
      // coalesced events give smooth lines with fast strokes
      const evs = (e as any).getCoalescedEvents?.() as PointerEvent[] | undefined;
      for (const ce of evs?.length ? evs : [e]) { const w = this.toWorld(ce.clientX, ce.clientY); this.opts.tool!.move(w.x, w.y, e); }
    } else if (this.mode === 'pinch' && this.pointers.size >= 2) {
      const [a, b] = [...this.pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      const p0 = this.pinch0;
      const s = Math.max(this.minScale, Math.min(this.maxScale, p0.s * d / p0.d));
      const wx = (p0.cx - p0.ox) / p0.s, wy = (p0.cy - p0.oy) / p0.s;
      this.scale = s;
      this.ox = cx - wx * s; this.oy = cy - wy * s;
      this.changed();
    }
  };

  private onUp = (e: PointerEvent) => {
    if (!this.pointers.has(e.pointerId)) return;
    this.pointers.delete(e.pointerId);
    if (this.mode === 'tool' && e.pointerId === this.toolPointer) {
      const w = this.toWorld(e.clientX, e.clientY);
      this.toolPointer = -1;
      if (e.type === 'pointercancel') this.opts.tool?.cancel?.(); else this.opts.tool!.up(w.x, w.y, e);
    }
    if (this.pointers.size === 0) this.mode = 'none';
    else if (this.mode === 'pinch' && this.pointers.size === 1) this.mode = 'none';
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const r = this.canvas.getBoundingClientRect();
    if (e.ctrlKey || Math.abs(e.deltaY) >= Math.abs(e.deltaX)) this.zoomBy(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX - r.left, e.clientY - r.top);
    else { this.ox -= e.deltaX; this.changed(); }
  };
}

/** Draws a 1-screen-pixel grid over a world area. */
export function drawGrid(g: CanvasRenderingContext2D, v: CanvasView, w: number, hh: number, cw: number, ch: number, color = token('--line'), ox = 0, oy = 0) {
  if (cw * v.scale < 4 || ch * v.scale < 4) return;
  g.save();
  v.screenTransform();
  g.strokeStyle = color;
  g.lineWidth = 1;
  g.beginPath();
  for (let x = ox; x <= w + 0.001; x += cw) { const sx = Math.round(v.ox + x * v.scale) + 0.5; g.moveTo(sx, v.oy + oy * v.scale); g.lineTo(sx, v.oy + hh * v.scale); }
  for (let y = oy; y <= hh + 0.001; y += ch) { const sy = Math.round(v.oy + y * v.scale) + 0.5; g.moveTo(v.ox + ox * v.scale, sy); g.lineTo(v.ox + w * v.scale, sy); }
  g.stroke();
  g.restore();
}

/** checkerboard behind transparent documents (in world coordinates) */
export function drawChecker(g: CanvasRenderingContext2D, v: CanvasView, w: number, hh: number) {
  g.save();
  v.screenTransform();
  const x0 = v.ox, y0 = v.oy, sw = w * v.scale, sh = hh * v.scale;
  g.fillStyle = token('--raised'); g.fillRect(x0, y0, sw, sh);
  g.fillStyle = token('--panel');
  const c = 8;
  g.beginPath();
  g.rect(x0, y0, sw, sh);
  g.clip();
  for (let y = 0; y < sh; y += c) for (let x = (Math.floor(y / c) % 2) * c; x < sw; x += c * 2) g.fillRect(x0 + x, y0 + y, c, c);
  g.restore();
}
