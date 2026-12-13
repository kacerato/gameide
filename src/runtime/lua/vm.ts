import { LuaFactory, LuaMultiReturn, decorateFunction, type LuaEngine, type LuaWasm } from 'wasmoon';
import wasmUrl from 'wasmoon/dist/glue.wasm?url';
import type { Breakpoint, RuntimeHost, Scope, StackFrame, Variable, LogLevel } from '../../core/types';
import { PRELUDE } from './prelude';

/* lua.h constants */
const LUA_HOOKLINE = 2;
const LUA_HOOKCOUNT = 3;
const LUA_MASKLINE = 1 << 2;
const LUA_MASKCOUNT = 1 << 3;
/** instructions between count-hook calls (profiler samples + watchdog) */
const COUNT_INTERVAL = 1000;
const COUNT_INTERVAL_DEBUG = 100;
/* lua_Debug layout on wasm32 (Lua 5.4) */
const AR_EVENT = 0, AR_NAME = 4, AR_SOURCE = 16, AR_CURRENTLINE = 24, AR_LINEDEFINED = 28, AR_SHORTSRC = 44, AR_ICI = 104, AR_SIZE = 128;
/* CallInfo.u.l.savedpc offset on wasm32 (func, top, previous, next are 4 bytes each) */
const CI_SAVEDPC = 16;

export type RunStatus = 'done' | 'paused' | 'error';
export type StepKind = 'over' | 'into' | 'out';

export interface LuaError { message: string; file?: string; line?: number; stack: StackFrame[]; traceback?: string }

export interface LuaVMOptions {
  /** project files (project-relative path -> bytes); .lua files are required/loaded from here */
  files: Map<string, Uint8Array>;
  host: RuntimeHost;
  /** enables line hooks (breakpoints/stepping). Count hook (watchdog + profiler) is always on. */
  debug: boolean;
  breakpoints?: Breakpoint[];
  /** pause on the first line executed */
  stopOnEntry?: boolean;
  /** abort (or pause, when debugging) a job that runs longer than this. Default 6000 ms */
  watchdogMs?: number;
  /** extra JS functions callable from Lua as __gide_js-like tables: name -> table of functions */
  bindings?: Record<string, Record<string, (...a: any[]) => unknown>>;
  /** checks a project file's source before it is loaded (require/dofile/loadfile/main); a returned string
   *  ("path:line: message") refuses the chunk with that error. Used to emulate the target VM (e.g. LuaJIT). */
  checkSource?(path: string, src: string): string | null;
  /** called when the VM pauses/resumes (runtime uses it to stop its frame loop) */
  onPause?(paused: boolean): void;
}

const dec = new TextDecoder();

/**
 * One Lua 5.4 state (wasmoon) with the GameIDE debugger attached.
 * See index.ts for the documented public surface.
 */
export class LuaVM {
  readonly engine: LuaEngine;
  readonly lua: LuaWasm;
  files: Map<string, Uint8Array>;
  private host: RuntimeHost;
  private debug: boolean;
  private hookPtr = 0;
  private arScratch = 0;
  private hookMask = LUA_MASKCOUNT;
  // breakpoints
  private bpByFile = new Map<string, Map<number, Breakpoint>>();
  private bpLines = new Set<number>();
  // stepping / pause
  private stepMode: StepKind | null = null;
  private stepThread = 0;
  private stepDepth = 0;
  private pauseRequested = false;
  private pausePending = false;
  private pauseInfo: { reason: 'breakpoint' | 'step' | 'pause' | 'exception'; file?: string; line?: number; bp?: Breakpoint } | null = null;
  private inspecting = 0;
  paused = false;
  private onPause?: (p: boolean) => void;
  // watchdog / profiler
  private jobStart = 0;
  private watchdogMs: number;
  private watchdogHit = false;
  profiling = true;
  private samples = new Map<string, Map<string, number>>(); // phase -> key -> samples
  private warnedNonYield = new Set<string>();
  private srcCache = new Map<number, string>();
  // lua entry points
  private fRun!: (...a: unknown[]) => string;
  private fResume!: () => string;
  private g!: Record<string, (...a: any[]) => any>;
  private textCache = new Map<string, string>();
  disposed = false;

