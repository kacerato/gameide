/**
 * Solar2D web runtime (preview iframe).
 *
 * The display list, events, transition/timer, composer, widget subset etc.
 * are implemented in Lua (./lua/*.lua) and run on the shared GameIDE Lua VM
 * (src/runtime/lua: wasmoon + debugger + profiler). This file provides the
 * native primitives (Canvas2D drawing, images, fonts, WebAudio, simplified
 * physics, network, preferences) and drives frames/input as debuggable jobs.
 */
import { LuaVM, normalize, type RunStatus } from '../../../runtime/lua';
import type { Breakpoint, GameRuntime, Resolution, RuntimeFactory, RuntimeHost, RuntimeStartOptions, Scope, Variable } from '../../../core/types';
import { Renderer } from './renderer';
import { imageSize } from './image-size';
import { lua51Issues, lua51Stub } from '../lua51';
import { Physics } from './physics';
import { SolarAudio } from './audio';
import CORE from './lua/core.lua?raw';
import ANIM from './lua/anim.lua?raw';
import SYSTEM from './lua/system.lua?raw';
import PHYSICS from './lua/physics.lua?raw';
import COMPOSER from './lua/composer.lua?raw';
import WIDGET from './lua/widget.lua?raw';
import BOOT from './lua/boot.lua?raw';

const PRELUDES: [string, string][] = [
  ['core', CORE], ['anim', ANIM], ['system', SYSTEM], ['physics', PHYSICS], ['composer', COMPOSER], ['widget', WIDGET], ['boot', BOOT],
];

const IMAGE_EXT = /\.(png|jpe?g|gif|webp|bmp|svg)$/i;
const FONT_EXT = /\.(ttf|otf|woff2?)$/i;
const MIME: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', svg: 'image/svg+xml' };

const KEY_NAMES: Record<string, string> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', ' ': 'space', Enter: 'enter', Escape: 'escape',
  Backspace: 'deleteBack', Delete: 'deleteForward', Tab: 'tab', PageUp: 'pageUp', PageDown: 'pageDown', Home: 'home', End: 'end',
  Insert: 'insert', CapsLock: 'capsLock', ContextMenu: 'menu', MediaPlayPause: 'mediaPlayPause',
};
function keyName(e: KeyboardEvent): string {
  if (KEY_NAMES[e.key]) return KEY_NAMES[e.key];
  if (e.key === 'Shift') return e.code === 'ShiftRight' ? 'rightShift' : 'leftShift';
  if (e.key === 'Control') return e.code === 'ControlRight' ? 'rightCtrl' : 'leftCtrl';
  if (e.key === 'Alt') return e.code === 'AltRight' ? 'rightAlt' : 'leftAlt';
  if (e.key === 'Meta') return e.code === 'MetaRight' ? 'rightCommand' : 'leftCommand';
  if (/^F\d+$/.test(e.key)) return e.key.toLowerCase();
  if (e.key.length === 1) return e.key.toLowerCase();
  return e.key.toLowerCase();
}

const dec = new TextDecoder();
const enc = new TextEncoder();

class SolarRuntime implements GameRuntime {
  private opts!: RuntimeStartOptions;
  private host!: RuntimeHost;
  private files = new Map<string, Uint8Array>();
  private vm: LuaVM | null = null;
  private renderer!: Renderer;
  private physics = new Physics();
  private audio: SolarAudio | null = null;
  private res: Resolution = { width: 320, height: 480 };
  private raf = 0;
  private running = false;
  private halted = false;
  private userPaused = false;
  private phase: 'main' | 'loop' = 'main';
  private fps = 30;
  private gameTime = 0;
  private lastFrameT = 0;
  private queue: [string, unknown[]][] = [];
  private pendingMouse: unknown[] | null = null;
  private cleanup: (() => void)[] = [];
  private fontFaces: FontFace[] = [];
  private alertEl: HTMLElement | null = null;
  private wantAccel = false;
  // metrics
  private mFrames = 0;
  private mLuaMs = 0;
  private mWindowStart = 0;
  private mRunMs = 0;

