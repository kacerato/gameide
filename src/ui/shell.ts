import { createContext } from '../core/context';
import { events } from '../core/events';
import { VFS, vfs } from '../core/fs';
import { preview } from '../core/preview-controller';
import { project } from '../core/project';
import { registry } from '../core/registry';
import { settings } from '../core/settings';
import type { ActiveEditorInfo, OpenOptions, Workbench } from '../core/workbench';
import type { Disposable, ExtensionContext, Notifier, PanelContribution, WorkspaceEdit } from '../core/types';
import { CodeEditor } from '../editor/code-editor';
import { isTextFile } from '../editor/languages';
import { h, icon, onLongPress } from './dom';
import { Explorer } from './explorer';

interface Tab { path: string; kind: 'text' | 'custom'; el?: HTMLElement; disposable?: Disposable }

/**
 * Vertical, full-screen workbench:
 *   ┌ topbar: project / framework badge / run ┐
 *   │ panel host (Code panel = tabs + editor)  │
 *   │ accessory key bar (code panel only)      │
 *   └ bottom nav: contributed 'nav' panels + More ┘
 */
export class Shell implements Workbench {
  root: HTMLElement;
  private panelHost = h('main', { class: 'panel-host' });
  private nav = h('nav', { class: 'bottom-nav' });
  private topbar = h('header', { class: 'topbar' });
  private mounted = new Map<string, { el: HTMLElement; d?: Disposable | void; p: PanelContribution }>();
  private current = 'code';
  private tabs: Tab[] = [];
  private activeTab: string | null = null;
  private tabStrip = h('div', { class: 'tabstrip' });
  private editorWrap = h('div', { class: 'editor-wrap' });
  private customHost = h('div', { class: 'custom-editor-host' });
  private emptyState = h('div', { class: 'empty' });
  private accessory = h('div', { class: 'accessory' });
  private drawer: HTMLElement;
  editor!: CodeEditor;
  explorer!: Explorer;
  ctx: ExtensionContext;

  constructor(root: HTMLElement, private notify: Notifier) {
    this.root = root;
    this.ctx = createContext('core.shell');
    this.drawer = h('aside', { class: 'drawer' });
    root.append(this.topbar, this.panelHost, this.nav, this.drawer, h('div', { class: 'drawer-back', onclick: () => this.toggleDrawer(false) }));
    this.registerCorePanels();
    this.renderTopbar();
    events.on('registry:changed', () => this.renderNav());
    events.on('project:opened', () => { this.renderTopbar(); this.explorer.refresh(); });
    events.on('preview:status', () => this.renderTopbar());
    events.on('fs:changed', (e: { path: string; kind: string; to?: string }) => this.onFsChanged(e));
  }

  /* ================================================================ panels */

  private registerCorePanels() {
    const codePanel: PanelContribution = {
      id: 'code', title: 'Código', icon: icon('code').textContent!, location: 'nav', order: 0,
      mount: (el) => this.mountCodePanel(el),
      onShow: () => this.editor?.view.requestMeasure(),
    };
    registry.addPanel(codePanel);
  }

  private mountCodePanel(el: HTMLElement) {
    el.classList.add('code-panel');
    const edHost = h('div', { class: 'cm-host' });
    this.editorWrap.append(edHost);
    this.editor = new CodeEditor(edHost, (p) => vfs.readText(project.abs(p)), (p, t) => vfs.write(project.abs(p), t));
    this.editor.onChange = () => this.renderTabs();
    this.renderAccessory();
    this.renderEmpty();
    el.append(this.tabStrip, this.editorWrap, this.customHost, this.emptyState, this.accessory);
    this.updateCodeVisibility();
  }

  private renderEmpty() {
    this.emptyState.replaceChildren(
      h('div', { class: 'empty-inner' },
        h('p', null, 'Nenhum arquivo aberto'),
        h('button', { class: 'btn', onclick: () => this.toggleDrawer(true) }, icon('files'), ' Abrir arquivos'),
        project.manifest && h('button', { class: 'btn', onclick: () => this.openFile(project.manifest!.entry) }, 'Abrir ', project.manifest.entry)));
  }

