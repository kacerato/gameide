/**
 * Parser recursivo-descendente de um subset de C#.
 * Suporta: using/namespace, class/struct/enum (aninhadas), campos, constantes,
 * propriedades (auto, get/set, =>), métodos, construtores (com : base/this),
 * if/else, for, foreach, while, do, switch, break/continue/return, try/catch/finally,
 * throw, using-declaração, lambdas, new (objeto/array/coleção/inicializador),
 * casts, is/as, ??, ?., ternário, interpolação de strings, genéricos e argumentos nomeados.
 * Não suporta: LINQ query syntax, async/await, yield, delegates/eventos próprios,
 * structs definidos pelo usuário com semântica de valor, tuplas, pattern matching, shifts.
 */
import { CsSyntaxError, tokenize, type InterpPart, type Token } from './lexer';

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Node = any;

export interface ParamDecl { name: string; type: string; def?: Node; mod?: string; params?: boolean; isThis?: boolean }
export interface MethodDecl { name: string; ret: string; params: ParamDecl[]; body: Node | null; isStatic: boolean; line: number; file: string; init?: { kind: 'base' | 'this'; args: Node[] }; typeParams?: string[] }
export interface FieldDecl { name: string; type: string; init: Node | null; isStatic: boolean; isConst: boolean; line: number }
export interface PropDecl { name: string; type: string; isStatic: boolean; get: Node | null; set: Node | null; auto: boolean; init: Node | null; line: number }
export interface TypeDecl {
  kind: 'class' | 'struct' | 'enum' | 'interface';
  name: string;
  base: string | null;
  isStatic: boolean;
  fields: FieldDecl[];
  props: PropDecl[];
  methods: MethodDecl[];
  ctors: MethodDecl[];
  nested: TypeDecl[];
  enumMembers?: { name: string; value: Node | null }[];
  /** todos os tipos da lista de herança (classe base + interfaces) */
  bases: string[];
  /** indexadores this[...] */
  indexers: { params: ParamDecl[]; get: Node | null; set: Node | null; line: number }[];
  isRecord?: boolean;
  /** parâmetros genéricos: class Pool<T> */
  typeParams?: string[];
  file: string;
  line: number;
  namespace: string;
}
export interface CompilationUnit { file: string; types: TypeDecl[]; usings: string[]; hasTopLevelStatements: boolean }

const MODIFIERS = new Set(['public', 'private', 'protected', 'internal', 'static', 'readonly', 'const', 'override', 'virtual', 'abstract', 'sealed', 'new', 'partial', 'async', 'extern', 'unsafe', 'volatile', 'required', 'file']);
const PREDEF = new Set(['int', 'float', 'double', 'bool', 'string', 'byte', 'sbyte', 'short', 'ushort', 'uint', 'long', 'ulong', 'char', 'decimal', 'object', 'void', 'var', 'dynamic']);
const KEYWORDS = new Set(['if', 'else', 'for', 'foreach', 'while', 'do', 'switch', 'case', 'default', 'break', 'continue', 'return', 'throw', 'try', 'catch', 'finally', 'new', 'this', 'base', 'null', 'true', 'false', 'is', 'as', 'in', 'out', 'ref', 'using', 'namespace', 'class', 'struct', 'enum', 'interface', 'typeof', 'sizeof', 'nameof', 'goto', 'lock', 'checked', 'unchecked', 'operator', 'event', 'delegate', 'record', 'yield', 'await', 'where', 'get', 'set', 'init', 'params', ...MODIFIERS]);
/** palavras que podem ser nomes de variáveis apesar de serem contextuais */
const CONTEXTUAL = new Set(['get', 'set', 'init', 'value', 'where', 'yield', 'await', 'record', 'partial', 'async', 'var', 'dynamic', 'file', 'required']);

