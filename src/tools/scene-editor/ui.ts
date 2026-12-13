import { h, icon } from '../../ui/dom';
import type { SceneStore } from './store';

/** Small form widgets bound to the store (touch friendly). */

export interface Bound { el: HTMLElement; sync(): void }

/** registry of live fields so viewport drags can refresh values without rebuilding */
export class Fields {
  list: Bound[] = [];
  constructor(public store: SceneStore) {}
  reset() { this.list = []; }
  sync() { for (const f of this.list) f.sync(); }
  add(b: Bound): HTMLElement { this.list.push(b); return b.el; }

  num(label: string, get: () => number | undefined, set: (v: number) => void, o: { step?: number; min?: number; max?: number; placeholder?: string } = {}): HTMLElement {
    const input = h('input', { class: 'input se-in se-num', type: 'number', 'aria-label': label, inputmode: 'decimal', step: o.step ?? 1, min: o.min, max: o.max, placeholder: o.placeholder }) as HTMLInputElement;
    const sync = () => { if (document.activeElement !== input) { const v = get(); input.value = v == null ? '' : String(Math.round(v * 1000) / 1000); } };
    const apply = (v: number, live: boolean) => {
      if (o.min != null) v = Math.max(o.min, v);
      if (o.max != null) v = Math.min(o.max, v);
      this.store.begin(); set(v); if (!live) this.store.end(); this.store.emit('values');
    };
    input.addEventListener('focus', () => this.store.begin());
    input.addEventListener('input', () => { const v = parseFloat(input.value); if (!isNaN(v)) apply(v, true); });
    input.addEventListener('change', () => { this.store.end(); });
    input.addEventListener('blur', () => { this.store.end(); sync(); });
    // drag the label horizontally to scrub the value
    const lab = h('span', { class: 'se-lab scrub' }, label);
    let sx = 0, v0 = 0, active = false;
    lab.addEventListener('pointerdown', (e) => { active = true; sx = e.clientX; v0 = get() ?? 0; lab.setPointerCapture(e.pointerId); this.store.begin(); });
    lab.addEventListener('pointermove', (e) => {
      if (!active) return;
      const step = o.step ?? 1;
      const v = Math.round((v0 + ((e.clientX - sx) / 4) * step) / step) * step;
      apply(Math.round(v * 1000) / 1000, true); input.value = String(get() ?? '');
    });
    const stop = () => { if (active) { active = false; this.store.end(); this.store.emit('values'); } };
    lab.addEventListener('pointerup', stop); lab.addEventListener('pointercancel', stop);
    sync();
    return this.add({ el: h('label', { class: 'se-field' }, lab, input), sync });
  }

  text(label: string, get: () => string | undefined, set: (v: string) => void, o: { placeholder?: string; multiline?: boolean } = {}): HTMLElement {
    const input = (o.multiline ? h('textarea', { class: 'input se-in', rows: 2, placeholder: o.placeholder }) : h('input', { class: 'input se-in', placeholder: o.placeholder, autocapitalize: 'off', spellcheck: false })) as HTMLInputElement;
    const sync = () => { if (document.activeElement !== input) input.value = get() ?? ''; };
    input.addEventListener('focus', () => this.store.begin());
    input.addEventListener('input', () => { this.store.begin(); set(input.value); this.store.emit('values'); });
    input.addEventListener('blur', () => { this.store.end(); this.store.emit('structure'); });
    sync();
    return this.add({ el: h('label', { class: 'se-field wide' }, h('span', { class: 'se-lab' }, label), input), sync });
  }

  check(label: string, get: () => boolean | undefined, set: (v: boolean) => void): HTMLElement {
    const input = h('input', { type: 'checkbox' }) as HTMLInputElement;
    const sync = () => { input.checked = !!get(); };
    input.addEventListener('change', () => this.store.edit(() => set(input.checked)));
    sync();
    return this.add({ el: h('label', { class: 'se-check' }, input, h('span', null, label)), sync });
  }

