import { emptyState } from '../../ui/empty';
import type { Diagnostic, Disposable, ExtensionContext, PanelContribution, RuntimeEvent } from '../../core/types';
import { languageOf } from '../../editor/languages';
import { langFacade } from '../../editor/services';
import { fill, h, icon } from '../../ui/dom';
import { isVisible, lineOfOffset, openAt, timeoutThrottle, twisty } from './util';

type Severity = Diagnostic['severity'];
export interface RuntimeProblem { message: string; file?: string; line?: number; count: number; fatal: boolean }
export interface Problem { file: string; severity: Severity; message: string; source?: string; line: number; col: number; from?: number; diag?: Diagnostic; runtime?: RuntimeProblem }

const SCAN_LANGS = new Set(['lua', 'csharp', 'glsl', 'hlsl', 'json']);
const SKIP_DIRS = /(^|\/)(\.git|node_modules|bin|obj|build|dist|\.gameide)(\/|$)/;
const MAX_SCAN_BYTES = 512 * 1024;
const SEV_ORDER: Record<Severity, number> = { error: 0, warning: 1, info: 2, hint: 3 };

/**
 * Collects diagnostics from every source (open editors, project scan,
 * runtime errors). Lives from activation so nothing emitted before the
 * panel is opened gets lost.
 */
export class ProblemsStore {
  private editorDiags = new Map<string, Diagnostic[]>();
  private scanDiags = new Map<string, Diagnostic[]>();
  private texts = new Map<string, string>();
  private reading = new Set<string>();
  runtime: RuntimeProblem[] = [];
  scanning = false;
  scannedAt = 0;
  private subs: Disposable[] = [];

  constructor(private ctx: ExtensionContext) {
    const ev = ctx.events;
    const changed = timeoutThrottle(() => ev.emit('problems:changed', {}));
    this.changed = changed;
    this.subs.push(
      ev.on('diagnostics', ({ file, items }: { file: string; items: Diagnostic[] }) => {
        this.editorDiags.set(file, items.filter((d) => d.source !== 'runtime'));
        changed();
      }),
      ev.on('editor:changed', ({ path, text }: { path: string; text: string }) => { this.texts.set(path, text); }),
      ev.on('editor:saved', ({ path, text }: { path: string; text: string }) => { this.texts.set(path, text); }),
      ev.on('runtime:event', (e: RuntimeEvent) => {
        if (e.type !== 'error') return;
        const file = e.file;
        const prev = this.runtime.find((r) => r.message === e.message && r.file === file && r.line === e.line);
        if (prev) prev.count++;
        else this.runtime.push({ message: e.message, file, line: e.line, count: 1, fatal: e.fatal });
        changed();
      }),
      ev.on('preview:starting', () => { this.runtime = []; changed(); }),
      ev.on('project:opened', () => this.reset()),
      ev.on('project:closed', () => this.reset()),
      ev.on('fs:changed', (e: { path: string; kind: string }) => {
        if (e.kind !== 'delete' && e.kind !== 'rename') return;
        if (!ctx.project.isOpen) return;
        const rel = ctx.project.rel(e.path);
        for (const m of [this.editorDiags, this.scanDiags, this.texts]) for (const k of [...m.keys()]) if (k === rel || k.startsWith(rel + '/')) m.delete(k);
        changed();
      }),
    );
  }
  private changed: () => void;

  private reset() {
    this.editorDiags.clear(); this.scanDiags.clear(); this.texts.clear(); this.runtime = []; this.scannedAt = 0;
    this.changed();
  }

  private lineCol(file: string, offset: number): { line: number; col: number } {
    const text = this.texts.get(file);
    if (text == null) {
      if (!this.reading.has(file) && this.ctx.project.isOpen) {
        this.reading.add(file);
        this.ctx.fs.readText(this.ctx.project.abs(file))
          .then((t) => { this.texts.set(file, t); this.changed(); })
          .catch(() => { /* file gone */ })
          .finally(() => this.reading.delete(file));
      }
      return { line: 0, col: 0 };
    }
    const line = lineOfOffset(text, offset);
    const lineStart = text.lastIndexOf('\n', offset - 1) + 1;
    return { line, col: offset - lineStart + 1 };
  }

