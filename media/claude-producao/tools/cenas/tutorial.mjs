// Tutorial "Chuva de Estrelas": cada parte vira uma captura (mesmo perfil, sequência contínua).
// uso: node cenas/tutorial.mjs [parte...]   (sem argumentos: todas)
import { start } from '../cap.mjs';
import { STAR, STAR_COLORS, BROTO, BROTO_COLORS, drawSprite } from '../pixel.mjs';
import { CODE } from './tutorial-codigo.mjs';

const PROFILE = 'tutorial';
const parts = {};
let cur = null;

const ORDER = ['novo', 'pixel', 'codigo', 'jogar', 'particulas', 'som', 'fonte', 'depurar', 'build'];
async function session(name, first = false) {
  const prev = ORDER[ORDER.indexOf(name) - 1];
  const s = await start('tut-' + name, { profile: PROFILE, freshProfile: first, restore: first ? null : 'tutorial@' + prev, snapshot: 'tutorial@' + name }); cur = s;
  await s.goto();
  await s.wait(1000);
  // métricas do preview desligadas no tutorial (visual limpo); a apresentação mostra o recurso
  if (!first) await s.settings({ 'preview.showMetrics': false });
  return s;
}
async function openProject(s) {
  for (let k = 0; k < 5; k++) {
    await s.p.getByText('Chuva de Estrelas', { exact: true }).first().click().catch(() => {});
    if (await s.p.getByText('Executar').first().waitFor({ timeout: 5000 }).then(() => true, () => false)) break;
  }
  await s.wait(1500);
}

parts.novo = async () => {
  const s = await session('novo', true);
  await s.rec(); await s.wait(600);
  s.mark('onboarding');
  await s.pause(900, 1200);
  await s.tap(s.b('LÖVE'), { label: 'escolhe-love' });
  for (let i = 0; i < 2; i++) { await s.pause(1500, 1900); await s.tap(s.b("Próximo"), { label: 'proximo' }); }
  await s.pause(1500, 1900);
  await s.tap(s.b('Escolher template'), { label: 'escolher-template' });
  await s.pause(800, 1100);
  await s.tap(s.b('main.lua e conf.lua'), { label: 'template-vazio' });
  await s.pause();
  const nome = s.p.locator('input:visible').first();
  await s.tap(nome, { after: [200, 300] });
  await s.p.keyboard.press('Control+A');
  await s.type('Chuva de Estrelas', { label: 'nome' });
  await s.pause(500, 700);
  const sel = s.p.locator('select:visible').first();
  await s.tap(sel, { after: [200, 300] });
  await sel.selectOption({ label: 'Retrato' }); s.mark('retrato');
  await s.pause(500, 800);
  const [lw, lh] = [s.p.locator('input:visible').nth(1), s.p.locator('input:visible').nth(2)];
  await s.tap(lw, { after: [150, 250] }); await s.p.keyboard.press('Control+A'); await s.type('360', { label: 'largura' });
  await s.tap(lh, { after: [150, 250] }); await s.p.keyboard.press('Control+A'); await s.type('640', { label: 'altura' });
  await s.pause(700, 900);
  await s.tap(s.b('Criar'), { label: 'criar' });
  await s.wait(2600);
  s.mark('editor');
  await s.wait(1500);
  await s.stop();
};

async function newPixel(s, file) {
  await s.tap(s.b('Assets'), { label: 'aba-assets' });
  await s.pause(500, 700);
  await s.tap(s.b('Novo'), { label: 'novo-asset' });
  await s.pause(600, 800);
  await s.tap(s.b('icone.pixel.json'), { label: 'pixel-16' });
  await s.pause(400, 600);
  await s.p.keyboard.press('Control+A');
  await s.type(file, { label: 'nome-arquivo', min: 35, max: 80 });
  await s.pause(300, 500);
  await s.tap(s.b('OK'), { label: 'ok' });
  await s.wait(1500);
}
async function exportPng(s) {
  await s.tap(s.b('Mais ações'), { label: 'mais-acoes' });
  await s.pause(600, 900);
  await s.tap(s.b('Exportar PNG'), { label: 'exportar-png' });
  await s.wait(1300);
}

