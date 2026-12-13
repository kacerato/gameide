import { project } from '../core/project';
import { registry } from '../core/registry';
import type {
  ApiDoc, CompletionContext, CompletionItem, Diagnostic, DocContext, DocumentSymbol, LanguageService, ProjectContext, SignatureHelp, WorkspaceEdit,
} from '../core/types';
import { chainAt, identifiers, lineCol, maskCLike, maskLua, offsetOf, wordOccurrences } from './text-utils';

/* =============================================================== API docs */
/**
 * Framework-agnostic service: turns the active framework's ApiDoc list into
 * completion (with dotted chains), hover and signature help. Frameworks only
 * need to ship docs to get IntelliSense.
 */
function apiDocsService(language: string): LanguageService {
  return {
    id: `core.apidocs.${language}`,
    language,
    async complete(ctx) {
      const fw = project.manifest?.framework;
      if (!fw || registry.frameworks.get(fw)?.language !== language) return [];
      const docs = await registry.getDocs(fw);
      const chain = ctx.chain.replace(/:/g, '.');
      const out: CompletionItem[] = [];
      const seen = new Set<string>();
      const knownPrefix = !!chain && docs.some((d) => d.name.replace(/:/g, '.').startsWith(chain));
      for (const d of docs) {
        const name = d.name.replace(/:/g, '.');
        if (chain) {
          if (!name.startsWith(chain)) {
            // unknown receiver ("player.img:"): offer instance methods of every documented type
            if (knownPrefix || d.kind !== 'method') continue;
            const short = name.slice(name.lastIndexOf('.') + 1);
            if (seen.has('m:' + short)) continue;
            seen.add('m:' + short);
            out.push({ label: short, kind: 'method', detail: d.signature ?? d.name, documentation: d.description, boost: -10 });
            continue;
          }
          const rest = name.slice(chain.length);
          const seg = rest.split('.')[0];
          if (!seg || seen.has(seg)) continue;
          seen.add(seg);
          const isLeaf = rest === seg;
          out.push({
            label: seg,
            kind: isLeaf ? d.kind : 'module',
            detail: isLeaf ? d.signature ?? d.name : chain + seg,
            documentation: isLeaf ? d.description : undefined,
            boost: isLeaf ? 5 : 3,
          });
        } else {
          const top = name.split('.')[0];
          if (seen.has(top) || !top.toLowerCase().startsWith(ctx.word.toLowerCase())) continue;
          seen.add(top);
          const isLeaf = top === name;
          out.push({ label: top, kind: isLeaf ? d.kind : 'module', detail: isLeaf ? d.signature : 'módulo', documentation: isLeaf ? d.description : undefined, boost: 4 });
        }
      }
      const ext = registry.frameworks.get(fw);
      if (!chain) for (const s of ext?.snippets ?? []) out.push({ label: s.prefix, kind: 'snippet', detail: s.label, documentation: s.description, insertText: s.body, boost: 2 });
      return out;
    },
    async hover(ctx) {
      const fw = project.manifest?.framework;
      if (!fw) return null;
      const { chain } = chainAt(ctx.text, ctx.offset);
      if (!chain) return null;
      const name = chain.replace(/:/g, '.');
      const docs = await registry.getDocs(fw);
      return docs.find((d) => d.name.replace(/:/g, '.') === name)
        ?? docs.find((d) => d.kind === 'method' && d.name.replace(/:/g, '.').endsWith('.' + name.split('.').pop()) && name.includes('.'))
        ?? null;
    },
    signatureHelp(ctx) {
      const fw = project.manifest?.framework;
      if (!fw) return null;
      // walk back to the unmatched '('
      let depth = 0, i = ctx.offset - 1, commas = 0;
      for (; i >= 0; i--) {
        const c = ctx.text[i];
        if (c === ')') depth++;
        else if (c === '(') { if (depth === 0) break; depth--; }
        else if (c === ',' && depth === 0) commas++;
        else if (c === '\n' && ctx.offset - i > 400) return null;
      }
      if (i < 0) return null;
      const { chain } = chainAt(ctx.text, i);
      if (!chain) return null;
      const cached = docCache.get(fw);
      const d = cached?.find((x) => x.name.replace(/:/g, '.') === chain.replace(/:/g, '.'))
        ?? cached?.find((x) => x.kind === 'method' && x.name.split(/[.:]/).pop() === chain.split(/[.:]/).pop());
      if (!d) return null;
      return { label: d.signature ?? d.name, params: (d.params ?? []).map((p) => `${p.name}: ${p.type}`), activeParam: commas, doc: d.description } satisfies SignatureHelp;
    },
  };
}
// sync cache for signature help (filled on project open)
const docCache = new Map<string, ApiDoc[]>();
export async function warmDocs(fw: string) { docCache.set(fw, await registry.getDocs(fw)); }