  private constructor(engine: LuaEngine, lua: LuaWasm, opts: LuaVMOptions) {
    this.engine = engine;
    this.lua = lua;
    this.files = opts.files;
    this.host = opts.host;
    this.debug = opts.debug;
    this.onPause = opts.onPause;
    this.checkSource = opts.checkSource;
    this.watchdogMs = opts.watchdogMs ?? 6000;
    if (opts.debug) this.hookMask |= LUA_MASKLINE;
    this.setBreakpoints(opts.breakpoints ?? []);
    if (opts.stopOnEntry && opts.debug) this.stepMode = 'into';
  }

  static async create(opts: LuaVMOptions): Promise<LuaVM> {
    const factory = new LuaFactory(wasmUrl);
    const engine = await factory.createEngine({ openStandardLibs: true, enableProxy: false, injectObjects: false });
    const lua = await factory.getLuaModule();
    const vm = new LuaVM(engine, lua, opts);
    vm.install(opts.bindings ?? {});
    return vm;
  }

  /* ------------------------------------------------------------ setup */

  private checkSource?: (path: string, src: string) => string | null;

  private install(bindings: Record<string, Record<string, (...a: any[]) => unknown>>) {
    const mod = this.lua.module;
    this.arScratch = mod._malloc(AR_SIZE);
    this.hookPtr = mod.addFunction((L: number, ar: number) => this.hook(L, ar), 'vii');
    const self = this;
    const jsapi: Record<string, unknown> = {
      log: (level: LogLevel, msg: string, file?: string, line?: number) => self.host.emit({ type: 'log', level, message: String(msg), file: file ?? undefined, line: line ?? undefined }),
      write: (s: string) => self.host.emit({ type: 'log', level: 'log', message: String(s) }),
      exists: (p: string) => self.files.has(normalize(p)),
      readFile: (p: string) => self.readText(p) ?? undefined,
      check: (p: string, src: string) => self.checkSource?.(p, src) ?? undefined,
      now: () => performance.now(),
      hookme: decorateFunction((thread: { address: number }) => { self.lua.lua_sethook(thread.address, self.hookPtr, self.hookMask, self.debug ? COUNT_INTERVAL_DEBUG : COUNT_INTERVAL); }, { receiveThread: true }),
      takePause: () => { const p = self.pausePending; self.pausePending = false; if (p) self.paused = true; return p; },
      peekPause: () => self.pausePending,
    };
    this.engine.global.set('__gide_js', jsapi);
    for (const [name, table] of Object.entries(bindings)) this.engine.global.set(name, table);
    this.engine.doStringSync(`local f = load(${luaString(PRELUDE)}, '=gide:prelude') f()`);
    const g = this.engine.global.get('__gide') as Record<string, (...a: any[]) => any>;
    this.g = g;
    this.fRun = g.run;
    this.fResume = g.resume;
  }

  /** run trusted Lua (framework API prelude) outside of the debugger. Chunk name should start with "=gide" to hide it from stacks. */
  exec(code: string, chunkName = '=gide:api'): unknown {
    this.engine.global.set('__gide_tmp_src', code);
    return this.engine.doStringSync(`local src = __gide_tmp_src __gide_tmp_src = nil local f, e = load(src, ${luaString(chunkName)}) if not f then error(e) end return f()`);
  }

  /** marks every current global as "built-in" so the Globals scope only shows user globals */
  sealGlobals() { this.g.sealGlobals(); }

  setGlobal(name: string, value: unknown) { this.engine.global.set(name, value); }
  getGlobal(name: string): any { return this.engine.global.get(name); }

  readText(path: string): string | null {
    const p = normalize(path);
    const cached = this.textCache.get(p);
    if (cached != null) return cached;
    const b = this.files.get(p);
    if (!b) return null;
    const t = dec.decode(b);
    this.textCache.set(p, t);
    return t;
  }

  updateFile(path: string, data: Uint8Array) {
    const p = normalize(path);
    this.files.set(p, data);
    this.textCache.delete(p);
  }

  /* -------------------------------------------------------- execution */

  /** run a project file as a debuggable job (main chunk) */
  runFile(path: string, ...args: unknown[]): RunStatus { return this.job('file', normalize(path), args); }
  /** call a global function by dotted path ("love.update") as a debuggable job; missing function = no-op */
  call(path: string, ...args: unknown[]): RunStatus { return this.job('path', path, args); }
  /** call a function registered with __gide.register(fn) from Lua (returns an integer id) */
  callRef(id: number, ...args: unknown[]): RunStatus { return this.job('ref', id, args); }
  /** run a code string as a job */
  runCode(code: string): RunStatus { return this.job('code', code, []); }

