/** Formato do índice da comunidade e carregamento (remoto com fallback local). */
import sample from './sample-index.json';

export type EntryType = 'extension' | 'template' | 'library' | 'plugin';

export interface RemoteFile { path: string; url?: string; content?: string }

export interface LuaLibrary { kind: 'lua'; version?: string; files: { url: string; path: string }[]; usage?: string }
export interface NugetLibrary { kind: 'nuget'; package: string; version: string; usage?: string }

export interface CatalogEntry {
  id: string;
  type: EntryType;
  name: string;
  description: string;
  author?: string;
  license?: string;
  homepage?: string;
  icon?: string;
  tags?: string[];
  /** ids de framework; '*' = qualquer */
  frameworks?: string[];
  library?: LuaLibrary | NugetLibrary;
  /** módulo ES cujo default export é uma Extension: por URL ou código inline */
  extension?: { id: string; version?: string; url?: string; source?: string };
  template?: { framework: string; icon?: string; files: RemoteFile[]; dependencies?: string[]; manifest?: Record<string, unknown> };
  /** plugin nativo do framework (ex.: plugins do Solar2D em build.settings) */
  plugin?: { framework: string; name: string; publisherId?: string; usage?: string };
}

export interface CatalogIndex {
  format: 'gameide-marketplace';
  version: 1;
  name: string;
  updated?: string;
  entries: CatalogEntry[];
}

export const SAMPLE_INDEX = sample as unknown as CatalogIndex;

export class NetworkError extends Error {
  constructor(msg: string, readonly url: string, readonly status?: number) { super(msg); }
}

/** fetch com timeout e mensagens claras (offline, CORS, 404…) */
export async function fetchChecked(url: string, timeoutMs = 20000): Promise<Response> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new NetworkError('Sem conexão com a internet.', url);
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), timeoutMs);
  let r: Response;
  try { r = await fetch(url, { signal: ac.signal, cache: 'no-cache' }); }
  catch (e: any) {
    if (e?.name === 'AbortError') throw new NetworkError(`Tempo esgotado ao acessar ${new URL(url).host}.`, url);
    throw new NetworkError(`Não foi possível acessar ${safeHost(url)} (offline, bloqueado ou sem CORS).`, url);
  } finally { clearTimeout(t); }
  if (!r.ok) throw new NetworkError(`${safeHost(url)} respondeu ${r.status} ${r.statusText}`.trim(), url, r.status);
  return r;
}

function safeHost(url: string) { try { return new URL(url).host; } catch { return url; } }

export function validateIndex(data: any): CatalogIndex {
  if (!data || typeof data !== 'object' || !Array.isArray(data.entries)) throw new Error('Índice inválido: falta a lista "entries".');
  const entries = (data.entries as any[]).filter((e) => e && typeof e.id === 'string' && typeof e.name === 'string' && ['extension', 'template', 'library', 'plugin'].includes(e.type));
  return { format: 'gameide-marketplace', version: 1, name: String(data.name ?? 'Índice'), updated: data.updated, entries };
}

export async function loadIndex(url: string): Promise<CatalogIndex> {
  if (!url) return SAMPLE_INDEX;
  const r = await fetchChecked(url);
  let data: unknown;
  try { data = await r.json(); } catch { throw new Error('O índice não é um JSON válido.'); }
  return validateIndex(data);
}

export function appliesTo(e: CatalogEntry, framework: string | null): boolean {
  if (!e.frameworks?.length || e.frameworks.includes('*')) return true;
  return !framework || e.frameworks.includes(framework);
}

export const TYPE_LABEL: Record<EntryType, string> = { extension: 'Extensão', template: 'Template', library: 'Biblioteca', plugin: 'Plugin' };
/** nomes de pixel icons */
export const TYPE_ICON: Record<EntryType, string> = { extension: 'puzzle', template: 'file', library: 'book', plugin: 'plug' };
