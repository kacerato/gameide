import { h, icon } from '../../ui/dom';
import { hasPixelIcon } from '../../ui/pixel-icons';
import './icons';

/** Shared, touch-first styles for every asset editor (injected once). */
const CSS = `
.ak-root { position: absolute; inset: 0; display: flex; flex-direction: column; min-height: 0; background: var(--ink); color: var(--text); user-select: none; -webkit-user-select: none; }
.ak-bar { display: flex; align-items: center; gap: 2px; overflow-x: auto; background: var(--panel); border-bottom: 1px solid var(--line); flex-shrink: 0; scrollbar-width: none; padding: 0 4px; min-height: 48px; }
.ak-bar::-webkit-scrollbar { display: none; }
.ak-bar.bottom { border-bottom: 0; border-top: 1px solid var(--line); }
.ak-bar .ak-sep { width: 1px; align-self: stretch; margin: 10px 4px; background: var(--line); flex-shrink: 0; }
.ak-bar .ak-title { font-size: 13px; color: var(--dim); padding: 0 6px; white-space: nowrap; flex-shrink: 0; }
.ak-btn { flex-shrink: 0; min-width: 44px; height: 44px; border: 0; border-radius: var(--r); background: none; color: var(--text); cursor: pointer; font-size: 18px; display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 0 8px; touch-action: manipulation; white-space: nowrap; }
.ak-btn small { font-size: 13px; }
.ak-btn:active { background: var(--raised); }
.ak-btn.on { background: var(--raised); color: var(--fw); box-shadow: inset 0 -2px var(--fw); }
.ak-btn:disabled { opacity: .4; }
.ak-btn.txt { font-size: 13.5px; }
.ak-btn .ak-swatch-ico { display: inline-block; width: 22px; height: 22px; border-radius: 4px; border: 2px solid var(--line-strong); }
.ak-dim { opacity: .35; }
.ak-stage { flex: 1; min-height: 0; position: relative; overflow: hidden; touch-action: none; background: var(--ink); }
.ak-stage canvas.ak-view { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }
.ak-info { position: absolute; left: 6px; bottom: 6px; font: 11px var(--mono); color: var(--dim); background: var(--panel); border: 1px solid var(--line); padding: 2px 7px; border-radius: var(--r); pointer-events: none; }
.ak-info:empty { display: none; }
.ak-side { flex-shrink: 0; max-height: 42%; overflow: auto; background: var(--panel); border-top: 1px solid var(--line); }
.ak-side.tall { max-height: 50%; }
.ak-sec { padding: 8px 12px; border-bottom: 1px solid var(--line); }
.ak-sec > h4 { margin: 0 0 6px; font-size: 13px; font-weight: 700; color: var(--dim); display: flex; align-items: center; gap: 6px; }
.ak-sec > h4 > span { flex: 1; }
.ak-field { display: flex; align-items: center; gap: 8px; min-height: 44px; font-size: 14px; }
.ak-field > label { flex: 0 0 38%; color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ak-field input[type=range] { flex: 1; min-width: 0; height: 44px; accent-color: var(--fw); }
.ak-field input[type=number], .ak-field input[type=text], .ak-field select { flex: 1; min-width: 0; background: var(--ink); color: var(--text); border: 1px solid var(--line); border-radius: var(--r); height: 36px; padding: 0 8px; font: inherit; }
.ak-field input[type=number], .ak-field input.ak-numv { font-family: var(--mono); font-size: 13px; }
.ak-field input.ak-numv { flex: 0 0 68px; }
.ak-field input[type=color] { width: 44px; height: 36px; border: 1px solid var(--line); border-radius: var(--r); background: none; padding: 2px; }
.ak-field input[type=checkbox] { width: 44px; height: 44px; margin:0; appearance:none; cursor:pointer; display:grid; place-content:center; }
.ak-field input[type=checkbox]::after { content:''; width:20px; height:20px; border:1px solid var(--dim); border-radius:4px; }
.ak-field input[type=checkbox]:checked::after { background:var(--fw); box-shadow:inset 0 0 0 3px var(--panel); border-color:var(--fw); }
.ak-list { display: flex; flex-direction: column; }
.ak-item { display: flex; align-items: center; gap: 6px; min-height: 44px; padding: 0 4px 0 8px; border-bottom: 1px solid var(--line); cursor: pointer; }
.ak-item.on { background: var(--raised); box-shadow: inset 3px 0 var(--fw); }
.ak-item > span.grow { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ak-item .ak-btn { min-width: 40px; height: 40px; font-size: 16px; }
.ak-chips { display: flex; gap: 6px; overflow-x: auto; padding: 6px 8px; scrollbar-width: none; flex-shrink: 0; }
.ak-chips::-webkit-scrollbar { display: none; }
.ak-chip { flex-shrink: 0; border: 1px solid var(--line); background: var(--raised); color: var(--text); border-radius: var(--r); min-height: 36px; padding: 6px 12px; font-size: 13px; cursor: pointer; }
.ak-chip.on { border-color: var(--fw); color: var(--fw); box-shadow: inset 0 -2px var(--fw); }
.ak-swatches { display: grid; grid-template-columns: repeat(auto-fill, minmax(32px, 1fr)); gap: 4px; }
.ak-swatch { aspect-ratio: 1; border-radius: 4px; border: 2px solid transparent; cursor: pointer; background-clip: padding-box; position: relative; }
.ak-swatch.on { border-color: var(--text); box-shadow: 0 0 0 1px var(--ink); }
.ak-thumbs { display: flex; gap: 6px; overflow-x: auto; padding: 6px 0; scrollbar-width: thin; }
.ak-thumb { flex-shrink: 0; border: 2px solid var(--line); border-radius: var(--r); background: var(--ink); cursor: pointer; position: relative; display: flex; align-items: center; justify-content: center; }
.ak-thumb.on { border-color: var(--fw); }
.ak-thumb small { position: absolute; left: 3px; top: 1px; font: 10px var(--mono); color: var(--dim); }
.ak-thumb canvas, .ak-thumb img { image-rendering: pixelated; display: block; max-width: 100%; max-height: 100%; }
.ak-code { background: var(--ink); color: var(--text); border: 1px solid var(--line); border-radius: var(--r); padding: 8px; font: 12px/1.45 var(--mono); white-space: pre; overflow: auto; max-height: 50dvh; user-select: text; -webkit-user-select: text; margin: 0; }
.ak-empty { padding: 24px 16px; text-align: center; color: var(--dim); display: flex; flex-direction: column; gap: 10px; align-items: center; }
.ak-empty b { color: var(--text); }
.ak-row { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
.ak-grow { flex: 1; min-width: 0; }
.ak-err { color: var(--err); font: 12px var(--mono); white-space: pre-wrap; }
`;

