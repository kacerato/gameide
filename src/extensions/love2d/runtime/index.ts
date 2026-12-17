import type { Breakpoint, GameRuntime, Resolution, RuntimeFactory, RuntimeHost, RuntimeStartOptions, Scope, Variable } from '../../../core/types';
import { LuaVM, type RunStatus } from '../../../runtime/lua';
import { LOVE_API } from './api-lua';
import { luajitCheck } from '../luajit';
import { Handles, IMAGE_EXT, AUDIO_EXT, FONT_EXT, mimeOf } from './common';
import { Graphics } from './graphics';
import { Audio } from './audio';
import { Input } from './input';
import { Physics } from './physics';
import { createBridge, SaveFS, type LoveEnv } from './bridge';

interface Job { name: string; run(): RunStatus; done?(): void }

/**
 * LÖVE 11.5 web runtime: love.* emulated on Canvas2D/WebGL/WebAudio over the
 * shared Lua VM (src/runtime/lua). Boot sequence mirrors love's boot.lua:
 * conf.lua -> love.conf(t) -> main.lua -> love.run() -> main loop each frame.
 * Every step is a debuggable job, so breakpoints work in conf.lua, the main
 * chunk, love.load and every callback.
 */
class LoveRuntime implements GameRuntime {
  private opts!: RuntimeStartOptions;
  private host!: RuntimeHost;
  private vm: LuaVM | null = null;
  private h = new Handles();
  private gfx!: Graphics;
  private audio!: Audio;
  private input!: Input;
  private physics!: Physics;
  private env!: LoveEnv;
  private jobs: Job[] = [];
  private current: Job | null = null;
  private raf = 0;
  private running = false; // main loop active
  private frozen = false; // paused by the IDE (not by the debugger)
  private dead = false;
  private wantFreeze = false;
  private metricsAt = 0;
  private frameTimes: number[] = [];
  private luaMs = 0;
  private fonts: FontFace[] = [];
  private siteCache = new Map<string, string>();

  async start(opts: RuntimeStartOptions): Promise<void> {
    this.opts = opts;
    this.host = opts.host;
    const canvas = opts.canvas;
    this.gfx = new Graphics(this.h, canvas);
    this.gfx.log = (m) => this.host.emit({ type: 'log', level: 'warn', message: m });
    this.audio = new Audio(this.h);
    this.input = new Input(canvas);
    this.input.onGesture = () => this.audio.unlock();
    this.physics = new Physics(this.h);
    const save = new SaveFS();
    save.setIdentity(opts.manifest.name || 'love');
    this.env = {
      h: this.h, gfx: this.gfx, audio: this.audio, input: this.input, physics: this.physics,
      vm: () => this.vm!, files: opts.files, canvas, save, previewSafeInsets: opts.host.previewSafeInsets,
      timer: { last: performance.now(), dt: 0, fps: 0, frames: 0, fpsTime: performance.now(), avg: [], start: performance.now(), updateMs: 0, drawMs: 0, win: { frames: 0, update: 0, draw: 0 } },
      title: opts.manifest.name, fullscreen: false,
      quit: (s) => this.quit(s), restart: () => void this.restartGame(),
      pushEvent: (e) => this.input.queue.push(e),
      log: (level, msg) => this.host.emit({ type: 'log', level, message: msg }),
    };
    await this.preloadAssets(opts.files);
    this.vm = await LuaVM.create({
      files: opts.files,
      host: opts.host,
      debug: opts.debug,
      breakpoints: opts.breakpoints,
      stopOnEntry: opts.stopOnEntry,
      bindings: { __love_js: createBridge(this.env) },
      checkSource: luajitCheck, // real LÖVE runs LuaJIT: refuse 5.3/5.4-only code before loading it
      onPause: (p) => { this.audio.suspend(p); if (p) this.wantFreeze = false; },
    });
    if (import.meta.env.DEV) (window as any).__gideLove = this; // inspection from devtools
    this.vm.exec(LOVE_API, '=gide:love');
    // LuaJIT: utf8 is a module (require("utf8")), not a global; bit is global (shim in the prelude)
    this.vm.exec('local u = utf8 package.preload.utf8 = function() return u end utf8 = nil', '=gide:luajit');
    this.vm.sealGlobals();
    this.input.attach();
    this.host.emit({ type: 'started' });
    this.boot();
  }

