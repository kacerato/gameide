/**
 * Compatibilidade com Lua 5.1 (o Solar2D real usa Lua 5.1; o preview web roda Lua 5.4).
 * Aponta construções que o motor real recusa ao compilar (ou interpreta de outro jeito):
 * `//`, operadores bit a bit, `goto`/rótulos, atributos `<const>`/`<close>`, hex acima de 2^53,
 * hex com expoente, escapes `\x`, `\z`, `\u{}`.
 * Usado pelo lint (como erro) e pelo runtime web (o chunk é recusado antes de carregar).
 */
export interface Lua51Issue { from: number; to: number; line: number; col: number; message: string; kind: string }

/** text with strings and comments replaced by spaces (newlines kept), plus issues found inside strings */
function scan(src: string): { code: string; strIssues: Lua51Issue[] } {
  const out = src.split('');
  const strIssues: Lua51Issue[] = [];
  const blank = (a: number, b: number) => { for (let i = a; i < b; i++) if (out[i] !== '\n' && out[i] !== '\r') out[i] = ' '; };
  const longOpen = (i: number): number => { // "[" "="* "[" → level, or -1
    if (src[i] !== '[') return -1;
    let j = i + 1, lvl = 0;
    while (src[j] === '=') { j++; lvl++; }
    return src[j] === '[' ? lvl : -1;
  };
  const longEnd = (i: number, lvl: number): number => {
    const close = ']' + '='.repeat(lvl) + ']';
    const k = src.indexOf(close, i);
    return k < 0 ? src.length : k + close.length;
  };
  let i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    if (c === '-' && src[i + 1] === '-') {
      const lvl = longOpen(i + 2);
      const end = lvl >= 0 ? longEnd(i + 4 + lvl, lvl) : (() => { const k = src.indexOf('\n', i); return k < 0 ? n : k; })();
      blank(i, end); i = end; continue;
    }
    if (c === '[') {
      const lvl = longOpen(i);
      if (lvl >= 0) { const end = longEnd(i + 2 + lvl, lvl); blank(i, end); i = end; continue; }
    }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < n && src[j] !== c && src[j] !== '\n') {
        if (src[j] === '\\') {
          const e = src[j + 1];
          if (e === 'x' || e === 'z' || (e === 'u' && src[j + 2] === '{')) {
            const len = e === 'x' ? 4 : e === 'z' ? 2 : Math.max(3, src.indexOf('}', j) + 1 - j);
            strIssues.push(mk(j, j + len, 'escape', e === 'x' ? 'O escape "\\x" (hexadecimal) não existe no Lua 5.1 do Solar2D: lá ele vira só a letra "x". Use o código decimal, como "\\65".'
              : e === 'z' ? 'O escape "\\z" não existe no Lua 5.1 do Solar2D.' : 'O escape "\\u{...}" (UTF-8) não existe no Lua 5.1 do Solar2D. Escreva o caractere direto no texto (o arquivo já é UTF-8).'));
          }
          j += 2; continue;
        }
        j++;
      }
      blank(i, Math.min(n, j + 1)); i = j + 1; continue;
    }
    i++;
  }
  return { code: out.join(''), strIssues };
}

function mk(from: number, to: number, kind: string, message: string): Lua51Issue {
  return { from, to, kind, message, line: 0, col: 0 };
}

const RULES: [RegExp, string, string][] = [
  [/\/\//g, 'idiv', 'O operador "//" (divisão inteira) não existe no Lua 5.1 do Solar2D: o build real falha com "unexpected symbol". Use math.floor(a / b).'],
  [/<<|>>/g, 'bitwise', 'Operadores de deslocamento "<<" e ">>" não existem no Lua 5.1 do Solar2D. Use o plugin "bit" (bit.lshift / bit.rshift) ou multiplicação/divisão por potências de 2.'],
  [/&|\|/g, 'bitwise', 'Operadores bit a bit "&" e "|" não existem no Lua 5.1 do Solar2D. Use o plugin "bit" (bit.band / bit.bor).'],
  [/~(?!=)/g, 'bitwise', 'O operador "~" (xor/not bit a bit) não existe no Lua 5.1 do Solar2D; lá só existe "~=" (diferente). Use o plugin "bit" (bit.bxor / bit.bnot).'],
  [/::\s*[A-Za-z_]\w*\s*::/g, 'goto', 'Rótulos "::nome::" não existem no Lua 5.1 do Solar2D (só a partir do 5.2).'],
  [/\bgoto\s+[A-Za-z_]\w*/g, 'goto', '"goto" não existe no Lua 5.1 do Solar2D (só a partir do 5.2). Reorganize o laço com if/break ou uma função.'],
  [/<\s*(?:const|close)\s*>/g, 'attrib', 'Atributos "<const>" e "<close>" são do Lua 5.4: o Lua 5.1 do Solar2D recusa.'],
];

/** issues in a Lua source, sorted by position, with 1-based line/column */
export function lua51Issues(src: string): Lua51Issue[] {
  const { code, strIssues } = scan(src);
  const out: Lua51Issue[] = [...strIssues];
  for (const [re, kind, msg] of RULES) {
    for (const m of code.matchAll(re)) {
      if (kind === 'attrib' && !/\blocal\b[^\n=]*$/.test(code.slice(Math.max(0, m.index! - 200), m.index!))) continue;
      out.push(mk(m.index!, m.index! + m[0].length, kind, msg));
    }
  }
  for (const m of code.matchAll(/(?<![\w.])0[xX]([0-9a-fA-F]*)(\.[0-9a-fA-F]*)?([pP][+-]?\d+)?/g)) {
    if (m[2] || m[3]) { out.push(mk(m.index!, m.index! + m[0].length, 'hex', 'Hexadecimal com ponto ou expoente "p" não existe no Lua 5.1 do Solar2D.')); continue; }
    if (m[1] && BigInt('0x' + m[1]) > 2n ** 53n) {
      out.push(mk(m.index!, m.index! + m[0].length, 'hex', 'Inteiro hexadecimal acima de 2^53: no Lua 5.1 do Solar2D todo número é double e perde precisão (em alguns aparelhos o valor é cortado em 0xFFFFFFFF).'));
    }
  }
  out.sort((a, b) => a.from - b.from);
  // linha/coluna
  let line = 1, lineStart = 0, k = 0;
  for (const it of out) {
    for (; k < it.from; k++) if (src[k] === '\n') { line++; lineStart = k + 1; }
    it.line = line; it.col = it.from - lineStart + 1;
  }
  return out;
}

/**
 * Chunk Lua que só dispara o erro de compatibilidade: o preview recusa o arquivo como o build real
 * recusaria, com arquivo e linha da primeira construção incompatível.
 */
export function lua51Stub(path: string, issues: Lua51Issue[]): string {
  const first = issues[0];
  const more = issues.length > 1 ? ` (+${issues.length - 1} outro(s) neste arquivo)` : '';
  const msg = `${path}:${first.line}: incompatível com o Solar2D real (Lua 5.1): ${first.message}${more}`;
  return `error(${JSON.stringify(msg).replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))}, 0)\n`;
}
