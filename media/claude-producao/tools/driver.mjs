// Driver interativo para explorar a IDE (usado durante a preparação dos roteiros).
// POST /  corpo = código JS assíncrono com `p` (page), `ctx`, `shot(nome)` em escopo.
import { chromium } from 'playwright-core';
import http from 'node:http';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const ctx = await chromium.launchPersistentContext('C:/Users/donod/gameide-video-work/profile-explore', {
  channel: 'msedge', headless: true, viewport: { width: 412, height: 915 }, deviceScaleFactor: 2,
  isMobile: true, hasTouch: true, locale: 'pt-BR', args: ['--hide-scrollbars'],
});
let p = ctx.pages()[0] || await ctx.newPage();
const logs = [];
const hook = (pg) => { pg.on('console', m => logs.push(`[${m.type()}] ${m.text().slice(0, 300)}`)); pg.on('pageerror', e => logs.push(`[pageerror] ${e.message}`)); };
hook(p);
await p.goto('http://localhost:5194/');
const shot = async (n = 'x') => { const f = path.join(ROOT, 'build', 'explore', n + '.png'); await p.screenshot({ path: f, scale: 'css' }); return f; };
http.createServer(async (req, res) => {
  let body = ''; for await (const c of req) body += c;
  try {
    const fn = new Function('p', 'ctx', 'shot', 'logs', `return (async () => { ${body} })()`);
    const r = await fn(p, ctx, shot, logs);
    res.end(typeof r === 'string' ? r : JSON.stringify(r, null, 1));
  } catch (e) { res.end('ERR ' + e.stack); }
}).listen(7194, () => console.log('driver pronto'));
