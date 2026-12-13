/** Lexer de um subset de C# (o suficiente para jogos MonoGame simples). */

export type TokType = 'id' | 'num' | 'str' | 'istr' | 'op' | 'eof';

export interface InterpPart { src: string; fmt?: string; line: number }
export interface Token {
  t: TokType;
  v: string;
  line: number;
  /** offset no arquivo */
  pos: number;
  /** número já convertido */
  n?: number;
  isInt?: boolean;
  /** partes de string interpolada: texto literal ou expressão */
  parts?: (string | InterpPart)[];
  /** true se havia espaço antes do token (usado para distinguir '>' '>') */
  space?: boolean;
}

export class CsSyntaxError extends Error {
  constructor(message: string, public file: string, public line: number) { super(message); }
}

const OPS = ['??=', '<<=', '>>=', '??', '?.', '=>', '==', '!=', '<=', '>=', '&&', '||', '++', '--', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '::',
  '+', '-', '*', '/', '%', '&', '|', '^', '!', '~', '?', ':', '=', '<', '>', '(', ')', '[', ']', '{', '}', ',', ';', '.'];

const ESC: Record<string, string> = { n: '\n', t: '\t', r: '\r', '0': '\0', '\\': '\\', '"': '"', "'": "'", a: '\x07', b: '\b', f: '\f', v: '\v' };

