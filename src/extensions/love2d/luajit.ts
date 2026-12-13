import { maskLua } from '../../editor/text-utils';

/**
 * Compatibility with LuaJIT (Lua 5.1 + extensions), the VM of real LÖVE 11.5.
 * The web preview runs Lua 5.4, which accepts things LuaJIT refuses at compile time
 * (`//`, native bitwise operators, `<const>`/`<close>`) or does not provide
 * (5.3 integer helpers, string.pack, global utf8). Shared by the lint (editor) and by
 * the web runtime, which refuses a chunk before loading it.
 * `goto`/labels are accepted by LuaJIT and are not flagged.
 */

export interface JitIssue {
  from: number;
  to: number;
  message: string;
  /** replacement for [from, to) or an insertion, when a mechanical fix exists */
  fix?: { title: string; from: number; to: number; insert: string };
}

const BIT_FN: Record<string, string> = { '&': 'bit.band', '|': 'bit.bor', '~': 'bit.bxor', '<<': 'bit.lshift', '>>': 'bit.rshift' };
const OPERAND = /[\w)\]}"'.]/; // char that ends an operand (masked strings keep their quotes)
const SIMPLE = String.raw`(?<![\w.])(?:[A-Za-z_][\w.]*(?:\[[^\[\]\n]*\]|\([^()\n]*\))?|0[xX][\da-fA-F]+|\d+(?:\.\d+)?|\([^()\n]*\))`;

const LIB: Record<string, string> = {
  'string.pack': 'string.pack não existe no LuaJIT (é do Lua 5.3+). Use love.data.pack.',
  'string.unpack': 'string.unpack não existe no LuaJIT (é do Lua 5.3+). Use love.data.unpack.',
  'string.packsize': 'string.packsize não existe no LuaJIT (é do Lua 5.3+). Use love.data.getPackedSize.',
  'math.tointeger': 'math.tointeger não existe no LuaJIT: não há subtipo inteiro (todo número é double). Use math.floor.',
  'math.type': 'math.type não existe no LuaJIT: não há subtipo inteiro (todo número é double). Use type(x) == "number".',
  'math.ult': 'math.ult não existe no LuaJIT (é do Lua 5.3+).',
  'math.maxinteger': 'math.maxinteger não existe no LuaJIT (números são double). Use 2^53 ou math.huge.',
  'math.mininteger': 'math.mininteger não existe no LuaJIT (números são double). Use -2^53 ou -math.huge.',
};

