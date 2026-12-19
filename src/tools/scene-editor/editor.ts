import { VFS } from '../../core/fs';
import type { Disposable, ExtensionContext, SceneCollider, SceneObject } from '../../core/types';
import { h, icon } from '../../ui/dom';
import { AssetCache, ATLAS_RE, AUDIO_RE, IMAGE_RE } from './assets';
import { scenePreviewFiles, supportsScenePreview } from './scene-preview';
import { generatedFiles, runCodegen, showUsage } from './codegen';
import { Hierarchy, type DropTarget } from './hierarchy';
import { alignButtons, renderInspector, renderLayers, renderScene } from './inspector';
import {
  cloneFresh, defaultCollider, invert, isAncestor, localMatrix, locate, mul, newObject, normalizeScene,
  OBJECT_LABELS, setFromMatrix, uniqueName, walk, type Mat,
} from './model';
import { SceneStore, type ChangeKind, type Tool } from './store';
import { registerSceneIcons } from './icons';
import { showLoaderSheet } from './loaders';
import { isObjectsPath, realPath, sceneToTilemap, stringifyLike, tilemapToScene } from './tilemap-mode';
import { Fields, injectStyles } from './ui';
import { Viewport } from './viewport';
import { controlKit } from './controls';
import { parseExports, type ExportField } from './exports';
import { prefabLibrary, refreshPrefabs } from './prefabs';
import './scene-tools.css';

type Tab = 'hier' | 'insp' | 'layers' | 'scene';
const CLIP_KEY = 'gameide.scene.clipboard';

/** Visual scene editor for one `.scene.json` file. */
export class SceneEditor implements Disposable {
  store!: SceneStore;
  viewport!: Viewport;
  readonly assets: AssetCache;
  private root = h('div', { class: 'se-root', tabindex: '0' });
  private toolbar = h('div', { class: 'se-toolbar' });
  private viewHost = h('div', { class: 'se-view' });
  private status = h('div', { class: 'se-status' });
  private dirtyMark = h('div', { class: 'se-dirty' });
  private dock = h('div', { class: 'se-dock' });
  private tabsEl = h('div', { class: 'se-tabs' });
  private pane = h('div', { class: 'se-pane' });
  private tab: Tab = 'hier';
  private fields!: Fields;
  private hierarchy!: Hierarchy;
  private disposables: Disposable[] = [];
  private lastSaved = '';
  private autosaveTimer = 0;
  private fileCache: string[] | null = null;
  private disposed = false;

  /** project file actually read/written (path minus the '#objetos' suffix in tilemap mode) */
  readonly filePath: string;
  /** editing the object layers of a .tilemap.json instead of a .scene.json */
  readonly tilemapMode: boolean;

  constructor(private host: HTMLElement, readonly path: string, readonly ctx: ExtensionContext) {
    this.filePath = realPath(path);
    this.tilemapMode = isObjectsPath(path);
    injectStyles();
    registerSceneIcons();
    this.assets = new AssetCache(ctx);
    host.append(this.root);
    this.root.append(h('div', { class: 'se-empty' }, 'Carregando cena…'));
    void this.load();
  }

  /* ------------------------------------------------------------ load */

  private async load() {
    let text = '';
    try { text = await this.ctx.fs.readText(this.ctx.project.abs(this.filePath)); } catch { /* new file */ }
    let raw: unknown = null;
    try { raw = text.trim() ? JSON.parse(text) : null; } catch (e: any) {
      this.root.replaceChildren(h('div', { class: 'se-empty' },
        h('p', null, `Não foi possível ler a cena: ${e.message}`),
        h('button', { class: 'se-btn', onclick: () => { this.ctx.workbench.closeFile(this.path); void this.ctx.workbench.openFile(this.filePath, { asText: true }); } }, 'Abrir como texto')));
      return;
    }
    if (this.disposed) return;
    const doc = this.tilemapMode
      ? await tilemapToScene(this.ctx, raw, this.filePath, await this.files())
      : normalizeScene(raw, VFS.basename(this.path).replace(/\.scene\.json$/i, ''));
    this.lastSaved = text;
    this.store = new SceneStore(doc);
    this.fields = new Fields(this.store);
    this.hierarchy = new Hierarchy(this);
    this.store.onDirty = () => this.onDirty();
    this.build();
    void refreshPrefabs(this);
  }