let injected = false;
export function injectStyles(): void {
  if (injected) return;
  injected = true;
  document.head.append(h('style', { id: 'asset-kit-styles' }, CSS));
}

/** Toolbar button. `on` toggles the selected style. */
export function btn(label: string | Node, title: string, onclick: (e: MouseEvent) => void, cls = ''): HTMLButtonElement {
  const content = typeof label === 'string' && hasPixelIcon(label) ? icon(label) : label;
  return h('button', { class: 'ak-btn ' + cls, title, 'aria-label': title, onclick }, content) as HTMLButtonElement;
}

/** small icon button for lists/rows (pixel icon name) */
export function iconBtn(name: string, title: string, onclick: (e: MouseEvent) => void, cls = ''): HTMLButtonElement {
  return h('button', { class: 'ak-btn ' + cls, title, 'aria-label': title, onclick }, icon(name)) as HTMLButtonElement;
}

/** `.btn small` with a pixel icon and optional text */
export function smallBtn(name: string | null, text: string, onclick: (e: MouseEvent) => void, opts: { title?: string; disabled?: boolean; primary?: boolean } = {}): HTMLButtonElement {
  return h('button', { class: 'btn small' + (opts.primary ? ' primary' : ''), title: opts.title ?? text, 'aria-label': opts.title ?? text, disabled: !!opts.disabled, onclick }, name && icon(name), text) as HTMLButtonElement;
}

/** resolved value of a design token (for canvas drawing) */
export function token(name: string, fallback = '#e8a93b'): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

export function sep(): HTMLElement { return h('span', { class: 'ak-sep' }); }

/** Group of exclusive toggle buttons. Returns elements and a function to refresh the selected one. */
export function toggleGroup<T extends string>(items: { id: T; label: string; title: string }[], get: () => T, set: (v: T) => void): { els: HTMLButtonElement[]; refresh(): void } {
  const els = items.map((it) => btn(it.label, it.title, () => { set(it.id); refresh(); }));
  const refresh = () => els.forEach((e, i) => e.classList.toggle('on', items[i].id === get()));
  refresh();
  return { els, refresh };
}

