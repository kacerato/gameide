const B = async (t) => {
  const c = await p.locator(`button:has-text("${t}"), [role=button]:has-text("${t}"), [aria-label="${t}"], [title="${t}"], [role=tab]:has-text("${t}")`).all();
  const vw = p.viewportSize(); let best = null, bestScore = -1;
  for (const l of c) { const b = await l.boundingBox().catch(() => null); if (!b || b.width < 2 || b.x + b.width / 2 < 0 || b.x + b.width / 2 > vw.width) continue;
    const txt = ((await l.getAttribute('aria-label')) || (await l.innerText().catch(() => '')) || '').trim();
    const sc = txt === t ? 2 : txt.toLowerCase().startsWith(t.toLowerCase()) ? 1 : 0; if (sc >= bestScore) { best = l; bestScore = sc; } }
  if (!best) throw new Error("não achei " + t); await best.scrollIntoViewIfNeeded().catch(() => {}); return best;
};
const S = async (n) => { await p.waitForTimeout(700); await p.screenshot({ path: '../build/explore/' + n + '.png', scale: 'css' }); };
const T = async () => p.evaluate(() => [...document.querySelectorAll('.sheet, [role=dialog]')].map(e => e.innerText).join('\n---\n') || document.querySelector('main, #app, body').innerText.slice(0, 1200));
