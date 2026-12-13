/**
 * Mirrors the project (IndexedDB VFS) into a real folder on disk so native
 * engines and toolchains can use it.
 *
 *   <base>/<project>          clean mirror (builds, "abrir no explorador")
 *   <base>/.runs/<project>    mirror + injected debug agent (preview runs)
 *
 * <base> = setting native.workspaceDir, or <app data>/workspaces.
 */
import { project } from '../../core/project';
import { settings } from '../../core/settings';
import { VFS } from '../../core/fs';
import { joinPath, native } from './bridge';

const enc = new TextEncoder();

/** Binary payload understood by the workspace_sync Rust command. */
export function encodeSync(dir: string, files: Map<string, Uint8Array>, opts: { mirror?: boolean; keep?: string[] } = {}): Uint8Array {
  const header = enc.encode(JSON.stringify({ dir, mirror: !!opts.mirror, keep: opts.keep ?? [] }));
  const entries = [...files].map(([p, d]) => [enc.encode(p), d] as const);
  let size = 4 + header.length + 4;
  for (const [p, d] of entries) size += 8 + p.length + d.length;
  const out = new Uint8Array(size);
  const dv = new DataView(out.buffer);
  let pos = 0;
  const u32 = (n: number) => { dv.setUint32(pos, n, true); pos += 4; };
  const bytes = (b: Uint8Array) => { out.set(b, pos); pos += b.length; };
  u32(header.length); bytes(header);
  u32(entries.length);
  for (const [p, d] of entries) { u32(p.length); bytes(p); u32(d.length); bytes(d); }
  return out;
}

/** folders produced by toolchains that a mirror sync must not delete */
export const TOOLCHAIN_KEEP = ['bin', 'obj', '.vs', 'build', 'dist', '.gameide'];

export async function baseDir(): Promise<string> {
  const custom = settings.get<string>('native.workspaceDir', '')?.trim();
  return custom || native.workspaceRoot();
}

export function projectFolderName(): string {
  return VFS.basename(project.root ?? '/projeto') || 'projeto';
}

export async function workspaceDir(): Promise<string> {
  return joinPath(await baseDir(), projectFolderName());
}

export async function runDir(): Promise<string> {
  return joinPath(await baseDir(), '.runs', projectFolderName());
}

export async function syncTo(dir: string, files: Map<string, Uint8Array>, mirror = true) {
  return native.sync(encodeSync(dir, files, { mirror, keep: TOOLCHAIN_KEEP }));
}

/** Mirror the open project into its workspace folder; returns the folder. */
export async function syncProject(): Promise<string> {
  const dir = await workspaceDir();
  await syncTo(dir, await project.snapshot(), true);
  return dir;
}
