// Gameplay dos jogos dentro do preview da IDE, com o celular deitado (915×412) e o jogo em tela cheia.
// Usa cópias importadas (perfil ap-base / zips), nunca os projetos do repositório.
// uso: node cenas/jogos.mjs [vale ecos coroa faroleiro correio moinho]
import { start, WORK } from '../cap.mjs';
import path from 'node:path';
import fs from 'node:fs';

const GAMES = {
  vale: { proj: 'Vale do Orvalho', zip: 'vale-do-orvalho', seq: [['wait', 3500], ['Enter', 120], ['wait', 2500], ['Enter', 120], ['wait', 1800], ['Enter', 120], ['wait', 1200], ['Enter', 120], ['wait', 900], ['Enter', 120], ['wait', 900], ['Enter', 120], ['wait', 900], ['Enter', 120], ['wait', 900], ['Enter', 120], ['wait', 1200], ['stick', 0, 1, 2600], ['stick', 1, 0.3, 1500], ['stick', 0, 1, 1800], ['wait', 600], ['stick', 1, 0, 1600], ['Space', 150], ['wait', 700], ['stick', -1, 0.2, 1800], ['wait', 1200]] },
  ecos: { proj: 'Ecos de Sumirê', zip: 'ecos-de-sumire', seq: [['wait', 3500], ['Enter', 120], ['wait', 2000], ['Enter', 120], ['wait', 2500], ['Enter', 120], ['wait', 1500], ['ArrowRight', 1200], ['j', 120], ['wait', 500], ['ArrowDown', 900], ['j', 120], ['wait', 400], ['k', 120], ['ArrowLeft', 1100], ['j', 120], ['wait', 700], ['ArrowUp', 1100], ['wait', 1500]] },
  coroa: { proj: 'Coroa de Ferrugem', zip: 'coroa-de-ferrugem', seq: [['wait', 4000], ['Enter', 120], ['wait', 2500], ['Enter', 120], ['wait', 2000], ['ArrowRight', 1500], ['Space', 250], ['ArrowRight', 900], ['Space', 300], ['ArrowRight', 1200], ['wait', 400], ['ArrowLeft', 500], ['Space', 250], ['ArrowRight', 1500], ['wait', 1500]] },
  faroleiro: { proj: 'Faroleiro', zip: 'faroleiro', seq: [['wait', 6500]], after: async (s) => {
    await repl(s, "App.trocar('jogo', {id='2-08'}, true)"); await s.wait(2500);
    for (const [cx, cy] of [[5, 2], [9, 2], [5, 6], [9, 6]]) {
      const r = await repl(s, `local J = require('src.cenas.jogo'); local T = require('src.core.tela'); local x, y = J.vista:centro(${cx}, ${cy}); return (T.ox + x * T.escala) .. ',' .. (T.oy + y * T.escala) .. ',' .. love.graphics.getWidth()`);
      const [gx, gy, gw] = String(r).replace(/[^0-9.,-]/g, '').split(',').map(Number);
      const c = await canvasRect(s); const k = c.w / gw;
      await s.tap([c.x + gx * k, c.y + gy * k], { label: 'celula', hold: 90, after: [1100, 1400] });
    }
    await s.wait(6500);
  } },
  correio: { proj: 'Correio de Balão', zip: 'correio-de-balao', seq: [['wait', 6000]], after: async (s) => {
    await repl(s, 'require("composer").gotoScene("cenas.voo", { effect = "fade", time = 300, params = { modo = "campanha", rota = "r1-3" } })'); await s.wait(1500);
    await repl(s, 'require("tools.piloto").ligar()'); await s.wait(16000);
  } },
  moinho: { proj: 'Guardiões do Moinho', zip: 'guardioes-do-moinho', seq: [['wait', 5000]], after: async (s) => {
    for (const c of ['Jogar("primavera")', 'P.Farinha = 900', 'P.Construir(1, 10, 5)', 'P.Construir(1, 12, 10)', 'P.Construir(2, 12, 10)', 'P.Construir(3, 15, 5)', 'P.PularPara(5)']) { await repl(s, c); await s.wait(250); }
    await s.wait(16000);
  } },
};