/* ==================================================================== Lua */

const LUA_KEYWORDS = ['and', 'break', 'do', 'else', 'elseif', 'end', 'false', 'for', 'function', 'goto', 'if', 'in', 'local', 'nil', 'not', 'or', 'repeat', 'return', 'then', 'true', 'until', 'while'];
const LUA_GLOBALS = ['print', 'pairs', 'ipairs', 'next', 'type', 'tostring', 'tonumber', 'require', 'pcall', 'xpcall', 'error', 'assert', 'select', 'setmetatable', 'getmetatable', 'rawget', 'rawset', 'rawequal', 'unpack', 'math', 'string', 'table', 'os', 'io', 'coroutine', 'debug', 'collectgarbage', 'self', '_G'];
const LUA_LIBS: Record<string, string[]> = {
  math: ['abs', 'ceil', 'floor', 'sqrt', 'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2', 'exp', 'log', 'pow', 'min', 'max', 'random', 'randomseed', 'huge', 'pi', 'fmod', 'modf', 'deg', 'rad'],
  string: ['format', 'sub', 'gsub', 'find', 'match', 'gmatch', 'len', 'lower', 'upper', 'rep', 'reverse', 'byte', 'char'],
  table: ['insert', 'remove', 'sort', 'concat', 'unpack', 'pack'],
  os: ['time', 'clock', 'date', 'getenv'],
  coroutine: ['create', 'resume', 'yield', 'status', 'wrap', 'running'],
};
const LUA_SNIPPETS: CompletionItem[] = [
  { label: 'function', kind: 'snippet', detail: 'function name(...) end', insertText: 'function ${1:name}(${2})\n\t${3}\nend' },
  { label: 'local function', kind: 'snippet', detail: 'local function', insertText: 'local function ${1:name}(${2})\n\t${3}\nend' },
  { label: 'if', kind: 'snippet', detail: 'if ... then end', insertText: 'if ${1:cond} then\n\t${2}\nend' },
  { label: 'for i', kind: 'snippet', detail: 'numeric for', insertText: 'for ${1:i} = ${2:1}, ${3:n} do\n\t${4}\nend' },
  { label: 'for pairs', kind: 'snippet', detail: 'for k, v in pairs', insertText: 'for ${1:k}, ${2:v} in pairs(${3:t}) do\n\t${4}\nend' },
  { label: 'for ipairs', kind: 'snippet', detail: 'for i, v in ipairs', insertText: 'for ${1:i}, ${2:v} in ipairs(${3:t}) do\n\t${4}\nend' },
  { label: 'while', kind: 'snippet', detail: 'while loop', insertText: 'while ${1:cond} do\n\t${2}\nend' },
  { label: 'class', kind: 'snippet', detail: 'metatable class', insertText: 'local ${1:Class} = {}\n${1}.__index = ${1}\n\nfunction ${1}.new(${2})\n\tlocal self = setmetatable({}, ${1})\n\t${3}\n\treturn self\nend\n\nreturn ${1}' },
];

