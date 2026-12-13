import type { ApiDoc, ApiParam, CompletionKind } from '../../../core/types';

/**
 * Compact doc format, one entry per line:
 *   name | params | returns | descrição
 * - name starting with "@" = callback implemented by the user (love.update)
 * - name with ":" = method of a type (Image:getWidth)
 * - params: "x: number, y: number, r?: number = 0, ...: any" ("-" = none)
 * - returns: "w: number, h: number" ("-" = none)
 * - repeated names become overloads of the first entry
 * - "#" lines are comments; "!kind name | descrição" declares modules/types/enums/constants
 */
export function parseDocs(src: string): ApiDoc[] {
  const out: ApiDoc[] = [];
  const byName = new Map<string, ApiDoc>();
  for (const raw of src.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('!')) {
      const m = /^!(\w+)\s+([^|]+?)\s*\|\s*(.*)$/.exec(line);
      if (!m) continue;
      const d: ApiDoc = { name: m[2], kind: m[1] as CompletionKind, description: m[3], url: url(m[2]) };
      out.push(d); byName.set(d.name, d);
      continue;
    }
    const parts = line.split(' | ');
    if (parts.length < 4) continue;
    let [name] = parts;
    const [, ps, rs] = parts;
    const desc = parts.slice(3).join(' | ');
    const isCallback = name.startsWith('@');
    if (isCallback) name = name.slice(1);
    const params = parseParams(ps);
    const returns = rs.trim() === '-' ? [] : splitTop(rs).map((r) => { const [n, t] = r.split(':').map((s) => s.trim()); return { type: t ?? n, description: t ? n : undefined }; });
    const shown = name.includes(':') ? name : name;
    const sig = `${shown}(${params.map((p) => (p.optional ? p.name + '?' : p.name)).join(', ')})` + (returns.length ? ': ' + returns.map((r) => r.type).join(', ') : '');
    const prev = byName.get(name);
    if (prev) { (prev.overloads ??= []).push(sig); continue; }
    const d: ApiDoc = {
      name, kind: isCallback ? 'event' : name.includes(':') ? 'method' : 'function',
      signature: sig, description: desc.trim(), params, returns, url: url(name), isCallback: isCallback || undefined,
    };
    out.push(d); byName.set(name, d);
  }
  return out;
}

function url(name: string) { return `https://love2d.org/wiki/${name}`; }

function splitTop(s: string): string[] {
  const out: string[] = [];
  let depth = 0, cur = '';
  for (const c of s) {
    if (c === '(' || c === '{' || c === '<') depth++;
    if (c === ')' || c === '}' || c === '>') depth--;
    if (c === ',' && depth === 0) { out.push(cur.trim()); cur = ''; } else cur += c;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function parseParams(s: string): ApiParam[] {
  if (s.trim() === '-' || !s.trim()) return [];
  return splitTop(s).map((p) => {
    const eq = p.indexOf('=');
    const def = eq >= 0 ? p.slice(eq + 1).trim() : undefined;
    const head = eq >= 0 ? p.slice(0, eq) : p;
    const ci = head.indexOf(':');
    let name = (ci >= 0 ? head.slice(0, ci) : head).trim();
    const type = ci >= 0 ? head.slice(ci + 1).trim() : 'any';
    const optional = name.endsWith('?') || def !== undefined;
    name = name.replace(/\?$/, '');
    return { name, type, optional: optional || undefined, default: def };
  });
}