/** Slider + numeric box bound to a getter/setter. */
export function numField(label: string, get: () => number, set: (v: number) => void, opts: { min: number; max: number; step?: number; title?: string }): HTMLElement {
  const step = opts.step ?? 1;
  const range = h('input', { type: 'range', 'aria-label': label, min: opts.min, max: opts.max, step, value: String(get()) }) as HTMLInputElement;
  const display = () => String(+get().toFixed(Math.max(2, (String(step).split('.')[1] ?? '').length)));
  const box = h('input', { type: 'number', class: 'ak-numv', 'aria-label': label, step, value: display(), inputmode: 'decimal' }) as HTMLInputElement;
  range.addEventListener('input', () => { box.value = range.value; set(+range.value); });
  box.addEventListener('change', () => { const v = +box.value; if (!Number.isFinite(v)) return; range.value = String(v); set(v); });
  const el = h('div', { class: 'ak-field', title: opts.title ?? label }, h('label', null, label), range, box);
  (el as any).refresh = () => { range.value = String(get()); box.value = display(); };
  return el;
}

export function textField(label: string, get: () => string, set: (v: string) => void, placeholder = ''): HTMLElement {
  const inp = h('input', { type: 'text', value: get(), placeholder, autocapitalize: 'off', spellcheck: false }) as HTMLInputElement;
  inp.addEventListener('change', () => set(inp.value));
  return h('div', { class: 'ak-field' }, h('label', null, label), inp);
}

export function intField(label: string, get: () => number, set: (v: number) => void, min = 0, max = 99999): HTMLElement {
  const inp = h('input', { type: 'number', value: String(get()), min, max, inputmode: 'numeric' }) as HTMLInputElement;
  inp.addEventListener('change', () => { const v = Math.max(min, Math.min(max, Math.round(+inp.value || 0))); inp.value = String(v); set(v); });
  return h('div', { class: 'ak-field' }, h('label', null, label), inp);
}

export function selectField<T extends string>(label: string, options: { value: T; label: string }[], get: () => T, set: (v: T) => void): HTMLElement {
  const sel = h('select', null, ...options.map((o) => h('option', { value: o.value, selected: o.value === get() }, o.label))) as HTMLSelectElement;
  sel.addEventListener('change', () => set(sel.value as T));
  return h('div', { class: 'ak-field' }, h('label', null, label), sel);
}

export function checkField(label: string, get: () => boolean, set: (v: boolean) => void): HTMLElement {
  const cb = h('input', { type: 'checkbox', checked: get() }) as HTMLInputElement;
  cb.addEventListener('change', () => set(cb.checked));
  return h('label', { class: 'ak-field' }, h('span', null, label), cb);
}

export function colorField(label: string, get: () => string, set: (v: string) => void): HTMLElement {
  const c = h('input', { type: 'color', value: get().slice(0, 7) }) as HTMLInputElement;
  c.addEventListener('input', () => set(c.value));
  return h('div', { class: 'ak-field' }, h('label', null, label), c);
}

export function section(title: string, ...children: (Node | null | false)[]): HTMLElement {
  return h('div', { class: 'ak-sec' }, h('h4', null, h('span', null, title)), ...children);
}

export function codeBlock(code: string): HTMLElement { return h('pre', { class: 'ak-code' }, code); }

/* ------------------------------------------------------------- colors */

export type RGBA = [number, number, number, number];

export function hexToRgba(hex: string): RGBA {
  let s = hex.replace('#', '').trim();
  if (s.length === 3 || s.length === 4) s = [...s].map((c) => c + c).join('');
  const n = (i: number) => parseInt(s.slice(i, i + 2), 16);
  return [n(0) || 0, n(2) || 0, n(4) || 0, s.length >= 8 ? n(6) : 255];
}
export function rgbaToHex([r, g, b, a]: RGBA | number[], withAlpha = true): string {
  const x = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return '#' + x(r) + x(g) + x(b) + (withAlpha && a !== 255 ? x(a) : '');
}

export function clamp(v: number, a: number, b: number): number { return v < a ? a : v > b ? b : v; }
export function uid(prefix = 'id'): string { return prefix + Math.random().toString(36).slice(2, 9); }
