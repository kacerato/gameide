import LightningFS from '@isomorphic-git/lightning-fs';
import { events } from './events';

/**
 * Virtual file system persisted in IndexedDB. The same instance backs
 * isomorphic-git, so projects are real git working trees.
 * Paths are absolute POSIX paths (/projects/MyGame/main.lua).
 */
export class VFS {
  readonly lfs: LightningFS;
  readonly p: LightningFS['promises'];

  constructor(name = 'gameide') {
    this.lfs = new LightningFS(name);
    this.p = this.lfs.promises;
  }

  static join(...parts: string[]): string {
    const s = parts.filter(Boolean).join('/').replace(/\/+/g, '/');
    const out: string[] = [];
    for (const seg of s.split('/')) {
      if (seg === '..') out.pop();
      else if (seg !== '.' && seg !== '') out.push(seg);
    }
    return '/' + out.join('/');
  }
  static dirname(p: string): string { const i = p.lastIndexOf('/'); return i <= 0 ? '/' : p.slice(0, i); }
  static basename(p: string): string { return p.slice(p.lastIndexOf('/') + 1); }
  static extname(p: string): string { const b = VFS.basename(p); const i = b.indexOf('.', 1); return i < 0 ? '' : b.slice(i); }
  static relative(root: string, p: string): string { return p.startsWith(root + '/') ? p.slice(root.length + 1) : p; }

  async exists(path: string): Promise<boolean> {
    try { await this.p.stat(path); return true; } catch { return false; }
  }
  async isDir(path: string): Promise<boolean> {
    try { return (await this.p.stat(path)).isDirectory(); } catch { return false; }
  }

  async mkdirp(path: string): Promise<void> {
    const parts = path.split('/').filter(Boolean);
    let cur = '';
    for (const part of parts) {
      cur += '/' + part;
      try { await this.p.mkdir(cur); } catch (e: any) { if (e?.code !== 'EEXIST') throw e; }
    }
  }

  async readText(path: string): Promise<string> {
    return (await this.p.readFile(path, { encoding: 'utf8' })) as string;
  }
  async readBinary(path: string): Promise<Uint8Array> {
    return (await this.p.readFile(path)) as Uint8Array;
  }

  async write(path: string, data: string | Uint8Array, opts: { silent?: boolean } = {}): Promise<void> {
    await this.mkdirp(VFS.dirname(path));
    await this.p.writeFile(path, data as any, typeof data === 'string' ? { encoding: 'utf8', mode: 0o666 } : undefined as any);
    scheduleFlush();
    if (!opts.silent) events.emit('fs:changed', { path, kind: 'write' });
  }

  async list(dir: string): Promise<{ name: string; path: string; dir: boolean }[]> {
    const names = await this.p.readdir(dir);
    const out = [];
    for (const name of names) {
      const path = VFS.join(dir, name);
      out.push({ name, path, dir: await this.isDir(path) });
    }
    return out.sort((a, b) => (a.dir === b.dir ? a.name.localeCompare(b.name) : a.dir ? -1 : 1));
  }

  /** recursive file listing; skips .git */
  async walk(dir: string, filter?: (path: string) => boolean): Promise<string[]> {
    const out: string[] = [];
    const rec = async (d: string) => {
      let names: string[] = [];
      try { names = await this.p.readdir(d); } catch { return; }
      for (const n of names) {
        if (n === '.git') continue;
        const p = VFS.join(d, n);
        if (await this.isDir(p)) await rec(p);
        else if (!filter || filter(p)) out.push(p);
      }
    };
    await rec(dir);
    return out.sort();
  }

  async remove(path: string): Promise<void> {
    if (await this.isDir(path)) {
      for (const n of await this.p.readdir(path)) await this.remove(VFS.join(path, n));
      await this.p.rmdir(path);
    } else {
      await this.p.unlink(path);
    }
    events.emit('fs:changed', { path, kind: 'delete' });
  }

  async rename(from: string, to: string): Promise<void> {
    await this.mkdirp(VFS.dirname(to));
    await this.p.rename(from, to);
    events.emit('fs:changed', { path: from, to, kind: 'rename' });
  }

  async copy(from: string, to: string): Promise<void> {
    if (await this.isDir(from)) {
      await this.mkdirp(to);
      for (const n of await this.p.readdir(from)) await this.copy(VFS.join(from, n), VFS.join(to, n));
    } else {
      await this.write(to, await this.readBinary(from));
    }
  }
}

export const vfs = new VFS();

/*
 * lightning-fs keeps its superblock in memory and persists it lazily: a
 * reload or app suspension right after a write could lose new files. Flush
 * shortly after writes and whenever the page is hidden or unloaded.
 */
let flushTimer: number | undefined;
function scheduleFlush() {
  if (typeof window === 'undefined') return;
  clearTimeout(flushTimer);
  flushTimer = window.setTimeout(() => void flushVfs(), 300);
}
export function flushVfs(): Promise<void> {
  clearTimeout(flushTimer);
  return vfs.p.flush().catch((e) => console.warn('vfs flush', e));
}
if (typeof window !== 'undefined') {
  events.on('fs:changed', () => scheduleFlush());
  addEventListener('pagehide', () => void flushVfs());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void flushVfs(); });
}