  async start(opts: RuntimeStartOptions): Promise<void> {
    this.opts = opts;
    this.host = opts.host;
    this.res = { ...opts.resolution };
    this.files = new Map([...opts.files].map(([k, v]) => [normalize(k), v]));
    this.renderer = new Renderer(opts.canvas);
    this.installInput();
    await this.boot();
  }

  /* ================================================================ boot */

  private async boot() {
    const { host, opts } = this;
    this.halted = false;
    this.phase = 'main';
    this.gameTime = 0;
    this.lastFrameT = 0;
    this.queue = [];
    this.physics.reset();
    this.renderer.images = [];
    this.renderer.sizes = [];
    this.renderer.imageIds.clear();
    this.bootGen++;
    await this.loadFonts();
    this.audio?.close();
    // audio.stop() e falhas de carga terminam o canal dentro de uma chamada Lua: adiar o callback
    // evita reentrar na VM ("cannot resume non-suspended coroutine")
    this.audio = new SolarAudio(this.files, (ch, completed) => queueMicrotask(() => this.job('__solar_event', 'audio', ch, completed)));
    this.vm?.dispose();
    this.vm = await LuaVM.create({
      files: new Map([...this.files].map(([p, b]) => [p, this.luaGuard(p, b)])),
      host,
      debug: opts.debug,
      breakpoints: opts.breakpoints,
      stopOnEntry: opts.stopOnEntry,
      bindings: { __N: this.natives() },
    });
    try {
      for (const [name, src] of PRELUDES) this.vm.exec(src, `=gide:solar2d/${name}`);
    } catch (e: any) {
      host.emit({ type: 'error', message: `Falha interna no runtime Solar2D: ${e?.message ?? e}`, fatal: true });
      this.halted = true;
      return;
    }
    this.vm.sealGlobals();
    this.fitCanvas();
    if (this.check(this.vm.call('__solar_init', this.res.width, this.res.height, ...this.safeInsets())) !== 'done') return;
    const entry = normalize(opts.manifest.entry || 'main.lua');
    if (!this.files.has(entry)) {
      host.emit({ type: 'error', message: `Arquivo de entrada "${entry}" não encontrado no projeto`, fatal: true });
      this.renderer.drawError(`Arquivo de entrada "${entry}" não encontrado.`);
      this.halted = true;
      return;
    }
    this.running = true;
    host.emit({ type: 'started' });
    const st = this.check(this.vm.runFile(entry));
    if (st === 'done') this.afterMain();
    if (!this.raf) this.raf = requestAnimationFrame(this.tick);
    this.startFallback();
  }

  private afterMain() {
    this.phase = 'loop';
    this.job('__solar_event', 'system', 'applicationStart');
  }

  private bootGen = 0;

  /**
   * O Solar2D real é Lua 5.1: um .lua com sintaxe de 5.2+ (`//`, bit a bit, goto...) falha no build
   * real, então o preview também recusa. O VM recebe um chunk que só dispara o erro, com arquivo e
   * linha, no momento em que o arquivo seria carregado.
   */
  private luaGuard(path: string, data: Uint8Array): Uint8Array {
    if (!path.endsWith('.lua')) return data;
    const issues = lua51Issues(dec.decode(data));
    return issues.length ? enc.encode(lua51Stub(path, issues)) : data;
  }

  /**
   * Imagens são decodificadas sob demanda, no primeiro newImage/newImageSheet: o tamanho sai do
   * cabeçalho do arquivo (resposta síncrona para o Lua) e os pixels chegam alguns ms depois.
   */
  private imageId(path: string): number {
    const r = this.renderer;
    const known = r.imageIds.get(path);
    if (known !== undefined) return known;
    const bytes = this.files.get(path);
    if (!bytes || !IMAGE_EXT.test(path)) return -1;
    const size = imageSize(bytes);
    if (!size) {
      this.host.emit({ type: 'log', level: 'warn', message: `Formato de imagem não reconhecido: ${path}` });
      return -1;
    }
    const id = r.images.length;
    r.images.push(null);
    r.sizes[id] = size;
    r.imageIds.set(path, id);
    const gen = this.bootGen;
    const ext = path.split('.').pop()!.toLowerCase();
    decodeImage(bytes, MIME[ext] ?? 'application/octet-stream').then((bmp) => {
      if (gen !== this.bootGen) { bmp.close(); return; }
      r.images[id] = bmp;
    }, () => {
      if (gen === this.bootGen) this.host.emit({ type: 'log', level: 'warn', message: `Não foi possível decodificar a imagem ${path}` });
    });
    return id;
  }

