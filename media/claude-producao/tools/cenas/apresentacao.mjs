// Cenas da apresentação longa. Cada parte é uma captura independente, partindo do perfil "ap-base"
// (projetos limpos: Plataforma, Shader, Física, Plataforma C#, e cópias importadas dos jogos).
// uso: node cenas/apresentacao.mjs [parte...]
import { start } from '../cap.mjs';
import { geom, px } from '../pixel.mjs';

const parts = {};
let cur = null;

async function session(name, proj, { settings, fresh = false, land = false } = {}) {
  const s = await start('ap-' + name, { profile: 'ap-' + name, restore: fresh ? null : 'ap-base', ...(land ? { width: 915, height: 412 } : {}) }); cur = s;
  s.p.setDefaultTimeout(12000);
  await s.goto(); await s.wait(1000);
  if (settings) await s.settings(settings);
  if (proj) await open(s, proj);
  return s;
}
async function open(s, proj) {
  for (let k = 0; k < 6; k++) {
    await s.p.getByText(proj, { exact: true }).first().click().catch(() => {});
    if (await s.p.getByText('Executar').first().waitFor({ timeout: 6000 }).then(() => true, () => false)) break;
  }
  await s.wait(1500);
}
/** abre um arquivo pela busca de comandos (como o usuário faria) */
async function openFile(s, query, pick) {
  await s.tap(s.b('Comandos'), { label: 'busca' });
  await s.pause(400, 600);
  await s.tap(s.p.locator('input[placeholder^="Buscar comandos"]'), { after: [150, 250] });
  await s.type(query, { label: 'busca-texto', min: 40, max: 90 });
  await s.pause(600, 900);
  if (pick) await s.tap(s.b(pick), { label: 'abre-arquivo' });
  else await s.key('Enter', 'abre-arquivo');
  await s.wait(2200);
}
async function tabCode(s, file) {
  await s.tap(s.b('Código'), { label: 'aba-codigo' });
  await s.pause(300, 500);
  if (file) { const t = await s.onScreen(s.p.locator('button').filter({ hasText: new RegExp('^' + file.replace(/\./g, '\\.') + '$') })).catch(() => null); if (t) await s.tap(t, { label: 'aba-' + file }); }
}

// ---------------------------------------------------------------- início e novo projeto
parts.inicio = async () => {
  const s = await session('inicio', null, { fresh: true });
  await s.rec(); await s.wait(900);
  s.mark('guia');
  await s.pause(1500, 1800);
  await s.tap(s.b('Solar2D'), { label: 'guia-solar' });
  await s.pause(1600, 1900);
  await s.tap(s.b('Pular'), { label: 'pular' });
  await s.wait(1200);
  s.mark('home');
  await s.drag([206, 700], [206, 330], { steps: 20, ms: 700, label: 'rola' });
  await s.wait(1400);
  await s.drag([206, 330], [206, 760], { steps: 20, ms: 700, label: 'rola' });
  await s.wait(800);
  s.mark('novo');
  await s.tap(s.b('Novo projeto'), { label: 'novo-projeto' });
  await s.pause(800, 1000);
  await s.tap(s.b('Jogos 2D em Lua'), { label: 'fw-love' });
  await s.pause(1400, 1700);
  s.mark('modelos');
  await s.tap(s.b('Gravidade, pulo'), { label: 'tpl-plataforma' });
  await s.pause(900, 1200);
  const nome = await s.onScreen(s.p.locator('input'));
  await s.tap(nome, { after: [150, 250] }); await s.p.keyboard.press('Control+A');
  await s.type('Saltitante', { label: 'nome' });
  await s.pause(500, 700);
  await s.tap(s.b('Criar'), { label: 'criar' });
  await s.wait(2500);
  s.mark('editor');
  await s.wait(1500);
  await s.stop();
};

