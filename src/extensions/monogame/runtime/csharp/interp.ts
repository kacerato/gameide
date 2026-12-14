/**
 * Interpretador tree-walking para o subset de C# do parser.ts.
 * As APIs do MonoGame/.NET vêm de um "host" (xna.ts): objetos JS cujos membros
 * PascalCase são chamados diretamente (obj.Draw(...), Keyboard.GetState()).
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { FieldDecl, MethodDecl, Node, PropDecl, TypeDecl } from './parser';
import { parseExpression, parseStatements } from './parser';

/* ------------------------------------------------------------ runtime values */

export class CsException extends Error {
  constructor(public csType: string, message: string, public payload: any = null) { super(message); }
  get Message() { return this.message; }
  get StackTrace() { return ''; }
  override toString() { return `${this.csType}: ${this.message}`; }
}

export class RtClass {
  statics: Record<string, any> = {};
  staticsReady = false;
  base: RtClass | null = null;
  hostBase: string | null = null;
  outer: RtClass | null = null;
  enumValues: Record<string, number> | null = null;
  constructor(public decl: TypeDecl) {}
  get name() { return this.decl.name; }
  get isStruct() { return this.decl.kind === 'struct'; }
  findMethods(name: string): MethodDecl[] {
    const out: MethodDecl[] = [];
    for (let c: RtClass | null = this; c; c = c.base) for (const m of c.decl.methods) if (m.name === name) out.push(m);
    return out;
  }
  findField(name: string): { cls: RtClass; f: FieldDecl } | null {
    for (let c: RtClass | null = this; c; c = c.base) { const f = c.decl.fields.find((x) => x.name === name); if (f) return { cls: c, f }; }
    return null;
  }
  findProp(name: string): { cls: RtClass; p: PropDecl } | null {
    for (let c: RtClass | null = this; c; c = c.base) { const p = c.decl.props.find((x) => x.name === name); if (p) return { cls: c, p }; }
    return null;
  }
  isSubclassOf(name: string): boolean {
    for (let c: RtClass | null = this; c; c = c.base) { if (c.name === name || c.decl.bases.includes(name)) return true; if (!c.base && c.hostBase === name) return true; }
    return false;
  }
}

export class CsObject {
  f: Record<string, any> = Object.create(null);
  host: any = null;
  /** argumentos genéricos da instância: new Pool<Bala>() -> { T: 'Bala' } */
  typeArgs?: Record<string, string>;
  constructor(public cls: RtClass) {}
  toString() { return this.cls.name; }
}

export class TypeRef { constructor(public cls: RtClass) {} }
export class NamespaceRef { constructor(public name: string) {} }
/** argumentos nomeados repassados a métodos do host */
export class NamedArgs { constructor(public named: Record<string, any>) {} }
/** argumentos genéricos da chamada de host em andamento (ex.: Load<Texture2D>) */
export const callInfo: { typeArgs: string[] | null } = { typeArgs: null };
/** caixa para parâmetros out/ref de métodos do host */
export class OutBox { v: any = null; }

interface Ref { v: any; t: string }
class Scope {
  vars = new Map<string, Ref>();
  constructor(public parent: Scope | null) {}
  find(name: string): Ref | undefined {
    for (let s: Scope | null = this; s; s = s.parent) { const r = s.vars.get(name); if (r) return r; }
    return undefined;
  }
  declare(name: string, v: any, t: string): Ref { const r = { v, t }; this.vars.set(name, r); return r; }
}

interface Frame { self: CsObject | null; cls: RtClass | null; name: string; file: string; line: number; ret?: any; localFns?: Map<string, { m: MethodDecl; scope: Scope }>; yields?: any[]; typeArgs?: Record<string, string> }

/** hierarquia das exceções do BCL (para catch (ArgumentException) pegar ArgumentNullException) */
const EXC_PARENT: Record<string, string> = {
  ArgumentNullException: 'ArgumentException', ArgumentOutOfRangeException: 'ArgumentException', ArgumentException: 'SystemException',
  FileNotFoundException: 'IOException', DirectoryNotFoundException: 'IOException', EndOfStreamException: 'IOException', IOException: 'SystemException',
  KeyNotFoundException: 'SystemException', IndexOutOfRangeException: 'SystemException', NullReferenceException: 'SystemException', InvalidOperationException: 'SystemException',
  ObjectDisposedException: 'InvalidOperationException', NotSupportedException: 'SystemException', NotImplementedException: 'SystemException', FormatException: 'SystemException',
  InvalidCastException: 'SystemException', DivideByZeroException: 'ArithmeticException', OverflowException: 'ArithmeticException', ArithmeticException: 'SystemException',
  StackOverflowException: 'SystemException', ContentLoadException: 'Exception', SystemException: 'Exception',
};

/** System.Type mínimo (GetType()): compara igual a typeof(X), que chega como o nome */
export class CsType {
  static csName = 'Type';
  constructor(public Name: string) {}
  get FullName() { return this.Name; }
  get __struct() { return true; }
  __clone() { return this; }
  Equals(o: any) { return o instanceof CsType ? o.Name === this.Name : typeof o === 'string' && o.split('.').pop() === this.Name; }
  ToString() { return this.Name; }
  toString() { return this.Name; }
}

/** índice ^n (a partir do fim) */
export class CsIndex { static csName = 'Index'; constructor(public v: number, public fromEnd: boolean) {} }
/** intervalo a..b */
export class CsRange { static csName = 'Range'; constructor(public a: CsIndex | null, public b: CsIndex | null) {} }

/** resultado de um método iterador (yield return), avaliado de uma vez */
export class CsEnumerable {
  static csName = 'IEnumerable';
  private i = -1;
  constructor(public items: any[]) {}
  [Symbol.iterator]() { return this.items[Symbol.iterator](); }
  GetEnumerator() { return new CsEnumerable(this.items); }
  MoveNext() { return ++this.i < this.items.length; }
  get Current() { return this.items[this.i]; }
  Reset() { this.i = -1; }
  Dispose() { /* nada */ }
}

/** o corpo usa yield? (não entra em lambdas/funções locais; cacheado no nó) */
function hasYield(n: any): boolean {
  if (n._yield !== undefined) return n._yield;
  const walk = (x: any): boolean => {
    if (!x || typeof x !== 'object') return false;
    if (Array.isArray(x)) return x.some(walk);
    if (x.k === 'yield' || x.k === 'yieldBreak') return true;
    if (x.k === 'lambda' || x.k === 'localFn') return false;
    for (const key in x) { if (key[0] === '_') continue; const v = x[key]; if (v && typeof v === 'object' && walk(v)) return true; }
    return false;
  };
  return (n._yield = walk(n));
}

const NORMAL = 0, BREAK = 1, CONTINUE = 2, RETURN = 3;

const INT_TYPES = new Set(['int', 'long', 'short', 'byte', 'sbyte', 'uint', 'ulong', 'ushort', 'Int32', 'Int64', 'char']);
const FLOAT_TYPES = new Set(['float', 'double', 'decimal', 'Single', 'Double']);

export interface Host {
  /** tipo global (Vector2, Keyboard, Math...) */
  global(name: string): any;
  construct(type: string, typeArgs: string[], args: any[], argInts: boolean[]): any;
  /** valor padrão para o tipo (structs do host) */
  defaultOf(type: string): any;
  /** cria o objeto-base nativo de uma classe que herda de um tipo do host (Game...) */
  createBase(type: string, self: CsObject, args: any[]): any;
  /** campos/props inteiros conhecidos do host: "Rectangle.X" */
  intMember(owner: any, name: string): boolean;
  /** métodos utilitários para strings/números/arrays (LINQ etc.) */
  callPrimitive(v: any, name: string, args: any[]): { ok: boolean; v?: any };
  getPrimitive(v: any, name: string): { ok: boolean; v?: any };
  log(level: 'log' | 'warn' | 'error', msg: string, file?: string, line?: number): void;
}

export interface Loc { file: string; line: number; name: string }

export function csTypeName(v: any): string {
  if (v === null || v === undefined) return 'null';
  if (v instanceof CsObject) return v.cls.name;
  if (typeof v === 'number') return Number.isInteger(v) ? 'Int32' : 'Single';
  if (typeof v === 'string') return 'String';
  if (typeof v === 'boolean') return 'Boolean';
  if (Array.isArray(v)) return 'Array';
  if (v instanceof CsException) return v.csType;
  return v.constructor?.csName ?? v.constructor?.name ?? 'Object';
}

function fmtNumber(v: number, fmt: string): string {
  const m = /^([FfNnDdPpXxEeGgCc])(\d*)$/.exec(fmt);
  if (m) {
    const p = m[2] === '' ? undefined : +m[2];
    switch (m[1].toUpperCase()) {
      case 'F': return v.toFixed(p ?? 2);
      case 'N': return v.toLocaleString('en-US', { minimumFractionDigits: p ?? 2, maximumFractionDigits: p ?? 2 });
      case 'D': return Math.trunc(v).toString().padStart(p ?? 0, '0');
      case 'P': return (v * 100).toFixed(p ?? 2) + ' %';
      case 'X': return Math.trunc(v).toString(16).toUpperCase().padStart(p ?? 0, '0');
      case 'E': return v.toExponential(p ?? 6);
      case 'C': return '$' + v.toFixed(p ?? 2);
      default: return String(v);
    }
  }
  // formato customizado: "0.00", "#.#", "000"
  const [int, frac = ''] = fmt.split('.');
  const minFrac = (frac.match(/0/g) ?? []).length, maxFrac = frac.length;
  let s = v.toFixed(maxFrac);
  if (maxFrac > minFrac) s = s.replace(new RegExp(`0{1,${maxFrac - minFrac}}$`), '').replace(/\.$/, '');
  const minInt = (int.match(/0/g) ?? []).length;
  const [a, b] = s.split('.');
  const neg = a.startsWith('-');
  const digits = (neg ? a.slice(1) : a).padStart(minInt, '0');
  return (neg ? '-' : '') + digits + (b !== undefined ? '.' + b : '');
}

export class Interpreter {
  classes = new Map<string, RtClass>();
  /** `using static X;` (nomes de tipo) */
  staticUsings: string[] = [];
  private extensions = new Map<string, { m: MethodDecl; cls: RtClass }[]>();
  private delegateCache = new WeakMap<object, Map<string, any>>();
  private frames: Frame[] = [];
  private curLine = 0;
  private curFile = '';
  /** contagem de passos para detectar loops infinitos */
  private steps = 0;
  stepLimit = 50_000_000;
  constructor(public host: Host) {}

  /* ----------------------------------------------------------- loading */
  /** junta as partes de um `partial class` espalhadas em vários arquivos (mesmo namespace e nome) */
  private mergePartials(types: TypeDecl[]): TypeDecl[] {
    const seen = new Map<string, number>();
    const out: TypeDecl[] = [];
    for (const t of types) {
      const k = (t.namespace ?? '') + '.' + t.name;
      const i = seen.get(k);
      const a = i === undefined ? null : out[i];
      if (!a || a.kind !== t.kind || t.kind === 'enum') { seen.set(k, out.length); out.push(t); continue; }
      out[i!] = {
        ...a, base: a.base ?? t.base, bases: [...a.bases, ...t.bases.filter((b) => !a.bases.includes(b))],
        fields: [...a.fields, ...t.fields], props: [...a.props, ...t.props], methods: [...a.methods, ...t.methods],
        ctors: [...a.ctors, ...t.ctors], nested: [...a.nested, ...t.nested], indexers: [...a.indexers, ...t.indexers],
      };
    }
    return out;
  }

