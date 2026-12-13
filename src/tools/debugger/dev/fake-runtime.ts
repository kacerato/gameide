/**
 * LOCAL TEST HARNESS ONLY — loaded by index.ts behind `import.meta.env.DEV`,
 * so it never ships in a build. Registers a fake framework ("debugsim") and a
 * fake preview transport that emits logs, errors, metrics, pauses and answers
 * getScopes/getVariables/evaluate/repl, so the debugger/problems/profiler
 * panels can be exercised before the real runtimes exist.
 *
 * Usage (browser console on the dev server):  gameideDebugSim()
 * Disable: localStorage.removeItem('gameide.debugSim'); location.reload()
 */
import type { BootRequest, PreviewCommand, PreviewMessage, PreviewTransport } from '../../../core/preview-protocol';
import type { Breakpoint, Disposable, ExtensionContext, FrameworkExtension, RuntimeEvent, StackFrame, Variable } from '../../../core/types';

const FW = 'debugsim';

const MAIN = `-- projeto de teste do depurador
local Player = require("player")
local player
local count = 0

function love.load()
  player = Player.new(100, 200)
  print("jogo carregado")
end

function love.update(dt)
  count = count + 1
  player:update(dt)
  if count % 60 == 0 then
    print("count = " .. count)
  end
end

function love.draw()
  player:draw()
end
`;
const PLAYER = `local Player = {}
Player.__index = Player

function Player.new(x, y)
  return setmetatable({ x = x, y = y, speed = 120, inventory = { "espada", "poção" } }, Player)
end

function Player:update(dt)
  self.x = self.x + self.speed * dt
  if self.x > 400 then self.x = 0 end
end

function Player:draw()
  love.graphics.rectangle("fill", self.x, self.y, 32, 32)
end

return Player
`;

const framework: FrameworkExtension = {
  kind: 'framework', id: FW, name: 'DebugSim', version: '0.0.0', description: 'Runtime falso para testar o depurador (somente dev).',
  icon: 'bug', color: '#e8a93b', language: 'lua', sourceExtensions: ['.lua'], defaultEntry: 'main.lua',
  defaultResolution: { width: 360, height: 640 },
  templates: [{ id: 'sim', name: 'Teste do depurador', description: 'dev', files: [{ path: 'main.lua', content: MAIN }, { path: 'player.lua', content: PLAYER }] }],
  runtime: {
    capabilities: {
      hotReload: false, breakpoints: true, stepping: true, variables: true, evaluate: true, touch: false, audio: false, shaders: false,
      profiler: { fps: true, frameTime: true, memory: true, drawCalls: true, functionTimings: true },
    },
    notes: 'Simulação: nada é executado de verdade.',
  },
};

class FakeTransport implements PreviewTransport {
  id = 'debugsim'; label = 'Simulador do depurador'; presentation = 'embedded' as const; frameworks = [FW];
  private emit!: (m: PreviewMessage) => void;
  private timers: number[] = [];
  private bps: Breakpoint[] = [];
  private paused = false;
  private frame = 0;
  private t = 0;
  private x = 100;
  private mem = 2048;
  private canvas: HTMLCanvasElement | null = null;
  private pauseLine = { file: 'main.lua', line: 12 };

  async available() { return true; }

  async boot(req: BootRequest, host: { el: HTMLElement; onMessage(m: PreviewMessage): void }) {
    this.emit = host.onMessage;
    this.bps = req.breakpoints;
    this.canvas = document.createElement('canvas');
    this.canvas.width = req.resolution.width; this.canvas.height = req.resolution.height;
    Object.assign(this.canvas.style, { width: '100%', height: '100%', display: 'block' });
    host.el.replaceChildren(this.canvas);
    this.ev({ type: 'ready' });
    this.ev({ type: 'started' });
    this.log('info', 'jogo carregado', 'main.lua', 8);
    if (req.stopOnEntry) { this.pauseAt('main.lua', 7, 'step'); }
    this.timers.push(window.setInterval(() => this.tick(), 50));
    this.timers.push(window.setInterval(() => { if (!this.paused) this.emitMetrics(); }, 250));
  }

  private ev(e: RuntimeEvent) { this.emit({ type: 'runtime', event: e }); }
  private log(level: 'log' | 'info' | 'warn' | 'error' | 'debug', message: string, file?: string, line?: number) { this.ev({ type: 'log', level, message, file, line }); }

