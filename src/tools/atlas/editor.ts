import type { Disposable, ExtensionContext } from '../../core/types';
import { fill, h } from '../../ui/dom';
import { exported } from '../asset-kit/codegen';
import { History } from '../asset-kit/history';
import { jsonAutoSaver, pendingJson } from '../asset-kit/drafts';
import { atlasRenameReferences, renamedFrameNames } from './references';
import { IMAGE_RE, baseOf, canvasToPng, copyText, imageToCanvas, listProject, loadImage, newCanvas, pickProjectFile, readText, stem, writeFile } from '../asset-kit/io';
import { btn, codeBlock, iconBtn, injectStyles, intField, section, sep, smallBtn, textField, token } from '../asset-kit/ui';
import { CanvasView, drawChecker, type ToolHandler } from '../asset-kit/view';
import {
  autoDetect, exportLove, exportMonoGame, exportSolar, monoGameExample, newAtlas, normalizeAtlas, packAuto, sliceGrid,
  type AtlasFile, type AtlasFrame,
} from './model';

type Side = 'frames' | 'slice' | 'pack' | 'export' | null;

export function openAtlasEditor(el: HTMLElement, file: string, ctx: ExtensionContext): Disposable {
  injectStyles();
  let atlas: AtlasFile = newAtlas();
  let img: ImageBitmap | null = null;
  let imgData: ImageData | null = null;
  let selected = -1;
  let drawMode = false;
  let side: Side = 'frames';
  let loaded = false;
  const history = new History<string>(60);
  const saver = jsonAutoSaver(ctx, file, () => atlas);
  let disposed = false;
  let checkingRename = false;

  const root = h('div', { class: 'ak-root' });
  const topBar = h('div', { class: 'ak-bar' });
  const stage = h('div', { class: 'ak-stage' });
  const info = h('div', { class: 'ak-info' });
  const sidePanel = h('div', { class: 'ak-side tall' });
  const tabs = h('div', { class: 'ak-bar bottom' });
  stage.append(info);
  root.append(topBar, stage, sidePanel, tabs);
  el.append(root);

  const view = new CanvasView(stage, { draw, maxScale: 40 });

  function draw(g: CanvasRenderingContext2D, v: CanvasView) {
    if (!img) return;
    const accent = token('--fw'), dim = token('--dim'), ink = token('--ink'), text = token('--text');
    drawChecker(g, v, img.width, img.height);
    v.worldTransform();
    g.imageSmoothingEnabled = false;
    g.drawImage(img, 0, 0);
    v.screenTransform();
    g.font = '11px ' + token('--ui', 'system-ui');
    atlas.frames.forEach((f, i) => {
      const x = v.ox + f.x * v.scale, y = v.oy + f.y * v.scale, w = f.w * v.scale, hh = f.h * v.scale;
      g.strokeStyle = i === selected ? accent : dim;
      g.lineWidth = i === selected ? 2 : 1;
      g.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, w - 1, hh - 1);
      if (i === selected) { g.globalAlpha = 0.18; g.fillStyle = accent; g.fillRect(x, y, w, hh); g.globalAlpha = 1; }
      if (w > 30 && (i === selected || v.scale >= 2)) { g.fillStyle = ink; g.fillRect(x + 1, y + 1, Math.min(w - 2, g.measureText(f.name).width + 6), 14); g.fillStyle = text; g.fillText(f.name, x + 4, y + 12); }
    });
    if (dragRect) {
      g.strokeStyle = accent; g.setLineDash([4, 3]);
      g.strokeRect(v.ox + dragRect.x * v.scale, v.oy + dragRect.y * v.scale, dragRect.w * v.scale, dragRect.h * v.scale);
      g.setLineDash([]);
    }
  }

  /* ----------------------------------------------------------- editing */
  let dragRect: AtlasFrame | null = null;
  let sx = 0, sy = 0;
  let moving: { i: number; dx: number; dy: number; before: string } | null = null;
  const tool: ToolHandler = {
    down(x, y) {
      sx = Math.floor(x); sy = Math.floor(y);
      if (drawMode) { dragRect = { name: '', x: sx, y: sy, w: 1, h: 1 }; return; }
      const i = hitTest(x, y);
      selected = i;
      if (i >= 0) moving = { i, dx: x - atlas.frames[i].x, dy: y - atlas.frames[i].y, before: JSON.stringify(atlas) };
      refreshSide(); view.render(); updateInfo();
    },
    move(x, y) {
      const px = Math.floor(x), py = Math.floor(y);
      if (dragRect) { dragRect = { name: '', x: Math.min(sx, px), y: Math.min(sy, py), w: Math.abs(px - sx) + 1, h: Math.abs(py - sy) + 1 }; view.render(); return; }
      if (moving) { const f = atlas.frames[moving.i]; f.x = Math.round(x - moving.dx); f.y = Math.round(y - moving.dy); view.render(); updateInfo(); }
    },
    up() {
      if (dragRect) {
        if (dragRect.w > 1 && dragRect.h > 1) {
          snapshot();
          atlas.frames.push({ ...dragRect, name: uniqueName(stem(atlas.image || file)) });
          selected = atlas.frames.length - 1;
          changed();
        }
        dragRect = null; view.render(); return;
      }
      if (moving) {
        const f = atlas.frames[moving.i];
        if (f && JSON.stringify(atlas) !== moving.before) { history.push(moving.before); changed(); }
        moving = null;
      }
    },
    cancel() {
      dragRect = null;
      if (moving) { atlas = JSON.parse(moving.before); moving = null; }
      view.render();
    },
  };
  view.setTool(tool);

  function hitTest(x: number, y: number): number {
    for (let i = atlas.frames.length - 1; i >= 0; i--) { const f = atlas.frames[i]; if (x >= f.x && y >= f.y && x < f.x + f.w && y < f.y + f.h) return i; }
    return -1;
  }
  function uniqueName(base: string): string {
    const names = new Set(atlas.frames.map((f) => f.name));
    for (let i = atlas.frames.length; ; i++) if (!names.has(`${base}_${i}`)) return `${base}_${i}`;
  }

  function snapshot() { history.push(JSON.stringify(atlas)); }
  function changed() { saver.touch(); view.render(); refreshSide(); updateInfo(); }
  function undo() { const s = history.undo(JSON.stringify(atlas)); if (s) { atlas = JSON.parse(s); selected = -1; changed(); } }
  function redo() { const s = history.redo(JSON.stringify(atlas)); if (s) { atlas = JSON.parse(s); selected = -1; changed(); } }

  function updateInfo() {
    const f = atlas.frames[selected];
    info.textContent = img ? `${img.width}×${img.height} · ${atlas.frames.length} frames` + (f ? ` · ${f.name} (${f.x},${f.y} ${f.w}×${f.h})` : '') : '';
  }

  async function loadSheet() {
    img = null; imgData = null;
    if (atlas.image) {
      try {
        img = await loadImage(ctx, atlas.image);
        imgData = imageToCanvas(img).getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, img.width, img.height);
      } catch { ctx.notify.warn(`Imagem não encontrada: ${atlas.image}`); }
    }
    if (img) view.fit(img.width, img.height, 16);
    renderStageEmpty();
    view.render(); updateInfo();
  }

  const emptyEl = h('div', { class: 'ak-empty', style: { position: 'absolute', inset: '0', justifyContent: 'center' } });
  function renderStageEmpty() {
    emptyEl.remove();
    if (img) return;
    fill(emptyEl, h('b', null, 'Atlas sem imagem'),
      h('span', null, 'Escolha uma spritesheet para fatiar ou empacote várias imagens.'),
      h('div', { class: 'ak-row', style: { justifyContent: 'center' } },
        h('button', { class: 'btn primary', onclick: () => void chooseImage() }, 'Escolher imagem'),
        h('button', { class: 'btn', onclick: () => setSide('pack') }, 'Empacotar imagens')));
    stage.append(emptyEl);
  }

  async function chooseImage() {
    const rel = await pickProjectFile(ctx, 'Imagem da spritesheet', (f) => IMAGE_RE.test(f), 'image/*');
    if (!rel) return;
    snapshot();
    atlas.image = rel; atlas.mode = 'slice';
    changed();
    await loadSheet();
  }

  /* --------------------------------------------------------- slicing */
  function cellHasPixels(x: number, y: number, w: number, hh: number): boolean {
    if (!imgData) return true;
    const d = imgData.data, W = imgData.width;
    for (let yy = y; yy < y + hh; yy++) for (let xx = x; xx < x + w; xx++) if (d[(yy * W + xx) * 4 + 3] > 8) return true;
    return false;
  }
  let skipEmpty = true;
  let autoGap = 1;
  function doSlice() {
    if (!img) { ctx.notify.warn('Escolha uma imagem primeiro'); return; }
    snapshot();
    atlas.frames = sliceGrid(img.width, img.height, atlas.grid, stem(atlas.image), skipEmpty ? cellHasPixels : undefined);
    atlas.mode = 'slice'; selected = -1;
    changed();
    ctx.notify.info(`${atlas.frames.length} frames`);
  }
  function doAuto() {
    if (!imgData) { ctx.notify.warn('Escolha uma imagem primeiro'); return; }
    snapshot();
    atlas.frames = autoDetect(imgData.data, imgData.width, imgData.height, stem(atlas.image), autoGap);
    atlas.mode = 'slice'; selected = -1;
    changed();
    ctx.notify.info(`${atlas.frames.length} sprites detectados`);
  }

  /* --------------------------------------------------------- packing */
  async function doPack() {
    if (!atlas.sources.length) { ctx.notify.warn('Adicione imagens para empacotar'); return; }
    const prog = ctx.notify.progress('Empacotando…');
    try {
      const imgs: { rel: string; bmp: ImageBitmap }[] = [];
      for (const [i, rel] of atlas.sources.entries()) {
        prog.update(i / atlas.sources.length);
        try { imgs.push({ rel, bmp: await loadImage(ctx, rel) }); } catch { ctx.notify.warn(`Ignorado: ${rel}`); }
      }
      const res = packAuto(imgs.map((x) => ({ w: x.bmp.width, h: x.bmp.height })), atlas.padding, atlas.pot);
      if (!res) { prog.done(); ctx.notify.error('As imagens não cabem em 4096×4096'); return; }
      const c = newCanvas(res.w, res.h);
      const g = c.getContext('2d')!;
      const names = new Set<string>();
      const frames: AtlasFrame[] = imgs.map((x, i) => {
        const r = res.rects[i];
        g.drawImage(x.bmp, r.x, r.y);
        let n = stem(x.rel); for (let k = 2; names.has(n); k++) n = `${stem(x.rel)}_${k}`;
        names.add(n);
        return { name: n, x: r.x, y: r.y, w: r.w, h: r.h };
      });
      const pngRel = exported.atlasPng(file);
      await writeFile(ctx, pngRel, await canvasToPng(c));
      snapshot();
      atlas.image = pngRel; atlas.mode = 'pack'; atlas.frames = frames; selected = -1;
      changed();
      await loadSheet();
      prog.done(`Atlas ${res.w}×${res.h} gerado em ${pngRel}`);
    } catch (e) { prog.done(); ctx.notify.error(String(e)); }
  }

  /* ---------------------------------------------------------- export */
  async function doExport(which: 'love' | 'solar' | 'monogame' | 'all') {
    if (!atlas.image || !img) { ctx.notify.warn('Atlas sem imagem'); return; }
    const written: string[] = [];
    if (which === 'love' || which === 'all') { const r = exported.atlasLove(file); await writeFile(ctx, r, exportLove(atlas, file)); written.push(r); }
    if (which === 'solar' || which === 'all') { const r = exported.atlasSolar(file); await writeFile(ctx, r, exportSolar(atlas, file, img.width, img.height, r)); written.push(r); }
    if (which === 'monogame' || which === 'all') { const r = exported.atlasMono(file); await writeFile(ctx, r, exportMonoGame(atlas, img.width, img.height)); written.push(r); }
    ctx.notify.info(`Exportado: ${written.map(baseOf).join(', ')}`);
  }

  /* ------------------------------------------------------------- UI */
  function renderTop() {
    fill(topBar,
      btn('image', 'Escolher imagem da spritesheet', () => void chooseImage()),
      sep(),
      btn('rect', 'Desenhar frame manualmente', () => { drawMode = !drawMode; view.panMode = false; renderTop(); }, drawMode ? 'on' : ''),
      btn('hand', 'Mover a vista', () => { view.panMode = !view.panMode; drawMode = false; renderTop(); }, view.panMode ? 'on' : ''),
      btn('undo', 'Desfazer', undo), btn('redo', 'Refazer', redo),
      sep(),
      btn('zoomout', 'Diminuir zoom', () => view.zoomBy(1 / 1.5)), btn('zoomin', 'Aumentar zoom', () => view.zoomBy(1.5)),
      btn('fullscreen', 'Ajustar', () => img && view.fit(img.width, img.height, 16)),
    );
  }

  function renderTabs() {
    const t = (id: Exclude<Side, null>, label: string) => btn(h('small', null, label), label, () => setSide(side === id ? null : id), side === id ? 'on' : '');
    fill(tabs, t('frames', `Frames (${atlas.frames.length})`), t('slice', 'Fatiar'), t('pack', 'Empacotar'), t('export', 'Exportar'));
  }

  function setSide(s: Side) { side = s; refreshSide(); }

  function refreshSide() {
    renderTabs();
    sidePanel.hidden = !side;
    if (side === 'frames') fill(sidePanel, framesSec());
    else if (side === 'slice') fill(sidePanel, sliceSec());
    else if (side === 'pack') fill(sidePanel, packSec());
    else if (side === 'export') fill(sidePanel, exportSec());
    else fill(sidePanel);
  }

  function framesSec(): HTMLElement {
    const f = atlas.frames[selected];
    const edit = f && h('div', null,
      textField('Nome', () => f.name, (v) => void renameFrames(atlas.frames.map((x) => x === f ? v.trim() : x.name))),
      h('div', { class: 'ak-row' },
        ...(['x', 'y', 'w', 'h'] as const).map((k) => h('div', { class: 'ak-grow', style: { minWidth: '70px' } }, intField(k.toUpperCase(), () => f[k], (v) => { snapshot(); f[k] = v; changed(); }, k === 'w' || k === 'h' ? 1 : 0)))),
      h('div', { class: 'ak-row', style: { margin: '6px 0' } },
        smallBtn('trash', 'Excluir frame', () => { snapshot(); atlas.frames.splice(selected, 1); selected = -1; changed(); }),
        smallBtn('up', '', () => { if (selected > 0) { snapshot(); const [x] = atlas.frames.splice(selected, 1); atlas.frames.splice(--selected, 0, x); changed(); } }, { title: 'Mover para cima' }),
        smallBtn('down', '', () => { if (selected < atlas.frames.length - 1) { snapshot(); const [x] = atlas.frames.splice(selected, 1); atlas.frames.splice(++selected, 0, x); changed(); } }, { title: 'Mover para baixo' })));
    const list = atlas.frames.map((fr, i) => h('div', { class: 'ak-item' + (i === selected ? ' on' : ''), onclick: () => { selected = i; refreshSide(); view.render(); updateInfo(); } },
      h('span', { class: 'grow' }, fr.name), h('small', { class: 'muted' }, `${fr.x},${fr.y} ${fr.w}×${fr.h}`)));
    return h('div', null,
      section(f ? 'Frame selecionado' : 'Frames', edit || h('p', { class: 'muted', style: { margin: '0', fontSize: '13px' } }, 'Toque num frame para editar. Use a ferramenta de retângulo para desenhar um frame à mão.'),
        atlas.frames.length > 0 && h('div', { class: 'ak-row' },
          h('button', { class: 'btn small', onclick: () => void renameAll() }, 'Renomear todos…'),
          h('button', { class: 'btn small', onclick: async () => { if (await ctx.notify.confirm('Remover todos os frames?', 'Remover')) { snapshot(); atlas.frames = []; selected = -1; changed(); } } }, 'Limpar'))),
      h('div', { class: 'ak-list' }, ...list));
  }

  async function renameAll() {
    const p = await ctx.notify.prompt('Prefixo (frames viram prefixo_0, prefixo_1…)', stem(atlas.image || file));
    if (!p?.trim()) return;
    await renameFrames(atlas.frames.map((_, i) => `${p.trim()}_${i}`));
  }

  async function renameFrames(next: string[]) {
    if (!loaded || disposed || checkingRename) return;
    const before = atlas.frames.map((f) => f.name);
    const frames = [...atlas.frames];
    const project = ctx.project.root;
    checkingRename = true;
    try {
      const renamed = renamedFrameNames(before, next);
      if (!renamed.size) return;
      const refs: string[] = [];
      const candidates = await listProject(ctx, (p) => !p.startsWith('.git/') && /\.(anim|scene)\.json$/i.test(p));
      for (const rel of candidates) {
        if (disposed || ctx.project.root !== project) return;
        try {
          const disk = await readText(ctx, rel);
          const draft = pendingJson(ctx, rel);
          for (const text of new Set([disk, draft ?? disk])) refs.push(...atlasRenameReferences(rel, text, file, renamed));
        } catch (e) {
          throw new Error(`Não foi possível verificar ${rel}: ${String(e)}`);
        }
      }
      if (disposed || ctx.project.root !== project) return;
      if (frames.length !== atlas.frames.length || frames.some((f, i) => f !== atlas.frames[i] || f.name !== before[i]))
        throw new Error('Atlas alterado durante a verificação. Tente novamente.');
      if (refs.length) {
        ctx.workbench.sheet('Quadros em uso', (body) => body.append(
          h('p', null, 'Nada foi renomeado. Troque as referências abaixo antes de mudar os nomes no atlas.'),
          h('ul', null, ...[...new Set(refs)].map((ref) => h('li', null, ref))),
        ));
        return;
      }
      snapshot();
      atlas.frames.forEach((f, i) => { f.name = next[i]; });
      changed();
    } catch (e) {
      if (!disposed) ctx.notify.warn(e instanceof Error ? e.message : String(e));
    } finally {
      checkingRename = false;
      if (!disposed) refreshSide();
    }
  }

  function sliceSec(): HTMLElement {
    const g = atlas.grid;
    const cols = img ? Math.floor((img.width - g.margin * 2 + g.spacing) / (g.cellW + g.spacing)) : 0;
    const rows = img ? Math.floor((img.height - g.margin * 2 + g.spacing) / (g.cellH + g.spacing)) : 0;
    return h('div', null,
      section('Fatiar por grade',
        intField('Largura da célula', () => g.cellW, (v) => { g.cellW = v; saver.touch(); refreshSide(); }, 1),
        intField('Altura da célula', () => g.cellH, (v) => { g.cellH = v; saver.touch(); refreshSide(); }, 1),
        intField('Margem', () => g.margin, (v) => { g.margin = v; saver.touch(); refreshSide(); }),
        intField('Espaçamento', () => g.spacing, (v) => { g.spacing = v; saver.touch(); refreshSide(); }),
        img && h('div', { class: 'ak-row', style: { margin: '4px 0' } },
          h('span', { class: 'muted' }, `${cols} × ${rows} células`),
          h('button', { class: 'btn small', onclick: async () => {
            const v = await ctx.notify.prompt('Colunas × linhas (ex.: 8x4)', `${cols}x${rows}`);
            const m = v && /^(\d+)\s*[x×]\s*(\d+)$/.exec(v.trim());
            if (m && img) { g.cellW = Math.floor((img.width - g.margin * 2 - g.spacing * (+m[1] - 1)) / +m[1]); g.cellH = Math.floor((img.height - g.margin * 2 - g.spacing * (+m[2] - 1)) / +m[2]); saver.touch(); refreshSide(); }
          } }, 'Por colunas/linhas…')),
        h('label', { class: 'ak-field' }, h('label', null, 'Ignorar células vazias'), (() => { const c = h('input', { type: 'checkbox', checked: skipEmpty }) as HTMLInputElement; c.onchange = () => { skipEmpty = c.checked; }; return c; })()),
        h('button', { class: 'btn primary', onclick: doSlice }, 'Fatiar')),
      section('Detecção automática',
        h('p', { class: 'muted', style: { margin: '0 0 6px', fontSize: '13px' } }, 'Encontra sprites separados por pixels transparentes.'),
        intField('Juntar a menos de (px)', () => autoGap, (v) => { autoGap = v; }, 0, 64),
        h('button', { class: 'btn primary', onclick: doAuto }, 'Detectar sprites')));
  }

  function packSec(): HTMLElement {
    const list = atlas.sources.map((s, i) => h('div', { class: 'ak-item' }, h('span', { class: 'grow' }, s),
      iconBtn('close', 'Remover', () => { atlas.sources.splice(i, 1); saver.touch(); refreshSide(); })));
    return h('div', null,
      section('Imagens para empacotar',
        h('div', { class: 'ak-row', style: { marginBottom: '6px' } },
          smallBtn('plus', 'Imagem', () => void addSource()),
          smallBtn('folder', 'Pasta inteira', () => void addFolder())),
        intField('Espaçamento (px)', () => atlas.padding, (v) => { atlas.padding = v; saver.touch(); }, 0, 64),
        h('label', { class: 'ak-field' }, h('label', null, 'Tamanho potência de 2'), (() => { const c = h('input', { type: 'checkbox', checked: atlas.pot }) as HTMLInputElement; c.onchange = () => { atlas.pot = c.checked; saver.touch(); }; return c; })()),
        h('button', { class: 'btn primary', onclick: () => void doPack() }, `Empacotar em ${baseOf(exported.atlasPng(file))}`)),
      h('div', { class: 'ak-list' }, ...list));
  }

  async function addSource() {
    const rel = await pickProjectFile(ctx, 'Adicionar imagem', (f) => IMAGE_RE.test(f) && f !== exported.atlasPng(file), 'image/*');
    if (rel && !atlas.sources.includes(rel)) { atlas.sources.push(rel); saver.touch(); refreshSide(); }
  }
  async function addFolder() {
    const files = await listProject(ctx, (f) => IMAGE_RE.test(f) && f !== exported.atlasPng(file));
    const dirs = [...new Set(files.map((f) => f.includes('/') ? f.slice(0, f.lastIndexOf('/')) : ''))];
    const d = await ctx.notify.pick('Pasta', dirs.map((x) => ({ label: x || '(raiz)', detail: `${files.filter((f) => (f.includes('/') ? f.slice(0, f.lastIndexOf('/')) : '') === x).length} imagens`, value: x })));
    if (d == null) return;
    for (const f of files) if ((f.includes('/') ? f.slice(0, f.lastIndexOf('/')) : '') === d && !atlas.sources.includes(f)) atlas.sources.push(f);
    saver.touch(); refreshSide();
  }

  function exportSec(): HTMLElement {
    const ex = monoGameExample(exported.atlasMono(file));
    return h('div', null,
      section('Exportar para o framework',
        h('div', { class: 'ak-row' },
          h('button', { class: 'btn small', onclick: () => void doExport('love') }, 'LÖVE (quads)'),
          h('button', { class: 'btn small', onclick: () => void doExport('solar') }, 'Solar2D (imageSheet)'),
          h('button', { class: 'btn small', onclick: () => void doExport('monogame') }, 'MonoGame (JSON)'),
          h('button', { class: 'btn small primary', onclick: () => void doExport('all') }, 'Todos')),
        h('p', { class: 'muted', style: { fontSize: '12.5px' } }, `Gera ${baseOf(exported.atlasLove(file))}, ${baseOf(exported.atlasSolar(file))} e ${baseOf(exported.atlasMono(file))} ao lado do atlas.`)),
      section('Exemplo MonoGame (C#)',
        h('button', { class: 'btn small', style: { marginBottom: '6px' }, onclick: () => void copyText(ctx, ex, 'Exemplo C# copiado') }, 'Copiar'),
        codeBlock(ex)));
  }

  /* -------------------------------------------------------------- load */
  renderTop(); refreshSide();
  (async () => {
    try {
      atlas = normalizeAtlas(await saver.load<Partial<AtlasFile>>(newAtlas));
      if (disposed) return;
      loaded = true;
      refreshSide();
      await loadSheet();
    } catch (e: any) {
      if (disposed) return;
      fill(stage, h('div', { class: 'ak-empty' }, h('b', null, 'JSON inválido'), h('span', { class: 'ak-err' }, String(e?.message ?? e))));
    }
  })();

  return { dispose() { disposed = true; void saver.close(); view.dispose(); root.remove(); } };
}
