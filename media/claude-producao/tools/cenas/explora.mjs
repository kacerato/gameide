// uso: node cenas/explora.mjs "<Projeto>" "<código js com s>"   → screenshots em build/explore/x-*.png
import { start } from '../cap.mjs';
const [proj, code] = process.argv.slice(2);
const s = await start('explora', { profile: 'explora', restore: 'ap-base' });
s.p.setDefaultTimeout(8000);
await s.goto(); await s.wait(1200);
if (proj) for (let k = 0; k < 5; k++) { await s.p.getByText(proj, { exact: true }).first().click().catch(() => {}); if (await s.p.getByText('Executar').first().waitFor({ timeout: 5000 }).then(() => true, () => false)) break; }
await s.wait(1200);
let n = 0;
const shot = async (name) => { await s.wait(600); await s.p.screenshot({ path: `../build/explore/x-${name ?? n++}.png`, scale: 'css' }); };
const ui = async () => {
  const rows = await s.p.evaluate(() => [...document.querySelectorAll('button,[role=button],input,select,[role=tab],li')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.left + r.width / 2 > 0 && r.left + r.width / 2 < innerWidth && r.top < innerHeight && r.bottom > 0; }).map((e) => { const r = e.getBoundingClientRect(); const t = (e.getAttribute('aria-label') || e.innerText || e.value || e.placeholder || '').trim().replace(/\s+/g, ' ').slice(0, 38); return e.tagName.toLowerCase() + ' "' + t + '" @' + Math.round(r.left + r.width / 2) + ',' + Math.round(r.top + r.height / 2); }));
  console.log(rows.join('\n'));
};
const B = async (t) => (await s.b(t)).click();
try { await eval(`(async () => { ${code} })()`); } catch (e) { console.log('ERRO', e.message.split('\n')[0]); await shot('erro'); }
await s.ctx.close();
