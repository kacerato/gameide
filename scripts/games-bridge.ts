import type { Plugin, ViteDevServer } from 'vite';
import { promises as fs } from 'node:fs';
import { join, relative, resolve, sep, dirname } from 'node:path';

/**
 * Dev-only bridge between the repository's `games/<id>/` folders and the
 * IDE's virtual file system. The `repo-games` tool uses it so a game can be
 * built *inside the IDE* (editors, tilemap, scene, preview, debugger, build)
 * while its files stay versioned on disk.
 *
 *   GET    /_gameide/games                 -> ["vale-do-orvalho", ...]
 *   GET    /_gameide/games/<id>/files      -> ["main.lua", "assets/x.png", ...]
 *   GET    /_gameide/games/<id>/file?path= -> bytes
 *   PUT    /_gameide/games/<id>/file?path= -> write (loopback only)
 *   DELETE /_gameide/games/<id>/file?path= -> delete (loopback only)
 * Disk changes are pushed to the page as the HMR event `gameide:games`.
 */
const SKIP = new Set(['.git', 'node_modules', '.DS_Store', 'bin', 'obj']);
const ID = /^[a-z0-9][a-z0-9-]*$/;
/** editor/tool temp files (sed -i, vim, emacs, atomic writes) */
const TEMP = /(^sed\w{6}$|~$|\.(tmp|swp|swx|swo)$|^\.#|^#.*#$)/;

export function gamesBridge(): Plugin {
  return {
    name: 'gameide-games-bridge',
    apply: 'serve',
    configureServer(server: ViteDevServer) {
      const root = resolve(server.config.root, 'games');
      const safe = (id: string, rel: string) => {
        if (!ID.test(id)) return null;
        const base = join(root, id);
        const abs = resolve(base, rel);
        return abs.startsWith(base + sep) ? abs : null;
      };
      const walk = async (dir: string, base: string, out: string[]) => {
        let entries: import('node:fs').Dirent[] = [];
        try { entries = await fs.readdir(dir, { withFileTypes: true }); } catch { return out; }
        for (const e of entries) {
          if (SKIP.has(e.name)) continue;
          const p = join(dir, e.name);
          if (e.isDirectory()) await walk(p, base, out);
          else if (!TEMP.test(e.name)) out.push(relative(base, p).split(sep).join('/'));
        }
        return out;
      };
      const loopback = (addr?: string) => !!addr && /^(::1|127\.|::ffff:127\.)/.test(addr);

      server.middlewares.use('/_gameide/games', async (req, res) => {
        res.setHeader('Cache-Control', 'no-store');
        const url = new URL(req.url ?? '/', 'http://x');
        const parts = url.pathname.split('/').filter(Boolean);
        const fail = (s: number, m: string) => { res.statusCode = s; res.end(m); };
        try {
          if (!parts.length && req.method === 'GET') {
            const ids = (await fs.readdir(root, { withFileTypes: true })).filter((d) => d.isDirectory() && ID.test(d.name)).map((d) => d.name);
            res.setHeader('Content-Type', 'application/json');
            return res.end(JSON.stringify(ids));
          }
          const [id, what] = parts;
          if (!id || !ID.test(id)) return fail(400, 'id inválido');
          if (what === 'files' && req.method === 'GET') {
            res.setHeader('Content-Type', 'application/json');
            return res.end(JSON.stringify((await walk(join(root, id), join(root, id), [])).sort()));
          }
          if (what !== 'file') return fail(404, 'não encontrado');
          const abs = safe(id, url.searchParams.get('path') ?? '');
          if (!abs) return fail(400, 'caminho inválido');
          if (req.method === 'GET') {
            const data = await fs.readFile(abs).catch(() => null);
            if (!data) return fail(404, 'não existe');
            res.setHeader('Content-Type', 'application/octet-stream');
            return res.end(data);
          }
          if (!loopback(req.socket.remoteAddress) || req.headers['x-gameide'] !== 'games') return fail(403, 'somente local');
          if (req.method === 'PUT') {
            const chunks: Buffer[] = [];
            for await (const c of req) chunks.push(c as Buffer);
            await fs.mkdir(dirname(abs), { recursive: true });
            await fs.writeFile(abs, Buffer.concat(chunks));
            return res.end('ok');
          }
          if (req.method === 'DELETE') { await fs.rm(abs, { force: true }); return res.end('ok'); }
          return fail(405, 'método');
        } catch (e) {
          return fail(500, String((e as Error).message));
        }
      });

      const notify = (kind: string) => (file: string) => {
        const rel = relative(root, file);
        if (rel.startsWith('..')) return;
        const [id, ...rest] = rel.split(sep);
        if (!id || !rest.length || rest.some((p) => SKIP.has(p)) || TEMP.test(rest[rest.length - 1])) return;
        server.ws.send({ type: 'custom', event: 'gameide:games', data: { id, path: rest.join('/'), kind } });
      };
      server.watcher.on('add', notify('write'));
      server.watcher.on('change', notify('write'));
      server.watcher.on('unlink', notify('delete'));
    },
  };
}