  private build() {
    const split = h('div', { class: 'se-split', role: 'separator', tabindex: 0, 'aria-label': 'Ajustar altura do inspetor', 'aria-orientation': 'horizontal' });
    const divider = h('div', { class: 'se-divider' }, h('div', { class: 'se-readout' }, this.status, this.dirtyMark), split,
      h('div', { class: 'se-fab' },
      h('button', { class: 'btn', title: 'Enquadrar cena', 'aria-label': 'Enquadrar cena', onclick: () => this.viewport.fit() }, icon('fullscreen')),
      h('button', { class: 'btn primary pixel', title: 'Adicionar objeto', 'aria-label': 'Adicionar objeto', onclick: () => void this.addObjectMenu() }, icon('plus'))));
    this.root.replaceChildren(this.toolbar, this.viewHost, divider, this.dock);
    this.dock.append(this.tabsEl, this.pane);
    this.viewport = new Viewport(this.viewHost, this.store, this.assets, this.ctx);
    this.viewHost.prepend(this.viewport.canvas);
    this.viewport.onStatus = (s) => { this.status.textContent = s; };
    this.assets.onLoad = () => { this.viewport.invalidateTiles(); this.viewport.render(); };
    this.splitter(split);

    this.disposables.push(this.store.on((k) => this.onChange(k)));
    this.disposables.push(this.ctx.events.on('settings:changed', () => this.viewport.render()));
    this.disposables.push(this.ctx.events.on('fs:changed', (e: { path: string; to?: string }) => void this.onFs(e)));
    this.root.addEventListener('keydown', (e) => this.key(e));
    // reload / app sent to background on mobile: write right away instead of waiting for the autosave delay
    const flush = () => { if (this.store.dirty) void this.save(false); };
    const onVis = () => { if (document.visibilityState === 'hidden') flush(); };
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', onVis);
    this.disposables.push({ dispose: () => {
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('beforeunload', flush);
      document.removeEventListener('visibilitychange', onVis);
    } });
    this.refreshToolbar();
    this.renderTabs();
    this.renderPane();
    this.onDirty();
  }

