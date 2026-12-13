/** Lexer de um subset de C# (o suficiente para jogos MonoGame simples). */

export type TokType = 'id' | 'num' | 'str' | 'istr' | 'op' | 'eof';

export interface InterpPart { src: string; fmt?: string; line: number; align?: number }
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
  /** literal de char ('a') */
  isChar?: boolean;
}

/** símbolos de compilação definidos no preview web (#if WEB ...) */
export const PREVIEW_SYMBOLS = new Set(['WEB', 'PREVIEW', 'GAMEIDE', 'GAMEIDE_WEB', 'DEBUG', 'TRACE']);

/** avalia a condição de #if / #elif (identificadores, true/false, !, &&, ||, ==, !=, parênteses) */
export function evalDirective(expr: string, defined: Set<string>): boolean {
  const toks = expr.replace(/\/\/.*$/, '').match(/[A-Za-z_][A-Za-z0-9_]*|&&|\|\||==|!=|!|\(|\)/g) ?? [];
  let i = 0;
  const prim = (): boolean => {
    const t = toks[i++];
    if (t === '!') return !prim();
    if (t === '(') { const v = or(); i++; return v; }
    if (t === 'true') return true;
    if (t === 'false') return false;
    return !!t && defined.has(t);
  };
  const eq = (): boolean => { let v = prim(); while (toks[i] === '==' || toks[i] === '!=') { const op = toks[i++]; const r = prim(); v = op === '==' ? v === r : v !== r; } return v; };
  const and = (): boolean => { let v = eq(); while (toks[i] === '&&') { i++; const r = eq(); v = v && r; } return v; };
  const or = (): boolean => { let v = and(); while (toks[i] === '||') { i++; const r = and(); v = v || r; } return v; };
  return toks.length ? or() : false;
}

export class CsSyntaxError extends Error {
  constructor(message: string, public file: string, public line: number) { super(message); }
}

const OPS = ['??=', '<<=', '>>=', '??', '?.', '..', '=>', '==', '!=', '<=', '>=', '&&', '||', '++', '--', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '::',
  '+', '-', '*', '/', '%', '&', '|', '^', '!', '~', '?', ':', '=', '<', '>', '(', ')', '[', ']', '{', '}', ',', ';', '.'];

const ESC: Record<string, string> = { n: '\n', t: '\t', r: '\r', '0': '\0', '\\': '\\', '"': '"', "'": "'", a: '\x07', b: '\b', f: '\f', v: '\v' };

export function tokenize(src: string, file: string): Token[] {
  const out: Token[] = [];
  let i = 0, line = 1;
  const n = src.length;
  let space = true;
  let lineStart = true;
  const err = (m: string) => { throw new CsSyntaxError(m, file, line); };
  const defined = new Set(PREVIEW_SYMBOLS);
  // pilha de #if: active = esta ramificação está ativa; taken = alguma ramificação já foi usada
  const conds: { active: boolean; taken: boolean; parent: boolean }[] = [];
  const inactive = () => conds.length > 0 && !conds[conds.length - 1].active;
  const directive = (d: string) => {
    const m = /^(\w+)\s*(.*)$/.exec(d);
    if (!m) return;
    const [, kw, rest] = m;
    const top = conds[conds.length - 1];
    if (kw === 'if') { const parent = !inactive(); const v = parent && evalDirective(rest, defined); conds.push({ active: v, taken: v, parent }); }
    else if (kw === 'elif') { if (!top) err('#elif sem #if'); const v = top.parent && !top.taken && evalDirective(rest, defined); top.active = v; top.taken ||= v; }
    else if (kw === 'else') { if (!top) err('#else sem #if'); top.active = top.parent && !top.taken; top.taken = true; }
    else if (kw === 'endif') { if (!top) err('#endif sem #if'); conds.pop(); }
    else if (!inactive() && kw === 'define') defined.add(rest.trim());
    else if (!inactive() && kw === 'undef') defined.delete(rest.trim());
    else if (!inactive() && kw === 'error') err('#error ' + rest);
  };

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
    // diretivas de pré-processador: #if/#elif/#else/#endif avaliados; o resto é ignorado
    if (c === '#' && lineStart) {
      let j = i; while (j < n && src[j] !== '\n') j++;
      directive(src.slice(i + 1, j).trim());
      i = j;
      // ramificação inativa: pula linhas até a próxima diretiva
      while (inactive() && i < n) {
        i++; line++; // '\n'
        let k = i; while (k < n && (src[k] === ' ' || src[k] === '\t' || src[k] === '\r')) k++;
        let e = k; while (e < n && src[e] !== '\n') e++;
        if (src[k] === '#') directive(src.slice(k + 1, e).trim());
        i = e;
      }
      continue;
    }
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
          const am = /,\s*(-?\d+)\s*$/.exec(expr);
          parts.push({ src: am ? expr.slice(0, am.index) : expr, fmt, line: exprLine, align: am ? +am[1] : undefined });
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
      push({ t: 'str', v: s, line: startLine, pos: start, isChar: true });
      continue;
    }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] ?? ''))) {
      const bin = /^0[bB][01_]+[uUlL]*/.exec(src.slice(i, i + 80));
      if (bin) { i += bin[0].length; push({ t: 'num', v: bin[0], n: parseInt(bin[0].slice(2).replace(/[_uUlL]/g, ''), 2), isInt: true, line, pos: start }); continue; }
      let m = /^0[xX][0-9a-fA-F_]+[uUlL]*/.exec(src.slice(i, i + 40));
      if (m) { i += m[0].length; push({ t: 'num', v: m[0], n: parseInt(m[0].replace(/[_uUlL]/g, ''), 16), isInt: true, line, pos: start }); continue; }
      m = /^[0-9_]*\.?[0-9_]*(?:[eE][+-]?[0-9]+)?[fFdDmMuUlL]*/.exec(src.slice(i, i + 60))!;
      let txt = m[0];
      // "1.ToString()" / range: não consome o ponto se não houver dígito depois
      const dot = /^[0-9_]+\.(?![0-9])/.exec(src.slice(i, i + 60));
      if (dot) txt = dot[0].slice(0, -1); // 5.ToString() / 1..3: o ponto não é decimal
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
  if (conds.length) err('#if sem #endif');
  out.push({ t: 'eof', v: '', line, pos: n, space: true });
  return out;
}