const ASSIGN_OPS = new Set(['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '??=']);

export class Parser {
  private toks: Token[];
  private i = 0;
  constructor(src: string, private file: string) { this.toks = tokenize(src, file); }

  /* ------------------------------------------------------------- helpers */
  private get tok() { return this.toks[this.i]; }
  private eof(): boolean { return this.toks[this.i].t === 'eof'; }
  private peek(o = 1) { return this.toks[Math.min(this.i + o, this.toks.length - 1)]; }
  private err(msg: string, t = this.tok): never { throw new CsSyntaxError(msg, this.file, t.line); }
  private is(v: string, t = this.tok) { return (t.t === 'op' || t.t === 'id') && t.v === v; }
  private isOp(v: string, t = this.tok) { return t.t === 'op' && t.v === v; }
  private accept(v: string) { if (this.is(v)) { this.i++; return true; } return false; }
  private expect(v: string): Token {
    if (!this.is(v)) this.err(`'${v}' esperado, encontrado '${this.tok.v || this.tok.t}'`, v === ';' || v === ')' ? this.toks[Math.max(0, this.i - 1)] : this.tok);
    return this.toks[this.i++];
  }
  private ident(): string {
    const t = this.tok;
    if (t.t !== 'id' || (KEYWORDS.has(t.v) && !CONTEXTUAL.has(t.v) && !PREDEF.has(t.v))) this.err(`identificador esperado, encontrado '${t.v || t.t}'`);
    this.i++;
    return t.v;
  }
  private isIdent(t = this.tok) { return t.t === 'id' && (!KEYWORDS.has(t.v) || CONTEXTUAL.has(t.v)); }
  private node(k: string, extra: object, t: Token = this.tok): Node { return { k, line: t.line, file: this.file, ...extra }; }
  private skipBalanced(open: string, close: string) {
    let depth = 0;
    do {
      if (this.eof()) this.err(`'${close}' esperado`);
      if (this.isOp(open)) depth++;
      else if (this.isOp(close)) depth--;
      this.i++;
    } while (depth > 0);
  }
  private skipAttributes() { while (this.isOp('[')) this.skipBalanced('[', ']'); }

  /* --------------------------------------------------------------- types */
  /** tenta ler um tipo; devolve null (sem consumir) se não for um tipo */
  tryType(): string | null {
    const save = this.i;
    try { const t = this.parseType(); return t; } catch { this.i = save; return null; }
  }
  parseType(): string {
    let name: string;
    if (this.isOp('(')) { // tupla: (int, int) / (int x, float y)
      this.i++;
      const parts: string[] = [];
      while (!this.isOp(')')) {
        const t = this.parseType();
        const n = this.isIdent() && (this.isOp(',', this.peek()) || this.isOp(')', this.peek())) ? this.ident() : '';
        parts.push(n ? `${t} ${n}` : t);
        if (!this.accept(',')) break;
      }
      this.expect(')');
      if (parts.length < 2) throw new Error('não é tupla');
      name = `(${parts.join(',')})`;
    } else {
      const t = this.tok;
      if (t.t !== 'id' || (KEYWORDS.has(t.v) && !PREDEF.has(t.v) && !CONTEXTUAL.has(t.v))) this.err('tipo esperado');
      this.i++;
      name = t.v;
      while (this.isOp('.') && this.peek().t === 'id' || this.isOp('::')) { this.i++; name += '.' + this.ident(); }
      if (this.isOp('<')) {
        const save = this.i;
        const args = this.tryTypeArgs();
        if (args) name += `<${args.join(',')}>`; else this.i = save;
      }
    }
    for (;;) {
      if (this.isOp('?') && !this.looksLikeTernary()) { this.i++; if (!name.endsWith('?')) name += '?'; continue; }
      if (this.isOp('[') && (this.isOp(']', this.peek()) || this.isOp(',', this.peek()))) { this.i++; let r = ''; while (this.accept(',')) r += ','; this.expect(']'); name += `[${r}]`; continue; }
      break;
    }
    return name;
  }
  private looksLikeTernary(): boolean {
    // "T? x" (nullable) vs "a ? b : c": nullable é seguido de identificador e depois ; = , )
    const a = this.peek(), b = this.peek(2);
    if (a.t === 'id' && (this.isOp(';', b) || this.isOp('=', b) || this.isOp(',', b) || this.isOp(')', b))) return false;
    if (this.isOp('[', a) || this.isOp('>', a) || this.isOp(',', a) || this.isOp(')', a)) return false;
    return true;
  }
  /** "<A, B<C>>" -> ['A', 'B<C>'] ou null */
  tryTypeArgs(): string[] | null {
    if (!this.isOp('<')) return null;
    const save = this.i;
    try {
      this.i++;
      const out: string[] = [];
      if (this.isOp('>')) { this.i++; return []; }
      for (;;) {
        out.push(this.parseType());
        if (this.accept(',')) continue;
        if (this.isOp('>')) { this.i++; return out; }
        throw new Error();
      }
    } catch { this.i = save; return null; }
  }

  /* -------------------------------------------------------- compilation */
  parseUnit(): CompilationUnit {
    const unit: CompilationUnit = { file: this.file, types: [], usings: [], hasTopLevelStatements: false };
    this.parseNamespaceBody(unit, '', true);
    return unit;
  }

  private parseNamespaceBody(unit: CompilationUnit, ns: string, top: boolean) {
    while (!this.eof() && !this.isOp('}')) {
      if (this.is('using') && !this.isOp('(', this.peek()) && !(this.is('var', this.peek()))) {
        this.i++;
        const parts: string[] = [];
        while (!this.isOp(';') && !this.eof()) { parts.push(this.tok.v); this.i++; }
        this.expect(';');
        unit.usings.push(parts.join(''));
        continue;
      }
      if (this.is('namespace')) {
        this.i++;
        let name = this.ident();
        while (this.accept('.')) name += '.' + this.ident();
        if (this.accept(';')) { ns = name; continue; }
        this.expect('{');
        this.parseNamespaceBody(unit, name, false);
        this.expect('}');
        continue;
      }
      if (this.isOp(';')) { this.i++; continue; }
      const save = this.i;
      this.skipAttributes();
      const mods = this.modifiers();
      if (this.is('class') || this.is('struct') || this.is('enum') || this.is('interface') || this.is('record')) {
        unit.types.push(this.parseTypeDecl(mods, ns));
        continue;
      }
      if (this.is('delegate')) { while (!this.isOp(';')) this.i++; this.i++; continue; }
      // instruções de nível superior (Program.cs): ignoradas pelo preview
      if (!top) this.err('declaração esperada');
      this.i = save;
      unit.hasTopLevelStatements = true;
      this.skipStatement();
    }
  }

  private skipStatement() {
    let depth = 0;
    while (!this.eof()) {
      if (this.isOp('{')) depth++;
      if (this.isOp('}')) { depth--; if (depth <= 0) { this.i++; return; } }
      if (this.isOp(';') && depth === 0) { this.i++; return; }
      this.i++;
    }
  }

  private modifiers(): Set<string> {
    const m = new Set<string>();
    while (this.tok.t === 'id' && MODIFIERS.has(this.tok.v) && !(this.tok.v === 'new' && this.isOp('(', this.peek()))) {
      // "file" / "required" podem ser identificadores
      if ((this.tok.v === 'file' || this.tok.v === 'required') && !this.isIdent(this.peek()) ) break;
      m.add(this.tok.v); this.i++;
    }
    return m;
  }

  private parseTypeDecl(mods: Set<string>, ns: string): TypeDecl {
    const kwTok = this.tok;
    let kw = this.tok.v; this.i++;
    if (kw === 'record') { if (this.is('class') || this.is('struct')) this.i++; kw = 'class'; }
    const name = this.ident();
    const typeParams = this.isOp('<') ? this.tryTypeArgs() ?? undefined : undefined;
    const isRecord = kwTok.v === 'record';
    const decl: TypeDecl = { kind: kw as TypeDecl['kind'], name, base: null, bases: [], indexers: [], isStatic: mods.has('static'), fields: [], props: [], methods: [], ctors: [], nested: [], file: this.file, line: kwTok.line, namespace: ns, isRecord, typeParams };
    if (this.isOp('(')) {
      // construtor primário: record Ponto(int X, int Y) / class Foo(int a)
      const params = this.parseParams();
      const body: Node[] = [];
      for (const p of params) {
        if (isRecord) decl.props.push({ name: p.name, type: p.type, isStatic: false, get: this.node('autoGet', {}), set: this.node('autoSet', {}), auto: true, init: null, line: kwTok.line });
        else decl.fields.push({ name: p.name, type: p.type, init: null, isStatic: false, isConst: false, line: kwTok.line });
        body.push(this.node('exprStmt', { e: this.node('assign', { op: '=', target: this.node('member', { e: this.node('this', {}), name: p.name }), value: this.node('id', { id: p.name }) }) }));
      }
      decl.ctors.push({ name, ret: 'void', params, body: this.node('block', { body }), isStatic: false, line: kwTok.line, file: this.file });
    }
    if (this.accept(':')) {
      for (;;) {
        const t = this.parseType();
        decl.bases.push(t.replace(/<.*$/, '').split('.').pop()!);
        if (this.isOp('(')) this.skipBalanced('(', ')');
        if (!this.accept(',')) break;
      }
      if (kw !== 'enum') decl.base = decl.bases[0] ?? null;
    }
    if (isRecord && this.accept(';')) return decl;
    while (this.is('where')) { while (!this.isOp('{') && !this.eof()) this.i++; }
    if (kw === 'enum') {
      this.expect('{');
      decl.enumMembers = [];
      while (!this.isOp('}')) {
        this.skipAttributes();
        const n = this.ident();
        let value: Node | null = null;
        if (this.accept('=')) value = this.expr();
        decl.enumMembers.push({ name: n, value });
        if (!this.accept(',')) break;
      }
      this.expect('}');
      this.accept(';');
      return decl;
    }
    if (kw === 'interface') { this.skipBalanced('{', '}'); return decl; }
    this.expect('{');
    while (!this.isOp('}')) {
      if (this.eof()) this.err("'}' esperado");
      this.parseMember(decl, ns);
    }
    this.expect('}');
    this.accept(';');
    return decl;
  }

  private parseMember(decl: TypeDecl, ns: string) {
    this.skipAttributes();
    if (this.accept(';')) return;
    const mods = this.modifiers();
    const isStatic = mods.has('static') || mods.has('const');
    if (this.is('class') || this.is('struct') || this.is('enum') || this.is('interface') || this.is('record')) { decl.nested.push(this.parseTypeDecl(mods, ns)); return; }
    if (this.is('event')) this.i++; // event Action X; vira campo delegate
    if (this.is('delegate') || this.is('operator') || this.is('implicit') || this.is('explicit')) { this.skipMember(); return; }
    if (this.isOp('~')) { this.skipMember(); return; }
    const line = this.tok.line;
    // construtor
    if (this.tok.v === decl.name && this.isOp('(', this.peek())) {
      this.i++;
      const params = this.parseParams();
      let init: MethodDecl['init'];
      if (this.accept(':')) {
        const kind = this.tok.v as 'base' | 'this'; this.i++;
        init = { kind, args: this.parseArgs() };
      }
      const body = this.parseMethodBody();
      decl.ctors.push({ name: decl.name, ret: 'void', params, body, isStatic, line, file: this.file, init });
      return;
    }
    const type = this.parseType();
    if (this.is('operator')) {
      // public static Vec operator +(Vec a, Vec b) => ...
      this.i++;
      let op = this.tok.v; this.i++;
      if ((op === '=' || op === '!' || op === '<' || op === '>') && this.isOp('=')) { op += '='; this.i++; }
      const OPN: Record<string, string> = { '+': 'op_Addition', '-': 'op_Subtraction', '*': 'op_Multiply', '/': 'op_Division', '%': 'op_Modulus', '==': 'op_Equality', '!=': 'op_Inequality', '<': 'op_LessThan', '>': 'op_GreaterThan', '<=': 'op_LessThanOrEqual', '>=': 'op_GreaterThanOrEqual', '!': 'op_LogicalNot', '++': 'op_Increment', '--': 'op_Decrement' };
      const params = this.parseParams();
      const body = this.parseMethodBody();
      const name = params.length === 1 && op === '-' ? 'op_UnaryNegation' : OPN[op] ?? 'op_' + op;
      decl.methods.push({ name, ret: type, params, body, isStatic: true, line, file: this.file });
      return;
    }
    if (this.is('this') && this.isOp('[', this.peek())) {
      // indexador: public int this[int x, int y] { get => ...; set => ...; }
      this.i++;
      this.expect('[');
      const params: ParamDecl[] = [];
      while (!this.isOp(']')) { const pt = this.parseType(); params.push({ name: this.ident(), type: pt }); if (!this.accept(',')) break; }
      this.expect(']');
      let get: Node | null = null, set: Node | null = null;
      if (this.accept('=>')) { const e = this.expr(); this.expect(';'); get = this.node('block', { body: [this.node('return', { e })] }); }
      else {
        const p = this.parseProperty('this[]', type, false, line);
        get = p.get && (p.get.k === 'block' ? p.get : this.node('block', { body: [p.get] }));
        set = p.set && (p.set.k === 'block' ? p.set : this.node('block', { body: [p.set] }));
      }
      decl.indexers.push({ params, get, set, line });
      return;
    }
    let name = this.ident();
    while (this.accept('.')) name = this.ident(); // implementação explícita de interface
    const typeParams = this.isOp('<') ? this.tryTypeArgs() ?? undefined : undefined;
    if (this.isOp('(')) {
      const params = this.parseParams();
      while (this.is('where')) { while (!this.isOp('{') && !this.isOp('=>') && !this.isOp(';')) this.i++; }
      const body = this.parseMethodBody();
      decl.methods.push({ name, ret: type, params, body, isStatic, line, file: this.file, typeParams });
      return;
    }
    if (this.isOp('{')) { decl.props.push(this.parseProperty(name, type, isStatic, line)); return; }
    if (this.accept('=>')) {
      const e = this.expr();
      this.expect(';');
      decl.props.push({ name, type, isStatic, get: this.node('return', { e }), set: null, auto: false, init: null, line });
      return;
    }
    // campos: Tipo a = 1, b;
    for (;;) {
      let init: Node | null = null;
      if (this.accept('=')) init = this.isOp('{') ? this.arrayInitializer(type) : this.expr();
      decl.fields.push({ name, type, init, isStatic, isConst: mods.has('const'), line });
      if (!this.accept(',')) break;
      name = this.ident();
    }
    this.expect(';');
  }

  private skipMember() {
    while (!this.isOp(';') && !this.isOp('{') && !this.eof()) { if (this.isOp('(')) { this.skipBalanced('(', ')'); continue; } this.i++; }
    if (this.isOp('{')) this.skipBalanced('{', '}'); else this.i++;
    if (this.isOp('=>')) { while (!this.isOp(';')) this.i++; this.i++; }
  }

  private parseProperty(name: string, type: string, isStatic: boolean, line: number): PropDecl {
    this.expect('{');
    const p: PropDecl = { name, type, isStatic, get: null, set: null, auto: true, init: null, line };
    while (!this.isOp('}')) {
      this.skipAttributes();
      this.modifiers();
      const acc = this.tok.v; this.i++;
      if (acc !== 'get' && acc !== 'set' && acc !== 'init') this.err('get/set esperado');
      let body: Node | null = null;
      if (this.isOp('{')) { body = this.block(); p.auto = false; }
      else if (this.accept('=>')) { const e = this.expr(); this.expect(';'); body = acc === 'get' ? this.node('return', { e }) : this.node('exprStmt', { e }); p.auto = false; }
      else this.expect(';');
      if (acc === 'get') p.get = body ?? this.node('autoGet', {}); else p.set = body ?? this.node('autoSet', {});
    }
    this.expect('}');
    if (this.accept('=')) { p.init = this.isOp('{') ? this.arrayInitializer(type) : this.expr(); this.expect(';'); }
    return p;
  }

  private parseParams(): ParamDecl[] {
    this.expect('(');
    const out: ParamDecl[] = [];
    while (!this.isOp(')')) {
      this.skipAttributes();
      let mod: string | undefined; let params = false;
      let isThis = false;
      while (this.is('ref') || this.is('out') || this.is('in') || this.is('this') || this.is('params') || this.is('readonly')) { if (this.tok.v === 'params') params = true; else if (this.tok.v === 'this') isThis = true; else mod = this.tok.v; this.i++; }
      const type = this.parseType();
      const name = this.ident();
      let def: Node | undefined;
      if (this.accept('=')) def = this.expr();
      out.push({ name, type, def, mod, params, isThis });
      if (!this.accept(',')) break;
    }
    this.expect(')');
    return out;
  }

  private parseMethodBody(): Node | null {
    if (this.accept(';')) return null;
    if (this.accept('=>')) { const t = this.tok; const e = this.expr(); this.expect(';'); return this.node('block', { body: [this.node('return', { e, implicit: true }, t)] }, t); }
    return this.block();
  }

  /* ---------------------------------------------------------- statements */
  block(): Node {
    const t = this.expect('{');
    const body: Node[] = [];
    while (!this.isOp('}')) {
      if (this.eof()) this.err("'}' esperado");
      body.push(this.statement());
    }
    this.i++;
    return this.node('block', { body }, t);
  }

  private embedded(): Node { return this.statement(); }

  statement(): Node {
    const t = this.tok;
    if (this.isOp('{')) return this.block();
    if (this.accept(';')) return this.node('empty', {}, t);
    if (t.t === 'id') {
      switch (t.v) {
        case 'if': {
          this.i++; this.expect('(');
          const cond = this.expr(); this.expect(')');
          const then = this.embedded();
          const els = this.accept('else') ? this.embedded() : null;
          return this.node('if', { cond, then, els }, t);
        }
        case 'while': {
          this.i++; this.expect('('); const cond = this.expr(); this.expect(')');
          return this.node('while', { cond, body: this.embedded() }, t);
        }
        case 'do': {
          this.i++; const body = this.embedded(); this.expect('while'); this.expect('(');
          const cond = this.expr(); this.expect(')'); this.expect(';');
          return this.node('do', { cond, body }, t);
        }
        case 'for': {
          this.i++; this.expect('(');
          let init: Node[] = [];
          if (!this.isOp(';')) {
            const d = this.tryLocalDecl();
            if (d) init = [d]; else { init.push(this.node('exprStmt', { e: this.expr() })); while (this.accept(',')) init.push(this.node('exprStmt', { e: this.expr() })); }
          }
          this.expect(';');
          const cond = this.isOp(';') ? null : this.expr();
          this.expect(';');
          const step: Node[] = [];
          if (!this.isOp(')')) { step.push(this.expr()); while (this.accept(',')) step.push(this.expr()); }
          this.expect(')');
          return this.node('for', { init, cond, step, body: this.embedded() }, t);
        }
        case 'foreach': {
          this.i++; this.expect('(');
          const type = this.parseType();
          let name = '_';
          let names: string[] | null = null;
          if (this.isOp('(')) { names = this.deconstructNames(); } else if (type.startsWith('(')) { /* (int a, int b) já consumido como tipo */ names = type.slice(1, -1).split(',').map((x) => x.trim().split(/\s+/).pop()!); } else name = this.ident();
          this.expect('in');
          const coll = this.expr(); this.expect(')');
          return this.node('foreach', { type, name, names, coll, body: this.embedded() }, t);
        }
        case 'break': this.i++; this.expect(';'); return this.node('break', {}, t);
        case 'continue': this.i++; this.expect(';'); return this.node('continue', {}, t);
        case 'return': {
          this.i++;
          const e = this.isOp(';') ? null : this.expr();
          this.expect(';');
          return this.node('return', { e }, t);
        }
        case 'throw': {
          this.i++;
          const e = this.isOp(';') ? null : this.expr();
          this.expect(';');
          return this.node('throw', { e }, t);
        }
        case 'switch': return this.switchStmt();
        case 'try': {
          this.i++;
          const body = this.block();
          const catches: { type: string; name: string | null; filter: Node | null; body: Node }[] = [];
          while (this.is('catch')) {
            this.i++;
            let type = 'Exception', name: string | null = null;
            if (this.accept('(')) { type = this.parseType(); if (this.isIdent()) name = this.ident(); this.expect(')'); }
            let filter: Node | null = null;
            if (this.is('when')) { this.i++; this.expect('('); filter = this.expr(); this.expect(')'); }
            catches.push({ type, name, filter, body: this.block() });
          }
          const fin = this.accept('finally') ? this.block() : null;
          return this.node('try', { body, catches, fin }, t);
        }
        case 'using': {
          this.i++;
          if (this.accept('(')) {
            const d = this.tryLocalDecl() ?? this.node('exprStmt', { e: this.expr() });
            this.expect(')');
            return this.node('block', { body: [d, this.embedded()] }, t);
          }
          const d = this.tryLocalDecl();
          if (!d) this.err('declaração esperada após using');
          this.expect(';');
          return d;
        }
        case 'lock': case 'checked': case 'unchecked': case 'fixed': {
          this.i++; if (this.isOp('(')) this.skipBalanced('(', ')');
          return this.embedded();
        }
        case 'const': {
          this.i++;
          const d = this.tryLocalDecl();
          if (!d) this.err('declaração esperada');
          this.expect(';');
          return d;
        }
        case 'yield': {
          this.i++;
          if (this.accept('break')) { this.expect(';'); return this.node('yieldBreak', {}, t); }
          this.expect('return');
          const e = this.expr();
          this.expect(';');
          return this.node('yield', { e }, t);
        }
        case 'goto': this.err(`'goto' não é suportado no preview web`);
      }
    }
    // desconstrução: var (a, b) = expr;
    if (this.is('var') && this.isOp('(', this.peek())) {
      this.i++;
      const names = this.deconstructNames();
      this.expect('=');
      const e = this.expr();
      this.expect(';');
      return this.node('deconstruct', { names, e }, t);
    }
    // função local: Tipo Nome(...) { }
    const save = this.i;
    const lt = this.tryType();
    if (lt && this.isIdent() && this.isOp('(', this.peek())) {
      // pode ser "Foo bar(...)"? só se depois do ')' vier '{' ou '=>'
      const name = this.ident();
      const save2 = this.i;
      try {
        const params = this.parseParams();
        if (this.isOp('{') || this.isOp('=>')) {
          const body = this.parseMethodBody();
          return this.node('localFn', { m: { name, ret: lt, params, body, isStatic: false, line: t.line, file: this.file } }, t);
        }
      } catch { /* não era função local */ }
      this.i = save2;
    }
    this.i = save;
    const d = this.tryLocalDecl();
    if (d) { this.expect(';'); return d; }
    const e = this.expr();
    this.expect(';');
    return this.node('exprStmt', { e }, t);
  }

  private switchStmt(): Node {
    const t = this.tok;
    this.i++; this.expect('(');
    const disc = this.expr(); this.expect(')');
    this.expect('{');
    const sections: { labels: (Node | 'default')[]; body: Node[] }[] = [];
    while (!this.isOp('}')) {
      const labels: (Node | 'default')[] = [];
      while (this.is('case') || this.is('default')) {
        if (this.accept('default')) { this.expect(':'); labels.push('default'); continue; }
        this.i++;
        const pat = this.pattern();
        const guard = this.is('when') ? (this.i++, this.expr()) : null;
        labels.push({ k: 'patLabel', pat, guard, line: this.tok.line });
        this.expect(':');
      }
      if (!labels.length) this.err("'case' esperado");
      const body: Node[] = [];
      while (!this.is('case') && !this.is('default') && !this.isOp('}')) body.push(this.statement());
      sections.push({ labels, body });
    }
    this.i++;
    return this.node('switch', { disc, sections }, t);
  }

  /** "Tipo a = 1, b" / "var x = ..." — devolve null (sem consumir) se não for declaração */
  private tryLocalDecl(): Node | null {
    const save = this.i;
    const t = this.tok;
    const type = this.tryType();
    if (!type || !this.isIdent() || !(this.isOp('=', this.peek()) || this.isOp(';', this.peek()) || this.isOp(',', this.peek()) || this.is('in', this.peek()) || this.isOp(')', this.peek()))) { this.i = save; return null; }
    if (PREDEF.has(type) === false && /^[a-z]/.test(type) && type !== 'var' && !type.includes('.') && !type.includes('<')) {
      // "x y" com tipo minúsculo desconhecido: provavelmente não é declaração, mas aceitamos (tipos do usuário)
    }
    const decls: { name: string; init: Node | null }[] = [];
    for (;;) {
      const name = this.ident();
      let init: Node | null = null;
      if (this.accept('=')) init = this.isOp('{') ? this.arrayInitializer(type) : this.expr();
      decls.push({ name, init });
      if (!this.isOp(',') ) break;
      // "for (int i = 0, j = 1; ...)" — próxima declaração
      if (!this.isIdent(this.peek())) break;
      this.i++;
    }
    return this.node('local', { type, decls }, t);
  }

  /* ------------------------------------------------------------ patterns */
  /** padrões: _, constantes, Tipo [nome], var x, < > <= >= expr, not/and/or, (p), null */
  pattern(): Node { return this.patOr(); }
  private patOr(): Node {
    let l = this.patAnd();
    while (this.is('or')) { const t = this.tok; this.i++; l = this.node('pOr', { a: l, b: this.patAnd() }, t); }
    return l;
  }
  private patAnd(): Node {
    let l = this.patNot();
    while (this.is('and')) { const t = this.tok; this.i++; l = this.node('pAnd', { a: l, b: this.patNot() }, t); }
    return l;
  }
  private patNot(): Node {
    if (this.is('not')) { const t = this.tok; this.i++; return this.node('pNot', { a: this.patNot() }, t); }
    return this.patPrimary();
  }
  private patPrimary(): Node {
    const t = this.tok;
    if (this.is('_') ) { this.i++; return this.node('pAny', {}, t); }
    if (t.t === 'op' && ['<', '>', '<=', '>='].includes(t.v)) { this.i++; return this.node('pRel', { op: t.v, e: this.binary(7) }, t); }
    if (this.isOp('(')) {
      const save = this.i;
      this.i++;
      try { const p = this.pattern(); this.expect(')'); return p; } catch { this.i = save; }
    }
    if (this.is('var') && this.isIdent(this.peek())) { this.i++; return this.node('pVar', { name: this.ident() }, t); }
    if (this.isOp('{')) { // padrão de propriedades { X: > 0, Hp: 0 }
      this.i++;
      const props: { name: string; pat: Node }[] = [];
      while (!this.isOp('}')) { const name = this.ident(); this.expect(':'); props.push({ name, pat: this.pattern() }); if (!this.accept(',')) break; }
      this.expect('}');
      const bind = this.isIdent() && !this.is('when') && !this.is('and') && !this.is('or') ? this.ident() : null;
      return this.node('pProps', { type: null, props, bind }, t);
    }
    // Tipo nome  |  Tipo { ... }  |  constante (inclui Enum.Membro, que é resolvida em runtime)
    const save = this.i;
    const type = t.t === 'id' && !['null', 'true', 'false'].includes(t.v) ? this.tryType() : null;
    if (type) {
      if (this.isIdent() && !this.is('when') && !this.is('and') && !this.is('or')) return this.node('pType', { type, bind: this.ident() }, t);
      if (this.isOp('{')) { const pp = this.patPrimary(); pp.type = type; return pp; }
      this.i = save;
    }
    return this.node('pConst', { e: this.binary(7) }, t);
  }

  /** "(a, b)" / "(var a, int b)" para desconstrução */
  private deconstructNames(): string[] {
    this.expect('(');
    const names: string[] = [];
    while (!this.isOp(')')) {
      if (this.isIdent(this.peek()) && !this.isOp(',', this.peek())) this.parseType();
      names.push(this.is('_') ? (this.i++, '_') : this.ident());
      if (!this.accept(',')) break;
    }
    this.expect(')');
    return names;
  }

  /* ---------------------------------------------------------- expressions */
  expr(): Node { return this.assignment(); }

  private assignment(): Node {
    // lambdas
    const lam = this.tryLambda();
    if (lam) return lam;
    const left = this.ternary();
    // <<= e >>= chegam como '<' '<=' / '>' '>=' (o lexer separa '<<' por causa dos genéricos)
    if (this.tok.t === 'op' && (this.tok.v === '<' || this.tok.v === '>') && this.isOp(this.tok.v + '=', this.peek()) && !this.peek().space) {
      const t = this.tok; this.i += 2;
      return this.node('assign', { op: t.v + t.v + '=', target: left, value: this.assignment() }, t);
    }
    if (this.tok.t === 'op' && ASSIGN_OPS.has(this.tok.v)) {
      const t = this.tok; this.i++;
      const right = this.isOp('{') && t.v === '=' ? this.arrayInitializer('') : this.assignment();
      return this.node('assign', { op: t.v, target: left, value: right }, t);
    }
    return left;
  }

  private tryLambda(): Node | null {
    const t = this.tok;
    if (this.is('async') && (this.isIdent(this.peek()) || this.isOp('(', this.peek()))) this.i++;
    if (this.isIdent() && this.isOp('=>', this.peek())) {
      const name = this.ident(); this.i++;
      return this.node('lambda', { params: [name], body: this.lambdaBody() }, t);
    }
    if (this.isOp('(')) {
      const save = this.i;
      // ( a, b ) =>   |  (int a, float b) =>
      let depth = 0, j = this.i;
      for (; j < this.toks.length; j++) {
        const x = this.toks[j];
        if (x.t === 'op' && x.v === '(') depth++;
        else if (x.t === 'op' && x.v === ')') { if (--depth === 0) break; }
        else if (x.t === 'eof') break;
      }
      if (this.isOp('=>', this.toks[j + 1])) {
        this.i++;
        const params: string[] = [];
        while (!this.isOp(')')) {
          // tipo opcional
          const a = this.tok, b = this.peek();
          if (b.t === 'id' || this.isOp('<', b) || this.isOp('[', b)) this.parseType();
          void a;
          params.push(this.ident());
          if (!this.accept(',')) break;
        }
        this.expect(')'); this.expect('=>');
        return this.node('lambda', { params, body: this.lambdaBody() }, t);
      }
      this.i = save;
    }
    return null;
  }
  private lambdaBody(): Node {
    if (this.isOp('{')) return this.block();
    const t = this.tok;
    return this.node('block', { body: [this.node('return', { e: this.expr(), implicit: true }, t)] }, t);
  }

  private ternary(): Node {
    const cond = this.coalesce();
    if (this.isOp('?')) {
      const t = this.tok; this.i++;
      const a = this.assignment();
      this.expect(':');
      const b = this.assignment();
      return this.node('cond', { cond, a, b }, t);
    }
    return cond;
  }

  private coalesce(): Node {
    const left = this.binary(0);
    if (this.isOp('??')) { const t = this.tok; this.i++; return this.node('bin', { op: '??', l: left, r: this.coalesce() }, t); }
    return left;
  }

  private static LEVELS: string[][] = [['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '>', '<=', '>=', 'is', 'as'], ['<<', '>>'], ['+', '-'], ['*', '/', '%']];

  /** '<' '<' / '>' '>' colados formam um deslocamento (o lexer separa por causa dos genéricos) */
  private shiftOp(): string | null {
    const t = this.tok;
    if (t.t !== 'op' || (t.v !== '<' && t.v !== '>')) return null;
    const n = this.peek();
    if (n.t !== 'op' || n.v !== t.v || n.space) return null;
    // >>= / <<= ficam para a atribuição
    const n2 = this.toks[this.i + 2];
    if (n2 && n2.t === 'op' && (n2.v === '=' || n2.v === '==') && !n2.space) return null;
    return t.v + t.v;
  }

  private binary(level: number): Node {
    if (level >= Parser.LEVELS.length) return this.unary();
    let left = this.binary(level + 1);
    const ops = Parser.LEVELS[level];
    for (;;) {
      const t = this.tok;
      if (ops[0] === '<<') {
        const sh = this.shiftOp();
        if (!sh) break;
        this.i += 2;
        left = this.node('bin', { op: sh, l: left, r: this.binary(level + 1) }, t);
        continue;
      }
      if ((t.v === '<' || t.v === '>') && this.shiftOp()) break;
      if (!((t.t === 'op' || t.t === 'id') && ops.includes(t.v))) break;
      if (t.v === 'is' || t.v === 'as') {
        this.i++;
        if (t.v === 'is') { left = this.node('isPat', { e: left, pat: this.pattern() }, t); continue; }
        const type = this.parseType();
        left = this.node('as', { e: left, type }, t);
        continue;
      }
      this.i++;
      const right = this.binary(level + 1);
      left = this.node('bin', { op: t.v, l: left, r: right }, t);
    }
    return left;
  }

  private unary(): Node {
    const t = this.tok;
    if (t.t === 'op' && ['-', '+', '!', '~'].includes(t.v)) { this.i++; return this.node('unary', { op: t.v, e: this.unary() }, t); }
    // índice a partir do fim: ^1
    if (t.t === 'op' && t.v === '^') { this.i++; return this.node('fromEnd', { e: this.unary() }, t); }
    if (this.is('throw')) { this.i++; return this.node('throwExpr', { e: this.unary() }, t); }
    if (t.t === 'op' && (t.v === '++' || t.v === '--')) { this.i++; return this.node('preinc', { op: t.v, e: this.unary() }, t); }
    if (this.is('await')) { this.i++; return this.unary(); }
    // cast: (Tipo)expr
    if (this.isOp('(')) {
      const save = this.i;
      this.i++;
      const type = this.tryType();
      if (type && this.isOp(')')) {
        const next = this.peek();
        const base = type.replace(/\?$/, '');
        const primitive = PREDEF.has(base);
        const castable = next.t === 'id' && !['is', 'as'].includes(next.v) || next.t === 'num' || next.t === 'str' || next.t === 'istr' || (next.t === 'op' && (next.v === '(' || next.v === '!' || next.v === '~' || (primitive && (next.v === '-' || next.v === '+'))));
        if (castable && (primitive || /^[A-Z]/.test(base.split('.').pop()!))) {
          this.i++;
          return this.node('cast', { type: base, e: this.unary() }, t);
        }
      }
      this.i = save;
    }
    return this.postfix(this.primary());
  }

  private postfix(e: Node): Node {
    for (;;) {
      const t = this.tok;
      if (this.is('switch') && this.isOp('{', this.peek())) {
        this.i += 2;
        const arms: { pat: Node; guard: Node | null; value: Node }[] = [];
        while (!this.isOp('}')) {
          const pat = this.pattern();
          const guard = this.is('when') ? (this.i++, this.expr()) : null;
          this.expect('=>');
          arms.push({ pat, guard, value: this.expr() });
          if (!this.accept(',')) break;
        }
        this.expect('}');
        e = this.node('switchExpr', { e, arms }, t);
        continue;
      }
      if (this.isOp('.') || this.isOp('?.')) {
        const nullSafe = t.v === '?.';
        this.i++;
        const name = this.tok.v; this.i++;
        let typeArgs: string[] | null = null;
        if (this.isOp('<')) {
          const save = this.i;
          typeArgs = this.tryTypeArgs();
          if (typeArgs && !this.isOp('(')) { this.i = save; typeArgs = null; }
        }
        e = this.node('member', { e, name, nullSafe, typeArgs }, t);
        continue;
      }
      if (nullSafeIndex(this, t)) {
        this.i++;
        const nullSafe = t.v === '?';
        if (nullSafe) this.i++;
        const args: Node[] = [this.indexArg()];
        while (this.accept(',')) args.push(this.indexArg());
        this.expect(']');
        e = this.node('index', { e, args, nullSafe }, t);
        continue;
      }
      if (this.isOp('(')) {
        const args = this.parseArgs();
        e = this.node('call', { callee: e, args }, t);
        continue;
      }
      if (t.t === 'op' && (t.v === '++' || t.v === '--')) { this.i++; e = this.node('postinc', { op: t.v, e }, t); continue; }
      // record/struct with { X = 1 }
      if (this.is('with') && this.isOp('{', this.peek())) {
        this.i += 2;
        const inits: { name: string; value: Node }[] = [];
        while (!this.isOp('}')) { const name = this.ident(); this.expect('='); inits.push({ name, value: this.expr() }); if (!this.accept(',')) break; }
        this.expect('}');
        e = this.node('withExpr', { e, inits }, t);
        continue;
      }
      if (this.isOp('!') && (this.isOp('.', this.peek()) || this.isOp(';', this.peek()) || this.isOp(')', this.peek()))) { this.i++; continue; } // null-forgiving
      return e;
    }
  }

  /** argumento de indexador, aceitando intervalo: a[1..], a[..^1], a[i..j] */
  private indexArg(): Node {
    const t = this.tok;
    if (this.accept('..')) return this.node('range', { a: null, b: this.isOp(']') || this.isOp(',') ? null : this.expr() }, t);
    const a = this.expr();
    if (this.accept('..')) return this.node('range', { a, b: this.isOp(']') || this.isOp(',') ? null : this.expr() }, t);
    return a;
  }

  parseArgs(): Node[] {
    this.expect('(');
    const args: Node[] = [];
    while (!this.isOp(')')) {
      let name: string | null = null;
      if (this.isIdent() && this.isOp(':', this.peek())) { name = this.ident(); this.i++; }
      let mod: string | null = null;
      if (this.is('ref') || this.is('out') || this.is('in')) {
        mod = this.tok.v; this.i++;
        if (mod === 'out' && (this.is('var') || (this.isIdent() && this.isIdent(this.peek())))) {
          const type = this.parseType();
          const declName = this.ident();
          args.push(this.node('outDecl', { type, name: declName, argName: name }));
          if (!this.accept(',')) break;
          continue;
        }
      }
      const v = this.expr();
      args.push(name || mod ? { ...v, argName: name, argMod: mod } : v);
      if (!this.accept(',')) break;
    }
    this.expect(')');
    return args;
  }

  private primary(): Node {
    const t = this.tok;
    switch (t.t) {
      case 'num': this.i++; return this.node('lit', { v: t.n, isInt: t.isInt }, t);
      case 'str': this.i++; return this.node('lit', t.isChar ? { v: t.v, isChar: true } : { v: t.v }, t);
      case 'istr': {
        this.i++;
        const parts = t.parts!.map((p) => typeof p === 'string' ? p : { e: this.subExpr(p), fmt: p.fmt, align: p.align });
        return this.node('interp', { parts }, t);
      }
      case 'op':
        if (t.v === '(') {
          this.i++;
          const elemName = () => (this.isIdent() && this.isOp(':', this.peek()) ? (this.i += 2, this.toks[this.i - 2].v) : null);
          const n0 = elemName();
          const e = this.expr();
          if (this.isOp(',')) { // tupla
            const items = [e];
            const names: (string | null)[] = [n0];
            while (this.accept(',')) { names.push(elemName()); items.push(this.expr()); }
            this.expect(')');
            return this.node('tuple', { items, names }, t);
          }
          this.expect(')');
          return this.node('paren', { e }, t);
        }
        if (t.v === '[') { // collection expression C# 12: [1, 2]
          this.i++;
          const items: Node[] = [];
          while (!this.isOp(']')) { items.push(this.expr()); if (!this.accept(',')) break; }
          this.expect(']');
          return this.node('newArray', { type: '', size: null, items }, t);
        }
        break;
      case 'id':
        switch (t.v) {
          case 'true': this.i++; return this.node('lit', { v: true }, t);
          case 'false': this.i++; return this.node('lit', { v: false }, t);
          case 'null': this.i++; return this.node('lit', { v: null }, t);
          case 'this': this.i++; return this.node('this', {}, t);
          case 'base': this.i++; return this.node('base', {}, t);
          case 'new': return this.newExpr();
          case 'default': this.i++; if (this.accept('(')) { const ty = this.parseType(); this.expect(')'); return this.node('default', { type: ty }, t); } return this.node('lit', { v: null }, t);
          case 'typeof': this.i++; this.expect('('); { const ty = this.parseType(); this.expect(')'); return this.node('lit', { v: ty }, t); }
          case 'nameof': this.i++; this.expect('('); { const e = this.expr(); this.expect(')'); return this.node('lit', { v: e.name ?? e.id ?? '' }, t); }
          case 'sizeof': this.i++; this.skipBalanced('(', ')'); return this.node('lit', { v: 4, isInt: true }, t);
        }
        if (this.isIdent() || PREDEF.has(t.v)) {
          this.i++;
          let typeArgs: string[] | null = null;
          if (this.isOp('<')) {
            const save = this.i;
            typeArgs = this.tryTypeArgs();
            // genérico só se seguido de ( ou . (ex.: List<int>.Count não é comum; Load<T>(...))
            if (typeArgs && !this.isOp('(') && !this.isOp('.')) { this.i = save; typeArgs = null; }
          }
          return this.node('id', { id: t.v, typeArgs }, t);
        }
    }
    this.err(`expressão esperada, encontrado '${t.v || t.t}'`);
  }

  private subExpr(p: InterpPart): Node {
    const sub = new Parser(p.src, this.file);
    // corrige a linha dos tokens para a linha original
    for (const tk of sub.toks) tk.line += p.line - 1;
    const e = sub.expr();
    return e;
  }

  private newExpr(): Node {
    const t = this.tok;
    this.i++;
    // new[] { ... }
    if (this.isOp('[')) {
      this.i++; while (this.accept(',')); this.expect(']');
      const items = this.initItems();
      return this.node('newArray', { type: '', size: null, items }, t);
    }
    // new() { } (tipo-alvo)
    if (this.isOp('(')) {
      const args = this.parseArgs();
      const init = this.isOp('{') ? this.objectInit() : null;
      return this.node('new', { type: '', args, init }, t);
    }
    if (this.isOp('{')) { // tipo anônimo
      return this.node('new', { type: 'object', args: [], init: this.objectInit() }, t);
    }
    // tipo sem sufixo de array
    let name = this.ident();
    while (this.isOp('.') && this.peek().t === 'id') { this.i++; name += '.' + this.ident(); }
    if (this.isOp('<')) { const a = this.tryTypeArgs(); if (a) name += `<${a.join(',')}>`; }
    if (this.isOp('[')) {
      this.i++;
      let size: Node | null = null;
      const dims: Node[] = [];
      let rank = 1;
      if (!this.isOp(']') && !this.isOp(',')) { size = this.expr(); dims.push(size); }
      while (this.accept(',')) { rank++; if (!this.isOp(']')) dims.push(this.expr()); }
      this.expect(']');
      while (this.isOp('[')) { this.i++; let r = ''; while (this.accept(',')) r += ','; this.expect(']'); name += `[${r}]`; }
      const items = this.isOp('{') ? this.initItems() : null;
      if (rank > 1) return this.node('newArray2', { type: name, dims, items, rank }, t);
      return this.node('newArray', { type: name, size, items }, t);
    }
    const args = this.isOp('(') ? this.parseArgs() : [];
    const init = this.isOp('{') ? this.objectInit() : null;
    return this.node('new', { type: name, args, init }, t);
  }

  private initItems(): Node[] {
    this.expect('{');
    const items: Node[] = [];
    while (!this.isOp('}')) {
      items.push(this.isOp('{') ? this.arrayInitializer('') : this.expr());
      if (!this.accept(',')) break;
    }
    this.expect('}');
    return items;
  }

  /** { X = 1, Y = 2 } (objeto) ou { a, b } (coleção) ou { [k] = v } / { {k, v} } (dicionário) */
  private objectInit(): Node {
    const t = this.tok;
    this.expect('{');
    const members: { name: string; value: Node }[] = [];
    const items: Node[] = [];
    const keyed: { key: Node; value: Node }[] = [];
    while (!this.isOp('}')) {
      if (this.isIdent() && this.isOp('=', this.peek())) {
        const name = this.ident(); this.i++;
        members.push({ name, value: this.isOp('{') ? this.objectInitOrArray() : this.expr() });
      } else if (this.isOp('[')) {
        this.i++; const key = this.expr(); this.expect(']'); this.expect('=');
        keyed.push({ key, value: this.expr() });
      } else if (this.isOp('{')) {
        this.i++; const key = this.expr(); this.expect(','); const value = this.expr(); this.expect('}');
        keyed.push({ key, value });
      } else items.push(this.expr());
      if (!this.accept(',')) break;
    }
    this.expect('}');
    return this.node('init', { members, items, keyed }, t);
  }
  private objectInitOrArray(): Node { return this.objectInit(); }

  /** "{ 1, 2, 3 }" após "int[] a =" */
  arrayInitializer(type: string): Node {
    const t = this.tok;
    const items = this.initItems();
    const m = /\[(,+)\]$/.exec(type);
    if (m) return this.node('newArray2', { type: type.slice(0, -m[0].length), dims: [], items, rank: m[1].length + 1 }, t);
    return this.node('newArray', { type: type.replace(/\[\]$/, ''), size: null, items }, t);
  }
}

function nullSafeIndex(p: any, t: Token): boolean {
  if (t.t === 'op' && t.v === '[') return true;
  return t.t === 'op' && t.v === '?' && p.isOp('[', p.peek());
}

export function parseFile(src: string, file: string): CompilationUnit {
  return new Parser(src, file).parseUnit();
}

export function parseExpression(src: string, file = '<repl>'): Node {
  const p = new Parser(src, file);
  return p.expr();
}

export function parseStatements(src: string, file = '<repl>'): Node[] {
  const p = new Parser('{' + src + '\n}', file);
  return p.block().body;
}