  private async loadFonts() {
    for (const f of this.fontFaces) document.fonts.delete(f);
    this.fontFaces = [];
    const r = this.renderer;
    r.fontFamilies.clear();
    let n = 0;
    for (const [p, bytes] of this.files) {
      if (!FONT_EXT.test(p)) continue;
      const family = `gide-solar-font-${n++}`;
      try {
        const face = new FontFace(family, bytes.slice().buffer as ArrayBuffer);
        await face.load();
        document.fonts.add(face);
        this.fontFaces.push(face);
        const file = p.split('/').pop()!;
        const base = file.replace(FONT_EXT, '');
        for (const key of [p, file, base]) r.fontFamilies.set(key, `"${family}", sans-serif`);
      } catch {
        this.host.emit({ type: 'log', level: 'warn', message: `Não foi possível carregar a fonte ${p}` });
      }
    }
  }

  /* ========================================================= jobs / loop */

  /** run a Lua entry point as a debuggable job (queued while the debugger is paused) */
  private job(fn: string, ...args: unknown[]): RunStatus | 'skip' {
    const vm = this.vm;
    if (!vm || this.halted || this.phase !== 'loop') return 'skip';
    if (vm.paused) { this.queue.push([fn, args]); return 'skip'; }
    return this.check(vm.call(fn, ...args));
  }

  private check(st: RunStatus): RunStatus {
    if (st === 'error') this.fatal();
    return st;
  }

  private fatal() {
    const vm = this.vm!;
    const e = vm.lastError();
    this.halted = true;
    // syntax error inside a required module: "main.lua:1: lib/mod.lua:3: ..." -> point at the module
    const nested = /^(?:[^\s:][^:\n]*\.lua:\d+:\s)+/.exec(e.message);
    if (nested) {
      const locs = [...nested[0].matchAll(/([^\s:][^:\n]*\.lua):(\d+):\s/g)];
      const last = locs[locs.length - 1];
      if (locs.length > 1 && last) { e.file = last[1]; e.line = +last[2]; }
    }
    const stack = e.stack.map((f) => (f.name && f.name !== '?' && f.name !== '__callback' ? f : { ...f, name: `função em ${f.file}:${f.line}` }));
    this.host.emit({ type: 'error', message: e.message, file: e.file, line: e.line, stack, fatal: true });
    this.renderer.drawError(e.traceback ?? e.message);
    vm.resetJobs();
  }

  private lastRafAt = 0;
  private fallback = 0;

  private tick = (t: number) => {
    this.raf = requestAnimationFrame(this.tick);
    this.lastRafAt = performance.now();
    this.frameStep(t);
  };

  /** rAF can stall in hidden/throttled iframes (some WebViews): keep the game running with a timer */
  private startFallback() {
    clearInterval(this.fallback);
    this.fallback = window.setInterval(() => {
      const now = performance.now();
      if (now - this.lastRafAt > 250) this.frameStep(now);
    }, 1000 / Math.max(30, this.fps));
  }

  private frameStep(t: number) {
    const vm = this.vm;
    if (!vm || !this.running || this.halted || this.userPaused || vm.paused || this.phase !== 'loop') { this.lastFrameT = 0; return; }
    const interval = 1000 / this.fps;
    if (this.lastFrameT && t - this.lastFrameT < interval - 2) return;
    const dt = this.lastFrameT ? Math.min(t - this.lastFrameT, 100) : interval;
    this.lastFrameT = t;
    this.fitCanvas();
    // input received while paused
    while (this.queue.length && !vm.paused && !this.halted) {
      const [fn, args] = this.queue.shift()!;
      this.check(vm.call(fn, ...args));
    }
    if (vm.paused || this.halted) return;
    if (this.pendingMouse) { const m = this.pendingMouse; this.pendingMouse = null; this.job('__solar_mouse', ...m); }
    this.gameTime += dt;
    const t0 = performance.now();
    this.job('__solar_frame', this.gameTime);
    const t1 = performance.now();
    this.mFrames++;
    this.mLuaMs += t1 - t0;
    if (!this.mWindowStart) this.mWindowStart = t1;
    if (t1 - this.mWindowStart >= 1000) this.emitMetrics(t1);
  }