export function tokenize(src: string, file: string): Token[] {
  const out: Token[] = [];
  let i = 0, line = 1;
  const n = src.length;
  let space = true;
  let lineStart = true;
  const err = (m: string) => { throw new CsSyntaxError(m, file, line); };

  const readEscape = (): string => {
    const c = src[i + 1];
    if (c === 'u') { const h = src.slice(i + 2, i + 6); i += 6; return String.fromCharCode(parseInt(h, 16)); }
    if (c === 'x') { const m = /^[0-9a-fA-F]{1,4}/.exec(src.slice(i + 2))!; i += 2 + m[0].length; return String.fromCharCode(parseInt(m[0], 16)); }
    i += 2;
    return ESC[c] ?? c;
  };

  while (i < n) {
    const c = src[i];
    if (c === '\n') { line++; i++; space = true; lineStart = true; continue; }
    if (c === ' ' || c === '\t' || c === '\r' || c === '﻿') { i++; space = true; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; space = true; continue; }
    if (c === '/' && src[i + 1] === '*') {
      i += 2;
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { if (src[i] === '\n') line++; i++; }
      i += 2; space = true; continue;
    }
    // diretivas de pré-processador: ignoradas (linha inteira)
    if (c === '#' && lineStart) { while (i < n && src[i] !== '\n') i++; continue; }
    const start = i, startLine = line;
    const push = (t: Token) => { t.space = space; out.push(t); space = false; lineStart = false; };

    // strings interpoladas / verbatim
    if ((c === '$' || c === '@') && (src[i + 1] === '"' || ((src[i + 1] === '@' || src[i + 1] === '$') && src[i + 2] === '"'))) {
      const interp = c === '$' || src[i + 1] === '$';
      const verbatim = c === '@' || src[i + 1] === '@';
      i += c === src[i + 1] ? 1 : src[i + 1] === '"' ? 1 : 2;
      i++; // aspas
      const parts: (string | InterpPart)[] = [];
      let buf = '';
      for (;;) {
        if (i >= n) err('string não terminada');
        const ch = src[i];
        if (ch === '"') {
          if (verbatim && src[i + 1] === '"') { buf += '"'; i += 2; continue; }
          i++; break;
        }
        if (ch === '\n') { if (!verbatim) err('string não terminada'); line++; }
        if (!verbatim && ch === '\\') { buf += readEscape(); continue; }
        if (interp && ch === '{') {
          if (src[i + 1] === '{') { buf += '{'; i += 2; continue; }
          if (buf) parts.push(buf); buf = '';
          i++;
          let depth = 0, expr = '', fmt: string | undefined;
          const exprLine = line;
          while (i < n) {
            const e = src[i];
            if (e === '"' ) { // string dentro da expressão
              let j = i + 1; while (j < n && src[j] !== '"') j += src[j] === '\\' ? 2 : 1;
              expr += src.slice(i, j + 1); i = j + 1; continue;
            }
            if (e === '(' || e === '[' || e === '{') depth++;
            if (e === ')' || e === ']') depth--;
            if (e === '}') { if (depth === 0) break; depth--; }
            if (e === ':' && depth === 0 && fmt === undefined) { fmt = ''; i++; continue; }
            if (fmt !== undefined) fmt += e; else expr += e;
            i++;
          }
          i++; // }
          parts.push({ src: expr.replace(/,\s*-?\d+\s*$/, ''), fmt, line: exprLine });
          continue;
        }
        if (interp && ch === '}' && src[i + 1] === '}') { buf += '}'; i += 2; continue; }
        buf += ch; i++;
      }
      if (buf) parts.push(buf);
      if (interp) push({ t: 'istr', v: '', parts, line: startLine, pos: start });
      else push({ t: 'str', v: parts.join(''), line: startLine, pos: start });
      continue;
    }
    if (c === '"') {
      i++;
      let s = '';
      while (i < n && src[i] !== '"') {
        if (src[i] === '\n') err('string não terminada');
        if (src[i] === '\\') s += readEscape(); else s += src[i++];
      }
      i++;
      push({ t: 'str', v: s, line: startLine, pos: start });
      continue;
    }
    if (c === "'") {
      i++;
      let s = '';
      if (src[i] === '\\') s = readEscape(); else s = src[i++];
      if (src[i] !== "'") err('char inválido');
      i++;
      push({ t: 'str', v: s, line: startLine, pos: start });
      continue;
    }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] ?? ''))) {
      let m = /^0[xX][0-9a-fA-F_]+[uUlL]*/.exec(src.slice(i, i + 40));
      if (m) { i += m[0].length; push({ t: 'num', v: m[0], n: parseInt(m[0].replace(/[_uUlL]/g, ''), 16), isInt: true, line, pos: start }); continue; }
      m = /^[0-9_]*\.?[0-9_]*(?:[eE][+-]?[0-9]+)?[fFdDmMuUlL]*/.exec(src.slice(i, i + 60))!;
      let txt = m[0];
      // "1.ToString()" / range: não consome o ponto se não houver dígito depois
      if (/\.$/.test(txt.replace(/[fFdDmMuUlL]+$/, '')) && !/[0-9]/.test(src[i + txt.length] ?? '')) txt = txt.replace(/\.$/, '');
      i += txt.length;
      const clean = txt.replace(/_/g, '');
      const suffix = /[fFdDmM]$/.test(clean);
      const isInt = !suffix && !/[.eE]/.test(clean);
      push({ t: 'num', v: txt, n: parseFloat(clean.replace(/[fFdDmMuUlL]+$/, '')), isInt, line, pos: start });
      continue;
    }
    if (/[A-Za-z_@]/.test(c)) {
      let j = i + (c === '@' ? 1 : 0);
      while (j < n && /[A-Za-z0-9_]/.test(src[j])) j++;
      push({ t: 'id', v: src.slice(c === '@' ? i + 1 : i, j), line, pos: start });
      i = j;
      continue;
    }
    const op = OPS.find((o) => src.startsWith(o, i));
    if (!op) err(`caractere inesperado '${c}'`);
    // '>>' e '<<' são lexados separadamente (genéricos aninhados)
    const real = op === '>>=' || op === '<<=' ? op[0] : op!;
    push({ t: 'op', v: real, line, pos: start });
    i += real.length;
  }
  out.push({ t: 'eof', v: '', line, pos: n, space: true });
  return out;
}