// ---------------------------------------------------------------- editor
parts.editor = async () => {
  const s = await session('editor', 'Plataforma');
  await tabCode(s, 'main.lua');
  await s.cmCursor('function love.draw()'); await s.wait(400);
  await s.rec(); await s.wait(800);
  s.mark('abas');
  // teclado extra: símbolos
  s.mark('teclas');
  await s.cmCursor('function love.draw()', {}); await s.p.keyboard.press('End'); await s.p.keyboard.press('Enter');
  await s.typeCode('local brilho = love.graphics.newCa', { label: 'digita' });
  s.mark('autocompletar'); await s.wait(1400);
  // aceita a sugestão com Enter (como no teclado do celular)
  await s.key('Enter', 'aceita');
  await s.wait(900);
  await s.tap(s.b('('), { label: 'tecla-paren', after: [200, 300] }).catch(() => {});
  await s.typeCode('64, 64', { label: 'args' });
  await s.tap(s.b(')'), { label: 'tecla-paren2', after: [200, 300] }).catch(() => {});
  await s.wait(900);
  await s.key('Enter', 'nova-linha');
  await s.typeCode('love.graphics.setCanvas(brilho)', { label: 'usa' });
  await s.wait(700);
  s.mark('documentacao');
  const [dx, dy] = await s.cmAt('newCanvas');
  await s.longPress([dx, dy], 750, { label: 'segura-palavra' });
  await s.wait(3800);
  await s.tap([330, 150], { label: 'fecha-doc', mouse: true });
  await s.cmCursor('love.graphics.setCanvas(brilho)'); await s.wait(300);
  s.mark('diagnostico');
  await s.key('Enter', 'nova-linha');
  await s.typeCode('local erro = )', { label: 'erro' });
  await s.cmCenter('local erro = )');
  await s.p.waitForSelector('.cm-lintRange', { timeout: 25000 }).catch(() => {});
  await s.wait(2200);
  await s.tap(s.b('Mais'), { label: 'mais' });
  await s.pause(500, 700);
  await s.tap(s.b('Problemas'), { label: 'problemas' });
  await s.wait(1200);
  await s.tap(s.b('Analisar projeto'), { label: 'analisar' }).catch(() => {});
  await s.wait(2600);
  s.mark('corrige');
  await tabCode(s, 'main.lua');
  await s.cmSelect('\n  local erro = )'); await s.wait(300);
  await s.key('Backspace', 'apaga-erro');
  await s.wait(1200);
  s.mark('renomear');
  const [rx, ry] = await s.cmAt('brilho');
  await s.tap([rx, ry], { label: 'toca-variavel', mouse: true });
  await s.cmCursor('brilho', { before: true }); await s.p.keyboard.press('ArrowRight');
  await s.tap(s.b('Renomear'), { label: 'renomear' });
  await s.pause(600, 800);
  await s.p.keyboard.press('Control+A');
  await s.type('luz', { label: 'novo-nome' });
  await s.key('Enter', 'confirma');
  await s.wait(1800);
  s.mark('refatorar');
  await s.cmSelect('love.graphics.setCanvas(luz)'); await s.wait(500);
  await s.tap(s.b('Refatorar'), { label: 'refatorar' });
  await s.wait(2800);
  await s.key('Escape', 'fecha');
  await s.wait(600);
  await s.stop();
};

// ---------------------------------------------------------------- explorador
parts.explorador = async () => {
  const s = await session('explorador', 'Vale do Orvalho');
  await s.rec(); await s.wait(700);
  s.mark('gaveta');
  await s.tap(s.b('Arquivos'), { label: 'abre-gaveta' });
  await s.wait(1200);
  await s.tap(s.b('src'), { label: 'pasta-src' });
  await s.wait(1000);
  s.mark('segura');
  const f = await s.onScreen(s.p.locator('button').filter({ hasText: /^app\.lua$/ }));
  await s.longPress(f, 700, { label: 'segura-arquivo' });
  await s.wait(2400);
  try { await s.tap(s.b('Fechar'), { label: 'fecha' }); } catch { await s.key('Escape', 'fecha'); await s.wait(300); if (await s.b('Renomear').then(() => true, () => false)) await s.tap([206, 60], { label: 'fecha', mouse: true }); }
  await s.wait(600);
  s.mark('abre');
  await s.tap(f, { label: 'abre-arquivo' });
  await s.wait(1800);
  await s.stop();
};

