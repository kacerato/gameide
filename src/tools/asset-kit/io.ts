import { VFS } from '../../core/fs';
import type { ExtensionContext } from '../../core/types';
import { h } from '../../ui/dom';

export const IMAGE_RE = /\.(png|jpe?g|gif|bmp|webp)$/i;
export const AUDIO_RE = /\.(wav|ogg|mp3|flac|m4a)$/i;
export const FONT_RE = /\.(ttf|otf|woff2?)$/i;

export function dirOf(rel: string): string { const i = rel.lastIndexOf('/'); return i < 0 ? '' : rel.slice(0, i); }
export function baseOf(rel: string): string { return rel.slice(rel.lastIndexOf('/') + 1); }
/** strip the compound extension: hero.atlas.json -> hero */
export function stem(rel: string): string { const b = baseOf(rel); const i = b.indexOf('.'); return i <= 0 ? b : b.slice(0, i); }
export function sibling(rel: string, name: string): string { const d = dirOf(rel); return d ? d + '/' + name : name; }
/** path of `target` relative to the folder of `from` (both project-relative) */
export function relativeTo(from: string, target: string): string {
  const a = dirOf(from).split('/').filter(Boolean);
  const b = target.split('/');
  let i = 0;
  while (i < a.length && i < b.length - 1 && a[i] === b[i]) i++;
  return [...a.slice(i).map(() => '..'), ...b.slice(i)].join('/');
}
export function resolveFrom(from: string, ref: string): string { return VFS.join(dirOf(from), ref).slice(1); }

export async function readText(ctx: ExtensionContext, rel: string): Promise<string> { return ctx.fs.readText(ctx.project.abs(rel)); }
export async function readBytes(ctx: ExtensionContext, rel: string): Promise<Uint8Array> { return ctx.fs.readBinary(ctx.project.abs(rel)); }
export async function writeFile(ctx: ExtensionContext, rel: string, data: string | Uint8Array): Promise<void> { await ctx.fs.write(ctx.project.abs(rel), data); }
export async function exists(ctx: ExtensionContext, rel: string): Promise<boolean> { return ctx.fs.exists(ctx.project.abs(rel)); }

export async function readJSON<T>(ctx: ExtensionContext, rel: string, fallback: () => T): Promise<T> {
  try {
    const t = await readText(ctx, rel);
    if (!t.trim()) return fallback();
    return JSON.parse(t) as T;
  } catch (e) {
    if (await exists(ctx, rel)) throw e;
    return fallback();
  }
}

/** All project files (relative) matching a predicate. */
export async function listProject(ctx: ExtensionContext, filter: (rel: string) => boolean): Promise<string[]> {
  if (!ctx.project.root) return [];
  const root = ctx.project.root;
  return (await ctx.fs.walk(root)).map((p) => VFS.relative(root, p)).filter(filter);
}

/**
 * Debounced autosave. Custom editors have no "save" button in the shell, so
 * every change is persisted shortly after it happens and flushed on dispose.
 */
export class AutoSaver {
  private timer: number | undefined;
  private pending = false;
  private busy: Promise<void> = Promise.resolve();
  onSaved?: () => void;
  /** live savers, flushed when the page is hidden or unloaded (reload, app switch on mobile) */
  private static live = new Set<AutoSaver>();
  private static hooked = false;
  constructor(private save: () => Promise<void>, private ms = 700, private onError?: (e: unknown) => void) {
    AutoSaver.live.add(this);
    if (!AutoSaver.hooked) {
      AutoSaver.hooked = true;
      const all = () => { for (const s of AutoSaver.live) void s.flush(); };
      window.addEventListener('pagehide', all);
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') all(); });
    }
  }
  /** flush and stop tracking (call from the editor's dispose) */
  async close(): Promise<void> { await this.flush(); AutoSaver.live.delete(this); }
  touch(): void {
    this.pending = true;
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.flush(), this.ms);
  }
  get dirty(): boolean { return this.pending; }
  async flush(): Promise<void> {
    clearTimeout(this.timer);
    if (!this.pending) return this.busy;
    this.pending = false;
    this.busy = this.busy.then(this.save).then(() => this.onSaved?.(), (e) => { this.onError?.(e); console.error(e); });
    return this.busy;
  }
}