  load(types: TypeDecl[]) {
    types = this.mergePartials(types);
    const all: { d: TypeDecl; outer: RtClass | null }[] = [];
    const walk = (d: TypeDecl, outer: RtClass | null) => {
      const prev = this.classes.get(d.name);
      const cls = prev ?? new RtClass(d);
      if (prev) { prev.decl = d; prev.enumValues = null; }
      cls.outer = outer;
      this.classes.set(d.name, cls);
      all.push({ d, outer });
      for (const n of d.nested) walk(n, cls);
    };
    for (const t of types) walk(t, null);
    for (const { d } of all) {
      const cls = this.classes.get(d.name)!;
      cls.base = null; cls.hostBase = null;
      if (d.base) {
        const b = this.classes.get(d.base);
        if (b && b !== cls && b.decl.kind !== 'interface') cls.base = b;
        else if (this.host.global(d.base) !== undefined || ['Game', 'GameComponent', 'DrawableGameComponent'].includes(d.base)) cls.hostBase = d.base;
      }
      if (d.kind === 'enum') this.initEnum(cls);
    }
    // métodos de extensão: static ... Foo(this Tipo x, ...)
    this.extensions.clear();
    for (const c of this.classes.values()) for (const m of c.decl.methods) if (m.isStatic && m.params[0]?.isThis) {
      (this.extensions.get(m.name) ?? this.extensions.set(m.name, []).get(m.name)!).push({ m, cls: c });
    }
    // hot reload: novos campos estáticos recebem inicializador
    for (const { d } of all) {
      const cls = this.classes.get(d.name)!;
      if (!cls.staticsReady) continue;
      for (const f of d.fields) if (f.isStatic && !(f.name in cls.statics)) cls.statics[f.name] = f.init ? this.evalIn(f.init, null, cls, f.type) : this.host.defaultOf(f.type);
    }
  }

  private initEnum(cls: RtClass) {
    const vals: Record<string, number> = {};
    let next = 0;
    for (const m of cls.decl.enumMembers ?? []) {
      if (m.value) {
        const fr: Frame = { self: null, cls, name: cls.name, file: cls.decl.file, line: cls.decl.line };
        this.frames.push(fr);
        try { next = this.eval(m.value, withEnum(new Scope(null), vals)); } finally { this.frames.pop(); }
      }
      vals[m.name] = next++;
    }
    cls.enumValues = vals;
  }

  findGameClass(): RtClass | null {
    for (const c of this.classes.values()) if (c.isSubclassOf('Game') && c.decl.kind === 'class') return c;
    return null;
  }

  /* ------------------------------------------------------------ errors */
  get location(): Loc { return { file: this.curFile, line: this.curLine, name: this.frames[this.frames.length - 1]?.name ?? '' }; }
  stack(): Loc[] {
    const out: Loc[] = [];
    for (let i = this.frames.length - 1; i >= 0; i--) {
      const f = this.frames[i];
      out.push({ file: f.file, line: i === this.frames.length - 1 ? this.curLine : f.line, name: (f.cls ? f.cls.name + '.' : '') + f.name });
    }
    return out;
  }
  private fail(type: string, msg: string): never { throw new CsException(type, msg); }
  /** guarda a pilha C# no erro na primeira vez que ele atravessa um frame */
  annotate(e: any): any {
    const err = e instanceof CsException ? e : e instanceof Error && (e as any).file ? e : this.wrapJsError(e);
    if (!(err as any).csStack) (err as any).csStack = this.stack();
    return err;
  }

  /* --------------------------------------------------- objects & calls */
  private ensureStatics(cls: RtClass) {
    if (cls.staticsReady) return;
    cls.staticsReady = true;
    for (const f of cls.decl.fields) if (f.isStatic) cls.statics[f.name] = f.init ? this.evalIn(f.init, null, cls, f.type) : this.host.defaultOf(f.type);
    for (const p of cls.decl.props) if (p.isStatic && p.auto) cls.statics['$p_' + p.name] = p.init ? this.evalIn(p.init, null, cls, p.type) : this.host.defaultOf(p.type);
    const sctor = cls.decl.ctors.find((c) => c.isStatic);
    if (sctor) this.invoke(sctor, null, cls, []);
  }

  private evalIn(node: Node, self: CsObject | null, cls: RtClass, type: string): any {
    const fr: Frame = { self, cls, name: '<init>', file: cls.decl.file, line: node.line };
    this.frames.push(fr);
    const pl = this.curLine, pf = this.curFile;
    this.curLine = node.line; this.curFile = node.file;
    try { return this.coerce(this.evalWithTarget(node, new Scope(null), type), type); } finally { this.frames.pop(); this.curLine = pl; this.curFile = pf; }
  }

  instantiate(cls: RtClass, args: any[], named?: Record<string, any>, typeArgs?: Record<string, string>): CsObject {
    if (cls.decl.kind === 'enum' || cls.decl.isStatic) this.fail('InvalidOperationException', `não é possível instanciar ${cls.name}`);
    this.ensureStatics(cls);
    const obj = new CsObject(cls);
    if (typeArgs) obj.typeArgs = typeArgs;
    this.construct(obj, cls, args, named);
    return obj;
  }

  private initFields(obj: CsObject, cls: RtClass) {
    const dt = (t: string) => this.host.defaultOf(obj.typeArgs?.[t.replace(/\?$/, '')] ?? t);
    for (const f of cls.decl.fields) if (!f.isStatic) obj.f[f.name] = f.init ? this.evalIn(f.init, obj, cls, f.type) : dt(f.type);
    for (const p of cls.decl.props) if (!p.isStatic && p.auto) obj.f['$p_' + p.name] = p.init ? this.evalIn(p.init, obj, cls, p.type) : dt(p.type);
  }

  private construct(obj: CsObject, cls: RtClass, args: any[], named?: Record<string, any>) {
    this.initFields(obj, cls);
    const ctors = cls.decl.ctors.filter((c) => !c.isStatic);
    const ctor = ctors.length ? this.pickOverload(ctors, args, named) : null;
    if (ctors.length && !ctor) this.fail('MissingMethodException', `${cls.name} não tem construtor com ${args.length} argumento(s)`);
    const scope = new Scope(null);
    const fr: Frame = { self: obj, cls, name: '.ctor', file: cls.decl.file, line: ctor?.line ?? cls.decl.line };
    this.frames.push(fr);
    try {
      if (ctor) this.bindParams(ctor, args, scope, named);
      let baseArgs: any[] = [];
      let thisCall = false;
      if (ctor?.init) {
        const vals = ctor.init.args.map((a: Node) => this.eval(a, scope));
        if (ctor.init.kind === 'this') { thisCall = true; this.frames.pop(); try { this.construct(obj, cls, vals); } finally { this.frames.push(fr); } }
        else baseArgs = vals;
      }
      if (!thisCall) {
        if (cls.base) this.construct(obj, cls.base, baseArgs);
        else if (cls.hostBase && !obj.host) obj.host = this.host.createBase(cls.hostBase, obj, baseArgs);
      }
      if (ctor?.body) this.execBlock(ctor.body, scope);
    } catch (e: any) {
      throw this.annotate(e);
    } finally { this.frames.pop(); }
  }

  private argScore(m: MethodDecl, args: any[]): number {
    let s = 0;
    m.params.forEach((p, i) => {
      if (i >= args.length) return;
      const a = args[i], t = p.type.replace(/\?$/, '');
      if (a === null) return;
      if (typeof a === 'number') s += INT_TYPES.has(t) || FLOAT_TYPES.has(t) ? 2 : -3;
      else if (typeof a === 'string') s += t === 'string' || t === 'String' ? 2 : -3;
      else if (typeof a === 'boolean') s += t === 'bool' ? 2 : -3;
      else if (csTypeName(a) === t.replace(/<.*$/, '')) s += 3;
      else if (a instanceof CsObject && a.cls.isSubclassOf(t)) s += 2;
    });
    return s;
  }

  private pickOverload(ms: MethodDecl[], args: any[], named?: Record<string, any>): MethodDecl | null {
    const nNamed = named ? Object.keys(named).length : 0;
    const fits = ms.filter((m) => {
      const req = m.params.filter((p) => !p.def && !p.params).length;
      const max = m.params.some((p) => p.params) ? Infinity : m.params.length;
      return args.length + nNamed >= req && args.length <= max;
    });
    if (fits.length <= 1) return fits[0] ?? null;
    return fits.map((m) => ({ m, s: this.argScore(m, args) - Math.abs(m.params.length - args.length) * 0.1 })).sort((a, b) => b.s - a.s)[0].m;
  }

  private bindParams(m: MethodDecl, args: any[], scope: Scope, named?: Record<string, any>, refs?: (Ref | null)[]) {
    m.params.forEach((p, i) => {
      if (p.params) { scope.declare(p.name, args.slice(i), p.type); return; }
      if (refs?.[i] && (p.mod === 'ref' || p.mod === 'out')) { scope.vars.set(p.name, refs[i]!); return; }
      let v: any;
      if (i < args.length) v = args[i];
      else if (named && p.name in named) v = named[p.name];
      else if (p.def) v = this.eval(p.def, scope);
      else v = this.host.defaultOf(p.type);
      scope.declare(p.name, this.coerce(this.copy(v), p.type), p.type);
    });
  }

  /** chama um método do usuário */
  invoke(m: MethodDecl, self: CsObject | null, cls: RtClass, args: any[], named?: Record<string, any>, refs?: (Ref | null)[]): any {
    if (this.frames.length > 400) this.fail('StackOverflowException', 'recursão muito profunda');
    const scope = new Scope(null);
    const fr: Frame = { self, cls, name: m.name, file: m.file, line: m.line };
    if (this.nextTypeArgs) { if (m.typeParams) fr.typeArgs = Object.fromEntries(m.typeParams.map((p, i) => [p, this.nextTypeArgs![i]])); this.nextTypeArgs = null; }
    const top = this.frames[this.frames.length - 1];
    if (top) top.line = this.curLine;
    const pl = this.curLine, pf = this.curFile;
    this.frames.push(fr);
    try {
      this.bindParams(m, args, scope, named, refs);
      if (!m.body) return undefined;
      const iter = hasYield(m.body);
      if (iter) fr.yields = [];
      const sig = this.execBlock(m.body, scope);
      if (iter) return new CsEnumerable(fr.yields!);
      return sig === RETURN ? fr.ret : undefined;
    } catch (e: any) {
      throw this.annotate(e);
    } finally {
      this.frames.pop();
      this.curLine = pl; this.curFile = pf;
    }
  }

  /** chamada virtual pelo nome (usada pelo host: Initialize/LoadContent/Update/Draw) */
  callVirtual(obj: CsObject, name: string, args: any[]): { found: boolean; v?: any } {
    const ms = obj.cls.findMethods(name);
    const m = this.pickOverload(ms, args);
    if (!m) return { found: false };
    const owner = this.ownerOf(obj.cls, m);
    return { found: true, v: this.invoke(m, obj, owner, args) };
  }

  private ownerOf(cls: RtClass, m: MethodDecl): RtClass {
    for (let c: RtClass | null = cls; c; c = c.base) if (c.decl.methods.includes(m)) return c;
    return cls;
  }

  /* ------------------------------------------------------- statements */
  execBlock(block: Node, scope: Scope): number {
    const inner = new Scope(scope);
    for (const s of block.body) {
      const r = this.exec(s, inner);
      if (r !== NORMAL) return r;
    }
    return NORMAL;
  }

