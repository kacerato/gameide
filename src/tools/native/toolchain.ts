/**
 * Local toolchain bridge (`globalThis.__GAMEIDE_TOOLCHAIN__`), the contract
 * the MonoGame extension uses for `mode: 'local-toolchain'` builds
 * (see src/extensions/monogame/build.ts → ToolchainBridge). Generic: any
 * extension can materialize files, run a tool with streaming and collect
 * outputs through it.
 */
import { joinPath, native, runToEnd } from './bridge';
import { locate } from './engines';
import { baseDir, syncTo } from './workspace';

export interface ToolchainBridge {
  has(tool: string): Promise<boolean>;
  materialize(files: Map<string, Uint8Array>, key: string): Promise<string>;
  exec(cmd: string, args: string[], opts: { cwd: string; env?: Record<string, string>; onLine(line: string, stream: 'stdout' | 'stderr'): void; signal: AbortSignal }): Promise<number>;
  collect(cwd: string, globs: string[]): Promise<{ name: string; data: Uint8Array }[]>;
}

export function safeName(key: string): string {
  return key.normalize('NFKD').replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '') || 'projeto';
}

/** glob with **, * and ? over '/'-separated relative paths */
export function globToRegExp(glob: string): RegExp {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*' && glob[i + 1] === '*') { re += '.*'; i++; if (glob[i + 1] === '/') i++; }
    else if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp('^' + re + '$');
}

export async function buildDir(key: string): Promise<string> {
  return joinPath(await baseDir(), '.build', safeName(key));
}

/** tool names used by extensions -> engine kinds known by the locator */
const ALIASES: Record<string, string> = {
  coronabuilder: 'corona-builder', 'corona-builder': 'corona-builder',
  'corona simulator': 'solar2d', solar2d: 'solar2d', love: 'love', 'love.exe': 'love', dotnet: 'dotnet',
};
const kindOf = (tool: string) => ALIASES[tool.toLowerCase()] ?? tool;

export const toolchain: ToolchainBridge = {
  async has(tool) { return !!(await locate(kindOf(tool))); },
  async materialize(files, key) {
    const dir = await buildDir(key);
    await syncTo(dir, files, true); // keeps bin/obj/out? no: 'out' is regenerated each build
    return dir;
  },
  async exec(cmd, args, opts) {
    const program = (await locate(kindOf(cmd))) ?? cmd;
    return runToEnd(
      { program, args, cwd: opts.cwd, env: { DOTNET_CLI_TELEMETRY_OPTOUT: '1', DOTNET_NOLOGO: '1', ...opts.env } },
      (line, level) => opts.onLine(line, level === 'warn' || level === 'error' ? 'stderr' : 'stdout'),
      opts.signal,
    );
  },
  async collect(cwd, globs) {
    const res = globs.map(globToRegExp);
    const files = await native.listFiles(cwd);
    // first glob with matches wins (globs are listed by preference)
    for (const re of res) {
      const hit = files.filter((f) => re.test(f.path));
      if (hit.length) return Promise.all(hit.map(async (f) => ({ name: f.path.split('/').pop()!, data: await native.readFile(joinPath(cwd, f.path)) })));
    }
    return [];
  },
};
