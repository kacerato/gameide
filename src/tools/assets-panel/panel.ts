import type { Disposable, ExtensionContext } from '../../core/types';
import { debounce, fill, h, icon, onLongPress } from '../../ui/dom';
import { assetKind, loadCode, type AssetKind } from '../asset-kit/codegen';
import { baseOf, copyText, dirOf, frameworkKind, listProject, loadImage, newCanvas, pickDeviceFiles, readBytes, readJSON, readText, writeFile } from '../asset-kit/io';
import { injectStyles } from '../asset-kit/ui';

type Filter = 'all' | 'image' | 'pixel' | 'atlas' | 'anim' | 'tilemap' | 'particles' | 'audio' | 'font' | 'shader' | 'other';

const FILTERS: { id: Filter; label: string; kinds: AssetKind[] }[] = [
  { id: 'all', label: 'Todos', kinds: [] },
  { id: 'image', label: 'Imagens', kinds: ['image'] },
  { id: 'pixel', label: 'Pixel art', kinds: ['pixel'] },
  { id: 'atlas', label: 'Atlas', kinds: ['atlas'] },
  { id: 'anim', label: 'Animações', kinds: ['anim'] },
  { id: 'tilemap', label: 'Tilemaps', kinds: ['tilemap', 'tiled'] },
  { id: 'particles', label: 'Partículas', kinds: ['particles'] },
  { id: 'audio', label: 'Áudio', kinds: ['audio', 'sfx'] },
  { id: 'font', label: 'Fontes', kinds: ['font', 'bmfont'] },
  { id: 'shader', label: 'Shaders', kinds: ['shader'] },
  { id: 'other', label: 'Outros', kinds: ['scene', 'data', 'other'] },
];

const ICON: Record<AssetKind, string> = {
  image: 'image', pixel: 'palette', atlas: 'atlas', anim: 'anim', tilemap: 'tilemap', tiled: 'tilemap', particles: 'particles', audio: 'sound', sfx: 'sound',
  font: 'font', bmfont: 'font', shader: 'prism', scene: 'scene', code: 'code', data: 'braces', other: 'file',
};

const PANEL_CSS = `
.ak-assets { display: flex; flex-direction: column; height: 100%; background: var(--ink); }
.ak-assets-head { display: flex; gap: 6px; padding: 8px; background: var(--panel); border-bottom: 1px solid var(--line); align-items: center; }
.ak-assets-head input { flex: 1; min-width: 0; }
.ak-assets-grid { flex: 1; overflow: auto; padding: 8px; display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); grid-auto-rows: max-content; gap: 8px; align-content: start; }
.ak-card { background: var(--panel); border: 1px solid var(--line); border-radius: var(--r); overflow: hidden; cursor: pointer; display: flex; flex-direction: column; user-select: none; -webkit-user-select: none; }
.ak-card:active { border-color: var(--fw); }
.ak-card-thumb { aspect-ratio: 1; flex-shrink: 0; display: flex; align-items: center; justify-content: center; font-size: 30px; color: var(--dim); background: var(--ink); position: relative; }
.ak-card-thumb img, .ak-card-thumb canvas { max-width: 88%; max-height: 88%; image-rendering: pixelated; object-fit: contain; }
.ak-card-name { font-size: 12.5px; padding: 6px 6px 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text); }
.ak-card-dir { font-size: 11px; color: var(--faint); padding: 0 6px 6px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ak-card-thumb .ak-kind, .ak-card-thumb .ak-kind svg { width: 36px; height: 36px; }
.ak-card-more { position: absolute; top: 0; right: 0; width: 44px; height: 44px; border-radius: var(--r); border: 0; background: none; color: var(--text); font-size: 16px; cursor: pointer; display: flex; align-items: flex-start; justify-content: flex-end; padding: 6px; }
.ak-card-more .ico { background: var(--raised); border-radius: 4px; padding: 3px; }
.ak-badge { position: absolute; left: 4px; bottom: 4px; font: 10px var(--mono); color: var(--dim); background: var(--panel); border: 1px solid var(--line); padding: 0 5px; border-radius: 4px; }
`;

let styled = false;

