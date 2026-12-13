/**
 * Runtime web do MonoGame — EMULAÇÃO PARCIAL.
 *
 * Não roda .NET: interpreta um subset de C# (csharp/parser.ts + csharp/interp.ts)
 * e reimplementa em Canvas 2D a parte da API do MonoGame usada em jogos 2D simples
 * (xna.ts). Serve para iterar rápido no celular; o comportamento final deve ser
 * conferido no host nativo (native/monogame-host) ou num build real.
 */
import type { GameRuntime, Resolution, RuntimeFactory, RuntimeHost, RuntimeStartOptions, StackFrame, Variable } from '../../../core/types';
import { CsSyntaxError } from './csharp/lexer';
import { parseFile, type TypeDecl } from './csharp/parser';
import { CsException, CsObject, Interpreter, csTypeName } from './csharp/interp';
import { GameTime, TimeSpan, XnaRuntime } from './xna';

const IMAGE_RE = /\.(png|jpe?g|bmp|gif|webp)$/i;
const SKIP_RE = /^(bin|obj|out|Android|iOS)\//;

class MonoGameWebRuntime implements GameRuntime {
  private host!: RuntimeHost;
  private canvas!: HTMLCanvasElement;
  private files = new Map<string, Uint8Array>();
  private staticUsings = new Set<string>();
  private rt: XnaRuntime | null = null;
  private interp: Interpreter | null = null;
  private game: CsObject | null = null;
  private raf = 0;
  /** timer de reserva: com o painel/aba oculto o rAF para; o jogo segue a ~30 FPS */
  private kick = 0;
  private running = false;
  private paused = false;
  private dead = false;
  private last = 0;
  private acc = 0;
  private gt = new GameTime();
  private total = 0;
  private metrics = { frames: 0, t0: 0, upd: 0, drw: 0, ft: 0 };

  async start(opts: RuntimeStartOptions): Promise<void> {
    this.host = opts.host;
    this.canvas = opts.canvas;
    this.files = new Map(opts.files);
    const log = (level: 'log' | 'warn' | 'error', message: string, file?: string, line?: number) => this.host.emit({ type: 'log', level, message, file, line });

    // 1. compila (parse) todas as fontes C#
    const types = this.parseAll();
    if (!types) return;

    // 2. pré-carrega imagens (Content.Load é síncrono no C#)
    const images = new Map<string, ImageBitmap>();
    await Promise.all([...this.files].filter(([p]) => IMAGE_RE.test(p) && !SKIP_RE.test(p)).map(async ([p, bytes]) => {
      try { images.set(p, await createImageBitmap(new Blob([bytes as BlobPart]))); } catch { log('warn', `Imagem inválida: ${p}`); }
    }));

    // 3. runtime emulado + interpretador
    const rt = new XnaRuntime(this.canvas, { images, files: this.files }, log);
    const interp = new Interpreter(rt);
    rt.interp = interp;
    rt.onExit = () => { this.halt(); this.host.emit({ type: 'stopped', reason: 'Exit()' }); };
    rt.onResetElapsed = () => { this.acc = 0; this.last = performance.now(); };
    rt.callGame = (self, name, args) => {
      const r = interp.callVirtual(self, name, args);
      if (!r.found && typeof self.host?.[name] === 'function') return self.host[name](...args);
      return r.v;
    };
    this.rt = rt; this.interp = interp;
    this.host.emit({ type: 'log', level: 'info', message: 'MonoGame (preview web): emulação parcial de C# e da API do MonoGame. Para compatibilidade total use o runtime nativo .NET.' });

    const ok = this.guard(() => {
      interp.staticUsings = [...this.staticUsings];
      interp.load(types);
      const cls = interp.findGameClass();
      if (!cls) throw new CsException('EntryPointNotFoundException', 'Nenhuma classe que herda de Game foi encontrada (ex.: public class Game1 : Game).');
      this.game = interp.instantiate(cls, []);
      rt.applyBackBuffer();
      rt.callGame(this.game, 'Initialize', []);
    });
    if (!ok) return;
    this.host.emit({ type: 'started' });
    this.running = true;
    this.last = performance.now();
    this.metrics.t0 = this.last;
    this.schedule();
  }

