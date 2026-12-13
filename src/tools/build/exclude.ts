/**
 * Exclusões de pacote aplicadas a TODOS os alvos de build (qualquer framework):
 * o painel entrega ao alvo um ProjectContext cujo listFiles() já vem filtrado.
 *
 * Lista por projeto em gameide.json → "build": { "exclude": [...] }.
 * Sintaxe estilo .gitignore, um padrão por linha:
 *   pasta/**  ou  pasta/   pasta inteira (na raiz)
 *   *.md               por nome, em qualquer pasta (sem "/")
 *   src/dev/**         caminho a partir da raiz (com "/")
 *   !ASSETS_LICENSES.md  exceção: volta a incluir
 */
import type { ExtensionContext, ProjectContext } from '../../core/types';

export const DEFAULT_EXCLUDE: readonly string[] = [
  'builds/**',
  '.git/**',
  'docs/**',
  'tools/**',
  'bin/**',
  'obj/**',
  'FRICTION.md',
  'README.md',
  '*.md',
  // licenças e créditos precisam ir junto com o jogo
  '!ASSETS_LICENSES.md',
  '!LICENSE*',
  '!CREDITS*',
];

/** sempre fora, mesmo que o usuário apague da lista (saída de build e segredos) */
const ALWAYS: readonly string[] = ['builds/**', '.git/**', '*.jks', '*.keystore', '*.p12', '*.pfx', 'key.properties'];

function toRegExp(pattern: string): RegExp {
  let p = pattern.trim().replace(/^\.\//, '');
  const dirOnly = p.endsWith('/');
  if (dirOnly) p = p.slice(0, -1) + '/**';
  const anchored = p.includes('/');
  const body = p.replace(/^\//, '')
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*\/?/g, '\u0000')
    .replace(/\*/g, '[^/]*')
    .replace(/\?/g, '[^/]')
    .replace(/\u0000/g, '.*');
  return new RegExp((anchored ? '^' : '(?:^|/)') + body + '$', 'i');
}

export function parsePatterns(text: string | readonly string[]): string[] {
  const lines = typeof text === 'string' ? text.split(/[\n,]/) : [...text];
  return lines.map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
}

/** true = fica fora do pacote. Última regra que casar vence (como no .gitignore). */
export function excludeMatcher(patterns: readonly string[]): (path: string) => boolean {
  const rules = [...ALWAYS.map((p) => ({ neg: false, re: toRegExp(p), hard: true })),
    ...patterns.map((p) => ({ neg: p.startsWith('!'), re: toRegExp(p.replace(/^!/, '')), hard: false }))];
  return (path) => {
    let out = false;
    for (const r of rules) if (r.re.test(path)) { if (r.hard) return true; out = !r.neg; }
    return out;
  };
}

export function projectExcludes(ctx: ExtensionContext): string[] {
  const list = (ctx.project.manifest as { build?: { exclude?: unknown } } | null)?.build?.exclude;
  return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [...DEFAULT_EXCLUDE];
}

export async function saveProjectExcludes(ctx: ExtensionContext, list: string[] | null): Promise<void> {
  const m = ctx.project.manifest as unknown as { build?: Record<string, unknown> } | null;
  if (!m) return;
  const build = { ...(m.build ?? {}) };
  if (list) build.exclude = list; else delete build.exclude;
  await ctx.project.saveManifest({ build } as never);
}

/** ProjectContext que só enxerga o que vai para o pacote */
export function filteredProject(project: ProjectContext, excluded: (path: string) => boolean): ProjectContext {
  return { ...project, listFiles: async () => (await project.listFiles()).filter((f) => !excluded(f)) };
}

export interface PackagePreview { files: number; bytes: number; skipped: number; skippedBytes: number; skippedTop: [string, number][] }

/** contagem e tamanho do que entra / fica fora */
export async function packagePreview(ctx: ExtensionContext, project: ProjectContext, excluded: (path: string) => boolean): Promise<PackagePreview> {
  const out: PackagePreview = { files: 0, bytes: 0, skipped: 0, skippedBytes: 0, skippedTop: [] };
  const top = new Map<string, number>();
  for (const f of await project.listFiles()) {
    let size = 0;
    try { size = (await ctx.fs.p.stat(`${project.root}/${f}`)).size; } catch { /* sumiu */ }
    if (excluded(f)) {
      out.skipped++; out.skippedBytes += size;
      const k = f.includes('/') ? f.slice(0, f.indexOf('/') + 1) : f;
      top.set(k, (top.get(k) ?? 0) + 1);
    } else { out.files++; out.bytes += size; }
  }
  out.skippedTop = [...top.entries()].sort((a, b) => b[1] - a[1]);
  return out;
}