  private renderAccessory() {
    const k = (label: string, fn: () => void, cls = '') => h('button', { class: 'akey ' + cls, onpointerdown: (e: Event) => { e.preventDefault(); fn(); } }, label);
    const ins = (s: string) => () => this.editor.insert(s);
    this.accessory.replaceChildren(
      h('div', { class: 'akeys' },
        k('⇥', () => this.editor.key('tab')), k('←', () => this.editor.key('left')), k('→', () => this.editor.key('right')),
        ...['(', ')', '{', '}', '[', ']', '=', '.', ',', ':', '"', "'", '+', '-', '*', '/', '<', '>', '#', '_', '~', ';', '!', '&', '|'].map((c) => k(c, ins(c))),
      ),
      h('div', { class: 'akeys actions' },
        k(icon('undo').textContent!, () => this.editor.key('undo')), k(icon('redo').textContent!, () => this.editor.key('redo')),
        k('Aa', () => this.editor.key('complete'), 'wide'), k(icon('search').textContent!, () => this.editor.key('search')),
        k('//', () => this.editor.key('comment')), k(icon('format').textContent!, () => void this.editor.format()),
        k(icon('outline').textContent!, () => this.showOutline()), k(icon('def').textContent!, () => void this.goToDefinition()),
        k(icon('rename').textContent!, () => void this.rename()), k('⚑', () => this.codeActions()),
        k(icon('save').textContent!, () => void this.editor.save()),
      ),
    );
    this.accessory.hidden = !settings.get('editor.accessoryBar');
  }

  private renderNav() {
    const panels = registry.panels.filter((p) => p.location === 'nav').sort((a, b) => (a.order ?? 50) - (b.order ?? 50)).slice(0, 5);
    this.nav.replaceChildren(
      ...panels.map((p) => h('button', { class: 'nav-btn' + (this.current === p.id ? ' on' : ''), onclick: () => this.showPanel(p.id) },
        h('span', { class: 'ico' }, p.icon), h('small', null, p.title))),
      h('button', { class: 'nav-btn' + (panels.some((p) => p.id === this.current) ? '' : ' on'), onclick: () => this.showMore() },
        h('span', { class: 'ico' }, icon('more').textContent!), h('small', null, 'Mais')),
    );
  }

  private showMore() {
    const navIds = new Set(registry.panels.filter((p) => p.location === 'nav').sort((a, b) => (a.order ?? 50) - (b.order ?? 50)).slice(0, 5).map((p) => p.id));
    const items = registry.panels.filter((p) => !navIds.has(p.id)).sort((a, b) => (a.order ?? 50) - (b.order ?? 50));
    this.sheet('Mais', (el, close) => {
      el.append(h('div', { class: 'grid-menu' }, ...items.map((p) => h('button', { class: 'grid-item', onclick: () => { close(); this.showPanel(p.id); } }, h('span', { class: 'ico big' }, p.icon), h('span', null, p.title))),
        h('button', { class: 'grid-item', onclick: () => { close(); this.commandPalette(); } }, h('span', { class: 'ico big' }, '⌘'), h('span', null, 'Comandos'))));
    });
  }

  showPanel(id: string): void {
    const p = registry.panels.find((x) => x.id === id);
    if (!p) { this.notify.warn(`Painel ${id} não está instalado`); return; }
    for (const [pid, m] of this.mounted) m.el.hidden = pid !== id;
    let m = this.mounted.get(id);
    if (!m) {
      const el = h('section', { class: `panel panel-${id}` });
      this.panelHost.append(el);
      m = { el, p, d: p.mount(el, createContext(id)) };
      this.mounted.set(id, m);
    }
    m.el.hidden = false;
    this.current = id;
    p.onShow?.();
    this.renderNav();
    events.emit('panel:shown', { id });
  }
  activePanel() { return this.current; }