  exec(s: Node, scope: Scope): number {
    this.curLine = s.line; this.curFile = s.file;
    if (++this.steps > this.stepLimit) { this.steps = 0; this.fail('TimeoutException', 'execução longa demais (loop infinito?)'); }
    switch (s.k) {
      case 'block': return this.execBlock(s, scope);
      case 'exprStmt': this.eval(s.e, scope); return NORMAL;
      case 'local': {
        for (const d of s.decls) {
          let t = s.type;
          let v: any;
          if (d.init) {
            v = this.evalWithTarget(d.init, scope, t);
            if (t === 'var') t = this.inferType(d.init, scope, v);
            v = this.coerce(this.copy(v), t);
          } else v = this.host.defaultOf(t);
          scope.declare(d.name, v, t);
        }
        return NORMAL;
      }
      case 'if': {
        if (this.truthy(this.eval(s.cond, scope))) return this.exec(s.then, new Scope(scope));
        if (s.els) return this.exec(s.els, new Scope(scope));
        return NORMAL;
      }
      case 'while': {
        while (this.truthy(this.eval(s.cond, scope))) {
          const r = this.exec(s.body, new Scope(scope));
          if (r === BREAK) break;
          if (r === RETURN) return r;
        }
        return NORMAL;
      }
      case 'do': {
        do {
          const r = this.exec(s.body, new Scope(scope));
          if (r === BREAK) break;
          if (r === RETURN) return r;
        } while (this.truthy(this.eval(s.cond, scope)));
        return NORMAL;
      }
      case 'for': {
        const fs = new Scope(scope);
        for (const i of s.init) this.exec(i, fs);
        for (;;) {
          if (s.cond && !this.truthy(this.eval(s.cond, fs))) break;
          const r = this.exec(s.body, new Scope(fs));
          if (r === BREAK) break;
          if (r === RETURN) return r;
          for (const st of s.step) this.eval(st, fs);
        }
        return NORMAL;
      }
      case 'foreach': {
        const coll = this.eval(s.coll, scope);
        if (coll == null) this.fail('NullReferenceException', 'foreach sobre null');
        const items = this.iterate(coll);
        for (const item of items) {
          const is = new Scope(scope);
          if (s.names) this.deconstructInto(s.names, item, is);
          else {
            const t = s.type === 'var' ? (typeof coll === 'string' ? 'char' : csTypeName(item)) : s.type;
            is.declare(s.name, this.coerce(this.copy(item), t), t);
          }
          const r = this.exec(s.body, is);
          if (r === BREAK) break;
          if (r === RETURN) return r;
        }
        return NORMAL;
      }
      case 'break': return BREAK;
      case 'continue': return CONTINUE;
      case 'return': {
        const fr = this.frames[this.frames.length - 1];
        fr.ret = s.e ? this.eval(s.e, scope) : undefined;
        return RETURN;
      }
      case 'throw': {
        if (!s.e) { const cur = this.caught[this.caught.length - 1]; if (cur) throw cur; }
        return this.doThrow(s.e ? this.eval(s.e, scope) : null);
      }
      case 'yield': {
        const fr = this.frames[this.frames.length - 1];
        if (!fr?.yields) this.fail('NotSupportedException', 'yield return fora de um método iterador');
        if (fr.yields.length >= 100000) this.fail('NotSupportedException', 'iterador com mais de 100000 itens: no preview web o yield é avaliado de uma vez (iteradores infinitos não são suportados)');
        fr.yields.push(this.copy(this.eval(s.e, scope)));
        return NORMAL;
      }
      case 'yieldBreak': return RETURN;
      case 'switch': {
        const d = this.eval(s.disc, scope);
        let start = -1;
        let matchScope: Scope = scope;
        for (let i = 0; i < s.sections.length && start < 0; i++) {
          for (const l of s.sections[i].labels) {
            if (l === 'default') continue;
            const ls = new Scope(scope);
            if (this.matchPattern(d, l.pat, ls) && (!l.guard || this.truthy(this.eval(l.guard, ls)))) { start = i; matchScope = ls; break; }
          }
        }
        if (start < 0) start = s.sections.findIndex((x: any) => x.labels.includes('default'));
        if (start < 0) return NORMAL;
        const ss = new Scope(matchScope);
        for (const st of s.sections[start].body) {
          const r = this.exec(st, ss);
          if (r === BREAK) return NORMAL;
          if (r !== NORMAL) return r;
        }
        return NORMAL;
      }
      case 'try': {
        try {
          return this.exec(s.body, scope);
        } catch (e: any) {
          const ex = e instanceof CsException ? e : this.wrapJsError(e);
          const val = ex.payload instanceof CsObject ? ex.payload : ex;
          let cs = new Scope(scope);
          const c = s.catches.find((c: any) => {
            if (!this.excMatches(ex, c.type)) return false;
            cs = new Scope(scope);
            if (c.name) cs.declare(c.name, val, c.type);
            return !c.filter || this.truthy(this.eval(c.filter, cs));
          });
          if (!c) throw ex;
          this.caught.push(ex);
          try { return this.exec(c.body, cs); } finally { this.caught.pop(); }
        } finally {
          if (s.fin) this.exec(s.fin, scope);
        }
      }
      case 'deconstruct': {
        this.deconstructInto(s.names, this.eval(s.e, scope), scope);
        return NORMAL;
      }
      case 'localFn': {
        const fr = this.frames[this.frames.length - 1];
        (fr.localFns ??= new Map()).set(s.m.name, { m: s.m, scope });
        return NORMAL;
      }
      case 'empty': return NORMAL;
    }
    this.fail('NotSupportedException', `instrução '${s.k}' não suportada`);
  }

  /* ---------------------------------------------------------- patterns */
  /** nome qualificado se o nó for id/membro simples ("State.Menu", "Enemy") */
  private dotted(n: Node): string | null {
    if (n.k === 'id') return n.id;
    if (n.k === 'member') { const b = this.dotted(n.e); return b ? b + '.' + n.name : null; }
    return null;
  }

  /** "Enemy" / "int" / "Vector2" usados como padrão de tipo (sem variável) */
  private patternType(n: Node, scope: Scope): string | null {
    const name = this.dotted(n);
    if (!name || scope.find(name)) return null;
    const short = name.split('.').pop()!;
    if (['int', 'float', 'double', 'bool', 'string', 'long', 'byte', 'char', 'object'].includes(short)) return short;
    const cls = this.classes.get(short);
    if (cls && !cls.enumValues && n.k === 'id') return short;
    if (cls && !cls.enumValues && n.k === 'member' && !this.classes.get(this.dotted(n.e)!.split('.').pop()!)?.enumValues) return short;
    const g = n.k === 'id' ? this.host.global(short) : undefined;
    if (typeof g === 'function' && isClass(g)) return short;
    return null;
  }

  matchPattern(v: any, p: Node, scope: Scope): boolean {
    switch (p.k) {
      case 'pAny': return true;
      case 'pVar': scope.declare(p.name, v, csTypeName(v)); return true;
      case 'pType': { const ok = this.isType(v, p.type); if (ok) scope.declare(p.bind, v, p.type); return ok; }
      case 'pNot': return !this.matchPattern(v, p.a, scope);
      case 'pAnd': return this.matchPattern(v, p.a, scope) && this.matchPattern(v, p.b, scope);
      case 'pOr': return this.matchPattern(v, p.a, scope) || this.matchPattern(v, p.b, scope);
      case 'pRel': {
        const r = this.eval(p.e, scope);
        if (typeof v !== 'number') return false;
        return p.op === '<' ? v < r : p.op === '>' ? v > r : p.op === '<=' ? v <= r : v >= r;
      }
      case 'pProps': {
        if (v == null || (p.type && !this.isType(v, p.type))) return false;
        for (const pr of p.props) if (!this.matchPattern(this.getMember(v, pr.name, true), pr.pat, scope)) return false;
        if (p.bind) scope.declare(p.bind, v, p.type ?? csTypeName(v));
        return true;
      }
      case 'pConst': {
        const t = this.patternType(p.e, scope);
        if (t) return this.isType(v, t);
        return this.csEquals(v, this.eval(p.e, scope));
      }
    }
    this.fail('NotSupportedException', `padrão '${p.k}' não suportado`);
  }

  private deconstructValues(v: any, n: number): any[] {
    if (v instanceof CsTuple) return v.items;
    if (Array.isArray(v)) return v;
    if (v instanceof CsObject) {
      const m = v.cls.findMethods('Deconstruct').find((x) => x.params.length === n);
      if (m) {
        const refs = m.params.map(() => ({ v: null as any, t: '' }));
        this.invoke(m, v, this.ownerOf(v.cls, m), refs.map(() => null), undefined, refs);
        return refs.map((r) => r.v);
      }
      if (v.cls.decl.isRecord) return v.cls.decl.props.slice(0, n).map((p) => v.f['$p_' + p.name]);
    }
    if (v && typeof v.Deconstruct === 'function') { const boxes = Array.from({ length: n }, () => new OutBox()); v.Deconstruct(...boxes); return boxes.map((b) => b.v); }
    this.fail('InvalidOperationException', `${csTypeName(v)} não pode ser desconstruído em ${n} valores`);
  }

  private deconstructInto(names: string[], v: any, scope: Scope) {
    const vals = this.deconstructValues(v, names.length);
    names.forEach((nm, i) => { if (nm !== '_') scope.declare(nm, this.copy(vals[i]), csTypeName(vals[i])); });
  }

  wrapJsError(e: any): CsException {
    if (e instanceof CsException) return e;
    const msg = String(e?.message ?? e);
    if (/Cannot read prop|of null|of undefined/.test(msg)) return new CsException('NullReferenceException', 'Object reference not set to an instance of an object. ' + msg);
    return new CsException(e?.csType ?? 'Exception', msg);
  }

  iterate(coll: any): any[] {
    if (Array.isArray(coll)) return coll.slice();
    if (typeof coll === 'string') return [...coll];
    if (coll && typeof coll[Symbol.iterator] === 'function') return [...coll];
    this.fail('InvalidCastException', `${csTypeName(coll)} não é enumerável`);
  }

  private doThrow(v: any): never {
    if (v instanceof CsException) throw v;
    // exceção do usuário (class MeuErro : Exception)
    if (v instanceof CsObject && v.host?.__exception) throw new CsException(v.cls.name, String(v.host.Message), v);
    if (v == null) throw new CsException('NullReferenceException', 'throw null');
    throw new CsException('Exception', String(v));
  }

  /* ------------------------------------------------------ type helpers */
  private inferType(init: Node, scope: Scope, v: any): string {
    if (typeof v === 'number') { const en = this.enumOf(init, scope); if (en) return en.name; return this.isInt(init, scope) ? 'int' : 'double'; }
    if (typeof v === 'string') return v.length === 1 && this.isChar(init, scope) ? 'char' : 'string';
    if (typeof v === 'boolean') return 'bool';
    if (v instanceof CsObject) return v.cls.name;
    if (init.k === 'new' && init.type) return init.type;
    return csTypeName(v);
  }

  coerce(v: any, t: string): any {
    if (v instanceof CsTuple && t && t.startsWith('(')) {
      const names = t.slice(1, -1).split(',').map((x) => { const p = x.trim().split(/\s+/); return p.length > 1 ? p[p.length - 1] : null; });
      if (names.some(Boolean)) return v.withNames(names);
    }
    if (typeof v === 'number' && t === 'char') return String.fromCharCode(v);
    if (typeof v === 'number' && INT_TYPES.has(t)) return Math.trunc(v);
    // char -> número (int x = 'a';)
    if (typeof v === 'string' && v.length === 1 && t !== 'char' && (INT_TYPES.has(t) || FLOAT_TYPES.has(t))) return v.charCodeAt(0);
    return v;
  }

  copy(v: any): any {
    if (v && typeof v === 'object') {
      if (v instanceof CsObject) {
        if (!v.cls.isStruct) return v;
        const c = new CsObject(v.cls); for (const k in v.f) c.f[k] = this.copy(v.f[k]); return c;
      }
      if (v.__struct) return v.__clone();
    }
    return v;
  }

  truthy(v: any): boolean { return !!v; }

