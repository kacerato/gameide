import type { SceneCollider, SceneDocument, SceneLayer, SceneObject } from '../../core/types';

/* ------------------------------------------------------------------ ids */

export function uid(prefix = 'o'): string {
  return prefix + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
}

/* -------------------------------------------------------------- factory */

export function newLayer(name: string): SceneLayer {
  return { id: uid('l'), name, visible: true, locked: false, opacity: 1, parallaxX: 1, parallaxY: 1, objects: [] };
}

export function newScene(name: string, width = 800, height = 600): SceneDocument {
  return {
    format: 'gameide-scene',
    version: 1,
    name,
    width, height,
    background: '#1e2a38',
    gravity: { x: 0, y: 980 },
    camera: { x: width / 2, y: height / 2, zoom: 1, rotation: 0, bounds: false },
    layers: [newLayer('Fundo'), newLayer('Principal')],
  };
}

export const OBJECT_LABELS: Record<string, string> = {
  sprite: 'Sprite', rect: 'Retângulo', circle: 'Círculo', text: 'Texto', tilemap: 'Tilemap',
  emitter: 'Emissor', empty: 'Vazio', sound: 'Som', camera: 'Câmera',
};

export function newObject(type: string, x: number, y: number, name?: string): SceneObject {
  const o: SceneObject = {
    id: uid(), name: name ?? OBJECT_LABELS[type] ?? type, type,
    x, y, rotation: 0, scaleX: 1, scaleY: 1, originX: 0.5, originY: 0.5,
    opacity: 1, visible: true, tags: [], props: {},
  };
  switch (type) {
    case 'rect': o.width = 64; o.height = 64; o.color = '#4fa3ffff'; break;
    case 'circle': o.width = 64; o.height = 64; o.color = '#ef8f5bff'; break;
    case 'text': o.text = { value: 'Texto', size: 24, align: 'left' }; o.color = '#ffffffff'; o.originX = 0; o.originY = 0; break;
    case 'sprite': o.sprite = { asset: '' }; o.color = '#ffffffff'; break;
    case 'tilemap': o.tilemap = { asset: '' }; o.originX = 0; o.originY = 0; break;
    case 'emitter': o.emitter = { asset: '' }; break;
    case 'sound': o.props = { asset: '', volume: 1, loop: false, autoplay: true }; break;
  }
  return o;
}

export function defaultCollider(o: SceneObject, w: number, h: number, shape: SceneCollider['shape'] = o.type === 'circle' ? 'circle' : 'rect'): SceneCollider {
  const c: SceneCollider = {
    shape, body: 'dynamic',
    offsetX: (0.5 - o.originX) * w, offsetY: (0.5 - o.originY) * h,
    sensor: false, friction: 0.5, restitution: 0, density: 1, fixedRotation: false,
  };
  if (shape === 'rect') { c.width = w; c.height = h; }
  else if (shape === 'circle') c.radius = Math.max(w, h) / 2;
  else {
    const hw = w / 2, hh = h / 2;
    c.points = shape === 'edge' ? [-hw, 0, hw, 0] : [-hw, -hh, hw, -hh, hw, hh, -hw, hh];
  }
  return c;
}

/** fix up old/hand-edited files so the editor never trips on missing fields */
export function normalizeScene(raw: any, fallbackName: string): SceneDocument {
  const s = newScene(raw?.name ?? fallbackName, Number(raw?.width) || 800, Number(raw?.height) || 600);
  if (raw && typeof raw === 'object') {
    s.background = raw.background ?? s.background;
    if (raw.gravity) s.gravity = { x: Number(raw.gravity.x) || 0, y: Number(raw.gravity.y) || 0 };
    if (raw.camera) s.camera = { ...s.camera, ...raw.camera };
    if (Array.isArray(raw.layers)) s.layers = raw.layers.map((l: any, i: number) => ({ ...newLayer(l?.name ?? `Camada ${i + 1}`), ...l, objects: (l?.objects ?? []).map(normalizeObject) }));
    for (const k of Object.keys(raw)) if (!(k in s)) (s as any)[k] = raw[k];
  }
  if (!s.layers.length) s.layers.push(newLayer('Principal'));
  return s;
}

function normalizeObject(o: any): SceneObject {
  const base = newObject(o?.type ?? 'empty', Number(o?.x) || 0, Number(o?.y) || 0);
  const out: SceneObject = { ...base, ...o, id: o?.id ?? base.id, tags: Array.isArray(o?.tags) ? o.tags : [], props: o?.props ?? {} };
  if (o?.children) out.children = o.children.map(normalizeObject);
  return out;
}

/* ---------------------------------------------------------------- tree */

export interface Located { obj: SceneObject; layer: SceneLayer; parent: SceneObject | null; list: SceneObject[]; index: number }