  private parseAll(fatal = true): TypeDecl[] | null {
    const types: TypeDecl[] = [];
    const dec = new TextDecoder();
    for (const [path, bytes] of this.files) {
      if (!path.endsWith('.cs') || SKIP_RE.test(path)) continue;
      try {
        const unit = parseFile(dec.decode(bytes), path);
        types.push(...unit.types);
        for (const u of unit.usings) if (u.startsWith('static')) this.staticUsings.add(u.slice(6));
      } catch (e) {
        this.reportError(e, fatal);
        return null;
      }
    }
    return types;
  }

  private schedule() {
    cancelAnimationFrame(this.raf);
    clearTimeout(this.kick);
    this.raf = requestAnimationFrame(this.frame);
    this.kick = window.setTimeout(() => this.frame(performance.now()), 34);
  }

  private frame = (now: number) => {
    if (!this.running) return;
    this.schedule();
    if (this.paused || this.dead || !this.game || !this.rt) { this.last = now; return; }
    const host = this.game.host;
    const target = host.TargetElapsedTime.TotalMilliseconds || 1000 / 60;
    let elapsed = Math.min(now - this.last, host.MaxElapsedTime?.TotalMilliseconds ?? 500);
    this.last = now;
    const t0 = performance.now();
    let updated = 0;
    if (host.IsFixedTimeStep) {
      this.acc += elapsed;
      // tolerância de 1ms para monitores de 60Hz
      while (this.acc >= target - 1 && updated < 5) { this.acc -= target; if (this.acc < 0) this.acc = 0; this.update(target, updated > 0); updated++; if (this.dead) return; }
      if (updated >= 5) this.acc = 0;
    } else { elapsed = Math.max(elapsed, 0.1); this.update(elapsed, false); updated = 1; if (this.dead) return; }
    const t1 = performance.now();
    if (updated) {
      if (this.rt.suppressDraw) this.rt.suppressDraw = false;
      else this.guard(() => { this.rt!.beginFrame(); this.rt!.callGame(this.game!, 'Draw', [this.gt]); });
    }
    const t2 = performance.now();
    const m = this.metrics;
    if (updated) m.frames++;
    m.upd += t1 - t0; m.drw += t2 - t1; m.ft += t2 - t0;
    if (now - m.t0 >= 500) {
      const secs = (now - m.t0) / 1000, n = Math.max(1, m.frames);
      this.host.emit({ type: 'metrics', metrics: { fps: Math.round(m.frames / secs), frameTime: +(m.ft / n).toFixed(2), updateTime: +(m.upd / n).toFixed(2), drawTime: +(m.drw / n).toFixed(2), drawCalls: this.rt.gd.drawCalls } });
      m.frames = 0; m.t0 = now; m.upd = 0; m.drw = 0; m.ft = 0;
    }
  };

  private update(ms: number, slow: boolean) {
    this.total += ms;
    this.gt.ElapsedGameTime = new TimeSpan(ms);
    this.gt.TotalGameTime = new TimeSpan(this.total);
    this.gt.IsRunningSlowly = slow;
    this.interp!.resetSteps();
    this.guard(() => this.rt!.callGame(this.game!, 'Update', [this.gt]));
    this.rt!.endInputFrame();
  }

  /** executa código do jogo convertendo exceções em eventos de erro */
  private guard(fn: () => void): boolean {
    try { fn(); return true; } catch (e) { this.reportError(e, true); return false; }
  }

  private reportError(e: unknown, fatal: boolean) {
    let message: string, file: string | undefined, line: number | undefined, stack: StackFrame[] | undefined;
    if (e instanceof CsSyntaxError) {
      message = `Erro de sintaxe (subset C# do preview): ${e.message}`;
      file = e.file; line = e.line;
    } else {
      const ex = e instanceof CsException ? e : this.interp?.wrapJsError(e) ?? new CsException('Exception', String((e as Error)?.message ?? e));
      const cs = ((e as { csStack?: { file: string; line: number; name: string }[] }).csStack ?? (ex as unknown as { csStack?: { file: string; line: number; name: string }[] }).csStack ?? this.interp?.stack() ?? []);
      message = `${ex.csType}: ${ex.message}`;
      stack = cs.map((f, i) => ({ id: i, name: f.name, file: f.file, line: f.line }));
      file = stack[0]?.file ?? this.interp?.location.file; line = stack[0]?.line ?? this.interp?.location.line;
      if (!(e instanceof CsException)) console.error(e);
    }
    this.host.emit({ type: 'error', message, file, line, stack, fatal });
    if (fatal) { this.dead = true; this.drawError(message, file, line); }
  }

