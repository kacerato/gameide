// Desenho de sprites no editor de pixel art, por traços (como uma pessoa faria).

export const STAR = [
  '................',
  '.......oo.......',
  '......oyyo......',
  '......oyyo......',
  '.....oyyyyo.....',
  'ooooooyccyoooooo',
  'oyyyyyyccyyyyyyo',
  '.oyyyyyyyyyyyyo.',
  '..oyyyyyyyyyyo..',
  '...oyyyyyyyyo...',
  '...oyyyyyyyyo...',
  '..oyyyyooyyyyo..',
  '..oyyyo..oyyyo..',
  '.oyyoo....ooyyo.',
  '.ooo........ooo.',
  '................',
];
export const STAR_COLORS = { o: '#f0783c', y: '#f7c548', c: '#fff3a8' };

export const BROTO = [
  '................',
  '...aaa....aaa...',
  '...aaaa..aaaa...',
  '....aaaaaaaa....',
  '.......aa.......',
  '..mmmmmmmmmmmm..',
  '.mmmmmmmmmmmmmm.',
  '.mmkkkkkkkkkkmm.',
  'mmkkkmmkkmmkkkmm',
  'mmkkkmmkkmmkkkmm',
  'mmkkkmmkkmmkkkmm',
  'ddmkkkkkkkkkkmdd',
  'ddmmmmmmmmmmmmdd',
  '..mmm......mmm..',
  '..ddd......ddd..',
  '................',
];
export const BROTO_COLORS = { m: '#5ef2be', k: '#1d1f2b', a: '#ffbb62', d: '#1eb190' };

/** geometria da imagem no canvas do editor: centro do canvas + zoom do rótulo "16×16 · 2200%" */
export async function geom(s) {
  return s.p.evaluate(() => {
    const onS = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.left + r.width / 2 > 0 && r.left + r.width / 2 < innerWidth; };
    const c = [...document.querySelectorAll('canvas.ak-view')].find(onS).getBoundingClientRect();
    const lab = [...document.querySelectorAll('*')].find((e) => e.childElementCount === 0 && /^\d+×\d+ · \d+%/.test(e.textContent || '') && onS(e));
    const m = lab.textContent.match(/^(\d+)×(\d+) · (\d+)%/);
    return { cx: c.left + c.width / 2, cy: c.top + c.height / 2, w: +m[1], h: +m[2], z: +m[3] / 100 };
  });
}
export const px = (g, i, j) => [g.cx + (i - g.w / 2 + 0.5) * g.z, g.cy + (j - g.h / 2 + 0.5) * g.z];

/** runs horizontais de um caractere */
function runs(rows, ch) {
  const out = [];
  rows.forEach((r, j) => { let i = 0; while (i < r.length) { if (r[i] === ch) { let k = i; while (k + 1 < r.length && r[k + 1] === ch) k++; out.push([i, k, j]); i = k + 1; } else i++; } });
  return out;
}

/** escolhe uma cor: da paleta se existir, senão pelo seletor de cor */
export async function pickColor(s, hex) {
  const open = await s.onScreen(s.p.locator('.ak-swatch')).then(() => true, () => false);
  if (!open) await s.tap(s.b('Cor e paleta'), { after: [300, 450] });
  const sw = await s.onScreen(s.p.locator(`.ak-swatch[title="${hex}" i]`)).catch(() => null);
  if (sw) await s.tap(sw, { after: [250, 400] });
  else {
    const inp = await s.onScreen(s.p.locator('input[type=color]'));
    await s.tap(inp, { after: [200, 300] });
    await inp.evaluate((el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }, hex);
    await s.wait(350);
    // guarda na paleta para usar de novo
    await s.tap(s.b('Adicionar'), { after: [250, 400] });
  }
  await s.tap(s.b('Cor e paleta'), { after: [250, 400] }); // fecha a paleta
}

/** desenha o sprite cor a cor, em traços horizontais */
export async function drawSprite(s, rows, colors, order, { ms = 160 } = {}) {
  for (const ch of order) {
    await pickColor(s, colors[ch]);
    const g = await geom(s);
    for (const [a, b, j] of runs(rows, ch)) {
      const p0 = px(g, a, j), p1 = px(g, b, j);
      if (a === b) await s.path([p0, p0], { ms: 60, label: 'pinta' });
      else await s.path([p0, ...Array.from({ length: 4 }, (_, k) => [p0[0] + (p1[0] - p0[0]) * (k + 1) / 4, p0[1]])], { ms: ms + (b - a) * 12, label: 'pinta' });
      await s.wait(70 + Math.random() * 90);
    }
    await s.wait(300);
  }
}