  private emitMetrics(now: number) {
    const vm = this.vm!;
    const win = now - this.mWindowStart;
    this.host.emit({
      type: 'metrics',
      metrics: {
        fps: Math.round((this.mFrames * 1000) / win),
        frameTime: this.mLuaMs / Math.max(1, this.mFrames),
        updateTime: this.mLuaMs / Math.max(1, this.mFrames),
        memoryKB: Math.round(vm.memoryKB()),
        drawCalls: this.renderer.drawCalls,
        textureMemoryKB: this.renderer.textureMemoryKB(),
        functions: this.collectFunctions(vm),
      },
    });
    this.mFrames = 0;
    this.mLuaMs = 0;
    this.mWindowStart = now;
  }

  /** user callback timings (measured in Lua) merged with the VM's sampled profile */
  private collectFunctions(vm: LuaVM): Record<string, { calls: number; totalMs: number; selfMs: number }> {
    const out = vm.takeProfile(this.mLuaMs);
    if (vm.paused || this.halted) return out;
    if (vm.call('__solar_profile') !== 'done') return out;
    try {
      const t = JSON.parse(String(vm.result() ?? '{}')) as Record<string, [number, number]>;
      for (const [name, [calls, ms]] of Object.entries(t)) out[name] = { calls, totalMs: ms, selfMs: ms };
    } catch { /* ignore */ }
    return out;
  }

  /** backing store follows the on-screen size (sharp rendering) while Lua works in resolution units */
  private fitCanvas() {
    const c = this.renderer.canvas;
    const rect = c.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    let k = rect.width > 0 ? (rect.width * dpr) / this.res.width : 1;
    k = Math.max(1, Math.min(3, Math.round(k * 2) / 2));
    const w = Math.round(this.res.width * k), h = Math.round(this.res.height * k);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    this.renderer.k = w / this.res.width;
  }

  /* ================================================================ input */