  all(): Problem[] {
    const out: Problem[] = [];
    const files = new Set([...this.scanDiags.keys(), ...this.editorDiags.keys()]);
    for (const file of files) {
      const list = this.editorDiags.get(file) ?? this.scanDiags.get(file) ?? [];
      for (const d of list) {
        const { line, col } = this.lineCol(file, d.from);
        out.push({ file, severity: d.severity, message: d.message, source: d.source, line, col, from: d.from, diag: d });
      }
    }
    for (const r of this.runtime) {
      out.push({ file: r.file ?? '', severity: 'error', message: r.message, source: 'execução', line: r.line ?? 0, col: 0, runtime: r });
    }
    return out;
  }

  counts() {
    const c = { error: 0, warning: 0, info: 0 };
    for (const p of this.all()) c[p.severity === 'hint' ? 'info' : p.severity]++;
    return c;
  }

  /** run every language service's diagnose() over all source files of the project */
  async scanProject(): Promise<number> {
    const proj = this.ctx.project.context();
    if (!proj || this.scanning) return 0;
    this.scanning = true;
    this.changed();
    const prog = this.ctx.notify.progress('Analisando projeto…');
    let n = 0;
    try {
      const files = (await proj.listFiles()).filter((f) => !SKIP_DIRS.test(f) && SCAN_LANGS.has(languageOf(f)));
      const next = new Map<string, Diagnostic[]>();
      for (const [i, f] of files.entries()) {
        prog?.update(i / Math.max(1, files.length), f);
        try {
          const bytes = await proj.readBinary(f);
          if (bytes.byteLength > MAX_SCAN_BYTES) continue;
          const text = new TextDecoder().decode(bytes);
          this.texts.set(f, text);
          const diags = (await langFacade.diagnose(languageOf(f), f, text)).filter((d) => d.source !== 'runtime');
          next.set(f, diags);
          n += diags.length;
        } catch (e) { console.warn('[problems] scan', f, e); }
        if (i % 10 === 9) await new Promise((r) => setTimeout(r)); // keep UI responsive
      }
      this.scanDiags = next;
      this.scannedAt = Date.now();
      prog?.done(`${files.length} arquivo(s) analisado(s), ${n} problema(s)`);
    } catch (e: any) {
      prog?.done();
      this.ctx.notify.error('Falha na análise: ' + (e?.message ?? e));
    } finally {
      this.scanning = false;
      this.changed();
    }
    return n;
  }

  dispose() { this.subs.forEach((s) => s.dispose()); }
}

