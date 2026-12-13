/**
 * Language service C# específico do MonoGame (soma-se ao serviço C# genérico do core):
 *  - completion pelo tipo declarado da variável (`SpriteBatch _spriteBatch;` → membros de SpriteBatch),
 *    inclusive cadeias (`gameTime.ElapsedGameTime.`), `var x = new T()`, `Content.Load<T>()`, foreach
 *    e classes do próprio projeto;
 *  - membros herdados de Game sem prefixo dentro de `class X : Game`;
 *  - snippets de override (Initialize/LoadContent/Update/Draw);
 *  - usings automáticos (diagnóstico + quick fix "Adicionar using ...");
 *  - diagnósticos: Draw fora de Begin/End, Begin duplo, Content.Load de asset ausente no Content.mgcb.
 */
import type { ApiDoc, CompletionItem, Diagnostic, DocContext, LanguageService, ProjectContext, SignatureHelp } from '../../core/types';
import { maskCLike } from '../../editor/text-utils';

type DocsModule = typeof import('./docs');
let docsMod: DocsModule | null = null;
let docsLoading: Promise<DocsModule> | null = null;
const loadDocs = () => (docsLoading ??= import('./docs').then((m) => (docsMod = m)));

/** tipos .NET/BCL comuns que não estão nos docs do MonoGame */
const BCL: Record<string, [string, string, string][]> = {
  List: [['Add', 'method', 'void Add(T item)'], ['AddRange', 'method', 'void AddRange(IEnumerable<T> items)'], ['Remove', 'method', 'bool Remove(T item)'], ['RemoveAt', 'method', 'void RemoveAt(int index)'], ['RemoveAll', 'method', 'int RemoveAll(Predicate<T> match)'], ['Insert', 'method', 'void Insert(int index, T item)'], ['Clear', 'method', 'void Clear()'], ['Contains', 'method', 'bool Contains(T item)'], ['IndexOf', 'method', 'int IndexOf(T item)'], ['Count', 'property', 'int Count { get; }'], ['Sort', 'method', 'void Sort()'], ['Find', 'method', 'T Find(Predicate<T> match)'], ['ForEach', 'method', 'void ForEach(Action<T> action)'], ['ToArray', 'method', 'T[] ToArray()']],
  Dictionary: [['Add', 'method', 'void Add(TKey key, TValue value)'], ['Remove', 'method', 'bool Remove(TKey key)'], ['ContainsKey', 'method', 'bool ContainsKey(TKey key)'], ['TryGetValue', 'method', 'bool TryGetValue(TKey key, out TValue value)'], ['Count', 'property', 'int Count { get; }'], ['Keys', 'property', 'KeyCollection Keys { get; }'], ['Values', 'property', 'ValueCollection Values { get; }'], ['Clear', 'method', 'void Clear()']],
  string: [['Length', 'property', 'int Length { get; }'], ['Substring', 'method', 'string Substring(int start, int length)'], ['Contains', 'method', 'bool Contains(string value)'], ['StartsWith', 'method', 'bool StartsWith(string value)'], ['EndsWith', 'method', 'bool EndsWith(string value)'], ['ToUpper', 'method', 'string ToUpper()'], ['ToLower', 'method', 'string ToLower()'], ['Trim', 'method', 'string Trim()'], ['Split', 'method', 'string[] Split(char separator)'], ['Replace', 'method', 'string Replace(string a, string b)'], ['IndexOf', 'method', 'int IndexOf(string value)']],
  Array: [['Length', 'property', 'int Length { get; }']],
  Random: [['Next', 'method', 'int Next(int min, int max)'], ['NextDouble', 'method', 'double NextDouble()'], ['NextSingle', 'method', 'float NextSingle()']],
  TimeSpan: [['TotalSeconds', 'property', 'double TotalSeconds { get; }'], ['TotalMilliseconds', 'property', 'double TotalMilliseconds { get; }'], ['Seconds', 'property', 'int Seconds { get; }'], ['Milliseconds', 'property', 'int Milliseconds { get; }']],
};
const BCL_NS: Record<string, string> = { List: 'System.Collections.Generic', Dictionary: 'System.Collections.Generic', HashSet: 'System.Collections.Generic', Random: 'System', TimeSpan: 'System', Math: 'System', MathF: 'System', StringBuilder: 'System.Text' };