  /** inferência estática "este nó produz um inteiro?" (cacheada no nó) */
  isInt(n: Node, scope: Scope): boolean {
    if (n._int !== undefined) return n._int;
    let r = false;
    switch (n.k) {
      case 'lit': r = (typeof n.v === 'number' && !!n.isInt) || !!n.isChar; break;
      case 'cast': r = INT_TYPES.has(n.type); break;
      case 'index': r = this.isChar(n, scope); break;
      case 'paren': case 'postinc': case 'preinc': r = this.isInt(n.e, scope); break;
      case 'unary': r = (n.op === '-' || n.op === '+' || n.op === '~') && this.isInt(n.e, scope); break;
      case 'bin': r = n.op === '<<' || n.op === '>>' || (['+', '-', '*', '/', '%', '&', '|', '^'].includes(n.op) && this.isInt(n.l, scope) && this.isInt(n.r, scope)); break;
      case 'cond': r = this.isInt(n.a, scope) && this.isInt(n.b, scope); break;
      case 'id': {
        const ref = scope.find(n.id);
        if (ref) { r = INT_TYPES.has(ref.t); return r; } // locais: não cacheia (escopos diferentes)
        const fr = this.frames[this.frames.length - 1];
        const cls = fr?.cls;
        const f = cls?.findField(n.id);
        if (f) r = INT_TYPES.has(f.f.type);
        else { const p = cls?.findProp(n.id); if (p) r = INT_TYPES.has(p.p.type); }
        break;
      }
      case 'member': {
        if (n.name === 'Count' || n.name === 'Length') { r = true; break; }
        try {
          const owner = n.e.k === 'id' || n.e.k === 'member' || n.e.k === 'this' ? this.peekValue(n.e, scope) : undefined;
          if (owner instanceof CsObject) { const f = owner.cls.findField(n.name) ?? null; const p = f ? null : owner.cls.findProp(n.name); r = INT_TYPES.has(f?.f.type ?? p?.p.type ?? ''); }
          else if (owner instanceof TypeRef) { const f = owner.cls.findField(n.name); r = !!owner.cls.enumValues || INT_TYPES.has(f?.f.type ?? ''); }
          else r = this.host.intMember(owner, n.name);
        } catch { r = false; }
        break;
      }
      case 'call': {
        const c = n.callee;
        const name = c.k === 'member' ? c.name : c.k === 'id' ? c.id : '';
        if (['Next', 'Count', 'IndexOf', 'Parse', 'Sign', 'GetHashCode', 'CompareTo', 'RemoveAll', 'Floor', 'Ceiling', 'Round'].includes(name)) r = name === 'Parse' ? c.e?.id === 'int' : !['Floor', 'Ceiling', 'Round'].includes(name);
        else if (c.k === 'id') { const ms = this.frames[this.frames.length - 1]?.cls?.findMethods(c.id); r = !!ms?.length && INT_TYPES.has(ms[0].ret); }
        else if (name === 'Abs' || name === 'Max' || name === 'Min' || name === 'Clamp') r = n.args.every((a: Node) => this.isInt(a, scope));
        break;
      }
    }
    // só cacheia quando não depende de locais
    if (n.k !== 'id' && n.k !== 'bin' && n.k !== 'member' && n.k !== 'paren' && n.k !== 'unary' && n.k !== 'cond' && n.k !== 'postinc' && n.k !== 'preinc' && n.k !== 'index') n._int = r;
    return r;
  }

  /** tipo declarado (estático) de um id/membro, quando conhecido */
  private declType(n: Node, scope: Scope): string {
    try {
      switch (n.k) {
        case 'paren': return this.declType(n.e, scope);
        case 'cast': return n.type;
        case 'id': {
          const ref = scope.find(n.id);
          if (ref) return ref.t;
          for (let c: RtClass | null = this.frames[this.frames.length - 1]?.cls ?? null; c; c = c.outer ?? null) {
            const f = c.findField(n.id); if (f) return f.f.type;
            const p = c.findProp(n.id); if (p) return p.p.type;
          }
          return '';
        }
        case 'member': {
          const owner = this.peekValue(n.e, scope);
          if (owner instanceof CsObject) { const f = owner.cls.findField(n.name); if (f) return f.f.type; const p = owner.cls.findProp(n.name); return p?.p.type ?? ''; }
          if (owner instanceof TypeRef) { if (owner.cls.enumValues) return owner.cls.name; const f = owner.cls.findField(n.name); if (f) return f.f.type; const p = owner.cls.findProp(n.name); return p?.p.type ?? ''; }
          return '';
        }
      }
    } catch { /* inferência: sem efeitos */ }
    return '';
  }

  /** inferência estática "este nó é um char?" (char é guardado como string de 1 letra) */
  isChar(n: Node, scope: Scope): boolean {
    switch (n.k) {
      case 'lit': return !!n.isChar;
      case 'cast': return n.type === 'char';
      case 'paren': case 'postinc': case 'preinc': return this.isChar(n.e, scope);
      case 'id': case 'member': return this.declType(n, scope) === 'char';
      case 'index': try { return typeof this.peekValue(n.e, scope) === 'string' || this.declType(n.e, scope) === 'char[]'; } catch { return false; }
      case 'call': { const c = n.callee; return c.k === 'member' && c.e.k === 'id' && (c.e.id === 'char' || c.e.id === 'Char') && /^To(Upper|Lower)/.test(c.name); }
    }
    return false;
  }

  /** enum (do usuário) do tipo estático do nó, para imprimir o nome em vez do número */
  enumOf(n: Node, scope: Scope): RtClass | null {
    const t = this.declType(n, scope).replace(/\?$/, '').split('.').pop()!;
    const c = t ? this.classes.get(t) : undefined;
    return c?.enumValues ? c : null;
  }

  enumName(cls: RtClass, v: number): string {
    const vals = cls.enumValues!;
    for (const [k, x] of Object.entries(vals)) if (x === v) return k;
    // [Flags]: combinação
    if (v > 0) {
      const parts = Object.entries(vals).filter(([, x]) => x > 0 && (v & x) === x && (x & (x - 1)) === 0);
      if (parts.length && parts.reduce((a, [, x]) => a | x, 0) === v) return parts.map(([k]) => k).join(', ');
    }
    return String(v);
  }

  /** str() que conhece o tipo estático (enums pelo nome) */
  private strNode(v: any, n: Node, scope: Scope, fmt?: string): string {
    if (typeof v === 'number' && (!fmt || fmt === 'G')) { const en = this.enumOf(n, scope); if (en) return this.enumName(en, v); }
    return this.str(v, fmt);
  }

  /** avalia sem efeitos colaterais (ids/membros) para inferência */
  private peekValue(n: Node, scope: Scope): any {
    if (n.k === 'this') return this.frames[this.frames.length - 1]?.self;
    if (n.k === 'id') return this.lookup(n.id, scope, true);
    if (n.k === 'member') { const o = this.peekValue(n.e, scope); return o == null ? undefined : this.getMember(o, n.name, false); }
    return undefined;
  }

  /* ------------------------------------------------------ expressions */
  /** avaliação com tipo-alvo (new() / { } sem tipo explícito) */
  evalWithTarget(n: Node, scope: Scope, target: string): any {
    if (n.k === 'new' && !n.type && target && target !== 'var') return this.eval({ ...n, type: target }, scope);
    if (n.k === 'newArray' && !n.type && target && target !== 'var') {
      const t = target.replace(/\[\]$/, '');
      if (/^(List|HashSet|Queue|Stack)</.test(target)) return this.host.construct(target.replace(/<.*$/, ''), [/<(.*)>/.exec(target)![1]], [], []).__addAll(n.items.map((i: Node) => this.eval(i, scope)));
      return this.eval({ ...n, type: t }, scope);
    }
    return this.eval(n, scope);
  }

  eval(n: Node, scope: Scope): any {
    switch (n.k) {
      case 'lit': return n.v;
      case 'paren': return this.eval(n.e, scope);
      case 'id': return this.lookup(n.id, scope, false);
      case 'this': return this.frames[this.frames.length - 1].self;
      case 'base': return new BaseRef(this.frames[this.frames.length - 1]);
      case 'member': {
        const o = this.eval(n.e, scope);
        if (o == null) {
          if (n.name === 'HasValue') return false;
          if (n.nullSafe) return null;
          this.fail(n.name === 'Value' ? 'InvalidOperationException' : 'NullReferenceException', n.name === 'Value' ? 'Nullable object must have a value.' : `Object reference not set to an instance of an object (ao acessar '.${n.name}').`);
        }
        if (typeof o === 'function' && n.name === 'Invoke') return o;
        return this.getMember(o, n.name, true);
      }
      case 'index': {
        const o = this.eval(n.e, scope);
        if (o == null) { if (n.nullSafe) return null; this.fail('NullReferenceException', 'indexação em null'); }
        const idx = n.args.map((a: Node) => this.eval(a, scope));
        return this.getIndex(o, idx);
      }
      case 'call': return this.evalCall(n, scope);
      case 'new': return this.evalNew(n, scope);
      case 'newArray': {
        const t = n.type;
        if (n.items) return n.items.map((i: Node) => this.copy(this.evalWithTarget(i, scope, t)));
        const size = Math.trunc(this.eval(n.size, scope));
        if (size < 0) this.fail('OverflowException', 'tamanho de array negativo');
        const arr = new Array(size);
        for (let i = 0; i < size; i++) arr[i] = this.host.defaultOf(t);
        return arr;
      }
      case 'interp': return n.parts.map((p: any) => typeof p === 'string' ? p : padAlign(this.strNode(this.eval(p.e, scope), p.e, scope, p.fmt), p.align)).join('');
      case 'assign': return this.evalAssign(n, scope);
      case 'postinc': case 'preinc': {
        const old = this.eval(n.e, scope);
        const nv = typeof old === 'string' && old.length === 1 ? String.fromCharCode(old.charCodeAt(0) + (n.op === '++' ? 1 : -1)) : n.op === '++' ? old + 1 : old - 1;
        this.store(n.e, nv, scope);
        return n.k === 'postinc' ? old : nv;
      }
      case 'unary': {
        const v = this.eval(n.e, scope);
        switch (n.op) {
          case '-': if (typeof v === 'number') return -v; return this.operator('op_UnaryNegation', v, undefined, '-');
          case '+': return v;
          case '!': if (v instanceof CsObject) { const u = this.userOperator('op_LogicalNot', v, undefined); if (u.found) return u.v; } return !v;
          case '~': return ~v;
        }
        break;
      }
      case 'cond': return this.truthy(this.eval(n.cond, scope)) ? this.eval(n.a, scope) : this.eval(n.b, scope);
      case 'bin': return this.evalBinary(n, scope);
      case 'cast': {
        const v = this.eval(n.e, scope);
        if (typeof v === 'number') {
          if (INT_TYPES.has(n.type)) return n.type === 'char' ? String.fromCharCode(v) : Math.trunc(v);
          if (n.type === 'float') return Math.fround(v);
          return v;
        }
        if (typeof v === 'string' && v.length === 1 && n.type !== 'char' && (INT_TYPES.has(n.type) || FLOAT_TYPES.has(n.type))) return v.charCodeAt(0);
        if (v instanceof CsObject && this.classes.get(n.type)?.enumValues) return v;
        return v;
      }
      case 'isPat': return this.matchPattern(this.eval(n.e, scope), n.pat, scope);
      case 'switchExpr': {
        const v = this.eval(n.e, scope);
        for (const arm of n.arms) {
          const as = new Scope(scope);
          if (this.matchPattern(v, arm.pat, as) && (!arm.guard || this.truthy(this.eval(arm.guard, as)))) return this.eval(arm.value, as);
        }
        this.fail('SwitchExpressionException', `Nenhum braço do switch casou com o valor ${this.str(v)}.`);
      }
      // eslint-disable-next-line no-fallthrough
      case 'newArray2': {
        const t = n.type;
        if (n.items) {
          const rows = n.items.map((r: Node) => (r.k === 'newArray' ? r.items : [r]));
          const arr = new CsArray2D([rows.length, Math.max(0, ...rows.map((r: Node[]) => r.length))], () => this.host.defaultOf(t));
          rows.forEach((r: Node[], i: number) => r.forEach((x: Node, j: number) => arr.set_Item(i, j, this.copy(this.eval(x, scope)))));
          return arr;
        }
        const dims = n.dims.map((d: Node) => Math.trunc(this.eval(d, scope)));
        return new CsArray2D(dims, () => this.host.defaultOf(t));
      }
      case 'as': { const v = this.eval(n.e, scope); return this.isType(v, n.type) ? v : null; }
      case 'lambda': return this.makeLambda(n, scope);
      case 'default': return this.host.defaultOf(this.resolveTypeParam(n.type));
      case 'tuple': return new CsTuple(n.items.map((i: Node) => this.copy(this.eval(i, scope))), n.names ?? []);
      case 'outDecl': return undefined;
      case 'fromEnd': return new CsIndex(Math.trunc(this.eval(n.e, scope)), true);
      case 'range': {
        const ix = (x: Node | null) => { if (!x) return null; const v = this.eval(x, scope); return v instanceof CsIndex ? v : new CsIndex(Math.trunc(v), false); };
        return new CsRange(ix(n.a), ix(n.b));
      }
      case 'throwExpr': return this.doThrow(this.eval(n.e, scope));
      case 'withExpr': {
        const o = this.eval(n.e, scope);
        let c: any;
        if (o instanceof CsObject) { c = new CsObject(o.cls); c.host = o.host; for (const k in o.f) c.f[k] = this.copy(o.f[k]); }
        else if (o?.__struct) c = o.__clone();
        else if (o && typeof o === 'object') c = Object.assign(Object.create(Object.getPrototypeOf(o)), o);
        else this.fail('NullReferenceException', 'with em null');
        const tmp = new Scope(scope);
        tmp.declare('$with', c, '');
        for (const it of n.inits) this.store({ k: 'member', e: { k: 'id', id: '$with' }, name: it.name } as Node, this.eval(it.value, scope), tmp);
        return c;
      }
    }
    this.fail('NotSupportedException', `expressão '${n.k}' não suportada`);
  }