export function mountAssetsPanel(el: HTMLElement, ctx: ExtensionContext): Disposable {
  injectStyles();
  if (!styled) { styled = true; document.head.append(h('style', null, PANEL_CSS)); }
  let filter: Filter = 'all';
  let query = '';
  let files: string[] = [];
  const urls: string[] = [];
  const disposables: Disposable[] = [];

  const search = h('input', { class: 'input', placeholder: 'Buscar assets…', type: 'search', autocapitalize: 'off', spellcheck: false }) as HTMLInputElement;
  search.addEventListener('input', debounce(() => { query = search.value.toLowerCase(); renderGrid(); }, 150));
  const chips = h('div', { class: 'ak-chips', style: { borderBottom: '1px solid var(--line)' } });
  const grid = h('div', { class: 'ak-assets-grid' });
  const root = h('div', { class: 'ak-assets' },
    h('div', { class: 'ak-assets-head' }, search,
      h('button', { class: 'btn small', title: 'Importar do dispositivo', onclick: () => void importFiles() }, icon('download'), 'Importar'),
      h('button', { class: 'btn small', title: 'Novo asset', onclick: () => void newAsset() }, icon('plus'), 'Novo')),
    chips, grid);
  el.append(root);

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { io.unobserve(e.target); void loadThumb(e.target as HTMLElement); }
  }, { root: grid, rootMargin: '120px' });
  disposables.push({ dispose: () => io.disconnect() });

  async function refresh() {
    if (!ctx.project.isOpen) { files = []; renderGrid(); return; }
    files = await listProject(ctx, (f) => {
      const k = assetKind(f);
      return k !== 'code' && f !== 'gameide.json' && !f.startsWith('.') && !/(^|\/)(bin|obj|node_modules)\//.test(f);
    });
    renderChips();
    renderGrid();
  }

  function renderChips() {
    const count = (fl: (typeof FILTERS)[number]) => fl.id === 'all' ? files.length : files.filter((f) => fl.kinds.includes(assetKind(f))).length;
    fill(chips, ...FILTERS.map((f) => {
      const n = count(f);
      if (!n && f.id !== 'all' && f.id !== filter) return null;
      return h('button', { class: 'ak-chip' + (f.id === filter ? ' on' : ''), onclick: () => { filter = f.id; renderChips(); renderGrid(); } }, `${f.label} ${n}`);
    }));
  }

  function renderGrid() {
    for (const u of urls.splice(0)) URL.revokeObjectURL(u);
    const kinds = FILTERS.find((f) => f.id === filter)!.kinds;
    const list = files.filter((f) => (!kinds.length || kinds.includes(assetKind(f))) && (!query || f.toLowerCase().includes(query)));
    if (!ctx.project.isOpen) { fill(grid, h('div', { class: 'ak-empty', style: { gridColumn: '1/-1' } }, 'Nenhum projeto aberto')); return; }
    if (!list.length) {
      fill(grid, h('div', { class: 'ak-empty start-hint', style: { gridColumn: '1/-1' } },
        h('img',{class:'template-art', src:'./brand/topdown.png',alt:''}),
        h('b', null, files.length ? 'Nada encontrado' : 'Nenhum asset ainda'),
        h('span', null, 'Importe imagens, sons e fontes do dispositivo ou crie um novo asset.'),
        h('div', { class: 'ak-row', style: { justifyContent: 'center' } },
          h('button', { class: 'btn primary', onclick: () => void importFiles() }, icon('download'), 'Importar'),
          h('button', { class: 'btn', onclick: () => void newAsset() }, icon('plus'), 'Novo'))));
      return;
    }
    fill(grid, ...list.map(card));
  }

  function card(rel: string): HTMLElement {
    const k = assetKind(rel);
    const thumb = h('div', { class: 'ak-card-thumb', 'data-rel': rel }, icon(ICON[k], 'ak-kind'));
    const more = h('button', { class: 'ak-card-more', title: 'Ações', onclick: (e: Event) => { e.stopPropagation(); void menu(rel); } }, icon('more'));
    thumb.append(more);
    const c = h('div', { class: 'ak-card', title: rel, onclick: () => void ctx.workbench.openFile(rel) },
      thumb, h('div', { class: 'ak-card-name' }, baseOf(rel)), h('div', { class: 'ak-card-dir' }, dirOf(rel) || '/'));
    onLongPress(c, () => void menu(rel));
    io.observe(thumb);
    return c;
  }

  async function loadThumb(thumb: HTMLElement) {
    const rel = thumb.dataset.rel!;
    const k = assetKind(rel);
    const show = (node: HTMLElement, badge?: string) => { thumb.querySelector('.ak-kind')?.remove(); thumb.prepend(node); if (badge) thumb.append(h('span', { class: 'ak-badge' }, badge)); };
    try {
      if (k === 'image') {
        const bytes = await readBytes(ctx, rel);
        const url = URL.createObjectURL(new Blob([bytes as BlobPart]));
        urls.push(url);
        const img = h('img', { src: url, alt: '' }) as HTMLImageElement;
        img.onload = () => thumb.append(h('span', { class: 'ak-badge' }, `${img.naturalWidth}×${img.naturalHeight}`));
        show(img);
      } else if (k === 'pixel') {
        const { deserialize, drawFrame } = await import('../pixel-art/model');
        const d = await deserialize(await readText(ctx, rel));
        const c = newCanvas(d.width, d.height);
        drawFrame(c.getContext('2d')!, d, 0);
        c.style.width = '100%';
        show(c, d.frames.length > 1 ? `${d.frames.length} frames` : `${d.width}×${d.height}`);
      } else if (k === 'atlas') {
        const a = await readJSON<{ image?: string; frames?: unknown[] }>(ctx, rel, () => ({}));
        if (a.image) { const bmp = await loadImage(ctx, a.image); const c = newCanvas(bmp.width, bmp.height); c.getContext('2d')!.drawImage(bmp, 0, 0); c.style.width = '100%'; show(c, `${a.frames?.length ?? 0} frames`); }
      } else if (k === 'anim') {
        const a = await readJSON<{ clips?: unknown[] }>(ctx, rel, () => ({}));
        thumb.append(h('span', { class: 'ak-badge' }, `${a.clips?.length ?? 0} clipes`));
      } else if (k === 'font') {
        const fam = 'ak-thumb-' + Math.random().toString(36).slice(2);
        const face = new FontFace(fam, (await readBytes(ctx, rel)).slice().buffer as ArrayBuffer);
        await face.load(); document.fonts.add(face);
        disposables.push({ dispose: () => document.fonts.delete(face) });
        show(h('span', { style: { fontFamily: `"${fam}"`, fontSize: '34px' } }, 'Aa'));
      }
    } catch { /* keep the icon */ }
  }

  async function menu(rel: string) {
    const code = loadCode(frameworkKind(ctx), rel);
    const a = await ctx.notify.pick(baseOf(rel), [
      { label: 'Abrir', value: 'open' },
      { label: 'Copiar código de carregamento', detail: code.split('\n')[0], value: 'code' },
      { label: 'Ver código de carregamento', value: 'view' },
      { label: 'Copiar caminho', detail: rel, value: 'path' },
      { label: 'Mostrar no explorador', value: 'reveal' },
      { label: 'Renomear / mover', value: 'rename' },
      { label: 'Excluir', value: 'delete' },
    ]);
    if (a === 'open') await ctx.workbench.openFile(rel);
    if (a === 'code') await copyText(ctx, code, 'Código de carregamento copiado');
    if (a === 'view') ctx.workbench.sheet(`Carregar ${baseOf(rel)}`, (b) => b.append(
      h('p', { class: 'muted', style: { margin: '0 0 6px' } }, `Framework: ${ctx.project.framework?.name ?? ctx.project.manifest?.framework ?? '?'}`),
      h('pre', { class: 'ak-code' }, code),
      h('div', { class: 'row end' }, h('button', { class: 'btn primary', onclick: () => void copyText(ctx, code) }, 'Copiar'))));
    if (a === 'path') await copyText(ctx, rel, 'Caminho copiado');
    if (a === 'reveal') ctx.workbench.revealInExplorer(rel);
    if (a === 'rename') {
      const to = await ctx.notify.prompt('Novo caminho:', rel);
      if (to && to !== rel) await ctx.fs.rename(ctx.project.abs(rel), ctx.project.abs(to));
    }
    if (a === 'delete' && await ctx.notify.confirm(`Excluir ${rel}?`, 'Excluir')) await ctx.fs.remove(ctx.project.abs(rel));
  }

  async function importFiles() {
    if (!ctx.project.isOpen) return;
    const picked = await pickDeviceFiles('image/*,audio/*,.ttf,.otf,.woff,.woff2,.fnt,.glsl,.frag,.json,.tmx,.tmj,.tsx,.gpl,.hex', true);
    if (!picked.length) return;
    const dir = await ctx.notify.prompt('Pasta de destino no projeto', 'assets');
    if (dir == null) return;
    const clean = dir.replace(/^\/+|\/+$/g, '');
    const prog = ctx.notify.progress('Importando…');
    for (const [i, f] of picked.entries()) {
      prog.update(i / picked.length, f.name);
      await writeFile(ctx, (clean ? clean + '/' : '') + f.name, new Uint8Array(await f.arrayBuffer()));
    }
    prog.done(`${picked.length} arquivo(s) importado(s) em ${clean || '/'}`);
  }

  async function newAsset() {
    if (!ctx.project.isOpen) return;
    const items = ctx.registry.editors.flatMap((e) => (e.newFile ?? []).map((n) => ({ label: n.label, detail: n.defaultName, value: n })));
    if (!items.length) { ctx.notify.warn('Nenhum editor de assets instalado'); return; }
    const n = await ctx.notify.pick('Novo asset', items);
    if (!n) return;
    const name = await ctx.notify.prompt('Nome (caminho no projeto)', 'assets/' + n.defaultName);
    if (!name) return;
    if (await ctx.fs.exists(ctx.project.abs(name))) { ctx.notify.warn('Já existe um arquivo com esse nome'); return; }
    await writeFile(ctx, name, n.create());
    await ctx.workbench.openFile(name);
  }

  const scheduleRefresh = debounce(() => void refresh(), 300);
  disposables.push(
    ctx.events.on('fs:changed', (e: { path: string }) => { if (ctx.project.root && e.path.startsWith(ctx.project.root + '/') && !el.hidden && el.offsetParent !== null) scheduleRefresh(); else stale = true; }),
    ctx.events.on('project:opened', () => { filter = 'all'; void refresh(); }),
    ctx.events.on('project:manifest', () => void refresh()),
  );
  let stale = false;
  void refresh();

  return {
    dispose() {
      for (const d of disposables) d.dispose();
      for (const u of urls) URL.revokeObjectURL(u);
      root.remove();
    },
    // used by onShow
    refreshIfStale: () => { if (stale) { stale = false; void refresh(); } },
  } as Disposable & { refreshIfStale(): void };
}