/** propriedades/campos herdados de Game acessíveis sem prefixo */
const IMPLICIT: Record<string, string> = { Content: 'ContentManager', GraphicsDevice: 'GraphicsDevice', Window: 'GameWindow' };
/** tipos de elemento quando iteramos/indexamos */
const ELEMENT: Record<string, string> = { TouchCollection: 'TouchLocation' };

const IDENT = /[A-Za-z0-9_]/;

/** expressão receptora antes de `offset` (que aponta logo após o '.'): "Keyboard.GetState()", "_list[i]", "gameTime.ElapsedGameTime" */
export function receiverBefore(text: string, dotOffset: number): string {
  let i = dotOffset; // posição do '.'
  if (text[i] !== '.') return '';
  let start = i;
  let j = i - 1;
  for (;;) {
    while (j >= 0 && /\s/.test(text[j]) && text[j] !== '\n') j--;
    const c = text[j];
    if (c === ')' || c === ']' || c === '>') {
      const open = c === ')' ? '(' : c === ']' ? '[' : '<';
      let depth = 0;
      for (; j >= 0; j--) {
        if (text[j] === c) depth++;
        else if (text[j] === open && --depth === 0) break;
      }
      j--;
      continue;
    }
    if (j >= 0 && IDENT.test(c)) {
      while (j >= 0 && IDENT.test(text[j])) j--;
      start = j + 1;
      // generics: Load<Texture2D> — handled above; continue through dots
      let k = j;
      while (k >= 0 && /\s/.test(text[k]) && text[k] !== '\n') k--;
      if (text[k] === '.') { j = k - 1; continue; }
      break;
    }
    break;
  }
  return text.slice(start, i).replace(/\s+/g, '');
}

