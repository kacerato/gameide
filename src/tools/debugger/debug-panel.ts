import { emptyState } from '../../ui/empty';
import type { LogEntry } from '../../core/debug';
import type { Breakpoint, ExtensionContext, LogLevel, PanelContribution, Scope, StackFrame, Variable } from '../../core/types';
import { fill, h, icon, onLongPress } from '../../ui/dom';
import { fmtTime, isRunning, isVisible, linkify, locLink, openAt, rafThrottle, runtimeCaps, segmented, twisty, evalOrThrow, replOrThrow } from './util';

type View = 'state' | 'bps' | 'console';
interface ReplEntry { t: number; code: string; out?: string; err?: string }

const LEVELS: { id: LogLevel; label: string }[] = [
  { id: 'error', label: 'Erros' }, { id: 'warn', label: 'Avisos' }, { id: 'info', label: 'Info' }, { id: 'log', label: 'Log' }, { id: 'debug', label: 'Debug' },
];
const REASONS: Record<string, string> = { breakpoint: 'breakpoint', step: 'passo', pause: 'pausa', exception: 'exceção' };
const HISTORY_KEY = 'gameide.debugger.replHistory';
const MAX_RENDERED_LOGS = 800;
const MAX_CHILDREN = 300;

/** shared with commands (index.ts) so the palette can drive the panel */
export const debugPanelApi = {
  showView: (_v: View) => {},
  focusRepl: () => {},
  addWatchPrompt: async () => {},
};

export function createDebugPanel(): PanelContribution {
  let onShow = () => {};
  return {
    id: 'debug', title: 'Depurar', icon: 'bug', location: 'nav', order: 40,
    onShow: () => onShow(),
    mount(el, ctx) {
      const api = mountDebugPanel(el, ctx);
      onShow = api.refresh;
      return api;
    },
  };
}