  private tick() {
    if (this.paused) return;
    this.frame++; this.t += 0.05;
    this.x = (this.x + 6) % 400;
    const g = this.canvas?.getContext('2d');
    if (g && this.canvas) {
      g.fillStyle = '#123'; g.fillRect(0, 0, this.canvas.width, this.canvas.height);
      g.fillStyle = '#4fa3ff'; g.fillRect(this.x * this.canvas.width / 400, 200, 32, 32);
      g.fillStyle = '#fff'; g.font = '14px monospace'; g.fillText('DebugSim frame ' + this.frame, 10, 20);
    }
    if (this.frame % 20 === 0) this.log('log', 'count = ' + this.frame * 3, 'main.lua', 15);
    if (this.frame % 7 === 0) this.log('debug', 'tick', 'main.lua', 12);
    if (this.frame % 90 === 0) this.log('warn', 'textura grande carregada: assets/bg.png (2048x2048)', 'player.lua', 14);
    if (this.frame % 150 === 0) {
      this.ev({ type: 'error', fatal: false, message: 'player.lua:9: attempt to perform arithmetic on a nil value (field \'speed\')', file: 'player.lua', line: 9, stack: this.stack('player.lua', 9) });
    }
    // breakpoint simulation: line 12/13 of main.lua or 9 of player.lua get "hit" every ~3s
    if (this.frame % 60 === 30) {
      for (const b of this.bps) {
        if (!b.enabled) continue;
        if (!((b.file === 'main.lua' && (b.line === 12 || b.line === 13)) || (b.file === 'player.lua' && b.line === 9))) continue;
        if (b.condition && b.condition.trim() === 'false') continue;
        if (b.logMessage) { this.log('info', b.logMessage.replace(/\{([^}]+)\}/g, (_m, e) => this.evalExpr(e).value), b.file, b.line); continue; }
        this.pauseAt(b.file, b.line, 'breakpoint');
        break;
      }
    }
  }

  private stack(file: string, line: number): StackFrame[] {
    const frames: StackFrame[] = [];
    if (file === 'player.lua') frames.push({ id: 1, name: 'Player:update', file: 'player.lua', line });
    frames.push({ id: frames.length + 1, name: 'love.update', file: 'main.lua', line: file === 'main.lua' ? line : 13 });
    frames.push({ id: frames.length + 1, name: 'love.run', file: 'boot.lua', line: 512 });
    return frames;
  }

  private pauseAt(file: string, line: number, reason: 'breakpoint' | 'step' | 'pause' | 'exception') {
    this.paused = true;
    this.pauseLine = { file, line };
    this.ev({ type: 'paused', reason, file, line, stack: this.stack(file, line), scopes: [{ name: 'Locais', ref: 1 }, { name: 'Upvalues', ref: 3 }, { name: 'Globais', ref: 2 }] });
  }

  private emitMetrics() {
    const jitter = Math.sin(this.t * 3) * 1.5 + (Math.random() - 0.5) * 2;
    const spike = this.frame % 80 < 3 ? 14 : 0;
    const frameTime = 16.4 + jitter + spike;
    const update = 4 + Math.random() * 2 + spike * 0.7;
    const draw = 6 + Math.random() * 1.5;
    this.mem += 30 + Math.random() * 40;
    if (this.mem > 6000) { this.mem = 2200; this.log('debug', 'coleta de lixo'); }
    this.ev({
      type: 'metrics', metrics: {
        fps: Math.min(60, 1000 / frameTime), frameTime, updateTime: update, drawTime: draw, memoryKB: this.mem,
        drawCalls: 40 + Math.round(Math.random() * 6), textureMemoryKB: 18432 + (this.frame > 200 ? 8192 : 0),
        functions: {
          'love.update': { calls: 15, totalMs: update * 15, selfMs: 0.4 * 15 },
          'Player:update': { calls: 15, totalMs: (update - 0.4) * 15, selfMs: (update - 1.2) * 15 },
          'physics.step': { calls: 15, totalMs: 0.8 * 15, selfMs: 0.8 * 15 },
          'love.draw': { calls: 15, totalMs: draw * 15, selfMs: 1.1 * 15 },
          'Player:draw': { calls: 15, totalMs: (draw - 1.1) * 15, selfMs: (draw - 1.1) * 15 },
          'string.format': { calls: 220, totalMs: 0.9, selfMs: 0.9 },
        },
        custom: { entidades: 12 + (this.frame % 5), partículas: 300 + Math.round(Math.random() * 40) },
      },
    });
  }

  private vars: Record<number, Variable[]> = {
    1: [
      { name: 'dt', value: '0.0166', type: 'number', ref: 0 },
      { name: 'self', value: 'table: 0x55a1', type: 'table', ref: 10 },
      { name: 'count', value: '1830', type: 'number', ref: 0 },
      { name: 'nome', value: '"herói"', type: 'string', ref: 0 },
    ],
    2: [
      { name: 'love', value: 'table: 0x1000', type: 'table', ref: 20 },
      { name: 'Player', value: 'table: 0x2000', type: 'table', ref: 0 },
      { name: 'print', value: 'function: builtin', type: 'function', ref: 0 },
    ],
    3: [{ name: 'Player', value: 'table: 0x2000', type: 'table', ref: 0 }],
    10: [
      { name: 'x', value: '', type: 'number', ref: 0 },
      { name: 'y', value: '200', type: 'number', ref: 0 },
      { name: 'speed', value: '120', type: 'number', ref: 0 },
      { name: 'inventory', value: 'table: 0x77 (2)', type: 'table', ref: 11 },
      { name: 'alive', value: 'true', type: 'boolean', ref: 0 },
    ],
    11: [{ name: '1', value: '"espada"', type: 'string', ref: 0 }, { name: '2', value: '"poção"', type: 'string', ref: 0 }],
    20: [{ name: 'graphics', value: 'table', type: 'table', ref: 21 }, { name: 'version', value: '"11.5"', type: 'string', ref: 0 }],
    21: Array.from({ length: 40 }, (_, i) => ({ name: 'fn' + i, value: 'function', type: 'function', ref: 0 })),
  };

  private evalExpr(e: string): Variable {
    const x = String(Math.round(this.x));
    const map: Record<string, Variable> = {
      dt: this.vars[1][0], count: { name: 'count', value: String(this.frame * 3), type: 'number', ref: 0 },
      'self.x': { name: 'self.x', value: x, type: 'number', ref: 0 }, 'player.x': { name: 'player.x', value: x, type: 'number', ref: 0 },
      self: this.vars[1][1], player: { ...this.vars[1][1], name: 'player' }, 'self.inventory': this.vars[10][3],
    };
    const v = map[e.trim()];
    if (v) return { ...v, name: e };
    if (/^[\d+\-*/ ().]+$/.test(e)) return { name: e, value: String(Function(`return (${e})`)()), type: 'number', ref: 0 };
    throw new Error(`[string "${e}"]:1: attempt to index a nil value (global '${e.split(/[.:[]/)[0]}')`);
  }

  send(cmd: PreviewCommand) {
    const reply = (id: number, f: () => unknown) => {
      setTimeout(() => { try { this.emit({ type: 'response', id, result: f() }); } catch (e: any) { this.emit({ type: 'response', id, error: e.message }); } }, 60);
    };
    switch (cmd.type) {
      case 'pause': if (!this.paused) this.pauseAt('main.lua', 12, 'pause'); break;
      case 'resume': case 'continue': if (this.paused) { this.paused = false; this.ev({ type: 'resumed' }); } break;
      case 'step': {
        if (!this.paused) break;
        const { file, line } = this.pauseLine;
        if (cmd.kind === 'into' && file === 'main.lua' && line === 13) this.pauseAt('player.lua', 9, 'step');
        else if (cmd.kind === 'out' && file === 'player.lua') this.pauseAt('main.lua', 14, 'step');
        else this.pauseAt(file, line + 1, 'step');
        break;
      }
      case 'setBreakpoints': this.bps = cmd.breakpoints; break;
      case 'stop': this.dispose(); break;
      case 'getScopes': reply(cmd.id, () => (cmd.frameId === 3 ? [{ name: 'Globais', ref: 2 }] : [{ name: 'Locais', ref: 1 }, { name: 'Globais', ref: 2 }])); break;
      case 'getVariables': reply(cmd.id, () => {
        const list = this.vars[cmd.ref];
        if (!list) throw new Error('referência inválida ' + cmd.ref);
        return list.map((v) => (v.name === 'x' && cmd.ref === 10 ? { ...v, value: String(Math.round(this.x)) } : v));
      }); break;
      case 'evaluate': reply(cmd.id, () => this.evalExpr(cmd.expr)); break;
      case 'repl': reply(cmd.id, () => {
        const m = /^print\((.*)\)$/.exec(cmd.code.trim());
        if (m) { this.log('log', m[1].replace(/^["']|["']$/g, '')); return ''; }
        if (cmd.code.includes('error')) throw new Error('[string "repl"]:1: erro proposital');
        return this.evalExpr(cmd.code).value;
      }); break;
    }
  }

  dispose() { this.timers.forEach(clearInterval); this.timers = []; this.canvas?.remove(); }
}

/** registers the fake framework + transport (called on activation when the dev flag is set) */
export function installSim(ctx: ExtensionContext): Disposable {
  if (!ctx.registry.frameworks.has(FW)) ctx.registry.addExtension(framework);
  const d = ctx.preview.registerTransport(new FakeTransport());
  console.info('[debugger] DebugSim instalado (somente dev). Para remover: localStorage.removeItem("gameide.debugSim")');
  return d;
}

/** creates/opens the test project; reloads so the shell opens it normally */
export async function createSimProject(ctx: ExtensionContext): Promise<void> {
  localStorage.setItem('gameide.debugSim', '1');
  if (!ctx.registry.frameworks.has(FW)) installSim(ctx);
  const root = '/projects/debugsim-teste';
  if (!(await ctx.fs.exists(root + '/gameide.json'))) {
    await ctx.project.create('debugsim-teste', FW, framework.templates[0]);
  }
  await (ctx.fs.p as unknown as { flush?: () => Promise<void> }).flush?.(); // lightning-fs debounces IndexedDB writes
  localStorage.setItem('gameide.lastProject', root);
  location.reload();
}
