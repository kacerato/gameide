/** Small text helpers shared by language services. */

export function lineCol(text: string, offset: number): { line: number; col: number } {
  let line = 1, last = 0;
  for (let i = 0; i < offset && i < text.length; i++) if (text.charCodeAt(i) === 10) { line++; last = i + 1; }
  return { line, col: offset - last };
}

export function offsetOf(text: string, line: number, col = 0): number {
  let l = 1, i = 0;
  while (l < line && i < text.length) { if (text.charCodeAt(i) === 10) l++; i++; }
  return Math.min(text.length, i + col);
}

const IDENT = /[A-Za-z0-9_]/;

/** identifier fragment ending at offset */
export function wordBefore(text: string, offset: number): string {
  let i = offset;
  while (i > 0 && IDENT.test(text[i - 1])) i--;
  return text.slice(i, offset);
}

/** whole identifier at offset (with dotted/colon chain) e.g. love.graphics.draw */
export function chainAt(text: string, offset: number): { chain: string; from: number; to: number } {
  let s = offset, e = offset;
  while (s > 0 && /[A-Za-z0-9_.:]/.test(text[s - 1])) s--;
  while (e < text.length && IDENT.test(text[e])) e++;
  const raw = text.slice(s, e).replace(/^[.:]+/, '');
  return { chain: raw, from: e - raw.length, to: e };
}

/** chain before the cursor, without the word being typed: "love.graphics." */
export function chainBefore(linePrefix: string): string {
  const m = /([A-Za-z_][A-Za-z0-9_]*(?:\s*[.:]\s*[A-Za-z_][A-Za-z0-9_]*)*\s*[.:])\s*[A-Za-z0-9_]*$/.exec(linePrefix);
  return m ? m[1].replace(/\s+/g, '') : '';
}

/**
 * Replace text ranges that are inside strings or comments with spaces, keeping
 * offsets intact, so regex-based analysis ignores them.
 */
export function maskLua(text: string): string {
  const out = text.split('');
  let i = 0;
  const blank = (a: number, b: number) => { for (let k = a; k < b; k++) if (out[k] !== '\n') out[k] = ' '; };
  while (i < text.length) {
    const c = text[i];
    if (c === '-' && text[i + 1] === '-') {
      const long = /^--\[(=*)\[/.exec(text.slice(i, i + 20));
      let end: number;
      if (long) { const close = ']' + long[1] + ']'; end = text.indexOf(close, i + long[0].length); end = end < 0 ? text.length : end + close.length; }
      else { end = text.indexOf('\n', i); if (end < 0) end = text.length; }
      blank(i, end); i = end; continue;
    }
    if (c === '[' && /^\[=*\[/.test(text.slice(i, i + 20))) {
      const eq = /^\[(=*)\[/.exec(text.slice(i))![1];
      const close = ']' + eq + ']';
      let end = text.indexOf(close, i + 2 + eq.length); end = end < 0 ? text.length : end + close.length;
      blank(i + 1, end - 1); i = end; continue;
    }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < text.length && text[j] !== c && text[j] !== '\n') j += text[j] === '\\' ? 2 : 1;
      blank(i + 1, j); i = j + 1; continue;
    }
    i++;
  }
  return out.join('');
}

/** same for C-like languages (C#, GLSL) */
export function maskCLike(text: string): string {
  const out = text.split('');
  const blank = (a: number, b: number) => { for (let k = a; k < b; k++) if (out[k] !== '\n') out[k] = ' '; };
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    if (c === '/' && text[i + 1] === '/') { let e = text.indexOf('\n', i); if (e < 0) e = text.length; blank(i, e); i = e; continue; }
    if (c === '/' && text[i + 1] === '*') { let e = text.indexOf('*/', i + 2); e = e < 0 ? text.length : e + 2; blank(i, e); i = e; continue; }
    if (c === '@' && text[i + 1] === '"') { let j = i + 2; while (j < text.length && !(text[j] === '"' && text[j + 1] !== '"')) j += text[j] === '"' ? 2 : 1; blank(i + 2, j); i = j + 1; continue; }
    if (c === '"' || c === "'") { let j = i + 1; while (j < text.length && text[j] !== c && text[j] !== '\n') j += text[j] === '\\' ? 2 : 1; blank(i + 1, j); i = j + 1; continue; }
    i++;
  }
  return out.join('');
}

export function escapeRe(s: string): string { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

/** offsets of whole-word occurrences of name in masked text */
export function wordOccurrences(masked: string, name: string): number[] {
  const re = new RegExp(`(?<![A-Za-z0-9_])${escapeRe(name)}(?![A-Za-z0-9_])`, 'g');
  const out: number[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(masked))) out.push(m.index);
  return out;
}

export function identifiers(masked: string): Set<string> {
  const s = new Set<string>();
  for (const m of masked.matchAll(/[A-Za-z_][A-Za-z0-9_]{2,}/g)) s.add(m[0]);
  return s;
}
