import { events } from './events';
import { preview } from './preview-controller';
import { project } from './project';
import type { Breakpoint, RuntimeEvent, RuntimeMetrics, Scope, StackFrame, Variable, LogLevel } from './types';

export interface LogEntry { t: number; level: LogLevel; message: string; file?: string; line?: number; count: number }

export interface DebugState {
  status: 'idle' | 'running' | 'paused';
  reason?: string;
  file?: string;
  line?: number;
  stack: StackFrame[];
  scopes: Scope[];
  selectedFrame: number;
}

/**
 * Debugger + profiler state shared by the editor (gutter, current line),
 * the debug panel and the profiler panel.
 */
export class DebugController {
  private bps = new Map<string, Breakpoint[]>(); // file -> breakpoints
  state: DebugState = { status: 'idle', stack: [], scopes: [], selectedFrame: 0 };
  logs: LogEntry[] = [];
  metrics: { t: number; m: RuntimeMetrics }[] = [];
  errors: { t: number; message: string; file?: string; line?: number; stack?: StackFrame[] }[] = [];
  watches: string[] = [];
  readonly maxLogs = 3000;
  readonly maxMetrics = 600;

  constructor() {
    events.on('project:opened', () => { this.load(); this.clearLogs(); this.metrics = []; });
    events.on('runtime:event', (ev: RuntimeEvent) => this.onRuntime(ev));
    events.on('preview:status', (s: string) => {
      if (s === 'stopped' || s === 'error' || s === 'idle') this.setState({ status: 'idle', stack: [], scopes: [], selectedFrame: 0 });
      if (s === 'booting') { this.metrics = []; this.clearLogs(); }
    });
  }

  private key() { return `gameide.bps:${project.root}`; }
  private load() {
    this.bps.clear();
    try {
      const raw = JSON.parse(localStorage.getItem(this.key()) || '[]') as Breakpoint[];
      for (const b of raw) this.list(b.file).push(b);
    } catch { /* ignore */ }
    try { this.watches = JSON.parse(localStorage.getItem(this.key() + ':watch') || '[]'); } catch { this.watches = []; }
    events.emit('debug:breakpoints', {});
  }
  private persist() {
    localStorage.setItem(this.key(), JSON.stringify(this.allBreakpoints()));
    localStorage.setItem(this.key() + ':watch', JSON.stringify(this.watches));
    preview.send({ type: 'setBreakpoints', breakpoints: this.allBreakpoints() });
    events.emit('debug:breakpoints', {});
  }
  private list(file: string) { let l = this.bps.get(file); if (!l) this.bps.set(file, (l = [])); return l; }

  allBreakpoints(): Breakpoint[] { return [...this.bps.values()].flat(); }
  breakpointsIn(file: string): Breakpoint[] { return this.bps.get(file) ?? []; }

  toggleBreakpoint(file: string, line: number): void {
    const l = this.list(file);
    const i = l.findIndex((b) => b.line === line);
    if (i >= 0) l.splice(i, 1); else l.push({ file, line, enabled: true });
    this.persist();
  }
  updateBreakpoint(file: string, line: number, patch: Partial<Breakpoint>): void {
    const b = this.list(file).find((x) => x.line === line);
    if (b) { Object.assign(b, patch); this.persist(); }
  }
  removeBreakpoint(file: string, line: number) { const l = this.list(file); const i = l.findIndex((b) => b.line === line); if (i >= 0) { l.splice(i, 1); this.persist(); } }
  clearBreakpoints() { this.bps.clear(); this.persist(); }
  /** keep breakpoints on the right lines when the user inserts/removes lines */
  shiftBreakpoints(file: string, fromLine: number, delta: number) {
    const l = this.bps.get(file); if (!l || !delta) return;
    for (const b of l) if (b.line >= fromLine) b.line = Math.max(1, b.line + delta);
    this.persist();
  }

  addWatch(expr: string) { this.watches.push(expr); this.persist(); }
  removeWatch(i: number) { this.watches.splice(i, 1); this.persist(); }

  continue() { preview.send({ type: 'continue' }); }
  step(kind: 'over' | 'into' | 'out') { preview.send({ type: 'step', kind }); }
  pause() { preview.pause(); }

  async scopes(frameId: number): Promise<Scope[]> { return preview.request((id) => ({ type: 'getScopes', frameId, id })); }
  async variables(ref: number): Promise<Variable[]> { return preview.request((id) => ({ type: 'getVariables', ref, id })); }
  async evaluate(expr: string, frameId?: number): Promise<Variable> { return preview.request((id) => ({ type: 'evaluate', expr, frameId, id })); }
  async repl(code: string): Promise<string> { return preview.request((id) => ({ type: 'repl', code, id })); }

  selectFrame(i: number) { this.setState({ selectedFrame: i }); }
  clearLogs() { this.logs = []; this.errors = []; events.emit('debug:logs', {}); }

  private setState(p: Partial<DebugState>) {
    this.state = { ...this.state, ...p };
    events.emit('debug:state', this.state);
  }

  private onRuntime(ev: RuntimeEvent) {
    switch (ev.type) {
      case 'log': {
        const last = this.logs[this.logs.length - 1];
        if (last && last.message === ev.message && last.level === ev.level) last.count++;
        else this.logs.push({ t: Date.now(), level: ev.level, message: ev.message, file: ev.file, line: ev.line, count: 1 });
        if (this.logs.length > this.maxLogs) this.logs.splice(0, this.logs.length - this.maxLogs);
        events.emit('debug:logs', {});
        break;
      }
      case 'error':
        this.errors.push({ t: Date.now(), message: ev.message, file: ev.file, line: ev.line, stack: ev.stack });
        this.logs.push({ t: Date.now(), level: 'error', message: ev.message, file: ev.file, line: ev.line, count: 1 });
        events.emit('debug:logs', {});
        events.emit('debug:error', ev);
        break;
      case 'metrics':
        this.metrics.push({ t: performance.now(), m: ev.metrics });
        if (this.metrics.length > this.maxMetrics) this.metrics.shift();
        events.emit('debug:metrics', ev.metrics);
        break;
      case 'paused':
        this.setState({ status: 'paused', reason: ev.reason, file: ev.file, line: ev.line, stack: ev.stack, scopes: ev.scopes ?? [], selectedFrame: 0 });
        break;
      case 'resumed':
      case 'started':
        this.setState({ status: 'running', stack: [], scopes: [], file: undefined, line: undefined });
        break;
    }
  }
}

export const debug = new DebugController();
