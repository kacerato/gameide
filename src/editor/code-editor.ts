import { keepDraft, clearDraft } from '../ui/recovery';
import { EditorState, StateEffect, StateField, RangeSet, type Extension, Compartment } from '@codemirror/state';
import {
  EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection,
  gutter, GutterMarker, Decoration, type DecorationSet, tooltips, hoverTooltip, showTooltip, type Tooltip, rectangularSelection, crosshairCursor,
} from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab, undo, redo, toggleComment } from '@codemirror/commands';
import { bracketMatching, foldGutter, foldKeymap, indentOnInput, indentUnit, syntaxHighlighting, defaultHighlightStyle } from '@codemirror/language';
import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap, snippetCompletion, startCompletion, type Completion, type CompletionResult } from '@codemirror/autocomplete';
import { linter, lintGutter, setDiagnostics, type Diagnostic as CMDiagnostic, forceLinting } from '@codemirror/lint';
import { search, searchKeymap, openSearchPanel, highlightSelectionMatches } from '@codemirror/search';
import { editorTheme } from './theme';
import { feedback } from '../ui/theme';
import { onLongPress } from '../ui/dom';
import { sheet } from '../ui/sheets';
import { debug } from '../core/debug';
import { events } from '../core/events';
import { project } from '../core/project';
import { settings } from '../core/settings';
import type { ApiDoc, Diagnostic, RuntimeEvent } from '../core/types';
import { cmLanguage, languageOf } from './languages';
import { langFacade } from './services';
import { chainBefore, offsetOf, wordBefore } from './text-utils';

/* ------------------------------------------------------------ breakpoints */

class BreakpointMarker extends GutterMarker {
  constructor(readonly cond: boolean, readonly disabled: boolean) { super(); }
  override eq(o: BreakpointMarker) { return o.cond === this.cond && o.disabled === this.disabled; }
  override toDOM() {
    const d = document.createElement('div');
    d.className = 'cm-bp' + (this.cond ? ' cond' : '') + (this.disabled ? ' off' : '');
    return d;
  }
}
const bpEffect = StateEffect.define<RangeSet<GutterMarker>>();
const bpField = StateField.define<RangeSet<GutterMarker>>({
  create: () => RangeSet.empty,
  update(v, tr) {
    v = v.map(tr.changes);
    for (const e of tr.effects) if (e.is(bpEffect)) v = e.value;
    return v;
  },
});

/* ------------------------------------------------- debugger current line */
const execEffect = StateEffect.define<number | null>();
const execField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(v, tr) {
    v = v.map(tr.changes);
    for (const e of tr.effects) if (e.is(execEffect)) {
      if (e.value == null) v = Decoration.none;
      else {
        const line = tr.state.doc.line(Math.min(Math.max(1, e.value), tr.state.doc.lines));
        v = Decoration.set([Decoration.line({ class: 'cm-exec-line' }).range(line.from)]);
      }
    }
    return v;
  },
  provide: (f) => EditorView.decorations.from(f),
});

/* ------------------------------------------------------ signature tooltip */
const sigEffect = StateEffect.define<Tooltip | null>();
const sigField = StateField.define<Tooltip | null>({
  create: () => null,
  update(v, tr) {
    for (const e of tr.effects) if (e.is(sigEffect)) return e.value;
    return tr.docChanged || tr.selection ? v : v;
  },
  provide: (f) => showTooltip.from(f),
});