  /** first return value of the last completed job */
  result(): any { return this.g.result1(); }

  private job(kind: string, target: unknown, args: unknown[]): RunStatus {
    if (this.paused) throw new Error('VM pausada');
    if (this.disposed) return 'error';
    this.jobStart = performance.now();
    this.watchdogHit = false;
    const st = this.fRun(kind, target, ...args) as RunStatus;
    return this.after(st);
  }

  /** continue a paused job; returns its new status */
  resumeJob(): RunStatus {
    if (!this.paused) return 'done';
    this.paused = false;
    this.host.emit({ type: 'resumed' });
    this.onPause?.(false);
    this.jobStart = performance.now();
    this.restorePc();
    const st = this.fResume() as RunStatus;
    return this.after(st);
  }

  private after(st: RunStatus): RunStatus {
    if (st === 'paused') {
      const info = this.pauseInfo ?? { reason: 'pause' as const };
      this.pauseInfo = null;
      if (info.line) this.advancePc(info.line);
      // conditional breakpoints and logpoints are evaluated on the suspended frame
      if (info.bp && (info.bp.condition || info.bp.logMessage)) {
        const stack = this.stack();
        const frame = stack.length ? stack[0].id : undefined;
        let stop = true;
        if (info.bp.condition) stop = !!this.g.cond(info.bp.condition, frame);
        if (stop && info.bp.logMessage) {
          this.host.emit({ type: 'log', level: 'info', message: String(this.g.interp(info.bp.logMessage, frame)), file: info.file, line: info.line });
          stop = false;
        }
        if (!stop) { this.paused = true; return this.resumeQuiet(); }
      }
      this.stepMode = null;
      this.pauseRequested = false;
      const stack = this.stack();
      // after a hook yield Lua rewinds savedpc, so currentline of the top frame is the
      // previous instruction's line: the hook's line event is the real position
      if (stack[0] && info.line && (!info.file || stack[0].file === info.file)) stack[0].line = info.line;
      const scopes = stack.length ? this.scopes(stack[0].id) : [];
      this.host.emit({ type: 'paused', reason: info.reason, file: stack[0]?.file ?? info.file, line: stack[0]?.line ?? info.line, stack, scopes });
      this.onPause?.(true);
      return 'paused';
    }
    if (st === 'done' && this.stepMode && this.stepMode !== 'into') {
      // stepped past the end of the job: stop at the first line of the next one
      this.stepMode = 'into';
    }
    return st;
  }

  private resumeQuiet(): RunStatus {
    this.restorePc();
    this.paused = false;
    return this.after(this.fResume() as RunStatus);
  }

  /** details of the last job error, with the location mapped to a project file */
  lastError(): LuaError {
    let raw: { msg?: string; stack?: { file: string; line: number; name: string }[]; traceback?: string } = {};
    try { raw = JSON.parse(this.g.errjson()); } catch { /* ignore */ }
    const msg = raw.msg ?? 'erro desconhecido';
    const loc = mapErrorLocation(msg);
    const stack: StackFrame[] = (raw.stack ?? []).map((f, i) => ({ id: i + 1, name: f.name, file: f.file, line: f.line }));
    return { message: msg, file: loc.file ?? stack[0]?.file, line: loc.line ?? stack[0]?.line, stack, traceback: raw.traceback };
  }

  /** forget the job coroutine (after a fatal error) */
  resetJobs() { this.g.reset(); this.paused = false; }

  /* --------------------------------------------------------- debugger */

  setBreakpoints(bps: Breakpoint[]) {
    this.bpByFile.clear();
    this.bpLines.clear();
    for (const b of bps) {
      if (!b.enabled) continue;
      const f = normalize(b.file);
      let m = this.bpByFile.get(f);
      if (!m) this.bpByFile.set(f, (m = new Map()));
      m.set(b.line, b);
      this.bpLines.add(b.line);
    }
  }

  /** request a pause at the next executed line (works between frames too) */
  requestPause() { this.pauseRequested = true; }
  /** withdraw a pending requestPause() */
  cancelPause() { this.pauseRequested = false; }

  /** resume execution after a pause. Returns the job status (or 'done' if not paused). */
  continue(): RunStatus { this.stepMode = null; return this.resumeJob(); }

  step(kind: StepKind): RunStatus {
    if (!this.paused) { this.stepMode = 'into'; return 'done'; }
    this.stepMode = kind;
    const top = this.stackThreadDepth();
    this.stepThread = top.thread;
    this.stepDepth = top.depth;
    return this.resumeJob();
  }

