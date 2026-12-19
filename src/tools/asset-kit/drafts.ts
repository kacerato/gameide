import type { ExtensionContext } from '../../core/types';
import { AutoSaver } from './autosave';
import { baseOf, copyText } from './io';

interface Draft { base: string | null; text: string }

const journalPrefix = 'gameide.asset-json-draft.v1:';
function readJournal(path: string): Draft | undefined {
  try {
    const d = JSON.parse(globalThis.localStorage.getItem(journalPrefix + path) ?? 'null');
    if (d && (d.base === null || typeof d.base === 'string') && typeof d.text === 'string') return d;
  } catch { /* Unavailable storage or unreadable record. */ }
}
function writeJournal(path: string, draft?: Draft): boolean {
  try {
    if (draft) globalThis.localStorage.setItem(journalPrefix + path, JSON.stringify(draft));
    else globalThis.localStorage.removeItem(journalPrefix + path);
    return true;
  } catch { return false; }
}

/** Preserve edits in memory and, when available, in local device storage. */
export class JsonDraftStore {
  private readonly ownPayload = new Map<string, string>();
  private readonly pending = new Map<string, Draft>();
  private readonly closing = new Map<string, Promise<void>>();
  private readonly conflicts = new Map<string, string>();

  get(path: string) { return this.pending.get(path)?.text; }

  isOwnPayload(path: string, text: string | null) { return text !== null && this.ownPayload.get(path) === text; }
  wrotePayload(path: string, text: string) { this.ownPayload.set(path, text); }

  remember(path: string, base: string | null, text: string) {
    const draft = { base, text };
    this.pending.set(path, draft);
    return writeJournal(path, draft);
  }

  saved(path: string, text: string) {
    this.ownPayload.delete(path);
    const pending = this.pending.get(path);
    if (!pending) return;
    if (pending.text === text) {
      this.pending.delete(path);
      writeJournal(path);
    } else {
      pending.base = text;
      writeJournal(path, pending);
    }
  }

  close(path: string, write: Promise<void>) {
    const waiting = write.finally(() => { if (this.closing.get(path) === waiting) this.closing.delete(path); });
    this.closing.set(path, waiting);
    return waiting;
  }

  async load(path: string, read: () => Promise<string | null>, durable: () => Promise<void>, decide: (draft: Draft, conflict: boolean) => Promise<'restore' | 'discard' | null>) {
    await this.closing.get(path);
    const current = await read();
    const pending = this.pending.get(path);
    if (pending?.text === current) { await durable(); this.saved(path, current); }
    else if (pending && (pending.base === current || this.isOwnPayload(path, current))) return { current, durableBase: pending.base, recovered: pending.text, conflict: this.conflicts.get(path) };
    else if (pending) {
      this.ownPayload.delete(path);
      this.conflicts.set(path, pending.text);
      this.pending.delete(path);
    }
    else {
      const draft = readJournal(path);
      if (draft?.text === current) { await durable(); writeJournal(path); }
      else if (draft) {
        const matched = draft.base === current;
        const action = await decide(draft, !matched);
        if (action === 'discard') {
          if (!writeJournal(path)) throw new Error('Não foi possível descartar o rascunho local');
        } else if (action === 'restore' && matched) {
          this.pending.set(path, draft);
          return { current, recovered: draft.text, conflict: this.conflicts.get(path) };
        } else throw new Error('Abertura cancelada; rascunho local preservado');
      }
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
  let warned = false;
  const root = ctx.project.root;
  // LightningFS acknowledges payload writes before persisting new paths.
  // Unlike the background flush helper, this per-instance barrier rejects.
  const durable = () => ctx.fs.p.flush();
  const saver = new AutoSaver(async () => {
    const text = store.get(path);
    if (text === undefined) return;
    const current = await readDisk();
    if (current !== base && current !== text && !store.isOwnPayload(path, current)) throw new Error('O arquivo mudou fora desta aba');
    if (current !== text) { await ctx.fs.write(path, text); store.wrotePayload(path, text); }
    await durable();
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
      const retained = store.remember(path, base, JSON.stringify(snapshot(), null, 2));
      if (!retained && !warned && typeof window !== 'undefined' && 'document' in window) {
        warned = true;
        ctx.notify.warn('Não foi possível gravar o rascunho local. Salve antes de fechar o aplicativo.');
      }
      saver.touch();
    },
    async load<T>(fallback: () => T): Promise<T> {
      const { current, durableBase, recovered, conflict } = await store.load(path, readDisk, durable, async (draft, conflict) => {
        const title = conflict
          ? `${baseOf(file)} mudou. O rascunho local não pode substituir a versão salva.`
          : `Rascunho local encontrado: ${baseOf(file)}`;
        type Choice = 'restore' | 'copy' | 'discard';
        while (!closed) {
          const options: {label: string; value: Choice}[] = [
            { label: 'Copiar rascunho (sem alterar o arquivo)', value: 'copy' },
            { label: 'Descartar rascunho e abrir versão salva', value: 'discard' },
          ];
          if (!conflict) options.unshift({ label: 'Recuperar edição e retomar salvamento', value: 'restore' });
          const choice = await ctx.notify.pick(title, options);
          if (closed) return null;
          if (choice === 'copy') { await copyText(ctx, draft.text, 'Rascunho copiado'); continue; }
          return choice;
        }
        return null;
      });
      if (closed) throw new Error('Aba fechada');
      base = durableBase === undefined ? current : durableBase;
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
