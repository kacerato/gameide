import { VFS } from '../../core/fs';
import { PROJECTS_ROOT } from '../../core/project';
import { MANIFEST_FILE, type ExtensionContext, type ToolExtension } from '../../core/types';

/**
 * Jogos do repositório (somente no servidor de desenvolvimento).
 *
 * Abre `games/<id>/` do repositório como projeto da IDE e mantém os dois lados
 * sincronizados: o que for editado na IDE (código, tilemaps, cenas, pixel art)
 * é gravado no disco, e o que mudar no disco aparece na IDE. Assim os jogos de
 * exemplo são construídos dentro da IDE e continuam versionados no git.
 * Servidor: `scripts/games-bridge.ts`.
 */
const API = '/_gameide/games';
const enc = encodeURIComponent;

async function list(): Promise<string[]> {
  const r = await fetch(API);
  if (!r.ok) throw new Error('Ponte de jogos indisponível (rode o servidor de desenvolvimento)');
  return r.json();
}

const tool: ToolExtension = {
  kind: 'tool',
  id: 'repo-games',
  name: 'Jogos do repositório',
  version: '0.1.0',
  description: 'Abre e sincroniza os jogos de exemplo da pasta games/ do repositório (desenvolvimento).',
  icon: 'folder',
  activate(ctx: ExtensionContext) {
    if (!import.meta.env.DEV) return;

    /** paths written by us from the disk side: don't echo them back */
    const echo = new Set<string>();
    const pending = new Map<string, number>();
    const sourceOf = () => (ctx.project.manifest?.settings?.repoGame as string | undefined) ?? null;

    const pull = async (id: string, root: string, rel: string) => {
      const r = await fetch(`${API}/${id}/file?path=${enc(rel)}`);
      if (!r.ok) return;
      const data = new Uint8Array(await r.arrayBuffer());
      const abs = VFS.join(root, rel);
      if (await ctx.fs.exists(abs)) {
        const cur = await ctx.fs.readBinary(abs);
        if (cur.length === data.length && cur.every((b, i) => b === data[i])) return; // unchanged: no write, no reload
      }
      echo.add(abs);
      await ctx.fs.write(abs, data);
      setTimeout(() => echo.delete(abs), 1500);
    };

    const open = async (id: string, opts: { reopen?: boolean } = {}) => {
      const wasSyncing = syncing; syncing = true;
      const root = VFS.join(PROJECTS_ROOT, `repo-${id}`);
      const files: string[] = await (await fetch(`${API}/${id}/files`)).json();
      const progress = ctx.notify.progress(`Sincronizando ${id}`);
      for (let i = 0; i < files.length; i++) {
        progress.update(i / Math.max(1, files.length), files[i]);
        await pull(id, root, files[i]);
      }
      // remove files that no longer exist on disk
      if (await ctx.fs.exists(root)) {
        for (const abs of await ctx.fs.walk(root)) {
          const rel = VFS.relative(root, abs);
          if (!files.includes(rel)) { echo.add(abs); await ctx.fs.remove(abs); }
        }
      }
      const mPath = VFS.join(root, MANIFEST_FILE);
      if (!(await ctx.fs.exists(mPath))) {
        const fws = [...ctx.registry.frameworks.values()];
        const fw = await ctx.notify.pick(`Framework de ${id}`, fws.map((f) => ({ label: f.name, value: f })));
        if (!fw) { progress.done(); return; }
        await ctx.fs.write(mPath, JSON.stringify({
          name: id, framework: fw.id, version: '0.1.0', entry: fw.defaultEntry, resolution: fw.defaultResolution,
          orientation: fw.defaultResolution.width > fw.defaultResolution.height ? 'landscape' : 'portrait',
          settings: { repoGame: id }, dependencies: {},
        }, null, 2));
      } else {
        const m = JSON.parse(await ctx.fs.readText(mPath));
        if (m.settings?.repoGame !== id) { m.settings = { ...(m.settings ?? {}), repoGame: id }; await ctx.fs.write(mPath, JSON.stringify(m, null, 2)); }
      }
      progress.done(`${id}: ${files.length} arquivo(s) sincronizado(s)`);
      if (opts.reopen !== false) {
        await ctx.project.open(root);
        await ctx.workbench.openFile(ctx.project.manifest!.entry).catch(() => {});
      }
      syncing = wasSyncing;
    };

    // IDE -> disk
    const push = (abs: string, kind: 'write' | 'delete') => {
      const id = sourceOf();
      const root = ctx.project.root;
      if (!id || !root || !abs.startsWith(root + '/') || echo.has(abs)) return;
      clearTimeout(pending.get(abs));
      pending.set(abs, window.setTimeout(async () => {
        pending.delete(abs);
        const rel = VFS.relative(root, abs);
        const url = `${API}/${id}/file?path=${enc(rel)}`;
        try {
          if (kind === 'delete') await fetch(url, { method: 'DELETE', headers: { 'x-gameide': 'games' } });
          else if (!(await ctx.fs.isDir(abs))) await fetch(url, { method: 'PUT', headers: { 'x-gameide': 'games' }, body: (await ctx.fs.readBinary(abs)) as BodyInit });
        } catch (e) { ctx.notify.warn(`Não foi possível gravar ${rel} no repositório: ${(e as Error).message}`); }
      }, 250));
    };
    const subs = [ctx.events.on('fs:changed', (e: { path: string; kind: string; to?: string }) => {
      if (e.kind === 'rename' && e.to) { push(e.path, 'delete'); push(e.to, 'write'); }
      else if (e.kind === 'write' || e.kind === 'delete') push(e.path, e.kind);
    })];

    // disk -> IDE
    if (import.meta.hot) {
      import.meta.hot.on('gameide:games', async (d: { id: string; path: string; kind: string }) => {
        if (sourceOf() !== d.id || !ctx.project.root) return;
        const abs = VFS.join(ctx.project.root, d.path);
        if (pending.has(abs)) return; // our own write coming back
        if (d.kind === 'delete') { if (await ctx.fs.exists(abs)) { echo.add(abs); await ctx.fs.remove(abs); setTimeout(() => echo.delete(abs), 1500); } }
        else {
          const r = await fetch(`${API}/${d.id}/file?path=${enc(d.path)}`);
          if (!r.ok) return;
          const data = new Uint8Array(await r.arrayBuffer());
          if (await ctx.fs.exists(abs)) {
            const cur = await ctx.fs.readBinary(abs);
            if (cur.length === data.length && cur.every((b, i) => b === data[i])) return;
          }
          echo.add(abs);
          await ctx.fs.write(abs, data);
          setTimeout(() => echo.delete(abs), 1500);
        }
      });
    }

    // disk may have changed while the dev server was down: resync on every open
    let syncing = false;
    subs.push(ctx.events.on('project:opened', ({ manifest }: { manifest: { settings?: Record<string, unknown> } }) => {
      const id = manifest.settings?.repoGame as string | undefined;
      if (!id || syncing) return;
      syncing = true;
      void open(id, { reopen: false }).finally(() => { syncing = false; });
    }));

    subs.push(ctx.registerCommand({
      id: 'repo.open', title: 'Abrir jogo do repositório', category: 'Projeto',
      async run(_c, arg) {
        const ids = await list();
        const id = typeof arg === 'string' ? arg : await ctx.notify.pick('Jogos em games/', ids.map((x) => ({ label: x, value: x })));
        if (id) await open(id);
      },
    }));
    subs.push(ctx.registerCommand({
      id: 'repo.resync', title: 'Recarregar jogo do repositório', category: 'Projeto',
      async run() { const id = sourceOf(); if (id) await open(id); else ctx.notify.info('Este projeto não veio de games/'); },
    }));
    return { dispose: () => subs.forEach((s) => s.dispose()) };
  },
};

export default tool;