  stack(): StackFrame[] {
    try { return JSON.parse(this.g.stackjson()) as StackFrame[]; } catch { return []; }
  }
  scopes(frameId: number): Scope[] {
    try { return JSON.parse(this.g.scopesjson(frameId)) as Scope[]; } catch { return []; }
  }
  variables(ref: number): Variable[] {
    try { return JSON.parse(this.g.varsjson(ref)) as Variable[]; } catch { return []; }
  }
  /** evaluates in the paused frame (or globals when running); throws on Lua errors */
  evaluate(expr: string, frameId?: number): Variable {
    this.inspecting++;
    let v: Variable;
    try { v = JSON.parse(this.g.evaljson(expr, this.paused ? frameId ?? 1 : undefined)) as Variable; }
    finally { this.inspecting--; }
    if (v.type === 'error') throw new Error(v.value.replace(/^gide:eval:\d+:\s*/, ''));
    return v;
  }
  /** runs statements/expressions; returns described results joined by tabs; throws on Lua errors */
  repl(code: string, frameId?: number): string {
    this.inspecting++;
    let r: { ok: boolean; text: string };
    try { r = JSON.parse(String(this.g.repl(code, this.paused ? frameId ?? 1 : undefined))); }
    finally { this.inspecting--; }
    if (!r.ok) throw new Error(r.text.replace(/^gide:eval:\d+:\s*/, ''));
    return r.text;
  }

  /* ------------------------------------------------------- hot reload */

  /**
   * Re-run a changed Lua file preserving state (globals keep their values,
   * new functions are rebound to the old upvalue cells, module tables are
   * patched in place). Returns null on success or an error message.
   */
  reloadFile(path: string, data?: Uint8Array): string | null {
    if (this.paused) return 'não é possível recarregar enquanto pausado';
    const oldText = this.readText(path) ?? '';
    if (data) this.updateFile(path, data);
    const changed = changedTopLevelLiterals(oldText, this.readText(path) ?? '');
    this.inspecting++;
    try {
      const r = String(this.g.reload(normalize(path), changed.join(',')));
      return r === 'ok' ? null : r.replace(/^erro: /, '');
    } catch (e: any) {
      return String(e?.message ?? e);
    } finally { this.inspecting--; }
  }

  /* --------------------------------------------------------- profiler */

  /** Lua heap in KB (collectgarbage("count")) */
  memoryKB(): number { return Number(this.g.memkb()); }

  /**
   * Phase label attached to the next profiler samples (e.g. 'update', 'draw').
   * Frameworks set it around their callbacks so samples can be scaled by the
   * measured time of the callback that contains them.
   */
  setProfilePhase(phase: string) { this.phase = phase; }
  private phase = '';

  /**
   * Sampled self time per Lua function since the last call (estimates).
   *  - takeProfile(windowMs): all samples scaled to `windowMs`.
   *  - takeProfile({ update: 3.2, draw: 1.1 }): samples of each phase scaled to
   *    that phase's measured time; samples outside the listed phases are dropped.
   * `calls` is the number of samples (not real call counts).
   */
  takeProfile(ms: number | Record<string, number>): Record<string, { calls: number; totalMs: number; selfMs: number; phase?: string }> {
    const out: Record<string, { calls: number; totalMs: number; selfMs: number; phase?: string }> = {};
    const add = (k: string, n: number, v: number, phase?: string) => {
      const o = out[k] ?? (out[k] = { calls: 0, totalMs: 0, selfMs: 0, phase });
      o.calls += n; o.totalMs += v; o.selfMs += v;
    };
    if (typeof ms === 'number') {
      let total = 0;
      for (const m of this.samples.values()) for (const n of m.values()) total += n;
      for (const m of this.samples.values()) for (const [k, n] of m) add(k, n, (n / (total || 1)) * ms);
    } else {
      for (const [phase, m] of this.samples) {
        const pm = ms[phase];
        if (pm == null) continue;
        let total = 0;
        for (const n of m.values()) total += n;
        for (const [k, n] of m) add(k, n, (n / (total || 1)) * pm, phase);
      }
    }
    this.samples.clear();
    return out;
  }