export function walk(list: SceneObject[], fn: (o: SceneObject, parent: SceneObject | null) => void, parent: SceneObject | null = null): void {
  for (const o of list) { fn(o, parent); if (o.children) walk(o.children, fn, o); }
}

export function allObjects(doc: SceneDocument): SceneObject[] {
  const out: SceneObject[] = [];
  for (const l of doc.layers) walk(l.objects, (o) => out.push(o));
  return out;
}

export function locate(doc: SceneDocument, id: string): Located | null {
  for (const layer of doc.layers) {
    const r = locateIn(layer.objects, id, null);
    if (r) return { ...r, layer };
  }
  return null;
}

function locateIn(list: SceneObject[], id: string, parent: SceneObject | null): Omit<Located, 'layer'> | null {
  for (let i = 0; i < list.length; i++) {
    const o = list[i];
    if (o.id === id) return { obj: o, parent, list, index: i };
    if (o.children) { const r = locateIn(o.children, id, o); if (r) return r; }
  }
  return null;
}

export function isAncestor(anc: SceneObject, id: string): boolean {
  let found = false;
  if (anc.children) walk(anc.children, (o) => { if (o.id === id) found = true; });
  return found;
}

/** deep clone with fresh ids */
export function cloneFresh(o: SceneObject): SceneObject {
  const c: SceneObject = JSON.parse(JSON.stringify(o));
  const copied = new Map<string, string>();
  walk([c], (x) => { const old = x.id; x.id = uid(); copied.set(old, x.id); });
  walk([c], (x) => {
    const prefab = (x as SceneObject & { prefab?: { ids?: Record<string, string> } }).prefab;
    if (prefab?.ids) prefab.ids = Object.fromEntries(
      Object.entries(prefab.ids).flatMap(([model, original]) => {
        const id = copied.get(original);
        return id ? [[model, id]] : [];
      }));
  });
  return c;
}

export function uniqueName(doc: SceneDocument, base: string): string {
  const names = new Set(allObjects(doc).map((o) => o.name));
  if (!names.has(base)) return base;
  const stem = base.replace(/\s+\d+$/, '');
  for (let i = 2; ; i++) if (!names.has(`${stem} ${i}`)) return `${stem} ${i}`;
}

/* ------------------------------------------------------------- matrices */

/** 2D affine [a, b, c, d, e, f] : x' = a*x + c*y + e, y' = b*x + d*y + f */
export type Mat = [number, number, number, number, number, number];

export const IDENTITY: Mat = [1, 0, 0, 1, 0, 0];

export function mul(m: Mat, n: Mat): Mat {
  return [
    m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

export function invert(m: Mat): Mat {
  const det = m[0] * m[3] - m[1] * m[2] || 1e-9;
  const a = m[3] / det, b = -m[1] / det, c = -m[2] / det, d = m[0] / det;
  return [a, b, c, d, -(a * m[4] + c * m[5]), -(b * m[4] + d * m[5])];
}

export function apply(m: Mat, x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

export function localMatrix(o: SceneObject): Mat {
  const r = (o.rotation * Math.PI) / 180, cs = Math.cos(r), sn = Math.sin(r);
  return [cs * o.scaleX, sn * o.scaleX, -sn * o.scaleY, cs * o.scaleY, o.x, o.y];
}

/** decompose a matrix (no skew assumed) back into x/y/rotation/scale */
export function setFromMatrix(o: SceneObject, m: Mat): void {
  const sx = Math.hypot(m[0], m[1]);
  const det = m[0] * m[3] - m[1] * m[2];
  o.x = round(m[4]); o.y = round(m[5]);
  o.rotation = round((Math.atan2(m[1], m[0]) * 180) / Math.PI);
  o.scaleX = round(sx, 1000); o.scaleY = round(sx ? det / sx : 1, 1000);
}

export function round(v: number, p = 100): number { return Math.round(v * p) / p; }

/* --------------------------------------------------------------- colors */

export function splitColor(c: string | undefined): { hex: string; alpha: number } {
  const s = (c ?? '#ffffffff').replace('#', '');
  const hex = '#' + (s.length >= 6 ? s.slice(0, 6) : 'ffffff');
  const alpha = s.length >= 8 ? parseInt(s.slice(6, 8), 16) / 255 : 1;
  return { hex, alpha: isNaN(alpha) ? 1 : alpha };
}

export function joinColor(hex: string, alpha: number): string {
  const a = Math.round(Math.max(0, Math.min(1, alpha)) * 255).toString(16).padStart(2, '0');
  return hex.slice(0, 7) + a;
}

export function cssColor(c: string | undefined, fallback = '#ffffff'): string {
  const { hex, alpha } = splitColor(c ?? fallback);
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}
