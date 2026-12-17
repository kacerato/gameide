import type { ExtensionContext } from '../../core/types';
import { AutoSaver } from './autosave';
import { baseOf, copyText } from './io';

interface Draft { base: string | null; text: string }

/** Recover visual editor JSON when its tab closes with an unsuccessful write.
 * This is intentionally session memory, not a guarantee across app termination. */
export class JsonDraftStore {
  private readonly pending = new Map<string, Draft>();
  private readonly closing = new Map<string, Promise<void>>();
  private readonly conflicts = new Map<string, string>();

  get(path: string) { return this.pending.get(path)?.text; }

  remember(path: string, base: string | null, text: string) {
    this.pending.set(path, { base, text });
  }

  saved(path: string, text: string) {
    const pending = this.pending.get(path);
    if (!pending) return;
    if (pending.text === text) this.pending.delete(path);
    else pending.base = text;
  }

  close(path: string, write: Promise<void>) {
    const waiting = write.finally(() => { if (this.closing.get(path) === waiting) this.closing.delete(path); });
    this.closing.set(path, waiting);
    return waiting;
  }

  async load(path: string, read: () => Promise<string | null>) {
    await this.closing.get(path);
    const current = await read();
    const pending = this.pending.get(path);
    if (pending?.text === current) this.pending.delete(path);
    else if (pending && pending.base === current) return { current, recovered: pending.text, conflict: this.conflicts.get(path) };
    else if (pending) {
      this.conflicts.set(path, pending.text);
      this.pending.delete(path);
    }
    return { current, conflict: this.conflicts.get(path) };
  }
}

const stores = new WeakMap<ExtensionContext['fs'], JsonDraftStore>();
function drafts(ctx: ExtensionContext) {
  let store = stores.get(ctx.fs);
  if (!store) { store = new JsonDraftStore(); stores.set(ctx.fs, store); }
  return store;
}

export function pendingJson(ctx: ExtensionContext, file: string) {
  return drafts(ctx).get(ctx.project.abs(file));
}

export function jsonAutoSaver(ctx: ExtensionContext, file: string, snapshot: () => unknown, ms = 600) {
  const path = ctx.project.abs(file);
  const store = drafts(ctx);
  let base: string | null = null;
  const readDisk = async () => {
    try { return await ctx.fs.readText(path); }
    catch (e) {
      if ((e as { code?: string })?.code === 'ENOENT') return null;
      throw e;
    }
  };
  let closed = false;
  const root = ctx.project.root;
  const saver = new AutoSaver(async () => {
    const text = store.get(path);
    if (text === undefined) return;
    const current = await readDisk();
    if (current !== base && current !== text) throw new Error('O arquivo mudou fora desta aba');
    if (current !== text) await ctx.fs.write(path, text);
    base = text;
    store.saved(path, text);
  }, ms, (e) => ctx.notify.error(`Não foi possível salvar ${baseOf(file)}. Rascunho mantido nesta sessão: ${String(e)}`,
    { label: 'Tentar de novo', run: () => {
      if (!closed) void saver.flush();
      else if (ctx.project.root === root) void ctx.workbench.openFile(file);
    } }));

  return {
    get dirty() { return saver.dirty; },
    touch() {
      if (closed) return;
      store.remember(path, base, JSON.stringify(snapshot(), null, 2));
      saver.touch();
    },
    async load<T>(fallback: () => T): Promise<T> {
      const { current, recovered, conflict } = await store.load(path, readDisk);
      if (closed) throw new Error('Aba fechada');
      base = current;
      if (conflict !== undefined) {
        ctx.notify.warn(`${baseOf(file)} mudou fora do editor. O rascunho não vai sobrescrever o arquivo.`,
          { label: 'Copiar rascunho', run: () => { void copyText(ctx, conflict, 'Rascunho copiado'); } });
      }
      if (recovered !== undefined) {
        saver.touch();
        ctx.notify.info(`Rascunho recuperado: ${baseOf(file)}`);
      }
      const text = recovered ?? current;
      return text?.trim() ? JSON.parse(text) as T : fallback();
    },
    async flush() { await saver.flush(); return !saver.dirty; },
    close() {
      closed = true;
      return store.close(path, saver.close());
    },
  };
}
