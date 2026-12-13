/**
 * PreviewTransport that runs the game in the real engine (LÖVE, Solar2D
 * Simulator, MonoGame via dotnet) as a separate native window.
 *
 * Lua engines get `__gameide_debug.lua` injected (required from line 1 of the
 * entry file, without shifting line numbers). The agent speaks the same
 * PreviewCommand / PreviewMessage protocol as the web runtimes over a TCP
 * socket opened by the Rust side (src-tauri/src/process.rs).
 */
import type { BootRequest, PreviewCommand, PreviewMessage, PreviewTransport } from '../../core/preview-protocol';
import type { LogLevel, RuntimeEvent } from '../../core/types';
import { settings } from '../../core/settings';
import { joinPath, native, type RunEvent, type RunHandle } from './bridge';
import { ENGINES, locate, type EngineKind } from './engines';
import { runDir, syncTo, workspaceDir } from './workspace';
import agentSource from './lua/gameide_debug.lua?raw';

const AGENT_FILE = '__gameide_debug.lua';
const enc = new TextEncoder();
const dec = new TextDecoder();

interface Launch { program: string; args: string[]; cwd: string; env: Record<string, string>; hideConsole: boolean }

export interface EngineAdapter {
  kind: EngineKind;
  /** inject the Lua agent into the files */
  lua: boolean;
  label: string;
  notes: string;
  /** build the command line given the folder holding the files */
  launch(exe: string, dir: string, req: BootRequest): Launch;
  /** turn a stderr/stdout line into a runtime event (errors with file/line) */
  parseLine?(line: string, stream: 'stdout' | 'stderr'): RuntimeEvent | null;
}

/** "Error: main.lua:12: attempt to..." (LÖVE) / "path/main.lua:12: ..." */
function luaErrorLine(line: string): RuntimeEvent | null {
  const m = /^(?:Error:\s*)?(?:\[string "([^"]+)"\]|((?:[A-Za-z]:)?[^:\s][^:]*?\.lua)):(\d+):\s*(.*)$/.exec(line.trim());
  if (!m) return null;
  return { type: 'log', level: 'error', message: line.trim(), file: (m[1] ?? m[2]).replace(/\\/g, '/'), line: Number(m[3]) };
}

export const LOVE_ADAPTER: EngineAdapter = {
  kind: 'love', lua: true,
  label: 'LÖVE nativo',
  notes: 'Executa no LÖVE instalado (compatibilidade total: shaders, física, áudio, bibliotecas C). A janela do jogo abre fora da IDE; logs, erros com arquivo/linha, métricas e breakpoints (pausa real via debug.sethook) chegam pelo socket de depuração.',
  launch: (exe, dir) => ({ program: exe, args: [dir], cwd: dir, env: {}, hideConsole: false }),
  parseLine: (l) => luaErrorLine(l),
};

export const SOLAR2D_ADAPTER: EngineAdapter = {
  kind: 'solar2d', lua: true,
  label: 'Solar2D Simulator',
  notes: 'Executa no Solar2D Simulator instalado (desktop). O agente de depuração usa LuaSocket do Solar2D: logs, erros, métricas e breakpoints. No celular, veja native/README.md (Solar2D Native).',
  launch(exe, dir) {
    const main = joinPath(dir, 'main.lua');
    const tpl = settings.get<string>('native.solar2d.args', '-no-console YES -project {main}') || '{main}';
    const args = tpl.match(/"[^"]*"|\S+/g)!.map((a) => a.replace(/^"|"$/g, '').replace('{main}', main).replace('{dir}', dir));
    return { program: exe, args, cwd: dir, env: {}, hideConsole: false };
  },
  parseLine: (l) => luaErrorLine(l),
};

export const MONOGAME_ADAPTER: EngineAdapter = {
  kind: 'dotnet', lua: false,
  label: 'MonoGame (dotnet run)',
  notes: 'Compila e executa o projeto com o .NET SDK (dotnet run). Saída do console vira log; exceções aparecem com arquivo/linha. Hosts que falam o protocolo GameIDE (native/monogame-host) recebem GAMEIDE_DEBUG_PORT para eventos/métricas.',
  launch: (exe, dir) => ({ program: exe, args: ['run', '--project', dir], cwd: dir, env: { DOTNET_CLI_TELEMETRY_OPTOUT: '1', DOTNET_NOLOGO: '1' }, hideConsole: true }),
  parseLine(l, stream) {
    // "   at Game1.Update(GameTime gameTime) in C:\...\Game1.cs:line 42"
    const at = /\sin (.+?\.cs):line (\d+)/.exec(l);
    if (at) return { type: 'log', level: 'error', message: l.trim(), file: at[1].replace(/\\/g, '/'), line: Number(at[2]) };
    // compiler: "Game1.cs(12,5): error CS1002: ; expected [..csproj]"
    const cs = /([^\\/\s]+\.cs)\((\d+),(\d+)\):\s*(error|warning)\s+(\w+):\s*(.*?)(\s\[.*\])?$/.exec(l);
    if (cs) return { type: 'log', level: cs[4] === 'error' ? 'error' : 'warn', message: `${cs[5]}: ${cs[6]}`, file: cs[1], line: Number(cs[2]) };
    if (/Unhandled exception/i.test(l)) return { type: 'error', message: l.trim(), fatal: true };
    return stream === 'stderr' ? { type: 'log', level: 'warn', message: l } : null;
  },
};