  private isType(v: any, type: string): boolean {
    if (v == null) return false;
    const t = type.replace(/\?$/, '').split('.').pop()!;
    if (t === 'object') return true;
    if (t.startsWith('(')) return v instanceof CsTuple;
    if (INT_TYPES.has(t)) return typeof v === 'number' && Number.isInteger(v);
    if (FLOAT_TYPES.has(t)) return typeof v === 'number';
    if (t === 'string') return typeof v === 'string';
    if (t === 'bool') return typeof v === 'boolean';
    if (v instanceof CsObject) return v.cls.isSubclassOf(t);
    return csTypeName(v) === t;
  }

  makeLambda(n: Node, scope: Scope): (...a: any[]) => any {
    const fr = this.frames[this.frames.length - 1];
    const self = this;
    return function lambda(...args: any[]) {
      const ls = new Scope(scope);
      n.params.forEach((p: string, i: number) => ls.declare(p, args[i], csTypeName(args[i])));
      const lf: Frame = { self: fr?.self ?? null, cls: fr?.cls ?? null, name: 'lambda', file: n.file, line: n.line };
      self.frames.push(lf);
      const pl = self.curLine, pf = self.curFile;
      try {
        const r = self.execBlock(n.body, ls);
        return r === RETURN ? lf.ret : undefined;
      } catch (e: any) {
        throw self.annotate(e);
      } finally { self.frames.pop(); self.curLine = pl; self.curFile = pf; }
    };
  }

  private evalBinary(n: Node, scope: Scope): any {
    const op = n.op;
    if (op === '&&') return this.truthy(this.eval(n.l, scope)) && this.truthy(this.eval(n.r, scope));
    if (op === '||') return this.truthy(this.eval(n.l, scope)) || this.truthy(this.eval(n.r, scope));
    if (op === '??') { const l = this.eval(n.l, scope); return l ?? this.eval(n.r, scope); }
    const a = this.eval(n.l, scope);
    const b = this.eval(n.r, scope);
    return this.binop(op, a, b, n, scope);
  }

  binop(op: string, a: any, b: any, n: Node | null, scope: Scope | null): any {
    // char participa como número: c - '0', c + 1, c >= 65
    const ca = typeof a === 'string' && a.length === 1, cb = typeof b === 'string' && b.length === 1;
    if ((ca || cb) && (ca || typeof a === 'number') && (cb || typeof b === 'number')) {
      let numeric: boolean;
      if (op === '+') numeric = !!n && !!scope && (!ca || this.isChar(n.l, scope)) && (!cb || this.isChar(n.r, scope));
      else if (op === '==' || op === '!=') numeric = !(ca && cb);
      else numeric = ['-', '*', '/', '%', '&', '|', '^', '<', '>', '<=', '>='].includes(op);
      if (numeric) { if (ca) a = a.charCodeAt(0); if (cb) b = b.charCodeAt(0); }
    }
    if (typeof a === 'number' && typeof b === 'number') {
      switch (op) {
        case '+': return a + b;
        case '-': return a - b;
        case '*': return a * b;
        case '/':
          if (n && scope && this.isInt(n.l, scope) && this.isInt(n.r, scope)) { if (b === 0) this.fail('DivideByZeroException', 'Attempted to divide by zero.'); return Math.trunc(a / b); }
          return a / b;
        case '%': return n && scope && this.isInt(n.l, scope) && this.isInt(n.r, scope) && b === 0 ? this.fail('DivideByZeroException', 'Attempted to divide by zero.') : a % b;
        case '<': return a < b;
        case '>': return a > b;
        case '<=': return a <= b;
        case '>=': return a >= b;
        case '==': return a === b;
        case '!=': return a !== b;
        case '&': return a & b;
        case '|': return a | b;
        case '^': return a ^ b;
        case '<<': return a << b;
        case '>>': return a >> b;
      }
    }
    if (op === '+' && (typeof a === 'string' || typeof b === 'string')) {
      if (n && scope) return this.strNode(a, n.l, scope) + this.strNode(b, n.r, scope);
      return this.str(a) + this.str(b);
    }
    if (typeof a === 'boolean' && typeof b === 'boolean') {
      if (op === '&') return a && b;
      if (op === '|') return a || b;
      if (op === '^') return a !== b;
    }
    switch (op) {
      case '==': return this.csEquals(a, b);
      case '!=': return !this.csEquals(a, b);
      case '+': return this.operator('op_Addition', a, b, op);
      case '-': return this.operator('op_Subtraction', a, b, op);
      case '%': return this.operator('op_Modulus', a, b, op);
      case '*': return this.operator('op_Multiply', a, b, op);
      case '/': return this.operator('op_Division', a, b, op);
      case '<': return this.operator('op_LessThan', a, b, op);
      case '>': return this.operator('op_GreaterThan', a, b, op);
      case '<=': return this.operator('op_LessThanOrEqual', a, b, op);
      case '>=': return this.operator('op_GreaterThanOrEqual', a, b, op);
    }
    this.fail('InvalidOperationException', `operador '${op}' não suportado entre ${csTypeName(a)} e ${csTypeName(b)}`);
  }

  private operator(name: string, a: any, b: any, sym: string): any {
    const ca = a?.constructor, cb = b?.constructor;
    if (ca && typeof ca[name] === 'function') { const r = ca[name](a, b); if (r !== undefined) return r; }
    if (cb && typeof cb[name] === 'function') { const r = cb[name](a, b); if (r !== undefined) return r; }
    const user = this.userOperator(name, a, b);
    if (user.found) return user.v;
    this.fail('InvalidOperationException', `operador '${sym}' não suportado para ${csTypeName(a)}${b !== undefined ? ' e ' + csTypeName(b) : ''}`);
  }

  /** operador sobrecarregado pelo usuário (public static T operator +(...)) */
  userOperator(name: string, a: any, b: any): { found: boolean; v?: any } {
    for (const o of [a, b]) {
      if (!(o instanceof CsObject)) continue;
      const ms = o.cls.findMethods(name).filter((m) => m.isStatic);
      const args = b === undefined ? [a] : [a, b];
      const m = this.pickOverload(ms, args);
      if (m) return { found: true, v: this.invoke(m, null, this.ownerOf(o.cls, m), args) };
    }
    return { found: false };
  }

  csEquals(a: any, b: any): boolean {
    if (a instanceof CsObject || b instanceof CsObject) { const u = this.userOperator('op_Equality', a, b); if (u.found) return !!u.v; }
    if (a === b) return true;
    if (a == null || b == null) return false;
    if (a.__struct && typeof a.Equals === 'function') return a.Equals(b);
    if (b instanceof CsType) return b.Equals(a);
    if (a instanceof CsObject && (a.cls.isStruct || a.cls.decl.isRecord) && b instanceof CsObject && a.cls === b.cls) return Object.keys(a.f).every((k) => this.csEquals(a.f[k], b.f[k]));
    return false;
  }

  str(v: any, fmt?: string): string {
    if (v === null || v === undefined) return '';
    if (typeof v === 'boolean') return v ? 'True' : 'False';
    if (typeof v === 'number') {
      if (fmt) return fmtNumber(v, fmt);
      if (!Number.isFinite(v)) return Number.isNaN(v) ? 'NaN' : v > 0 ? '∞' : '-∞';
      if (Number.isInteger(v)) return String(v);
      // float: até ~7 dígitos significativos, como .NET
      return String(+v.toPrecision(7));
    }
    if (typeof v === 'string') return v;
    if (v instanceof CsObject) {
      const ms = v.cls.findMethods('ToString').filter((m) => m.params.length === 0);
      if (ms.length) return String(this.invoke(ms[0], v, this.ownerOf(v.cls, ms[0]), []));
      if (v.cls.decl.isRecord) return `${v.cls.name} { ${Object.entries(v.f).map(([k, x]) => `${k.replace(/^\$p_/, '')} = ${this.str(x)}`).join(', ')} }`;
      return (v.cls.decl.namespace ? v.cls.decl.namespace + '.' : '') + v.cls.name;
    }
    if (Array.isArray(v)) return 'System.Object[]';
    if (typeof v === 'function') return 'System.Delegate';
    return String(v);
  }

  /* --------------------------------------------------------- lookup */
  lookup(name: string, scope: Scope, peek: boolean): any {
    const r = scope.find(name);
    if (r) return r.v;
    const fr = this.frames[this.frames.length - 1];
    const self = fr?.self;
    if (self) {
      const f = self.cls.findField(name);
      if (f && !f.f.isStatic) return name in self.f ? self.f[name] : (self.f[name] = this.lazyField(self, f.cls, f.f));
      const p = self.cls.findProp(name);
      if (p && !p.p.isStatic) return this.getProp(self, p.cls, p.p);
    }
    for (let c: RtClass | null = fr?.cls ?? null; c; c = c.outer ?? null) {
      for (let k: RtClass | null = c; k; k = k.base) {
        const sf = k.decl.fields.find((x) => x.name === name && x.isStatic);
        if (sf) { this.ensureStatics(k); return k.statics[name]; }
        const sp = k.decl.props.find((x) => x.name === name && x.isStatic);
        if (sp) return this.getProp(null, k, sp);
      }
    }
    if (self?.host && name in self.host) return self.host[name];
    // grupo de método: Op o = Soma; lista.ForEach(Mostrar);
    for (let c: RtClass | null = fr?.cls ?? null; c; c = c.outer ?? null) {
      const ms = c.findMethods(name);
      if (ms.length) return this.methodDelegate(c === fr?.cls && ms.some((m) => !m.isStatic) ? self : null, c, name);
    }
    const cls = this.classes.get(name);
    if (cls) return new TypeRef(cls);
    if (name === 'Enum') return this.enumApi();
    const g = this.host.global(name);
    if (g !== undefined) return g;
    for (const su of this.staticUsings) {
      const t = su.split('.').pop()!;
      const uc = this.classes.get(t);
      if (uc) { const v = this.getMember(new TypeRef(uc), name, false); if (v !== undefined) return v; continue; }
      const g = this.host.global(t);
      if (g && name in g) { const v = g[name]; return typeof v === 'function' && !isClass(v) ? v.bind(g) : v; }
    }
    if (peek) return undefined;
    if (/^[A-Z]/.test(name) || name === 'System' || name === 'Microsoft') return new NamespaceRef(name);
    this.fail('MissingMemberException', `O nome '${name}' não existe no contexto atual`);
  }

  /** argumentos genéricos da próxima chamada de método do usuário (Criar<Bala>()) */
  private nextTypeArgs: string[] | null = null;
  /** exceções sendo tratadas (para 'throw;') */
  private caught: CsException[] = [];