  /** profiler key ("name (file:line)" prefix-less suffix) of a global function path, for matching samples */
  functionSite(path: string): string | null {
    const r = this.exec(`local f = __gide.resolvePath(${JSON.stringify(path)}) if type(f) ~= 'function' then return nil end local i = debug.getinfo(f, 'S') return '(' .. i.short_src .. ':' .. i.linedefined .. ')'`, '=gide:site');
    return typeof r === 'string' ? r : null;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    try { this.engine.global.close(); } catch { /* ignore */ }
    try { this.lua.module.removeFunction(this.hookPtr); } catch { /* ignore */ }
  }

  /* -------------------------------------------------- pc adjustment */

  /**
   * A hook that yields makes Lua rewind savedpc by one instruction, so while
   * paused getinfo/getlocal see the *previous* instruction (wrong line, and
   * parameters look inactive at function entry). While paused we move savedpc
   * forward again and restore it right before resuming. Verified: if the line
   * does not match the hook's line event the change is undone.
   */
  private adjustedCi = 0;
  private advancePc(line: number) {
    const L = this.lastHookThread;
    const ar = this.arScratch;
    const mod = this.lua.module;
    if (!L || !this.lua.lua_getstack(L, 0, ar)) return;
    const ci = mod.getValue(ar + AR_ICI, '*') as number;
    if (!ci) return;
    const pc = mod.getValue(ci + CI_SAVEDPC, '*') as number;
    mod.setValue(ci + CI_SAVEDPC, pc + 4, '*');
    this.lua.lua_getstack(L, 0, ar);
    this.lua.lua_getinfo(L, 'l', ar);
    if ((mod.getValue(ar + AR_CURRENTLINE, 'i32') as number) === line) this.adjustedCi = ci;
    else mod.setValue(ci + CI_SAVEDPC, pc, '*');
  }
  private restorePc() {
    if (!this.adjustedCi) return;
    const mod = this.lua.module;
    mod.setValue(this.adjustedCi + CI_SAVEDPC, (mod.getValue(this.adjustedCi + CI_SAVEDPC, '*') as number) - 4, '*');
    this.adjustedCi = 0;
  }

  /* ------------------------------------------------------------- hook */

  private cstr(ptr: number, max = 512): string {
    if (!ptr) return '';
    const heap = this.lua.module.HEAPU8;
    let end = ptr;
    while (heap[end] && end - ptr < max) end++;
    return dec.decode(heap.subarray(ptr, end));
  }

  private sourceOf(L: number, ar: number): string {
    this.lua.lua_getinfo(L, 'S', ar);
    const ptr = this.lua.module.getValue(ar + AR_SOURCE, '*') as number;
    let s = this.srcCache.get(ptr);
    if (s === undefined) { s = this.cstr(ptr, 300); if (this.srcCache.size < 5000) this.srcCache.set(ptr, s); }
    return s;
  }

  private depth(L: number): number {
    let d = 0;
    while (this.lua.lua_getstack(L, d, this.arScratch)) d++;
    return d;
  }

  private stackThreadDepth(): { thread: number; depth: number } {
    // the innermost suspended thread is where execution stopped: remembered by the hook
    return { thread: this.lastHookThread, depth: this.lastHookDepth };
  }
  private lastHookThread = 0;
  private lastHookDepth = 0;