  /* ================================================================ topbar */

  renderTopbar() {
    const m = project.manifest;
    const fw = project.framework;
    const st = preview.status;
    const running = st === 'running' || st === 'paused' || st === 'booting';
    this.topbar.replaceChildren(
      h('button', { class: 'tb-btn', onclick: () => this.toggleDrawer(), title: 'Arquivos' }, icon('files')),
      h('div', { class: 'tb-title', onclick: () => events.emit('app:projects', {}) },
        h('b', null, m?.name ?? 'GameIDE'),
        fw && h('span', { class: 'fw-badge', style: { background: fw.color ?? '#555' } }, fw.icon ?? '', ' ', fw.name)),
      h('button', { class: 'tb-btn', onclick: () => this.commandPalette(), title: 'Comandos' }, icon('search')),
      running
        ? h('button', { class: 'tb-btn run on', onclick: () => preview.stop(), title: 'Parar' }, icon('stop'))
        : h('button', { class: 'tb-btn run', onclick: () => this.run(), title: 'Executar' }, icon('play')),
    );
  }

  async run(opts: { stopOnEntry?: boolean } = {}) {
    await this.saveAll();
    if (registry.panels.some((p) => p.id === 'preview')) this.showPanel('preview');
    try { await preview.start(opts); } catch (e: any) { this.notify.error(e.message ?? String(e)); }
  }

  /* ================================================================ drawer */

  mountExplorer() {
    this.explorer = new Explorer(this, this.notify);
    this.drawer.append(this.explorer.el);
  }
  toggleDrawer(open?: boolean) {
    const v = open ?? !this.root.classList.contains('drawer-open');
    this.root.classList.toggle('drawer-open', v);
    if (v) this.explorer.refresh();
  }
  revealInExplorer(path: string) { this.toggleDrawer(true); this.explorer.reveal(path); }

  /* ================================================================== tabs */

  async openFile(path: string, opts: OpenOptions = {}): Promise<void> {
    if (!project.isOpen) return;
    this.toggleDrawer(false);
    if (this.current !== 'code') this.showPanel('code');
    const custom = !opts.asText ? registry.editorFor(path) : undefined;
    let tab = this.tabs.find((t) => t.path === path);
    if (!tab) {
      if (custom) {
        const el = h('div', { class: 'custom-editor' });
        this.customHost.append(el);
        tab = { path, kind: 'custom', el };
        try { tab.disposable = custom.open(el, path, createContext(custom.id)); }
        catch (e: any) { this.notify.error(`Erro ao abrir ${path}: ${e.message}`); el.remove(); return; }
      } else if (isTextFile(path)) {
        tab = { path, kind: 'text' };
      } else {
        this.notify.warn(`Nenhum editor para ${VFS.basename(path)}. Instale uma extensão de assets.`);
        return;
      }
      this.tabs.push(tab);
    }
    this.activeTab = path;
    if (tab.kind === 'text') await this.editor.open(path, opts);
    this.updateCodeVisibility();
    this.renderTabs();
    events.emit('editor:opened', { path });
  }

  private updateCodeVisibility() {
    const t = this.tabs.find((x) => x.path === this.activeTab);
    this.editorWrap.hidden = t?.kind !== 'text';
    this.customHost.hidden = t?.kind !== 'custom';
    for (const x of this.tabs) if (x.el) x.el.hidden = x !== t;
    this.emptyState.hidden = !!t;
    this.accessory.hidden = t?.kind !== 'text' || !settings.get('editor.accessoryBar');
    if (!t) this.renderEmpty();
  }

  renderTabs() {
    this.tabStrip.replaceChildren(...this.tabs.map((t) => {
      const dirty = t.kind === 'text' && this.editor.isDirty(t.path);
      const el = h('div', { class: 'tab' + (t.path === this.activeTab ? ' on' : ''), onclick: () => this.openFile(t.path) },
        h('span', null, VFS.basename(t.path)), dirty && h('i', { class: 'dot' }),
        h('button', { class: 'tab-x', onclick: (e: Event) => { e.stopPropagation(); this.closeFile(t.path); } }, '×'));
      onLongPress(el, () => this.tabMenu(t));
      return el;
    }));
    this.tabStrip.querySelector('.tab.on')?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }

  private async tabMenu(t: Tab) {
    const action = await this.notify.pick(VFS.basename(t.path), [
      { label: 'Fechar', value: 'close' }, { label: 'Fechar outras', value: 'others' }, { label: 'Fechar todas', value: 'all' },
      { label: 'Mostrar no explorador', value: 'reveal' },
      ...(t.kind === 'custom' ? [{ label: 'Abrir como texto', value: 'text' }] : []),
    ]);
    if (action === 'close') this.closeFile(t.path);
    if (action === 'others') for (const x of [...this.tabs]) if (x !== t) this.closeFile(x.path);
    if (action === 'all') for (const x of [...this.tabs]) this.closeFile(x.path);
    if (action === 'reveal') this.revealInExplorer(t.path);
    if (action === 'text') { this.closeFile(t.path); await this.openFile(t.path, { asText: true }); }
  }

  closeFile(path: string): void {
    const i = this.tabs.findIndex((t) => t.path === path);
    if (i < 0) return;
    const t = this.tabs[i];
    if (t.kind === 'text') { void this.editor.save(path); this.editor.close(path); }
    t.disposable?.dispose(); t.el?.remove();
    this.tabs.splice(i, 1);
    if (this.activeTab === path) {
      const next = this.tabs[Math.min(i, this.tabs.length - 1)];
      this.activeTab = null;
      if (next) void this.openFile(next.path); else this.updateCodeVisibility();
    }
    this.renderTabs();
  }
  openFiles() { return this.tabs.map((t) => t.path); }
  closeAll() { for (const t of [...this.tabs]) this.closeFile(t.path); }

  async saveAll() { await this.editor?.saveAll(); }

  activeEditor(): ActiveEditorInfo | null {
    const t = this.tabs.find((x) => x.path === this.activeTab);
    if (!t || t.kind !== 'text') return null;
    const v = this.editor.view;
    return {
      path: t.path,
      text: () => v.state.doc.toString(),
      selection: () => { const s = v.state.selection.main; return { from: s.from, to: s.to, text: v.state.sliceDoc(s.from, s.to) }; },
      insert: (s) => this.editor.insert(s),
      replace: (from, to, s) => v.dispatch({ changes: { from, to, insert: s } }),
      symbols: () => this.editor.symbols(),
    };
  }

  private async onFsChanged(e: { path: string; kind: string; to?: string }) {
    if (!project.isOpen || !e.path.startsWith(project.root! + '/')) return;
    const rel = project.rel(e.path);
    if (e.kind === 'write' && this.editor?.has(rel)) await this.editor.reloadFromDisk(rel);
    if (e.kind === 'delete') for (const t of [...this.tabs]) if (t.path === rel || t.path.startsWith(rel + '/')) this.closeFile(t.path);
    if (e.kind === 'rename' && e.to) {
      const to = project.rel(e.to);
      for (const t of this.tabs) if (t.path === rel) { t.path = to; if (t.kind === 'text') this.editor.renamed(rel, to); if (this.activeTab === rel) this.activeTab = to; }
      this.renderTabs();
    }
    if (e.kind === 'write' && preview.active && (preview.status === 'running' || preview.status === 'paused')) {
      void preview.hotReload([{ path: rel, data: await vfs.readBinary(e.path) }]);
    }
    if (rel === 'gameide.json') { try { project.manifest = JSON.parse(await vfs.readText(e.path)); this.renderTopbar(); } catch { /* invalid json while typing */ } }
    this.explorer?.scheduleRefresh();
  }

  /* ======================================================== code actions */