  /** resolve um parâmetro genérico (T) pelo método/objeto em execução */
  resolveTypeParam(t: string): string {
    const base = t.replace(/\?$/, '');
    for (let i = this.frames.length - 1; i >= 0; i--) {
      const fr = this.frames[i];
      const r = fr.typeArgs?.[base] ?? fr.self?.typeArgs?.[base];
      if (r) return r + (t.endsWith('?') ? '?' : '');
      if (fr.name !== 'lambda') break;
    }
    return t;
  }

  private excMatches(ex: CsException, type: string): boolean {
    const t = type.split('.').pop()!;
    if (t === 'Exception') return true;
    if (ex.payload instanceof CsObject) return ex.payload.cls.isSubclassOf(t) || this.excBuiltinIs(ex.payload.cls.hostBase ?? '', t);
    return this.excBuiltinIs(ex.csType, t);
  }
  private excBuiltinIs(name: string, t: string): boolean {
    for (let n: string | undefined = name; n; n = EXC_PARENT[n]) if (n === t) return true;
    return false;
  }

  private enumApiObj: any = null;
  /** System.Enum para enums do usuário (typeof(X) chega como o nome do tipo) */
  private enumApi(): any {
    if (this.enumApiObj) return this.enumApiObj;
    const cls = (t: any): RtClass => {
      const c = t instanceof TypeRef ? t.cls : this.classes.get(String(t ?? callInfo.typeArgs?.[0] ?? '').split('.').pop()!);
      if (!c?.enumValues) this.fail('ArgumentException', `'${t instanceof TypeRef ? t.cls.name : t}' não é um enum do projeto`);
      return c;
    };
    const parse = (c: RtClass, s: string, ignoreCase = false): number | undefined => {
      const vals = c.enumValues!;
      const parts = String(s).split(',').map((x) => x.trim());
      let acc = 0;
      for (const part of parts) {
        if (/^-?\d+$/.test(part)) { acc |= +part; continue; }
        const k = Object.keys(vals).find((x) => (ignoreCase ? x.toLowerCase() === part.toLowerCase() : x === part));
        if (k === undefined) return undefined;
        acc |= vals[k];
      }
      return acc;
    };
    const self = this;
    this.enumApiObj = {
      GetValues: (t: any) => Object.values(cls(t).enumValues!),
      GetNames: (t: any) => Object.keys(cls(t).enumValues!),
      GetName: (t: any, v: number) => { const c = cls(t); const k = Object.keys(c.enumValues!).find((x) => c.enumValues![x] === v); return k ?? null; },
      IsDefined: (t: any, v: any) => { const c = cls(t); return typeof v === 'string' ? v in c.enumValues! : Object.values(c.enumValues!).includes(v); },
      Parse(...a: any[]) {
        const c = typeof a[0] === 'string' && a.length >= 2 && !(typeof a[1] === 'boolean') || a[0] instanceof TypeRef ? cls(a.shift()) : cls(undefined);
        const v = parse(c, a[0], !!a[1]);
        if (v === undefined) self.fail('ArgumentException', `Requested value '${a[0]}' was not found.`);
        return v;
      },
      TryParse(...a: any[]) {
        const box = a.pop() as OutBox;
        const c = cls(a[0] instanceof TypeRef || (a.length > 1 && typeof a[1] === 'string') ? a.shift() : undefined);
        const v = parse(c, a[0], !!a[1]);
        box.v = v ?? 0;
        return v !== undefined;
      },
      ToObject: (_t: any, v: number) => v,
    };
    return this.enumApiObj;
  }

  private lazyField(obj: CsObject, cls: RtClass, f: FieldDecl): any {
    // campo adicionado por hot reload
    return f.init ? this.evalIn(f.init, obj, cls, f.type) : this.host.defaultOf(f.type);
  }

  private getProp(obj: CsObject | null, cls: RtClass, p: PropDecl): any {
    if (p.auto || !p.get || p.get.k === 'autoGet') {
      const store = obj ? obj.f : (this.ensureStatics(cls), cls.statics);
      const key = '$p_' + p.name;
      if (!(key in store)) store[key] = p.init ? this.evalIn(p.init, obj, cls, p.type) : this.host.defaultOf(p.type);
      return store[key];
    }
    const m: MethodDecl = { name: 'get_' + p.name, ret: p.type, params: [], body: p.get.k === 'block' ? p.get : { k: 'block', body: [p.get], line: p.line, file: cls.decl.file }, isStatic: p.isStatic, line: p.line, file: cls.decl.file };
    return this.invoke(m, obj, cls, []);
  }

  private setProp(obj: CsObject | null, cls: RtClass, p: PropDecl, v: any) {
    v = this.coerce(v, p.type);
    if (p.auto || !p.set || p.set.k === 'autoSet') {
      if (!p.set && !p.auto) this.fail('InvalidOperationException', `a propriedade '${p.name}' é somente leitura`);
      const store = obj ? obj.f : (this.ensureStatics(cls), cls.statics);
      store['$p_' + p.name] = v;
      return;
    }
    const m: MethodDecl = { name: 'set_' + p.name, ret: 'void', params: [{ name: 'value', type: p.type }], body: p.set.k === 'block' ? p.set : { k: 'block', body: [p.set], line: p.line, file: cls.decl.file }, isStatic: p.isStatic, line: p.line, file: cls.decl.file };
    this.invoke(m, obj, cls, [v]);
  }

  getMember(o: any, name: string, strict: boolean): any {
    if (o instanceof CsObject) {
      const f = o.cls.findField(name);
      if (f) {
        if (f.f.isStatic) { this.ensureStatics(f.cls); return f.cls.statics[name]; }
        return name in o.f ? o.f[name] : (o.f[name] = this.lazyField(o, f.cls, f.f));
      }
      const p = o.cls.findProp(name);
      if (p) return this.getProp(p.p.isStatic ? null : o, p.cls, p.p);
      if (o.host && name in o.host) return o.host[name];
      if (o.cls.findMethods(name).length) return this.methodDelegate(o, o.cls, name);
      if (name === 'GetType') return () => new CsType(o.cls.name);
      if (!strict) return undefined;
      this.fail('MissingMemberException', `'${o.cls.name}' não contém '${name}'`);
    }
    if (o instanceof TypeRef) {
      const cls = o.cls;
      if (cls.enumValues) { if (name in cls.enumValues) return cls.enumValues[name]; }
      this.ensureStatics(cls);
      const f = cls.findField(name);
      if (f && (f.f.isStatic)) { this.ensureStatics(f.cls); return f.cls.statics[name]; }
      const p = cls.findProp(name);
      if (p && p.p.isStatic) return this.getProp(null, p.cls, p.p);
      const nested = cls.decl.nested.find((x) => x.name === name);
      if (nested) return new TypeRef(this.classes.get(nested.name)!);
      if (cls.findMethods(name).length) return this.methodDelegate(null, cls, name);
      if (!strict) return undefined;
      this.fail('MissingMemberException', `'${cls.name}' não contém membro estático '${name}'`);
    }
    if (o instanceof NamespaceRef) {
      const cls = this.classes.get(name);
      if (cls) return new TypeRef(cls);
      const g = this.host.global(name);
      if (g !== undefined) return g;
      return new NamespaceRef(o.name + '.' + name);
    }
    if (o instanceof BaseRef) {
      const self = o.frame.self!;
      const start = o.frame.cls?.base;
      if (start) return this.getMember(Object.assign(new CsObject(start), { f: self.f, host: self.host }), name, strict);
      if (self.host && name in self.host) return self.host[name];
      this.fail('MissingMemberException', `base não contém '${name}'`);
    }
    if (typeof o === 'object' || typeof o === 'function') {
      if (name in o) {
        const v = o[name];
        return typeof v === 'function' && !isClass(v) ? v.bind(o) : v;
      }
    }
    if (name === 'HasValue') return true; // Nullable<T> com valor
    if (name === 'Value' && !(typeof o === 'object' && o && 'Value' in o)) return o;
    const pr = this.host.getPrimitive(o, name);
    if (pr.ok) return pr.v;
    if (!strict) return undefined;
    this.fail('MissingMemberException', `'${csTypeName(o)}' não contém '${name}' (ou não é suportado no preview web)`);
  }

  private methodDelegate(self: CsObject | null, cls: RtClass, name: string) {
    // mesma instância para o mesmo método: permite "evento -= Metodo"
    const key: object = self ?? cls;
    const cache = this.delegateCache.get(key) ?? (this.delegateCache.set(key, new Map()), this.delegateCache.get(key)!);
    if (cache.has(name)) return cache.get(name);
    const fn = (...args: any[]) => {
      const m = this.pickOverload(cls.findMethods(name), args);
      if (!m) this.fail('MissingMethodException', `${cls.name}.${name}`);
      return this.invoke(m, self, this.ownerOf(cls, m), args);
    };
    cache.set(name, fn);
    return fn;
  }

  private findIndexer(o: CsObject, n: number) {
    for (let c: RtClass | null = o.cls; c; c = c.base) { const ix = c.decl.indexers.find((x) => x.params.length === n); if (ix) return { ix, cls: c }; }
    return null;
  }

  /** comprimento para ^n e a..b */
  private lengthOf(o: any): number {
    if (typeof o === 'string' || Array.isArray(o)) return o.length;
    const n = o?.Count ?? o?.Length;
    if (typeof n !== 'number') this.fail('NotSupportedException', `${csTypeName(o)} não aceita índices ^ ou intervalos`);
    return n;
  }

  private resolveIndex(o: any, idx: any[]): any[] {
    if (idx.length === 1 && idx[0] instanceof CsIndex) { const x = idx[0]; return [x.fromEnd ? this.lengthOf(o) - x.v : x.v]; }
    return idx;
  }

  getIndex(o: any, idx: any[]): any {
    if (idx.length === 1 && idx[0] instanceof CsRange) {
      const r = idx[0], len = this.lengthOf(o);
      const at = (x: CsIndex | null, d: number) => (x ? (x.fromEnd ? len - x.v : x.v) : d);
      const a = at(r.a, 0), b = at(r.b, len);
      if (a < 0 || b > len || a > b) this.fail('ArgumentOutOfRangeException', `intervalo ${a}..${b} fora dos limites (tamanho ${len}).`);
      if (typeof o === 'string' || Array.isArray(o)) return o.slice(a, b);
      if (typeof o.GetRange === 'function') return o.GetRange(a, b - a);
      this.fail('NotSupportedException', `${csTypeName(o)} não aceita intervalos`);
    }
    idx = this.resolveIndex(o, idx);
    if (Array.isArray(o)) {
      const i = idx[0];
      if (i < 0 || i >= o.length || !Number.isInteger(i)) this.fail('IndexOutOfRangeException', `Index was outside the bounds of the array (índice ${i}, tamanho ${o.length}).`);
      return o[i];
    }
    if (typeof o === 'string') {
      const i = idx[0];
      if (i < 0 || i >= o.length || !Number.isInteger(i)) this.fail('IndexOutOfRangeException', `Index was outside the bounds of the array (índice ${i}, tamanho ${o.length}).`);
      return o[i];
    }
    if (typeof o.get_Item === 'function') return o.get_Item(...idx);
    if (o instanceof CsObject) {
      const ix = this.findIndexer(o, idx.length);
      if (!ix?.ix.get) this.fail('MissingMemberException', `'${o.cls.name}' não tem indexador get com ${idx.length} parâmetro(s)`);
      return this.invoke({ name: 'get_Item', ret: '', params: ix.ix.params, body: ix.ix.get, isStatic: false, line: ix.ix.line, file: ix.cls.decl.file }, o, ix.cls, idx);
    }
    this.fail('InvalidOperationException', `${csTypeName(o)} não pode ser indexado`);
  }