  select<T extends string>(label: string, options: { value: T; label: string }[], get: () => T | undefined, set: (v: T) => void, kind: 'values' | 'structure' = 'structure'): HTMLElement {
    const sel = h('select', { class: 'input se-in' }, ...options.map((o) => h('option', { value: o.value }, o.label))) as HTMLSelectElement;
    const sync = () => { sel.value = get() ?? ''; };
    sel.addEventListener('change', () => this.store.edit(() => set(sel.value as T), kind));
    sync();
    return this.add({ el: h('label', { class: 'se-field' }, h('span', { class: 'se-lab' }, label), sel), sync });
  }

  slider(label: string, get: () => number, set: (v: number) => void, min = 0, max = 1, step = 0.01): HTMLElement {
    const input = h('input', { type: 'range', min, max, step, class: 'se-range' }) as HTMLInputElement;
    const out = h('span', { class: 'se-val' });
    const sync = () => { const v = get(); input.value = String(v); out.textContent = String(Math.round(v * 100) / 100); };
    input.addEventListener('pointerdown', () => this.store.begin());
    input.addEventListener('input', () => { this.store.begin(); set(parseFloat(input.value)); out.textContent = input.value; this.store.emit('values'); });
    input.addEventListener('change', () => { this.store.end(); });
    sync();
    return this.add({ el: h('label', { class: 'se-field wide' }, h('span', { class: 'se-lab' }, label), input, out), sync });
  }

  color(label: string, get: () => { hex: string; alpha: number }, set: (hex: string, alpha: number) => void): HTMLElement {
    const pick = h('input', { type: 'color', class: 'se-color' }) as HTMLInputElement;
    const alpha = h('input', { type: 'range', min: 0, max: 1, step: 0.01, class: 'se-range' }) as HTMLInputElement;
    const sync = () => { const c = get(); pick.value = c.hex; alpha.value = String(c.alpha); };
    const upd = () => { this.store.begin(); set(pick.value, parseFloat(alpha.value)); this.store.emit('values'); };
    for (const i of [pick, alpha]) { i.addEventListener('input', upd); i.addEventListener('change', () => this.store.end()); }
    sync();
    return this.add({ el: h('label', { class: 'se-field wide' }, h('span', { class: 'se-lab' }, label), pick, h('small', { class: 'muted' }, 'α'), alpha), sync });
  }
}

export function section(title: string, open: boolean, ...body: (HTMLElement | null | false)[]): HTMLElement {
  const d = h('details', { class: 'se-sec' }, h('summary', null, icon('right'), title), h('div', { class: 'se-sec-body' }, ...body.filter(Boolean) as HTMLElement[]));
  (d as HTMLDetailsElement).open = open;
  return d;
}

export function row(...els: (HTMLElement | null | false)[]): HTMLElement { return h('div', { class: 'se-row' }, ...els.filter(Boolean) as HTMLElement[]); }

/**
 * Shared `.btn.small`. cls: 'primary' | 'danger' | 'ic' (icon-only square). ic = pixel icon name.
 */
export function btn(label: string, onclick: () => void, title?: string, cls = '', ic?: string): HTMLButtonElement {
  const classes = ['btn', 'small', ...cls.split(' ').filter(Boolean).map((c) => (c === 'danger' ? 'se-danger' : c === 'ic' ? 'se-ic' : c))];
  return h('button', { class: classes.join(' '), title: title ?? label, 'aria-label': title ?? label, onclick: (e: Event) => { e.stopPropagation(); onclick(); } },
    ic ? icon(ic) : null, label || null);
}

let styled = false;
export function injectStyles() {
  if (styled) return;
  styled = true;
  document.head.append(h('style', { id: 'scene-editor-css' }, CSS));
}