  private splitter(split: HTMLElement) {
    let y0 = 0, hgt0 = 0;
    const resize = (height: number) => {
      const max = this.root.clientHeight - this.toolbar.offsetHeight - split.offsetHeight - 90;
      const hgt = Math.max(44, Math.min(max, height));
      this.dock.style.flex = `0 0 ${hgt}px`;
      split.setAttribute('aria-valuenow', String(Math.round(hgt / this.root.clientHeight * 100)));
    };
    split.addEventListener('keydown', e => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault(); e.stopPropagation();
      resize(this.dock.clientHeight + (e.key === 'ArrowUp' ? 24 : -24));
    });
    split.addEventListener('pointerdown', (e) => { split.setPointerCapture(e.pointerId); y0 = e.clientY; hgt0 = this.dock.getBoundingClientRect().height; });
    split.addEventListener('pointermove', (e) => {
      if (!split.hasPointerCapture(e.pointerId)) return;
      resize(hgt0 - (e.clientY - y0));
    });
    split.addEventListener('dblclick', () => { this.dock.style.flex = this.dock.getBoundingClientRect().height > 60 ? '0 0 44px' : ''; });
  }

  dispose() {
    this.disposed = true;
    clearTimeout(this.autosaveTimer);
    // closing the tab never drops changes (same as the asset editors)
    if (this.store?.dirty) void this.save(false);
    for (const d of this.disposables) d.dispose();
    this.viewport?.dispose();
    this.assets.dispose();
    this.root.remove();
  }

  /* ---------------------------------------------------------- render */

  private onChange(k: ChangeKind) {
    this.viewport.render();
    if (k === 'values') { this.fields.sync(); return; }
    if (k === 'selection' && this.tab === 'insp') this.renderPane();
    else if (k === 'selection' && this.tab === 'hier') this.hierarchy.render();
    else if (k === 'structure') this.renderPane();
    this.refreshToolbar();
  }

  private renderTabs() {
    const t = (id: Tab, ic: string, label: string) => h('button', { class: this.tab === id ? 'on' : '', onclick: () => { this.tab = id; this.renderTabs(); this.renderPane(); } }, icon(ic), label);
    this.tabsEl.replaceChildren(t('hier', 'outline', 'Hierarquia'), t('insp', 'gear', 'Inspetor'), t('layers', 'layers', 'Camadas'), t('scene', 'scene', 'Cena'));
  }

  showTab(t: Tab) { this.tab = t; this.renderTabs(); this.renderPane(); }

  private paneKey = '';
  private renderPane() {
    // keep the scroll position only when re-rendering the same tab/object
    const key = this.tab + ':' + (this.tab === 'insp' ? this.store.selection.join(',') : '');
    const sc = key === this.paneKey ? this.pane.scrollTop : 0;
    this.paneKey = key;
    if (this.tab === 'hier') { this.fields.reset(); this.hierarchy.render(); this.pane.replaceChildren(this.hierarchy.el); }
    else if (this.tab === 'insp') renderInspector(this, this.pane, this.fields);
    else if (this.tab === 'layers') renderLayers(this, this.pane, this.fields);
    else renderScene(this, this.pane, this.fields);
    this.pane.scrollTop = sc;
  }

  refreshToolbar() {
    const s = this.store;
    const tool = (t: Tool, ic: string, title: string) => h('button', { class: 'tb-btn' + (s.tool === t ? ' on' : ''), title, 'aria-label': title, onclick: () => { s.tool = t; this.refreshToolbar(); s.emit('view'); } }, icon(ic));
    const b = (ic: string, title: string, fn: () => void, o: { on?: boolean; disabled?: boolean; text?: string } = {}) =>
      h('button', { class: 'tb-btn' + (o.on ? ' on' : ''), title, 'aria-label': title, disabled: o.disabled, onclick: fn }, icon(ic), o.text ? h('span', { class: 'tb-text' }, o.text) : null);
    const hasSel = s.selection.length > 0;
    const sep = () => h('span', { class: 'se-sep' });
    this.toolbar.replaceChildren(
      tool('move', 'move', 'Selecionar / mover / girar / escalar'), tool('collider', 'collider', 'Editar colisor'), tool('camera', 'camera', 'Mover câmera'), tool('pan', 'hand', 'Navegar (arrastar a vista)'),
      b('joystick', 'Controles virtuais', () => controlKit(this)),
      b('prefab', 'Biblioteca de prefabs', () => void prefabLibrary(this)),
      sep(),
      b('undo', 'Desfazer', () => s.undo(), { disabled: !s.canUndo() }), b('redo', 'Refazer', () => s.redo(), { disabled: !s.canRedo() }),
      sep(),
      b('duplicate', 'Duplicar', () => this.duplicate(), { disabled: !hasSel }), b('copy', 'Copiar', () => this.copy(), { disabled: !hasSel }), b('paste', 'Colar', () => this.paste()),
      b('trash', 'Excluir', () => this.deleteSelected(), { disabled: !hasSel }),
      b('multi', 'Seleção múltipla', () => { s.multi = !s.multi; this.refreshToolbar(); if (this.tab === 'hier') this.hierarchy.render(); }, { on: s.multi }),
      b('align', 'Alinhar / distribuir', () => this.alignSheet(), { disabled: !hasSel }),
      sep(),
      b('hash', 'Grade', () => { s.opts.showGrid = !s.opts.showGrid; this.refreshToolbar(); s.emit('view'); }, { on: s.opts.showGrid }),
      b('magnet', 'Encaixar na grade (snap)', () => { s.opts.snap = !s.opts.snap; this.refreshToolbar(); }, { on: s.opts.snap }),
      sep(),
      b('save', this.dataOnly ? 'Salvar' : 'Salvar e gerar código', () => void this.save(true)),
      this.dataOnly
        ? b('code', 'Ler no jogo: loader de runtime', () => this.showLoader(), { text: 'Ler no jogo' })
        : b('code', 'Gerar código', () => void this.generate(true), { text: 'Gerar' }),
      ...(!this.dataOnly && !this.tilemapMode && supportsScenePreview(this.ctx.project.manifest?.framework)
        ? [b('play', 'Testar apenas esta cena no preview web', () => void this.testScene(), { text: 'Testar cena' })] : []),
      b('play', 'Executar projeto (usa a entrada definida no jogo)', () => void this.runProject(), { text: 'Executar projeto' }),
    );
  }

  private onDirty() {
    this.dirtyMark.textContent = this.store.dirty ? 'Não salvo' : '';
    this.refreshToolbar();
    if (this.store.dirty && this.ctx.settings.get('editor.autoSave')) {
      clearTimeout(this.autosaveTimer);
      this.autosaveTimer = window.setTimeout(() => void this.save(false), 1200);
    }
  }

  /* ------------------------------------------------------------ files */

  async files(): Promise<string[]> {
    if (!this.fileCache) { const pc = this.ctx.project.context(); this.fileCache = pc ? await pc.listFiles() : []; }
    return this.fileCache;
  }

  private scriptCache = new Map<string, ExportField[] | null | undefined>();
  scriptFields(path: string) {
    if (!this.scriptCache.has(path)) {
      this.scriptCache.set(path, undefined);
      void this.ctx.fs.readText(this.ctx.project.abs(path)).then(parseExports, () => null).then(fields => {
        if (this.disposed) return;
        this.scriptCache.set(path, fields);
        if (this.tab === 'insp' && this.store.primary()?.script === path) this.renderPane();
      });
    }
    return this.scriptCache.get(path);
  }

  private async onFs(e: { path: string; to?: string }) {
    const root = this.ctx.project.root;
    if (!root) return;
    this.fileCache = null;
    if (/\.anim\.json$/i.test(e.path)) this.animCache.clear();
    for (const p of [e.path, e.to]) {
      if (!p) continue;
      const rel = VFS.relative(root, p);
      this.assets.invalidate(rel);
      if (rel === 'input-map.json' && this.tab === 'insp' && this.store.primary()?.tags.includes('gameide-control')) this.renderPane();
      if (this.scriptCache.delete(rel) && this.tab === 'insp' && this.store.primary()?.script === rel) this.renderPane();
      if (/\.prefab\.json$/i.test(rel)) await refreshPrefabs(this, rel);
      if (rel === this.filePath) await this.externalChange();
    }
    this.viewport.invalidateTiles();
    this.viewport.render();
  }

  private async externalChange() {
    let text: string;
    try { text = await this.ctx.fs.readText(this.ctx.project.abs(this.filePath)); } catch { return; }
    if (text === this.lastSaved) return;
    if (this.store.dirty) { this.ctx.notify.warn('A cena foi alterada fora do editor (mantendo a versão aberta).', { label: 'Recarregar', run: () => this.reloadFrom(text) }); return; }
    this.reloadFrom(text);
  }

  private reloadFrom(text: string) {
    void (async () => {
      try {
        const raw = JSON.parse(text);
        const doc = this.tilemapMode ? await tilemapToScene(this.ctx, raw, this.filePath, await this.files()) : normalizeScene(raw, this.store.doc.name);
        this.lastSaved = text; this.store.replace(doc); this.onDirty();
      } catch (e: any) { this.ctx.notify.error((this.tilemapMode ? 'JSON do mapa inválido: ' : 'JSON da cena inválido: ') + e.message); }
    })();
  }

  /** world top-left of an object's (unrotated) box, used when writing Tiled objects */
  private topLeft(o: SceneObject): [number, number] {
    const [x, y] = this.store.worldPos(o.id);
    const [w, h] = this.viewport.size(o);
    return [x - o.originX * w * o.scaleX, y - o.originY * h * o.scaleY];
  }

  showLoader() {
    const layer = this.tilemapMode ? this.store.doc.layers.find((l) => l.id !== 'tilemap-bg')?.name : undefined;
    showLoaderSheet(this.ctx, this.filePath, layer);
  }

  /** turn code generation on/off for this scene; offers to delete files generated before */
  async setDataOnly(on: boolean) {
    this.store.edit(() => { if (on) (this.store.doc as any).generateCode = false; else delete (this.store.doc as any).generateCode; }, 'structure');
    this.refreshToolbar();
    if (!on) return;
    const stale = await generatedFiles(this.ctx, this.store.doc, this.path);
    if (stale.length && await this.ctx.notify.confirm(`Apagar ${stale.length} arquivo(s) gerado(s) antes por esta cena?\n${stale.join('\n')}`, 'Apagar')) {
      for (const f of stale) await this.ctx.fs.remove(this.ctx.project.abs(f)).catch(() => {});
      this.ctx.notify.info(`${stale.length} arquivo(s) apagado(s)`);
    }
  }

  /** scene marked "data only": saved as JSON, no code generated */
  get dataOnly(): boolean { return this.tilemapMode || (this.store?.doc as any)?.generateCode === false; }

  async save(generate: boolean): Promise<void> {
    if (!this.store) return;
    clearTimeout(this.autosaveTimer);
    this.store.end();
    let text: string;
    if (this.tilemapMode) {
      let fresh = '';
      try { fresh = await this.ctx.fs.readText(this.ctx.project.abs(this.filePath)); } catch { /* recreated */ }
      const merged = sceneToTilemap(this.store.doc, fresh.trim() ? JSON.parse(fresh) : {}, (o) => this.topLeft(o));
      text = stringifyLike(fresh, merged);
    } else text = JSON.stringify(this.store.doc, null, 2);
    this.lastSaved = text;
    await this.ctx.fs.write(this.ctx.project.abs(this.filePath), text);
    this.store.dirty = false;
    if (!this.disposed) this.onDirty();
    if (generate && !this.dataOnly) await this.generate(false);
    else if (generate && !this.disposed) this.ctx.notify.info(this.tilemapMode ? 'Objetos salvos no mapa' : 'Cena salva (só dados: sem gerar código)');
  }

  /** run the framework's scene codegen; returns the usage snippet (or null) */
  async generate(show: boolean): Promise<string | null> {
    if (this.store.dirty || !this.lastSaved) await this.save(false);
    if (this.dataOnly) { this.showLoader(); return null; }
    const r = await runCodegen(this.ctx, this.store.doc, this.path);
    if (!r) return null;
    if (show) showUsage(this.ctx, r);
    else this.ctx.notify.info(`Cena salva · ${r.files.length} arquivo(s) gerado(s)`, { label: 'Ver uso', run: () => showUsage(this.ctx, r) });
    return r.usage;
  }

  async testScene() {
    try {
      const framework = this.ctx.project.manifest?.framework;
      if (!supportsScenePreview(framework) || this.dataOnly || this.tilemapMode) return;
      const r = await runCodegen(this.ctx, this.store.doc, this.path, false);
      if (!r) return;
      const files = scenePreviewFiles(framework, r.files);
      this.ctx.workbench.showPanel('preview');
      await this.ctx.preview.start({ sceneFiles: files });
      this.ctx.notify.info('Prévia isolada da cena. Execute o projeto para testar a lógica da entrada original.');
    } catch (e: any) { this.ctx.notify.error(e?.message ?? String(e)); }
  }

  async runProject() {
    try {
      await this.save(false);
      const r = this.dataOnly ? null : await runCodegen(this.ctx, this.store.doc, this.path);
      // Never launch an older generated scene after a generation error.
      if (!this.dataOnly && !r) return;
      if (this.ctx.registry.panels.some(p => p.id === 'preview')) this.ctx.workbench.showPanel('preview');
      await this.ctx.preview.start();
      if (r) this.ctx.notify.info('Executando pela entrada do projeto. Ela decide qual cena abrir.', { label: 'Ver uso', run: () => showUsage(this.ctx, r) });
    } catch (e: any) { this.ctx.notify.error(e?.message ?? String(e)); }
  }

  /* ------------------------------------------------------------ assets */

  async pickAsset(re: RegExp, title: string): Promise<string | null> {
    const files = (await this.files()).filter((f) => re.test(f));
    const IMPORT = '\u0000import';
    const v = await this.ctx.notify.pick<string>(title, [
      { label: '(nenhum)', value: '' },
      ...files.map((f) => ({ label: VFS.basename(f), detail: f, value: f })),
      { label: 'Importar do dispositivo…', detail: `copia para ${await this.importDir()}`, value: IMPORT },
    ]);
    if (v !== IMPORT) return v;
    return this.importFile();
  }

  /** where imported assets go: projects with a content pipeline folder (Content/Content.mgcb) load from there */
  private async importDir(): Promise<string> {
    return (await this.files()).some((f) => /^Content\/[^/]+\.mgcb$/i.test(f)) ? 'Content/assets/' : 'assets/';
  }

  private async importFile(): Promise<string | null> {
    const dir = await this.importDir();
    return new Promise((res) => {
      const input = h('input', { type: 'file' }) as HTMLInputElement;
      input.addEventListener('change', async () => {
        const f = input.files?.[0];
        if (!f) return res(null);
        const rel = dir + f.name.replace(/[^\w.\-]+/g, '_');
        await this.ctx.fs.write(this.ctx.project.abs(rel), new Uint8Array(await f.arrayBuffer()));
        this.fileCache = null;
        res(rel);
      });
      input.click();
    });
  }

  async syncSpriteSize(o: SceneObject) {
    const a = o.sprite?.asset;
    if (!a) return;
    if (ATLAS_RE.test(a)) { const at = await this.assets.atlasAsync(a); if (at) await this.assets.imageAsync(at.image); }
    else await this.assets.imageAsync(a);
    const [w, hh] = this.viewport.size(o);
    if (o.width !== w || o.height !== hh) { o.width = w; o.height = hh; this.store.markDirty(); }
    this.store.emit('structure');
  }

  private animCache = new Map<string, string[]>();
  /** clip names from .anim.json files (animation tool) that use this atlas; loads lazily */
  animClips(atlas: string): string[] {
    if (!this.animCache.has(atlas)) {
      this.animCache.set(atlas, []);
      void (async () => {
        const out: string[] = [];
        for (const f of (await this.files()).filter((x) => /\.anim\.json$/i.test(x))) {
          try {
            const a = JSON.parse(await this.ctx.fs.readText(this.ctx.project.abs(f)));
            if (String(a?.atlas ?? '').replace(/^\/+/, '') === atlas && Array.isArray(a.clips)) for (const c of a.clips) if (c?.name) out.push(String(c.name));
          } catch { /* ignore */ }
        }
        this.animCache.set(atlas, out);
        if (out.length && !this.disposed) this.store.emit('structure');
      })();
    }
    return this.animCache.get(atlas)!;
  }

  /* ----------------------------------------------------------- objects */

  async addObjectMenu() {
    const types = ['sprite', 'rect', 'circle', 'text', 'tilemap', 'emitter', 'sound', 'empty'];
    const type = this.tilemapMode
      ? await this.ctx.notify.pick('Adicionar objeto ao mapa', [{ label: 'Objeto (área)', value: 'rect' }, { label: 'Objeto com sprite', value: 'sprite' }])
      : await this.ctx.notify.pick('Adicionar objeto', [
        ...types.map((t) => ({ label: OBJECT_LABELS[t], value: t })),
        { label: 'Controles virtuais', value: 'controls' },
        { label: 'Instância de prefab', value: 'prefab' },
      ]);
    if (!type) return;
    if (type === 'controls') return controlKit(this);
    if (type === 'prefab') return prefabLibrary(this);
    const pickers: Record<string, [RegExp, string]> = {
      sprite: [new RegExp(IMAGE_RE.source + '|' + ATLAS_RE.source, 'i'), 'Imagem ou atlas'],
      tilemap: [/\.tilemap\.json$/i, 'Tilemap (.tilemap.json)'],
      emitter: [/\.particles\.json$/i, 'Partículas (.particles.json)'],
      sound: [AUDIO_RE, 'Áudio'],
    };
    let asset = '';
    if (pickers[type]) {
      const p = await this.pickAsset(...pickers[type]);
      if (p == null) return;
      asset = p;
    }
    const s = this.store;
    const layer = s.layer();
    if (layer.locked) { this.ctx.notify.warn(`A camada "${layer.name}" está travada`); return; }
    const [cx, cy] = this.viewport.center();
    const g = s.opts.snap ? s.opts.grid : 1;
    const base = asset ? VFS.basename(asset).replace(/\.(tilemap|particles|atlas)?\.?\w+$/i, '') || OBJECT_LABELS[type] : OBJECT_LABELS[type];
    const o = newObject(type, Math.round(cx / g) * g, Math.round(cy / g) * g, uniqueName(s.doc, base));
    if (type === 'sprite') o.sprite!.asset = asset;
    if (type === 'tilemap') { o.tilemap!.asset = asset; const t = asset ? await this.assets.tilemapAsync(asset) : null; if (t) { o.x = 0; o.y = 0; } }
    if (type === 'emitter') o.emitter!.asset = asset;
    if (type === 'sound') o.props.asset = asset;
    if (this.tilemapMode) {
      // Tiled object: top-left anchored rectangle with a type and free properties
      const t = await this.assets.tilemapAsync(this.filePath);
      const tw = t?.tileW ?? 16, th = t?.tileH ?? 16;
      o.originX = 0; o.originY = 0;
      o.x = Math.round(cx / tw) * tw; o.y = Math.round(cy / th) * th;
      o.width = tw; o.height = th;
      if (type === 'rect') o.color = '#4fa3ff55';
      const kind = await this.ctx.notify.prompt('Tipo do objeto (ex.: porta, spawn, npc):', '') ?? '';
      (o as any).tiled = { id: 0, type: kind.trim(), name: '' };
      o.tags = kind.trim() ? [kind.trim()] : [];
      o.name = uniqueName(s.doc, kind.trim() || base);
    }
    s.edit(() => layer.objects.push(o), 'structure');
    s.select([o.id]);
    this.showTab('insp');
    if (type === 'sprite' && !this.tilemapMode) await this.syncSpriteSize(o);
  }

  addCollider(o: SceneObject, shape: SceneCollider['shape']) {
    const [w, hh] = this.viewport.size(o);
    this.store.edit(() => { o.collider = defaultCollider(o, w, hh, shape); if (o.type === 'rect' || o.type === 'circle') o.collider.body = 'static'; }, 'structure');
    this.store.tool = 'collider';
    this.refreshToolbar();
  }

  async newScript(o: SceneObject) {
    const fw = this.ctx.project.framework;
    const ext = fw?.sourceExtensions[0] ?? '.lua';
    const safe = o.name.replace(/[^\w]+/g, '_').replace(/^_+|_+$/g, '') || 'objeto';
    const rel = await this.ctx.notify.prompt('Caminho do script:', `scripts/${ext === '.cs' ? safe.charAt(0).toUpperCase() + safe.slice(1) : safe.toLowerCase()}${ext}`);
    if (!rel) return;
    const abs = this.ctx.project.abs(rel);
    if (!(await this.ctx.fs.exists(abs))) await this.ctx.fs.write(abs, scriptTemplate(ext, o.name, this.store.doc.name, VFS.basename(rel).replace(/\.\w+$/, '')));
    this.store.edit(() => { o.script = rel; }, 'structure');
    this.ctx.notify.info(`Script associado: ${rel}`, { label: 'Abrir', run: () => void this.ctx.workbench.openFile(rel) });
  }

  deleteSelected() {
    const s = this.store;
    const roots = s.roots();
    if (!roots.length) return;
    s.edit(() => {
      for (const o of roots) { const l = locate(s.doc, o.id); if (l) l.list.splice(l.list.indexOf(l.obj), 1); }
      if (s.doc.camera.follow && !locate(s.doc, s.doc.camera.follow)) delete s.doc.camera.follow;
    }, 'structure');
    s.select([]);
  }

  /** objects with transforms baked to world space (for the clipboard) */
  private worldClones(): SceneObject[] {
    const s = this.store;
    return s.roots().map((o) => { const c: SceneObject = JSON.parse(JSON.stringify(o)); setFromMatrix(c, s.world(o.id)); return c; });
  }

  copy() {
    const list = this.worldClones();
    if (!list.length) return;
    localStorage.setItem(CLIP_KEY, JSON.stringify(list));
    this.ctx.notify.info(`${list.length} objeto(s) copiado(s)`);
  }

  paste(parentId?: string) {
    const s = this.store;
    let list: SceneObject[];
    try { list = JSON.parse(localStorage.getItem(CLIP_KEY) ?? '[]'); } catch { list = []; }
    if (!list.length) { this.ctx.notify.warn('Área de transferência vazia'); return; }
    const parent = parentId ? locate(s.doc, parentId) : null;
    const layer = parent?.layer ?? s.layer();
    const off = s.opts.grid || 16;
    const fresh = list.map((o) => { const c = cloneFresh(o); c.x += off; c.y += off; c.name = uniqueName(s.doc, c.name); return c; });
    s.edit(() => {
      for (const c of fresh) {
        if (parent) {
          const m = mul(invert(s.world(parent.obj.id)), localMatrix(c));
          setFromMatrix(c, m);
          (parent.obj.children ??= []).push(c);
        } else layer.objects.push(c);
      }
    }, 'structure');
    s.select(fresh.map((c) => c.id));
  }

  duplicate() {
    const s = this.store;
    const roots = s.roots();
    if (!roots.length) return;
    const off = s.opts.grid || 16;
    const ids: string[] = [];
    s.edit(() => {
      for (const o of roots) {
        const l = locate(s.doc, o.id); if (!l) continue;
        const c = cloneFresh(o);
        c.name = uniqueName(s.doc, o.name);
        const [wx, wy] = s.worldPos(o.id);
        l.list.splice(l.list.indexOf(o) + 1, 0, c);
        s.setWorldPos(c, wx + off, wy + off);
        ids.push(c.id);
      }
    }, 'structure');
    s.select(ids);
  }

  /** move an object in the tree keeping its world transform */
  moveTo(id: string, t: DropTarget) {
    const s = this.store;
    const src = locate(s.doc, id);
    if (!src) return;
    if (t.kind === 'obj') {
      if (t.id === id || isAncestor(src.obj, t.id)) { this.ctx.notify.warn('Não dá para colocar um objeto dentro dele mesmo'); return; }
    }
    s.edit(() => {
      const world = s.world(id);
      src.list.splice(src.list.indexOf(src.obj), 1);
      let parentWorld: Mat = [1, 0, 0, 1, 0, 0];
      if (t.kind === 'layer') {
        s.doc.layers.find((l) => l.id === t.layerId)?.objects.push(src.obj);
        s.activeLayer = t.layerId;
      } else {
        const dst = locate(s.doc, t.id);
        if (!dst) { src.list.splice(src.index, 0, src.obj); return; }
        if (t.where === 'inside') {
          (dst.obj.children ??= []).push(src.obj);
          parentWorld = s.world(dst.obj.id);
        } else {
          const i = dst.list.indexOf(dst.obj);
          dst.list.splice(t.where === 'before' ? i : i + 1, 0, src.obj);
          if (dst.parent) parentWorld = s.world(dst.parent.id);
        }
      }
      setFromMatrix(src.obj, mul(invert(parentWorld), world));
      // drop empty children arrays
      for (const l of s.doc.layers) walk(l.objects, (o) => { if (o.children && !o.children.length) delete o.children; });
    }, 'structure');
  }

  /* ------------------------------------------------------------ align */

  alignSheet() {
    this.ctx.workbench.sheet('Alinhar / distribuir', (el, close) => {
      el.append(alignButtons(this));
      el.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('.se-btn')) close(); });
    });
  }

  align(kind: 'left' | 'right' | 'hcenter' | 'top' | 'bottom' | 'vcenter' | 'hdist' | 'vdist' | 'scene') {
    const s = this.store, v = this.viewport;
    const objs = s.roots().filter((o) => !s.layerOf(o.id)?.locked);
    if (!objs.length) return;
    const bounds = new Map(objs.map((o) => [o.id, v.boundsOf([o.id])!] as const));
    const ref: [number, number, number, number] = kind === 'scene' || objs.length === 1 ? [0, 0, s.doc.width, s.doc.height] : v.boundsOf(objs.map((o) => o.id))!;
    s.edit(() => {
      const shift = (o: SceneObject, dx: number, dy: number) => { const [x, y] = s.worldPos(o.id); s.setWorldPos(o, x + dx, y + dy); };
      if (kind === 'hdist' || kind === 'vdist') {
        if (objs.length < 3) { this.ctx.notify.warn('Selecione 3 ou mais objetos para distribuir'); return; }
        const ax = kind === 'hdist' ? 0 : 1;
        const c = (b: number[]) => (b[ax] + b[ax + 2]) / 2;
        const sorted = [...objs].sort((a, b) => c(bounds.get(a.id)!) - c(bounds.get(b.id)!));
        const first = c(bounds.get(sorted[0].id)!), last = c(bounds.get(sorted[sorted.length - 1].id)!);
        sorted.forEach((o, i) => {
          const target = first + ((last - first) * i) / (sorted.length - 1);
          const d = target - c(bounds.get(o.id)!);
          shift(o, ax === 0 ? d : 0, ax === 1 ? d : 0);
        });
        return;
      }
      for (const o of objs) {
        const b = bounds.get(o.id)!;
        let dx = 0, dy = 0;
        if (kind === 'left') dx = ref[0] - b[0];
        if (kind === 'right') dx = ref[2] - b[2];
        if (kind === 'hcenter' || kind === 'scene') dx = (ref[0] + ref[2]) / 2 - (b[0] + b[2]) / 2;
        if (kind === 'top') dy = ref[1] - b[1];
        if (kind === 'bottom') dy = ref[3] - b[3];
        if (kind === 'vcenter' || kind === 'scene') dy = (ref[1] + ref[3]) / 2 - (b[1] + b[3]) / 2;
        shift(o, dx, dy);
      }
    }, 'values');
  }

  /* --------------------------------------------------------- keyboard */

  private key(e: KeyboardEvent) {
    const t = e.target as HTMLElement;
    if (t.closest('input, textarea, select')) return;
    const mod = e.ctrlKey || e.metaKey;
    const s = this.store;
    const k = e.key.toLowerCase();
    if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? s.redo() : s.undo(); }
    else if (mod && k === 'y') { e.preventDefault(); s.redo(); }
    else if (mod && k === 'c') { e.preventDefault(); this.copy(); }
    else if (mod && k === 'v') { e.preventDefault(); this.paste(); }
    else if (mod && k === 'd') { e.preventDefault(); this.duplicate(); }
    else if (mod && k === 's') { e.preventDefault(); e.stopPropagation(); void this.save(true); }
    else if (k === 'delete' || k === 'backspace') { e.preventDefault(); this.deleteSelected(); }
    else if (k.startsWith('arrow') && s.selection.length) {
      e.preventDefault();
      const n = e.shiftKey ? 10 : 1;
      const dx = k === 'arrowleft' ? -n : k === 'arrowright' ? n : 0, dy = k === 'arrowup' ? -n : k === 'arrowdown' ? n : 0;
      s.edit(() => { for (const o of s.roots()) { const [x, y] = s.worldPos(o.id); s.setWorldPos(o, x + dx, y + dy); } });
    }
  }
}

function scriptTemplate(ext: string, objName: string, sceneName: string, className: string): string {
  if (ext === '.cs') {
    const cls = className.replace(/[^\w]/g, '_');
    return `// Comportamento do objeto "${objName}" (cena "${sceneName}")\n// Associado pelo editor de cenas: veja o código gerado da cena para saber como é chamado.\npublic class ${cls}\n{\n    public void Init(object obj)\n    {\n    }\n\n    public void Update(object obj, float dt)\n    {\n    }\n}\n`;
  }
  if (ext === '.lua') {
    return `-- Comportamento do objeto "${objName}" (cena "${sceneName}")\n-- Associado pelo editor de cenas: veja o código gerado da cena para saber como é chamado.\nlocal M = {}\n\nfunction M.init(obj)\nend\n\nfunction M.update(obj, dt)\nend\n\nreturn M\n`;
  }
  return `// Comportamento do objeto "${objName}" (cena "${sceneName}")\n`;
}