export function createProblemsPanel(store: ProblemsStore): PanelContribution {
  let onShow = () => {};
  return {
    id: 'problems', title: 'Problemas', icon: 'warn', location: 'more', order: 42,
    onShow: () => onShow(),
    mount(el, ctx) {
      el.classList.add('dbg-panel', 'problems-panel');
      const head = h('div', { class: 'dbg-console-bar' });
      const list = h('div', { class: 'dbg-view scroll' });
      el.append(head, list);

      const show: Record<'error' | 'warning' | 'info', boolean> = { error: true, warning: true, info: true };
      const collapsed = new Set<string>();
      let query = '';
      const searchInput = h('input', { class: 'input small dbg-search', type: 'search', placeholder: 'Filtrar problemas', oninput: (e: Event) => { query = (e.target as HTMLInputElement).value.toLowerCase(); renderList(); } });

      const renderHead = () => {
        const c = store.counts();
        const chip = (k: 'error' | 'warning' | 'info', label: string, cls: string) =>
          h('button', { class: `dbg-chip ${cls}` + (show[k] ? ' on' : ''), onclick: () => { show[k] = !show[k]; render(); } }, label, h('span', { class: 'dbg-chip-n' }, String(c[k])));
        fill(head,
          h('div', { class: 'dbg-chips' }, chip('error', 'Erros', 'error'), chip('warning', 'Avisos', 'warn'), chip('info', 'Info', 'info')),
          h('div', { class: 'row gap dbg-console-tools' }, searchInput,
            store.all().length > 0 && h('button', { class: 'btn small', disabled: store.scanning || !ctx.project.isOpen, onclick: () => void store.scanProject() }, icon('search'), store.scanning ? 'Analisando…' : 'Analisar projeto')),
          store.scannedAt ? h('small', { class: 'muted dbg-scan-info' }, 'Última análise completa: ', new Date(store.scannedAt).toLocaleTimeString()) : null);
      };

      const sevIcon = (s: Severity) => icon(s === 'error' ? 'error' : s === 'warning' ? 'warn' : 'info', 'prob-ico ' + s);

      const applyFix = async (p: Problem, fix: NonNullable<Diagnostic['fixes']>[number]) => {
        await ctx.workbench.openFile(p.file, { offset: p.from });
        const ed = ctx.workbench.activeEditor();
        if (!ed || ed.path !== p.file) return;
        for (const e of [...fix.edits].sort((a, b) => b.from - a.from)) ed.replace(e.from, e.to, e.insert);
        ctx.notify.info(`Correção aplicada: ${fix.title}`);
      };

      const row = (p: Problem) => h('div', {
        class: 'prob-row',
        onclick: () => {
          if (!p.file) return;
          if (p.from != null) void ctx.workbench.openFile(p.file, { offset: p.from }).catch(() => openAt(ctx, p.file, p.line));
          else openAt(ctx, p.file, p.line);
        },
      },
      sevIcon(p.severity),
      h('div', { class: 'prob-main' },
        h('span', { class: 'prob-msg' }, p.message.split('\n')[0], p.runtime && p.runtime.count > 1 ? h('span', { class: 'dbg-count' }, '×' + p.runtime.count) : null),
        h('small', { class: 'muted' }, [p.source, p.line ? `linha ${p.line}${p.col ? ', col ' + p.col : ''}` : null].filter(Boolean).join(' · '))),
      p.diag?.fixes?.length ? h('button', {
        class: 'btn small', onclick: async (e: Event) => {
          e.stopPropagation();
          const fixes = p.diag!.fixes!;
          const fix = fixes.length === 1 ? fixes[0] : await ctx.notify.pick('Correções', fixes.map((f) => ({ label: f.title, value: f })));
          if (fix) void applyFix(p, fix);
        },
      }, icon('bolt'), 'Corrigir') : null);

      const renderList = () => {
        const q = query;
        const items = store.all().filter((p) => show[p.severity === 'hint' ? 'info' : p.severity] && (!q || p.message.toLowerCase().includes(q) || p.file.toLowerCase().includes(q)));
        const groups = new Map<string, Problem[]>();
        for (const p of items) { let g = groups.get(p.file); if (!g) groups.set(p.file, (g = [])); g.push(p); }
        const files = [...groups.keys()].sort((a, b) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b)));
        fill(list,
          !items.length ? (store.all().length
            ? emptyState('problems', 'Nenhum resultado', 'Limpe os filtros para ver todas as ocorrências.', 'Limpar filtros', () => {
                query = searchInput.value = '';
                show.info = show.warning = show.error = true;
                render();
              })
            : emptyState('problems', store.scanning ? 'Analisando arquivos…' : 'Nenhum problema encontrado',
              'Confira erros e avisos em todos os arquivos do projeto.', store.scannedAt ? 'Analisar novamente' : 'Analisar projeto',
              () => { if (!store.scanning) void store.scanProject(); })) : null,
          ...files.map((file) => {
            const ps = groups.get(file)!.sort((a, b) => SEV_ORDER[a.severity] - SEV_ORDER[b.severity] || a.line - b.line);
            const isOpen = !collapsed.has(file);
            return h('section', { class: 'dbg-sec' },
              h('header', { class: 'prob-file', onclick: () => { isOpen ? collapsed.add(file) : collapsed.delete(file); renderList(); } },
                h('span', { class: 'dbg-tw' }, twisty(isOpen)),
                h('b', null, file || 'Execução (sem arquivo)'),
                h('small', { class: 'muted' }, String(ps.length))),
              isOpen ? ps.map(row) : null);
          }));
      };

      const render = () => { renderHead(); renderList(); };
      const sub = ctx.events.on('problems:changed', () => { if (isVisible(el)) render(); else renderHead(); });
      onShow = render;
      render();
      return sub;
    },
  };
}