async function repl(s, code) {
  return s.p.evaluate(async (c) => { const { debug } = await import('/src/core/debug.ts'); try { return await debug.repl(c); } catch (e) { return 'ERRO ' + e.message; } }, code);
}
/** joystick de toque: encosta na metade esquerda e arrasta na direção (dx, dy) por `ms` */
async function stick(s, dx, dy, ms) {
  const c = await canvasRect(s);
  const x0 = c.x + c.w * 0.18, y0 = c.y + c.h * 0.68, R = c.h * 0.16;
  await s.p.evaluate(([x, y]) => window.__gv?.show(x, y), [x0, y0]);
  s.mark('joystick', { kind: 'drag' });
  await s.p.evaluate(() => window.__gv?.down());
  await s.touch('touchStart', [{ x: x0, y: y0 }]);
  for (let i = 1; i <= 8; i++) { const q = { x: x0 + dx * R * i / 8, y: y0 + dy * R * i / 8 }; await s.touch('touchMove', [q]); await s.p.evaluate(([x, y]) => window.__gv?.move(x, y), [q.x, q.y]); await s.wait(25); }
  await s.wait(ms);
  await s.touch('touchEnd', []);
  await s.p.evaluate(() => { window.__gv?.up(); window.__gv?.hide(); });
  await s.wait(200);
}
async function canvasRect(s) {
  return s.p.evaluate(() => { const f = [...document.querySelectorAll('iframe')].find((e) => e.getBoundingClientRect().width > 100); const r = f.getBoundingClientRect(); const c = f.contentDocument.querySelector('canvas').getBoundingClientRect(); return { x: r.left + c.left, y: r.top + c.top, w: c.width, h: c.height }; });
}

async function play(key) {
  const g = GAMES[key];
  const s = await start('jogo-' + key, { profile: 'jogo-' + key, restore: 'ap-base', width: 915, height: 412, dsf: 2 });
  s.p.setDefaultTimeout(15000);
  await s.goto(); await s.wait(800);
  await s.settings({ 'preview.showMetrics': false });
  if (!(await s.p.getByText(g.proj, { exact: true }).count())) {
    await s.p.locator('input[type=file]').first().setInputFiles(path.join(WORK, 'zips', g.zip + '.zip')); await s.wait(6000);
    await s.p.evaluate(() => window.gameide.showProjects()); await s.wait(1200);
  }
  for (let k = 0; k < 6; k++) { await s.p.getByText(g.proj, { exact: true }).first().click().catch(() => {}); if (await s.p.getByText('Executar').first().waitFor({ timeout: 6000 }).then(() => true, () => false)) break; }
  await s.wait(1200);
  await (await s.b('Executar')).click();
  await s.wait(2500);
  // tela cheia do preview (fora da gravação)
  try { await (await s.b('Tela cheia')).click(); } catch { await (await s.b('Mais opções do jogo')).click(); await s.wait(500); await (await s.b('Tela cheia')).click(); }
  await s.wait(1500);
  const fr = s.p.frameLocator('iframe').first();
  await fr.locator('canvas').first().focus().catch(() => {});
  await s.rec(); await s.wait(500);
  s.mark('inicio');
  for (const step of g.seq) {
    const [k, ms] = step;
    if (k === 'stick') { await stick(s, step[1], step[2], step[3]); continue; }
    if (k === 'wait') { await s.wait(ms); continue; }
    s.mark('tecla:' + k, { kind: 'key' });
    await s.p.keyboard.down(k); await s.wait(ms); await s.p.keyboard.up(k); await s.wait(120);
  }
  if (g.after) { s.mark('momento'); await g.after(s); }
  s.mark('fim');
  await s.stop();
}

const which = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(GAMES);
for (const k of which) {
  console.log('jogo', k);
  try { await play(k); } catch (e) { console.log('ERRO', k, e.message.split('\n')[0]); }
}