parts.pixel = async () => {
  const s = await session('pixel');
  await openProject(s);
  await s.rec(); await s.wait(500);
  await newPixel(s, 'assets/broto.pixel.json');
  s.mark('desenho-broto');
  await drawSprite(s, BROTO, BROTO_COLORS, ['m', 'k', 'a', 'd']);
  s.mark('broto-pronto'); await s.wait(1200);
  await exportPng(s);
  s.mark('estrela');
  await newPixel(s, 'assets/estrela.pixel.json');
  await drawSprite(s, STAR, STAR_COLORS, ['y', 'o', 'c']);
  s.mark('estrela-pronta'); await s.wait(1200);
  await exportPng(s);
  await s.wait(800);
  await s.stop();
};

async function tabCode(s, file = 'main.lua') {
  await s.tap(s.b('Código'), { label: 'aba-codigo' });
  await s.pause(400, 600);
  const tab = s.p.locator('.tab, [role=tab], button').filter({ hasText: new RegExp('^' + file.replace('.', '\\.') + '$') }).first();
  if (await tab.count()) await s.tap(tab, { label: 'aba-' + file });
}
/** insere `text` logo depois de `anchor` (na linha seguinte), digitando */
async function insertAfter(s, anchor, text, opts = {}) {
  await s.cmCursor(anchor, opts);
  await s.wait(500);
  // o "toque" que posiciona o cursor
  const [x, y] = await s.cmAt(anchor, opts.nth ?? 0);
  await s.tap([Math.min(x + 120, 395), y], { label: 'cursor', after: [150, 250], mouse: true });
  await s.cmCursor(anchor, opts);
  await s.typeCode(text, opts);
  await s.pause(500, 800);
}

parts.codigo = async () => {
  const s = await session('codigo');
  await openProject(s);
  await tabCode(s);
  await s.rec(); await s.wait(800);
  s.mark('apaga-exemplo');
  const [ex, ey] = await s.cmAt('love.load');
  await s.tap([ex, ey], { mouse: true, label: 'toca-editor' });
  await s.key('Control+A', 'seleciona-tudo'); await s.wait(600);
  await s.key('Backspace', 'apaga'); await s.wait(900);
  s.mark('digita-base');
  const base = CODE.base;
  const i1 = base.indexOf('love.graphics.newIm') + 'love.graphics.newIm'.length;
  await s.typeCode(base.slice(0, i1), { label: 'digita-1' });
  s.mark('autocompletar'); await s.wait(1800);
  await s.typeCode(base.slice(i1), { label: 'digita-2' });
  await s.wait(800);
  s.mark('documentacao');
  const [dx, dy] = await s.cmAt('newImage');
  await s.longPress([dx, dy], 750, { label: 'segura-palavra', mouse: false });
  await s.wait(3200);
  await s.tap([300, 140], { label: 'fecha-doc', mouse: true });
  await s.wait(800);
  await s.stop();
};

parts.jogar = async () => {
  const s = await session('jogar');
  await openProject(s);
  await tabCode(s);
  await s.rec(); await s.wait(600);
  s.mark('executa');
  await s.tap(s.b('Executar'), { label: 'executar' });
  await s.wait(2500);
  s.mark('move-broto');
  const box = await s.p.locator('iframe').first().boundingBox();
  const gy = box.y + box.height * (560 / 640);
  await s.path([[box.x + box.width * 0.5, gy], [box.x + box.width * 0.2, gy], [box.x + box.width * 0.8, gy + 2], [box.x + box.width * 0.45, gy]], { ms: 3200, mouse: false, label: 'arrasta' });
  await s.wait(1000);
  s.mark('volta-codigo');
  await s.tap(s.b('Parar'), { label: 'parar' });
  await s.wait(600);
  await tabCode(s);
  await s.wait(500);
  s.mark('vars'); await insertAfter(s, 'local x, y = 180, 560', CODE.vars);
  s.mark('fonte'); await insertAfter(s, 'estrela = love.graphics.newImage("assets/estrela.png")', CODE.fonte);
  s.mark('update'); await insertAfter(s, 'function love.update(dt)', CODE.update);
  s.mark('draw'); await insertAfter(s, 'love.graphics.draw(broto, x, y, 0, 4, 4, 8, 8)', CODE.draw);
  await s.wait(800);
  s.mark('joga');
  await s.tap(s.b('Executar'), { label: 'executar' });
  await s.wait(2200);
  for (let k = 0; k < 4; k++) {
    await s.path([[box.x + box.width * 0.5, gy], [box.x + box.width * 0.15, gy], [box.x + box.width * 0.85, gy + 2], [box.x + box.width * 0.5, gy]], { ms: 2600, mouse: false, label: 'arrasta' });
    await s.wait(300);
  }
  s.mark('hot-reload');
  await tabCode(s);
  await s.cmSelect('0.7'); await s.wait(400);
  const [hx, hy] = await s.cmAt('0.7');
  await s.tap([hx, hy], { label: 'toca-numero', mouse: true }); await s.cmSelect('0.7');
  await s.wait(400);
  await s.typeCode('0.3', { label: 'muda-intervalo' });
  await s.wait(900);
  await s.tap(s.b('Jogo'), { label: 'aba-jogo' });
  await s.wait(1200);
  for (let k = 0; k < 3; k++) {
    await s.path([[box.x + box.width * 0.5, gy], [box.x + box.width * 0.15, gy], [box.x + box.width * 0.85, gy + 2], [box.x + box.width * 0.5, gy]], { ms: 2400, mouse: false, label: 'arrasta' });
  }
  await s.wait(800);
  await s.stop();
};