/** prefix line 1 of the entry file with the agent require (line numbers unchanged) */
export function injectAgent(files: Map<string, Uint8Array>, entry: string): Map<string, Uint8Array> {
  const out = new Map(files);
  out.set(AGENT_FILE, enc.encode(agentSource));
  const src = files.get(entry);
  if (src) {
    let text = dec.decode(src);
    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
    const shebang = text.startsWith('#') ? text.indexOf('\n') + 1 || text.length : 0;
    out.set(entry, enc.encode(text.slice(0, shebang) + `require("__gameide_debug");` + text.slice(shebang)));
  }
  return out;
}

export class NativeTransport implements PreviewTransport {
  readonly id: string;
  readonly label: string;
  readonly presentation = 'external' as const;
  readonly notes: string;
  readonly frameworks: string[];
  private handle: RunHandle | null = null;
  private generation = 0;
  private dir = '';
  private onMessage: ((m: PreviewMessage) => void) | null = null;

  constructor(private adapter: EngineAdapter) {
    this.id = `native-${adapter.kind}`;
    this.label = adapter.label;
    this.notes = adapter.notes;
    this.frameworks = ENGINES[adapter.kind].frameworks;
  }

  async available(): Promise<boolean> {
    return !!(await locate(this.adapter.kind));
  }

  private emit(ev: RuntimeEvent) { this.onMessage?.({ type: 'runtime', event: ev }); }
  private log(level: LogLevel, message: string) { this.emit({ type: 'log', level, message }); }

  async boot(req: BootRequest, host: { el: HTMLElement; onMessage(m: PreviewMessage): void }): Promise<void> {
    this.dispose();
    const gen = ++this.generation;
    this.onMessage = (m) => { if (gen === this.generation) host.onMessage(m); };
    const exe = await locate(this.adapter.kind, true);
    if (!exe) throw new Error(`${ENGINES[this.adapter.kind].name} não encontrado. Abra "Motores nativos" para instalar ou configurar o caminho.`);

    const a = this.adapter;
    this.dir = a.lua ? await runDir() : await workspaceDir();
    const files = a.lua ? injectAgent(req.files, req.manifest.entry || 'main.lua') : req.files;
    const t0 = performance.now();
    const res = await syncTo(this.dir, files, true);
    this.log('debug', `[nativo] ${res.written} arquivo(s) sincronizado(s) em ${this.dir} (${Math.round(performance.now() - t0)} ms)`);

    const l = a.launch(exe, this.dir, req);
    const env = { ...l.env, GAMEIDE_PROJECT_ROOT: this.dir, GAMEIDE_FRAMEWORK: req.framework, GAMEIDE_WIDTH: String(req.resolution.width), GAMEIDE_HEIGHT: String(req.resolution.height) };
    this.handle = await native.spawn({ program: l.program, args: l.args, cwd: l.cwd, env, debugSocket: true, hideConsole: l.hideConsole }, (e) => {
      if (gen === this.generation) this.onRun(e);
    });
    // queued by Rust until the agent connects; read synchronously by the agent at startup
    await native.send(this.handle.id, JSON.stringify({
      type: 'init', debug: req.debug, stopOnEntry: req.stopOnEntry, breakpoints: req.breakpoints,
      breakOnError: settings.get('native.breakOnError', true),
    }));
    this.log('info', `[nativo] ${a.label}: ${l.program} ${l.args.join(' ')}`);
    if (!a.lua) this.emit({ type: 'started' });
  }

  private onRun(e: RunEvent) {
    switch (e.kind) {
      case 'message': {
        try {
          const m = JSON.parse(e.line) as PreviewMessage;
          if (m && (m.type === 'runtime' || m.type === 'response')) this.onMessage?.(m);
        } catch { this.log('log', e.line); }
        break;
      }
      case 'stdout':
      case 'stderr': {
        if (!e.line.trim()) break;
        const ev = this.adapter.parseLine?.(e.line, e.kind);
        if (ev && 'file' in ev && ev.file) ev.file = this.relative(ev.file);
        this.emit(ev ?? { type: 'log', level: e.kind === 'stderr' ? 'warn' : 'log', message: e.line });
        break;
      }
      case 'connected': this.log('debug', '[nativo] depurador conectado'); break;
      case 'error': this.log('error', `[nativo] ${e.message}`); break;
      case 'exit':
        this.handle = null;
        this.emit({ type: 'stopped', reason: e.code ? `processo terminou com código ${e.code}` : 'processo terminou' });
        break;
    }
  }

  /** absolute engine path -> project-relative path */
  private relative(file: string): string {
    const f = file.replace(/\\/g, '/');
    const base = this.dir.replace(/\\/g, '/').replace(/\/$/, '') + '/';
    return f.toLowerCase().startsWith(base.toLowerCase()) ? f.slice(base.length) : f.replace(/^\.\//, '');
  }

  send(cmd: PreviewCommand): void {
    const h = this.handle;
    if (!h) return;
    if (cmd.type === 'hotReload') {
      const changed = new Map(cmd.changed.map((c) => [c.path, c.data] as const));
      void syncTo(this.dir, changed, false)
        .then(() => native.send(h.id, JSON.stringify({ type: 'hotReload', paths: cmd.changed.map((c) => c.path) })))
        .catch((err) => this.log('error', `[nativo] hot reload: ${err}`));
      return;
    }
    void native.send(h.id, JSON.stringify(cmd)).catch(() => {});
  }

  dispose(): void {
    this.generation++;
    const h = this.handle;
    this.handle = null;
    this.onMessage = null;
    if (h) void native.kill(h.id).catch(() => {});
  }
}