  private drawError(msg: string, file?: string, line?: number) {
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 0.85; ctx.fillStyle = '#2a0d12'; ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.globalAlpha = 1; ctx.fillStyle = '#ff8a8a';
    const size = Math.max(11, Math.round(this.canvas.width / 45));
    ctx.font = `${size}px monospace`; ctx.textBaseline = 'top';
    const text = `${msg}${file ? `\n\nem ${file}:${line ?? '?'}` : ''}`;
    const maxW = this.canvas.width - 24;
    let y = 12;
    for (const para of text.split('\n')) {
      let lineTxt = '';
      for (const word of para.split(' ')) {
        const t = lineTxt ? lineTxt + ' ' + word : word;
        if (ctx.measureText(t).width > maxW && lineTxt) { ctx.fillText(lineTxt, 12, y); y += size * 1.3; lineTxt = word; } else lineTxt = t;
      }
      ctx.fillText(lineTxt, 12, y); y += size * 1.3;
    }
  }

  private halt() { this.running = false; cancelAnimationFrame(this.raf); clearTimeout(this.kick); }

  stop(): void {
    this.halt();
    this.rt?.dispose();
    this.rt = null; this.interp = null; this.game = null;
  }
  pause(): void { if (this.paused) return; this.paused = true; this.host.emit({ type: 'paused', reason: 'pause', stack: [] }); }
  resume(): void { if (!this.paused) return; this.paused = false; this.last = performance.now(); this.host.emit({ type: 'resumed' }); }

  resize(res: Resolution): void {
    this.canvas.width = res.width; this.canvas.height = res.height;
    this.rt?.onCanvasResize();
  }

  /** troca o código dos métodos mantendo o estado (campos) do jogo */
  async hotReload(changed: { path: string; data: Uint8Array }[]): Promise<boolean> {
    if (!this.interp) return false;
    if (changed.some((c) => !c.path.endsWith('.cs') && !c.path.endsWith('gameide.json'))) return false;
    for (const c of changed) this.files.set(c.path, c.data);
    const types = this.parseAll(false);
    if (!types) return false; // erro de sintaxe já reportado; o jogo continua com o código anterior
    this.interp.staticUsings = [...this.staticUsings];
    this.interp.load(types);
    if (this.dead) { this.dead = false; this.last = performance.now(); }
    this.host.emit({ type: 'log', level: 'info', message: `Hot reload: ${changed.map((c) => c.path).join(', ')} (estado preservado)` });
    return true;
  }

  async evaluate(expr: string): Promise<Variable> {
    if (!this.interp) throw new Error('jogo não está rodando');
    const { v, type, display } = this.interp.evaluateTyped(this.game, expr);
    return { name: expr, value: display ?? this.describe(v), type, ref: 0 };
  }

  async repl(code: string): Promise<string> {
    if (!this.interp) throw new Error('jogo não está rodando');
    try {
      const v = this.interp.runIn(this.game, code.trim().endsWith(';') || code.trim().endsWith('}') ? code : code + ';');
      return v === undefined ? 'ok' : this.describe(v);
    } catch (e) {
      const ex = e instanceof CsException ? e : this.interp.wrapJsError(e);
      return `${ex.csType}: ${ex.message}`;
    }
  }

  private describe(v: unknown): string {
    if (v instanceof CsObject) {
      const fields = Object.entries(v.f).slice(0, 12).map(([k, x]) => `${k.replace(/^\$p_/, '')} = ${x instanceof CsObject ? x.cls.name : this.interp!.str(x)}`);
      return `${v.cls.name} { ${fields.join(', ')} }`;
    }
    if (typeof v === 'string') return JSON.stringify(v);
    return this.interp!.str(v);
  }
}

const factory: RuntimeFactory = () => new MonoGameWebRuntime();
export default factory;