export function luaSymbols(text: string): DocumentSymbol[] {
  const m = maskLua(text);
  const out: DocumentSymbol[] = [];
  const re = /(?:^|[^\w.])(local\s+)?function\s+([A-Za-z_][\w.:]*)\s*\(([^)]*)\)|(?:^|\n)\s*(local\s+)?([A-Za-z_][\w.]*)\s*=\s*function\s*\(([^)]*)\)|(?:^|\n)(local\s+)?([A-Za-z_]\w*)\s*=\s*(\{|setmetatable|class)/g;
  let x: RegExpExecArray | null;
  while ((x = re.exec(m))) {
    const name = x[2] ?? x[5] ?? x[8];
    const params = x[3] ?? x[6];
    const from = x.index + x[0].indexOf(name);
    const isTable = !!x[9];
    out.push({ name, kind: isTable ? 'class' : name.includes(':') ? 'method' : 'function', from, to: from + name.length, detail: isTable ? 'table' : `(${(params ?? '').trim()})` });
  }
  return out;
}

/** naive re-indenter for Lua: keeps tokens, fixes indentation, trims trailing spaces */
export function formatLua(text: string, tab: string): string {
  const masked = maskLua(text).split('\n');
  const lines = text.split('\n');
  let level = 0;
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const code = masked[i].trim();
    const raw = lines[i].trim();
    if (!raw) { out.push(''); continue; }
    const opens = (code.match(/\b(function|do|then|repeat)\b|\{|\(/g) ?? []).length;
    const closes = (code.match(/\b(end|until)\b|\}|\)/g) ?? []).length;
    const dedentFirst = /^(end|else|elseif|until|\}|\))/.test(code);
    const elseLike = /^(else|elseif)\b/.test(code);
    let indent = level - (dedentFirst ? 1 : 0);
    if (indent < 0) indent = 0;
    out.push(tab.repeat(indent) + raw);
    // 'elseif x then' opens one and closes the previous branch: net 0
    level += opens - closes - (elseLike && /\bthen\b/.test(code) ? 1 : 0) + (elseLike && !/\bthen\b/.test(code) ? 0 : 0);
    if (code.startsWith('else') && !code.startsWith('elseif')) level += 0;
    if (level < 0) level = 0;
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n');
}

let luaCheck: ((code: string, name: string) => Promise<string | null>) | null = null;
async function luaSyntax(code: string, name: string): Promise<string | null> {
  if (!luaCheck) {
    const [{ LuaFactory }, { default: wasmUrl }] = await Promise.all([import('wasmoon'), import('wasmoon/dist/glue.wasm?url')]);
    const factory = new LuaFactory(wasmUrl);
    const engine = await factory.createEngine(); // base lib needed for load()
    luaCheck = async (src, chunk) => {
      engine.global.set('__src', src);
      engine.global.set('__name', '@' + chunk);
      const res = await engine.doString('local f, err = load(__src, __name) return err');
      return (res as string | null) ?? null;
    };
  }
  return luaCheck(code, name);
}

async function projectSymbols(proj: ProjectContext | null, ext: string, extract: (f: string, t: string) => DocumentSymbol[]) {
  if (!proj) return [];
  const out: { file: string; sym: DocumentSymbol }[] = [];
  for (const f of await proj.listFiles()) {
    if (!f.endsWith(ext)) continue;
    try { for (const s of extract(f, await proj.readText(f))) out.push({ file: f, sym: s }); } catch { /* ignore */ }
  }
  return out;
}

async function renameInProject(ctx: DocContext, newName: string, ext: string, mask: (t: string) => string): Promise<WorkspaceEdit | null> {
  const { chain, from, to } = chainAt(ctx.text, ctx.offset);
  const name = chain.split(/[.:]/).pop();
  if (!name || !/^[A-Za-z_]\w*$/.test(newName)) return null;
  const changes: WorkspaceEdit['changes'] = {};
  const isLocal = new RegExp(`\\blocal\\s+(function\\s+)?${name}\\b`).test(mask(ctx.text));
  const files = isLocal || !ctx.project ? [ctx.file] : (await ctx.project.listFiles()).filter((f) => f.endsWith(ext));
  for (const f of files) {
    const text = f === ctx.file ? ctx.text : await ctx.project!.readText(f);
    const occ = wordOccurrences(mask(text), name);
    if (occ.length) changes[f] = occ.map((o) => ({ from: o, to: o + name.length, insert: newName }));
  }
  void from; void to;
  return { changes };
}