  private installInput() {
    const canvas = this.opts.canvas;
    const on = <K extends keyof WindowEventMap>(target: EventTarget, ev: K | string, fn: (e: any) => void, opt?: AddEventListenerOptions) => {
      target.addEventListener(ev, fn, opt);
      this.cleanup.push(() => target.removeEventListener(ev, fn, opt));
    };
    const toRes = (e: PointerEvent | WheelEvent) => {
      const r = canvas.getBoundingClientRect();
      return [((e.clientX - r.left) * this.res.width) / Math.max(1, r.width), ((e.clientY - r.top) * this.res.height) / Math.max(1, r.height)];
    };
    const down = new Set<number>();
    on(canvas, 'pointerdown', (e: PointerEvent) => {
      e.preventDefault();
      this.audio?.unlock();
      canvas.focus();
      try { canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      down.add(e.pointerId);
      const [x, y] = toRes(e);
      this.job('__solar_touch', 'began', x, y, e.pointerId, this.gameTime);
    });
    on(canvas, 'pointermove', (e: PointerEvent) => {
      const [x, y] = toRes(e);
      if (down.has(e.pointerId)) this.job('__solar_touch', 'moved', x, y, e.pointerId, this.gameTime);
      if (e.pointerType === 'mouse') this.pendingMouse = [x, y, (e.buttons & 1) !== 0, (e.buttons & 2) !== 0, (e.buttons & 4) !== 0, 0, 0];
    });
    const up = (phase: string) => (e: PointerEvent) => {
      if (!down.delete(e.pointerId)) return;
      const [x, y] = toRes(e);
      this.job('__solar_touch', phase, x, y, e.pointerId, this.gameTime);
    };
    on(canvas, 'pointerup', up('ended'));
    on(canvas, 'pointercancel', up('cancelled'));
    on(canvas, 'contextmenu', (e: Event) => e.preventDefault());
    on(canvas, 'wheel', (e: WheelEvent) => {
      const [x, y] = toRes(e);
      this.job('__solar_mouse', x, y, false, false, false, e.deltaX, e.deltaY);
    }, { passive: true });
    const key = (phase: string) => (e: KeyboardEvent) => {
      if (e.repeat) return;
      this.audio?.unlock();
      const st = this.job('__solar_key', phase, keyName(e), e.keyCode || 0, e.shiftKey, e.ctrlKey, e.altKey, e.metaKey);
      if (st === 'done' && this.vm?.result()) e.preventDefault();
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    };
    on(window, 'keydown', key('down'));
    on(window, 'keyup', key('up'));
    on(document, 'visibilitychange', () => {
      if (document.hidden) { this.job('__solar_event', 'system', 'applicationSuspend'); this.audio?.suspend(); }
      else { this.job('__solar_event', 'system', 'applicationResume'); this.audio?.resumeAll(); }
    });
    let lastAccel = 0;
    on(window, 'devicemotion', (e: DeviceMotionEvent) => {
      if (!this.wantAccel) return;
      const now = performance.now();
      if (now - lastAccel < 100) return;
      lastAccel = now;
      const g = e.accelerationIncludingGravity;
      if (!g) return;
      const gx = (g.x ?? 0) / 9.81, gy = (g.y ?? 0) / 9.81, gz = (g.z ?? 0) / 9.81;
      this.job('__solar_event', 'accel', -gx, gy, gz, Math.hypot(gx, gy, gz) > 2);
    });
  }

  /* ======================================================= native bridge */

  private natives(): Record<string, (...a: any[]) => unknown> {
    const r = this.renderer;
    const ph = this.physics;
    const host = this.host;
    const prefKey = `gameide.solar2d.prefs.${this.opts.manifest.name}`;
    const docKey = `gameide.solar2d.docs.${this.opts.manifest.name}`;
    const loadStore = (k: string): Record<string, string> => { try { return JSON.parse(localStorage.getItem(k) ?? '{}'); } catch { return {}; } };
    const saveStore = (k: string, v: Record<string, string>) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* quota */ } };
    const audio = () => this.audio!;
    return {
      // misc
      now: () => performance.now(),
      log: (level: string, msg: string) => host.emit({ type: 'log', level: (level as any) ?? 'log', message: String(msg) }),
      fail: (msg: string) => host.emit({ type: 'error', message: String(msg), fatal: false }),
      readFile: (p: string) => { const k = normalize(String(p)); const b = this.files.get(k); return b ? dec.decode(this.luaGuard(k, b)) : undefined; },
      fileExists: (p: string) => this.files.has(normalize(String(p))),
      setBackground: (cr: number, cg: number, cb: number) => { r.bg = `rgb(${Math.round(cr * 255)},${Math.round(cg * 255)},${Math.round(cb * 255)})`; },
      setFps: (f: number) => { this.fps = f >= 55 ? 60 : f > 0 ? f : 30; },
      setSmoothing: (on: boolean) => { r.smoothing = !!on; },
      wantAccel: () => { this.wantAccel = true; },
      textureMemory: () => r.textureMemoryKB() * 1024,
      vibrate: () => { try { navigator.vibrate?.(200); } catch { /* ignore */ } },
      openURL: (url: string) => { try { window.open(url, '_blank', 'noopener'); return true; } catch { return false; } },
      exit: () => { this.stop(); host.emit({ type: 'stopped', reason: 'native.requestExit()' }); },
      online: () => navigator.onLine,
      prefGet: (k: string) => loadStore(prefKey)[k],
      prefSet: (k: string, v?: string) => { const s = loadStore(prefKey); if (v == null) delete s[k]; else s[k] = v; saveStore(prefKey, s); },
      docRead: (k: string) => loadStore(docKey)[k],
      docWrite: (k: string, v?: string) => { const s = loadStore(docKey); if (v == null) delete s[k]; else s[k] = v; saveStore(docKey, s); },
      alert: (id: number, title: string, msg: string, buttons: string) => this.showAlert(id, title, msg, buttons.split('\n')),
      alertCancel: () => { this.alertEl?.remove(); this.alertEl = null; },
      netRequest: (id: number, url: string, method: string, headers: string, body?: string) => {
        const h: Record<string, string> = {};
        for (const line of (headers || '').split('\n')) { const i = line.indexOf(':'); if (i > 0) h[line.slice(0, i).trim()] = line.slice(i + 1).trim(); }
        fetch(url, { method, headers: h, body: method === 'GET' || method === 'HEAD' ? undefined : body ?? undefined })
          .then(async (res) => this.job('__solar_event', 'net', id, res.status, false, await res.text()))
          .catch((e) => this.job('__solar_event', 'net', id, -1, true, String(e?.message ?? e)));
      },
      // drawing
      beginFrame: () => r.begin(),
      endFrame: () => r.end(),
      drawRect: (...a: any[]) => (r.drawRect as any)(...a),
      drawCircle: (...a: any[]) => (r.drawCircle as any)(...a),
      drawPath: (...a: any[]) => (r.drawPath as any)(...a),
      drawImage: (...a: any[]) => (r.drawImage as any)(...a),
      drawText: (...a: any[]) => (r.drawText as any)(...a),
      drawParticle: (...a: any[]) => (r.drawParticle as any)(...a),
      clipPush: (...a: any[]) => (r.clipPush as any)(...a),
      clipPop: () => r.clipPop(),
      paintColor: (a: number, b: number, c: number, d: number) => r.paintColor(a, b, c, d ?? 1),
      paintGradient: (...a: any[]) => (r.paintGradient as any)(...a),
      paintImage: (id: number) => r.paintImage(id),
      paintFree: (id: number) => r.paintFree(id),
      paintEffect: (id: number, name: string) => r.paintEffect(id, String(name ?? '')),
      paintEffectParam: (id: number, k: string, v: number) => r.paintEffectParam(id, String(k), v),
      pathNew: () => r.pathNew(),
      pathPoint: (id: number, x: number, y: number) => r.pathPoint(id, x, y),
      pathFree: (id: number) => r.pathFree(id),
      textNew: () => r.textNew(),
      textFree: (id: number) => r.textFree(id),
      textSet: (id: number, text: string, font: string, size: number, wrap: number, align: string) => r.textSet(id, String(text), String(font), size, wrap ?? 0, String(align ?? 'left')),
      textHeight: (id: number) => r.textHeight(id),
      imageId: (p: string) => this.imageId(normalize(String(p))),
      imageW: (id: number) => r.sizes[id]?.[0] ?? 0,
      imageH: (id: number) => r.sizes[id]?.[1] ?? 0,
      targetNew: () => r.targetNew(),
      targetFree: (id: number) => r.targetFree(id),
      targetBegin: (id: number, w: number, h: number, res: number, clear: boolean, cr: number, cg: number, cb: number, ca: number) =>
        r.targetBegin(id, w, h, res, !!clear, cr, cg, cb, ca),
      targetEnd: () => r.targetEnd(),
      // audio
      audioLoad: (p: string) => audio().load(normalize(String(p))),
      audioPlay: (id: number, ch: number, loops: number, dur: number, fade: number) => audio().play(id, ch, loops, dur, fade),
      audioStop: (ch: number) => audio().stop(ch),
      audioPause: (ch: number) => audio().pause(ch),
      audioResume: (ch: number) => audio().resume(ch),
      audioDispose: (id: number) => audio().dispose(id),
      audioSetVolume: (v: number, ch: number) => audio().setVolume(v, ch),
      audioGetVolume: (ch: number) => audio().getVolume(ch),
      audioFade: (ch: number, ms: number, v: number) => audio().fade(ch, ms, v),
      audioStopAfter: (ch: number, ms: number) => audio().stopAfter(ch, ms),
      audioActive: (ch: number) => audio().active(ch),
      audioPlaying: (ch: number) => audio().playing(ch),
      audioPaused: (ch: number) => audio().paused(ch),
      audioFreeChannel: (s: number) => audio().freeChannel(s),
      audioReserve: (n: number) => audio().reserve(n),
      audioDuration: (id: number) => audio().duration(id),
      // physics
      physStart: () => {},
      physReset: () => ph.reset(),
      physGravity: (x: number, y: number) => { ph.gx = x; ph.gy = y; },
      physGetGravity: (i: number) => (i === 0 ? ph.gx : ph.gy),
      physScale: (s: number) => { ph.ppm = s > 0 ? s : 30; },
      physAdd: (t: string, x: number, y: number, rot: number) => ph.add(String(t), x, y, rot),
      physShape: (...a: any[]) => (ph.shape as any)(...a),
      physPoly: (...a: any[]) => (ph.poly as any)(...a),
      physChain: (...a: any[]) => (ph.chain as any)(...a),
      physRemove: (id: number) => ph.remove(id),
      physSet: (id: number, k: string, v: unknown) => ph.set(id, String(k), v),
      physGet: (id: number, k: string) => ph.get(id, String(k)),
      physTeleport: (id: number, x: number, y: number, rot: number) => ph.teleport(id, x, y, rot),
      physForce: (id: number, x: number, y: number, px?: number, py?: number) => ph.force(id, x, y, px ?? undefined, py ?? undefined),
      physImpulse: (id: number, x: number, y: number, px?: number, py?: number) => ph.impulse(id, x, y, px ?? undefined, py ?? undefined),
      physTorque: (id: number, t: number) => ph.torque(id, t),
      physAngularImpulse: (id: number, t: number) => ph.angularImpulse(id, t),
      physStep: (dt: number) => ph.step(dt),
      physEvent: (i: number) => ph.takeEvent(i),
      physDebugDraw: (id: number, a: number, b: number, c: number, d: number, e: number, f: number) => {
        const info = ph.debugShapes(id);
        if (info) r.debugShapes(a, b, c, d, e, f, info);
      },
    };
  }

  private showAlert(id: number, title: string, msg: string, buttons: string[]) {
    this.alertEl?.remove();
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;inset:0;background:rgba(20,24,34,.7);display:flex;align-items:center;justify-content:center;z-index:10;font:15px "Atkinson Hyperlegible",system-ui,sans-serif';
    const box = document.createElement('div');
    box.style.cssText = 'background:#1b202c;color:#e3e6ec;border:1px solid #3d4559;border-radius:6px;min-width:220px;max-width:80%;padding:16px';
    const h = document.createElement('div');
    h.style.cssText = 'font-weight:600;margin-bottom:6px';
    h.textContent = title;
    const p = document.createElement('div');
    p.style.cssText = 'white-space:pre-wrap;margin-bottom:12px;color:#9aa1b1';
    p.textContent = msg;
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap';
    buttons.forEach((label, i) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.style.cssText = `border:1px solid #3d4559;background:${i === 0 ? '#f07c2c' : '#242a38'};color:${i === 0 ? '#141822' : '#e3e6ec'};border-radius:6px;min-height:44px;padding:8px 16px;font:inherit;font-weight:700`;
      b.onclick = () => { wrap.remove(); this.alertEl = null; this.job('__solar_event', 'alert', id, i + 1); };
      row.append(b);
    });
    box.append(h, p, row);
    wrap.append(box);
    document.body.append(wrap);
    this.alertEl = wrap;
  }

  /* ========================================================== lifecycle */

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
    clearInterval(this.fallback);
    this.raf = 0;
    this.audio?.close();
    this.audio = null;
    this.alertEl?.remove();
    this.vm?.dispose();
    this.vm = null;
    for (const c of this.cleanup) c();
    this.cleanup = [];
    for (const f of this.fontFaces) document.fonts.delete(f);
  }

  pause(): void { this.userPaused = true; this.audio?.suspend(); }
  resume(): void { this.userPaused = false; this.lastFrameT = 0; this.audio?.resumeAll(); }

  private safeInsets(): [number, number, number, number] {
    const s = this.host.previewSafeInsets?.();
    return s ? [s.left, s.top, s.right, s.bottom] : [0, 0, 0, 0];
  }

  resize(res: Resolution): void {
    this.res = { ...res };
    this.fitCanvas();
    this.job('__solar_event', 'resize', res.width, res.height, ...this.safeInsets());
  }

  async hotReload(changed: { path: string; data: Uint8Array }[]): Promise<boolean> {
    const vm = this.vm;
    for (const c of changed) {
      const p = normalize(c.path);
      this.files.set(p, c.data);
      vm?.updateFile(p, this.luaGuard(p, c.data));
    }
    const entry = normalize(this.opts.manifest.entry || 'main.lua');
    const needsRestart = !vm || this.halted || vm.paused || this.phase !== 'loop' || changed.some((c) => {
      const p = normalize(c.path);
      return !p.endsWith('.lua') && p !== 'gameide.json' ? IMAGE_EXT.test(p) || FONT_EXT.test(p) || /\.(wav|mp3|ogg|m4a)$/i.test(p) : p === entry || p === 'config.lua';
    });
    if (needsRestart) return this.restart('Projeto reiniciado');
    const messages: string[] = [];
    for (const c of changed) {
      const p = normalize(c.path);
      if (!p.endsWith('.lua')) continue;
      const mod = p.replace(/\.lua$/, '').replace(/\/init$/, '').replace(/\//g, '.');
      if (this.check(vm.call('__solar_reloadScene', mod)) !== 'done') return false;
      const res = String(vm.result() ?? 'none');
      if (res === 'reloaded') { messages.push(`cena "${mod}" recarregada`); continue; }
      if (res === 'unloaded' || res === 'overlay') { messages.push(`cena "${mod}" será recarregada na próxima vez`); continue; }
      if (this.check(vm.call('__solar_isLoaded', mod)) !== 'done') return false;
      if (vm.result()) {
        const err = vm.reloadFile(p);
        if (err) return this.restart(`Hot reload de ${p} falhou (${err}); reiniciando`);
        messages.push(`módulo "${mod}" atualizado`);
      }
    }
    if (messages.length) this.host.emit({ type: 'log', level: 'info', message: `Hot reload: ${messages.join(', ')}` });
    return true;
  }

  private async restart(reason: string): Promise<boolean> {
    this.host.emit({ type: 'log', level: 'info', message: reason });
    this.running = false;
    this.alertEl?.remove();
    await this.boot();
    return !this.halted;
  }

  /* ============================================================ debugger */

  setBreakpoints(bps: Breakpoint[]): void { this.opts.breakpoints = bps; this.vm?.setBreakpoints(bps); }

  continue(): void { this.afterDebug(this.vm?.continue()); }
  step(kind: 'over' | 'into' | 'out'): void { this.afterDebug(this.vm?.step(kind)); }

  private afterDebug(st: RunStatus | undefined) {
    if (!st) return;
    if (st === 'error') { this.fatal(); return; }
    if (st === 'done' && this.phase === 'main') this.afterMain();
    this.lastFrameT = 0;
  }

  async getScopes(frameId: number): Promise<Scope[]> { return this.vm?.scopes(frameId) ?? []; }
  async getVariables(ref: number): Promise<Variable[]> { return this.vm?.variables(ref) ?? []; }
  async evaluate(expr: string, frameId?: number): Promise<Variable> {
    if (!this.vm) throw new Error('runtime parado');
    return this.vm.evaluate(expr, frameId);
  }
  async repl(code: string): Promise<string> {
    if (!this.vm) return 'runtime parado';
    return this.vm.repl(code);
  }
}

const factory: RuntimeFactory = () => new SolarRuntime();
export default factory;

async function decodeImage(bytes: Uint8Array, mime: string): Promise<ImageBitmap> {
  const blob = new Blob([bytes as BlobPart], { type: mime });
  if (mime !== 'image/svg+xml') return createImageBitmap(blob);
  // createImageBitmap não aceita SVG em Blob no Chromium: passa por um <img>
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return await createImageBitmap(img);
  } finally {
    URL.revokeObjectURL(url);
  }
}