function mountDebugPanel(el: HTMLElement, ctx: ExtensionContext) {
  const { debug, preview, events } = ctx;
  el.classList.add('dbg-panel');
  const controls = h('div', { class: 'dbg-controls' });
  const status = h('div', { class: 'dbg-status' });
  const tabs = h('div', { class: 'dbg-tabs' });
  const stateView = h('div', { class: 'dbg-view scroll' });
  const bpsView = h('div', { class: 'dbg-view scroll' });
  const consoleView = h('div', { class: 'dbg-view dbg-console' });
  el.append(controls, status, tabs, stateView, bpsView, consoleView);

  let view: View = 'state';
  const setView = (v: View) => { view = v; renderTabs(); renderView(); if (v === 'console') scrollConsoleToEnd(); };

  /* ============================================================ controls */

  const ctl = (ico: string, label: string, enabled: boolean, fn: () => void, cls = '') =>
    h('button', { class: 'dbg-ctl ' + cls, disabled: !enabled, title: label, onclick: fn }, icon(ico), h('small', null, label));

  const renderControls = () => {
    const st = preview.status;
    const ds = debug.state;
    const caps = runtimeCaps(ctx);
    const running = isRunning(ctx);
    const dbgPaused = ds.status === 'paused';
    const paused = dbgPaused || st === 'paused';
    const canStep = dbgPaused && caps?.stepping !== false;
    fill(controls,
      running
        ? (paused
          ? ctl('continue', 'Continuar', true, () => (dbgPaused ? debug.continue() : preview.resume()), 'go')
          : ctl('pause', 'Pausar', st === 'running', () => debug.pause()))
        : ctl('play', 'Executar', ctx.project.isOpen, () => void ctx.workbench.runCommand('run.start'), 'go'),
      ctl('stepover', 'Por cima', canStep, () => debug.step('over')),
      ctl('stepinto', 'Entrar', canStep, () => debug.step('into')),
      ctl('stepout', 'Sair', canStep, () => debug.step('out')),
      running
        ? ctl('restart', 'Reiniciar', true, () => void ctx.workbench.runCommand('run.restart'))
        : ctl('bug', 'Depurar', ctx.project.isOpen, () => void ctx.workbench.runCommand('run.debug')),
      ctl('stop', 'Parar', running, () => preview.stop(), 'stop'),
    );
    renderStatus();
  };

  const renderStatus = () => {
    const st = preview.status;
    const ds = debug.state;
    const lastErr = debug.errors[debug.errors.length - 1];
    if (ds.status === 'paused') {
      fill(status, h('span', { class: 'dbg-dot paused' }), `Pausado (${REASONS[ds.reason ?? ''] ?? ds.reason ?? 'pausa'})`, ds.file ? [' em ', locLink(ctx, ds.file, ds.line)] : null);
    } else if (st === 'error' && lastErr) {
      fill(status, h('span', { class: 'dbg-dot error' }), h('span', { class: 'dbg-status-msg' }, 'Erro: ', lastErr.message.split('\n')[0]), ' ', locLink(ctx, lastErr.file, lastErr.line));
    } else {
      const label: Record<string, string> = { idle: 'Parado', booting: 'Iniciando…', running: 'Executando', paused: 'Pausado', stopped: 'Parado', error: 'Erro' };
      fill(status, h('span', { class: 'dbg-dot ' + st }), label[st] ?? st, preview.active ? h('span', { class: 'muted' }, ' · ', preview.active.label) : null);
    }
  };

  /* ================================================================ tabs */

  const renderTabs = () => {
    const errs = debug.logs.reduce((n, l) => n + (l.level === 'error' ? 1 : 0), 0);
    const nbp = debug.allBreakpoints().length;
    fill(tabs, segmented<View>([
      { id: 'state', label: [debug.state.status === 'paused' ? h('span', { class: 'dbg-dot paused' }) : null, 'Estado'] },
      { id: 'bps', label: ['Breakpoints', nbp ? h('span', { class: 'dbg-tab-n' }, String(nbp)) : null] },
      { id: 'console', label: ['Console', errs ? h('span', { class: 'dbg-tab-n err' }, String(errs)) : null] },
    ], view, setView));
  };

  const renderView = () => {
    stateView.hidden = view !== 'state';
    bpsView.hidden = view !== 'bps';
    consoleView.hidden = view !== 'console';
    if (view === 'state') renderState();
    else if (view === 'bps') renderBps();
    else renderConsole();
  };

  /* =============================================================== state */

  const expanded = new Set<string>();
  let scopes: Scope[] = [];
  let scopesError = '';
  let scopesFor: { stack: StackFrame[] | null; frame: number } = { stack: null, frame: -1 };
  const watchVals = new Map<string, { v?: Variable; err?: string }>();
  let watchesBusy = false;
  let watchKey = '';

  const section = (title: string, actions: (HTMLElement | null)[], ...body: (Node | string | null)[]) =>
    h('section', { class: 'dbg-sec' }, h('header', null, h('b', null, title), h('span', { class: 'dbg-sec-actions' }, ...actions)), ...body);

  const selectedFrameId = () => debug.state.stack[debug.state.selectedFrame]?.id;

  async function loadScopes() {
    const s = debug.state;
    scopesFor = { stack: s.stack, frame: s.selectedFrame };
    scopesError = '';
    if (s.status !== 'paused') { scopes = []; return; }
    if (s.selectedFrame === 0 && s.scopes.length) scopes = s.scopes;
    else if (runtimeCaps(ctx)?.variables === false) scopes = [];
    else {
      const frame = s.stack[s.selectedFrame];
      try { scopes = frame ? await debug.scopes(frame.id) : []; } catch (e: any) { scopes = []; scopesError = e?.message ?? String(e); }
    }
    if (scopes.length && ![...expanded].some((k) => k.startsWith('scope:'))) expanded.add('scope:' + scopes[0].name);
  }

  async function evalWatches() {
    watchVals.clear();
    const caps = runtimeCaps(ctx);
    if (!preview.active || caps?.evaluate === false || !debug.watches.length) { if (view === 'state') renderState(); return; }
    watchesBusy = true;
    const frameId = debug.state.status === 'paused' ? selectedFrameId() : undefined;
    await Promise.all(debug.watches.map(async (w) => {
      try { watchVals.set(w, { v: await evalOrThrow(debug.evaluate(w, frameId)) }); } catch (e: any) { watchVals.set(w, { err: e?.message ?? String(e) }); }
    }));
    watchesBusy = false;
    if (view === 'state') renderState();
  }

  const childPath = (parent: string, name: string) =>
    !parent ? name : /^\d+$/.test(name) ? `${parent}[${name}]` : /^[A-Za-z_]\w*$/.test(name) ? `${parent}.${name}` : `${parent}[${JSON.stringify(name)}]`;

  function varNode(v: Variable, key: string, depth: number, path: string, isScope = false): HTMLElement {
    const kids = h('div', { class: 'dbg-kids' });
    const open = expanded.has(key);
    const tw = h('span', { class: 'dbg-tw' }, v.ref > 0 ? twisty(open) : null);
    const row = h('div', { class: 'dbg-var' + (isScope ? ' scope' : ''), style: { paddingLeft: 6 + depth * 14 + 'px' } },
      tw,
      h('span', { class: 'dbg-vname' }, v.name),
      !isScope && h('span', { class: 'dbg-vsep' }, ' = '),
      !isScope && h('span', { class: 'dbg-vval t-' + v.type.toLowerCase() }, v.value),
      !isScope && v.type && h('small', { class: 'dbg-vtype' }, v.type));
    const load = async () => {
      fill(kids, h('div', { class: 'dbg-var muted', style: { paddingLeft: 20 + depth * 14 + 'px' } }, 'carregando…'));
      try {
        const list = await debug.variables(v.ref);
        fill(kids,
          ...list.slice(0, MAX_CHILDREN).map((c) => varNode(c, key + '/' + c.name, depth + 1, isScope ? c.name : childPath(path, c.name))),
          list.length > MAX_CHILDREN && h('div', { class: 'dbg-var muted', style: { paddingLeft: 20 + depth * 14 + 'px' } }, `… mais ${list.length - MAX_CHILDREN} itens`),
          !list.length && h('div', { class: 'dbg-var muted', style: { paddingLeft: 20 + depth * 14 + 'px' } }, '(vazio)'));
      } catch (e: any) {
        fill(kids, h('div', { class: 'dbg-var err', style: { paddingLeft: 20 + depth * 14 + 'px' } }, e?.message ?? String(e)));
      }
    };
    if (v.ref > 0) {
      row.addEventListener('click', () => {
        if (expanded.has(key)) { expanded.delete(key); kids.replaceChildren(); fill(tw, twisty(false)); }
        else { expanded.add(key); fill(tw, twisty(true)); void load(); }
      });
      if (open) void load();
    }
    if (!isScope) onLongPress(row, () => void varMenu(v, path));
    return h('div', null, row, kids);
  }

  async function varMenu(v: Variable, path: string) {
    const act = await ctx.notify.pick<string>(v.name, [
      { label: 'Observar expressão', detail: path, value: 'watch' },
      { label: 'Copiar valor', detail: v.value.slice(0, 60), value: 'copy' },
      { label: 'Copiar nome', detail: path, value: 'name' },
    ]);
    if (act === 'watch') { debug.addWatch(path); void evalWatches(); }
    else if (act === 'copy') void navigator.clipboard?.writeText(v.value);
    else if (act === 'name') void navigator.clipboard?.writeText(path);
  }

  function renderState() {
    const s = debug.state;
    const caps = runtimeCaps(ctx);
    const paused = s.status === 'paused';
    const hint = (t: string) => h('p', { class: 'dbg-hint' }, t);

    const stack = section('Pilha de chamadas', [],
      paused
        ? (s.stack.length
          ? h('div', null, ...s.stack.map((f, i) => h('div', {
            class: 'dbg-frame' + (i === s.selectedFrame ? ' on' : ''),
            onclick: () => { debug.selectFrame(i); openAt(ctx, f.file, f.line, f.col); },
          }, h('span', { class: 'dbg-fname' }, f.name || '(anônima)'), h('small', null, `${f.file}:${f.line}`))))
          : hint('Sem informações de pilha.'))
        : hint(isRunning(ctx) ? 'O jogo está executando. Pause ou atinja um breakpoint para ver a pilha.' : 'Execute o jogo em modo depuração para inspecionar a pilha.'));

    let vars: HTMLElement;
    if (caps && !caps.variables) vars = hint('O runtime deste framework não expõe variáveis.');
    else if (!paused) vars = hint('Variáveis aparecem quando a execução está pausada.');
    else if (scopesError) vars = h('p', { class: 'dbg-hint err' }, scopesError);
    else if (!scopes.length) vars = hint('Nenhum escopo disponível.');
    else vars = h('div', null, ...scopes.map((sc) => varNode({ name: sc.name, value: '', type: '', ref: sc.ref }, 'scope:' + sc.name, 0, '', true)));

    const watchInput = h('input', { class: 'input small dbg-watch-input', placeholder: 'Adicionar expressão…', enterkeyhint: 'done', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' }) as HTMLInputElement;
    const addWatch = () => { const v = watchInput.value.trim(); if (!v) return; debug.addWatch(v); watchInput.value = ''; void evalWatches(); };
    watchInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') addWatch(); });
    const canEval = !!preview.active && caps?.evaluate !== false;
    const watches = section('Observar', [
      h('button', { class: 'tb-btn', title: 'Reavaliar', disabled: !canEval, onclick: () => void evalWatches() }, icon('restart')),
    ],
      ...debug.watches.map((w, i) => {
        const r = watchVals.get(w);
        const valueNode = !canEval ? h('span', { class: 'muted' }, caps?.evaluate === false ? 'não suportado' : '—')
          : watchesBusy && !r ? h('span', { class: 'muted' }, '…')
            : r?.err ? h('span', { class: 'err' }, r.err)
              : r?.v ? null : h('span', { class: 'muted' }, '—');
        const node = r?.v && !valueNode ? varNode({ ...r.v, name: w }, 'watch:' + w, 0, w) : h('div', { class: 'dbg-var' }, h('span', { class: 'dbg-tw' }), h('span', { class: 'dbg-vname' }, w), h('span', { class: 'dbg-vsep' }, ' = '), valueNode);
        return h('div', { class: 'dbg-watch' }, h('div', { class: 'dbg-watch-main' }, node),
          h('button', { class: 'tb-btn dbg-mini', title: 'Editar', onclick: async () => { const nv = await ctx.notify.prompt('Editar expressão', w); if (nv == null) return; debug.removeWatch(i); if (nv.trim()) debug.addWatch(nv.trim()); void evalWatches(); } }, icon('pencil')),
          h('button', { class: 'tb-btn dbg-mini', title: 'Remover', onclick: () => { debug.removeWatch(i); renderState(); } }, icon('close')));
      }),
      h('div', { class: 'row gap dbg-watch-add' }, watchInput, h('button', { class: 'btn small', onclick: addWatch }, icon('eye'), 'Observar')),
      !debug.watches.length ? hint('Expressões observadas são reavaliadas a cada pausa. Toque e segure uma variável para observá-la.') : null);

    const vActions = [paused && scopes.length ? h('button', { class: 'tb-btn', title: 'Recolher tudo', onclick: () => { expanded.clear(); renderState(); } }, icon('outline')) : null];
    if (!paused && !isRunning(ctx)) {
      const failed = ctx.preview.status === 'error';
      fill(stateView, emptyState('debug', failed ? 'O jogo parou com um erro' : 'Acompanhe cada passo',
        failed ? 'Veja a mensagem no console e abra a linha indicada para corrigir o problema.' : 'Pause na primeira linha para examinar a pilha e as variáveis do jogo.',
        failed ? 'Ver console' : 'Depurar desde o início', () => failed ? setView('console') : void ctx.workbench.runCommand('run.debug')), watches);
    } else fill(stateView, stack, section('Variáveis', vActions, vars), watches);
  }

  /* ========================================================= breakpoints */

  function renderBps() {
    const all = debug.allBreakpoints();
    const caps = runtimeCaps(ctx);
    const byFile = new Map<string, Breakpoint[]>();
    for (const b of [...all].sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line)) {
      let l = byFile.get(b.file); if (!l) byFile.set(b.file, (l = [])); l.push(b);
    }
    const allOn = all.length > 0 && all.every((b) => b.enabled);
    fill(bpsView,
      caps && !caps.breakpoints ? h('p', { class: 'dbg-banner' }, icon('warn'), 'O runtime deste framework não suporta breakpoints; eles serão ignorados na execução.') : null,
      h('div', { class: 'row gap dbg-bp-actions' },
        h('button', { class: 'btn small', onclick: addAtCursor }, icon('plus'), 'Na linha atual'),
        all.length ? h('button', { class: 'btn small', onclick: () => { for (const b of all) debug.updateBreakpoint(b.file, b.line, { enabled: !allOn }); } }, allOn ? 'Desativar todos' : 'Ativar todos') : null,
        all.length ? h('button', { class: 'btn small', onclick: async () => { if (await ctx.notify.confirm(`Remover ${all.length} breakpoint(s)?`, 'Remover')) debug.clearBreakpoints(); } }, 'Remover todos') : null),
      !all.length ? h('p', { class: 'dbg-hint' }, 'Nenhum breakpoint. Toque na margem do editor (ou F9) para criar um.') : null,
      ...[...byFile].map(([file, list]) => h('section', { class: 'dbg-sec' },
        h('header', null, h('b', { class: 'dbg-bp-file', onclick: () => openAt(ctx, file) }, file), h('small', { class: 'muted' }, String(list.length))),
        ...list.map((b) => bpRow(b)))));
  }

  function bpRow(b: Breakpoint) {
    const cb = h('input', { type: 'checkbox', checked: b.enabled, onclick: (e: Event) => e.stopPropagation(), onchange: (e: Event) => debug.updateBreakpoint(b.file, b.line, { enabled: (e.target as HTMLInputElement).checked }) });
    const isCurrent = debug.state.status === 'paused' && debug.state.file === b.file && debug.state.line === b.line;
    return h('div', { class: 'dbg-bp' + (b.enabled ? '' : ' off') + (isCurrent ? ' cur' : ''), onclick: () => openAt(ctx, b.file, b.line) },
      cb,
      h('span', { class: 'dbg-bp-dot' + (b.logMessage ? ' log' : b.condition ? ' cond' : '') }),
      h('span', { class: 'dbg-bp-main' },
        h('span', null, `Linha ${b.line}`),
        b.condition ? h('small', { class: 'dbg-badge cond' }, 'se ', b.condition) : null,
        b.logMessage ? h('small', { class: 'dbg-badge log' }, 'log: ', b.logMessage) : null),
      h('button', { class: 'tb-btn dbg-mini', title: 'Editar', onclick: (e: Event) => { e.stopPropagation(); void editBp(b); } }, icon('pencil')),
      h('button', { class: 'tb-btn dbg-mini', title: 'Remover', onclick: (e: Event) => { e.stopPropagation(); debug.removeBreakpoint(b.file, b.line); } }, icon('close')));
  }

  async function editBp(b: Breakpoint) {
    const act = await ctx.notify.pick<string>(`${b.file}:${b.line}`, [
      { label: 'Condição', detail: b.condition || 'para só quando a expressão for verdadeira', value: 'cond' },
      { label: 'Logpoint (mensagem)', detail: b.logMessage || 'registra no console sem pausar; use {expr}', value: 'log' },
      { label: b.enabled ? 'Desativar' : 'Ativar', value: 'toggle' },
      { label: 'Ir para a linha', value: 'go' },
      { label: 'Remover', value: 'del' },
    ]);
    if (act === 'cond') {
      const v = await ctx.notify.prompt('Condição (ex.: x > 10). Vazio remove.', b.condition ?? '');
      if (v != null) debug.updateBreakpoint(b.file, b.line, { condition: v.trim() || undefined });
    } else if (act === 'log') {
      const v = await ctx.notify.prompt('Mensagem do logpoint (ex.: x = {x}). Vazio volta a pausar.', b.logMessage ?? '');
      if (v != null) debug.updateBreakpoint(b.file, b.line, { logMessage: v.trim() || undefined });
    } else if (act === 'toggle') debug.updateBreakpoint(b.file, b.line, { enabled: !b.enabled });
    else if (act === 'go') openAt(ctx, b.file, b.line);
    else if (act === 'del') debug.removeBreakpoint(b.file, b.line);
  }

  function addAtCursor() {
    const ed = ctx.workbench.activeEditor();
    if (!ed) { ctx.notify.warn('Abra um arquivo de código primeiro.'); return; }
    const line = ed.text().slice(0, ed.selection().from).split('\n').length;
    if (debug.breakpointsIn(ed.path).some((b) => b.line === line)) { ctx.notify.info(`Já existe um breakpoint em ${ed.path}:${line}`); return; }
    debug.toggleBreakpoint(ed.path, line);
    ctx.notify.info(`Breakpoint em ${ed.path}:${line}`);
  }

  /* ============================================================= console */

  const levelOn = new Set<LogLevel>(['error', 'warn', 'info', 'log', 'debug']);
  let search = '';
  const repl: ReplEntry[] = [];
  let history: string[] = [];
  try { history = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'); } catch { history = []; }
  let histIdx = history.length;
  const openStacks = new Set<number>(); // log timestamps with expanded stacks

  const chips = h('div', { class: 'dbg-chips' });
  const searchInput = h('input', { class: 'input small dbg-search', type: 'search', placeholder: 'Buscar no console', oninput: (e: Event) => { search = (e.target as HTMLInputElement).value.toLowerCase(); renderConsole(); } });
  const logList = h('div', { class: 'dbg-logs scroll' });
  const replInput = h('textarea', { class: 'dbg-repl-input', rows: 1, placeholder: 'Código para o REPL', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'send' }) as HTMLTextAreaElement;
  const replBar = h('div', { class: 'dbg-repl' },
    icon('terminal', 'dbg-prompt'),
    replInput,
    h('button', { class: 'tb-btn', title: 'Histórico: anterior', onclick: () => histMove(-1) }, icon('up')),
    h('button', { class: 'tb-btn', title: 'Histórico: próximo', onclick: () => histMove(1) }, icon('down')),
    h('button', { class: 'tb-btn run', title: 'Executar', onclick: () => void runRepl() }, icon('play')));
  consoleView.append(
    h('div', { class: 'dbg-console-bar' }, chips, h('div', { class: 'row gap dbg-console-tools' }, searchInput,
      h('button', { class: 'tb-btn', title: 'Copiar console', onclick: copyConsole }, icon('copy')),
      h('button', { class: 'tb-btn', title: 'Limpar console', onclick: () => { repl.length = 0; debug.clearLogs(); } }, icon('trash')))),
    logList, replBar);

  replInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void runRepl(); }
    else if (e.key === 'ArrowUp' && !replInput.value.includes('\n')) { e.preventDefault(); histMove(-1); }
    else if (e.key === 'ArrowDown' && !replInput.value.includes('\n')) { e.preventDefault(); histMove(1); }
  });
  replInput.addEventListener('input', () => { replInput.style.height = 'auto'; replInput.style.height = Math.min(120, replInput.scrollHeight) + 'px'; });

  function histMove(d: number) {
    if (!history.length) return;
    histIdx = Math.max(0, Math.min(history.length, histIdx + d));
    replInput.value = history[histIdx] ?? '';
    replInput.dispatchEvent(new Event('input'));
  }

  async function runRepl() {
    const code = replInput.value.trim();
    if (!code) return;
    if (history[history.length - 1] !== code) history.push(code);
    if (history.length > 100) history = history.slice(-100);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    histIdx = history.length;
    replInput.value = '';
    replInput.dispatchEvent(new Event('input'));
    const entry: ReplEntry = { t: Date.now(), code };
    repl.push(entry);
    renderConsole(); scrollConsoleToEnd();
    if (!preview.active) { entry.err = 'O jogo não está executando.'; renderConsole(); return; }
    try {
      entry.out = await replOrThrow(debug.repl(code));
    } catch (e: any) {
      const caps = runtimeCaps(ctx);
      if (caps?.evaluate !== false) {
        try {
          const v = await evalOrThrow(debug.evaluate(code, debug.state.status === 'paused' ? selectedFrameId() : undefined));
          entry.out = v.type ? `${v.value}  (${v.type})` : v.value;
        } catch { entry.err = e?.message ?? String(e); }
      } else entry.err = e?.message ?? String(e);
    }
    renderConsole(); scrollConsoleToEnd();
  }

  function errorStackFor(l: LogEntry): StackFrame[] | undefined {
    if (l.level !== 'error') return undefined;
    for (let i = debug.errors.length - 1; i >= 0; i--) {
      const e = debug.errors[i];
      if (e.message === l.message && Math.abs(e.t - l.t) < 50) return e.stack;
    }
    return undefined;
  }

  function logRow(l: LogEntry): HTMLElement {
    const stack = errorStackFor(l);
    const open = openStacks.has(l.t);
    const [first, ...rest] = l.message.split('\n');
    return h('div', { class: 'dbg-log ' + l.level },
      h('div', { class: 'dbg-log-head' },
        h('small', { class: 'dbg-log-time' }, fmtTime(l.t)),
        l.count > 1 ? h('span', { class: 'dbg-count' }, '×' + l.count) : null,
        h('span', { class: 'dbg-log-msg' }, ...linkify(ctx, first), rest.length ? ['\n', ...linkify(ctx, rest.join('\n'))] : null),
        l.file ? h('span', { class: 'dbg-log-loc' }, locLink(ctx, l.file, l.line)) : null),
      l.level === 'error' && h('button',{class:'btn small',onclick:()=>{
        ctx.workbench.showPanel('assistant');
        ctx.events.emit('assistant:explain',{message:l.message});
      }},icon('explain-error'),'Explicar erro'),
      stack?.length ? h('div', { class: 'dbg-stack' },
        h('button', { class: 'dbg-stack-toggle', onclick: () => { open ? openStacks.delete(l.t) : openStacks.add(l.t); renderConsole(); } }, twisty(open), `Pilha (${stack.length})`),
        open ? stack.map((f) => h('div', { class: 'dbg-stack-frame', onclick: () => openAt(ctx, f.file, f.line, f.col) }, h('span', null, f.name || '(anônima)'), h('small', null, `${f.file}:${f.line}`))) : null)
        : null);
  }

  function replRow(r: ReplEntry): HTMLElement {
    return h('div', { class: 'dbg-log repl' },
      h('div', { class: 'dbg-repl-in' }, icon('right', 'dbg-mark'), h('span', null, r.code)),
      r.out != null
        ? (r.out === '' ? h('div', { class: 'dbg-repl-out muted' }, icon('check', 'dbg-mark'), 'ok') : h('div', { class: 'dbg-repl-out' }, icon('back', 'dbg-mark'), h('span', null, ...linkify(ctx, r.out))))
        : r.err != null ? h('div', { class: 'dbg-repl-out err' }, icon('error', 'dbg-mark'), h('span', null, ...linkify(ctx, r.err)))
          : h('div', { class: 'dbg-repl-out muted' }, 'executando…'));
  }

  function renderChips() {
    const counts: Record<string, number> = {};
    for (const l of debug.logs) counts[l.level] = (counts[l.level] ?? 0) + l.count;
    fill(chips, ...LEVELS.map((lv) => h('button', {
      class: `dbg-chip ${lv.id}` + (levelOn.has(lv.id) ? ' on' : ''),
      onclick: () => { levelOn.has(lv.id) ? levelOn.delete(lv.id) : levelOn.add(lv.id); renderConsole(); },
      oncontextmenu: (e: Event) => { e.preventDefault(); levelOn.clear(); levelOn.add(lv.id); renderConsole(); },
    }, lv.label, h('span', { class: 'dbg-chip-n' }, String(counts[lv.id] ?? 0)))));
  }

  function filteredLogs(): LogEntry[] {
    return debug.logs.filter((l) => levelOn.has(l.level) && (!search || l.message.toLowerCase().includes(search) || (l.file ?? '').toLowerCase().includes(search)));
  }

  function renderConsole() {
    renderChips();
    const atEnd = logList.scrollHeight - logList.scrollTop - logList.clientHeight < 40;
    const logs = filteredLogs();
    const shown = logs.slice(-MAX_RENDERED_LOGS);
    const replShown = repl.filter((r) => !search || r.code.toLowerCase().includes(search) || (r.out ?? r.err ?? '').toLowerCase().includes(search));
    const items: { t: number; el: () => HTMLElement }[] = [
      ...shown.map((l) => ({ t: l.t, el: () => logRow(l) })),
      ...replShown.map((r) => ({ t: r.t, el: () => replRow(r) })),
    ].sort((a, b) => a.t - b.t);
    fill(logList,
      logs.length > shown.length ? h('div', { class: 'dbg-hint' }, `${logs.length - shown.length} mensagens antigas ocultas`) : null,
      ...items.map((i) => i.el()),
      !items.length ? h('p', { class: 'dbg-hint' }, debug.logs.length ? 'Nenhuma mensagem corresponde aos filtros.' : 'O console está vazio. Mensagens de print/log do jogo aparecem aqui.') : null);
    if (atEnd) logList.scrollTop = logList.scrollHeight;
  }

  function scrollConsoleToEnd() { requestAnimationFrame(() => { logList.scrollTop = logList.scrollHeight; }); }

  function copyConsole() {
    const text = filteredLogs().map((l) => `[${fmtTime(l.t)}] ${l.level.toUpperCase()}${l.count > 1 ? ` ×${l.count}` : ''} ${l.message}${l.file ? ` (${l.file}:${l.line ?? ''})` : ''}`).join('\n');
    navigator.clipboard?.writeText(text).then(() => ctx.notify.info('Console copiado'), () => ctx.notify.warn('Não foi possível copiar'));
  }

  /* ============================================================== wiring */

  const refresh = () => { renderControls(); renderTabs(); renderView(); };
  const logsChanged = rafThrottle(() => {
    renderTabs();
    if (!isVisible(el)) return;
    if (view === 'console') renderConsole();
  });
  const onDebugState = async () => {
    const s = debug.state;
    renderControls();
    renderTabs();
    if (s.status === 'paused' && (s.stack !== scopesFor.stack || s.selectedFrame !== scopesFor.frame)) {
      const newPause = s.stack !== scopesFor.stack;
      if (newPause && view === 'bps') view = 'state';
      if (newPause && view === 'console' && !replInput.value) view = 'state';
      renderTabs();
      await loadScopes();
      if (view === 'state') renderState(); else renderView();
      void evalWatches();
      return;
    }
    if (s.status !== 'paused') { scopes = []; scopesFor = { stack: null, frame: -1 }; }
    renderView();
  };

  const subs = [
    events.on('debug:state', () => void onDebugState()),
    events.on('debug:logs', logsChanged),
    events.on('debug:breakpoints', () => {
      renderTabs();
      if (view === 'bps') renderBps();
      const key = debug.watches.join('\n');
      if (key !== watchKey) { watchKey = key; void evalWatches(); }
    }),
    events.on('preview:status', (st: string) => { renderControls(); if (st === 'running' && view === 'state') renderState(); if (st === 'running' && debug.watches.length) void evalWatches(); }),
    events.on('project:opened', () => { expanded.clear(); repl.length = 0; refresh(); }),
  ];

  debugPanelApi.showView = (v) => { ctx.workbench.showPanel('debug'); setView(v); };
  debugPanelApi.focusRepl = () => { debugPanelApi.showView('console'); replInput.focus(); };
  debugPanelApi.addWatchPrompt = async () => {
    const v = await ctx.notify.prompt('Expressão a observar');
    if (v?.trim()) { debug.addWatch(v.trim()); debugPanelApi.showView('state'); void evalWatches(); }
  };

  refresh();
  if (debug.state.status === 'paused') void onDebugState();

  return { refresh, dispose: () => subs.forEach((s) => s.dispose()) };
}