function luaService(): LanguageService {
  return {
    id: 'core.lua',
    language: 'lua',
    async complete(ctx) {
      const out: CompletionItem[] = [];
      const lib = ctx.chain.replace(/[.:]$/, '');
      if (ctx.chain) {
        for (const f of LUA_LIBS[lib] ?? []) out.push({ label: f, kind: 'function', detail: `${lib}.${f}` });
        // fields used on the same receiver elsewhere in the file: self.speed, player.x
        const re = new RegExp(`(?<![\\w])${lib.replace(/\./g, '\\.')}[.:]([A-Za-z_]\\w*)`, 'g');
        for (const m of maskLua(ctx.text).matchAll(re)) if (m[1] !== ctx.word) out.push({ label: m[1], kind: 'field', boost: 1 });
        return out;
      }
      for (const k of LUA_KEYWORDS) out.push({ label: k, kind: 'keyword', boost: -5 });
      for (const g of LUA_GLOBALS) out.push({ label: g, kind: LUA_LIBS[g] ? 'module' : 'function', boost: -2 });
      out.push(...LUA_SNIPPETS);
      const masked = maskLua(ctx.text);
      for (const id of identifiers(masked)) if (id !== ctx.word) out.push({ label: id, kind: 'variable', boost: -1 });
      for (const s of luaSymbols(ctx.text)) out.push({ label: s.name.split(/[.:]/).pop()!, kind: s.kind, detail: s.detail, boost: 1 });
      for (const { file, sym } of await projectSymbols(ctx.project, '.lua', (_f, t) => luaSymbols(t))) {
        if (file !== ctx.file) out.push({ label: sym.name, kind: sym.kind, detail: `${file}`, boost: 0 });
      }
      return out;
    },
    async diagnose(file, text) {
      const out: Diagnostic[] = [];
      try {
        const err = await luaSyntax(text, file);
        if (err) {
          const m = /:(\d+):\s*(.*)$/.exec(err);
          const line = m ? +m[1] : 1;
          const from = offsetOf(text, line);
          const end = text.indexOf('\n', from);
          out.push({ file, from, to: end < 0 ? text.length : end, severity: 'error', message: m ? m[2] : err, source: 'lua' });
        }
      } catch (e) { console.warn('lua syntax check unavailable', e); }
      // lint: global assignment inside functions (common typo source)
      const masked = maskLua(text);
      // brace depth at each offset: `width = 320` inside a table constructor is a field, not a global
      const depthAt = (pos: number) => { let d = 0; for (let i = 0; i < pos; i++) { const c = masked.charCodeAt(i); if (c === 123) d++; else if (c === 125) d--; } return d; };
      for (const m of masked.matchAll(/^(\s+)([a-z_]\w*)\s*=[^=]/gm)) {
        const name = m[2];
        if (depthAt(m.index!) > 0) continue;
        if (new RegExp(`\\blocal\\s+[^\\n]*\\b${name}\\b|\\bfunction\\b[^\\n]*\\b${name}\\b|\\bfor\\s+[^\\n]*\\b${name}\\b`).test(masked)) continue;
        const from = m.index! + m[1].length;
        out.push({ file, from, to: from + name.length, severity: 'hint', message: `'${name}' é global. Use 'local ${name}' se não for intencional.`, source: 'lint', fixes: [{ title: `Tornar '${name}' local`, edits: [{ from, to: from, insert: 'local ' }] }] });
      }
      return out;
    },
    format(text, o) { return formatLua(text, o.useTabs ? '\t' : ' '.repeat(o.tabSize)); },
    symbols(_f, text) { return luaSymbols(text); },
    async definition(ctx) {
      const { chain } = chainAt(ctx.text, ctx.offset);
      if (!chain) return null;
      const name = chain.split(/[.:]/).pop()!;
      const local = luaSymbols(ctx.text).find((s) => s.name === chain || s.name.split(/[.:]/).pop() === name);
      if (local) return { file: ctx.file, offset: local.from };
      const m = new RegExp(`\\blocal\\s+${name}\\b`).exec(maskLua(ctx.text));
      if (m) return { file: ctx.file, offset: m.index + 6 };
      for (const { file, sym } of await projectSymbols(ctx.project, '.lua', (_f, t) => luaSymbols(t))) {
        if (sym.name === chain || sym.name.split(/[.:]/).pop() === name) return { file, offset: sym.from };
      }
      // require("module") -> open module file
      const req = /require\s*\(?\s*["']([\w./]+)["']/.exec(ctx.text.slice(Math.max(0, ctx.offset - 60), ctx.offset + 60));
      if (req && ctx.project) {
        const p = req[1].replace(/\./g, '/');
        const files = await ctx.project.listFiles();
        const hit = files.find((f) => f === p + '.lua' || f === p + '/init.lua');
        if (hit) return { file: hit, offset: 0 };
      }
      return null;
    },
    async references(ctx) {
      const { chain } = chainAt(ctx.text, ctx.offset);
      const name = chain.split(/[.:]/).pop();
      if (!name || !ctx.project) return [];
      const out = [];
      for (const f of (await ctx.project.listFiles()).filter((x) => x.endsWith('.lua'))) {
        const t = f === ctx.file ? ctx.text : await ctx.project.readText(f);
        for (const o of wordOccurrences(maskLua(t), name)) out.push({ file: f, from: o, to: o + name.length });
      }
      return out;
    },
    rename: (ctx, n) => renameInProject(ctx, n, '.lua', maskLua),
    codeActions(ctx) {
      const sel = ctx.text.slice(ctx.selFrom, ctx.selTo);
      if (!sel.trim()) return [];
      return [{
        title: 'Extrair para função local',
        async run() {
          const lineStart = ctx.text.lastIndexOf('\n', ctx.selFrom - 1) + 1;
          // insert before the enclosing top-level function
          const before = ctx.text.slice(0, lineStart);
          const top = Math.max(0, before.search(/\n(?=(local\s+)?function\b)[^\n]*$/m));
          const fn = `local function extracted()\n${sel.split('\n').map((l) => '  ' + l.trim()).join('\n')}\nend\n\n`;
          return { changes: { [ctx.file]: [{ from: top === 0 ? 0 : top + 1, to: top === 0 ? 0 : top + 1, insert: fn }, { from: ctx.selFrom, to: ctx.selTo, insert: 'extracted()' }] } };
        },
      }, {
        title: 'Extrair para variável local',
        async run() {
          const lineStart = ctx.text.lastIndexOf('\n', ctx.selFrom - 1) + 1;
          const indent = /^\s*/.exec(ctx.text.slice(lineStart))![0];
          return { changes: { [ctx.file]: [{ from: lineStart, to: lineStart, insert: `${indent}local value = ${sel.trim()}\n` }, { from: ctx.selFrom, to: ctx.selTo, insert: 'value' }] } };
        },
      }];
    },
  };
}

/* ===================================================================== C# */

const CS_KEYWORDS = 'abstract as base bool break byte case catch char checked class const continue decimal default delegate do double else enum event explicit extern false finally fixed float for foreach goto if implicit in int interface internal is lock long namespace new null object operator out override params private protected public readonly ref return sbyte sealed short sizeof stackalloc static string struct switch this throw true try typeof uint ulong unchecked unsafe ushort using var virtual void volatile while async await get set value yield record init'.split(' ');

export function csSymbols(text: string): DocumentSymbol[] {
  const m = maskCLike(text);
  const out: DocumentSymbol[] = [];
  const add = (re: RegExp, kind: DocumentSymbol['kind'], gi: number, det?: (x: RegExpExecArray) => string) => {
    let x: RegExpExecArray | null;
    while ((x = re.exec(m))) { const from = x.index + x[0].lastIndexOf(x[gi]); out.push({ name: x[gi], kind, from, to: from + x[gi].length, detail: det?.(x) }); }
  };
  add(/\b(class|struct|interface|enum|record)\s+([A-Za-z_]\w*)/g, 'class', 2, (x) => x[1]);
  add(/\b(?:public|private|protected|internal|static|override|virtual|abstract|async|\s)+\s*[\w<>\[\],.?]+\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*(?:\{|=>|where)/g, 'method', 1, (x) => `(${x[2].trim()})`);
  add(/\b(?:public|private|protected|internal)\s+(?:static\s+|readonly\s+|const\s+)*[\w<>\[\],.?]+\s+([A-Za-z_]\w*)\s*(?:=|;|\{\s*get)/g, 'field', 1);
  return out.sort((a, b) => a.from - b.from);
}

export function formatCLike(text: string, tab: string): string {
  const masked = maskCLike(text).split('\n');
  const lines = text.split('\n');
  let level = 0;
  return lines.map((l, i) => {
    const code = masked[i].trim();
    const raw = l.trim();
    if (!raw) return '';
    const leadingClose = /^[}\])]/.test(code) ? 1 : 0;
    const ind = Math.max(0, level - leadingClose);
    level += (code.match(/[{(\[]/g) ?? []).length - (code.match(/[})\]]/g) ?? []).length;
    if (level < 0) level = 0;
    return tab.repeat(ind) + raw;
  }).join('\n').replace(/\n{3,}/g, '\n\n');
}

function bracketDiagnostics(file: string, text: string, masked: string): Diagnostic[] {
  const stack: { c: string; i: number }[] = [];
  const pairs: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
  for (let i = 0; i < masked.length; i++) {
    const c = masked[i];
    if (c === '(' || c === '[' || c === '{') stack.push({ c, i });
    else if (c in pairs) {
      const top = stack.pop();
      if (!top || top.c !== pairs[c]) return [{ file, from: i, to: i + 1, severity: 'error', message: `'${c}' sem abertura correspondente`, source: 'syntax' }];
    }
  }
  if (stack.length) { const t = stack[stack.length - 1]; return [{ file, from: t.i, to: t.i + 1, severity: 'error', message: `'${t.c}' não foi fechado`, source: 'syntax' }]; }
  return [];
}

function csharpService(): LanguageService {
  return {
    id: 'core.csharp',
    language: 'csharp',
    async complete(ctx) {
      const out: CompletionItem[] = [];
      if (ctx.chain) {
        const recv = ctx.chain.replace(/[.:]$/, '').split('.').pop()!;
        const re = new RegExp(`\\b${recv}\\.([A-Za-z_]\\w*)`, 'g');
        for (const m of maskCLike(ctx.text).matchAll(re)) if (m[1] !== ctx.word) out.push({ label: m[1], kind: 'field', boost: 1 });
        return out;
      }
      for (const k of CS_KEYWORDS) out.push({ label: k, kind: 'keyword', boost: -5 });
      for (const id of identifiers(maskCLike(ctx.text))) if (id !== ctx.word) out.push({ label: id, kind: 'variable', boost: -1 });
      for (const s of csSymbols(ctx.text)) out.push({ label: s.name, kind: s.kind, detail: s.detail, boost: 1 });
      for (const { file, sym } of await projectSymbols(ctx.project, '.cs', (_f, t) => csSymbols(t))) if (file !== ctx.file) out.push({ label: sym.name, kind: sym.kind, detail: file });
      out.push(
        { label: 'prop', kind: 'snippet', detail: 'auto property', insertText: 'public ${1:int} ${2:Name} { get; set; }' },
        { label: 'for', kind: 'snippet', detail: 'for loop', insertText: 'for (int ${1:i} = 0; ${1} < ${2:count}; ${1}++)\n{\n\t${3}\n}' },
        { label: 'foreach', kind: 'snippet', detail: 'foreach loop', insertText: 'foreach (var ${1:item} in ${2:items})\n{\n\t${3}\n}' },
        { label: 'if', kind: 'snippet', detail: 'if', insertText: 'if (${1:cond})\n{\n\t${2}\n}' },
        { label: 'class', kind: 'snippet', detail: 'class', insertText: 'public class ${1:Name}\n{\n\t${2}\n}' },
      );
      return out;
    },
    diagnose(file, text) {
      const masked = maskCLike(text);
      const out = bracketDiagnostics(file, text, masked);
      // missing semicolon heuristic: statement-looking line ending with ) or identifier/number
      masked.split('\n').forEach((l, i) => {
        const t = l.trim();
        if (/^(var|int|float|double|bool|string|return|[A-Za-z_][\w.<>\[\]]*\s*(=|\+=|-=|\*=|\/=|\+\+|--))/.test(t) && /[\w)\]"']$/.test(t) && !/^(if|for|foreach|while|switch|else|using|namespace|class|public|private|protected|internal|static)\b/.test(t) && !/=>\s*$/.test(t)) {
          const from = offsetOf(text, i + 1) + l.length;
          out.push({ file, from: from - 1, to: from, severity: 'warning', message: "';' esperado", source: 'syntax', fixes: [{ title: "Inserir ';'", edits: [{ from, to: from, insert: ';' }] }] });
        }
      });
      return out;
    },
    format(text, o) { return formatCLike(text, o.useTabs ? '\t' : ' '.repeat(o.tabSize)); },
    symbols(_f, text) { return csSymbols(text); },
    async definition(ctx) {
      const { chain } = chainAt(ctx.text, ctx.offset);
      const name = chain.split('.').pop();
      if (!name) return null;
      const here = csSymbols(ctx.text).find((s) => s.name === name);
      if (here) return { file: ctx.file, offset: here.from };
      const decl = new RegExp(`[\\w<>\\[\\]]+\\s+${name}\\s*[=;,)]`).exec(maskCLike(ctx.text));
      if (decl) return { file: ctx.file, offset: decl.index + decl[0].indexOf(name) };
      for (const { file, sym } of await projectSymbols(ctx.project, '.cs', (_f, t) => csSymbols(t))) if (sym.name === name) return { file, offset: sym.from };
      return null;
    },
    rename: (ctx, n) => renameInProject(ctx, n, '.cs', maskCLike),
  };
}