async function newAsset(s, item, file) {
  await s.tap(s.b('Assets'), { label: 'aba-assets' });
  await s.pause(500, 700);
  await s.tap(s.b('Novo'), { label: 'novo-asset' });
  await s.pause(600, 800);
  await s.tap(s.b(item), { label: 'tipo-asset' });
  await s.pause(400, 600);
  await s.p.keyboard.press('Control+A');
  await s.type(file, { label: 'nome-arquivo', min: 35, max: 80 });
  await s.pause(300, 500);
  await s.tap(s.b('OK'), { label: 'ok' });
  await s.wait(1600);
}
async function sweep(s, n = 3, ms = 2400) {
  const box = await (await s.onScreen(s.p.locator('iframe'))).boundingBox();
  const gy = box.y + box.height * (560 / 640);
  for (let k = 0; k < n; k++) await s.path([[box.x + box.width * 0.5, gy], [box.x + box.width * 0.15, gy], [box.x + box.width * 0.85, gy + 2], [box.x + box.width * 0.5, gy]], { ms, mouse: false, label: 'arrasta' });
}

parts.particulas = async () => {
  const s = await session('particulas');
  await openProject(s);
  await s.rec(); await s.wait(600);
  s.mark('novo');
  await newAsset(s, 'fogo.particles.json', 'assets/brilho.particles.json');
  s.mark('preset');
  await s.tap(s.b('Faíscas'), { label: 'preset-faiscas' });
  await s.wait(2500);
  s.mark('taxa');
  const taxa = await s.field('Taxa (/s)');
  await s.tap(taxa, { label: 'campo-taxa', after: [200, 300] });
  await s.p.keyboard.press('Control+A'); await s.type('0', { label: 'taxa-zero' }); await s.p.keyboard.press('Enter');
  await s.wait(1500);
  s.mark('exporta');
  await s.tap(s.b('Exportar'), { label: 'exportar' });
  await s.pause(700, 900);
  await s.tap(s.b('LÖVE: love.graphics.newParticleSystem'), { label: 'exportar-love' });
  await s.wait(1500);
  s.mark('codigo');
  await tabCode(s);
  await s.wait(400);
  await insertAfter(s, 'local pontos, relogio = 0, 0', CODE.partReq);
  await insertAfter(s, 'pontos = pontos + 1', CODE.partEmit);
  await insertAfter(s, 'relogio = relogio + dt', CODE.partUpdate, { before: false });
  await insertAfter(s, 'love.graphics.draw(broto, x, y, 0, 4, 4, 8, 8)', CODE.partDraw);
  await s.wait(600);
  s.mark('testa');
  await s.tap(s.b('Executar'), { label: 'executar' });
  await s.wait(2200);
  await sweep(s, 4);
  await s.wait(600);
  await s.stop();
};

