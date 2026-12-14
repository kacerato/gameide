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
import { Explorer, fileIcon } from './explorer';
import { sheet } from './sheets';
import { feedback, themeToggle } from './theme';
import { frameworkMark } from './frameworks';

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
  private history: string[] = [];
  private wide = matchMedia('(min-width: 820px)');
  private split = settings.get<boolean>('ui.split', true);
  private treePinned = true;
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
    this.drawer.inert = true;
    this.drawer.addEventListener('keydown', e => { if (e.key === 'Escape') this.toggleDrawer(false); });
    root.append(this.topbar, this.panelHost, this.nav, this.drawer, h('div', { class: 'drawer-back', onclick: () => this.toggleDrawer(false) }));
    this.wide.addEventListener('change', () => {
      this.treePinned = true;
      this.toggleDrawer(false);
      if (this.mounted.size && project.isOpen) this.layoutPanels();
    });
    this.toggleDrawer(false);
    this.registerCorePanels();
    this.renderTopbar();
    events.on('registry:changed', () => this.renderNav());
    events.on('project:opened', () => { this.history = []; this.current = 'code'; this.renderTopbar(); this.explorer.refresh(); });
    events.on('project:manifest', () => this.renderTopbar());
    events.on('settings:changed', ({key}) => { if (key === 'editor.accessoryBar') this.updateCodeVisibility(); if (key === 'ui.split') { this.split = settings.get<boolean>('ui.split',true); this.layoutPanels(); } });
    events.on('preview:status', () => this.renderTopbar());
    events.on('fs:changed', (e: { path: string; kind: string; to?: string }) => this.onFsChanged(e));
  }

  /* ================================================================ panels */

  private registerCorePanels() {
    const codePanel: PanelContribution = {
      id: 'code', title: 'Código', icon: 'code', location: 'nav', order: 0,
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
    this.editor.onRename = () => void this.rename();
    this.editor.onDefinition = () => void this.goToDefinition();
    this.renderAccessory();
    this.renderEmpty();
    el.append(this.tabStrip, this.editorWrap, this.customHost, this.emptyState, this.accessory);
    this.updateCodeVisibility();
  }

  private renderEmpty() {
    this.emptyState.replaceChildren(
      h('div', { class: 'empty-inner' },
        h('img', {src:'./brand/symbol.svg', alt:'', width:56}), h('b',null,'Nenhum arquivo aberto'),
        h('button', { class: 'btn', onclick: () => this.toggleDrawer(true) }, icon('files'), ' Abrir arquivos'),
        project.manifest && h('button', { class: 'btn', onclick: () => this.openFile(project.manifest!.entry) }, 'Abrir ', project.manifest.entry)));
  }

  private renderAccessory() {
    const k = (name:string, title:string, run:() => void, text?:string) => h('button', {
      class:'akey' + (name === 'tab' ? ' wide' : ''), title, 'aria-label':title,
      onmousedown:(e:Event)=>e.preventDefault(), onclick:run,
    }, text ?? icon(name));
    const key = (name: Parameters<CodeEditor['key']>[0]) => () => this.editor.key(name);
    this.accessory.replaceChildren(
      h('div',{class:'akeys'},
        k('tab','Tabulação',key('tab'),'Tab'),k('arrow-left','Mover à esquerda',key('left')),k('arrow-right','Mover à direita',key('right')),
        ...['(', ')', '{', '}', '[', ']', '=', '.', ',', ':', '"', "'", '+', '-', '*', '/', '<', '>', '#', '_', '~', ';', '!', '&', '|'].map(c=>k('',c,()=>this.editor.insert(c),c))),
      h('div',{class:'akeys actions'},
        k('undo','Desfazer',key('undo')),k('redo','Refazer',key('redo')),
        k('copy','Copiar (sem seleção copia a linha)',()=>void this.editor.clipboard('copy')),k('cut','Recortar',()=>void this.editor.clipboard('cut')),
        k('paste','Colar',()=>void this.editor.clipboard('paste')),k('selectall','Selecionar tudo',()=>void this.editor.clipboard('all')),k('autocomplete','Autocompletar',key('complete')),
        k('search','Buscar e substituir',key('search')),k('comment','Comentar',key('comment')),k('format','Formatar',()=>void this.editor.format()),
        k('outline','Estrutura do arquivo',()=>this.showOutline()),k('target','Ir para a definição',()=>void this.goToDefinition()),
        k('pencil','Renomear',()=>void this.rename()),k('refactor','Refatorar',()=>void this.codeActions()),k('save','Salvar',()=>void this.editor.save())));
    this.accessory.hidden = !settings.get('editor.accessoryBar');
  }

  private renderNav() {
    const panels = this.navigation();
    this.nav.replaceChildren(
      ...panels.map((p) => h('button', { class: 'nav-btn' + (this.current === p.id ? ' on' : ''), onclick: () => this.showPanel(p.id), 'aria-current': this.current === p.id ? 'page' : null },
        icon(p.id === 'preview' ? 'gamepad' : p.icon), h('small', null, p.title))),
      h('button', { class: 'nav-btn' + (panels.some((p) => p.id === this.current) ? '' : ' on'), onclick: () => this.showMore() },
        icon('more'), h('small', null, 'Mais')),
    );
  }

  private showMore() {
    const navIds = new Set(this.navigation().map((p) => p.id));
    const items = registry.panels.filter((p) => !navIds.has(p.id)).sort((a, b) => (a.order ?? 50) - (b.order ?? 50));
    this.sheet('Mais', (el, close) => {
      el.append(
        h('button',{class:'command-quick',onclick:()=>{close();void this.commandPalette();}},icon('command'),'Comandos e arquivos',icon('search')),
        h('div',{class:'grid-menu'},...items.map(p=>h('button',{
          class:'grid-item'+(p.id===this.current?' here':''),onclick:()=>{close();this.showPanel(p.id);},
        },icon(this.panelIcon(p),'big'),h('span',null,p.title)))));

    });
  }

  private panelIcon(p:PanelContribution) {
    if (p.id === 'profiler' || p.id === 'problems') return p.id;
    return p.id === 'marketplace' ? 'community' : p.icon;
  }

  private ensurePanel(p: PanelContribution) {
    if (this.mounted.has(p.id)) return;
    const el = h('section', { class: 'panel panel-' + p.id, 'aria-label': p.title });
    this.panelHost.append(el);
    this.mounted.set(p.id, { el, p, d: p.mount(el, createContext(p.id)) });
  }

  private navigation() {
    return registry.panels.filter(p => p.location === 'nav').sort((a, b) => (a.order ?? 50) - (b.order ?? 50)).slice(0, 5);
  }

  private layoutPanels() {
    const pair = this.wide.matches && this.split;
    const right = this.current === 'code' ? 'preview' : this.current;
    if (pair) {
      const secondary = registry.panels.find(p => p.id === right);
      if (secondary) this.ensurePanel(secondary);
    }
    this.panelHost.classList.toggle('paired', pair);
    for (const [id, m] of this.mounted) {
      m.el.hidden = pair ? id !== 'code' && id !== right : id !== this.current;
    }
    this.renderNav();
    this.renderTopbar();
    this.editor?.view.requestMeasure();
  }

  showPanel(id: string, returning = false): void {
    const p = registry.panels.find(x => x.id === id);
    if (!p) { this.notify.warn('Painel ' + id + ' não está instalado'); return; }
    if (id !== this.current && !returning) {
      if (this.navigation().some(x => x.id === id)) this.history = [];
      else this.history = [...this.history.slice(-10), this.current];
    }
    this.ensurePanel(p);
    this.current = id;
    this.layoutPanels();
    p.onShow?.();
    events.emit('panel:shown', { id });
  }
  activePanel() { return this.current; }

  /* ================================================================ topbar */

  renderTopbar() {
    const m = project.manifest;
    const fw = project.framework;
    const st = preview.status;
    const running = st === 'running' || st === 'paused' || st === 'booting';
    const panel = this.mounted.get(this.current)?.p;
    const more = panel && !this.navigation().some(p => p.id === panel.id);
    if (more) {
      const name = this.panelIcon(panel);
      this.topbar.replaceChildren(
        h('button', {class:'tb-btn', title:'Voltar', onclick:() => this.showPanel(this.history.pop() || 'code', true)}, icon('back')),
        h('h1', {class:'panel-heading'}, icon(name), h('span', null, panel.title)),
        themeToggle(), h('button', {class:'tb-btn', title:'Mais painéis', onclick:() => this.showMore()}, icon('more')));
      return;
    }
    this.topbar.replaceChildren(
      h('button', { class: 'tb-btn', onclick: () => this.toggleDrawer(), title: 'Arquivos' }, icon('files')),
      h('button', { class: 'tb-title', title:'Todos os projetos', onclick: () => events.emit('app:projects', {}) },
        h('b', null, m?.name ?? 'GameIDE'),
        fw && h('span', { class: 'fw-badge' }, frameworkMark(fw.id), fw.name)),
      ...(this.wide.matches ? [themeToggle(), h('button', {class:'tb-btn' + (this.split ? ' on' : ''),
        'aria-pressed':String(this.split), title:'Dividir a tela', onclick:() => {
          settings.set('ui.split', !this.split);
        }}, icon(this.split ? 'split-view' : 'tablet-layout'))] : []),
      h('button', { class: 'tb-btn', onclick: () => this.commandPalette(), title: 'Comandos' }, icon('search')),
      running
        ? h('button', { class: 'tb-btn run on', onclick: () => { feedback(); preview.stop(); }, title: 'Parar' }, icon('stop'), 'Parar')
        : h('button', { class: 'tb-btn run', onclick: () => { feedback(); void this.run(); }, title: 'Executar' }, icon('play'), 'Executar'),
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
    if (this.wide.matches && open !== false) this.treePinned = open ?? !this.treePinned;
    const pinned = this.wide.matches && this.treePinned;
    const v = !this.wide.matches && (open ?? !this.root.classList.contains('drawer-open'));
    this.root.classList.toggle('pinned', pinned);
    this.root.classList.toggle('drawer-open', v);
    this.drawer.inert = !v && !pinned;
    this.panelHost.inert = this.nav.inert = this.topbar.inert = v;
    if (v) { void this.explorer.refresh(); this.drawer.querySelector('button')?.focus({preventScroll:true}); }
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
      const el = h('div', { class: 'tab' + (t.path === this.activeTab ? ' on' : '') },
        h('button', {class:'tab-open', title:t.path, onclick: () => this.openFile(t.path)},
          icon(fileIcon(t.path),'fi '+ fileIcon(t.path)), h('span',null,VFS.basename(t.path)), dirty && h('i', {class:'dot', title:'Não salvo'})),
        h('button', { class: 'tab-x', onclick: (e: Event) => { e.stopPropagation(); this.closeFile(t.path); }, 'aria-label': 'Fechar aba' }, icon('close')));
      onLongPress(el, () => this.tabMenu(t));
      return el;
    }));
    if (this.tabs.length) this.tabStrip.append(h('button', {class:'tb-btn add-tab',title:'Novo arquivo',onclick:()=>void this.explorer.newFile('')},icon('plus')));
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
    if (action === 'all') this.closeAll();
    if (action === 'reveal') this.revealInExplorer(t.path);
    if (action === 'text') { this.closeFile(t.path); await this.openFile(t.path, { asText: true }); }
  }

  closeFile(path: string): void {
    const i = this.tabs.findIndex((t) => t.path === path);
    if (i < 0) return;
    const t = this.tabs[i];
    if (t.kind === 'text') { void this.editor.save(path).catch(e => events.emit('editor:save-failed', e)); this.editor.close(path); }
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
  closeAll() {
    this.activeTab = null;
    for (const t of [...this.tabs]) this.closeFile(t.path);
    this.updateCodeVisibility();
  }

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
    if (e.kind === 'delete') for (const t of [...this.tabs]) if (t.path === rel || t.path.startsWith(rel + '/')) {
      if (t.kind === 'text') this.editor.close(t.path);
      this.closeFile(t.path);
    }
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
    const occurrences = (await this.editor.renameSymbol(old))?.changes;
    const nFound = occurrences && Object.values(occurrences).reduce((a,b)=>a+b.length,0);
    const count = nFound ? ' (' + nFound + (nFound === 1 ? ' ocorrência)' : ' ocorrências)') : '';
    const name = await this.notify.prompt(`Renomear '${old}'${count} para`, old);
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
    const {body, close} = sheet(title);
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