/* =================================================================== GLSL */
const GLSL_WORDS = 'attribute const uniform varying in out inout layout centroid flat smooth break continue do for while switch case default if else discard return precision highp mediump lowp void bool int uint float vec2 vec3 vec4 bvec2 bvec3 bvec4 ivec2 ivec3 ivec4 mat2 mat3 mat4 sampler2D samplerCube struct texture2D texture radians degrees sin cos tan asin acos atan pow exp log exp2 log2 sqrt inversesqrt abs sign floor ceil fract mod min max clamp mix step smoothstep length distance dot cross normalize reflect refract gl_FragColor gl_Position gl_FragCoord Image extern number Texel love_ScreenSize effect position'.split(' ');
function glslService(): LanguageService {
  return {
    id: 'core.glsl', language: 'glsl',
    complete: (ctx) => (ctx.chain ? ['x', 'y', 'z', 'w', 'r', 'g', 'b', 'a', 'xy', 'rgb', 'xyz'].map((l) => ({ label: l, kind: 'field' as const })) : GLSL_WORDS.map((w) => ({ label: w, kind: 'keyword' as const }))),
    diagnose: (file, text) => bracketDiagnostics(file, text, maskCLike(text)),
    format: (text, o) => formatCLike(text, o.useTabs ? '\t' : ' '.repeat(o.tabSize)),
    symbols: (_f, text) => { const out: DocumentSymbol[] = []; for (const m of maskCLike(text).matchAll(/\b[\w]+\s+([A-Za-z_]\w*)\s*\([^)]*\)\s*\{/g)) { const from = m.index! + m[0].indexOf(m[1]); out.push({ name: m[1], kind: 'function', from, to: from + m[1].length }); } return out; },
  };
}