  /* --------------------------------------------------------- assignment */
  private evalAssign(n: Node, scope: Scope): any {
    let v: any;
    if (n.op === '=') v = this.evalWithTarget(n.value, scope, this.targetType(n.target, scope));
    else if (n.op === '??=') { const cur = this.eval(n.target, scope); if (cur != null) return cur; v = this.eval(n.value, scope); }
    else {
      const cur = this.eval(n.target, scope);
      const rhs = this.eval(n.value, scope);
      const op = n.op.slice(0, -1);
      if ((op === '+' || op === '-') && typeof rhs === 'function' && (cur == null || typeof cur === 'function')) v = combineDelegates(cur, rhs, op === '-');
      else v = this.binop(op, cur, rhs, { l: n.target, r: n.value }, scope);
    }
    this.store(n.target, this.copy(v), scope);
    return v;
  }

  private targetType(t: Node, scope: Scope): string {
    if (t.k === 'id') { const r = scope.find(t.id); if (r) return r.t; const f = this.frames[this.frames.length - 1]?.self?.cls.findField(t.id); if (f) return f.f.type; const p = this.frames[this.frames.length - 1]?.self?.cls.findProp(t.id); if (p) return p.p.type; }
    return '';
  }

  store(t: Node, v: any, scope: Scope): void {
    switch (t.k) {
      case 'paren': return this.store(t.e, v, scope);
      case 'tuple': {
        const vals = this.deconstructValues(v, t.items.length);
        t.items.forEach((it: Node, i: number) => { if (!(it.k === 'id' && it.id === '_')) this.store(it, this.copy(vals[i]), scope); });
        return;
      }
      case 'id': {
        const r = scope.find(t.id);
        if (r) { r.v = this.coerce(v, r.t); return; }
        const fr = this.frames[this.frames.length - 1];
        const self = fr?.self;
        if (self) {
          const f = self.cls.findField(t.id);
          if (f && !f.f.isStatic) { self.f[t.id] = this.coerce(v, f.f.type); return; }
          const p = self.cls.findProp(t.id);
          if (p && !p.p.isStatic) { this.setProp(self, p.cls, p.p, v); return; }
        }
        for (let c: RtClass | null = fr?.cls ?? null; c; c = c.outer ?? null) {
          for (let k: RtClass | null = c; k; k = k.base) {
            const sf = k.decl.fields.find((x) => x.name === t.id && x.isStatic);
            if (sf) { this.ensureStatics(k); k.statics[t.id] = this.coerce(v, sf.type); return; }
            const sp = k.decl.props.find((x) => x.name === t.id && x.isStatic);
            if (sp) { this.setProp(null, k, sp, v); return; }
          }
        }
        if (self?.host && t.id in self.host) { self.host[t.id] = v; return; }
        this.fail('MissingMemberException', `O nome '${t.id}' não existe no contexto atual`);
      }
      // eslint-disable-next-line no-fallthrough
      case 'member': {
        const o = this.eval(t.e, scope);
        if (o == null) this.fail('NullReferenceException', `Object reference not set to an instance of an object (ao atribuir '.${t.name}').`);
        if (o instanceof CsObject) {
          const f = o.cls.findField(t.name);
          if (f) { if (f.f.isStatic) { this.ensureStatics(f.cls); f.cls.statics[t.name] = this.coerce(v, f.f.type); } else o.f[t.name] = this.coerce(v, f.f.type); return; }
          const p = o.cls.findProp(t.name);
          if (p) { this.setProp(p.p.isStatic ? null : o, p.cls, p.p, v); return; }
          if (o.host && t.name in o.host) { o.host[t.name] = v; return; }
          this.fail('MissingMemberException', `'${o.cls.name}' não contém '${t.name}'`);
        }
        if (o instanceof TypeRef) {
          this.ensureStatics(o.cls);
          const f = o.cls.findField(t.name);
          if (f) { this.ensureStatics(f.cls); f.cls.statics[t.name] = this.coerce(v, f.f.type); return; }
          const p = o.cls.findProp(t.name);
          if (p) { this.setProp(null, p.cls, p.p, v); return; }
          this.fail('MissingMemberException', `'${o.cls.name}' não contém '${t.name}'`);
        }
        if (o instanceof BaseRef) { const self = o.frame.self!; if (self.host && t.name in self.host) { self.host[t.name] = v; return; } }
        if (typeof o === 'object' || typeof o === 'function') {
          if (!(t.name in o)) this.fail('MissingMemberException', `'${csTypeName(o)}' não contém '${t.name}' (ou não é suportado no preview web)`);
          o[t.name] = v;
          return;
        }
        this.fail('InvalidOperationException', `não é possível atribuir '${t.name}' em ${csTypeName(o)}`);
      }
      // eslint-disable-next-line no-fallthrough
      case 'index': {
        const o = this.eval(t.e, scope);
        const idx = this.resolveIndex(o, t.args.map((a: Node) => this.eval(a, scope)));
        if (Array.isArray(o)) {
          const i = idx[0];
          if (i < 0 || i >= o.length) this.fail('IndexOutOfRangeException', `Index was outside the bounds of the array (índice ${i}, tamanho ${o.length}).`);
          o[i] = v; return;
        }
        if (o && typeof o.set_Item === 'function') { o.set_Item(...idx, v); return; }
        if (o instanceof CsObject) {
          const ix = this.findIndexer(o, idx.length);
          if (!ix?.ix.set) this.fail('MissingMemberException', `'${o.cls.name}' não tem indexador set com ${idx.length} parâmetro(s)`);
          this.invoke({ name: 'set_Item', ret: 'void', params: [...ix.ix.params, { name: 'value', type: '' }], body: ix.ix.set, isStatic: false, line: ix.ix.line, file: ix.cls.decl.file }, o, ix.cls, [...idx, v]);
          return;
        }
        this.fail('InvalidOperationException', `${csTypeName(o)} não pode ser indexado`);
      }
      // eslint-disable-next-line no-fallthrough
      default: this.fail('InvalidOperationException', 'o lado esquerdo de uma atribuição deve ser uma variável, propriedade ou indexador');
    }
  }

  /* --------------------------------------------------------- new/calls */
  private evalNew(n: Node, scope: Scope): any {
    const type: string = this.resolveTypeParam(n.type);
    const { positional, named, ints } = this.evalArgs(n.args, scope);
    const base = type.replace(/<.*$/, '');
    const short = base.split('.').pop()!;
    const typeArgs = (/<(.*)>/.exec(type)?.[1].split(',').map((s) => this.resolveTypeParam(s.trim())) ?? []);
    let obj: any;
    const cls = this.classes.get(short);
    if (cls) {
      const tp = cls.decl.typeParams;
      obj = this.instantiate(cls, positional, named, tp && typeArgs.length ? Object.fromEntries(tp.map((p, i) => [p, typeArgs[i]])) : undefined);
    }
    else if (type === 'object') obj = {};
    else {
      if (named) positional.push(new NamedArgs(named));
      obj = this.host.construct(short, typeArgs, positional, ints);
      if (obj === undefined) this.fail('TypeLoadException', `O tipo '${type}' não existe ou não é suportado no preview web`);
      // List<(string nome, int pts)>: nomes da tupla aplicados aos elementos
      const elem = /^[\w.]+<\s*(\(.*\))\s*>$/.exec(type)?.[1];
      if (elem && obj && typeof obj === 'object') obj.__coerce = (v: any) => this.coerce(v, elem);
    }
    if (n.init) this.applyInit(obj, n.init, scope);
    return obj;
  }

  private applyInit(obj: any, init: Node, scope: Scope) {
    for (const m of init.members) {
      const v = m.value.k === 'init' ? (() => { const cur = this.getMember(obj, m.name, true); this.applyInit(cur, m.value, scope); return cur; })() : this.eval(m.value, scope);
      if (obj instanceof CsObject || !(m.name in obj)) this.store({ k: 'member', e: { k: 'lit', v: obj }, name: m.name }, this.copy(v), scope);
      else obj[m.name] = this.copy(v);
    }
    for (const it of init.items) {
      const v = this.eval(it, scope);
      if (typeof obj.Add !== 'function') this.fail('InvalidOperationException', `${csTypeName(obj)} não suporta inicializador de coleção`);
      obj.Add(this.copy(v));
    }
    for (const kv of init.keyed) {
      const k = this.eval(kv.key, scope), v = this.eval(kv.value, scope);
      if (typeof obj.set_Item === 'function') obj.set_Item(k, this.copy(v));
    }
  }

  private evalArgs(args: Node[], scope: Scope): { positional: any[]; named: Record<string, any> | undefined; ints: boolean[]; refs: (Ref | null)[]; outs: { i: number; node: Node; box: OutBox }[] } {
    const positional: any[] = [];
    const ints: boolean[] = [];
    const refs: (Ref | null)[] = [];
    const outs: { i: number; node: Node; box: OutBox }[] = [];
    let named: Record<string, any> | undefined;
    for (const a of args) {
      if (a.k === 'outDecl') {
        const ref = scope.declare(a.name, this.host.defaultOf(a.type), a.type === 'var' ? 'var' : a.type);
        const box = new OutBox();
        outs.push({ i: positional.length, node: { k: 'id', id: a.name }, box });
        refs.push(ref); ints.push(false); positional.push(box);
        continue;
      }
      if (a.argMod === 'out' || a.argMod === 'ref') {
        const box = new OutBox();
        box.v = a.argMod === 'ref' ? this.eval(a, scope) : null;
        outs.push({ i: positional.length, node: a, box });
        refs.push(a.k === 'id' ? scope.find(a.id) ?? null : null);
        ints.push(false); positional.push(box);
        continue;
      }
      const v = this.eval(a, scope);
      if (a.argName) { (named ??= {})[a.argName] = v; continue; }
      positional.push(v); ints.push(typeof v === 'number' && this.isInt(a, scope)); refs.push(null);
    }
    return { positional, named, ints, refs, outs };
  }