parts.som = async () => {
  const s = await session('som');
  await openProject(s);
  await s.rec(); await s.wait(600);
  s.mark('novo');
  await newAsset(s, 'moeda.sfx.json', 'assets/plim.sfx.json');
  s.mark('preset');
  await s.tap(s.b('Pulo'), { label: 'preset-pulo' });
  await s.wait(1100);
  await s.tap(s.b('Moeda'), { label: 'preset-moeda' });
  await s.wait(1100);
  await s.tap(s.b('Tocar'), { label: 'tocar' });
  await s.wait(1000);
  s.mark('ajusta');
  const hz = await s.field('Inicial (Hz)');
  await s.tap(hz, { label: 'tom', after: [200, 300] }); await s.p.keyboard.press('Control+A'); await s.type('1320', { label: 'tom-valor' }); await s.p.keyboard.press('Enter');
  await s.wait(900);
  const dec = await s.field('Decaimento');
  await s.tap(dec, { label: 'decaimento', after: [200, 300] }); await s.p.keyboard.press('Control+A'); await s.type('0.35', { label: 'dec-valor' }); await s.p.keyboard.press('Enter');
  await s.wait(900);
  await s.tap(s.b('Tocar'), { label: 'tocar' });
  await s.wait(1200);
  s.mark('exporta');
  await s.tap(s.b('Exportar'), { label: 'exportar-wav' });
  await s.wait(1500);
  s.mark('codigo');
  await tabCode(s);
  await insertAfter(s, 'fonte = love.graphics.newFont(28)', CODE.somLoad);
  await insertAfter(s, 'brilho:emit(24)', CODE.somPlay);
  await s.wait(600);
  s.mark('testa');
  await s.tap(s.b('Executar'), { label: 'executar' });
  await s.wait(2000);
  await sweep(s, 2);
  await s.stop();
};

parts.fonte = async () => {
  const s = await session('fonte');
  await openProject(s);
  await s.rec(); await s.wait(600);
  s.mark('importa');
  await s.tap(s.b('Assets'), { label: 'assets' });
  await s.pause(500, 700);
  const fcP = s.p.waitForEvent('filechooser', { timeout: 15000 });
  await s.tap(s.b('Importar'), { label: 'importar' });
  const fc = await fcP; await s.wait(700);
  await fc.setFiles('C:/Users/donod/Downloads/ide/node_modules/@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-700-normal.woff');
  await s.wait(900);
  await s.tap(s.b('OK'), { label: 'ok' });
  await s.wait(1600);
  if (!(await s.p.getByText('Texto de exemplo').first().isVisible().catch(() => false))) {
    const busca = await s.onScreen(s.p.locator('input[placeholder^="Buscar assets"]'));
    await s.tap(busca, { label: 'busca', after: [200, 300] });
    await s.type('atkinson', { label: 'busca-texto' });
    await s.wait(900);
    await s.tap([76, 245], { label: 'cartao' });
    await s.wait(900);
    await s.tap(s.b('Abrir'), { label: 'abrir' }).catch(() => {});
    await s.wait(2000);
  }
  s.mark('amostra');
  const ex = await s.onScreen(s.p.locator('input[value^="O rápido"]'));
  await s.tap(ex, { label: 'texto', after: [200, 300] }); await s.p.keyboard.press('Control+A');
  await s.type('Estrelas: 42', { label: 'texto-amostra' }); await s.p.keyboard.press('Enter');
  await s.wait(1600);
  s.mark('gera');
  const cor = await s.field('Cor', 'input');
  await s.tap(cor, { label: 'cor', after: [250, 350] });
  await cor.evaluate((el) => { el.value = '#ffbb62'; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); });
  await s.wait(700);
  const cont = await s.field('Contorno (px)');
  await s.tap(cont, { label: 'contorno', after: [200, 300] }); await s.p.keyboard.press('Control+A'); await s.type('2'); await s.p.keyboard.press('Enter');
  await s.wait(800);
  await s.tap(s.p.locator('button').filter({ hasText: /^\s*Gerar/ }).last(), { label: 'gerar' });
  await s.wait(2600);
  s.mark('codigo');
  await tabCode(s);
  await s.cmCenter('love.graphics.newFont(28)'); await s.wait(300);
  const [fx, fy] = await s.cmAt('love.graphics.newFont(28)');
  await s.tap([fx, fy], { label: 'toca', mouse: true }); await s.cmSelect('love.graphics.newFont(28)');
  await s.wait(400);
  await s.typeCode('love.graphics.newFont("assets/atkinson-hyperlegible-latin-700-normal-32.fnt")', { label: 'troca-fonte' });
  await s.wait(800);
  s.mark('testa');
  await s.tap(s.b('Executar'), { label: 'executar' });
  await s.wait(2200);
  await sweep(s, 2);
  await s.stop();
};