export function renderDoc(d: ApiDoc | string): HTMLElement {
  const el = document.createElement('div');
  el.className = 'doc-tip';
  if (typeof d === 'string') { el.textContent = d; return el; }
  const sig = document.createElement('code');
  sig.className = 'doc-sig';
  sig.textContent = d.signature ?? d.name;
  el.append(sig);
  if (d.deprecated) { const w = document.createElement('div'); w.className = 'doc-dep'; w.textContent = 'Obsoleto: ' + d.deprecated; el.append(w); }
  const p = document.createElement('p'); p.textContent = d.description; el.append(p);
  if (d.params?.length) {
    const ul = document.createElement('ul');
    for (const a of d.params) { const li = document.createElement('li'); li.innerHTML = `<b></b> <i></i> `; li.querySelector('b')!.textContent = a.name + (a.optional ? '?' : ''); li.querySelector('i')!.textContent = a.type; li.append(a.description ?? ''); ul.append(li); }
    el.append(ul);
  }
  if (d.returns?.length) { const r = document.createElement('div'); r.className = 'doc-ret'; r.textContent = '→ ' + d.returns.map((x) => x.type + (x.description ? ` (${x.description})` : '')).join(', '); el.append(r); }
  if (d.example) { const pre = document.createElement('pre'); pre.textContent = d.example; el.append(pre); }
  return el;
}

const KIND_TYPE: Record<string, string> = { function: 'function', method: 'method', variable: 'variable', constant: 'constant', class: 'class', module: 'namespace', property: 'property', keyword: 'keyword', snippet: 'text', event: 'function', enum: 'enum', type: 'type', field: 'property' };

/** savedText is LF-normalized (CodeMirror's doc always is); eol is the file's original line ending, restored on save */
const touchDevice = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

interface FileState { path: string; state: EditorState; savedText: string; language: string; scroll?: number; eol: '\n' | '\r\n' }
const eolOf = (t: string): '\n' | '\r\n' => (/\r\n/.test(t) ? '\r\n' : '\n');
const lf = (t: string) => t.replace(/\r\n?/g, '\n');

/**
 * Multi-tab code editor. One EditorView, one EditorState per open file.
 */
export class CodeEditor {
  readonly view: EditorView;
  private files = new Map<string, FileState>();
  current: string | null = null;
  private runtimeDiags = new Map<string, Diagnostic[]>();
  private fontSize = new Compartment();
  private wrap = new Compartment();
  private lineNums = new Compartment();
  private saveTimers = new Map<string, number>();
  onChange: (() => void) | null = null;
  onRename?: () => void;
  onDefinition?: () => void;

  constructor(parent: HTMLElement, private readText: (p: string) => Promise<string>, private writeText: (p: string, t: string) => Promise<void>) {
    this.view = new EditorView({ parent, state: EditorState.create({ doc: '' }) });
    onLongPress(this.view.contentDOM, async e => {
      const v = this.view;
      const pos = v.posAtCoords({x:e.clientX, y:e.clientY});
      const file = this.current;
      if (!file || pos == null || !v.state.wordAt(pos)) return;
      const doc = await langFacade.hover(this.language(), {file, text:v.state.doc.toString(), offset:pos, project:project.context()});
      if (doc && file === this.current && parent.offsetWidth) {
        // no toque, a folha substitui a seleção nativa do Android (sem alças de seleção junto)
        getSelection()?.removeAllRanges();
        v.dispatch({ selection: { anchor: pos } });
        sheet('Documentação').body.append(renderDoc(doc));
      }
    });
    events.on('debug:breakpoints', () => this.refreshBreakpoints());
    events.on('debug:state', () => this.refreshExecLine());
    events.on('runtime:event', (ev: RuntimeEvent) => {
      if (ev.type === 'error' && ev.file && ev.line) {
        const list = this.runtimeDiags.get(ev.file) ?? [];
        const text = this.files.get(ev.file)?.state.doc.toString();
        if (text != null) {
          const from = offsetOf(text, ev.line);
          const to = text.indexOf('\n', from);
          list.push({ file: ev.file, from, to: to < 0 ? text.length : to, severity: 'error', message: ev.message, source: 'runtime' });
          this.runtimeDiags.set(ev.file, list);
          if (ev.file === this.current) forceLinting(this.view);
        }
      }
    });
    events.on('preview:starting', () => { this.runtimeDiags.clear(); if (this.current) forceLinting(this.view); });
    events.on('settings:changed', ({ key }: { key: string }) => { if (key.startsWith('editor.')) this.reconfigure(); });
  }