export function luajitIssues(text: string): JitIssue[] {
  const m = maskLua(text);
  const out: JitIssue[] = [];

  // integer division
  const simpleDiv = new RegExp(`(${SIMPLE})\\s*//\\s*(${SIMPLE})`, 'g');
  const fixed = new Set<number>();
  for (const x of m.matchAll(simpleDiv)) {
    const op = x.index! + x[0].indexOf('//', x[1].length);
    fixed.add(op);
    const a = text.slice(x.index!, x.index! + x[1].length);
    const b = text.slice(x.index! + x[0].length - x[2].length, x.index! + x[0].length);
    out.push({ from: op, to: op + 2, message: 'Divisão inteira "//" não existe no LuaJIT (Lua 5.1): o LÖVE real não compila este arquivo. Use math.floor(a / b).', fix: { title: `Trocar por math.floor(${a} / ${b})`, from: x.index!, to: x.index! + x[0].length, insert: `math.floor(${a} / ${b})` } });
  }
  for (const x of m.matchAll(/\/\//g)) {
    if (fixed.has(x.index!)) continue;
    out.push({ from: x.index!, to: x.index! + 2, message: 'Divisão inteira "//" não existe no LuaJIT (Lua 5.1): o LÖVE real não compila este arquivo. Use math.floor(a / b).' });
  }

  // bitwise operators
  const shiftFixed = new Set<number>();
  const shift = new RegExp(`(${SIMPLE})\\s*(<<|>>|&|\\||~(?!=))\\s*(${SIMPLE})`, 'g');
  for (let x = shift.exec(m); x; x = shift.exec(m)) {
    const opText = x[2];
    const op = x.index! + x[0].indexOf(opText, x[1].length);
    if (opText === '~' && op > 0 && m[op - 1] === '~') continue;
    shiftFixed.add(op);
    const a = text.slice(x.index!, x.index! + x[1].length);
    const b = text.slice(x.index! + x[0].length - x[3].length, x.index! + x[0].length);
    const fn = BIT_FN[opText];
    out.push({ from: op, to: op + opText.length, message: `Operador bit a bit "${opText}" não existe no LuaJIT (Lua 5.1): o LÖVE real não compila este arquivo. Use ${fn}(a, b) da biblioteca bit.`, fix: { title: `Trocar por ${fn}(${a}, ${b})`, from: x.index!, to: x.index! + x[0].length, insert: `${fn}(${a}, ${b})` } });
    shift.lastIndex = op + opText.length; // operands can chain (a | b | c)
  }
  for (const x of m.matchAll(/<<|>>|&|\||~(?!=)/g)) {
    const at = x.index!;
    if (shiftFixed.has(at)) continue;
    if (x[0] === '~') {
      let k = at - 1;
      while (k >= 0 && /\s/.test(m[k])) k--;
      const unary = k < 0 || !OPERAND.test(m[k]) || /\b(and|or|not|return|then|do|else|in|local|until)$/.test(m.slice(Math.max(0, k - 6), k + 1));
      out.push({ from: at, to: at + 1, message: unary ? 'Operador "~" (NOT bit a bit) não existe no LuaJIT (Lua 5.1). Use bit.bnot(x).' : 'Operador "~" (XOR bit a bit) não existe no LuaJIT (Lua 5.1). Use bit.bxor(a, b).' });
      continue;
    }
    out.push({ from: at, to: at + x[0].length, message: `Operador bit a bit "${x[0]}" não existe no LuaJIT (Lua 5.1): o LÖVE real não compila este arquivo. Use ${BIT_FN[x[0]]}(a, b) da biblioteca bit.` });
  }

  // Lua 5.4 local attributes
  for (const x of m.matchAll(/<\s*(const|close)\s*>/g)) {
    const before = m.slice(Math.max(0, x.index! - 80), x.index!);
    if (!/\blocal\s+[\w\s,<>]*$/.test(before)) continue;
    out.push({ from: x.index!, to: x.index! + x[0].length, message: `Atributo <${x[1]}> é do Lua 5.4: o LuaJIT não compila. Remova o atributo.`, fix: { title: `Remover <${x[1]}>`, from: x.index!, to: x.index! + x[0].length, insert: '' } });
  }

  // 5.3+ library functions
  for (const x of m.matchAll(/\b(string|math)\s*\.\s*([A-Za-z_]\w*)\b/g)) {
    const key = `${x[1]}.${x[2]}`;
    if (!LIB[key]) continue;
    const prev = m[x.index! - 1];
    if (prev === '.' || prev === ':') continue;
    out.push({ from: x.index!, to: x.index! + x[0].length, message: LIB[key] });
  }

  // utf8 is a module in LÖVE: it must be required
  if (!/\butf8\s*=\s*require\s*\(?\s*["']utf8["']/.test(text)) {
    let first = true;
    for (const x of m.matchAll(/(?<![.:\w])utf8\s*[.:]/g)) {
      out.push({ from: x.index!, to: x.index! + 4, message: 'No LÖVE (LuaJIT) "utf8" não é global: adicione local utf8 = require("utf8") no topo do arquivo.', fix: first ? { title: 'Adicionar local utf8 = require("utf8")', from: 0, to: 0, insert: 'local utf8 = require("utf8")\n' } : undefined });
      first = false;
    }
  }

  return out.sort((a, b) => a.from - b.from);
}

/** first issue as "path:line: message" (for the web runtime, which refuses the chunk) */
export function luajitCheck(path: string, text: string): string | null {
  const issues = luajitIssues(text);
  if (!issues.length) return null;
  const i = issues[0];
  let line = 1;
  for (let k = 0; k < i.from; k++) if (text.charCodeAt(k) === 10) line++;
  const more = issues.length > 1 ? ` (+${issues.length - 1} outro${issues.length > 2 ? 's' : ''} problema${issues.length > 2 ? 's' : ''} de compatibilidade)` : '';
  return `${path}:${line}: [LuaJIT] ${i.message}${more}`;
}
