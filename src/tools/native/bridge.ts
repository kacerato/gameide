/**
 * Thin typed wrapper over the Rust commands in src-tauri/src. Everything here
 * is only called when running inside Tauri (see isNative()).
 */
import { Channel, invoke, isTauri } from '@tauri-apps/api/core';

export function isNative(): boolean {
  try { return isTauri(); } catch { return false; }
}

export type RunEvent =
  | { kind: 'stdout'; line: string }
  | { kind: 'stderr'; line: string }
  | { kind: 'message'; line: string }
  | { kind: 'connected' }
  | { kind: 'disconnected' }
  | { kind: 'exit'; code: number | null }
  | { kind: 'error'; message: string };

export interface SpawnOptions {
  program: string;
  args?: string[];
  cwd?: string;
  env?: Record<string, string>;
  /** open the TCP debug socket (port passed as GAMEIDE_DEBUG_PORT) */
  debugSocket?: boolean;
  /** Windows: hide console window (default true) */
  hideConsole?: boolean;
}

export interface RunHandle { id: number; pid: number; port: number | null }

export interface HostInfo { os: 'windows' | 'macos' | 'linux' | 'android' | 'ios' | string; arch: string; mobile: boolean }

export interface LintDiagnostic { from: number; to: number; line: number; severity: 'error' | 'warning'; message: string; code: string }

export const native = {
  hostInfo: () => invoke<HostInfo>('host_info'),
  locate: (kind: string, configured?: string) => invoke<string | null>('engine_locate', { kind, configured: configured || null }),
  workspaceRoot: () => invoke<string>('workspace_root'),
  /** raw body: see encodeSync() */
  sync: (payload: Uint8Array) => invoke<{ dir: string; written: number; unchanged: number; deleted: number }>('workspace_sync', payload),
  readFile: async (path: string) => new Uint8Array(await invoke<ArrayBuffer>('fs_read', { path })),
  listFiles: (dir: string) => invoke<{ path: string; size: number }[]>('fs_list', { dir }),
  remove: (path: string) => invoke<void>('fs_remove', { path }),
  reveal: (path: string) => invoke<void>('reveal_path', { path }),
  spawn(options: SpawnOptions, onEvent: (e: RunEvent) => void): Promise<RunHandle> {
    const ch = new Channel<RunEvent>();
    ch.onmessage = onEvent;
    return invoke<RunHandle>('run_spawn', { options, onEvent: ch });
  },
  send: (id: number, line: string) => invoke<void>('run_send', { id, line }),
  kill: (id: number) => invoke<void>('run_kill', { id }),
  /** kill processes left by a previous page load (HMR / reload) */
  killAll: () => invoke<number>('run_kill_all'),
  zipDir: (src: string, dest: string, exclude?: string[], prefix?: string) => invoke<number>('zip_dir', { src, dest, exclude: exclude ?? null, prefix: prefix ?? null }),
  loveFuse: (loveExe: string, loveFile: string, outDir: string, name: string) => invoke<string>('love_fuse', { loveExe, loveFile, outDir, name }),
  apkSign: (options: { apk: string; out: string; keystore: string; alias: string; storePassword: string; keyPassword?: string }) =>
    invoke<{ tool: string; output: string }>('apk_sign', { options }),
  keystoreCreate: (options: { keystore: string; alias: string; storePassword: string; keyPassword?: string; dname: string; validityDays?: number }) =>
    invoke<{ tool: string; output: string }>('keystore_create', { options }),
  luaFormat: (code: string, options: { tabSize?: number; useTabs?: boolean; columnWidth?: number; quoteStyle?: string }) =>
    invoke<string>('lua_format', { code, options }),
  luaLint: (code: string, options: { std?: string; globals?: string[]; lints?: Record<string, string> }) =>
    invoke<LintDiagnostic[]>('lua_lint', { code, options }),
};

/** join OS paths using the separator already present in `base` */
export function joinPath(base: string, ...parts: string[]): string {
  const sep = base.includes('\\') && !base.includes('/') ? '\\' : '/';
  let out = base.replace(/[\\/]+$/, '');
  for (const p of parts) out += sep + p.replace(/^[\\/]+/, '').replace(/[\\/]+/g, sep);
  return out;
}

/** Run a process to completion, streaming lines to `log`; aborts kill the process tree. */
export function runToEnd(
  opts: SpawnOptions,
  log: (line: string, level?: 'log' | 'warn' | 'error') => void,
  signal?: AbortSignal,
): Promise<number> {
  return new Promise((resolve, reject) => {
    let handle: RunHandle | null = null;
    let aborted = false;
    const onAbort = () => { aborted = true; if (handle) void native.kill(handle.id); };
    signal?.addEventListener('abort', onAbort, { once: true });
    native.spawn(opts, (e) => {
      if (e.kind === 'stdout' || e.kind === 'message') log(e.line);
      else if (e.kind === 'stderr') log(e.line, 'warn');
      else if (e.kind === 'error') log(e.message, 'error');
      else if (e.kind === 'exit') {
        signal?.removeEventListener('abort', onAbort);
        if (aborted) reject(new DOMException('Cancelado', 'AbortError'));
        else resolve(e.code ?? -1);
      }
    }).then((h) => { handle = h; if (aborted) void native.kill(h.id); }, (err) => { signal?.removeEventListener('abort', onAbort); reject(err); });
  });
}
