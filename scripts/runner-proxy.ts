import type { Plugin } from 'vite';

/**
 * Dev-only: os downloads de Release do GitHub não mandam cabeçalhos CORS, então o
 * navegador não consegue baixar os runners direto. Este proxy repassa
 *   GET /_gameide/runners/<tag>/<arquivo>  ->  github.com/kacerato/gameide/releases/download/<tag>/<arquivo>
 * (o app nativo usa o comando Rust `http_download`; ver src/tools/build/runners/cache.ts).
 */
const NAME = /^[\w][\w.-]*$/;
const REPO = 'https://github.com/kacerato/gameide/releases/download/';

export function runnerProxy(): Plugin {
  return {
    name: 'gameide-runner-proxy',
    apply: 'serve',
    configureServer(server) {
      // assets de releases do GitHub (plugins do Solar2D): /_gameide/gh/<dono>/<repo>/<tag>/<arquivo>
      server.middlewares.use('/_gameide/gh/', (req, res) => {
        const parts = decodeURIComponent((req.url ?? '').split('?')[0]).replace(/^\//, '').split('/');
        if (req.method !== 'GET' || parts.length !== 4 || !parts.every((p) => NAME.test(p))) { res.statusCode = 400; res.end('pedido inválido'); return; }
        const [owner, repo, tag, file] = parts;
        void pipe(`https://github.com/${owner}/${repo}/releases/download/${tag}/${file}`, res);
      });
      server.middlewares.use('/_gameide/runners/', (req, res) => {
        const [tag, file] = decodeURIComponent((req.url ?? '').split('?')[0]).replace(/^\//, '').split('/');
        if (req.method !== 'GET' || !tag || !file || !NAME.test(tag) || !NAME.test(file)) { res.statusCode = 400; res.end('pedido inválido'); return; }
        void pipe(REPO + tag + '/' + file, res);
      });
      async function pipe(url: string, res: import('node:http').ServerResponse) {
        try {
          const r = await fetch(url, { redirect: 'follow' });
          res.statusCode = r.status;
          const len = r.headers.get('content-length');
          if (len) res.setHeader('Content-Length', len);
          res.setHeader('Content-Type', 'application/octet-stream');
          res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
          if (!r.body) { res.end(); return; }
          const reader = r.body.getReader();
          for (;;) { const { done, value } = await reader.read(); if (done) break; res.write(value); }
          res.end();
        } catch (e) {
          res.statusCode = 502; res.end(String((e as Error).message));
        }
      }
    },
  };
}