const CSS = `
.se-root { position:absolute; inset:0; display:flex; flex-direction:column; background:var(--ink); min-height:0; }
.se-toolbar { display:flex; gap:2px; padding:3px 4px; overflow-x:auto; background:var(--panel); border-bottom:1px solid var(--line); flex-shrink:0; scrollbar-width:none; }
.se-toolbar::-webkit-scrollbar { display:none; }
.se-toolbar .tb-btn:disabled { opacity:.35; }
.se-toolbar .tb-btn .ico { font-size:18px; }
.se-toolbar .tb-text { margin-left:6px; }
.se-sep { width:1px; background:var(--line); margin:8px 3px; flex-shrink:0; }
.se-view { position:relative; flex:1 1 50%; min-height:120px; overflow:hidden; touch-action:none; }
.se-canvas { position:absolute; inset:0; touch-action:none; display:block; }
.se-status { position:absolute; left:6px; bottom:6px; font:12px var(--mono); color:var(--dim); pointer-events:none; background:var(--panel); border:1px solid var(--line); padding:1px 6px; border-radius:var(--r); }
.se-status:empty { display:none; }
.se-dirty { position:absolute; right:8px; top:6px; font-size:12px; color:var(--warn); pointer-events:none; }
.se-fab { position:absolute; right:10px; bottom:10px; display:flex; flex-direction:column; gap:8px; }
.se-fab .btn { width:48px; height:48px; padding:0; justify-content:center; }
.se-fab .btn .ico { font-size:20px; }
.se-split { height:20px; flex-shrink:0; background:var(--panel); border-top:1px solid var(--line); display:flex; align-items:center; justify-content:center; touch-action:none; cursor:ns-resize; }
.se-split::after { content:''; width:40px; height:4px; border-radius:2px; background:var(--line-strong); }
.se-dock { flex:0 0 42%; min-height:44px; display:flex; flex-direction:column; background:var(--ink); }
.se-tabs { display:flex; border-bottom:1px solid var(--line); background:var(--panel); flex-shrink:0; }
.se-tabs button { flex:1; background:none; border:0; min-height:44px; padding:0 2px; font-size:13px; color:var(--dim); cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:6px; }
.se-tabs button .ico { font-size:14px; }
.se-tabs button.on { color:var(--text); box-shadow: inset 0 -3px var(--fw); }
.se-pane { flex:1; overflow:auto; -webkit-overflow-scrolling:touch; padding:6px 10px 40px; }
.se-sec { border-bottom:1px solid var(--line); }
.se-sec > summary { min-height:44px; display:flex; align-items:center; gap:6px; font-weight:700; font-size:14px; cursor:pointer; list-style:none; }
.se-sec > summary::-webkit-details-marker { display:none; }
.se-sec > summary .ico { font-size:10px; color:var(--dim); }
.se-sec[open] > summary .ico { transform:rotate(90deg); }
.se-sec-body { padding:0 0 12px; display:flex; flex-direction:column; gap:6px; }
.se-row { display:flex; gap:6px; flex-wrap:wrap; align-items:center; }
.se-row > .se-field { flex:1 1 0; min-width:90px; }
.se-field { display:flex; align-items:center; gap:6px; min-width:0; }
.se-field.wide { flex:1 1 100%; }
.se-lab { font-size:12.5px; color:var(--dim); min-width:22px; white-space:nowrap; user-select:none; }
.se-lab.scrub { cursor:ew-resize; touch-action:none; padding:10px 2px; }
.input.se-in { min-height:40px; padding:7px 8px; min-width:0; }
.se-num { font-family:var(--mono); font-size:13.5px; }
textarea.se-in { resize:vertical; }
.se-range { flex:1; min-width:60px; accent-color:var(--fw); }
.se-val { font:12px var(--mono); color:var(--dim); min-width:34px; text-align:right; }
.se-color { width:44px; height:40px; border:1px solid var(--line); border-radius:var(--r); background:none; padding:0; }
.se-check { display:inline-flex; align-items:center; gap:8px; font-size:14px; padding:4px; min-height:44px; }
.se-check input { width:20px; height:20px; accent-color:var(--fw); }
.btn.se-ic { width:40px; padding:0; justify-content:center; }
.btn.se-danger { color:var(--err); }
.se-empty { color:var(--dim); font-size:14px; padding:16px 8px; text-align:center; }
.se-tree { display:flex; flex-direction:column; }
.se-node { display:flex; align-items:center; gap:4px; min-height:44px; padding:0 4px; border-radius:var(--r); cursor:pointer; user-select:none; }
.se-node.sel { background:color-mix(in srgb, var(--fw) 16%, transparent); box-shadow: inset 3px 0 var(--fw); }
.se-node.layer { font-weight:700; background:var(--panel); margin-top:6px; }
.se-node.layer.active { box-shadow: inset 3px 0 var(--fw); }
.se-node .nm { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:14px; display:flex; align-items:center; gap:6px; }
.se-node .nm .cnt { font:12px var(--mono); color:var(--faint); }
.se-node .nm .ico { font-size:11px; color:var(--faint); }
.se-node .ty { width:22px; display:inline-flex; justify-content:center; color:var(--dim); }
.se-node .ty .ico { font-size:14px; }
.se-node .tw { width:24px; height:44px; display:inline-flex; align-items:center; justify-content:center; color:var(--dim); }
.se-node .tw .ico { font-size:10px; }
.se-node .grip { width:40px; height:44px; display:flex; align-items:center; justify-content:center; color:var(--faint); touch-action:none; cursor:grab; }
.se-node .grip .ico { font-size:14px; }
.se-node .mini { background:none; border:0; width:40px; height:44px; color:var(--dim); cursor:pointer; display:inline-flex; align-items:center; justify-content:center; }
.se-node .mini .ico { font-size:15px; }
.se-node .mini.off { color:var(--faint); }
.se-node.hid .nm { opacity:.45; }
.se-node.drop-before { box-shadow: inset 0 3px 0 var(--fw); }
.se-node.drop-after { box-shadow: inset 0 -3px 0 var(--fw); }
.se-node.drop-inside { outline:2px dashed var(--fw); outline-offset:-2px; }
.se-ghost { position:fixed; pointer-events:none; z-index:100; background:var(--raised); border:1px solid var(--fw); border-radius:var(--r); padding:6px 10px; font-size:13px; display:flex; gap:6px; align-items:center; }
.se-chips { display:flex; flex-wrap:wrap; gap:4px; }
.se-chip { background:var(--raised); border:1px solid var(--line); border-radius:var(--r); padding:0 0 0 10px; font-size:13px; display:inline-flex; align-items:center; gap:2px; }
.se-chip button { background:none; border:0; color:var(--dim); cursor:pointer; width:34px; height:34px; display:inline-flex; align-items:center; justify-content:center; }
.se-chip button .ico { font-size:10px; }
.se-pivot { display:grid; grid-template-columns:repeat(3,28px); gap:3px; }
.se-pivot button { width:28px; height:28px; border-radius:4px; border:1px solid var(--line); background:var(--raised); cursor:pointer; padding:0; }
.se-pivot button.on { background:var(--fw); border-color:var(--fw); }
.se-grid-btns { display:grid; grid-template-columns:repeat(3,1fr); gap:6px; }
.se-grid-btns .btn { justify-content:center; }
.se-code { background:var(--ink); border:1px solid var(--line); border-radius:var(--r); padding:10px; font:12.5px/1.5 var(--mono); white-space:pre-wrap; word-break:break-word; max-height:40vh; overflow:auto; user-select:text; margin:0; }
.se-list-item { display:flex; align-items:center; gap:10px; min-height:56px; padding:8px; border-bottom:1px solid var(--line); cursor:pointer; }
.se-list-item:active { background:var(--panel); }
.se-list-item > .ico { font-size:20px; color:var(--dim); }
.se-list-item .nm { flex:1; min-width:0; }
.se-list-item small { color:var(--dim); display:block; font-size:12.5px; }
.se-list-item small.num { font-family:var(--mono); color:var(--faint); }
.se-head { display:flex; align-items:center; gap:6px; padding:8px 10px; border-bottom:1px solid var(--line); background:var(--panel); }
.se-head b { flex:1; display:flex; align-items:center; gap:8px; }
.se-sub { padding:14px 10px 6px; border-bottom:1px solid var(--line); }
.se-sub b { font-size:14px; }
`;