/** divide "a.b(x).c[0]" em segmentos top-level */
function segments(expr: string): string[] {
  const out: string[] = [];
  let depth = 0, cur = '';
  for (const ch of expr) {
    if ('([<'.includes(ch)) depth++;
    if (')]>'.includes(ch)) depth--;
    if (ch === '.' && depth === 0) { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out.filter(Boolean);
}

/** "List<Rectangle>" -> {base: 'List', args: ['Rectangle']} */
function parseType(t: string): { base: string; args: string[]; array: boolean } {
  t = t.trim().replace(/\?$/, '');
  const array = t.endsWith('[]');
  if (array) t = t.slice(0, -2);
  const m = /^([\w.]+)\s*(?:<(.*)>)?$/.exec(t);
  if (!m) return { base: t, args: [], array };
  const base = m[1].split('.').pop()!;
  return { base, args: m[2] ? splitTop(m[2]) : [], array };
}
function splitTop(s: string): string[] {
  const out: string[] = []; let depth = 0, cur = '';
  for (const ch of s) { if (ch === '<') depth++; if (ch === '>') depth--; if (ch === ',' && !depth) { out.push(cur.trim()); cur = ''; } else cur += ch; }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/** tipo de retorno/valor a partir da assinatura do doc: "static KeyboardState GetState()" -> KeyboardState */
function typeFromSignature(d: ApiDoc): string | null {
  const sig = d.signature ?? '';
  const member = d.name.split('.').pop()!;
  const re = new RegExp(`([\\w.<>\\[\\],?]+)\\s+${member}\\b`);
  const m = re.exec(sig.replace(/^(public|protected|private|static|override|const|\s)+/g, ''));
  if (!m) return null;
  const t = m[1];
  return ['void', 'static', 'const', 'override'].includes(t) ? null : t;
}

interface UserClass { name: string; base?: string; members: { name: string; kind: 'method' | 'field' | 'property'; type: string; detail: string }[] }

/** classes declaradas no texto, com membros de primeiro nível */
export function userClasses(text: string): UserClass[] {
  const m = maskCLike(text);
  const out: UserClass[] = [];
  for (const c of m.matchAll(/\b(?:class|struct|record)\s+([A-Za-z_]\w*)\s*(?::\s*([\w.<>, ]+))?\s*\{/g)) {
    const open = c.index! + c[0].length - 1;
    let depth = 0, end = m.length;
    for (let i = open; i < m.length; i++) { if (m[i] === '{') depth++; else if (m[i] === '}' && --depth === 0) { end = i; break; } }
    // corpo apenas no nível 1
    let body = '';
    depth = 0;
    for (let i = open + 1; i < end; i++) { const ch = m[i]; if (ch === '{') depth++; if (depth === 0) body += ch; else body += ch === '\n' ? '\n' : ' '; if (ch === '}') depth--; }
    const members: UserClass['members'] = [];
    for (const x of body.matchAll(/(?:^|[;}\n])\s*(?:\[[^\]]*\]\s*)?(?:(?:public|private|protected|internal|static|readonly|override|virtual|const|new|async)\s+)*([A-Za-z_][\w.<>,\[\]?]*)\s+([A-Za-z_]\w*)\s*(\(|=>|=|;|\{)/g)) {
      const [, type, name, tail] = x;
      if (['return', 'new', 'using', 'namespace', 'class', 'else'].includes(type)) continue;
      members.push({ name, type, kind: tail === '(' ? 'method' : tail === '{' || tail === '=>' ? 'property' : 'field', detail: `${type} ${name}${tail === '(' ? '()' : ''}` });
    }
    out.push({ name: c[1], base: c[2]?.split(',')[0].trim(), members });
  }
  return out;
}

class TypeResolver {
  private masked: string;
  constructor(private text: string, private classes: UserClass[], private docs: ApiDoc[]) { this.masked = maskCLike(text); }

  member(type: string, name: string): string | null {
    const { base, args, array } = parseType(type);
    if (array) return name === 'Length' ? 'int' : null;
    const d = this.docs.find((x) => x.name === `${base}.${name}`);
    if (d) return d.kind === 'class' ? base : typeFromSignature(d);
    const b = BCL[base]?.find((x) => x[0] === name);
    if (b) return b[2].replace(/\bT\b/g, args[0] ?? 'object').split(/\s+/).find((w) => !['static', 'void'].includes(w)) ?? null;
    const uc = this.classes.find((c) => c.name === base);
    if (uc) {
      const mm = uc.members.find((x) => x.name === name);
      if (mm) return mm.type;
      if (uc.base) return this.member(uc.base, name);
    }
    if (base === 'Game' || this.classes.find((c) => c.name === base)?.base === 'Game') return IMPLICIT[name] ?? null;
    return null;
  }

  element(type: string): string | null {
    const { base, args, array } = parseType(type);
    if (array) return type.trim().slice(0, -2);
    if (ELEMENT[base]) return ELEMENT[base];
    if (base === 'List' || base === 'HashSet' || base === 'IEnumerable' || base === 'Queue' || base === 'Stack') return args[0] ?? null;
    return null;
  }

  /** tipo de uma variável/campo pelo nome, olhando declarações antes do offset */
  variable(name: string, offset: number): string | null {
    const esc = name.replace(/[$]/g, '\\$');
    const before = this.masked.slice(0, offset);
    const cands: { at: number; type: string }[] = [];
    // Tipo nome [;=,)]
    for (const m of this.masked.matchAll(new RegExp(`(?:^|[\\s(,;{])([A-Za-z_][\\w.]*(?:<[^;=(){}]*?>)?\\??(?:\\[\\])?)\\s+${esc}\\s*(?=[;=,)]|\\bin\\b)`, 'g'))) {
      const t = m[1];
      if (['return', 'new', 'in', 'out', 'ref', 'else', 'case', 'is', 'as', 'using', 'params', 'this'].includes(t)) continue;
      if (t === 'var') {
        const rest = this.masked.slice(m.index! + m[0].length);
        const fe = /^\s*in\s+([^\n]+?)\)\s*(?:\{|\n|$)/.exec(rest);
        if (fe) { const coll = this.expr(fe[1].trim(), m.index!); const el = coll ? this.element(coll) : null; if (el) cands.push({ at: m.index!, type: el }); continue; }
        const init = /^\s*=\s*([^;]+);/.exec(rest);
        if (init) { const t2 = this.expr(init[1].trim(), m.index!); if (t2) cands.push({ at: m.index!, type: t2 }); }
        continue;
      }
      // foreach (Tipo x in ...)
      cands.push({ at: m.index!, type: t });
    }
    if (!cands.length) return IMPLICIT[name] ?? null;
    // a declaração mais próxima antes do cursor (escopo local) ou, senão, qualquer (campo declarado depois)
    const prior = cands.filter((c) => c.at < before.length);
    return (prior.length ? prior[prior.length - 1] : cands[0]).type;
  }

  /** tipo de uma expressão simples */
  expr(e: string, offset: number): string | null {
    e = e.trim().replace(/^\((?:float|int|double)\)/, '');
    if (/^"/.test(e) || /^\$"/.test(e)) return 'string';
    const nw = /^new\s+([\w.]+(?:<.*?>)?)(\[\])?\s*[({[]/.exec(e);
    if (nw && !e.slice(nw[0].length).includes(').')) return nw[1] + (nw[2] ?? '');
    const load = /Content\.Load<([\w.]+)>/.exec(e);
    if (load) return load[1];
    const segs = segments(e);
    if (!segs.length) return null;
    let type: string | null = null;
    const first = segs[0].replace(/\(.*\)$/s, '').replace(/<.*>$/, '');
    const firstIndexed = /\[.*\]$/.test(segs[0]);
    const firstName = first.replace(/\[.*\]$/, '');
    const isTypeName = this.docs.some((d) => d.name.startsWith(firstName + '.')) || BCL[firstName] || this.classes.some((c) => c.name === firstName);
    const local = this.variable(firstName, offset);
    if (local) type = local;
    else if (isTypeName) type = firstName + '::static';
    else return null;
    if (firstIndexed && type) type = this.element(type);
    for (const s of segs.slice(1)) {
      if (!type) return null;
      const name = s.replace(/[(<[].*$/s, '');
      const t = type.replace('::static', '');
      type = this.member(t, name);
      if (type && /\[.*\]$/.test(s)) type = this.element(type);
    }
    return type?.replace('::static', '') ?? null;
  }
}

function enclosingClass(text: string, offset: number, classes: UserClass[]): UserClass | null {
  const m = maskCLike(text);
  let best: UserClass | null = null;
  for (const c of m.matchAll(/\b(?:class|struct)\s+([A-Za-z_]\w*)[^{]*\{/g)) {
    if (c.index! > offset) break;
    best = classes.find((x) => x.name === c[1]) ?? best;
  }
  return best;
}

async function projectClasses(project: ProjectContext | null, file: string, text: string): Promise<UserClass[]> {
  const out = userClasses(text);
  if (!project) return out;
  try {
    for (const f of await project.listFiles()) {
      if (!f.endsWith('.cs') || f === file || f.startsWith('bin/') || f.startsWith('obj/')) continue;
      out.push(...userClasses(await project.readText(f)));
    }
  } catch { /* ignore */ }
  return out;
}

const OVERRIDES: CompletionItem[] = [
  { label: 'Initialize', kind: 'snippet', detail: 'override Initialize()', insertText: 'void Initialize()\n{\n\t${1}\n\tbase.Initialize();\n}', boost: 20 },
  { label: 'LoadContent', kind: 'snippet', detail: 'override LoadContent()', insertText: 'void LoadContent()\n{\n\t_spriteBatch = new SpriteBatch(GraphicsDevice);\n\t${1}\n}', boost: 20 },
  { label: 'Update', kind: 'snippet', detail: 'override Update(GameTime)', insertText: 'void Update(GameTime gameTime)\n{\n\tfloat dt = (float)gameTime.ElapsedGameTime.TotalSeconds;\n\t${1}\n\tbase.Update(gameTime);\n}', boost: 20 },
  { label: 'Draw', kind: 'snippet', detail: 'override Draw(GameTime)', insertText: 'void Draw(GameTime gameTime)\n{\n\tGraphicsDevice.Clear(Color.CornflowerBlue);\n\t_spriteBatch.Begin();\n\t${1}\n\t_spriteBatch.End();\n\tbase.Draw(gameTime);\n}', boost: 20 },
  { label: 'UnloadContent', kind: 'snippet', detail: 'override UnloadContent()', insertText: 'void UnloadContent()\n{\n\t${1}\n}', boost: 10 },
];

function docItem(d: ApiDoc, boost: number): CompletionItem {
  const short = d.name.slice(d.name.lastIndexOf('.') + 1);
  const isMethod = d.kind === 'method';
  return {
    label: short,
    kind: d.kind,
    detail: d.signature,
    documentation: d.description + (d.overloads ? `\n\nSobrecargas:\n${d.overloads.map((o) => '- ' + o).join('\n')}` : ''),
    insertText: isMethod ? `${short}(\${1})` : undefined,
    boost,
  };
}

/** membros de um tipo como itens de completion */
function membersOf(type: string, docs: ApiDoc[], classes: UserClass[], staticOnly: boolean | null): CompletionItem[] {
  const seenLabels = new Set<string>();
  return membersRaw(type, docs, classes, staticOnly).filter((i) => (seenLabels.has(i.label) ? false : (seenLabels.add(i.label), true)));
}
function membersRaw(type: string, docs: ApiDoc[], classes: UserClass[], staticOnly: boolean | null, seen = new Set<string>()): CompletionItem[] {
  const { base, array } = parseType(type);
  if (array) return BCL.Array.map(([l, k, s]) => ({ label: l, kind: k as CompletionItem['kind'], detail: s, boost: 30 }));
  if (seen.has(base)) return [];
  seen.add(base);
  const out: CompletionItem[] = [];
  for (const d of docs) {
    if (!d.name.startsWith(base + '.') || d.name.indexOf('.', base.length + 1) >= 0) continue;
    const isStatic = /\bstatic\b|\bconst\b/.test(d.signature ?? '') || d.kind === 'enum';
    if (staticOnly === true && !isStatic) continue;
    if (staticOnly === false && isStatic) continue;
    out.push(docItem(d, 30));
  }
  for (const [l, k, s] of BCL[base] ?? []) out.push({ label: l, kind: k as CompletionItem['kind'], detail: s, insertText: k === 'method' ? `${l}(\${1})` : undefined, boost: 30 });
  const uc = classes.find((c) => c.name === base);
  if (uc) {
    for (const mm of uc.members) out.push({ label: mm.name, kind: mm.kind, detail: mm.detail, insertText: mm.kind === 'method' ? `${mm.name}(\${1})` : undefined, boost: 30 });
    if (uc.base) out.push(...membersRaw(uc.base, docs, classes, staticOnly, seen));
  }
  return out;
}

/* ------------------------------------------------------------ diagnostics */

function lineRange(text: string, at: number) {
  const s = text.lastIndexOf('\n', at - 1) + 1;
  let e = text.indexOf('\n', at); if (e < 0) e = text.length;
  return { s, e };
}

/** corpos de métodos (offsets no texto mascarado) */
function methodBodies(masked: string): { name: string; from: number; to: number }[] {
  const out: { name: string; from: number; to: number }[] = [];
  for (const m of masked.matchAll(/\b([A-Za-z_]\w*)\s*\([^()]*(?:\([^()]*\)[^()]*)*\)\s*\{/g)) {
    if (['if', 'for', 'foreach', 'while', 'switch', 'catch', 'using', 'lock', 'fixed'].includes(m[1])) continue;
    const open = m.index! + m[0].length - 1;
    let depth = 0;
    for (let i = open; i < masked.length; i++) {
      if (masked[i] === '{') depth++;
      else if (masked[i] === '}' && --depth === 0) { out.push({ name: m[1], from: open, to: i }); break; }
    }
  }
  // remove corpos aninhados (lambdas/locais): mantém os mais externos
  return out.filter((b) => !out.some((o) => o !== b && o.from < b.from && o.to > b.to));
}

function spriteBatchDiagnostics(file: string, text: string, masked: string, resolver: TypeResolver): Diagnostic[] {
  const out: Diagnostic[] = [];
  for (const body of methodBodies(masked)) {
    const seg = masked.slice(body.from, body.to);
    const calls = [...seg.matchAll(/([A-Za-z_][\w.]*)\s*\.\s*(Begin|End|Draw|DrawString)\s*\(/g)];
    const byRecv = new Map<string, RegExpMatchArray[]>();
    for (const c of calls) {
      const recv = c[1].split('.').pop()!;
      const t = resolver.expr(c[1], body.from + c.index!);
      if (t !== 'SpriteBatch' && !(t == null && /spritebatch/i.test(recv))) continue;
      (byRecv.get(c[1]) ?? byRecv.set(c[1], []).get(c[1])!).push(c);
    }
    for (const [recv, list] of byRecv) {
      // métodos auxiliares sem Begin assumem que são chamados dentro de um lote (exceto o Draw do jogo)
      if (!list.some((c) => c[2] === 'Begin') && body.name !== 'Draw') continue;
      let open = false;
      let lastBegin = -1;
      for (const c of list) {
        const at = body.from + c.index! + c[0].indexOf(c[2]);
        const range = { from: at, to: at + c[2].length };
        if (c[2] === 'Begin') {
          if (open) out.push({ file, ...range, severity: 'error', message: `${recv}.Begin() chamado de novo antes de End(). Isso lança InvalidOperationException.`, source: 'monogame' });
          open = true; lastBegin = at;
        } else if (c[2] === 'End') {
          if (!open) out.push({ file, ...range, severity: 'error', message: `${recv}.End() sem Begin() correspondente.`, source: 'monogame' });
          open = false;
        } else if (!open) {
          out.push({ file, ...range, severity: 'error', message: `${recv}.${c[2]}() fora de Begin()/End(). Todo desenho do SpriteBatch precisa estar entre Begin e End.`, source: 'monogame' });
        }
      }
      if (open && lastBegin >= 0) {
        const insertAt = body.to;
        const indent = /^[ \t]*/.exec(text.slice(lineRange(text, lastBegin).s))![0];
        out.push({
          file, from: lastBegin, to: lastBegin + 5, severity: 'warning', message: `${recv}.Begin() sem End() neste método.`, source: 'monogame',
          fixes: [{ title: `Inserir ${recv}.End()`, edits: [{ from: insertAt, to: insertAt, insert: `${indent}${recv}.End();\n${indent.slice(4)}` }] }],
        });
      }
    }
  }
  return out;
}

/** assets declarados nos .mgcb do projeto: nome sem extensão relativo à pasta do .mgcb */
export async function mgcbAssets(project: ProjectContext): Promise<{ assets: Set<string>; mgcbFiles: string[]; files: string[] }> {
  const files = await project.listFiles();
  const mgcbFiles = files.filter((f) => f.endsWith('.mgcb') && !f.startsWith('bin/') && !f.startsWith('obj/'));
  const assets = new Set<string>();
  for (const f of mgcbFiles) {
    const dir = f.includes('/') ? f.slice(0, f.lastIndexOf('/') + 1) : '';
    const txt = await project.readText(f);
    for (const m of txt.matchAll(/^\s*\/(?:build|copy):([^\r\n;]+)/gm)) {
      const p = m[1].trim().replace(/\\/g, '/');
      assets.add(p.replace(/\.[^./]+$/, ''));
      assets.add((dir + p).replace(/\.[^./]+$/, ''));
    }
  }
  return { assets, mgcbFiles, files };
}

async function contentDiagnostics(file: string, text: string, masked: string, project: ProjectContext | null): Promise<Diagnostic[]> {
  if (!project) return [];
  const loads = [...masked.matchAll(/\bLoad\s*<\s*([\w.]+)\s*>\s*\(\s*"/g)];
  if (!loads.length) return [];
  const { assets, mgcbFiles, files } = await mgcbAssets(project);
  const root = (/RootDirectory\s*=\s*"([^"]*)"/.exec(text)?.[1] ?? 'Content').replace(/\/$/, '');
  const out: Diagnostic[] = [];
  for (const l of loads) {
    const strStart = l.index! + l[0].length;
    const strEnd = text.indexOf('"', strStart);
    if (strEnd < 0) continue;
    const name = text.slice(strStart, strEnd).replace(/\\\\/g, '/').replace(/\\/g, '/');
    if (!name || assets.has(name) || assets.has(`${root}/${name}`)) continue;
    const onDisk = files.find((f) => f.replace(/\.[^./]+$/, '') === `${root}/${name}`);
    out.push({
      file, from: strStart, to: strEnd, severity: 'warning', source: 'monogame',
      message: !mgcbFiles.length
        ? `Nenhum Content.mgcb no projeto: "${name}" não será compilado pelo pipeline.`
        : onDisk
          ? `"${onDisk}" existe mas não está no ${mgcbFiles[0]}. Adicione /build:${onDisk.slice(root.length + 1)} (comando "MonoGame: adicionar asset ao Content.mgcb").`
          : `Asset "${name}" (${l[1]}) não encontrado no ${mgcbFiles[0]} nem em ${root}/.`,
    });
  }
  return out;
}

function usingDiagnostics(file: string, text: string, masked: string, ns: Record<string, string>): Diagnostic[] {
  const have = new Set([...masked.matchAll(/^\s*(?:global\s+)?using\s+(?:static\s+)?([\w.]+)\s*;/gm)].map((m) => m[1]));
  const fileNs = /^\s*namespace\s+([\w.]+)/m.exec(masked)?.[1] ?? '';
  const declared = new Set(userClasses(text).map((c) => c.name));
  const missing = new Map<string, { type: string; at: number }>();
  for (const m of masked.matchAll(/(?<![\w.])([A-Z]\w+)(?=\s*[.<(\s\[?])/g)) {
    const t = m[1];
    const need = ns[t] ?? BCL_NS[t];
    if (!need || have.has(need) || declared.has(t) || fileNs.startsWith(need) || IMPLICIT[t]) continue;
    if (!missing.has(need)) missing.set(need, { type: t, at: m.index! });
  }
  if (!missing.size) return [];
  // onde inserir: após o último using, ou no topo
  const lastUsing = [...masked.matchAll(/^\s*using\s+[\w.]+\s*;[^\n]*\n/gm)].pop();
  const insertAt = lastUsing ? lastUsing.index! + lastUsing[0].length : 0;
  const allFix = { title: 'Adicionar todos os usings', edits: [{ from: insertAt, to: insertAt, insert: [...missing.keys()].map((n) => `using ${n};\n`).join('') }] };
  return [...missing].map(([need, { type, at }]) => ({
    file, from: at, to: at + type.length, severity: 'error' as const, source: 'monogame',
    message: `'${type}' requer 'using ${need};'`,
    fixes: [{ title: `Adicionar using ${need};`, edits: [{ from: insertAt, to: insertAt, insert: `using ${need};\n` }] }, ...(missing.size > 1 ? [allFix] : [])],
  }));
}

/* ---------------------------------------------------------------- service */

export function monogameCSharpService(): LanguageService {
  return {
    id: 'monogame.csharp',
    language: 'csharp',
    framework: 'monogame',
    async complete(ctx) {
      const { MONOGAME_DOCS: docs } = await loadDocs();
      const wordStart = ctx.offset - ctx.word.length;
      const classes = await projectClasses(ctx.project, ctx.file, ctx.text);
      const resolver = new TypeResolver(ctx.text, classes, docs);
      // receptor: usa o texto (suporta "Keyboard.GetState()." que o chain do core não cobre)
      let k = wordStart - 1;
      while (k >= 0 && (ctx.text[k] === ' ' || ctx.text[k] === '\t')) k--;
      if (ctx.text[k] === '.') {
        const recv = receiverBefore(ctx.text, k);
        if (!recv) return [];
        const isType = docs.some((d) => d.name.startsWith(recv + '.')) && !resolver.variable(recv, ctx.offset);
        if (isType) return membersOf(recv, docs, classes, true);
        const t = resolver.expr(recv, ctx.offset);
        return t ? membersOf(t, docs, classes, false) : [];
      }
      const out: CompletionItem[] = [];
      if (/\boverride\s+(?:void\s+)?\w*$/.test(ctx.linePrefix)) {
        const hasVoid = /\bvoid\s+\w*$/.test(ctx.linePrefix);
        return OVERRIDES.map((o) => ({ ...o, insertText: hasVoid ? o.insertText : 'void ' + o.insertText }));
      }
      // membros herdados de Game quando estamos dentro de "class X : Game"
      const cls = enclosingClass(ctx.text, ctx.offset, classes);
      if (cls?.base === 'Game') {
        for (const d of docs) if (d.name.startsWith('Game.') && d.kind !== 'class') out.push({ ...docItem(d, 6), insertText: d.kind === 'method' && !d.isCallback ? `${d.name.slice(5)}()` : undefined });
      }
      // tipos do MonoGame com namespace (para o using automático via diagnóstico)
      for (const d of docs) if (!d.name.includes('.')) out.push({ label: d.name, kind: d.kind === 'enum' ? 'enum' : 'class', detail: (docsMod!.TYPE_NAMESPACES[d.name] ?? '') + ' — ' + (d.signature ?? ''), documentation: d.description, boost: 3 });
      return out;
    },
    async hover(ctx: DocContext) {
      const { MONOGAME_DOCS: docs } = await loadDocs();
      let s = ctx.offset, e = ctx.offset;
      while (s > 0 && IDENT.test(ctx.text[s - 1])) s--;
      while (e < ctx.text.length && IDENT.test(ctx.text[e])) e++;
      const word = ctx.text.slice(s, e);
      if (!word) return null;
      let k = s - 1;
      while (k >= 0 && /\s/.test(ctx.text[k])) k--;
      const classes = userClasses(ctx.text);
      const resolver = new TypeResolver(ctx.text, classes, docs);
      if (ctx.text[k] === '.') {
        const recv = receiverBefore(ctx.text, k);
        const t = docs.some((d) => d.name === `${recv}.${word}`) ? recv : resolver.expr(recv, ctx.offset);
        if (t) return docs.find((d) => d.name === `${parseType(t).base}.${word}`) ?? null;
        return null;
      }
      const d = docs.find((x) => x.name === word);
      if (d) return d;
      const vt = resolver.variable(word, ctx.offset);
      if (vt) return `${word}: ${vt}`;
      return null;
    },
    signatureHelp(ctx: DocContext): SignatureHelp | null {
      if (!docsMod) { void loadDocs(); return null; }
      const docs = docsMod.MONOGAME_DOCS;
      let depth = 0, i = ctx.offset - 1, commas = 0;
      for (; i >= 0; i--) {
        const c = ctx.text[i];
        if (c === ')') depth++;
        else if (c === '(') { if (depth === 0) break; depth--; }
        else if (c === ',' && depth === 0) commas++;
        if (ctx.offset - i > 600) return null;
      }
      if (i < 0) return null;
      let e = i; while (e > 0 && /\s/.test(ctx.text[e - 1])) e--;
      let s = e; while (s > 0 && IDENT.test(ctx.text[s - 1])) s--;
      const method = ctx.text.slice(s, e);
      let k = s - 1; while (k >= 0 && /\s/.test(ctx.text[k])) k--;
      let type: string | null = null;
      if (ctx.text[k] === '.') {
        const recv = receiverBefore(ctx.text, k);
        type = docs.some((d) => d.name === `${recv}.${method}`) ? recv : new TypeResolver(ctx.text, userClasses(ctx.text), docs).expr(recv, ctx.offset);
      } else if (ctx.text.slice(Math.max(0, s - 4), s) === 'new ') type = method;
      if (!type) return null;
      const base = parseType(type).base;
      const d = docs.find((x) => x.name === (base === method ? base : `${base}.${method}`));
      if (!d) return null;
      // escolhe a sobrecarga com aridade compatível
      const sigs = [d.signature ?? d.name, ...(d.overloads ?? [])];
      const arity = (sg: string) => { const m = /\(([^)]*)\)/.exec(sg); return m && m[1].trim() ? m[1].split(',').length : 0; };
      const best = sigs.find((sg) => arity(sg) > commas) ?? sigs[0];
      const params = (/\(([^)]*)\)/.exec(best)?.[1] ?? '').split(',').map((p) => p.trim()).filter(Boolean);
      return { label: best, params, activeParam: commas, doc: d.description };
    },
    async diagnose(file, text, project) {
      if (!file.endsWith('.cs')) return [];
      const mod = await loadDocs();
      const masked = maskCLike(text);
      const classes = await projectClasses(project, file, text);
      const resolver = new TypeResolver(text, classes, mod.MONOGAME_DOCS);
      const out: Diagnostic[] = [];
      try { out.push(...spriteBatchDiagnostics(file, text, masked, resolver)); } catch (e) { console.warn('monogame diag', e); }
      try { out.push(...usingDiagnostics(file, text, masked, mod.TYPE_NAMESPACES)); } catch (e) { console.warn('monogame using', e); }
      try { out.push(...await contentDiagnostics(file, text, masked, project)); } catch (e) { console.warn('monogame content', e); }
      return out;
    },
  };
}