function jsonService(): LanguageService {
  return {
    id: 'core.json', language: 'json',
    diagnose(file, text) {
      try { JSON.parse(text); return []; } catch (e: any) {
        const pos = /position (\d+)/.exec(e.message);
        const from = pos ? +pos[1] : 0;
        return [{ file, from, to: Math.min(text.length, from + 1), severity: 'error', message: e.message, source: 'json' }];
      }
    },
    format(text, o) { try { return JSON.stringify(JSON.parse(text), null, o.useTabs ? '\t' : o.tabSize); } catch { return text; } },
  };
}

export function registerCoreLanguageServices(): void {
  for (const s of [luaService(), csharpService(), glslService(), jsonService(), apiDocsService('lua'), apiDocsService('csharp'), apiDocsService('glsl')]) registry.addLanguageService(s);
}

/* ======================================================== merged facade */

export const langFacade = {
  services(language: string) { return registry.servicesFor(language, project.manifest?.framework ?? null); },

  async complete(language: string, ctx: CompletionContext): Promise<CompletionItem[]> {
    const lists = await Promise.all(this.services(language).map(async (s) => { try { return (await s.complete?.(ctx)) ?? []; } catch (e) { console.warn(s.id, e); return []; } }));
    const seen = new Map<string, CompletionItem>();
    for (const item of lists.flat()) {
      const prev = seen.get(item.label);
      if (!prev || (item.boost ?? 0) > (prev.boost ?? 0) || (!prev.documentation && item.documentation)) seen.set(item.label, { ...prev, ...item });
    }
    return [...seen.values()];
  },

  async hover(language: string, ctx: DocContext): Promise<ApiDoc | string | null> {
    for (const s of this.services(language)) { const h = await s.hover?.(ctx); if (h) return h; }
    return null;
  },

  signature(language: string, ctx: DocContext): SignatureHelp | null {
    for (const s of this.services(language)) { const h = s.signatureHelp?.(ctx); if (h) return h; }
    return null;
  },

  async diagnose(language: string, file: string, text: string): Promise<Diagnostic[]> {
    const proj = project.context();
    const all = await Promise.all(this.services(language).map(async (s) => { try { return (await s.diagnose?.(file, text, proj)) ?? []; } catch { return []; } }));
    return all.flat();
  },

  async format(language: string, text: string, opts: { tabSize: number; useTabs: boolean }): Promise<string | null> {
    // framework-specific formatter wins over the core one
    const list = this.services(language).sort((a, b) => (b.framework ? 1 : 0) - (a.framework ? 1 : 0));
    for (const s of list) if (s.format) return s.format(text, opts);
    return null;
  },

  symbols(language: string, file: string, text: string): DocumentSymbol[] {
    for (const s of this.services(language)) { const r = s.symbols?.(file, text); if (r?.length) return r; }
    return [];
  },

  async definition(language: string, ctx: DocContext) {
    const list = this.services(language).sort((a, b) => (b.framework ? 1 : 0) - (a.framework ? 1 : 0));
    for (const s of list) { const r = await s.definition?.(ctx); if (r) return r; }
    return null;
  },

  async references(language: string, ctx: DocContext) {
    for (const s of this.services(language)) { const r = await s.references?.(ctx); if (r?.length) return r; }
    return [];
  },

  async rename(language: string, ctx: DocContext, name: string) {
    for (const s of this.services(language)) { const r = await s.rename?.(ctx, name); if (r) return r; }
    return null;
  },

  codeActions(language: string, ctx: DocContext & { selFrom: number; selTo: number }) {
    return this.services(language).flatMap((s) => s.codeActions?.(ctx) ?? []);
  },

  lineCol,
};