  private showOutline() {
    const syms = this.editor.symbols();
    if (!syms.length) { this.notify.info('Nenhum símbolo encontrado'); return; }
    void this.notify.pick('Estrutura do arquivo', syms.map((s) => ({ label: s.name, detail: `${s.kind} ${s.detail ?? ''}`, value: s.from }))).then((off) => {
      if (off != null && this.activeTab) void this.editor.open(this.activeTab, { offset: off });
    });
  }

  private async goToDefinition() {
    const d = await this.editor.goToDefinition();
    if (!d) { this.notify.info('Definição não encontrada'); return; }
    await this.openFile(d.file, { offset: d.offset });
  }

  private async rename() {
    const v = this.editor.view;
    const pos = v.state.selection.main.head;
    const word = v.state.wordAt(pos);
    if (!word) return;
    const old = v.state.sliceDoc(word.from, word.to);
    const name = await this.notify.prompt(`Renomear '${old}' para:`, old);
    if (!name || name === old) return;
    const edit = await this.editor.renameSymbol(name);
    if (!edit) { this.notify.warn('Não foi possível renomear'); return; }
    const n = await this.applyWorkspaceEdit(edit);
    this.notify.info(`${n} ocorrência(s) renomeada(s)`);
  }

  async applyWorkspaceEdit(edit: WorkspaceEdit): Promise<number> {
    let count = 0;
    for (const [file, edits] of Object.entries(edit.changes)) {
      count += edits.length;
      if (this.editor.applyEdits(file, edits)) continue;
      const abs = project.abs(file);
      let text = await vfs.readText(abs);
      for (const e of [...edits].sort((a, b) => b.from - a.from)) text = text.slice(0, e.from) + e.insert + text.slice(e.to);
      await vfs.write(abs, text);
    }
    return count;
  }

  private async codeActions() {
    const { langFacade } = await import('../editor/services');
    const v = this.editor.view;
    const s = v.state.selection.main;
    const acts = langFacade.codeActions(this.editor.language(), { file: this.activeTab!, text: v.state.doc.toString(), offset: s.head, project: project.context(), selFrom: s.from, selTo: s.to });
    if (!acts.length) { this.notify.info('Selecione um trecho para refatorar'); return; }
    const a = await this.notify.pick('Refatorar', acts.map((x) => ({ label: x.title, value: x })));
    const edit = await a?.run();
    if (edit) await this.applyWorkspaceEdit(edit);
  }

  /* ================================================================ misc */

  sheet(title: string, build: (el: HTMLElement, close: () => void) => void): () => void {
    const body = h('div', { class: 'sheet-body' });
    const back = h('div', { class: 'modal-back' });
    const close = () => back.remove();
    const sheet = h('div', { class: 'modal sheet' }, h('div', { class: 'sheet-head' }, h('b', null, title), h('button', { class: 'tb-btn', onclick: close }, '✕')), body);
    back.append(sheet);
    back.addEventListener('pointerdown', (e) => { if (e.target === back) close(); });
    this.root.append(back);
    build(body, close);
    return close;
  }

  showDocs(query: string) {
    if (!registry.panels.some((p) => p.id === 'docs')) return;
    this.showPanel('docs');
    events.emit('docs:search', { query });
  }

  async runCommand(id: string, ...args: unknown[]) {
    const c = registry.commands.find((x) => x.id === id);
    if (!c) throw new Error(`Comando ${id} não existe`);
    return c.run(createContext(id), ...args);
  }

  async commandPalette() {
    const items = [
      ...registry.commands.map((c) => ({ label: (c.category ? c.category + ': ' : '') + c.title, detail: c.keybinding, value: () => this.runCommand(c.id) })),
      ...registry.panels.map((p) => ({ label: `Painel: ${p.title}`, value: () => this.showPanel(p.id) as unknown })),
    ];
    if (project.isOpen) {
      const files = (await vfs.walk(project.root!)).map((f) => project.rel(f));
      items.push(...files.map((f) => ({ label: f, detail: 'arquivo', value: () => this.openFile(f) as unknown })));
    }
    const run = await this.notify.pick('Comandos e arquivos', items);
    await run?.();
  }
}
