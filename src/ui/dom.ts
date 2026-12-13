import { hasPixelIcon, pixelSvg } from './pixel-icons';

/** Minimal DOM helpers (no framework, keeps the bundle small for mobile). */
type Attrs = Record<string, any> & { class?: string; style?: string | Partial<CSSStyleDeclaration> };
type Child = Node | string | number | null | undefined | false | Child[];

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs | null = null, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k in el && typeof v !== 'string') (el as any)[k] = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  append(el, children);
  return el;
}

export function append(el: Node, children: Child[]): void {
  for (const c of children) {
    if (c == null || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else el.appendChild(typeof c === 'object' ? c : document.createTextNode(String(c)));
  }
}

export function clear(el: HTMLElement): HTMLElement { el.replaceChildren(); return el; }

/**
 * Icon element. `name` is a pixel icon id (see pixel-icons.ts) or one of the
 * legacy aliases below; unknown names render as short text so third-party
 * extensions never break.
 */
export function icon(name: string, cls = ''): HTMLElement {
  const id = ALIASES[name] ?? name;
  const el = document.createElement('span');
  el.className = 'ico' + (cls ? ' ' + cls : '');
  el.setAttribute('aria-hidden', 'true');
  if (hasPixelIcon(id)) el.innerHTML = pixelSvg(id);
  else el.textContent = name;
  return el;
}

/** old semantic names -> pixel icon ids */
const ALIASES: Record<string, string> = {
  files: 'menu', reload: 'bolt', settings: 'gear', assets: 'palette', git: 'branch', build: 'box', docs: 'book', ext: 'puzzle',
  undo: 'undo', redo: 'redo', step: 'stepover', into: 'stepinto', out: 'stepout', cont: 'continue', full: 'fullscreen',
  touch: 'hand', pad: 'gamepad', rename: 'pencil', def: 'target', save: 'save', debug: 'bug', profiler: 'chart',
};

export function debounce<T extends (...a: any[]) => void>(fn: T, ms: number): T {
  let t: number | undefined;
  return ((...a: any[]) => { clearTimeout(t); t = window.setTimeout(() => fn(...a), ms); }) as T;
}

/** long-press helper for touch context menus */
export function onLongPress(el: HTMLElement, cb: (e: PointerEvent) => void, ms = 450): void {
  let timer: number | undefined; let sx = 0, sy = 0;
  el.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; timer = window.setTimeout(() => cb(e), ms); });
  el.addEventListener('pointermove', (e) => { if (Math.hypot(e.clientX - sx, e.clientY - sy) > 10) clearTimeout(timer); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(ev, () => clearTimeout(timer));
  el.addEventListener('contextmenu', (e) => { e.preventDefault(); cb(e as PointerEvent); });
}

/** replaceChildren that accepts null/false children */
export function fill(el: HTMLElement, ...children: Child[]): HTMLElement { el.replaceChildren(); append(el, children); return el; }
