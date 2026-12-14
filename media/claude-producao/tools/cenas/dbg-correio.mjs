import { start } from '../cap.mjs';
const s = await start('dbg-correio', { profile: 'dbg-correio', restore: 'jogo-correio-perfil', width: 915, height: 412, dsf: 1 }).catch(async () => start('dbg-correio', { profile: 'dbg-correio', restore: 'ap-base', width: 915, height: 412, dsf: 1 }));
await s.goto();
const path = await import('node:path');
await s.p.locator('input[type=file]').first().setInputFiles('C:/Users/donod/gameide-video-work/zips/correio-de-balao.zip'); await s.wait(6000);
await s.p.evaluate(() => window.gameide.showProjects()); await s.wait(1200);
for (let k = 0; k < 6; k++) { await s.p.getByText('Correio de Balão', { exact: true }).first().click().catch(() => {}); if (await s.p.getByText('Executar').first().waitFor({ timeout: 6000 }).then(() => true, () => false)) break; }
await (await s.b('Executar')).click(); await s.wait(5000);
const repl = (c) => s.p.evaluate(async (c) => { const { debug } = await import('/src/core/debug.ts'); try { return await debug.repl(c); } catch (e) { return 'ERRO ' + e.message; } }, c);
console.log('1', await repl('return 1+1'));
console.log('2', await repl('return require("composer").getSceneName("current")'));
console.log('3', await repl('require("composer").gotoScene("cenas.voo", { params = { modo = "campanha", rota = "1-3" } }) return "ok"'));
await s.wait(2500);
console.log('4', await repl('return require("composer").getSceneName("current")'));
console.log('5', await repl('require("tools.piloto").ligar() return "piloto"'));
await s.wait(4000); await s.p.screenshot({ path: '../build/explore/dbg-correio.png' });
await s.ctx.close();