// ---------------------------------------------------------------- preview
parts.preview = async () => {
  const s = await session('preview', 'Plataforma', { settings: { 'preview.showMetrics': false } });
  await s.rec(); await s.wait(600);
  s.mark('executa');
  await s.tap(s.b('Executar'), { label: 'executar' });
  await s.wait(2600);
  const box = async () => (await (await s.onScreen(s.p.locator('iframe'))).boundingBox());
  s.mark('joga');
  let b = await box();
  // toque nos botões do template (esquerda/direita/pulo)
  await s.tap([b.x + b.width * 0.92, b.y + b.height * 0.87], { label: 'pulo', hold: 180 });
  await s.wait(700);
  s.mark('resolucao');
  await s.tap(s.b('Resolução'), { label: 'resolucao' });
  await s.wait(1600);
  const opt = await s.onScreen(s.p.locator('.pick-item, button').filter({ hasText: /Pixel|Galaxy|iPhone|720/ })).catch(() => null);
  if (opt) await s.tap(opt, { label: 'escolhe-aparelho' }); else await s.key('Escape');
  await s.wait(1800);
  s.mark('girar');
  await s.tap(s.b('Girar orientação'), { label: 'girar' });
  await s.wait(2200);
  await s.tap(s.b('Girar orientação'), { label: 'girar2' });
  await s.wait(1500);
  s.mark('gamepad');
  await s.tap(s.b('Mais opções do jogo'), { label: 'opcoes' });
  await s.pause(600, 800);
  await s.tap(s.b('Gamepad virtual'), { label: 'gamepad' });
  await s.wait(2200);
  s.mark('metricas');
  await s.tap(s.b('Mais opções do jogo'), { label: 'opcoes' });
  await s.pause(600, 800);
  await s.tap(s.b('Métricas'), { label: 'metricas' });
  await s.wait(2600);
  s.mark('tela-cheia');
  await s.tap(s.b('Mais opções do jogo'), { label: 'opcoes' });
  await s.pause(600, 800);
  await s.tap(s.b('Tela cheia'), { label: 'tela-cheia' });
  await s.wait(3000);
  await s.key('Escape', 'sai-tela-cheia');
  await s.wait(1200);
  s.mark('hot-reload');
  await tabCode(s, 'main.lua');
  await s.wait(400);
  const target = (await s.cmGet()).match(/setColor\([^)]*\)/)?.[0];
  if (target) {
    try {
      await s.cmCenter(target); const [hx, hy] = await s.cmAt(target);
      await s.tap([hx, hy], { label: 'toca-cor', mouse: true }); await s.cmSelect(target);
      await s.typeCode('setColor(1, 0.73, 0.38)', { label: 'muda-cor' });
    } catch (e) { console.log('hot-reload falhou:', e.message); }
  }
  await s.wait(700);
  await s.tap(s.b('Jogo'), { label: 'aba-jogo' });
  await s.wait(3000);
  await s.stop();
};

async function openAsset(s, query, pick) {
  await s.tap(s.b('Comandos'), { label: 'busca' });
  await s.pause(400, 600);
  await s.tap(s.p.locator('input[placeholder^="Buscar comandos"]'), { after: [150, 250] });
  await s.type(query, { label: 'busca-texto', min: 40, max: 90 });
  await s.pause(700, 900);
  await s.tap(s.b(pick), { label: 'abre-arquivo' });
  await s.wait(2500);
}
async function painel(s, nome) {
  await s.tap(s.b('Mais'), { label: 'mais' });
  await s.pause(600, 800);
  await s.tap(s.b(nome), { label: 'painel-' + nome });
  await s.wait(1600);
}
/** pinça (dois dedos) para ampliar em torno de (cx, cy) */
async function pinch(s, cx, cy, from = 40, to = 150, ms = 700) {
  s.mark('pinca', { kind: 'drag' });
  const n = 16;
  await s.p.evaluate(([x, y]) => window.__gv?.show(x, y), [cx, cy]);
  await s.touch('touchStart', [{ x: cx - from, y: cy, id: 1 }, { x: cx + from, y: cy, id: 2 }]);
  for (let i = 1; i <= n; i++) { const d = from + (to - from) * i / n; await s.touch('touchMove', [{ x: cx - d, y: cy, id: 1 }, { x: cx + d, y: cy, id: 2 }]); await s.wait(ms / n); }
  await s.touch('touchEnd', []);
  await s.p.evaluate(() => window.__gv?.hide());
  await s.wait(500);
}