  private hook(L: number, ar: number) {
    if (this.inspecting > 0 && this.paused) return;
    const mod = this.lua.module;
    const event = mod.getValue(ar + AR_EVENT, 'i32') as number;
    if (event === LUA_HOOKCOUNT) {
      if (this.profiling) this.sample(L);
      if (performance.now() - this.jobStart > this.watchdogMs && !this.watchdogHit) {
        this.watchdogHit = true;
        if (this.debug && this.lua.lua_isyieldable(L)) {
          this.host.emit({ type: 'log', level: 'warn', message: `Execução passou de ${this.watchdogMs / 1000}s (loop infinito?). Pausado.` });
          this.pauseInfo = { reason: 'pause' };
          this.pausePending = true;
          this.lastHookThread = L;
          this.lastHookDepth = this.depth(L);
          this.lua.lua_yield(L, 0);
          return;
        }
        this.lua.lua_pushstring(L, `script demorou mais de ${this.watchdogMs / 1000}s (loop infinito?)`);
        this.lua.lua_error(L);
      }
      return;
    }
    if (event !== LUA_HOOKLINE || this.inspecting > 0) return;
    const line = mod.getValue(ar + AR_CURRENTLINE, 'i32') as number;
    let reason: 'breakpoint' | 'step' | 'pause' | null = null;
    let bp: Breakpoint | undefined;
    let file: string | undefined;
    if (this.bpLines.has(line)) {
      const src = this.sourceOf(L, ar);
      if (src.charCodeAt(0) === 64 /* @ */) {
        file = src.slice(1);
        bp = this.bpByFile.get(file)?.get(line);
        if (bp) reason = 'breakpoint';
      }
    }
    if (!reason && (this.stepMode || this.pauseRequested)) {
      const src = this.sourceOf(L, ar);
      if (src.charCodeAt(0) !== 64) return; // internal / string chunks
      file = src.slice(1);
      if (this.pauseRequested || this.stepMode === 'into') reason = this.pauseRequested ? 'pause' : 'step';
      else {
        const d = this.depth(L);
        if (L !== this.stepThread) reason = null;
        else if (this.stepMode === 'over' && d <= this.stepDepth) reason = 'step';
        else if (this.stepMode === 'out' && d < this.stepDepth) reason = 'step';
      }
    }
    if (!reason) return;
    if (!this.lua.lua_isyieldable(L)) {
      const key = `${file}:${line}`;
      if (!this.warnedNonYield.has(key)) {
        this.warnedNonYield.add(key);
        this.host.emit({ type: 'log', level: 'warn', message: `Não foi possível pausar em ${key}: código chamado por uma função nativa (ex.: table.sort, string.gsub). Breakpoint ignorado.`, file, line });
      }
      return;
    }
    this.pauseInfo = { reason, file, line, bp };
    this.pausePending = true;
    this.lastHookThread = L;
    this.lastHookDepth = this.depth(L);
    this.lua.lua_yield(L, 0);
  }

  private sample(L: number) {
    const ar = this.arScratch;
    if (!this.lua.lua_getstack(L, 0, ar)) return;
    this.lua.lua_getinfo(L, 'Sn', ar);
    const mod = this.lua.module;
    const namePtr = mod.getValue(ar + AR_NAME, '*') as number;
    const name = namePtr ? this.cstr(namePtr, 80) : '';
    const shortSrc = this.cstr(ar + AR_SHORTSRC, 60);
    const ld = mod.getValue(ar + AR_LINEDEFINED, 'i32') as number;
    if (shortSrc.startsWith('gide')) return;
    const key = ld <= 0 ? (name || shortSrc) : `${name || 'anônima'} (${shortSrc}:${ld})`;
    let m = this.samples.get(this.phase);
    if (!m) this.samples.set(this.phase, (m = new Map()));
    m.set(key, (m.get(key) ?? 0) + 1);
  }
}

/* ------------------------------------------------------------- helpers */

/**
 * Names of top-level `local NAME = literal` declarations whose literal text
 * changed between two versions of a file. Hot reload keeps runtime values of
 * other locals (state) but applies these (tweaked constants).
 */
export function changedTopLevelLiterals(oldText: string, newText: string): string[] {
  const scan = (t: string) => {
    const m = new Map<string, string>();
    for (const line of t.split('\n')) {
      const x = /^local\s+([A-Za-z_][\w\s,]*?)\s*=\s*(.+?)\s*(?:--.*)?$/.exec(line);
      if (!x) continue;
      const names = x[1].split(',').map((n) => n.trim());
      const vals = x[2].split(',').map((v) => v.trim());
      names.forEach((n, i) => m.set(n, vals[i] ?? ''));
    }
    return m;
  };
  const a = scan(oldText), b = scan(newText);
  const out: string[] = [];
  for (const [n, v] of b) if (a.has(n) && a.get(n) !== v && /^(-?[\d.]+(e-?\d+)?|0x[\da-f]+|".*"|'.*'|true|false|nil)$/i.test(v)) out.push(n);
  return out;
}

export function normalize(p: string): string {
  return p.replace(/\\/g, '/').replace(/^\.?\//, '').replace(/\/{2,}/g, '/');
}

/** "main.lua:12: attempt to ..." -> {file, line} */
export function mapErrorLocation(msg: string): { file?: string; line?: number; message: string } {
  const m = /^([^\s:][^:\n]*\.lua):(\d+):\s?([\s\S]*)$/.exec(msg);
  if (m) return { file: m[1], line: +m[2], message: m[3] };
  return { message: msg };
}

function luaString(s: string): string {
  // long bracket with a level that does not occur in the text
  let eq = '';
  while (s.includes(']' + eq + ']')) eq += '=';
  return `[${eq}[\n${s}]${eq}]`;
}

export { LuaMultiReturn };
