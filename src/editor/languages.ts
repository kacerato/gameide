import { StreamLanguage, type LanguageSupport, type StreamParser } from '@codemirror/language';
import { lua } from '@codemirror/legacy-modes/mode/lua';
import { csharp, shader } from '@codemirror/legacy-modes/mode/clike';
import { json } from '@codemirror/legacy-modes/mode/javascript';
import { xml } from '@codemirror/legacy-modes/mode/xml';
import type { LanguageId } from '../core/types';

const byExt: [string, LanguageId][] = [
  ['.lua', 'lua'], ['.cs', 'csharp'], ['.csx', 'csharp'],
  ['.glsl', 'glsl'], ['.frag', 'glsl'], ['.vert', 'glsl'], ['.fs', 'glsl'], ['.vs', 'glsl'], ['.shader', 'glsl'],
  ['.fx', 'hlsl'], ['.hlsl', 'hlsl'],
  ['.json', 'json'], ['.csproj', 'xml'], ['.xml', 'xml'], ['.mgcb', 'text'], ['.tmx', 'xml'], ['.tsx', 'xml'],
];

export function languageOf(path: string): LanguageId {
  const p = path.toLowerCase();
  for (const [ext, id] of byExt) if (p.endsWith(ext)) return id;
  return 'text';
}

const parsers: Record<string, StreamParser<unknown> | undefined> = {
  lua: lua as StreamParser<unknown>,
  csharp: csharp as StreamParser<unknown>,
  glsl: shader as StreamParser<unknown>,
  hlsl: shader as StreamParser<unknown>,
  json: json as StreamParser<unknown>,
  xml: xml as StreamParser<unknown>,
};

const cache = new Map<string, StreamLanguage<unknown>>();
export function cmLanguage(id: LanguageId): StreamLanguage<unknown> | null {
  const p = parsers[id];
  if (!p) return null;
  let l = cache.get(id);
  if (!l) cache.set(id, (l = StreamLanguage.define(p)));
  return l;
}

export const TEXT_EXTENSIONS = ['.lua', '.cs', '.csx', '.glsl', '.frag', '.vert', '.fs', '.vs', '.shader', '.fx', '.hlsl', '.json', '.csproj', '.xml', '.mgcb', '.tmx', '.tsx', '.md', '.txt', '.conf', '.cfg', '.ini', '.yml', '.yaml', '.gitignore', '.settings'];
export function isTextFile(path: string): boolean {
  const p = path.toLowerCase();
  return TEXT_EXTENSIONS.some((e) => p.endsWith(e)) || !/\.[a-z0-9]+$/.test(p.split('/').pop()!);
}
export type { LanguageSupport };
