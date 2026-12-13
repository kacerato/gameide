import type { ExtensionContext, RuntimeCapabilities, Variable } from '../../core/types';
import { h, icon } from '../../ui/dom';

/** capabilities of the open project's runtime (null when no project / framework) */
export function runtimeCaps(ctx: ExtensionContext): RuntimeCapabilities | null {
  return ctx.project.framework?.runtime.capabilities ?? null;
}

export function isRunning(ctx: ExtensionContext): boolean {
  const s = ctx.preview.status;
  return s === 'running' || s === 'paused' || s === 'booting';
}

/** open a project-relative file at a 1-based line (ignores paths outside the project) */
export function openAt(ctx: ExtensionContext, file: string, line?: number, col?: number): void {
  const rel = normalizePath(file);
  if (!rel || !ctx.project.isOpen) return;
  void ctx.fs.exists(ctx.project.abs(rel)).then((ok) => {
    if (!ok) { ctx.notify.warn(`${rel} não faz parte do projeto (código interno do runtime).`); return; }
    return ctx.workbench.openFile(rel, { line, col });
  }).catch((e) => ctx.notify.warn(`Não foi possível abrir ${rel}: ${e?.message ?? e}`));
}

/** strips Lua chunk decorations: @main.lua, [string "main.lua"], ./main.lua, absolute project paths */
export function normalizePath(p: string): string {
  let s = p.trim();
  const m = /^\[string "(.+)"\]$/.exec(s);
  if (m) s = m[1];
  s = s.replace(/^@/, '').replace(/\\/g, '/').replace(/^\.\//, '');
  const marker = s.indexOf('/projects/');
  if (marker >= 0) s = s.slice(marker + '/projects/'.length).split('/').slice(1).join('/');
  return s;
}

const EXT = '(?:lua|cs|csx|glsl|frag|vert|fx|hlsl|json|shader)';
const LOC_RE = new RegExp(`((?:\\[string "[^"\\]]+\\.${EXT}"\\])|(?:@?[\\w\\-./\\\\]+\\.${EXT}))(?::line |:|\\()(\\d+)(?::(\\d+))?\\)?`, 'g');

/** render text with every `file:line` turned into a tappable link */
export function linkify(ctx: ExtensionContext, text: string): (Node | string)[] {
  const out: (Node | string)[] = [];
  let last = 0;
  LOC_RE.lastIndex = 0;
  for (let m: RegExpExecArray | null; (m = LOC_RE.exec(text));) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const file = m[1], line = +m[2], col = m[3] ? +m[3] : undefined;
    out.push(h('a', { class: 'dbg-loc', href: '#', onclick: (e: Event) => { e.preventDefault(); e.stopPropagation(); openAt(ctx, file, line, col); } }, m[0]));
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function locLink(ctx: ExtensionContext, file?: string, line?: number): HTMLElement | null {
  if (!file) return null;
  const label = normalizePath(file) + (line ? ':' + line : '');
  return h('a', { class: 'dbg-loc', href: '#', onclick: (e: Event) => { e.preventDefault(); e.stopPropagation(); openAt(ctx, file, line); } }, label);
}

export function fmtTime(t: number): string {
  const d = new Date(t);
  return d.toTimeString().slice(0, 8) + '.' + String(d.getMilliseconds()).padStart(3, '0');
}

/**
 * Runtimes may report evaluation failures as a result instead of rejecting:
 * Variable{type:'error'} or a string starting with "erro:"/"error:". Normalize to throws.
 */
export async function evalOrThrow(p: Promise<Variable>): Promise<Variable> {
  const v = await p;
  if (v && (v.type === 'error' || /^(erro|error):\s/i.test(v.value ?? '') && v.type !== 'string')) throw new Error(String(v.value).replace(/^(erro|error):\s*/i, ''));
  return v;
}
export async function replOrThrow(p: Promise<string>): Promise<string> {
  const out = await p;
  if (typeof out === 'string' && /^(erro|error):\s/i.test(out)) throw new Error(out.replace(/^(erro|error):\s*/i, ''));
  return out;
}

/** expand/collapse chevron */
export function twisty(open: boolean): HTMLElement { return icon(open ? 'down' : 'right', 'dbg-tw-ico'); }

/** coalesce bursts of updates into one per animation frame */
export function rafThrottle(fn: () => void): () => void {
  let pending = false;
  return () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => { pending = false; fn(); });
  };
}

/** coalesce bursts into one call after `ms` (works in background tabs, unlike rAF) */
export function timeoutThrottle(fn: () => void, ms = 50): () => void {
  let t: number | undefined;
  return () => { if (t === undefined) t = window.setTimeout(() => { t = undefined; fn(); }, ms); };
}

/** true when the element is attached and none of its ancestors is hidden */
export function isVisible(el: HTMLElement): boolean {
  return el.isConnected && !el.closest('[hidden]');
}

export function downloadText(name: string, text: string, mime = 'application/json'): void {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function lineOfOffset(text: string, offset: number): number {
  let line = 1;
  for (let i = 0; i < offset && i < text.length; i++) if (text.charCodeAt(i) === 10) line++;
  return line;
}

export function segmented<T extends string>(items: { id: T; label: string | Node | (string | Node | null)[] }[], current: T, onPick: (id: T) => void): HTMLElement {
  return h('div', { class: 'dbg-seg' }, ...items.map((it) =>
    h('button', { class: 'dbg-seg-btn' + (it.id === current ? ' on' : ''), onclick: () => onPick(it.id) }, it.label)));
}