parts.depurar = async () => {
  const s = await session('depurar');
  await openProject(s);
  await tabCode(s);
  await s.cmCenter('pontos = pontos + 1'); await s.wait(500);
  await s.rec(); await s.wait(600);
  s.mark('breakpoint');
  const [, ly] = await s.cmAt('pontos = pontos + 1');
  const gut = await (await s.onScreen(s.p.locator('.cm-bp-gutter'))).boundingBox();
  await s.tap([gut.x + gut.width / 2, ly], { label: 'margem', mouse: true });
  await s.wait(1500);
  s.mark('roda');
  await s.tap(s.b('Executar'), { label: 'executar' });
  await s.wait(1800);
  // varre até bater o breakpoint (a IDE troca de painel sozinha quando pausa)
  for (let k = 0; k < 8; k++) {
    const paused = await s.p.getByText(/Pausado|pausado/).first().isVisible().catch(() => false);
    if (paused) break;
    await sweep(s, 1, 2200).catch(() => {});
  }
  s.mark('pausou');
  await s.wait(2500);
  s.mark('variaveis');
  await s.tap(s.b('Depurar'), { label: 'aba-depurar' }).catch(() => {});
  await s.wait(4000);
  s.mark('continua');
  await tabCode(s);
  await s.tap([gut.x + gut.width / 2, (await s.cmAt('pontos = pontos + 1'))[1]], { label: 'remove-bp', mouse: true });
  await s.wait(800);
  await s.tap(s.b('Depurar'), { label: 'aba-depurar' });
  await s.tap(s.b('Continuar'), { label: 'continuar' });
  await s.wait(1000);
  await s.tap(s.b('Jogo'), { label: 'aba-jogo' });
  await sweep(s, 2);
  await s.stop();
};

parts.build = async () => {
  const s = await session('build');
  await openProject(s);
  await s.rec(); await s.wait(600);
  s.mark('mais');
  await s.tap(s.b('Mais'), { label: 'mais' });
  await s.pause(600, 800);
  await s.tap(s.b('Build'), { label: 'build' });
  await s.wait(1800);
  s.mark('alvos');
  await s.drag([206, 650], [206, 420], { ms: 700, label: 'rola' });
  await s.wait(900);
  await s.drag([206, 420], [206, 650], { ms: 700, label: 'rola' });
  await s.wait(600);
  s.mark('servidor');
  await s.tap(s.b('Configurar servidor'), { label: 'servidor' });
  await s.pause(600, 800);
  await s.tap(s.b('URL do servidor'), { label: 'url' });
  await s.pause(500, 700);
  await s.p.keyboard.press('Control+A');
  await s.type('http://localhost:7195', { label: 'url-texto' });
  await s.tap(s.b('OK'), { label: 'ok' });
  await s.wait(1400);
  s.mark('apk');
  await s.tap(s.b('Android APK'), { label: 'alvo-apk' });
  await s.wait(1800);
  const ori = await s.field('Orientação', 'select').catch(() => null);
  if (ori) { await s.tap(ori, { label: 'orientacao', after: [200, 300] }); await ori.selectOption('portrait').catch(() => {}); await s.wait(800); }
  s.mark('verifica');
  await s.tap(s.b('Verificar antes do build'), { label: 'verificar' }).catch(() => {});
  await s.wait(2500);
  s.mark('gera');
  await s.tap(s.b('Gerar APK de teste'), { label: 'gerar' });
  await s.wait(1500);
  const ok = await s.onScreen(s.p.locator('button').filter({ hasText: /^(Enviar e compilar|Enviar|Confirmar|Continuar|OK)$/ })).catch(() => null);
  if (ok) await s.tap(ok, { label: 'confirma' });
  // espera o build terminar (pode levar minutos: a edição acelera esse trecho)
  for (let k = 0; k < 240; k++) {
    if (await s.p.getByText(/\.apk/).filter({ hasText: /MB|KB/ }).first().isVisible().catch(() => false)) break;
    if (await s.p.getByText(/falhou|Falha/).first().isVisible().catch(() => false)) break;
    await s.wait(2500);
  }
  s.mark('pronto');
  await s.wait(3500);
  await s.stop();
};

const which = process.argv.slice(2);
for (const [k, fn] of Object.entries(parts)) if (!which.length || which.includes(k)) {
  console.log('parte', k);
  try { await fn(); } catch (e) { console.log('ERRO', e.message.split('\n').slice(0, 3).join(' | ')); await cur?.p.screenshot({ path: '../build/explore/erro.png', scale: 'css' }).catch(() => {}); await cur?.ctx.close().catch(() => {}); process.exit(1); }
}