/* -------------------------------------------------------------- images */

export async function bytesToImage(bytes: Uint8Array, mime = 'image/png'): Promise<ImageBitmap> {
  return createImageBitmap(new Blob([bytes as BlobPart], { type: mime }));
}

export async function loadImage(ctx: ExtensionContext, rel: string): Promise<ImageBitmap> {
  const ext = rel.split('.').pop()!.toLowerCase();
  const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : ext === 'gif' ? 'image/gif' : ext === 'webp' ? 'image/webp' : ext === 'bmp' ? 'image/bmp' : 'image/png';
  return bytesToImage(await readBytes(ctx, rel), mime);
}

export function newCanvas(w: number, h0: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, w); c.height = Math.max(1, h0);
  return c;
}

export function imageToCanvas(img: CanvasImageSource & { width: number; height: number }): HTMLCanvasElement {
  const c = newCanvas(img.width, img.height);
  c.getContext('2d')!.drawImage(img, 0, 0);
  return c;
}

export async function canvasToPng(c: HTMLCanvasElement): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/png'));
  if (!blob) throw new Error('Falha ao codificar PNG');
  return new Uint8Array(await blob.arrayBuffer());
}

/* ----------------------------------------------------- device import/export */

export function pickDeviceFiles(accept: string, multiple = false): Promise<File[]> {
  return new Promise((res) => {
    const inp = h('input', { type: 'file', accept, multiple, style: { display: 'none' } }) as HTMLInputElement;
    inp.addEventListener('change', () => { res(Array.from(inp.files ?? [])); inp.remove(); });
    inp.addEventListener('cancel', () => { res([]); inp.remove(); });
    document.body.append(inp);
    inp.click();
  });
}

export function download(name: string, data: Uint8Array | string, mime = 'application/octet-stream'): void {
  const a = h('a', { href: URL.createObjectURL(new Blob([data as BlobPart], { type: mime })), download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

export async function copyText(ctx: ExtensionContext, text: string, msg = 'Copiado'): Promise<void> {
  try { await navigator.clipboard.writeText(text); ctx.notify.info(msg); }
  catch { ctx.notify.warn('Não foi possível acessar a área de transferência'); }
}

/** Pick a project file of a given kind (with an option to import from the device). */
export async function pickProjectFile(ctx: ExtensionContext, title: string, filter: (rel: string) => boolean, importAccept?: string, importDir = 'assets'): Promise<string | null> {
  const files = await listProject(ctx, filter);
  const items: { label: string; detail?: string; value: string }[] = files.map((f) => ({ label: baseOf(f), detail: f, value: f }));
  if (importAccept) items.unshift({ label: 'Importar do dispositivo…', value: '__import__' });
  if (!items.length) { ctx.notify.warn('Nenhum arquivo compatível no projeto'); return null; }
  const v = await ctx.notify.pick(title, items);
  if (v !== '__import__') return v;
  const [f] = await pickDeviceFiles(importAccept!);
  if (!f) return null;
  const rel = (importDir ? importDir + '/' : '') + f.name;
  await writeFile(ctx, rel, new Uint8Array(await f.arrayBuffer()));
  return rel;
}

/** Writes a file, asking before overwriting one that is not ours. */
export async function writeChecked(ctx: ExtensionContext, rel: string, data: string | Uint8Array, ask = true): Promise<boolean> {
  if (ask && await exists(ctx, rel) && !(await ctx.notify.confirm(`Substituir ${rel}?`, 'Substituir'))) return false;
  await writeFile(ctx, rel, data);
  return true;
}

export function frameworkKind(ctx: ExtensionContext): 'love' | 'solar' | 'monogame' | 'other' {
  const f = (ctx.project.manifest?.framework ?? '').toLowerCase();
  if (f.includes('love')) return 'love';
  if (f.includes('solar') || f.includes('corona')) return 'solar';
  if (f.includes('mono') || f.includes('xna') || f.includes('fna')) return 'monogame';
  return 'other';
}