  private extensions(path: string, language: string): Extension[] {
    const lang = cmLanguage(language);
    const tabSize = settings.get<number>('editor.tabSize')!;
    const self = this;
    return [
      this.lineNums.of(settings.get('editor.lineNumbers') ? [lineNumbers(), highlightActiveLineGutter()] : []),
      gutter({
        class: 'cm-bp-gutter',
        markers: (v) => v.state.field(bpField),
        initialSpacer: () => new BreakpointMarker(false, false),
        domEventHandlers: {
          mousedown(view, line) {
            const ln = view.state.doc.lineAt(line.from).number;
            feedback();
            debug.toggleBreakpoint(path, ln);
            return true;
          },
        },
      }),
      bpField,
      execField,
      sigField,
      foldGutter(),
      lintGutter(),
      history(),
      drawSelection(),
      rectangularSelection(),
      crosshairCursor(),
      indentOnInput(),
      bracketMatching(),
      closeBrackets(),
      highlightActiveLine(),
      highlightSelectionMatches(),
      search({ top: true }),
      EditorState.tabSize.of(tabSize),
      indentUnit.of(settings.get('editor.useTabs') ? '\t' : ' '.repeat(tabSize)),
      lang ? lang : [],
      syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
      editorTheme,
      this.fontSize.of(EditorView.theme({ '&': { fontSize: settings.get<number>('editor.fontSize') + 'px' } })),
      this.wrap.of(settings.get('editor.wordWrap') ? EditorView.lineWrapping : []),
      EditorView.contentAttributes.of({ autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' }),
      keymap.of([
        { key: 'Mod-s', run: () => { void self.save(); return true; } },
        { key: 'Shift-Alt-f', run: () => { void self.format(); return true; } },
        { key: 'F12', run: () => { self.onDefinition?.(); return true; } },
        { key: 'F2', run: () => { self.onRename?.(); return true; } },
        { key: 'F9', run: (v) => { debug.toggleBreakpoint(path, v.state.doc.lineAt(v.state.selection.main.head).number); return true; } },
        { key: 'Mod-/', run: toggleComment },
        ...closeBracketsKeymap, ...defaultKeymap, ...searchKeymap, ...historyKeymap, ...foldKeymap, ...completionKeymap, indentWithTab,
      ]),
      autocompletion({
        activateOnTyping: true,
        icons: true,
        override: [async (ctx): Promise<CompletionResult | null> => {
          const line = ctx.state.doc.lineAt(ctx.pos);
          const linePrefix = line.text.slice(0, ctx.pos - line.from);
          const word = wordBefore(linePrefix, linePrefix.length);
          const chain = chainBefore(linePrefix);
          if (!ctx.explicit && !word && !chain) return null;
          if (!ctx.explicit && !chain && word.length < 1) return null;
          const items = await langFacade.complete(language, {
            file: path, text: ctx.state.doc.toString(), offset: ctx.pos, project: project.context(), linePrefix, chain, word, explicit: ctx.explicit,
          });
          const options: Completion[] = items.map((it) => {
            const base: Completion = {
              label: it.label, type: KIND_TYPE[it.kind] ?? 'variable', detail: it.detail, boost: it.boost,
              info: it.documentation ? () => renderDoc(it.documentation!) : undefined,
            };
            return it.insertText ? snippetCompletion(it.insertText.replace(/\$\{(\d+)\}/g, '${$1:}'), base) : base;
          });
          return { from: ctx.pos - word.length, options, validFor: /^[\w]*$/ };
        }],
      }),
      tooltips({tooltipSpace: view => view.dom.getBoundingClientRect()}),
      // telas de toque usam a folha do toque longo; o balão de hover duplicaria a documentação
      touchDevice ? [] : hoverTooltip(async (view, pos) => {
        const d = await langFacade.hover(language, { file: path, text: view.state.doc.toString(), offset: pos, project: project.context() });
        if (!d) return null;
        return { pos, above: true, create: () => ({ dom: renderDoc(d) }) };
      }, { hoverTime: 350 }),
      linter(async (view) => {
        const text = view.state.doc.toString();
        const list = [...await langFacade.diagnose(language, path, text), ...(this.runtimeDiags.get(path) ?? [])];
        events.emit('diagnostics', { file: path, items: list });
        return list.filter((d) => d.to <= text.length).map((d): CMDiagnostic => ({
          from: d.from, to: Math.max(d.from, d.to), severity: d.severity === 'hint' ? 'info' : d.severity, message: d.message, source: d.source,
          actions: d.fixes?.map((f) => ({ name: f.title, apply: (v: EditorView) => v.dispatch({ changes: f.edits.map((e) => ({ from: e.from, to: e.to, insert: e.insert })) }) })),
        }));
      }, { delay: 600 }),
      EditorView.updateListener.of((u) => {
        if (u.docChanged) {
          // keep breakpoints attached to their lines
          let delta = 0, at = 0;
          u.changes.iterChanges((fa, ta, _fb, _tb, ins) => {
            const removed = u.startState.doc.sliceString(fa, ta).split('\n').length - 1;
            const added = ins.toString().split('\n').length - 1;
            if (added !== removed && !delta) { delta = added - removed; at = u.startState.doc.lineAt(fa).number + 1; }
          });
          if (delta) debug.shiftBreakpoints(path, at, delta);
          const fs = this.files.get(path);
          if (fs) { fs.state = u.state; keepDraft(path, u.state.doc.toString(), fs.savedText); }
          events.emit('editor:changed', { path, text: u.state.doc.toString() });
          this.onChange?.();
          if (settings.get('editor.autoSave')) {
            clearTimeout(this.saveTimers.get(path));
            this.saveTimers.set(path, window.setTimeout(() => {
              this.saveTimers.delete(path);
              if (this.files.get(path) === fs) void this.save(path).catch(err => events.emit('editor:save-failed', err));
            }, 1200));
          }
          this.updateSignature(u.view, language, path);
        } else if (u.selectionSet) {
          const fs = this.files.get(path);
          if (fs) fs.state = u.state;
          if (u.view.state.field(sigField)) this.updateSignature(u.view, language, path);
        }
      }),
    ];
  }

  private updateSignature(view: EditorView, language: string, path: string) {
    const pos = view.state.selection.main.head;
    const sig = langFacade.signature(language, { file: path, text: view.state.doc.toString(), offset: pos, project: null });
    const tip: Tooltip | null = sig ? {
      pos, above: true, strictSide: false,
      create: () => {
        const dom = document.createElement('div');
        dom.className = 'sig-tip';
        const label = document.createElement('code');
        const parts = sig.params;
        label.innerHTML = '';
        label.append(sig.label.split('(')[0] + '(');
        parts.forEach((p, i) => { const s = document.createElement(i === sig.activeParam ? 'b' : 'span'); s.textContent = p; label.append(s); if (i < parts.length - 1) label.append(', '); });
        label.append(')');
        dom.append(label);
        return { dom };
      },
    } : null;
    queueMicrotask(() => view.dispatch({ effects: sigEffect.of(tip) }));
  }

  private reconfigure() {
    if (!this.current) return;
    this.view.dispatch({ effects: [
      this.fontSize.reconfigure(EditorView.theme({ '&': { fontSize: settings.get<number>('editor.fontSize') + 'px' } })),
      this.wrap.reconfigure(settings.get('editor.wordWrap') ? EditorView.lineWrapping : []),
      this.lineNums.reconfigure(settings.get('editor.lineNumbers') ? [lineNumbers(), highlightActiveLineGutter()] : []),
    ] });
  }

  openFiles(): string[] { return [...this.files.keys()]; }
  isDirty(path: string): boolean { const f = this.files.get(path); return !!f && f.state.doc.toString() !== f.savedText; }
  has(path: string) { return this.files.has(path); }

  async open(path: string, opts: { line?: number; col?: number; offset?: number } = {}): Promise<void> {
    if (this.current && this.files.has(this.current)) this.files.get(this.current)!.scroll = this.view.scrollDOM.scrollTop;
    let f = this.files.get(path);
    if (!f) {
      const raw = await this.readText(path);
      const text = lf(raw);
      const language = languageOf(path);
      f = { path, language, savedText: text, eol: eolOf(raw), state: EditorState.create({ doc: text, extensions: this.extensions(path, language) }) };
      this.files.set(path, f);
    }
    this.current = path;
    this.view.setState(f.state);
    this.reconfigure();
    this.refreshBreakpoints();
    this.refreshExecLine();
    if (opts.line || opts.offset != null) {
      const doc = this.view.state.doc;
      const pos = opts.offset ?? doc.line(Math.min(Math.max(1, opts.line!), doc.lines)).from + (opts.col ?? 0);
      this.view.dispatch({ selection: { anchor: Math.min(pos, doc.length) }, effects: EditorView.scrollIntoView(Math.min(pos, doc.length), { y: 'center' }) });
    } else if (f.scroll) {
      requestAnimationFrame(() => (this.view.scrollDOM.scrollTop = f!.scroll!));
    }
    events.emit('editor:active', { path });
  }

  close(path: string) {
    clearTimeout(this.saveTimers.get(path));
    this.saveTimers.delete(path);
    this.files.delete(path);
    if (this.current === path) {
      this.current = null;
      this.view.setState(EditorState.create({ doc: '' }));
      events.emit('editor:active', { path: null });
    }
  }

  /** reload a file changed on disk by another tool (scene codegen, git checkout...) */
  async reloadFromDisk(path: string) {
    const f = this.files.get(path);
    if (!f) return;
    const raw = await this.readText(path).catch(() => null);
    if (raw == null) return;
    const text = lf(raw);
    f.eol = eolOf(raw);
    if (text === f.state.doc.toString()) return;
    if (f.state.doc.toString() !== f.savedText) return; // local unsaved edits win
    const tr = f.state.update({ changes: { from: 0, to: f.state.doc.length, insert: text } });
    f.state = tr.state; f.savedText = text;
    if (this.current === path) this.view.setState(f.state);
  }

  renamed(from: string, to: string) {
    const f = this.files.get(from);
    if (!f) return;
    this.files.delete(from);
    f.path = to;
    f.state = EditorState.create({ doc: f.state.doc, extensions: this.extensions(to, languageOf(to)) });
    this.files.set(to, f);
    if (this.current === from) { this.current = to; this.view.setState(f.state); }
  }

  async save(path = this.current): Promise<void> {
    if (!path) return;
    const f = this.files.get(path);
    if (!f) return;
    if (settings.get('editor.formatOnSave') && path === this.current) await this.format();
    const text = f.state.doc.toString();
    if (text === f.savedText) return;
    const root = project.root;
    await this.writeText(path, f.eol === '\r\n' ? text.replace(/\n/g, '\r\n') : text);
    f.savedText = text;
    if (root) clearDraft(root, path, text);
    events.emit('editor:saved', { path, text });
    this.onChange?.();
  }

  async saveAll() { for (const p of this.files.keys()) await this.save(p); }

  text(): string { return this.view.state.doc.toString(); }
  language(): string { return this.current ? this.files.get(this.current)!.language : 'text'; }

  async format() {
    if (!this.current) return;
    const text = this.text();
    const out = await langFacade.format(this.language(), text, { tabSize: settings.get<number>('editor.tabSize')!, useTabs: !!settings.get('editor.useTabs') });
    if (out != null && out !== text) this.view.dispatch({ changes: { from: 0, to: text.length, insert: out } });
  }

  async goToDefinition(): Promise<{ file: string; offset: number } | null> {
    if (!this.current) return null;
    return langFacade.definition(this.language(), { file: this.current, text: this.text(), offset: this.view.state.selection.main.head, project: project.context() });
  }

  /** returns workspace edit to be applied by the shell (may touch other files) */
  async renameSymbol(newName?: string) {
    if (!this.current || !newName) return null;
    return langFacade.rename(this.language(), { file: this.current, text: this.text(), offset: this.view.state.selection.main.head, project: project.context() }, newName);
  }

  applyEdits(path: string, edits: { from: number; to: number; insert: string }[]) {
    const f = this.files.get(path);
    if (!f) return false;
    const sorted = [...edits].sort((a, b) => a.from - b.from);
    if (this.current === path) this.view.dispatch({ changes: sorted });
    else {
      f.state = f.state.update({ changes: sorted }).state;
      keepDraft(path,f.state.doc.toString(),f.savedText);
      this.onChange?.();
    }
    return true;
  }

  symbols() { return this.current ? langFacade.symbols(this.language(), this.current, this.text()) : []; }

  insert(text: string) {
    const { from, to } = this.view.state.selection.main;
    this.view.dispatch({ changes: { from, to, insert: text }, selection: { anchor: from + text.length }, userEvent:'input.type' });
    this.view.focus();
  }
  /** copiar/recortar/colar pela barra de atalhos: no Android o menu nativo de texto não aparece no editor */
  private clipText = '';
  async clipboard(op: 'copy' | 'cut' | 'paste' | 'all') {
    const v = this.view;
    if (op === 'all') { v.dispatch({ selection: { anchor: 0, head: v.state.doc.length } }); v.focus(); return; }
    if (op === 'paste') {
      let t = this.clipText;
      try { t = (await navigator.clipboard.readText()) || t; } catch { /* sem permissão: usa a última cópia feita aqui */ }
      if (t) v.dispatch(v.state.replaceSelection(t), { scrollIntoView: true, userEvent: 'input.paste' });
      v.focus(); return;
    }
    const sel = v.state.selection.ranges.filter(r => !r.empty);
    // sem seleção copia a linha inteira, como nos editores de desktop
    const ranges = sel.length ? sel.map(r => ({ from: r.from, to: r.to }))
      : [(() => { const l = v.state.doc.lineAt(v.state.selection.main.head); return { from: l.from, to: Math.min(l.to + 1, v.state.doc.length) }; })()];
    const text = ranges.map(r => v.state.sliceDoc(r.from, r.to)).join('\n');
    this.clipText = text;
    try { await navigator.clipboard.writeText(text); } catch { /* fica só na área interna */ }
    if (op === 'cut') v.dispatch({ changes: ranges, userEvent: 'delete.cut' });
    v.focus();
  }

  key(name: 'undo' | 'redo' | 'search' | 'complete' | 'left' | 'right' | 'tab' | 'comment') {
    const v = this.view;
    const pos = v.state.selection.main.head;
    switch (name) {
      case 'undo': undo(v); break;
      case 'redo': redo(v); break;
      case 'search': openSearchPanel(v); return;
      case 'complete': startCompletion(v); break;
      case 'left': v.dispatch({ selection: { anchor: Math.max(0, pos - 1) } }); break;
      case 'right': v.dispatch({ selection: { anchor: Math.min(v.state.doc.length, pos + 1) } }); break;
      case 'tab': this.insert(settings.get('editor.useTabs') ? '\t' : ' '.repeat(settings.get<number>('editor.tabSize')!)); return;
      case 'comment': toggleComment(v); break;
    }
    v.focus();
  }

  private refreshBreakpoints() {
    if (!this.current) return;
    const doc = this.view.state.doc;
    const marks = debug.breakpointsIn(this.current).filter((b) => b.line <= doc.lines)
      .sort((a, b) => a.line - b.line)
      .map((b) => new BreakpointMarker(!!(b.condition || b.logMessage), !b.enabled).range(doc.line(b.line).from));
    this.view.dispatch({ effects: bpEffect.of(RangeSet.of(marks, true)) });
  }

  private refreshExecLine() {
    if (!this.current) return;
    const s = debug.state;
    const frame = s.stack[s.selectedFrame];
    const file = frame?.file ?? s.file;
    const line = frame?.line ?? s.line;
    this.view.dispatch({ effects: execEffect.of(s.status === 'paused' && file === this.current && line ? line : null) });
  }

  focus() { this.view.focus(); }
}

export { setDiagnostics };
