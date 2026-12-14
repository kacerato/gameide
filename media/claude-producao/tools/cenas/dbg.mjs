import { start } from '../cap.mjs';
const s = await start('dbg', { profile: 'dbg', restore: 'tutorial@novo' });
await s.goto(); await s.wait(1500);
for (let k = 0; k < 5; k++) { await s.p.getByText('Chuva de Estrelas', { exact: true }).first().click().catch(() => {}); if (await s.p.getByText('Executar').first().waitFor({ timeout: 5000 }).then(() => true, () => false)) break; }
await s.wait(1000);
console.log(await s.p.evaluate(() => { const c = document.querySelector('.cm-content'); const e = document.querySelector('.cm-editor'); const t = c.cmTile; let o = []; for (const k in t) o.push(k); const v = t.view || t.root?.view; return JSON.stringify({ o, ctor: t.constructor.name, hasView: !!v, st: !!(v && v.state) }); }));
await s.ctx.close();