parts.cena = async () => {
  const s = await session('cena', 'Coroa de Ferrugem');
  await s.rec(); await s.wait(600);
  s.mark('abre');
  await openAsset(s, 'sala02.scene', 'rooms/sala02.scene.json');
  s.mark('zoom');
  await pinch(s, 120, 320, 30, 120);
  await s.wait(1200);
  s.mark('seleciona');
  const coin = await s.p.evaluate(() => { const c = [...document.querySelectorAll('canvas')].find((e) => { const r = e.getBoundingClientRect(); return r.width > 300 && r.top < 300 && r.left + r.width / 2 > 0 && r.left + r.width / 2 < innerWidth; }); const r = c.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await s.tap([coin[0], coin[1]], { label: 'toca-objeto' });
  await s.wait(1200);
  await s.drag([coin[0], coin[1]], [coin[0] + 70, coin[1] - 40], { label: 'arrasta-objeto', ms: 900, mouse: true });
  await s.wait(1000);
  s.mark('inspetor');
  await s.tap(s.b('Inspetor'), { label: 'inspetor' });
  await s.wait(2200);
  s.mark('adiciona');
  await s.tap(s.b('Adicionar objeto'), { label: 'adiciona' });
  await s.wait(2200);
  await s.key('Escape', 'fecha');
  await s.wait(800);
  await s.tap(s.b('Hierarquia'), { label: 'hierarquia' });
  await s.wait(1500);
  await s.stop();
};

parts.pixel = async () => {
  const s = await session('pixel', 'Vale do Orvalho');
  await s.rec(); await s.wait(600);
  s.mark('abre');
  await openAsset(s, 'regar.pixel', 'assets/regar.pixel.json');
  await s.wait(800);
  s.mark('ferramentas');
  for (const t of ['Balde (G)', 'Retângulo (R)', 'Círculo (C)', 'Lápis (B)']) { await s.tap(s.b(t), { label: 'ferramenta', after: [350, 500] }); }
  s.mark('simetria');
  await s.tap(s.b('Simetria X'), { label: 'simetria' });
  await s.tap(s.b('Cor e paleta'), { label: 'paleta' });
  await s.wait(900);
  const sws = await s.p.locator('.ak-swatch').all();
  let pick = null;
  for (const l of sws) { const t = (await l.getAttribute('title')) || ''; const b = await l.boundingBox(); if (!b || b.x < 0 || b.x > 400) continue; const n = parseInt(t.slice(1), 16); const lum = ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11; if (lum > 170) { pick = l; break; } }
  if (pick) await s.tap(pick, { label: 'cor' });
  await s.tap(s.b('Cor e paleta'), { label: 'paleta-fecha' });
  const g = await geom(s);
  const P = (i, j) => px(g, i, j);
  await s.path([P(1, 1), P(1, 1)], { ms: 120, label: 'pinta' }); await s.wait(250);
  await s.path([P(2, 0), P(2, 0)], { ms: 120, label: 'pinta' }); await s.wait(250);
  await s.path([P(0, 2), P(0, 2)], { ms: 120, label: 'pinta' }); await s.wait(250);
  await s.path([P(1, 3), P(2, 3)], { ms: 300, label: 'pinta' });
  await s.wait(1500);
  await s.tap(s.b('Simetria X'), { label: 'simetria-off' });
  s.mark('camadas');
  await s.tap(s.b('Camadas'), { label: 'camadas' });
  await s.wait(1800);
  await s.tap(s.b('Camadas'), { label: 'camadas-fecha' });
  await s.tap(s.b('Frames e animação'), { label: 'frames' });
  await s.wait(2200);
  await s.stop();
};

parts.atlas = async () => {
  const s = await session('atlas', 'Ecos de Sumirê');
  await s.rec(); await s.wait(600);
  s.mark('abre');
  await openAsset(s, 'sumire.atlas', 'assets/sumire.atlas.json');
  for (let k = 0; k < 2; k++) await s.tap(s.b('Aumentar zoom'), { label: 'zoom', after: [400, 600] }).catch(() => {});
  await s.wait(800);
  s.mark('fatiar');
  await s.tap(s.b('Fatiar'), { label: 'fatiar' });
  await s.wait(2500);
  await s.tap(s.b('Frames (168)'), { label: 'frames' }).catch(() => {});
  await s.wait(1200);
  s.mark('anim');
  await openAsset(s, 'sumire.anim', 'assets/sumire.anim.json');
  await s.wait(1500);
  for (const c of ['andar_sul', 'golpe_sul', 'esquiva_sul']) { await s.tap(s.b(c), { label: 'clipe-' + c }); await s.wait(1700); }
  s.mark('fps');
  const fps = await s.field('FPS');
  await s.tap(fps, { label: 'fps', after: [200, 300] }); await s.p.keyboard.press('Control+A'); await s.type('12', { label: 'fps-12' }); await s.p.keyboard.press('Enter');
  await s.wait(2200);
  await s.stop();
};

parts.tilemap = async () => {
  const s = await session('tilemap', 'Ecos de Sumirê');
  await s.rec(); await s.wait(600);
  s.mark('abre');
  await openAsset(s, 'maps/vila.tilemap', 'maps/vila.tilemap.json');
  s.mark('zoom');
  await pinch(s, 110, 300, 25, 100);
  await s.wait(1000);
  s.mark('terreno');
  await s.tap(s.b('Terreno'), { label: 'aba-terreno' });
  await s.wait(900);
  await s.tap(s.onScreen(s.p.locator('button').filter({ hasText: /^\s*Terra\s*\d+\s*$/ })), { label: 'terra' });
  await s.wait(700);
  s.mark('pinta');
  const c = await s.p.evaluate(() => { const e = [...document.querySelectorAll('canvas')].find((x) => { const r = x.getBoundingClientRect(); return r.width > 300 && r.top < 300 && r.left + r.width / 2 > 0 && r.left + r.width / 2 < innerWidth; }); const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
  await s.shot('tm-antes');
  const yy = c[1] + c[3] * 0.5;
  await s.path([[c[0] + c[2] * 0.15, yy], [c[0] + c[2] * 0.3, yy], [c[0] + c[2] * 0.45, yy], [c[0] + c[2] * 0.45, yy + 40], [c[0] + c[2] * 0.6, yy + 40]], { ms: 2400, label: 'pinta-terra' });
  await s.wait(1800);
  s.mark('camadas');
  await s.tap(s.b('Camadas'), { label: 'camadas' });
  await s.wait(2000);
  await s.tap(s.b('Objeto'), { label: 'objeto' });
  await s.wait(1800);
  await s.stop();
};

parts.particulas = async () => {
  const s = await session('particulas', 'Vale do Orvalho');
  await s.rec(); await s.wait(600);
  s.mark('abre');
  await openAsset(s, 'vaga_lumes', 'assets/particulas/vaga_lumes.particles.json');
  await s.wait(1500);
  s.mark('presets');
  for (const p of ['Fogo', 'Fumaça', 'Chuva']) { await s.tap(s.b(p), { label: 'preset-' + p }); await s.wait(1700); }
  s.mark('emissor');
  const c = await s.p.evaluate(() => { const e = [...document.querySelectorAll('canvas')].find((x) => { const r = x.getBoundingClientRect(); return r.width > 300 && r.top < 300 && r.left + r.width / 2 > 0 && r.left + r.width / 2 < innerWidth; }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await s.tap(s.b('Fogo'), { label: 'preset-fogo' }); await s.wait(1200);
  await s.drag([c[0], c[1] + 30], [c[0] - 90, c[1] + 10], { ms: 900, label: 'move-emissor', mouse: true });
  await s.drag([c[0] - 90, c[1] + 10], [c[0] + 80, c[1] + 20], { ms: 1100, label: 'move-emissor', mouse: true });
  await s.wait(1200);
  s.mark('ajusta');
  const taxa = await s.field('Taxa (/s)');
  await s.tap(taxa, { label: 'taxa', after: [200, 300] }); await s.p.keyboard.press('Control+A'); await s.type('200'); await s.p.keyboard.press('Enter');
  await s.wait(2200);
  await s.stop();
};

parts.fontes = async () => {
  const s = await session('fontes', 'Plataforma');
  await s.rec(); await s.wait(600);
  s.mark('importa');
  await s.tap(s.b('Assets'), { label: 'assets' });
  await s.pause(500, 700);
  const fcP = s.p.waitForEvent('filechooser', { timeout: 15000 });
  await s.tap(s.b('Importar'), { label: 'importar' });
  const fc = await fcP; await s.wait(600);
  await fc.setFiles('C:/Users/donod/Downloads/ide/node_modules/@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-700-normal.woff');
  await s.wait(900);
  await s.tap(s.b('OK'), { label: 'ok' });
  await s.wait(1800);
  await s.tap([112, 205], { label: 'cartao-fonte' });
  await s.wait(1200);
  await s.tap(s.b('Abrir'), { label: 'abrir' });
  await s.wait(2200);
  s.mark('amostra');
  const ex = await s.onScreen(s.p.locator('input[value^="O rápido"]'));
  await s.tap(ex, { label: 'texto', after: [200, 300] }); await s.p.keyboard.press('Control+A');
  await s.type('Chuva de Estrelas: 42 pontos!', { label: 'texto-amostra' }); await s.p.keyboard.press('Enter');
  await s.wait(1800);
  s.mark('bitmap');
  await s.drag([206, 700], [206, 380], { ms: 700, label: 'rola' });
  await s.wait(800);
  await s.tap(s.p.locator('button').filter({ hasText: /^\s*Gerar/ }).last(), { label: 'gerar' });
  await s.wait(3000);
  await s.stop();
};

parts.audio = async () => {
  const s = await session('audio', 'Plataforma');
  await s.rec(); await s.wait(600);
  s.mark('abre');
  await s.tap(s.b('Assets'), { label: 'assets' });
  await s.pause(500, 700);
  await s.tap(s.b('Novo'), { label: 'novo' });
  await s.pause(600, 800);
  await s.tap(s.b('explosao.sfx.json'), { label: 'tipo' });
  await s.pause(500, 700);
  await s.tap(s.b('OK'), { label: 'ok' });
  await s.wait(1800);
  s.mark('presets');
  for (const p of ['Pulo', 'Moeda', 'Laser', 'Power-up']) { await s.tap(s.b(p), { label: 'preset-' + p }); await s.wait(700); await s.tap(s.b('Tocar'), { label: 'tocar' }).catch(() => {}); await s.wait(1000); }
  s.mark('onda');
  const sel = await s.field('Forma de onda', 'select');
  await s.tap(sel, { label: 'forma-onda', after: [200, 300] }); await sel.selectOption({ label: 'Dente de serra' }).catch(() => {});
  await s.wait(1200);
  const hz = await s.field('Inicial (Hz)');
  await s.tap(hz, { label: 'tom', after: [200, 300] }); await s.p.keyboard.press('Control+A'); await s.type('660'); await s.p.keyboard.press('Enter');
  await s.wait(800);
  await s.tap(s.b('Tocar'), { label: 'tocar' }).catch(() => {});
  await s.wait(1500);
  await s.stop();
};

parts.shaders = async () => {
  const s = await session('shaders', 'Shader');
  await s.rec(); await s.wait(600);
  s.mark('abre');
  await openAsset(s, 'wave.glsl', 'wave.glsl');
  await s.wait(2500);
  s.mark('edita');
  for (const [from, to] of [['0.01', '0.04'], ['20.0', '8.0'], ['0.8 + 0.4 * glow', '0.6 + 0.9 * glow']]) {
    await s.cmSelect(from); await s.wait(300);
    const [x, y] = await s.cmAt(from);
    await s.tap([x, y], { label: 'toca', mouse: true }); await s.cmSelect(from);
    await s.wait(300);
    await s.typeCode(to, { label: 'muda', min: 90, max: 160 });
    await s.wait(2200);
  }
  s.mark('uniforms');
  await s.tap(s.b('Uniforms'), { label: 'uniforms' }).catch(() => {});
  await s.wait(2500);
  await s.stop();
};

parts.depurador = async () => {
  const s = await session('depurador', 'Plataforma', { settings: { 'preview.showMetrics': false } });
  await tabCode(s, 'main.lua');
  const txt = await s.cmGet();
  const line = txt.split('\n').findIndex((l) => /function love\.update/.test(l)) + 2;
  const target = txt.split('\n')[line - 1].trim();
  await s.cmCenter(target); await s.wait(400);
  await s.rec(); await s.wait(600);
  s.mark('breakpoint');
  const [, ly] = await s.cmAt(target);
  const gut = await (await s.onScreen(s.p.locator('.cm-bp-gutter'))).boundingBox();
  await s.tap([gut.x + gut.width / 2, ly], { label: 'margem', mouse: true });
  await s.wait(1200);
  s.mark('roda');
  await s.tap(s.b('Executar'), { label: 'executar' });
  await s.wait(3500);
  s.mark('pausado');
  await s.tap(s.b('Depurar'), { label: 'aba-depurar' });
  await s.wait(2500);
  s.mark('passo');
  for (let k = 0; k < 3; k++) { await s.tap(s.b('Passar por cima'), { label: 'passo' }).catch(() => {}); await s.wait(1100); }
  await s.wait(1200);
  s.mark('continua');
  await tabCode(s, 'main.lua');
  await s.tap([gut.x + gut.width / 2, (await s.cmAt(target))[1]], { label: 'remove', mouse: true });
  await s.tap(s.b('Depurar'), { label: 'aba-depurar' });
  await s.tap(s.b('Continuar'), { label: 'continuar' }).catch(() => {});
  await s.wait(1500);
  await s.stop();
};

parts.profiler = async () => {
  const s = await session('profiler', 'Vale do Orvalho', { settings: { 'preview.showMetrics': false } });
  await s.rec(); await s.wait(600);
  s.mark('abre');
  await painel(s, 'Profiler');
  await s.tap(s.b('Executar e medir'), { label: 'medir' });
  await s.wait(9000);
  await painel(s, 'Profiler').catch(() => {});
  await s.wait(3000);
  s.mark('problemas');
  await painel(s, 'Problemas');
  await s.tap(s.b('Analisar projeto'), { label: 'analisar' }).catch(() => {});
  await s.wait(3000);
  await s.stop();
};

parts.git = async () => {
  const s = await session('git', 'Plataforma');
  await s.rec(); await s.wait(600);
  s.mark('abre');
  await painel(s, 'Git');
  await s.tap(s.b('Inicializar repositório'), { label: 'init' });
  await s.wait(2500);
  s.mark('alteracoes');
  await s.wait(1500);
  await s.tap(s.b('Todos'), { label: 'todos' }).catch(() => {});
  await s.wait(1200);
  const msg = await s.onScreen(s.p.locator('textarea, input[placeholder^="Mensagem"]')).catch(() => null);
  if (msg) { await s.tap(msg, { label: 'mensagem', after: [200, 300] }); await s.type('Primeira versão do Saltitante', { label: 'msg' }); }
  await s.wait(700);
  s.mark('commit');
  await s.tap(s.b('Commit'), { label: 'commit' });
  await s.wait(1200);
  for (const v of ['Broto', 'broto@gameide.dev']) {
    const dlg = await s.p.getByText(/Seu (nome|e-mail|email)/).first().isVisible().catch(() => false);
    if (!dlg) break;
    await s.type(v, { label: 'autor' }); await s.tap(s.b('OK'), { label: 'ok' }); await s.wait(1000);
  }
  await s.wait(1500);
  await s.tap(s.b('Histórico'), { label: 'historico' });
  await s.wait(2500);
  await s.stop();
};

parts.comunidade = async () => {
  const s = await session('comunidade', 'Plataforma');
  await s.rec(); await s.wait(600);
  s.mark('abre');
  await painel(s, 'Comunidade');
  await s.wait(1200);
  await s.drag([206, 700], [206, 330], { ms: 800, label: 'rola' });
  await s.wait(1000);
  const inst = await s.onScreen(s.p.locator('button').filter({ hasText: /^Instalar$/ })).catch(() => null);
  if (inst) { await s.tap(inst, { label: 'instalar' }); await s.wait(1500); const conf = await s.onScreen(s.p.locator('button').filter({ hasText: /^(Instalar|Confirmar|OK)$/ })).catch(() => null); if (conf) await s.tap(conf, { label: 'confirma' }); await s.wait(2000); }
  await s.tap(s.b('Templates'), { label: 'templates' }).catch(() => {});
  await s.wait(1800);
  s.mark('extensoes');
  await painel(s, 'Extensões');
  await s.wait(1500);
  await s.drag([206, 700], [206, 300], { ms: 800, label: 'rola' });
  await s.wait(1800);
  await s.stop();
};

parts.build = async () => {
  const s = await session('build', 'Plataforma');
  await s.rec(); await s.wait(600);
  s.mark('abre');
  await painel(s, 'Build');
  await s.wait(1500);
  s.mark('love');
  await s.tap(s.b('Arquivo .love'), { label: 'alvo-love' });
  await s.wait(1500);
  await s.tap(s.b('Gerar build'), { label: 'gerar' });
  await s.wait(4000);
  await s.stop();
};

parts.temas = async () => {
  const s = await session('temas', 'Plataforma');
  await s.rec(); await s.wait(600);
  s.mark('abre');
  await painel(s, 'Configurações');
  await s.wait(1200);
  s.mark('claro');
  await s.tap(s.b('Usar tema claro'), { label: 'tema-claro' });
  await s.wait(2000);
  await s.drag([206, 750], [206, 380], { ms: 800, label: 'rola' });
  await s.wait(1800);
  await s.tap(s.b('Código'), { label: 'codigo' });
  await s.wait(2600);
  s.mark('escuro');
  await painel(s, 'Configurações');
  await s.tap(s.b('Usar tema escuro'), { label: 'tema-escuro' });
  await s.wait(2200);
  await s.stop();
};

parts.motores = async () => {
  const s = await session('motores', 'Física', { settings: { 'preview.showMetrics': false } });
  await s.rec(); await s.wait(600);
  s.mark('solar');
  await s.tap(s.b('Executar'), { label: 'executar' });
  await s.wait(3000);
  const b = await (await s.onScreen(s.p.locator('iframe'))).boundingBox();
  for (let k = 0; k < 3; k++) { await s.tap([b.x + b.width * (0.3 + k * 0.2), b.y + b.height * 0.3], { label: 'toque' }); await s.wait(900); }
  await s.wait(1500);
  s.mark('mono');
  await s.tap(s.b('Todos os projetos'), { label: 'projetos' });
  await s.wait(1500);
  await s.tap(s.p.getByText('Plataforma C#', { exact: true }).first(), { label: 'abre-mono' });
  await s.wait(2500);
  await s.tap(s.b('Executar'), { label: 'executar' });
  await s.wait(6000);
  await s.stop();
};

const which = process.argv.slice(2);
for (const [k, fn] of Object.entries(parts)) if (!which.length || which.includes(k)) {
  console.log('parte', k);
  try { await fn(); } catch (e) { console.log('ERRO', k, e.message.split('\n').slice(0, 3).join(' | ')); await cur?.p.screenshot({ path: `../build/explore/erro-${k}.png`, scale: 'css' }).catch(() => {}); await cur?.ctx.close().catch(() => {}); }
}