  /** decode images/audio/fonts up front: love.graphics.newImage etc. are synchronous */
  private async preloadAssets(files: Map<string, Uint8Array>) {
    const tasks: Promise<unknown>[] = [];
    for (const [path, bytes] of files) {
      if (IMAGE_EXT.test(path)) {
        tasks.push(createImageBitmap(new Blob([bytes as BlobPart], { type: mimeOf(path) }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
          .then((b) => { this.gfx.bitmaps.set(path, b); })
          .catch(() => this.host.emit({ type: 'log', level: 'warn', message: `Imagem não decodificada: ${path}` })));
      } else if (AUDIO_EXT.test(path)) {
        tasks.push(this.audio.preload(path, bytes, mimeOf(path)));
      } else if (FONT_EXT.test(path)) {
        const fam = 'gide-font-' + path.replace(/[^\w]/g, '_');
        const face = new FontFace(fam, bytes.slice().buffer);
        tasks.push(face.load().then((f) => { document.fonts.add(f); this.fonts.push(f); this.gfx.fontFaces.set(path, fam); })
          .catch(() => this.host.emit({ type: 'log', level: 'warn', message: `Fonte não carregada: ${path}` })));
      }
    }
    await Promise.all(tasks);
  }

  /* ------------------------------------------------------------ boot */

  private boot() {
    const vm = this.vm!;
    const files = this.opts.files;
    const res = this.opts.resolution;
    if (files.has('conf.lua')) this.jobs.push({ name: 'conf.lua', run: () => vm.runFile('conf.lua') });
    this.jobs.push({
      name: 'love.conf',
      run: () => vm.runCode(`local t = love._confdefaults() t.window.width, t.window.height = ${res.width}, ${res.height} t.identity = love.filesystem.getIdentity() if love.conf then love.conf(t) end __love_conf = t`),
      done: () => this.applyConf(),
    });
    if (!files.has('main.lua')) {
      this.fatal({ message: 'Nenhum main.lua encontrado no projeto. Crie main.lua com love.load/love.update/love.draw.', stack: [] });
      return;
    }
    this.jobs.push({ name: 'main.lua', run: () => vm.runFile('main.lua') });
    this.jobs.push({ name: 'love.run', run: () => vm.runCode('__love_loop = love.run()') });
    this.drive();
  }

  private applyConf() {
    const t = this.vm!.getGlobal('__love_conf') as { window?: { width?: number; height?: number; title?: string }; identity?: string } | null;
    this.vm!.exec('__love_conf = nil');
    if (!t) return;
    if (t.identity) this.env.save.setIdentity(String(t.identity));
    if (t.window?.title) this.env.title = String(t.window.title);
    const w = t.window?.width, hh = t.window?.height;
    if (w && hh && (w !== this.opts.canvas.width || hh !== this.opts.canvas.height)) {
      // conf.lua decides the game size like in real LÖVE
      this.confSize = { width: w, height: hh };
      this.applySize();
      // the preview frame re-lays out on window resize with the IDE resolution: re-apply ours after it
      addEventListener('resize', this.applySize);
    }
  }

  private confSize: Resolution | null = null;
  private applySize = () => {
    const r = this.confSize;
    if (!r || this.dead) return;
    const c = this.opts.canvas;
    if (c.width !== r.width) c.width = r.width;
    if (c.height !== r.height) c.height = r.height;
    const s = Math.min(innerWidth / r.width, innerHeight / r.height);
    c.style.width = r.width * s + 'px'; c.style.height = r.height * s + 'px';
  };

  /** run queued jobs until one pauses or fails */
  private drive(st?: RunStatus) {
    while (!this.dead) {
      if (st === 'paused') return;
      if (st === 'error') { this.fatal(this.vm!.lastError()); return; }
      if (st === 'done' && this.current) {
        const c = this.current;
        this.current = null;
        c.done?.();
        if (c.name === 'frame') this.afterFrame();
      }
      const next = this.jobs.shift();
      if (!next) break;
      this.current = next;
      const t0 = performance.now();
      st = next.run();
      this.luaMs += performance.now() - t0;
    }
    if (!this.dead && !this.running && !this.current && !this.jobs.length) {
      this.running = true;
      this.env.timer.last = performance.now();
      this.loop();
    }
  }

  private timer = 0;
  /** rAF, with a timer fallback so the game keeps ticking when the preview is hidden (rAF paused) */
  private schedule() {
    this.raf = requestAnimationFrame(this.loop);
    this.timer = window.setTimeout(this.loop, 100);
  }

  private loop = () => {
    if (this.dead) return;
    cancelAnimationFrame(this.raf);
    clearTimeout(this.timer);
    this.schedule();
    if (this.frozen || this.current || this.vm?.paused) return;
    const t0 = performance.now();
    this.gfx.beginFrame();
    this.gfx.resetForRun();
    this.current = { name: 'frame', run: () => this.vm!.call('__love_loop') };
    const st = this.current.run();
    this.luaMs += performance.now() - t0;
    this.frameTimes.push(performance.now() - t0);
    this.drive(st);
  };

  private afterFrame() {
    const r = this.vm!.result();
    if (r != null) { this.quit(r); return; }
    if (this.wantFreeze) {
      // pause requested but no user line ran during the frame
      this.wantFreeze = false;
      this.vm!.cancelPause();
      this.frozen = true;
      this.audio.suspend(true);
      this.host.emit({ type: 'paused', reason: 'pause', stack: [] });
    }
    const now = performance.now();
    if (now - this.metricsAt >= 500) this.sendMetrics(now);
  }

  private sendMetrics(now: number) {
    const window = now - (this.metricsAt || now - 500);
    this.metricsAt = now;
    const ft = this.frameTimes;
    const avg = ft.length ? ft.reduce((a, b) => a + b, 0) / ft.length : 0;
    this.frameTimes = [];
    const vm = this.vm!;
    // sampled Lua functions, scaled per phase to the measured time of love.update / love.draw
    const win = this.env.timer.win;
    const sampled = vm.takeProfile({ update: win.update, draw: win.draw });
    const fn: Record<string, { calls: number; totalMs: number; selfMs?: number }> = {};
    void window;
    this.luaMs = 0;
    for (const [phase, path] of [['update', 'love.update'], ['draw', 'love.draw']] as const) {
      const total = phase === 'update' ? win.update : win.draw;
      if (!win.frames) continue;
      // samples taken in the callback's own body are its self time; the rest belong to callees
      const site = this.siteCache.get(path) ?? vm.functionSite(path);
      if (site) this.siteCache.set(path, site);
      let children = 0;
      for (const [k, v] of Object.entries(sampled)) if (v.phase === phase && !(site && k.endsWith(site))) children += v.totalMs;
      fn[path] = { calls: win.frames, totalMs: total, selfMs: Math.max(0, total - children) };
    }
    for (const [k, v] of Object.entries(sampled)) {
      // the callback's own body is already reported as love.update / love.draw
      const site = this.siteCache.get(v.phase === 'update' ? 'love.update' : 'love.draw');
      if (site && k.endsWith(site)) continue;
      const cur = fn[k];
      if (cur) { cur.calls += v.calls; cur.totalMs += v.totalMs; cur.selfMs = (cur.selfMs ?? 0) + v.selfMs; }
      else fn[k] = { calls: v.calls, totalMs: v.totalMs, selfMs: v.selfMs };
    }
    this.env.timer.win = { frames: 0, update: 0, draw: 0 };
    this.host.emit({
      type: 'metrics',
      metrics: {
        fps: this.env.timer.fps,
        frameTime: avg,
        updateTime: this.env.timer.updateMs,
        drawTime: this.env.timer.drawMs,
        memoryKB: Math.round(vm.memoryKB()),
        drawCalls: this.gfx.stats.drawcalls,
        textureMemoryKB: this.gfx.textureMemoryKB(),
        functions: fn,
        custom: { canvasSwitches: this.gfx.stats.canvasswitches, shaderSwitches: this.gfx.stats.shaderswitches, sources: this.audio.active() },
      },
    });
  }

  private fatal(e: { message: string; file?: string; line?: number; stack: import('../../../core/types').StackFrame[]; traceback?: string }) {
    this.dead = true;
    cancelAnimationFrame(this.raf); clearTimeout(this.timer);
    this.audio.stopAll();
    this.host.emit({ type: 'error', message: e.message, file: e.file, line: e.line, stack: e.stack, fatal: true });
    const trace = (e.traceback ?? '').split('\n').filter((l) => !/gide:|\[C\]: in \?|\(\.\.\.tail calls\.\.\.\)/.test(l)).slice(1).join('\n');
    this.gfx.drawError(e.message, trace ? 'Traceback\n' + trace : '');
  }

  private quit(status: unknown) {
    this.dead = true;
    cancelAnimationFrame(this.raf); clearTimeout(this.timer);
    this.audio.stopAll();
    this.host.emit({ type: 'stopped', reason: `love.event.quit(${status ?? ''})` });
  }

  private async restartGame() {
    const opts = this.opts;
    this.stop();
    this.dead = false;
    this.h = new Handles();
    this.jobs = []; this.current = null; this.running = false; this.frozen = false;
    await this.start(opts);
  }

  /* ------------------------------------------------------ GameRuntime */

  stop(): void {
    this.dead = true;
    cancelAnimationFrame(this.raf); clearTimeout(this.timer);
    this.input?.detach();
    removeEventListener('resize', this.applySize);
    this.audio?.dispose();
    for (const f of this.fonts) document.fonts.delete(f);
    this.vm?.dispose();
    this.vm = null;
    this.h.clear();
  }

  pause(): void {
    if (this.dead) return;
    if (this.opts.debug && this.vm) { this.vm.requestPause(); this.wantFreeze = true; return; }
    this.frozen = true;
    this.audio.suspend(true);
    this.host.emit({ type: 'paused', reason: 'pause', stack: [] });
  }

  resume(): void {
    if (this.vm?.paused) { this.continue(); return; }
    if (!this.frozen) return;
    this.frozen = false;
    this.env.timer.last = performance.now();
    this.audio.suspend(false);
    this.host.emit({ type: 'resumed' });
  }

  continue(): void {
    if (this.frozen && !this.vm?.paused) { this.resume(); return; }
    if (!this.vm?.paused) return;
    this.env.timer.last = performance.now();
    this.drive(this.vm.continue());
  }

  step(kind: 'over' | 'into' | 'out'): void {
    if (!this.vm) return;
    if (this.frozen && !this.vm.paused) { this.frozen = false; this.vm.requestPause(); this.host.emit({ type: 'resumed' }); return; }
    if (!this.vm.paused) return;
    this.env.timer.last = performance.now();
    this.drive(this.vm.step(kind));
  }

  setBreakpoints(bps: Breakpoint[]): void { this.vm?.setBreakpoints(bps); }

  async getScopes(frameId: number): Promise<Scope[]> { return this.vm ? this.vm.scopes(frameId) : []; }
  async getVariables(ref: number): Promise<Variable[]> { return this.vm ? this.vm.variables(ref) : []; }
  async evaluate(expr: string, frameId?: number): Promise<Variable> {
    if (!this.vm) throw new Error('runtime parado');
    return this.vm.evaluate(expr, frameId);
  }
  async repl(code: string): Promise<string> {
    if (!this.vm) throw new Error('runtime parado');
    return this.vm.repl(code);
  }

  resize(res: Resolution): void {
    // explicit resolution change from the IDE (device preset / rotation) wins over conf.lua
    this.confSize = null;
    this.input.queue.push(['resize', res.width, res.height]);
  }

  async hotReload(changed: { path: string; data: Uint8Array }[]): Promise<boolean> {
    const vm = this.vm;
    if (!vm || this.dead) return false;
    if (vm.paused) return false;
    this.siteCache.clear();
    for (const { path, data } of changed) {
      if (path === 'conf.lua' || path === 'gameide.json') return false;
      if (path.endsWith('.lua')) {
        const err = vm.reloadFile(path, data);
        if (err) {
          this.host.emit({ type: 'log', level: 'error', message: `Hot reload de ${path} falhou: ${err}`, file: path });
          return false;
        }
        this.host.emit({ type: 'log', level: 'info', message: `${path} recarregado (estado preservado)` });
      } else {
        vm.updateFile(path, data);
        if (IMAGE_EXT.test(path)) {
          try {
            const bmp = await createImageBitmap(new Blob([data as BlobPart], { type: mimeOf(path) }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
            this.gfx.reloadImage(path, bmp);
          } catch { return false; }
        } else if (AUDIO_EXT.test(path)) await this.audio.preload(path, data, mimeOf(path));
        else if (FONT_EXT.test(path)) return false;
      }
    }
    return true;
  }
}

const factory: RuntimeFactory = () => new LoveRuntime();
export default factory;
