/**
 * Compilação C# no próprio aparelho: Roslyn em WebAssembly, carregado sob demanda
 * (runner `monogame-compiler`, baixado e guardado em cache na primeira exportação).
 * Nunca entra no bundle principal: só este módulo e o worker são carregados, e só
 * quando um alvo MonoGame do modo Rápido roda.
 */
import JSZip from 'jszip';
import type { EventBus } from '../../../core/events';
import type { Diagnostic, ProjectContext, RunnerService } from '../../../core/types';

export interface CsDiagnostic { severity: 'error' | 'warning'; id: string; message: string; file: string; line: number; col: number; endLine: number; endCol: number }
export interface CompileOutput { ok: boolean; dll: Uint8Array | null; diagnostics: CsDiagnostic[]; ms: number; files: number }

let events: EventBus | null = null;
/** a extensão MonoGame registra o barramento de eventos para publicar no painel Problemas */
export function setCompilerEvents(e: EventBus) { events = e; }

let worker: Worker | null = null;
let booting: Promise<void> | null = null;
let seq = 0;
const pending = new Map<number, { resolve(v: any): void; reject(e: Error): void }>();

function call<T>(msg: Record<string, unknown>, transfer: Transferable[] = []): Promise<T> {
  const id = ++seq;
  return new Promise<T>((resolve, reject) => {
    pending.set(id, { resolve, reject });
    worker!.postMessage({ ...msg, id }, transfer);
  });
}

async function start(runners: RunnerService): Promise<void> {
  const zip = await JSZip.loadAsync(await runners.fetch('monogame-compiler'));
  const files: Record<string, ArrayBuffer> = {};
  for (const f of Object.values(zip.files)) if (!f.dir) files[f.name.split('/').pop()!] = await f.async('arraybuffer');
  worker = new Worker(new URL('./compile.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => {
    if (data.id === -1) { for (const p of pending.values()) p.reject(new Error(data.error)); pending.clear(); return; }
    const p = pending.get(data.id);
    if (!p) return;
    pending.delete(data.id);
    data.ok ? p.resolve(data.result) : p.reject(new Error(data.error));
  };
  worker.onerror = (e) => { for (const p of pending.values()) p.reject(new Error(e.message || 'falha no worker do compilador')); pending.clear(); };
  await call<void>({ type: 'init', files }, Object.values(files));
}

/** .cs que entram no game.dll (o Program.cs com Main/top-level fica com o runner) */
export function gameSources(files: string[]): string[] {
  return files.filter((f) => f.endsWith('.cs') && !/^(Android|iOS|tools|builds?|bin|obj|\.gameide)\//i.test(f) && !/(^|\/)(bin|obj)\//.test(f) && f !== 'Program.cs');
}

const GLOBAL_USINGS = ['System', 'System.Collections.Generic', 'System.IO', 'System.Linq', 'System.Net.Http', 'System.Threading', 'System.Threading.Tasks']
  .map((n) => `global using global::${n};`).join('\n');

/** classe que herda de Game (o host usa essa; sem ela, procura sozinho) */
export function findGameType(sources: Map<string, string>): string {
  for (const text of sources.values()) {
    const m = /class\s+(\w+)\s*:\s*(?:Microsoft\.Xna\.Framework\.)?Game\b/.exec(text);
    if (!m) continue;
    const ns = /namespace\s+([\w.]+)\s*[;{]/.exec(text)?.[1];
    return ns ? `${ns}.${m[1]}` : m[1];
  }
  return '';
}

export async function compileProject(project: ProjectContext, runners: RunnerService, io: { log(l: string, level?: 'info' | 'warn' | 'error' | 'log'): void; progress(f: number, label?: string): void }): Promise<CompileOutput & { gameType: string }> {
  const all = await project.listFiles();
  const paths = gameSources(all);
  if (!paths.length) throw new Error('Nenhum arquivo .cs para compilar.');
  const sources = new Map<string, string>();
  for (const p of paths) sources.set(p, await project.readText(p));
  const csproj = all.find((f) => /^[^/]+\.csproj$/.test(f) && !/android|ios/i.test(f));
  const proj = csproj ? await project.readText(csproj) : '';
  const files = [...sources].map(([path, text]) => ({ path, text }));
  if (/<ImplicitUsings>\s*enable/i.test(proj)) files.push({ path: 'GlobalUsings.g.cs', text: GLOBAL_USINGS });
  const assemblyName = /<AssemblyName>([^<]+)</.exec(proj)?.[1]?.trim() || 'Game';

  if (!booting) {
    io.progress(0.05, 'Carregando o compilador C# (Roslyn)');
    booting = start(runners).catch((e) => { booting = null; worker?.terminate(); worker = null; throw e; });
  }
  await booting;
  io.progress(0.2, `Compilando ${files.length} arquivos C#`);
  const t0 = performance.now();
  const raw = await call<string>({ type: 'compile', request: JSON.stringify({ assemblyName, files, debug: false, allowUnsafe: /<AllowUnsafeBlocks>\s*true/i.test(proj), langVersion: /<LangVersion>([^<]+)</.exec(proj)?.[1] ?? null }) });
  const r = JSON.parse(raw) as { ok: boolean; dll: string | null; diagnostics: CsDiagnostic[]; ms: number; references: number };
  io.log(`Roslyn: ${files.length} arquivos, ${r.references} referências, ${Math.round(performance.now() - t0)} ms`);
  publish(r.diagnostics, sources);
  for (const d of r.diagnostics.filter((x) => x.severity === 'error').slice(0, 30)) io.log(`${d.file}:${d.line}:${d.col}: ${d.id} ${d.message}`, 'error');
  const warnings = r.diagnostics.filter((x) => x.severity === 'warning').length;
  if (warnings) io.log(`${warnings} aviso(s) de compilação (veja o painel Problemas)`, 'warn');
  const dll = r.dll ? Uint8Array.from(atob(r.dll), (c) => c.charCodeAt(0)) : null;
  return { ok: r.ok, dll, diagnostics: r.diagnostics, ms: r.ms, files: files.length, gameType: findGameType(sources) };
}

/** diagnósticos do compilador → painel Problemas (evento 'diagnostics', como os editores) */
function publish(diags: CsDiagnostic[], sources: Map<string, string>) {
  if (!events) return;
  const byFile = new Map<string, Diagnostic[]>();
  for (const f of sources.keys()) byFile.set(f, []);
  for (const d of diags) {
    const text = sources.get(d.file);
    if (text == null) continue;
    const off = (line: number, col: number) => {
      let o = 0;
      for (let i = 1; i < line; i++) { const n = text.indexOf('\n', o); if (n < 0) break; o = n + 1; }
      return Math.min(text.length, o + col - 1);
    };
    const from = off(d.line, d.col);
    byFile.get(d.file)!.push({ file: d.file, from, to: Math.max(from + 1, off(d.endLine, d.endCol)), severity: d.severity, message: `${d.id}: ${d.message}`, source: 'csc' });
  }
  for (const [file, items] of byFile) events.emit('diagnostics', { file, items });
}
