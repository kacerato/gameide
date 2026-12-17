import type { Disposable, ExtensionContext } from '../../core/types';
import { fill, h, onLongPress } from '../../ui/dom';
import { exported } from '../asset-kit/codegen';
import { History } from '../asset-kit/history';
import { jsonAutoSaver, pendingJson } from '../asset-kit/drafts';
import { baseOf, copyText, loadImage, newCanvas, pickProjectFile, readJSON, sibling, stem, writeFile } from '../asset-kit/io';
import { btn, codeBlock, injectStyles, numField, section, selectField, sep, smallBtn } from '../asset-kit/ui';
import { exportLove, exportSolar, normalizeAtlas, type AtlasFile, type AtlasFrame } from '../atlas/model';
import { exportLoveAnim, exportSolarSequences, frameAt, monoGameAnimExample, newAnim, normalizeAnim, validateAnimation, type AnimClip, type AnimFile, type PlayMode } from './model';

export function openAnimEditor(el: HTMLElement, file: string, ctx: ExtensionContext): Disposable {
  injectStyles();
  let anim: AnimFile = newAnim();
  let atlas: AtlasFile | null = null;
  let img: ImageBitmap | null = null;
  let clipIdx = 0;
  let selFrame = -1;
  let playing = true;
  let flipX = false;
  let zoom = 0; // 0 = auto
  let bg = 0;
  let loaded = false;
  let t0 = performance.now();
  let raf = 0;
  const history = new History<string>(60);
  const saver = jsonAutoSaver(ctx, file, () => anim);
  let disposed = false;
  let atlasLoadId = 0;

  const root = h('div', { class: 'ak-root' });
  const topBar = h('div', { class: 'ak-bar' });
  const stage = h('div', { class: 'ak-stage', style: { flex: '0 0 38%' } });
  const canvas = h('canvas', { class: 'ak-view' }) as HTMLCanvasElement;
  const info = h('div', { class: 'ak-info' });
  stage.append(canvas, info);
  const clipsBar = h('div', { class: 'ak-chips', style: { borderBottom: '1px solid var(--line)', background: 'var(--bg2)' } });
  const body = h('div', { class: 'scroll', style: { flex: '1', minHeight: '0', background: 'var(--bg2)' } });
  root.append(topBar, stage, clipsBar, body);
  el.append(root);

  const clip = (): AnimClip | undefined => anim.clips[clipIdx];
  const frameByName = (n: string): AtlasFrame | undefined => atlas?.frames.find((f) => f.name === n);

  /* ----------------------------------------------------------- preview */
  const BGS = ['none', '#000000', '#6aa0d8', '#ffffff']; // preview backdrops (content, not UI chrome)
  function loop() {
    raf = requestAnimationFrame(loop);
    const r = stage.getBoundingClientRect();
    if (r.width < 2) return;
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(r.width * dpr) || canvas.height !== Math.round(r.height * dpr)) { canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr); }
    const g = canvas.getContext('2d')!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    if (BGS[bg] !== 'none') { g.fillStyle = BGS[bg]; g.fillRect(0, 0, canvas.width, canvas.height); }
    const c = clip();
    if (!c || !img || !c.frames.length) { info.textContent = !atlas ? 'Escolha um atlas' : 'Clipe sem frames'; return; }
    const t = (performance.now() - t0) / 1000;
    const idx = playing ? frameAt(c, t) : Math.max(0, Math.min(selFrame, c.frames.length - 1));
    const f = frameByName(c.frames[idx]);
    if (!f) { info.textContent = `frame "${c.frames[idx]}" não existe no atlas`; return; }
    // scale relative to the biggest frame of the clip so it does not "breathe"
    const maxW = Math.max(...c.frames.map((n) => frameByName(n)?.w ?? 1)), maxH = Math.max(...c.frames.map((n) => frameByName(n)?.h ?? 1));
    const auto = Math.max(1, Math.floor(Math.min((r.width - 20) / maxW, (r.height - 20) / maxH)));
    const s = (zoom || auto) * dpr;
    g.imageSmoothingEnabled = false;
    g.translate(canvas.width / 2, canvas.height / 2);
    if (flipX) g.scale(-1, 1);
    g.drawImage(img, f.x, f.y, f.w, f.h, Math.round(-f.w * s / 2), Math.round(-f.h * s / 2), f.w * s, f.h * s);
    info.textContent = `${c.name} · ${idx + 1}/${c.frames.length} · ${c.fps} fps · ${zoom || auto}×`;
  }
  raf = requestAnimationFrame(loop);

  /* ----------------------------------------------------------- editing */
  function snapshot() { history.push(JSON.stringify(anim)); }
  function changed() { saver.touch(); render(); }
  function undo() { const s = history.undo(JSON.stringify(anim)); if (s) restore(s); }
  function redo() { const s = history.redo(JSON.stringify(anim)); if (s) restore(s); }

  function restore(text: string) {
    const previous = anim.atlas;
    anim = JSON.parse(text);
    clipIdx = Math.max(0, Math.min(clipIdx, anim.clips.length - 1)); selFrame = -1;
    changed();
    if (anim.atlas !== previous) void loadAtlas();
  }

  async function loadAtlas() {
    const id = ++atlasLoadId;
    const path = anim.atlas;
    let next: AtlasFile | null = null;
    let bitmap: ImageBitmap | null = null;
    if (path) {
      try {
        next = await readAtlas(path);
        if (next.image) bitmap = await loadImage(ctx, next.image);
      } catch (e) {
        if (id === atlasLoadId && !disposed) ctx.notify.warn(`Não foi possível carregar ${path}: ${String(e)}`);
      }
    }
    if (id !== atlasLoadId || disposed) { bitmap?.close(); return; }
    img?.close();
    atlas = next; img = bitmap;
    thumbCache.clear();
    render();
  }

  async function chooseAtlas() {
    const rel = await pickProjectFile(ctx, 'Atlas com os frames', (f) => f.endsWith('.atlas.json'));
    if (!rel || disposed || !loaded) return;
    snapshot(); anim.atlas = rel; changed();
    await loadAtlas();
  }

  async function readAtlas(path: string) {
    return normalizeAtlas(await readJSON<Partial<AtlasFile>>(ctx, path, () => {
      throw new Error('Atlas não encontrado');
    }));
  }

  const thumbCache = new Map<string, HTMLCanvasElement>();
  function thumb(name: string, size = 48): HTMLCanvasElement {
    const key = name + '@' + size;
    const hit = thumbCache.get(key);
    if (hit) return copyCanvas(hit);
    const f = frameByName(name);
    const c = newCanvas(size, size);
    if (f && img) {
      const g = c.getContext('2d')!;
      g.imageSmoothingEnabled = false;
      const s = Math.min(size / f.w, size / f.h);
      g.drawImage(img, f.x, f.y, f.w, f.h, (size - f.w * s) / 2, (size - f.h * s) / 2, f.w * s, f.h * s);
    }
    thumbCache.set(key, c);
    return copyCanvas(c);
  }
  function copyCanvas(src: HTMLCanvasElement): HTMLCanvasElement { const c = newCanvas(src.width, src.height); c.getContext('2d')!.drawImage(src, 0, 0); return c; }

  /* ------------------------------------------------------------ export */
  async function doExport(which: 'love' | 'solar') {
    if (!loaded || disposed) return;
    if (!anim.atlas) { ctx.notify.warn('Escolha um atlas primeiro'); return; }
    const project = ctx.project.root;
    const snapshot: AnimFile = JSON.parse(JSON.stringify(anim));
    try {
      // Validate the latest saved atlas before touching either output.
      if (pendingJson(ctx, snapshot.atlas) !== undefined) throw new Error('O atlas ainda não foi salvo. Tente novamente depois de salvá-lo.');
      const source = await readAtlas(snapshot.atlas);
      validateAnimation(snapshot, source);
      if (!source.image) throw new Error('O atlas está sem imagem.');
      const bitmap = await loadImage(ctx, source.image);
      let files: [string, string][];
      try {
        if (which === 'love') {
          const quads = exported.atlasLove(snapshot.atlas);
          files = [[quads, exportLove(source, snapshot.atlas)], [exported.animLove(file), exportLoveAnim(snapshot, file, quads, source)]];
        } else {
          const sheet = exported.atlasSolar(snapshot.atlas);
          files = [[sheet, exportSolar(source, snapshot.atlas, bitmap.width, bitmap.height, sheet)],
            [sibling(file, `${stem(file)}_sequences.lua`), exportSolarSequences(snapshot, source, file)]];
        }
      } finally { bitmap.close(); }
      if (disposed || ctx.project.root !== project || JSON.stringify(anim) !== JSON.stringify(snapshot)) return;
      if (!(await saver.flush())) throw new Error('Salve o rascunho antes de exportar.');
      if (disposed || ctx.project.root !== project) return;
      // If the atlas is still a draft, don't generate a different artifact than the saved source.
      if (pendingJson(ctx, snapshot.atlas) !== undefined) throw new Error('O atlas ainda não foi salvo. Tente novamente depois de salvá-lo.');
      if (JSON.stringify(await readAtlas(snapshot.atlas)) !== JSON.stringify(source) || JSON.stringify(anim) !== JSON.stringify(snapshot))
        throw new Error('A animação ou o atlas mudou durante a exportação. Tente novamente.');
      if (disposed || ctx.project.root !== project) return;
      const out = files.map(([rel, text]) => [ctx.project.abs(rel), text] as const);
      for (const [absolute, text] of out) await ctx.fs.write(absolute, text);
      ctx.notify.info(`Exportado: ${out.map(([path]) => baseOf(path)).join(', ')}`);
    } catch (e) { if (!disposed) ctx.notify.error(e instanceof Error ? e.message : String(e)); }
  }

  /* --------------------------------------------------------------- UI */
  function render() {
    fill(topBar,
      btn(h('small', null, anim.atlas ? baseOf(anim.atlas) : 'Escolher atlas'), 'Escolher atlas', () => void chooseAtlas(), 'txt'),
      sep(),
      btn(playing ? 'pause' : 'play', playing ? 'Pausar' : 'Tocar', () => { playing = !playing; t0 = performance.now(); render(); }),
      btn('mirrorx', 'Espelhar preview', () => { flipX = !flipX; render(); }, flipX ? 'on' : ''),
      btn('zoomin', 'Zoom do preview', () => { zoom = zoom >= 8 ? 0 : zoom + 1; }),
      btn('contrast', 'Fundo do preview', () => { bg = (bg + 1) % BGS.length; }),
      sep(),
      btn('undo', 'Desfazer', undo), btn('redo', 'Refazer', redo),
      btn('download', 'Exportar', () => void exportMenu()),
    );

    fill(clipsBar,
      ...anim.clips.map((c, i) => {
        const chip = h('button', { class: 'ak-chip' + (i === clipIdx ? ' on' : ''), onclick: () => { clipIdx = i; selFrame = -1; t0 = performance.now(); render(); } }, c.name);
        onLongPress(chip, () => void clipMenu(i));
        return chip;
      }),
      h('button', { class: 'ak-chip', onclick: () => void addClip() }, 'Novo clipe'));

    const c = clip();
    if (!c) { fill(body, h('div', { class: 'ak-empty' }, 'Crie um clipe')); return; }
    const strip = c.frames.map((n, i) => h('div', { class: 'ak-thumb' + (i === selFrame ? ' on' : ''), style: { width: '56px', height: '56px' }, onclick: () => { selFrame = selFrame === i ? -1 : i; if (selFrame >= 0) playing = false; render(); } },
      thumb(n), h('small', null, String(i + 1))));
    const invalid = atlas && c.frames.filter((name) => atlas!.frames.filter((f) => f.name === name).length !== 1);
    const frameTools = selFrame >= 0 && selFrame < c.frames.length && h('div', { class: 'ak-row', style: { marginTop: '6px' } },
      smallBtn('left', '', () => moveFrame(-1), { title: 'Mover para a esquerda' }),
      smallBtn('right', '', () => moveFrame(1), { title: 'Mover para a direita' }),
      smallBtn('image', 'Trocar quadro', () => void replaceFrame(c, selFrame)),
      smallBtn('copy', 'Duplicar', () => { snapshot(); c.frames.splice(selFrame + 1, 0, c.frames[selFrame]); selFrame++; changed(); }),
      smallBtn('trash', 'Remover', () => { snapshot(); c.frames.splice(selFrame, 1); selFrame = Math.min(selFrame, c.frames.length - 1); changed(); }));

    const palette = atlas ? atlas.frames.map((f) => h('div', { class: 'ak-thumb', title: f.name, style: { width: '52px', height: '52px' }, onclick: () => { snapshot(); c.frames.splice(selFrame >= 0 ? selFrame + 1 : c.frames.length, 0, f.name); if (selFrame >= 0) selFrame++; changed(); } }, thumb(f.name, 44)))
      : [];

    fill(body,
      section(`Clipe: ${c.name}`,
        numField('FPS', () => c.fps, (v) => { c.fps = v; saver.touch(); }, { min: 1, max: 60 }),
        selectField<PlayMode>('Repetição', [{ value: 'loop', label: 'Loop' }, { value: 'once', label: 'Uma vez' }, { value: 'pingpong', label: 'Pingue-pongue' }], () => c.mode, (v) => { snapshot(); c.mode = v; t0 = performance.now(); changed(); })),
      section(`Frames do clipe (${c.frames.length})`,
        invalid?.length ? h('p', { class: 'ak-err', role: 'status' },
          `Quadro ausente ou ambíguo: ${[...new Set(invalid)].join(', ')}. Selecione e toque em “Trocar quadro”.`) : null,
        c.frames.length ? h('div', { class: 'ak-thumbs' }, ...strip) : h('p', { class: 'muted', style: { margin: '0', fontSize: '13px' } }, 'Toque nos frames do atlas abaixo para adicionar.'),
        frameTools),
      section('Frames do atlas',
        !atlas ? h('button', { class: 'btn', onclick: () => void chooseAtlas() }, 'Escolher atlas…')
          : h('div', null,
            h('div', { class: 'ak-row', style: { marginBottom: '6px' } },
              h('button', { class: 'btn small', onclick: () => void addByPrefix() }, 'Adicionar por prefixo…'),
              h('button', { class: 'btn small', onclick: () => void ctx.workbench.openFile(anim.atlas) }, 'Abrir atlas')),
            h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '6px' } }, ...palette))));
  }

  async function replaceFrame(c: AnimClip, index: number) {
    if (!atlas || index < 0 || index >= c.frames.length) return;
    const names = atlas.frames.filter((f) => atlas?.frames.filter((x) => x.name === f.name).length === 1);
    const next = await ctx.notify.pick('Trocar quadro', names.map((f) => ({ label: f.name, value: f.name })));
    if (!next || disposed || c !== clip() || index >= c.frames.length) return;
    snapshot(); c.frames[index] = next; changed();
  }

  function moveFrame(d: number) {
    const c = clip(); if (!c) return;
    const j = selFrame + d;
    if (j < 0 || j >= c.frames.length) return;
    snapshot();
    [c.frames[selFrame], c.frames[j]] = [c.frames[j], c.frames[selFrame]];
    selFrame = j; changed();
  }

  async function addByPrefix() {
    const c = clip(); if (!c || !atlas) return;
    const p = await ctx.notify.prompt('Adicionar todos os frames cujo nome começa com:', c.name);
    if (p == null) return;
    const names = atlas.frames.filter((f) => f.name.startsWith(p)).map((f) => f.name);
    if (!names.length) { ctx.notify.warn('Nenhum frame com esse prefixo'); return; }
    snapshot(); c.frames.push(...names); changed();
  }

  async function addClip() {
    const name = await ctx.notify.prompt('Nome do clipe', ['idle', 'walk', 'run', 'jump', 'attack'].find((n) => !anim.clips.some((c) => c.name === n)) ?? 'clip');
    if (!name) return;
    if (anim.clips.some((c) => c.name === name)) { ctx.notify.warn('Já existe um clipe com esse nome'); return; }
    snapshot();
    anim.clips.push({ name, frames: [], fps: clip()?.fps ?? 8, mode: 'loop' });
    clipIdx = anim.clips.length - 1; selFrame = -1;
    changed();
  }

  async function clipMenu(i: number) {
    const c = anim.clips[i];
    const a = await ctx.notify.pick(c.name, [{ label: 'Renomear', value: 'rename' }, { label: 'Duplicar', value: 'dup' }, { label: 'Excluir', value: 'del' }]);
    if (a === 'rename') { const n = await ctx.notify.prompt('Nome', c.name); if (n) { snapshot(); c.name = n; changed(); } }
    if (a === 'dup') { snapshot(); anim.clips.splice(i + 1, 0, { ...c, name: c.name + '_2', frames: [...c.frames] }); changed(); }
    if (a === 'del' && await ctx.notify.confirm(`Excluir clipe ${c.name}?`, 'Excluir')) { snapshot(); anim.clips.splice(i, 1); clipIdx = Math.max(0, Math.min(clipIdx, anim.clips.length - 1)); changed(); }
  }

  async function exportMenu() {
    const ex = monoGameAnimExample(file);
    const a = await ctx.notify.pick('Exportar animações', [
      { label: 'LÖVE: módulo Lua (quads + animador)', detail: baseOf(exported.animLove(file)), value: 'love' },
      { label: 'Solar2D: sequenceData', detail: `${stem(file)}_sequences.lua + imageSheet`, value: 'solar' },
      { label: 'MonoGame: copiar exemplo C#', value: 'mono' },
      { label: 'Ver exemplo MonoGame', value: 'view' },
    ]);
    if (a === 'love' || a === 'solar') await doExport(a);
    if (a === 'mono') await copyText(ctx, ex, 'Exemplo C# copiado');
    if (a === 'view') ctx.workbench.sheet('Exemplo MonoGame', (b) => b.append(codeBlock(ex)));
  }

  /* -------------------------------------------------------------- load */
  const changes = ctx.events.on('fs:changed', ({ path }: { path: string }) => {
    if (!disposed && anim.atlas && path === ctx.project.abs(anim.atlas)) void loadAtlas();
  });
  render();
  (async () => {
    try {
      anim = normalizeAnim(await saver.load<Partial<AnimFile>>(() => newAnim()));
      if (disposed) return;
      if (!anim.clips.length) anim.clips.push({ name: 'idle', frames: [], fps: 8, mode: 'loop' });
      loaded = true;
      if (!anim.atlas) {
        // convenience: same-name atlas next to the animation
        const guess = sibling(file, stem(file) + '.atlas.json');
        if (await ctx.fs.exists(ctx.project.abs(guess))) { anim.atlas = guess; saver.touch(); }
      }
      await loadAtlas();
    } catch (e: any) {
      if (disposed) return;
      fill(body, h('div', { class: 'ak-empty' }, h('b', null, 'JSON inválido'), h('span', { class: 'ak-err' }, String(e?.message ?? e))));
    }
  })();

  return { dispose() { disposed = true; changes.dispose(); cancelAnimationFrame(raf); img?.close(); void saver.close(); root.remove(); } };
}