  private evalCall(n: Node, scope: Scope): any {
    const c = n.callee;
    const ev = this.evalArgs(n.args, scope);
    const writeBack = () => { for (const o of ev.outs) this.store(o.node, o.box.v, scope); };
    const callUser = (ms: MethodDecl[], self: CsObject | null, cls: RtClass) => {
      // out/ref para métodos do usuário: passa o Ref diretamente
      const args = ev.positional.map((a) => (a instanceof OutBox ? a.v : a));
      const m = this.pickOverload(ms, args, ev.named);
      if (!m) this.fail('MissingMethodException', `nenhuma sobrecarga de '${ms[0].name}' aceita ${args.length} argumento(s)`);
      const refs = ev.refs.some(Boolean) ? ev.refs : undefined;
      const ta = (c as Node).typeArgs as string[] | null | undefined;
      if (ta && m.typeParams) this.nextTypeArgs = ta.map((x) => this.resolveTypeParam(x));
      const r = this.invoke(m, self, m.isStatic ? this.ownerOf(cls, m) : this.ownerOf(self?.cls ?? cls, m), args, ev.named, refs);
      if (!refs) writeBack();
      return r;
    };
    const callHost = (target: any, name: string) => {
      const fn = target[name];
      if (typeof fn !== 'function') this.fail('MissingMethodException', `'${csTypeName(target)}.${name}' não é um método (ou não é suportado no preview web)`);
      const args = ev.named ? [...ev.positional, new NamedArgs(ev.named)] : ev.positional;
      callInfo.typeArgs = c.typeArgs ?? null;
      let r: any;
      try { r = fn.apply(target, args); } finally { callInfo.typeArgs = null; }
      writeBack();
      return r;
    };

    if (c.k === 'id') {
      const fr = this.frames[this.frames.length - 1];
      // função local
      for (let i = this.frames.length - 1; i >= 0; i--) {
        const lf = this.frames[i].localFns?.get(c.id);
        if (lf) {
          const m = lf.m;
          const s = new Scope(lf.scope);
          this.bindParams(m, ev.positional, s, ev.named);
          const f2: Frame = { self: fr.self, cls: fr.cls, name: m.name, file: m.file, line: m.line, localFns: this.frames[i].localFns };
          this.frames.push(f2);
          try { return this.execBlock(m.body, s) === RETURN ? f2.ret : undefined; } finally { this.frames.pop(); }
        }
        if (this.frames[i].name !== 'lambda') break;
      }
      // variável delegate local
      const local = scope.find(c.id);
      if (local) { if (typeof local.v === 'function') return local.v(...ev.positional); this.fail('InvalidOperationException', `'${c.id}' não é um método`); }
      // método da classe atual (instância ou estático), inclusive classes externas
      for (let k: RtClass | null = fr?.cls ?? null; k; k = k.outer) {
        const self = k === fr.cls ? fr.self : null;
        const ms = (self ? self.cls : k).findMethods(c.id);
        if (ms.length) return callUser(ms, self && ms.some((m) => !m.isStatic) ? self : null, self ? self.cls : k);
      }
      if (fr?.self?.host && typeof fr.self.host[c.id] === 'function') return callHost(fr.self.host, c.id);
      // métodos herdados de object
      if (c.id === 'Equals' && ev.positional.length === 2) return this.csEquals(ev.positional[0], ev.positional[1]);
      if (c.id === 'ReferenceEquals') return ev.positional[0] === ev.positional[1];
      if (c.id === 'GetType' && fr?.self) return new CsType(fr.self.cls.name);
      if (c.id === 'ToString' && fr?.self) return this.str(fr.self);
      if (c.id === 'GetHashCode') return 0;
      const v = this.lookup(c.id, scope, true);
      if (typeof v === 'function') return v(...ev.positional);
      this.fail('MissingMemberException', `O nome '${c.id}' não existe no contexto atual`);
    }
    if (c.k === 'member') {
      const target = c.e.k === 'base' ? new BaseRef(this.frames[this.frames.length - 1]) : this.eval(c.e, scope);
      if (target == null) {
        if (c.name === 'GetValueOrDefault') return ev.positional[0] ?? null;
        if (c.nullSafe) return null;
        this.fail('NullReferenceException', `Object reference not set to an instance of an object (ao chamar '.${c.name}()').`);
      }
      if (typeof target === 'function' && (c.name === 'Invoke' || c.name === 'DynamicInvoke')) return target(...ev.positional);
      if (c.name === 'GetValueOrDefault' && !(target instanceof CsObject) && typeof target?.GetValueOrDefault !== 'function') return target;
      // métodos de extensão (static ... Foo(this T x))
      const exts = this.extensions.get(c.name);
      if (exts && !(target instanceof TypeRef) && !(target instanceof NamespaceRef) && !(target instanceof BaseRef)) {
        const own = target instanceof CsObject && target.cls.findMethods(c.name).length > 0;
        const hostHas = !(target instanceof CsObject) && target != null && typeof target[c.name] === 'function';
        if (!own && !hostHas) {
          const args = [target, ...ev.positional.map((a) => (a instanceof OutBox ? a.v : a))];
          const cand = exts.filter((x) => this.isType(target, x.m.params[0].type) || !this.classes.has(x.m.params[0].type.replace(/<.*$/, '')));
          const pick = this.pickOverload((cand.length ? cand : exts).map((x) => x.m), args, ev.named);
          if (pick) { const e = exts.find((x) => x.m === pick)!; return this.invoke(pick, null, e.cls, args, ev.named); }
        }
      }
      if (target instanceof BaseRef) {
        const fr = target.frame;
        const start = fr.cls?.base;
        if (start) { const ms = start.findMethods(c.name); if (ms.length) { const args = ev.positional; const m = this.pickOverload(ms, args, ev.named)!; return this.invoke(m, fr.self, this.ownerOf(start, m), args, ev.named); } }
        const host = fr.self?.host;
        if (host && typeof host['base_' + c.name] === 'function') return host['base_' + c.name](...ev.positional);
        if (host && typeof host[c.name] === 'function') return host[c.name](...ev.positional);
        return undefined; // métodos virtuais vazios da base
      }
      if (target instanceof CsObject) {
        const ms = target.cls.findMethods(c.name);
        if (ms.length) return callUser(ms, target, target.cls);
        if (target.host && typeof target.host[c.name] === 'function') return callHost(target.host, c.name);
        const v = this.getMember(target, c.name, false);
        if (typeof v === 'function') return v(...ev.positional);
        if (c.name === 'ToString') return this.str(target);
        if (c.name === 'Equals') return this.csEquals(target, ev.positional[0]);
        if (c.name === 'GetHashCode') return 0;
        if (c.name === 'GetType') return new CsType(target.cls.name);
        this.fail('MissingMethodException', `'${target.cls.name}' não contém o método '${c.name}'`);
      }
      if (target instanceof TypeRef) {
        const ms = target.cls.findMethods(c.name).filter((m) => m.isStatic);
        if (ms.length) return callUser(ms, null, target.cls);
        if (target.cls.enumValues && c.name === 'ToString') return '';
        this.fail('MissingMethodException', `'${target.cls.name}' não contém o método estático '${c.name}'`);
      }
      if (target instanceof NamespaceRef) {
        const t = this.getMember(target, c.name, true);
        if (typeof t === 'function') return t(...ev.positional);
        this.fail('NotSupportedException', `'${target.name}.${c.name}()': o tipo '${target.name}' não existe ou não é suportado no preview web (use #if WEB / #else para código só do nativo)`);
      }
      if (typeof target === 'object' || typeof target === 'function') {
        if (typeof target[c.name] === 'function') return callHost(target, c.name);
        if (typeof target.__call === 'function') { const r = target.__call(c.name, ev.positional); if (r.ok) { writeBack(); return r.v; } }
      }
      if (typeof target === 'number' && (c.name === 'ToString' || c.name === 'HasFlag')) {
        const en = this.enumOf(c.e, scope);
        if (en && c.name === 'HasFlag') return (target & ev.positional[0]) === ev.positional[0];
        if (en && (!ev.positional[0] || ev.positional[0] === 'G')) return this.enumName(en, target);
      }
      if (c.name === 'ToString' && (typeof target === 'number' || typeof target === 'boolean' || typeof target === 'string')) return typeof target === 'number' && ev.positional[0] ? fmtNumber(target, ev.positional[0]) : this.str(target);
      callInfo.typeArgs = c.typeArgs ?? null;
      let pr: { ok: boolean; v?: any };
      try { pr = this.host.callPrimitive(target, c.name, ev.positional); } finally { callInfo.typeArgs = null; }
      if (pr.ok) { writeBack(); return pr.v; }
      if (c.name === 'ToString') return this.str(target);
      if (c.name === 'Equals') return this.csEquals(target, ev.positional[0]);
      if (c.name === 'GetType') return new CsType(csTypeName(target));
      this.fail('MissingMethodException', `'${csTypeName(target)}' não contém o método '${c.name}' (ou não é suportado no preview web)`);
    }
    // expressão que retorna delegate: getAction()()
    const fn = this.eval(c, scope);
    if (typeof fn === 'function') return fn(...ev.positional);
    this.fail('InvalidOperationException', 'expressão não é chamável');
  }

  /* ------------------------------------------------------------- REPL */
  /** avalia uma expressão no contexto do jogo; type usa a inferência int/float estática */
  evaluateTyped(self: CsObject | null, src: string): { v: any; type: string; display?: string } {
    const e = parseExpression(src);
    return this.inRepl(self, (sc) => {
      const v = this.eval(e, sc);
      const en = typeof v === 'number' ? this.enumOf(e, sc) : null;
      if (en) return { v, type: en.name, display: this.enumName(en, v) };
      if (typeof v === 'string' && v.length === 1 && this.isChar(e, sc)) return { v, type: 'Char', display: `'${v}'` };
      const type = typeof v === 'number' ? (this.isInt(e, sc) ? 'Int32' : 'Single') : csTypeName(v);
      return { v, type };
    });
  }
  evaluateIn(self: CsObject | null, src: string): any { return this.evaluateTyped(self, src).v; }
  runIn(self: CsObject | null, src: string): any {
    const stmts = parseStatements(src);
    return this.inRepl(self, (sc) => {
      let last: any;
      for (const s of stmts) { if (s.k === 'exprStmt') { this.curLine = 1; this.curFile = '<repl>'; last = this.eval(s.e, sc); } else { this.exec(s, sc); last = undefined; } }
      return last;
    });
  }
  /** executa com um frame "<repl>" e restaura a posição atual (logs do REPL não apontam para o jogo) */
  private inRepl<T>(self: CsObject | null, fn: (sc: Scope) => T): T {
    const fr: Frame = { self, cls: self?.cls ?? null, name: 'repl', file: '<repl>', line: 1 };
    const pl = this.curLine, pf = this.curFile;
    this.curLine = 1; this.curFile = '<repl>';
    this.frames.push(fr);
    try { return fn(new Scope(null)); } finally { this.frames.pop(); this.curLine = pl; this.curFile = pf; }
  }
  resetSteps() { this.steps = 0; }
}

class BaseRef { constructor(public frame: Frame) {} }

/** tupla de valor: (1, 2) / (x: 1, y: 2) */
export class CsTuple {
  static csName = 'ValueTuple';
  get __struct() { return true; }
  constructor(public items: any[], public names: (string | null)[] = []) {
    items.forEach((_, i) => Object.defineProperty(this, 'Item' + (i + 1), { get: () => this.items[i], set: (v) => { this.items[i] = v; }, enumerable: false }));
    names.forEach((n, i) => { if (n && !(n in this)) Object.defineProperty(this, n, { get: () => this.items[i], set: (v) => { this.items[i] = v; }, enumerable: false }); });
  }
  __clone() { return new CsTuple(this.items.slice(), this.names); }
  withNames(names: (string | null)[]) { return new CsTuple(this.items, names); }
  Equals(o: any) { return o instanceof CsTuple && o.items.length === this.items.length && o.items.every((x, i) => x === this.items[i] || (x?.Equals?.(this.items[i]) ?? false)); }
  toString() { return '(' + this.items.map((x) => (x == null ? '' : String(x))).join(', ') + ')'; }
}

/** array retangular int[,] */
export class CsArray2D {
  static csName = 'Array';
  data: any[];
  constructor(public dims: number[], fill: () => any) { this.data = Array.from({ length: dims.reduce((a, b) => a * b, 1) }, fill); }
  private at(idx: number[]): number {
    let k = 0;
    for (let d = 0; d < this.dims.length; d++) {
      const i = idx[d];
      if (!Number.isInteger(i) || i < 0 || i >= this.dims[d]) throw new CsException('IndexOutOfRangeException', `Index was outside the bounds of the array (dimensão ${d}: índice ${i}, tamanho ${this.dims[d]}).`);
      k = k * this.dims[d] + i;
    }
    return k;
  }
  get_Item(...idx: number[]) { return this.data[this.at(idx)]; }
  set_Item(...a: any[]) { const v = a.pop(); this.data[this.at(a)] = v; }
  GetLength(d: number) { return this.dims[d]; }
  GetUpperBound(d: number) { return this.dims[d] - 1; }
  get Length() { return this.data.length; }
  get Rank() { return this.dims.length; }
  [Symbol.iterator]() { return this.data[Symbol.iterator](); }
}

/** alinhamento de {x,5} / {x,-5} */
export function padAlign(s: string, align?: number): string {
  if (!align) return s;
  return align > 0 ? s.padStart(align) : s.padEnd(-align);
}

/** combina delegates (eventos): a += b */
function combineDelegates(a: any, b: any, remove: boolean): any {
  const list: any[] = [...(a?.__targets ?? (a ? [a] : []))];
  if (remove) { const i = list.lastIndexOf(b); if (i >= 0) list.splice(i, 1); }
  else list.push(...(b?.__targets ?? [b]));
  if (!list.length) return null;
  if (list.length === 1) return list[0];
  const multi: any = (...args: any[]) => { let r: any; for (const f of list) r = f(...args); return r; };
  multi.__targets = list;
  return multi;
}

function withEnum(scope: Scope, vals: Record<string, number>): Scope {
  for (const [k, v] of Object.entries(vals)) scope.declare(k, v, 'int');
  return scope;
}

/** classes JS (tipos aninhados do host) não devem ser ligadas como métodos */
function isClass(f: any): boolean {
  return typeof f === 'function' && /^class\s/.test(Function.prototype.toString.call(f));
}
