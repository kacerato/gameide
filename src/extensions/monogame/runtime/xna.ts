/**
 * Emulação parcial das APIs do MonoGame 3.8 / .NET usadas por jogos 2D simples,
 * desenhando em Canvas 2D. Membros PascalCase são chamados diretamente pelo interpretador.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { CsException, CsObject, CsTuple, NamedArgs, OutBox, callInfo, padAlign, type Host, type Interpreter } from './csharp/interp';

const named = (args: any[]): Record<string, any> => (args[args.length - 1] instanceof NamedArgs ? (args.pop() as NamedArgs).named : {});
const ex = (type: string, msg: string) => new CsException(type, msg);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const fmt = (v: number) => String(Number.isInteger(v) ? v : +v.toPrecision(7));

/* =================================================================== math */

export class Vector2 {
  static csName = 'Vector2';
  get __struct() { return true; }
  X: number; Y: number;
  constructor(x = 0, y?: number) { this.X = x; this.Y = y ?? x; }
  __clone() { return new Vector2(this.X, this.Y); }
  static get Zero() { return new Vector2(0, 0); }
  static get One() { return new Vector2(1, 1); }
  static get UnitX() { return new Vector2(1, 0); }
  static get UnitY() { return new Vector2(0, 1); }
  Length() { return Math.hypot(this.X, this.Y); }
  LengthSquared() { return this.X * this.X + this.Y * this.Y; }
  Normalize() { const l = this.Length(); if (l) { this.X /= l; this.Y /= l; } else { this.X = NaN; this.Y = NaN; } }
  Floor() { this.X = Math.floor(this.X); this.Y = Math.floor(this.Y); }
  Round() { this.X = Math.round(this.X); this.Y = Math.round(this.Y); }
  Ceiling() { this.X = Math.ceil(this.X); this.Y = Math.ceil(this.Y); }
  ToPoint() { return new Point(Math.trunc(this.X), Math.trunc(this.Y)); }
  Equals(o: any) { return o instanceof Vector2 && o.X === this.X && o.Y === this.Y; }
  Deconstruct(x: OutBox, y: OutBox) { x.v = this.X; y.v = this.Y; }
  toString() { return `{X:${fmt(this.X)} Y:${fmt(this.Y)}}`; }
  ToString() { return this.toString(); }
  static Normalize(v: Vector2) { const r = v.__clone(); r.Normalize(); return r; }
  static Distance(a: Vector2, b: Vector2) { return Math.hypot(a.X - b.X, a.Y - b.Y); }
  static DistanceSquared(a: Vector2, b: Vector2) { const dx = a.X - b.X, dy = a.Y - b.Y; return dx * dx + dy * dy; }
  static Dot(a: Vector2, b: Vector2) { return a.X * b.X + a.Y * b.Y; }
  static Lerp(a: Vector2, b: Vector2, t: number) { return new Vector2(a.X + (b.X - a.X) * t, a.Y + (b.Y - a.Y) * t); }
  static SmoothStep(a: Vector2, b: Vector2, t: number) { t = clamp(t, 0, 1); t = t * t * (3 - 2 * t); return Vector2.Lerp(a, b, t); }
  static Clamp(v: Vector2, min: Vector2, max: Vector2) { return new Vector2(clamp(v.X, min.X, max.X), clamp(v.Y, min.Y, max.Y)); }
  static Min(a: Vector2, b: Vector2) { return new Vector2(Math.min(a.X, b.X), Math.min(a.Y, b.Y)); }
  static Max(a: Vector2, b: Vector2) { return new Vector2(Math.max(a.X, b.X), Math.max(a.Y, b.Y)); }
  static Negate(v: Vector2) { return new Vector2(-v.X, -v.Y); }
  static Add(a: Vector2, b: Vector2) { return new Vector2(a.X + b.X, a.Y + b.Y); }
  static Subtract(a: Vector2, b: Vector2) { return new Vector2(a.X - b.X, a.Y - b.Y); }
  static Multiply(a: Vector2, b: any) { return Vector2.op_Multiply(a, b); }
  static Divide(a: Vector2, b: any) { return Vector2.op_Division(a, b); }
  static Reflect(v: Vector2, n: Vector2) { const d = 2 * Vector2.Dot(v, n); return new Vector2(v.X - d * n.X, v.Y - d * n.Y); }
  static Transform(v: Vector2, m: Matrix) { return new Vector2(v.X * m.M11 + v.Y * m.M21 + m.M41, v.X * m.M12 + v.Y * m.M22 + m.M42); }
  static TransformNormal(v: Vector2, m: Matrix) { return new Vector2(v.X * m.M11 + v.Y * m.M21, v.X * m.M12 + v.Y * m.M22); }
  static Rotate(v: Vector2, r: number) { const c = Math.cos(r), s = Math.sin(r); return new Vector2(v.X * c - v.Y * s, v.X * s + v.Y * c); }
  static op_Addition(a: any, b: any) { if (a instanceof Vector2 && b instanceof Vector2) return new Vector2(a.X + b.X, a.Y + b.Y); }
  static op_Subtraction(a: any, b: any) { if (a instanceof Vector2 && b instanceof Vector2) return new Vector2(a.X - b.X, a.Y - b.Y); }
  static op_Multiply(a: any, b: any) {
    if (a instanceof Vector2 && b instanceof Vector2) return new Vector2(a.X * b.X, a.Y * b.Y);
    if (a instanceof Vector2 && typeof b === 'number') return new Vector2(a.X * b, a.Y * b);
    if (typeof a === 'number' && b instanceof Vector2) return new Vector2(a * b.X, a * b.Y);
  }
  static op_Division(a: any, b: any) {
    if (a instanceof Vector2 && b instanceof Vector2) return new Vector2(a.X / b.X, a.Y / b.Y);
    if (a instanceof Vector2 && typeof b === 'number') return new Vector2(a.X / b, a.Y / b);
  }
  static op_UnaryNegation(a: Vector2) { return new Vector2(-a.X, -a.Y); }
}

export class Vector3 {
  static csName = 'Vector3';
  get __struct() { return true; }
  constructor(public X = 0, public Y = 0, public Z = 0) {}
  __clone() { return new Vector3(this.X, this.Y, this.Z); }
  static get Zero() { return new Vector3(); }
  static get One() { return new Vector3(1, 1, 1); }
  Equals(o: any) { return o instanceof Vector3 && o.X === this.X && o.Y === this.Y && o.Z === this.Z; }
  toString() { return `{X:${fmt(this.X)} Y:${fmt(this.Y)} Z:${fmt(this.Z)}}`; }
  static op_Addition(a: any, b: any) { if (a instanceof Vector3 && b instanceof Vector3) return new Vector3(a.X + b.X, a.Y + b.Y, a.Z + b.Z); }
  static op_Subtraction(a: any, b: any) { if (a instanceof Vector3 && b instanceof Vector3) return new Vector3(a.X - b.X, a.Y - b.Y, a.Z - b.Z); }
  static op_Multiply(a: any, b: any) { if (a instanceof Vector3 && typeof b === 'number') return new Vector3(a.X * b, a.Y * b, a.Z * b); if (typeof a === 'number' && b instanceof Vector3) return new Vector3(a * b.X, a * b.Y, a * b.Z); }
}

export class Point {
  static csName = 'Point';
  get __struct() { return true; }
  private _x = 0; private _y = 0;
  constructor(x = 0, y?: number) { this.X = x; this.Y = y ?? x; }
  get X() { return this._x; } set X(v: number) { this._x = Math.trunc(v); }
  get Y() { return this._y; } set Y(v: number) { this._y = Math.trunc(v); }
  __clone() { return new Point(this._x, this._y); }
  static get Zero() { return new Point(0, 0); }
  ToVector2() { return new Vector2(this._x, this._y); }
  Equals(o: any) { return o instanceof Point && o.X === this.X && o.Y === this.Y; }
  toString() { return `{X:${this.X} Y:${this.Y}}`; }
  static op_Addition(a: any, b: any) { if (a instanceof Point && b instanceof Point) return new Point(a.X + b.X, a.Y + b.Y); }
  static op_Subtraction(a: any, b: any) { if (a instanceof Point && b instanceof Point) return new Point(a.X - b.X, a.Y - b.Y); }
  static op_Multiply(a: any, b: any) { if (a instanceof Point && b instanceof Point) return new Point(a.X * b.X, a.Y * b.Y); }
}

export class Rectangle {
  static csName = 'Rectangle';
  get __struct() { return true; }
  private _x = 0; private _y = 0; private _w = 0; private _h = 0;
  constructor(x: any = 0, y: any = 0, w = 0, h = 0) {
    if (x instanceof Point && y instanceof Point) { this.X = x.X; this.Y = x.Y; this.Width = y.X; this.Height = y.Y; return; }
    this.X = x; this.Y = y; this.Width = w; this.Height = h;
  }
  get X() { return this._x; } set X(v: number) { this._x = Math.trunc(v); }
  get Y() { return this._y; } set Y(v: number) { this._y = Math.trunc(v); }
  get Width() { return this._w; } set Width(v: number) { this._w = Math.trunc(v); }
  get Height() { return this._h; } set Height(v: number) { this._h = Math.trunc(v); }
  __clone() { return new Rectangle(this._x, this._y, this._w, this._h); }
  get Left() { return this._x; }
  get Right() { return this._x + this._w; }
  get Top() { return this._y; }
  get Bottom() { return this._y + this._h; }
  get Center() { return new Point(this._x + Math.trunc(this._w / 2), this._y + Math.trunc(this._h / 2)); }
  get Location() { return new Point(this._x, this._y); } set Location(p: Point) { this.X = p.X; this.Y = p.Y; }
  get Size() { return new Point(this._w, this._h); } set Size(p: Point) { this.Width = p.X; this.Height = p.Y; }
  get IsEmpty() { return !this._x && !this._y && !this._w && !this._h; }
  static get Empty() { return new Rectangle(); }
  Intersects(r: Rectangle) { return r.Left < this.Right && this.Left < r.Right && r.Top < this.Bottom && this.Top < r.Bottom; }
  Contains(a: any, b?: number) {
    if (a instanceof Rectangle) return this._x <= a._x && a.Right <= this.Right && this._y <= a._y && a.Bottom <= this.Bottom;
    const x = typeof a === 'number' ? a : a.X, y = typeof a === 'number' ? b! : a.Y;
    return this._x <= x && x < this.Right && this._y <= y && y < this.Bottom;
  }
  Offset(a: any, b?: number) { if (typeof a === 'number') { this.X += a; this.Y += b!; } else { this.X += a.X; this.Y += a.Y; } }
  Inflate(h: number, v: number) { this.X -= h; this.Y -= v; this.Width += h * 2; this.Height += v * 2; }
  Equals(o: any) { return o instanceof Rectangle && o._x === this._x && o._y === this._y && o._w === this._w && o._h === this._h; }
  toString() { return `{X:${this._x} Y:${this._y} Width:${this._w} Height:${this._h}}`; }
  static Intersect(a: Rectangle, b: Rectangle) {
    if (!a.Intersects(b)) return new Rectangle();
    const x = Math.max(a.Left, b.Left), y = Math.max(a.Top, b.Top);
    return new Rectangle(x, y, Math.min(a.Right, b.Right) - x, Math.min(a.Bottom, b.Bottom) - y);
  }
  static Union(a: Rectangle, b: Rectangle) {
    const x = Math.min(a.Left, b.Left), y = Math.min(a.Top, b.Top);
    return new Rectangle(x, y, Math.max(a.Right, b.Right) - x, Math.max(a.Bottom, b.Bottom) - y);
  }
}

const NAMED_COLORS: Record<string, number> = {
  Transparent: 0x00000000, White: 0xffffffff, Black: 0x000000ff, CornflowerBlue: 0x6495edff, Red: 0xff0000ff, Green: 0x008000ff, Blue: 0x0000ffff,
  Yellow: 0xffff00ff, Orange: 0xffa500ff, Purple: 0x800080ff, Gray: 0x808080ff, DarkGray: 0xa9a9a9ff, LightGray: 0xd3d3d3ff, DimGray: 0x696969ff,
  Cyan: 0x00ffffff, Magenta: 0xff00ffff, Brown: 0xa52a2aff, Pink: 0xffc0cbff, Gold: 0xffd700ff, Lime: 0x00ff00ff, LimeGreen: 0x32cd32ff, Navy: 0x000080ff,
  Teal: 0x008080ff, SkyBlue: 0x87ceebff, DarkGreen: 0x006400ff, DarkBlue: 0x00008bff, DarkRed: 0x8b0000ff, Crimson: 0xdc143cff, Coral: 0xff7f50ff,
  Beige: 0xf5f5dcff, Silver: 0xc0c0c0ff, Violet: 0xee82eeff, Indigo: 0x4b0082ff, Olive: 0x808000ff, Maroon: 0x800000ff, Tomato: 0xff6347ff,
  Salmon: 0xfa8072ff, Turquoise: 0x40e0d0ff, Aqua: 0x00ffffff, Wheat: 0xf5deb3ff, Tan: 0xd2b48cff, Khaki: 0xf0e68cff, Chocolate: 0xd2691eff,
  ForestGreen: 0x228b22ff, SeaGreen: 0x2e8b57ff, SteelBlue: 0x4682b4ff, RoyalBlue: 0x4169e1ff, MidnightBlue: 0x191970ff, Firebrick: 0xb22222ff,
  OrangeRed: 0xff4500ff, HotPink: 0xff69b4ff, DeepPink: 0xff1493ff, DarkOrange: 0xff8c00ff, LightBlue: 0xadd8e6ff, LightGreen: 0x90ee90ff,
  DarkSlateGray: 0x2f4f4fff, SlateGray: 0x708090ff, DarkViolet: 0x9400d3ff, Lavender: 0xe6e6faff, Ivory: 0xfffff0ff, Snow: 0xfffafaff,
  YellowGreen: 0x9acd32ff, GreenYellow: 0xadff2fff, PaleGreen: 0x98fb98ff, DeepSkyBlue: 0x00bfffff, DodgerBlue: 0x1e90ffff, BlueViolet: 0x8a2be2ff,
};

export class Color {
  static csName = 'Color';
  get __struct() { return true; }
  private _r = 0; private _g = 0; private _b = 0; private _a = 255;
  /** quais argumentos do construtor eram inteiros no código C# (preenchido pelo host antes do new) */
  static nextInts: boolean[] | null = null;
  constructor(...args: any[]) {
    const ints: boolean[] = Color.nextInts ?? [];
    Color.nextInts = null;
    if (!args.length) return;
    if (args[0] instanceof Color) { const c = args[0]; const a = args[1]; this._r = c._r; this._g = c._g; this._b = c._b; this._a = a === undefined ? c._a : ints[1] ? clamp(Math.trunc(a), 0, 255) : clamp(Math.round(a * 255), 0, 255); return; }
    if (args[0] instanceof Vector3) { const v = args[0]; args = [v.X, v.Y, v.Z, ...args.slice(1)]; }
    // ints (0-255) vs floats (0-1): o interpretador informa quais argumentos são inteiros
    const isInt = ints.length ? ints.slice(0, 3).every(Boolean) : args.slice(0, 3).every((v) => Number.isInteger(v) && (v > 1 || args.slice(0, 3).some((x) => x > 1)));
    const conv = (v: number, i: boolean) => clamp(i ? Math.trunc(v) : Math.round(v * 255), 0, 255);
    this._r = conv(args[0], isInt); this._g = conv(args[1], isInt); this._b = conv(args[2], isInt);
    if (args.length > 3) this._a = conv(args[3], ints.length ? !!ints[3] : isInt);
  }
  get R() { return this._r; } set R(v: number) { this._r = clamp(Math.trunc(v), 0, 255); }
  get G() { return this._g; } set G(v: number) { this._g = clamp(Math.trunc(v), 0, 255); }
  get B() { return this._b; } set B(v: number) { this._b = clamp(Math.trunc(v), 0, 255); }
  get A() { return this._a; } set A(v: number) { this._a = clamp(Math.trunc(v), 0, 255); }
  static rgba(n: number) { const c = new Color(); c._r = (n >>> 24) & 255; c._g = (n >>> 16) & 255; c._b = (n >>> 8) & 255; c._a = n & 255; return c; }
  static raw(r: number, g: number, b: number, a: number) { const c = new Color(); c._r = r; c._g = g; c._b = b; c._a = a; return c; }
  __clone() { return Color.raw(this._r, this._g, this._b, this._a); }
  get isOpaqueWhite() { return this._r === 255 && this._g === 255 && this._b === 255 && this._a === 255; }
  /** cor CSS (desfazendo a pré-multiplicação do MonoGame) */
  css(): string {
    const a = this._a;
    if (a === 0) return 'rgba(0,0,0,0)';
    const k = a < 255 && (this._r <= a && this._g <= a && this._b <= a) ? 255 / a : 1;
    return `rgb(${Math.min(255, Math.round(this._r * k))},${Math.min(255, Math.round(this._g * k))},${Math.min(255, Math.round(this._b * k))})`;
  }
  ToVector3() { return new Vector3(this._r / 255, this._g / 255, this._b / 255); }
  Equals(o: any) { return o instanceof Color && o._r === this._r && o._g === this._g && o._b === this._b && o._a === this._a; }
  toString() { return `{R:${this._r} G:${this._g} B:${this._b} A:${this._a}}`; }
  static Lerp(a: Color, b: Color, t: number) { t = clamp(t, 0, 1); return Color.raw(Math.round(a._r + (b._r - a._r) * t), Math.round(a._g + (b._g - a._g) * t), Math.round(a._b + (b._b - a._b) * t), Math.round(a._a + (b._a - a._a) * t)); }
  static FromNonPremultiplied(r: any, g?: number, b?: number, a?: number) {
    if (r instanceof Vector3) return Color.raw(Math.round(r.X * 255), Math.round(r.Y * 255), Math.round(r.Z * 255), 255);
    return Color.raw(Math.round(r * a! / 255), Math.round(g! * a! / 255), Math.round(b! * a! / 255), a!);
  }
  static Multiply(c: Color, s: number) { return Color.op_Multiply(c, s); }
  static op_Multiply(a: any, b: any) {
    const [c, s] = a instanceof Color ? [a, b] : [b, a];
    if (!(c instanceof Color) || typeof s !== 'number') return undefined;
    return Color.raw(clamp(Math.trunc(c._r * s), 0, 255), clamp(Math.trunc(c._g * s), 0, 255), clamp(Math.trunc(c._b * s), 0, 255), clamp(Math.trunc(c._a * s), 0, 255));
  }
}
for (const [name, v] of Object.entries(NAMED_COLORS)) Object.defineProperty(Color, name, { get: () => Color.rgba(v) });

export class Matrix {
  static csName = 'Matrix';
  get __struct() { return true; }
  M11 = 1; M12 = 0; M13 = 0; M14 = 0; M21 = 0; M22 = 1; M23 = 0; M24 = 0; M31 = 0; M32 = 0; M33 = 1; M34 = 0; M41 = 0; M42 = 0; M43 = 0; M44 = 1;
  constructor(...v: number[]) { if (v.length === 16) [this.M11, this.M12, this.M13, this.M14, this.M21, this.M22, this.M23, this.M24, this.M31, this.M32, this.M33, this.M34, this.M41, this.M42, this.M43, this.M44] = v; }
  private arr() { return [this.M11, this.M12, this.M13, this.M14, this.M21, this.M22, this.M23, this.M24, this.M31, this.M32, this.M33, this.M34, this.M41, this.M42, this.M43, this.M44]; }
  __clone() { return new Matrix(...this.arr()); }
  static get Identity() { return new Matrix(); }
  get Translation() { return new Vector3(this.M41, this.M42, this.M43); }
  static CreateTranslation(x: any, y?: number, z = 0) { const m = new Matrix(); if (x instanceof Vector3 || x instanceof Vector2) { m.M41 = x.X; m.M42 = x.Y; m.M43 = (x as any).Z ?? 0; } else { m.M41 = x; m.M42 = y!; m.M43 = z; } return m; }
  static CreateScale(x: any, y?: number, z?: number) { const m = new Matrix(); if (x instanceof Vector3 || x instanceof Vector2) { m.M11 = x.X; m.M22 = x.Y; m.M33 = (x as any).Z ?? 1; } else { m.M11 = x; m.M22 = y ?? x; m.M33 = z ?? (y === undefined ? x : 1); } return m; }
  static CreateRotationZ(r: number) { const m = new Matrix(); const c = Math.cos(r), s = Math.sin(r); m.M11 = c; m.M12 = s; m.M21 = -s; m.M22 = c; return m; }
  static CreateOrthographicOffCenter(l: number, r: number, b: number, t: number, n: number, f: number) { const m = new Matrix(); m.M11 = 2 / (r - l); m.M22 = 2 / (t - b); m.M33 = 1 / (n - f); m.M41 = (l + r) / (l - r); m.M42 = (t + b) / (b - t); m.M43 = n / (n - f); return m; }
  static Multiply(a: Matrix, b: Matrix) { return Matrix.op_Multiply(a, b); }
  static op_Multiply(a: any, b: any) {
    if (!(a instanceof Matrix) || !(b instanceof Matrix)) return undefined;
    const x = a.arr(), y = b.arr(), r = new Array(16).fill(0);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) r[i * 4 + j] += x[i * 4 + k] * y[k * 4 + j];
    return new Matrix(...r);
  }
  static Invert(m: Matrix) {
    // inversa da parte afim 2D (suficiente para câmeras 2D)
    const det = m.M11 * m.M22 - m.M12 * m.M21;
    const r = new Matrix();
    if (!det) return r;
    r.M11 = m.M22 / det; r.M12 = -m.M12 / det; r.M21 = -m.M21 / det; r.M22 = m.M11 / det;
    r.M41 = -(m.M41 * r.M11 + m.M42 * r.M21); r.M42 = -(m.M41 * r.M12 + m.M42 * r.M22);
    r.M33 = m.M33 ? 1 / m.M33 : 1;
    return r;
  }
  Equals(o: any) { return o instanceof Matrix && o.arr().every((v, i) => v === this.arr()[i]); }
}

export const MathHelper = {
  Pi: Math.PI, TwoPi: Math.PI * 2, PiOver2: Math.PI / 2, PiOver4: Math.PI / 4, Tau: Math.PI * 2, E: Math.E, Log10E: Math.LOG10E, Log2E: Math.LOG2E,
  Clamp: (v: number, a: number, b: number) => clamp(v, a, b),
  Lerp: (a: number, b: number, t: number) => a + (b - a) * t,
  LerpPrecise: (a: number, b: number, t: number) => (1 - t) * a + b * t,
  ToRadians: (d: number) => d * Math.PI / 180,
  ToDegrees: (r: number) => r * 180 / Math.PI,
  WrapAngle: (a: number) => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; },
  SmoothStep: (a: number, b: number, t: number) => { t = clamp(t, 0, 1); return a + (b - a) * t * t * (3 - 2 * t); },
  Distance: (a: number, b: number) => Math.abs(a - b),
  Min: (a: number, b: number) => Math.min(a, b),
  Max: (a: number, b: number) => Math.max(a, b),
  IsPowerOfTwo: (v: number) => v > 0 && (v & (v - 1)) === 0,
};

const MathNet = {
  PI: Math.PI, E: Math.E, Tau: Math.PI * 2,
  Abs: Math.abs, Sqrt: Math.sqrt, Sin: Math.sin, Cos: Math.cos, Tan: Math.tan, Asin: Math.asin, Acos: Math.acos, Atan: Math.atan, Atan2: Math.atan2,
  Pow: Math.pow, Exp: Math.exp, Log: (v: number, b?: number) => (b ? Math.log(v) / Math.log(b) : Math.log(v)), Log10: Math.log10, Log2: Math.log2,
  Floor: Math.floor, Ceiling: Math.ceil, Truncate: Math.trunc, Sign: Math.sign, Min: Math.min, Max: Math.max,
  Round: (v: number, d?: number) => { if (d) { const k = 10 ** d; return Math.round(v * k) / k; } const r = Math.round(v); return Math.abs(v % 1) === 0.5 ? (r % 2 === 0 ? r : r - 1) : r; },
  Clamp: (v: number, a: number, b: number) => clamp(v, a, b),
  Hypot: Math.hypot, Cbrt: Math.cbrt,
};

export class TimeSpan {
  static csName = 'TimeSpan';
  get __struct() { return true; }
  constructor(public ms = 0) {}
  __clone() { return new TimeSpan(this.ms); }
  get TotalSeconds() { return this.ms / 1000; }
  get TotalMilliseconds() { return this.ms; }
  get TotalMinutes() { return this.ms / 60000; }
  get Seconds() { return Math.trunc(this.ms / 1000) % 60; }
  get Milliseconds() { return Math.trunc(this.ms) % 1000; }
  get Minutes() { return Math.trunc(this.ms / 60000) % 60; }
  get Ticks() { return Math.round(this.ms * 10000); }
  static get Zero() { return new TimeSpan(0); }
  static FromSeconds(s: number) { return new TimeSpan(s * 1000); }
  static FromMilliseconds(ms: number) { return new TimeSpan(ms); }
  static FromMinutes(m: number) { return new TimeSpan(m * 60000); }
  static FromTicks(t: number) { return new TimeSpan(t / 10000); }
  Equals(o: any) { return o instanceof TimeSpan && o.ms === this.ms; }
  toString() { const s = this.ms / 1000; return `00:${String(Math.trunc(s / 60) % 60).padStart(2, '0')}:${(s % 60).toFixed(7).padStart(10, '0')}`; }
  static op_Addition(a: any, b: any) { if (a instanceof TimeSpan && b instanceof TimeSpan) return new TimeSpan(a.ms + b.ms); }
  static op_Subtraction(a: any, b: any) { if (a instanceof TimeSpan && b instanceof TimeSpan) return new TimeSpan(a.ms - b.ms); }
  static op_LessThan(a: TimeSpan, b: TimeSpan) { return a.ms < b.ms; }
  static op_GreaterThan(a: TimeSpan, b: TimeSpan) { return a.ms > b.ms; }
  static op_LessThanOrEqual(a: TimeSpan, b: TimeSpan) { return a.ms <= b.ms; }
  static op_GreaterThanOrEqual(a: TimeSpan, b: TimeSpan) { return a.ms >= b.ms; }
}

export class GameTime {
  static csName = 'GameTime';
  ElapsedGameTime = new TimeSpan();
  TotalGameTime = new TimeSpan();
  IsRunningSlowly = false;
}

class RandomCs {
  static csName = 'Random';
  private s: number;
  constructor(seed?: number) { this.s = seed === undefined ? (Math.random() * 2 ** 31) | 0 : seed | 0; }
  private rnd() { if (this.s === undefined) return Math.random(); this.s = (this.s * 1103515245 + 12345) & 0x7fffffff; return this.s / 0x80000000; }
  Next(a?: number, b?: number) { if (a === undefined) return Math.floor(this.rnd() * 2147483647); if (b === undefined) return Math.floor(this.rnd() * a); return a + Math.floor(this.rnd() * (b - a)); }
  NextDouble() { return this.rnd(); }
  NextSingle() { return this.rnd(); }
  static Shared = new RandomCs();
}

/* ============================================================ collections */

export class CsList<T = any> {
  static csName = 'List';
  items: T[] = [];
  constructor(init?: any) { if (Array.isArray(init)) this.items = init.slice(); else if (init instanceof CsList) this.items = init.items.slice(); else if (init && typeof init[Symbol.iterator] === 'function') this.items = [...init]; }
  __addAll(v: T[]) { this.items.push(...v); return this; }
  get Count() { return this.items.length; }
  get Capacity() { return this.items.length; }
  get_Item(i: number) { if (i < 0 || i >= this.items.length) throw ex('ArgumentOutOfRangeException', `Index was out of range (índice ${i}, Count ${this.items.length}).`); return this.items[i]; }
  __coerce?: (v: T) => T;
  set_Item(i: number, v: T) { if (i < 0 || i >= this.items.length) throw ex('ArgumentOutOfRangeException', `Index was out of range (índice ${i}).`); this.items[i] = this.__coerce ? this.__coerce(v) : v; }
  Add(v: T) { this.items.push(this.__coerce ? this.__coerce(v) : v); }
  AddRange(v: any) { this.items.push(...toArray(v)); }
  Insert(i: number, v: T) { this.items.splice(i, 0, this.__coerce ? this.__coerce(v) : v); }
  Remove(v: T) { const i = this.IndexOf(v); if (i < 0) return false; this.items.splice(i, 1); return true; }
  RemoveAt(i: number) { if (i < 0 || i >= this.items.length) throw ex('ArgumentOutOfRangeException', `Index was out of range (índice ${i}, Count ${this.items.length}).`); this.items.splice(i, 1); }
  RemoveRange(i: number, n: number) { this.items.splice(i, n); }
  RemoveAll(pred: (v: T) => boolean) { const before = this.items.length; this.items = this.items.filter((v) => !pred(v)); return before - this.items.length; }
  Clear() { this.items.length = 0; }
  Contains(v: T) { return this.IndexOf(v) >= 0; }
  IndexOf(v: T) { return this.items.findIndex((x) => eq(x, v)); }
  Find(p: (v: T) => boolean) { return this.items.find(p) ?? null; }
  FindIndex(p: (v: T) => boolean) { return this.items.findIndex(p); }
  FindAll(p: (v: T) => boolean) { return new CsList(this.items.filter(p)); }
  Exists(p: (v: T) => boolean) { return this.items.some(p); }
  TrueForAll(p: (v: T) => boolean) { return this.items.every(p); }
  ForEach(f: (v: T) => void) { for (const v of this.items.slice()) f(v); }
  Sort(cmp?: any) { this.items.sort(typeof cmp === 'function' ? cmp : (a: any, b: any) => cmpKeys(a, b, cmp)); }
  Reverse() { this.items.reverse(); }
  ToArray() { return this.items.slice(); }
  GetRange(i: number, n: number) { return new CsList(this.items.slice(i, i + n)); }
  ConvertAll<U>(f: (v: T) => U) { return new CsList<U>(this.items.map((v) => f(v))); }
  FindLast(p: (v: T) => boolean) { for (let i = this.items.length - 1; i >= 0; i--) if (p(this.items[i])) return this.items[i]; return null; }
  FindLastIndex(p: (v: T) => boolean) { for (let i = this.items.length - 1; i >= 0; i--) if (p(this.items[i])) return i; return -1; }
  LastIndexOf(v: T) { for (let i = this.items.length - 1; i >= 0; i--) if (eq(this.items[i], v)) return i; return -1; }
  InsertRange(i: number, v: any) { this.items.splice(i, 0, ...toArray(v)); }
  CopyTo(dst: any[], at = 0) { this.items.forEach((v, i) => { dst[at + i] = v; }); }
  BinarySearch(v: any) { let lo = 0, hi = this.items.length - 1; while (lo <= hi) { const m = (lo + hi) >> 1; const x: any = this.items[m]; if (eq(x, v)) return m; if (x < v) lo = m + 1; else hi = m - 1; } return ~lo; }
  AsReadOnly() { return this; }
  TrimExcess() { /* nada */ }
  EnsureCapacity(n: number) { return Math.max(n, this.items.length); }
  [Symbol.iterator]() { return this.items.slice()[Symbol.iterator](); }
  toString() { return 'System.Collections.Generic.List`1'; }
}

class CsQueue<T = any> extends CsList<T> {
  static override csName = 'Queue';
  Enqueue(v: T) { this.items.push(v); }
  Dequeue() { if (!this.items.length) throw ex('InvalidOperationException', 'Queue empty.'); return this.items.shift()!; }
  Peek() { if (!this.items.length) throw ex('InvalidOperationException', 'Queue empty.'); return this.items[0]; }
  TryDequeue(box: OutBox) { const ok = this.items.length > 0; box.v = ok ? this.items.shift() : null; return ok; }
  TryPeek(box: OutBox) { const ok = this.items.length > 0; box.v = ok ? this.items[0] : null; return ok; }
}
class CsStack<T = any> extends CsList<T> {
  static override csName = 'Stack';
  Push(v: T) { this.items.push(v); }
  Pop() { if (!this.items.length) throw ex('InvalidOperationException', 'Stack empty.'); return this.items.pop()!; }
  Peek() { if (!this.items.length) throw ex('InvalidOperationException', 'Stack empty.'); return this.items[this.items.length - 1]; }
  TryPop(box: OutBox) { const ok = this.items.length > 0; box.v = ok ? this.items.pop() : null; return ok; }
  TryPeek(box: OutBox) { const ok = this.items.length > 0; box.v = ok ? this.items[this.items.length - 1] : null; return ok; }
  override [Symbol.iterator]() { return this.items.slice().reverse()[Symbol.iterator](); }
}
class CsHashSet<T = any> extends CsList<T> {
  static override csName = 'HashSet';
  override Add(v: T): any { if (this.Contains(v)) return false; this.items.push(v); return true; }
  override AddRange(v: any) { for (const x of toArray(v)) this.Add(x); }
  UnionWith(v: any) { this.AddRange(v); }
  IntersectWith(v: any) { const o = toArray(v); this.items = this.items.filter((x) => o.some((y) => eq(x, y))); }
  ExceptWith(v: any) { const o = toArray(v); this.items = this.items.filter((x) => !o.some((y) => eq(x, y))); }
  SymmetricExceptWith(v: any) { for (const x of toArray(v)) { if (!this.Remove(x)) this.items.push(x); } }
  IsSubsetOf(v: any) { const o = toArray(v); return this.items.every((x) => o.some((y) => eq(x, y))); }
  IsSupersetOf(v: any) { return toArray(v).every((x) => this.Contains(x)); }
  Overlaps(v: any) { return toArray(v).some((x) => this.Contains(x)); }
  SetEquals(v: any) { const o = new CsHashSet(); o.AddRange(v); return o.Count === this.Count && this.IsSubsetOf(o.items); }
  RemoveWhere(p: (v: T) => boolean) { return this.RemoveAll(p); }
  TryGetValue(v: T, box: OutBox) { const i = this.IndexOf(v); box.v = i >= 0 ? this.items[i] : null; return i >= 0; }
}

class KeyValuePair { static csName = 'KeyValuePair'; constructor(public Key: any, public Value: any) {} Deconstruct(k: OutBox, v: OutBox) { k.v = this.Key; v.v = this.Value; } }

export class CsDictionary {
  static csName = 'Dictionary';
  m = new Map<any, any>();
  /** default(TValue): 0 para Dictionary<_, int> */
  vdef: () => any = () => null;
  private key(k: any) { return k && typeof k === 'object' && k.__struct ? k.toString() : k; }
  private keys = new Map<any, any>();
  get Count() { return this.m.size; }
  get_Item(k: any) { const kk = this.key(k); if (!this.m.has(kk)) throw ex('KeyNotFoundException', `The given key '${k}' was not present in the dictionary.`); return this.m.get(kk); }
  set_Item(k: any, v: any) { const kk = this.key(k); this.m.set(kk, v); this.keys.set(kk, k); }
  Add(k: any, v: any) { const kk = this.key(k); if (this.m.has(kk)) throw ex('ArgumentException', `An item with the same key has already been added. Key: ${k}`); this.set_Item(k, v); }
  TryAdd(k: any, v: any) { if (this.m.has(this.key(k))) return false; this.set_Item(k, v); return true; }
  Remove(k: any) { const kk = this.key(k); this.keys.delete(kk); return this.m.delete(kk); }
  ContainsKey(k: any) { return this.m.has(this.key(k)); }
  ContainsValue(v: any) { return [...this.m.values()].some((x) => eq(x, v)); }
  TryGetValue(k: any, box: OutBox) { const kk = this.key(k); if (this.m.has(kk)) { box.v = this.m.get(kk); return true; } box.v = this.vdef(); return false; }
  GetValueOrDefault(k: any, d?: any) { const kk = this.key(k); return this.m.has(kk) ? this.m.get(kk) : d !== undefined ? d : this.vdef(); }
  TryRemove(k: any, box: OutBox) { const kk = this.key(k); const ok = this.m.has(kk); box.v = ok ? this.m.get(kk) : this.vdef(); this.Remove(k); return ok; }
  EnsureCapacity(n: number) { return n; }
  TrimExcess() { /* nada */ }
  Clear() { this.m.clear(); this.keys.clear(); }
  get Keys() { return new CsList([...this.m.keys()].map((k) => this.keys.get(k) ?? k)); }
  get Values() { return new CsList([...this.m.values()]); }
  [Symbol.iterator]() { return [...this.m.entries()].map(([k, v]) => new KeyValuePair(this.keys.get(k) ?? k, v))[Symbol.iterator](); }
}

function eq(a: any, b: any) { return a === b || (a && a.__struct && a.Equals?.(b)); }
/** StringComparison / bool ignoreCase que pede comparação sem caixa */
function ic(c: any): boolean { return c === true || c === 1 || c === 3 || c === 5; }
function isCmp(c: any): boolean { return typeof c === 'number' && c >= 0 && c <= 5 && Number.isInteger(c); }
/** Trim/TrimStart/TrimEnd com chars opcionais (params char[]) */
function trimChars(s: string, args: any[], start: boolean, end: boolean): string {
  const set = args.length ? args.flatMap((a) => (typeof a === 'string' ? [...a] : toArray(a))) : null;
  const is = (c: string) => (set ? set.includes(c) : /\s/.test(c));
  let a = 0, b = s.length;
  if (start) while (a < b && is(s[a])) a++;
  if (end) while (b > a && is(s[b - 1])) b--;
  return s.slice(a, b);
}
/** string.Split com separadores char/string/arrays, count e StringSplitOptions */
function splitCs(s: string, args: any[]): string[] {
  const seps: string[] = [];
  let count = Infinity, opts = 0;
  const nums = args.filter((a) => typeof a === 'number');
  for (const a of args) { if (typeof a === 'string') seps.push(a); else if (a && typeof a === 'object') seps.push(...toArray(a).map(String)); }
  // (sep, count, options) ou (sep, options|count): um número só até 3 é StringSplitOptions
  if (nums.length >= 2) { count = nums[0]; opts = nums[1]; } else if (nums.length === 1) { if (nums[0] <= 3) opts = nums[0]; else count = nums[0]; }
  if (!seps.length) seps.push(' ', '\t', '\n', '\r');
  const parts: string[] = [];
  let i = 0, last = 0;
  while (i <= s.length && parts.length < count - 1) {
    const sep = seps.find((x) => x && s.startsWith(x, i));
    if (sep !== undefined && i < s.length) { parts.push(s.slice(last, i)); i += sep.length; last = i; } else i++;
  }
  parts.push(s.slice(last));
  let r = parts;
  if (opts & 2) r = r.map((x) => x.trim());
  if (opts & 1) r = r.filter((x) => x !== '');
  return r;
}
function toArray(v: any): any[] { if (Array.isArray(v)) return v; if (v instanceof CsList) return v.items; if (v && typeof v[Symbol.iterator] === 'function') return [...v]; if (typeof v === 'string') return [...v]; return []; }

/** LINQ (System.Linq) para arrays, listas e enumeráveis */
/** IGrouping<K, T> do GroupBy */
class CsGrouping extends CsList {
  static override csName = 'Grouping';
  constructor(public Key: any) { super(); }
}
function dedupe(a: any[]): any[] { const out: any[] = []; for (const x of a) if (!out.some((y) => eq(x, y))) out.push(x); return out; }
/** compara chaves (números, strings, CompareTo de structs/objetos) */
function cmpKeys(a: any, b: any, comparer?: any): number {
  if (comparer && typeof comparer.Compare === 'function') return comparer.Compare(a, b);
  if (a && typeof a === 'object' && typeof a.CompareTo === 'function') return a.CompareTo(b);
  if (a instanceof CsObject && activeRuntime) { const r = activeRuntime.interp.callVirtual(a, 'CompareTo', [b]); if (r.found) return r.v; }
  return a < b ? -1 : a > b ? 1 : 0;
}
/** OfType<T>: teste de tipo sem o interpretador */
function isOfType(x: any, t: string): boolean {
  const n = t.split('.').pop()!;
  if (x == null) return false;
  if (['int', 'Int32', 'long', 'short', 'byte'].includes(n)) return typeof x === 'number' && Number.isInteger(x);
  if (['float', 'double', 'Single', 'Double', 'decimal'].includes(n)) return typeof x === 'number';
  if (n === 'string' || n === 'String') return typeof x === 'string';
  if (n === 'bool' || n === 'Boolean') return typeof x === 'boolean';
  if (n === 'object' || n === 'Object') return true;
  if (x instanceof CsObject) return x.cls.isSubclassOf(n);
  return (x.constructor?.csName ?? x.constructor?.name) === n;
}

function linq(src: any, name: string, args: any[]): { ok: boolean; v?: any } {
  const arr = toArray(src);
  const f = args[0];
  const num = (sel?: (x: any) => any) => arr.map((x) => (sel ? sel(x) : x));
  const first = (p?: any, orDefault = false) => { const r = p ? arr.find(p) : arr[0]; if (r === undefined) { if (orDefault) return null; throw ex('InvalidOperationException', 'Sequence contains no matching element'); } return r; };
  switch (name) {
    case 'Where': return { ok: true, v: new CsList(arr.filter(f)) };
    case 'Select': return { ok: true, v: new CsList(arr.map(f)) };
    case 'Any': return { ok: true, v: f ? arr.some(f) : arr.length > 0 };
    case 'All': return { ok: true, v: arr.every(f) };
    case 'Count': return { ok: true, v: f ? arr.filter(f).length : arr.length };
    case 'First': return { ok: true, v: first(f) };
    case 'FirstOrDefault': return { ok: true, v: first(f, true) };
    case 'Last': { const r = (f ? arr.filter(f) : arr).at(-1); if (r === undefined) throw ex('InvalidOperationException', 'Sequence contains no elements'); return { ok: true, v: r }; }
    case 'LastOrDefault': return { ok: true, v: (f ? arr.filter(f) : arr).at(-1) ?? null };
    case 'Sum': return { ok: true, v: num(f).reduce((a, b) => a + b, 0) };
    case 'Average': { const v = num(f); if (!v.length) throw ex('InvalidOperationException', 'Sequence contains no elements'); return { ok: true, v: v.reduce((a, b) => a + b, 0) / v.length }; }
    case 'Max': case 'Min': {
      const v = num(f);
      if (!v.length) throw ex('InvalidOperationException', 'Sequence contains no elements');
      return { ok: true, v: v.reduce((a, b) => (name === 'Max' ? (cmpKeys(b, a) > 0 ? b : a) : (cmpKeys(b, a) < 0 ? b : a))) };
    }
    case 'OrderBy': case 'OrderByDescending': case 'ThenBy': case 'ThenByDescending': {
      const desc = name.endsWith('Descending');
      const key = f ?? ((x: any) => x);
      const cmp = (a: any, b: any) => { const r = cmpKeys(key(a), key(b), args[1]); return desc ? -r : r; };
      const prev: ((a: any, b: any) => number)[] = name.startsWith('Then') && src?.__order ? src.__order.cmps : [];
      const base: any[] = name.startsWith('Then') && src?.__order ? src.__order.src : arr;
      const cmps = [...prev, cmp];
      const out = new CsList(base.slice().sort((a, b) => { for (const c of cmps) { const r = c(a, b); if (r) return r; } return 0; }));
      (out as any).__order = { src: base, cmps };
      return { ok: true, v: out };
    }
    case 'Order': return { ok: true, v: new CsList(arr.slice().sort((a, b) => cmpKeys(a, b))) };
    case 'OrderDescending': return { ok: true, v: new CsList(arr.slice().sort((a, b) => -cmpKeys(a, b))) };
    case 'GroupBy': {
      const groups: CsGrouping[] = [];
      for (const x of arr) { const k = f(x); let g = groups.find((gg) => eq(gg.Key, k)); if (!g) { g = new CsGrouping(k); groups.push(g); } g.items.push(args[1] ? args[1](x) : x); }
      return { ok: true, v: new CsList(groups) };
    }
    case 'Aggregate': {
      if (args.length === 1) { if (!arr.length) throw ex('InvalidOperationException', 'Sequence contains no elements'); return { ok: true, v: arr.slice(1).reduce((a, b) => f(a, b), arr[0]) }; }
      const r = arr.reduce((a, b) => args[1](a, b), f);
      return { ok: true, v: args[2] ? args[2](r) : r };
    }
    case 'MaxBy': case 'MinBy': {
      if (!arr.length) return { ok: true, v: null };
      let best = arr[0], bk = f(best);
      for (const x of arr.slice(1)) { const k = f(x); if (name === 'MaxBy' ? cmpKeys(k, bk) > 0 : cmpKeys(k, bk) < 0) { best = x; bk = k; } }
      return { ok: true, v: best };
    }
    case 'ToDictionary': { const d = new CsDictionary(); for (const x of arr) d.Add(f(x), args[1] ? args[1](x) : x); return { ok: true, v: d }; }
    case 'ToHashSet': { const h = new CsHashSet(); h.AddRange(arr); return { ok: true, v: h }; }
    case 'OfType': { const t = callInfo.typeArgs?.[0] ?? ''; return { ok: true, v: new CsList(arr.filter((x) => isOfType(x, t))) }; }
    case 'Cast': return { ok: true, v: new CsList(arr) };
    case 'AsEnumerable': case 'AsReadOnly': return { ok: true, v: src };
    case 'SelectMany': return { ok: true, v: new CsList(arr.flatMap((x, i) => toArray(f(x, i)))) };
    case 'Zip': { const o = toArray(f); const n = Math.min(arr.length, o.length); return { ok: true, v: new CsList(Array.from({ length: n }, (_, i) => (args[1] ? args[1](arr[i], o[i]) : new CsTuple([arr[i], o[i]])))) }; }
    case 'TakeWhile': { const i = arr.findIndex((x, k) => !f(x, k)); return { ok: true, v: new CsList(i < 0 ? arr : arr.slice(0, i)) }; }
    case 'SkipWhile': { const i = arr.findIndex((x, k) => !f(x, k)); return { ok: true, v: new CsList(i < 0 ? [] : arr.slice(i)) }; }
    case 'TakeLast': return { ok: true, v: new CsList(arr.slice(Math.max(0, arr.length - f))) };
    case 'SkipLast': return { ok: true, v: new CsList(arr.slice(0, Math.max(0, arr.length - f))) };
    case 'Append': return { ok: true, v: new CsList([...arr, f]) };
    case 'Prepend': return { ok: true, v: new CsList([f, ...arr]) };
    case 'Union': { const h = new CsHashSet(); h.AddRange(arr); h.AddRange(f); return { ok: true, v: new CsList(h.items) }; }
    case 'Intersect': { const o = toArray(f); return { ok: true, v: new CsList(dedupe(arr.filter((x) => o.some((y) => eq(x, y))))) }; }
    case 'Except': { const o = toArray(f); return { ok: true, v: new CsList(dedupe(arr.filter((x) => !o.some((y) => eq(x, y))))) }; }
    case 'DistinctBy': { const seen: any[] = []; return { ok: true, v: new CsList(arr.filter((x) => { const k = f(x); if (seen.some((s) => eq(s, k))) return false; seen.push(k); return true; })) }; }
    case 'SequenceEqual': { const o = toArray(f); return { ok: true, v: o.length === arr.length && arr.every((x, i) => eq(x, o[i])) }; }
    case 'Single': case 'SingleOrDefault': {
      const m = f ? arr.filter(f) : arr;
      if (m.length > 1) throw ex('InvalidOperationException', 'Sequence contains more than one element');
      if (!m.length) { if (name === 'SingleOrDefault') return { ok: true, v: null }; throw ex('InvalidOperationException', 'Sequence contains no elements'); }
      return { ok: true, v: m[0] };
    }
    case 'ElementAtOrDefault': return { ok: true, v: arr[f] ?? null };
    case 'DefaultIfEmpty': return { ok: true, v: new CsList(arr.length ? arr : [f ?? null]) };
    case 'Chunk': { const out: any[][] = []; for (let i = 0; i < arr.length; i += f) out.push(arr.slice(i, i + f)); return { ok: true, v: new CsList(out) }; }
    case 'LongCount': return { ok: true, v: f ? arr.filter(f).length : arr.length };
    case 'ToList': return { ok: true, v: new CsList(arr) };
    case 'ToArray': return { ok: true, v: arr.slice() };
    case 'Contains': return { ok: true, v: arr.some((x) => eq(x, f)) };
    case 'Skip': return { ok: true, v: new CsList(arr.slice(f)) };
    case 'Take': return { ok: true, v: new CsList(arr.slice(0, f)) };
    case 'Reverse': return { ok: true, v: new CsList(arr.slice().reverse()) };
    case 'Distinct': return { ok: true, v: new CsList([...new Set(arr)]) };
    case 'ElementAt': return { ok: true, v: arr[f] };
    case 'Concat': return { ok: true, v: new CsList([...arr, ...toArray(f)]) };
  }
  return { ok: false };
}

/* ============================================================== graphics */

type Source = CanvasImageSource & { width: number; height: number };

/** runtime ativo (para APIs estáticas que leem arquivos: Texture2D.FromFile, SoundEffect.FromFile) */
let activeRuntime: XnaRuntime | null = null;

/** acha um arquivo do projeto pelo caminho (relativo, sem diferenciar maiúsculas) */
function findProjectFile(rt: XnaRuntime, path: string): string | null {
  const want = String(path).replace(/\\/g, '/').replace(/^\.?\//, '').toLowerCase();
  for (const k of rt.assets.files.keys()) if (k.toLowerCase() === want) return k;
  return null;
}

/** stream somente-leitura de um arquivo do projeto (TitleContainer.OpenStream) */
export class CsStream {
  static csName = 'Stream';
  Position = 0;
  constructor(public path: string, public bytes: Uint8Array) {}
  get Length() { return this.bytes.length; }
  get CanRead() { return true; }
  Dispose() { /* nada */ }
  Close() { /* nada */ }
}

class StreamReader {
  static csName = 'StreamReader';
  private text: string;
  private pos = 0;
  constructor(src: any) {
    if (src instanceof CsStream) this.text = new TextDecoder().decode(src.bytes);
    else if (typeof src === 'string') { const rt = activeRuntime; const k = rt ? findProjectFile(rt, src) : null; if (!k) throw ex('FileNotFoundException', `Could not find file '${src}'.`); this.text = new TextDecoder().decode(rt!.assets.files.get(k)); }
    else throw ex('ArgumentNullException', 'stream');
  }
  ReadToEnd() { const r = this.text.slice(this.pos); this.pos = this.text.length; return r; }
  Peek() { return this.pos < this.text.length ? this.text.charCodeAt(this.pos) : -1; }
  Read() { return this.pos < this.text.length ? this.text.charCodeAt(this.pos++) : -1; }
  ReadLine() { if (this.pos >= this.text.length) return null; let i = this.text.indexOf('\n', this.pos); if (i < 0) i = this.text.length; const l = this.text.slice(this.pos, i).replace(/\r$/, ''); this.pos = i + 1; return l; }
  get EndOfStream() { return this.pos >= this.text.length; }
  Dispose() { /* nada */ }
  Close() { /* nada */ }
}

/** System.IO.File no preview: arquivos do jogo gravados no localStorage do navegador */
const LS = 'gameide-monogame-file:';
const lsGet = (p: string) => { try { return localStorage.getItem(LS + p); } catch { return null; } };
const IOFile = {
  Exists: (p: string) => lsGet(String(p)) !== null || (!!activeRuntime && !!findProjectFile(activeRuntime, String(p))),
  ReadAllText: (p: string) => {
    const v = lsGet(String(p));
    if (v !== null) return v;
    const k = activeRuntime ? findProjectFile(activeRuntime, String(p)) : null;
    if (k) return new TextDecoder().decode(activeRuntime!.assets.files.get(k));
    throw ex('FileNotFoundException', `Could not find file '${p}'.`);
  },
  WriteAllText: (p: string, text: string) => { try { localStorage.setItem(LS + String(p), String(text ?? '')); } catch (e) { throw ex('IOException', (e as Error).message); } },
  Delete: (p: string) => { try { localStorage.removeItem(LS + String(p)); } catch { /* nada */ } },
};
const IODirectory = { CreateDirectory: (p: string) => ({ FullName: p }), Exists: () => true };
const IOPath = {
  DirectorySeparatorChar: '/',
  Combine: (...a: string[]) => a.filter((x) => x != null && x !== '').join('/').replace(/\/+/g, '/'),
  GetDirectoryName: (p: string) => String(p).replace(/[\\/][^\\/]*$/, ''),
  GetFileName: (p: string) => String(p).split(/[\\/]/).pop() ?? '',
  GetFileNameWithoutExtension: (p: string) => (String(p).split(/[\\/]/).pop() ?? '').replace(/\.[^.]*$/, ''),
  GetExtension: (p: string) => /\.[^./\\]*$/.exec(String(p))?.[0] ?? '',
};

export class Texture2D {
  static csName = 'Texture2D';
  /** Texture2D.FromFile(GraphicsDevice, caminho): lê PNG/JPG sem o pipeline de conteúdo */
  static FromFile(gd: any, path: string) {
    const rt: XnaRuntime | null = gd?.rt ?? activeRuntime;
    const k = rt ? findProjectFile(rt, path) : null;
    const bmp = k ? rt!.assets.images.get(k) : null;
    if (!bmp) throw ex('FileNotFoundException', `Could not find file '${path}'.`);
    const t = new Texture2D(bmp, bmp.width, bmp.height);
    t.Name = path;
    return t;
  }
  /** Texture2D.FromStream(GraphicsDevice, TitleContainer.OpenStream("assets/x.png")): mesmo caminho no desktop, Android e web */
  static FromStream(gd: any, stream: any) {
    const rt: XnaRuntime | null = gd?.rt ?? activeRuntime;
    const path = stream instanceof CsStream ? stream.path : null;
    const bmp = path && rt ? rt.assets.images.get(path) : null;
    if (!bmp) throw ex(path ? 'InvalidOperationException' : 'NotSupportedException', path ? `'${path}' não é uma imagem válida.` : 'Texture2D.FromStream no preview web aceita só streams de TitleContainer.OpenStream.');
    const t = new Texture2D(bmp, bmp.width, bmp.height);
    t.Name = path!;
    return t;
  }
  canvas: Source;
  /** textura inteiramente branca (fast path de tint com fillRect) */
  solidWhite = false;
  Name = '';
  private tintCache = new Map<string, HTMLCanvasElement>();
  constructor(_gd: any, w: number, h: number, ..._rest: any[]) {
    if (_gd instanceof ImageBitmap || _gd instanceof HTMLCanvasElement) { this.canvas = _gd as Source; return; }
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.trunc(w)); c.height = Math.max(1, Math.trunc(h));
    this.canvas = c;
  }
  get Width() { return this.canvas.width; }
  get Height() { return this.canvas.height; }
  get Bounds() { return new Rectangle(0, 0, this.Width, this.Height); }
  SetData(data: any[], ...rest: any[]) {
    const arr = Array.isArray(data) ? data : rest.find(Array.isArray) ?? [];
    let c = this.canvas as HTMLCanvasElement;
    if (!(c instanceof HTMLCanvasElement)) { const n = document.createElement('canvas'); n.width = this.Width; n.height = this.Height; this.canvas = c = n; }
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(c.width, c.height);
    let white = true;
    for (let i = 0; i < c.width * c.height && i < arr.length; i++) {
      const col = arr[i] as Color;
      const a = col.A;
      const k = a ? 255 / a : 0; // pré-multiplicado -> reto
      img.data[i * 4] = Math.min(255, col.R * k); img.data[i * 4 + 1] = Math.min(255, col.G * k); img.data[i * 4 + 2] = Math.min(255, col.B * k); img.data[i * 4 + 3] = a;
      if (!(col.R === 255 && col.G === 255 && col.B === 255 && a === 255)) white = false;
    }
    if (arr.length < c.width * c.height) white = false;
    ctx.putImageData(img, 0, 0);
    this.solidWhite = white;
    this.tintCache.clear();
  }
  GetData(arr: any[]) {
    const c = document.createElement('canvas'); c.width = this.Width; c.height = this.Height;
    const ctx = c.getContext('2d')!; ctx.drawImage(this.canvas, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    for (let i = 0; i < arr.length && i < c.width * c.height; i++) { const a = d[i * 4 + 3]; arr[i] = Color.raw(Math.round(d[i * 4] * a / 255), Math.round(d[i * 4 + 1] * a / 255), Math.round(d[i * 4 + 2] * a / 255), a); }
  }
  /** versão colorida (multiply) da textura, com cache */
  tinted(c: Color): Source {
    const key = c.css();
    let t = this.tintCache.get(key);
    if (!t) {
      if (this.tintCache.size > 64) this.tintCache.clear();
      t = document.createElement('canvas');
      t.width = this.Width; t.height = this.Height;
      const x = t.getContext('2d')!;
      x.drawImage(this.canvas, 0, 0);
      x.globalCompositeOperation = 'multiply';
      x.fillStyle = key; x.fillRect(0, 0, t.width, t.height);
      x.globalCompositeOperation = 'destination-in';
      x.drawImage(this.canvas, 0, 0);
      this.tintCache.set(key, t);
    }
    return t;
  }
  Dispose() { /* nada */ }
}

export class RenderTarget2D extends Texture2D {
  static override csName = 'RenderTarget2D';
  ctx: CanvasRenderingContext2D;
  constructor(gd: any, w: number, h: number, ...rest: any[]) {
    super(gd, w, h, ...rest);
    this.ctx = (this.canvas as HTMLCanvasElement).getContext('2d')!;
  }
}

export class SpriteFont {
  static csName = 'SpriteFont';
  LineSpacing: number;
  Spacing = 0;
  DefaultCharacter: string | null = null;
  constructor(public family: string, public px: number, public style: string) { this.LineSpacing = Math.round(px * 1.25); }
  get css() { return `${this.style} ${this.px}px ${this.family}`; }
  MeasureString(text: any) {
    const ctx = measureCtx();
    ctx.font = this.css;
    const lines = String(text ?? '').split('\n');
    const w = Math.max(...lines.map((l) => ctx.measureText(l).width + this.Spacing * Math.max(0, l.length - 1)));
    return new Vector2(w, lines.length * this.LineSpacing);
  }
}
let _mctx: CanvasRenderingContext2D | null = null;
const measureCtx = () => (_mctx ??= document.createElement('canvas').getContext('2d')!);

class Viewport {
  static csName = 'Viewport';
  get __struct() { return true; }
  constructor(public X = 0, public Y = 0, public Width = 0, public Height = 0) {}
  __clone() { return new Viewport(this.X, this.Y, this.Width, this.Height); }
  get Bounds() { return new Rectangle(this.X, this.Y, this.Width, this.Height); }
  get TitleSafeArea() { return this.Bounds; }
  get AspectRatio() { return this.Height ? this.Width / this.Height : 0; }
  MinDepth = 0; MaxDepth = 1;
}

const enumOf = (names: string[] | Record<string, number>, csName: string) => {
  const o: Record<string, number> = Array.isArray(names) ? Object.fromEntries(names.map((n, i) => [n, i])) : { ...names };
  Object.defineProperty(o, 'csName', { value: csName, enumerable: false });
  return o;
};
const SpriteSortMode = enumOf(['Deferred', 'Immediate', 'Texture', 'BackToFront', 'FrontToBack'], 'SpriteSortMode');
const SpriteEffects = enumOf({ None: 0, FlipHorizontally: 1, FlipVertically: 2 }, 'SpriteEffects');
class StateObj { constructor(public name: string) {} toString() { return this.name; } }
const BlendState = { Opaque: new StateObj('Opaque'), AlphaBlend: new StateObj('AlphaBlend'), Additive: new StateObj('Additive'), NonPremultiplied: new StateObj('NonPremultiplied') };
const SamplerState = { PointClamp: new StateObj('PointClamp'), PointWrap: new StateObj('PointWrap'), LinearClamp: new StateObj('LinearClamp'), LinearWrap: new StateObj('LinearWrap'), AnisotropicClamp: new StateObj('AnisotropicClamp'), AnisotropicWrap: new StateObj('AnisotropicWrap') };
const DepthStencilState = { None: new StateObj('None'), Default: new StateObj('Default'), DepthRead: new StateObj('DepthRead') };
const RasterizerState = { CullNone: new StateObj('CullNone'), CullClockwise: new StateObj('CullClockwise'), CullCounterClockwise: new StateObj('CullCounterClockwise') };

class EffectParameter { SetValue(_v: any) { /* shaders não são suportados */ } GetValueSingle() { return 0; } }
export class Effect {
  static csName = 'Effect';
  private params = new Map<string, EffectParameter>();
  Parameters = { get_Item: (k: string) => (this.params.get(k) ?? this.params.set(k, new EffectParameter()).get(k)!) };
  CurrentTechnique = { Passes: [{ Apply() { /* noop */ } }] };
  Techniques = { get_Item: () => this.CurrentTechnique };
  constructor(public Name = '') {}
}

interface DrawItem { depth: number; seq: number; run(ctx: CanvasRenderingContext2D): void }

export class GraphicsDevice {
  static csName = 'GraphicsDevice';
  target: RenderTarget2D | null = null;
  PresentationParameters: { BackBufferWidth: number; BackBufferHeight: number; IsFullScreen: boolean };
  drawCalls = 0;
  constructor(public rt: XnaRuntime) {
    const self = this;
    this.PresentationParameters = { get BackBufferWidth() { return self.rt.backW; }, get BackBufferHeight() { return self.rt.backH; }, get IsFullScreen() { return self.rt.fullScreen; } } as any;
  }
  get Viewport() { return this.target ? new Viewport(0, 0, this.target.Width, this.target.Height) : new Viewport(0, 0, this.rt.backW, this.rt.backH); }
  set Viewport(_v: Viewport) { /* viewport parcial não suportado */ }
  get ctx(): CanvasRenderingContext2D { return this.target ? this.target.ctx : this.rt.ctx; }
  /** transformação base: identidade no render target, letterbox na tela */
  baseTransform(): DOMMatrix { return this.target ? new DOMMatrix() : this.rt.screenMatrix(); }
  Clear(c: any) {
    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(this.baseTransform());
    const w = this.target ? this.target.Width : this.rt.backW, h = this.target ? this.target.Height : this.rt.backH;
    const col: Color = c instanceof Color ? c : Color.rgba(0x000000ff);
    ctx.clearRect(0, 0, w, h);
    if (col.A > 0) { ctx.globalAlpha = col.A / 255; ctx.fillStyle = col.css(); ctx.fillRect(0, 0, w, h); }
    ctx.restore();
  }
  SetRenderTarget(t: RenderTarget2D | null) { this.target = t ?? null; }
  SetRenderTargets(...t: any[]) { this.SetRenderTarget(t[0] ?? null); }
  get BlendState() { return BlendState.AlphaBlend; } set BlendState(_v: any) { /* ignorado */ }
  get SamplerStates() { return { get_Item: () => SamplerState.LinearClamp, set_Item: () => undefined }; }
}

export class SpriteBatch {
  static csName = 'SpriteBatch';
  private begun = false;
  private items: DrawItem[] = [];
  private sort = 0;
  private blend: StateObj = BlendState.AlphaBlend;
  private sampler: StateObj = SamplerState.LinearClamp;
  private matrix: Matrix | null = null;
  private gd: GraphicsDevice;
  constructor(graphicsDevice: GraphicsDevice) {
    if (!(graphicsDevice instanceof GraphicsDevice)) throw ex('ArgumentNullException', 'graphicsDevice');
    this.gd = graphicsDevice;
  }
  get GraphicsDevice() { return this.gd; }
  Begin(...args: any[]) {
    const n = named(args);
    if (this.begun) throw ex('InvalidOperationException', 'Begin cannot be called again until End has been successfully called.');
    const [sortMode, blend, sampler, , , effect, matrix] = args;
    this.sort = n.sortMode ?? sortMode ?? 0;
    this.blend = n.blendState ?? blend ?? BlendState.AlphaBlend;
    this.sampler = n.samplerState ?? sampler ?? SamplerState.LinearClamp;
    this.matrix = n.transformMatrix ?? matrix ?? null;
    if (n.effect ?? effect) this.GraphicsDevice.rt.warnOnce('effect', 'Effects (shaders HLSL) não são suportados no preview web: o lote é desenhado sem o shader.');
    this.begun = true;
    this.items = [];
  }
  private check(what: string) { if (!this.begun) throw ex('InvalidOperationException', `Begin must be called successfully before a ${what} can be called.`); }
  private push(depth: number, run: (ctx: CanvasRenderingContext2D) => void) {
    this.items.push({ depth, seq: this.items.length, run });
  }

  Draw(...args: any[]) {
    this.check('Draw');
    named(args);
    const tex = args[0] as Texture2D;
    if (!tex) throw ex('ArgumentNullException', 'texture');
    let dx = 0, dy = 0, dw = 0, dh = 0;
    let src: Rectangle | null = null;
    let color: Color = Color.rgba(0xffffffff);
    let rot = 0, ox = 0, oy = 0, sx = 1, sy = 1, effects = 0, depth = 0;
    let destRect = false;
    const a1 = args[1];
    if (a1 instanceof Rectangle) { destRect = true; dx = a1.X; dy = a1.Y; dw = a1.Width; dh = a1.Height; }
    else if (a1 instanceof Vector2) { dx = a1.X; dy = a1.Y; }
    else throw ex('ArgumentException', 'SpriteBatch.Draw: posição deve ser Vector2 ou Rectangle');
    if (args.length === 3) color = args[2];
    else if (args.length === 4) { src = args[2]; color = args[3]; }
    else if (args.length === 8 && destRect) { src = args[2]; color = args[3]; rot = args[4]; ox = args[5].X; oy = args[5].Y; effects = args[6]; depth = args[7]; }
    else if (args.length >= 9) {
      src = args[2]; color = args[3]; rot = args[4]; ox = args[5].X; oy = args[5].Y;
      const s = args[6]; if (s instanceof Vector2) { sx = s.X; sy = s.Y; } else { sx = sy = s; }
      effects = args[7]; depth = args[8];
    } else throw ex('ArgumentException', `SpriteBatch.Draw com ${args.length} argumentos não é suportado`);
    const sxr = src ? src.X : 0, syr = src ? src.Y : 0, sw = src ? src.Width : tex.Width, shr = src ? src.Height : tex.Height;
    if (destRect) { sx = sw ? dw / sw : 1; sy = shr ? dh / shr : 1; }
    const sampler = this.sampler;
    const fx = effects & 1 ? -1 : 1, fy = effects & 2 ? -1 : 1;
    const col = color instanceof Color ? color : Color.rgba(0xffffffff);
    if (col.A === 0) return;
    this.push(depth, (ctx) => {
      ctx.imageSmoothingEnabled = !String(sampler).startsWith('Point');
      ctx.globalAlpha = col.A / 255;
      const solid = tex.solidWhite;
      const img = solid || col.isOpaqueWhite || (col.R === col.A && col.G === col.A && col.B === col.A) ? tex.canvas : tex.tinted(col);
      // caminho rápido: sem rotação/flip
      if (!rot && fx === 1 && fy === 1) {
        const x = dx - ox * sx, y = dy - oy * sy, w = sw * sx, h = shr * sy;
        if (solid) { ctx.fillStyle = col.css(); ctx.fillRect(x, y, w, h); }
        else ctx.drawImage(img, sxr, syr, sw, shr, x, y, w, h);
        return;
      }
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(rot);
      ctx.scale(sx, sy);
      // espelha dentro do próprio quad (como o MonoGame)
      const cx = -ox + sw / 2, cy = -oy + shr / 2;
      ctx.translate(cx, cy);
      ctx.scale(fx, fy);
      if (solid) { ctx.fillStyle = col.css(); ctx.fillRect(-sw / 2, -shr / 2, sw, shr); }
      else ctx.drawImage(img, sxr, syr, sw, shr, -sw / 2, -shr / 2, sw, shr);
      ctx.restore();
    });
  }

  DrawString(...args: any[]) {
    this.check('DrawString');
    named(args);
    const font = args[0] as SpriteFont;
    if (!font) throw ex('ArgumentNullException', 'spriteFont');
    const text = String(args[1] ?? '');
    const pos = args[2] as Vector2;
    const col = (args[3] as Color) ?? Color.rgba(0xffffffff);
    let rot = 0, ox = 0, oy = 0, sx = 1, sy = 1, effects = 0, depth = 0;
    if (args.length >= 9) {
      rot = args[4]; ox = args[5].X; oy = args[5].Y;
      const s = args[6]; if (s instanceof Vector2) { sx = s.X; sy = s.Y; } else { sx = sy = s; }
      effects = args[7]; depth = args[8];
    }
    if (col.A === 0) return;
    this.push(depth, (ctx) => {
      ctx.save();
      ctx.translate(pos.X, pos.Y);
      ctx.rotate(rot);
      ctx.scale(sx * (effects & 1 ? -1 : 1), sy * (effects & 2 ? -1 : 1));
      ctx.translate(-ox, -oy);
      ctx.font = font.css;
      ctx.textBaseline = 'top';
      ctx.fillStyle = col.css();
      ctx.globalAlpha = col.A / 255;
      if (font.Spacing) (ctx as any).letterSpacing = font.Spacing + 'px';
      text.split('\n').forEach((line, i) => ctx.fillText(line, 0, i * font.LineSpacing));
      ctx.restore();
    });
  }

  End() {
    if (!this.begun) throw ex('InvalidOperationException', 'Begin must be called before calling End.');
    this.begun = false;
    const gd = this.GraphicsDevice;
    const ctx = gd.ctx;
    let items = this.items;
    if (this.sort === SpriteSortMode.BackToFront) items = items.slice().sort((a, b) => b.depth - a.depth || a.seq - b.seq);
    else if (this.sort === SpriteSortMode.FrontToBack) items = items.slice().sort((a, b) => a.depth - b.depth || a.seq - b.seq);
    ctx.save();
    let m = gd.baseTransform();
    if (this.matrix) { const t = this.matrix; m = m.multiply(new DOMMatrix([t.M11, t.M12, t.M21, t.M22, t.M41, t.M42])); }
    ctx.setTransform(m);
    ctx.globalCompositeOperation = this.blend === BlendState.Additive ? 'lighter' : 'source-over';
    for (const it of items) it.run(ctx);
    ctx.restore();
    gd.drawCalls += items.length;
    this.items = [];
  }
  Dispose() { /* nada */ }
}

/* ================================================================= input */

const KEYS: Record<string, number> = {
  None: 0, Back: 8, Tab: 9, Enter: 13, Pause: 19, CapsLock: 20, Escape: 27, Space: 32, PageUp: 33, PageDown: 34, End: 35, Home: 36,
  Left: 37, Up: 38, Right: 39, Down: 40, Insert: 45, Delete: 46,
  LeftShift: 160, RightShift: 161, LeftControl: 162, RightControl: 163, LeftAlt: 164, RightAlt: 165, LeftWindows: 91, RightWindows: 92,
  OemSemicolon: 186, OemPlus: 187, OemComma: 188, OemMinus: 189, OemPeriod: 190, OemQuestion: 191, OemTilde: 192, OemOpenBrackets: 219, OemPipe: 220, OemCloseBrackets: 221, OemQuotes: 222,
  Multiply: 106, Add: 107, Subtract: 109, Decimal: 110, Divide: 111,
};
for (let i = 0; i < 26; i++) KEYS[String.fromCharCode(65 + i)] = 65 + i;
for (let i = 0; i < 10; i++) { KEYS['D' + i] = 48 + i; KEYS['NumPad' + i] = 96 + i; }
for (let i = 1; i <= 12; i++) KEYS['F' + i] = 111 + i;
const Keys = enumOf(KEYS, 'Keys');

function keyCodeOf(e: KeyboardEvent): number | null {
  const c = e.code;
  if (/^Key[A-Z]$/.test(c)) return c.charCodeAt(3);
  if (/^Digit\d$/.test(c)) return 48 + +c[5];
  if (/^Numpad\d$/.test(c)) return 96 + +c[6];
  if (/^F\d+$/.test(c)) return 111 + +c.slice(1);
  const map: Record<string, number> = {
    ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Space: 32, Enter: 13, NumpadEnter: 13, Escape: 27, Backspace: 8, Tab: 9, Delete: 46, Insert: 45, Home: 36, End: 35, PageUp: 33, PageDown: 34,
    ShiftLeft: 160, ShiftRight: 161, ControlLeft: 162, ControlRight: 163, AltLeft: 164, AltRight: 165, CapsLock: 20,
    Semicolon: 186, Equal: 187, Comma: 188, Minus: 189, Period: 190, Slash: 191, Backquote: 192, BracketLeft: 219, Backslash: 220, BracketRight: 221, Quote: 222,
  };
  if (map[c] !== undefined) return map[c];
  // eventos sintéticos do gamepad virtual podem vir só com key
  const k = e.key;
  if (k === ' ') return 32;
  if (/^[a-z]$/i.test(k)) return k.toUpperCase().charCodeAt(0);
  return null;
}

class KeyboardState {
  static csName = 'KeyboardState';
  get __struct() { return true; }
  constructor(private down: Set<number> = new Set()) {}
  __clone() { return new KeyboardState(new Set(this.down)); }
  IsKeyDown(k: number) { return this.down.has(k); }
  IsKeyUp(k: number) { return !this.down.has(k); }
  GetPressedKeys() { return [...this.down]; }
  GetPressedKeyCount() { return this.down.size; }
  get CapsLock() { return false; }
  get NumLock() { return false; }
  get_Item(k: number) { return this.down.has(k) ? 1 : 0; }
  Equals(o: any) { return o instanceof KeyboardState && o.down.size === this.down.size && [...o.down].every((k) => this.down.has(k)); }
}

const ButtonState = enumOf({ Released: 0, Pressed: 1 }, 'ButtonState');

class MouseState {
  static csName = 'MouseState';
  get __struct() { return true; }
  constructor(public X = 0, public Y = 0, public LeftButton = 0, public RightButton = 0, public MiddleButton = 0, public ScrollWheelValue = 0) {}
  __clone() { return new MouseState(this.X, this.Y, this.LeftButton, this.RightButton, this.MiddleButton, this.ScrollWheelValue); }
  get Position() { return new Point(this.X, this.Y); }
  get HorizontalScrollWheelValue() { return 0; }
  get XButton1() { return 0; }
  get XButton2() { return 0; }
  Equals(o: any) { return o instanceof MouseState && o.X === this.X && o.Y === this.Y && o.LeftButton === this.LeftButton && o.RightButton === this.RightButton && o.ScrollWheelValue === this.ScrollWheelValue; }
}

const TouchLocationState = enumOf({ Invalid: 0, Moved: 1, Pressed: 2, Released: 3 }, 'TouchLocationState');
const GestureType = enumOf({ None: 0, Tap: 1, DoubleTap: 2, Hold: 4, HorizontalDrag: 8, VerticalDrag: 16, FreeDrag: 32, Pinch: 64, Flick: 128, DragComplete: 256, PinchComplete: 512 }, 'GestureType');

class TouchLocation {
  static csName = 'TouchLocation';
  get __struct() { return true; }
  constructor(public Id: number, public Position: Vector2, public State: number, public Pressure = 1) {}
  __clone() { return new TouchLocation(this.Id, this.Position.__clone(), this.State, this.Pressure); }
  Equals(o: any) { return o instanceof TouchLocation && o.Id === this.Id; }
}
class TouchCollection {
  static csName = 'TouchCollection';
  constructor(private list: TouchLocation[], public IsConnected = true) {}
  get Count() { return this.list.length; }
  get IsReadOnly() { return true; }
  get_Item(i: number) { if (i < 0 || i >= this.list.length) throw ex('ArgumentOutOfRangeException', `índice ${i}`); return this.list[i]; }
  FindById(id: number, box: OutBox) { const t = this.list.find((x) => x.Id === id); box.v = t ?? new TouchLocation(-1, Vector2.Zero, 0); return !!t; }
  [Symbol.iterator]() { return this.list[Symbol.iterator](); }
}
class GestureSample {
  static csName = 'GestureSample';
  get __struct() { return true; }
  constructor(public GestureType: number, public Position: Vector2, public Delta: Vector2 = Vector2.Zero, public Position2: Vector2 = Vector2.Zero, public Delta2: Vector2 = Vector2.Zero, public Timestamp = new TimeSpan(performance.now())) {}
  __clone() { return new GestureSample(this.GestureType, this.Position, this.Delta, this.Position2, this.Delta2, this.Timestamp); }
}

const Buttons = enumOf({ DPadUp: 1, DPadDown: 2, DPadLeft: 4, DPadRight: 8, Start: 16, Back: 32, LeftStick: 64, RightStick: 128, LeftShoulder: 256, RightShoulder: 512, BigButton: 2048, A: 4096, B: 8192, X: 16384, Y: 32768, LeftTrigger: 8388608, RightTrigger: 4194304 }, 'Buttons');
const PlayerIndex = enumOf(['One', 'Two', 'Three', 'Four'], 'PlayerIndex');
const STD_BUTTONS: [string, number][] = [['A', 0], ['B', 1], ['X', 2], ['Y', 3], ['LeftShoulder', 4], ['RightShoulder', 5], ['Back', 8], ['Start', 9], ['LeftStick', 10], ['RightStick', 11], ['BigButton', 16]];

class GamePadState {
  static csName = 'GamePadState';
  get __struct() { return true; }
  IsConnected = false;
  Buttons: Record<string, number> = {};
  DPad = { Up: 0, Down: 0, Left: 0, Right: 0 };
  ThumbSticks = { Left: Vector2.Zero, Right: Vector2.Zero };
  Triggers = { Left: 0, Right: 0 };
  private mask = 0;
  __clone() { return this; }
  static from(gp: Gamepad | null): GamePadState {
    const s = new GamePadState();
    for (const [n] of STD_BUTTONS) s.Buttons[n] = 0;
    if (!gp) return s;
    s.IsConnected = true;
    const b = (i: number) => (gp.buttons[i]?.pressed ? 1 : 0);
    for (const [n, i] of STD_BUTTONS) { s.Buttons[n] = b(i); if (b(i)) s.mask |= (Buttons as any)[n]; }
    s.DPad = { Up: b(12), Down: b(13), Left: b(14), Right: b(15) };
    if (b(12)) s.mask |= Buttons.DPadUp; if (b(13)) s.mask |= Buttons.DPadDown; if (b(14)) s.mask |= Buttons.DPadLeft; if (b(15)) s.mask |= Buttons.DPadRight;
    const dz = (v: number) => (Math.abs(v) < 0.15 ? 0 : v);
    s.ThumbSticks = { Left: new Vector2(dz(gp.axes[0] ?? 0), -dz(gp.axes[1] ?? 0)), Right: new Vector2(dz(gp.axes[2] ?? 0), -dz(gp.axes[3] ?? 0)) };
    s.Triggers = { Left: gp.buttons[6]?.value ?? 0, Right: gp.buttons[7]?.value ?? 0 };
    if (s.Triggers.Left > 0.5) s.mask |= Buttons.LeftTrigger; if (s.Triggers.Right > 0.5) s.mask |= Buttons.RightTrigger;
    return s;
  }
  IsButtonDown(b: number) { return (this.mask & b) === b; }
  IsButtonUp(b: number) { return (this.mask & b) !== b; }
}

/* ================================================================= audio */

const SoundState = enumOf({ Playing: 0, Paused: 1, Stopped: 2 }, 'SoundState');
const MediaState = enumOf({ Stopped: 0, Playing: 1, Paused: 2 }, 'MediaState');

export class SoundEffect {
  static csName = 'SoundEffect';
  /** SoundEffect.FromFile(caminho): WAV/OGG/MP3 cru, sem pipeline */
  static FromFile(path: string) {
    const rt = activeRuntime;
    const k = rt ? findProjectFile(rt, path) : null;
    if (!rt || !k) throw ex('FileNotFoundException', `Could not find file '${path}'.`);
    return new SoundEffect(rt, rt.assets.files.get(k)!, path);
  }
  /** SoundEffect.FromStream(TitleContainer.OpenStream("x.wav")) */
  static FromStream(stream: any) {
    const rt = activeRuntime;
    if (!rt || !(stream instanceof CsStream)) throw ex('NotSupportedException', 'SoundEffect.FromStream no preview web aceita só streams de TitleContainer.OpenStream.');
    return new SoundEffect(rt, stream.bytes, stream.path);
  }
  static MasterVolume = 1;
  buffer: AudioBuffer | null = null;
  private loading: Promise<AudioBuffer | null>;
  constructor(public rt: XnaRuntime, bytes: Uint8Array, public Name: string) {
    this.loading = rt.audio().decodeAudioData(bytes.slice().buffer).then((b) => (this.buffer = b)).catch(() => { rt.warnOnce('snd:' + Name, `Não foi possível decodificar o áudio "${Name}" no navegador.`); return null; });
  }
  get Duration() { return new TimeSpan((this.buffer?.duration ?? 0) * 1000); }
  Play(volume = 1, pitch = 0, pan = 0) { const i = this.CreateInstance(); i.Volume = volume; i.Pitch = pitch; i.Pan = pan; i.Play(); return true; }
  CreateInstance() { return new SoundEffectInstance(this); }
  whenReady(f: (b: AudioBuffer) => void) { if (this.buffer) f(this.buffer); else void this.loading.then((b) => b && f(b)); }
  Dispose() { /* nada */ }
}

class SoundEffectInstance {
  static csName = 'SoundEffectInstance';
  IsLooped = false;
  Volume = 1; Pitch = 0; Pan = 0;
  private node: AudioBufferSourceNode | null = null;
  private state = 2;
  constructor(private fx: SoundEffect) {}
  get State() { return this.state; }
  Play() {
    if (this.state === 1) return this.Resume();
    if (this.state === 0) return;
    this.state = 0;
    this.fx.whenReady((buf) => {
      if (this.state !== 0) return;
      const ctx = this.fx.rt.audio();
      const src = ctx.createBufferSource();
      src.buffer = buf; src.loop = this.IsLooped;
      src.playbackRate.value = Math.pow(2, this.Pitch);
      const gain = ctx.createGain(); gain.gain.value = this.Volume * SoundEffect.MasterVolume;
      const panner = ctx.createStereoPanner(); panner.pan.value = this.Pan;
      src.connect(gain).connect(panner).connect(ctx.destination);
      src.onended = () => { if (this.node === src) { this.state = 2; this.node = null; } };
      src.start();
      this.node = src;
    });
  }
  Pause() { if (this.state === 0) { this.Stop(); this.state = 1; } }
  Resume() { if (this.state === 1) { this.state = 2; this.Play(); } }
  Stop() { try { this.node?.stop(); } catch { /* */ } this.node = null; this.state = 2; }
  Dispose() { this.Stop(); }
}

class Song {
  static csName = 'Song';
  constructor(public url: string, public Name: string) {}
  get Duration() { return new TimeSpan(0); }
}

const MediaPlayer = {
  el: null as HTMLAudioElement | null,
  _vol: 1, _rep: false, _mute: false,
  Play(s: Song) { this.Stop(); const a = new Audio(s.url); a.loop = this._rep; a.volume = this._vol; a.muted = this._mute; void a.play().catch(() => undefined); this.el = a; },
  Pause() { this.el?.pause(); },
  Resume() { void this.el?.play().catch(() => undefined); },
  Stop() { if (this.el) { this.el.pause(); this.el.src = ''; this.el = null; } },
  get Volume() { return this._vol; }, set Volume(v: number) { this._vol = clamp(v, 0, 1); if (this.el) this.el.volume = this._vol; },
  get IsRepeating() { return this._rep; }, set IsRepeating(v: boolean) { this._rep = v; if (this.el) this.el.loop = v; },
  get IsMuted() { return this._mute; }, set IsMuted(v: boolean) { this._mute = v; if (this.el) this.el.muted = v; },
  get State() { return !this.el ? MediaState.Stopped : this.el.paused ? MediaState.Paused : MediaState.Playing; },
  get PlayPosition() { return new TimeSpan((this.el?.currentTime ?? 0) * 1000); },
};

/* ============================================================== content */

export interface Assets {
  images: Map<string, ImageBitmap>;
  files: Map<string, Uint8Array>;
}

class ContentManager {
  static csName = 'ContentManager';
  RootDirectory = 'Content';
  private cache = new Map<string, any>();
  constructor(private rt: XnaRuntime) {}
  private find(name: string, exts: string[]): string | null {
    const root = this.RootDirectory.replace(/\\/g, '/').replace(/\/$/, '');
    const base = (root ? root + '/' : '') + name.replace(/\\/g, '/');
    const keys = [...this.rt.assets.files.keys()];
    const lower = new Map(keys.map((k) => [k.toLowerCase(), k]));
    for (const e of ['', ...exts]) { const hit = lower.get((base + e).toLowerCase()); if (hit) return hit; }
    return null;
  }
  Load(...args: any[]) {
    const typeArgs: string[] = callInfo.typeArgs ?? ['Texture2D'];
    const name = String(args[0]);
    const t = typeArgs[0].split('.').pop()!;
    const key = t + ':' + name;
    if (this.cache.has(key)) return this.cache.get(key);
    let v: any;
    const notFound = () => ex('ContentLoadException', `The content file was not found: "${this.RootDirectory}/${name}" (${t}). Adicione o arquivo à pasta ${this.RootDirectory}/ e ao Content.mgcb.`);
    switch (t) {
      case 'Texture2D': {
        const p = this.find(name, ['.png', '.jpg', '.jpeg', '.bmp', '.gif', '.webp']);
        const bmp = p ? this.rt.assets.images.get(p) : null;
        if (!bmp) throw notFound();
        v = new Texture2D(bmp, bmp.width, bmp.height); v.Name = name;
        break;
      }
      case 'SpriteFont': {
        const p = this.find(name, ['.spritefont']);
        let family = 'Arial', size = 12, style = '', spacing = 0;
        if (p) {
          const xml = new TextDecoder().decode(this.rt.assets.files.get(p));
          family = /<FontName>\s*([^<]+?)\s*<\/FontName>/i.exec(xml)?.[1] ?? family;
          size = +(/<Size>\s*([\d.]+)\s*<\/Size>/i.exec(xml)?.[1] ?? size);
          spacing = +(/<Spacing>\s*([\d.]+)\s*<\/Spacing>/i.exec(xml)?.[1] ?? 0);
          const st = /<Style>\s*([^<]+?)\s*<\/Style>/i.exec(xml)?.[1] ?? 'Regular';
          style = /bold/i.test(st) ? 'bold' : /italic/i.test(st) ? 'italic' : '';
        } else this.rt.warnOnce('font:' + name, `SpriteFont "${name}" não encontrada (${this.RootDirectory}/${name}.spritefont). Usando Arial 12 no preview; no MonoGame real isso lançaria ContentLoadException.`);
        v = new SpriteFont(`"${family}", sans-serif`, Math.round(size * 96 / 72), style);
        v.Spacing = spacing;
        break;
      }
      case 'SoundEffect': {
        const p = this.find(name, ['.wav', '.ogg', '.mp3']);
        if (!p) throw notFound();
        v = new SoundEffect(this.rt, this.rt.assets.files.get(p)!, name);
        break;
      }
      case 'Song': {
        const p = this.find(name, ['.mp3', '.ogg', '.wav', '.m4a']);
        if (!p) throw notFound();
        const ext = p.split('.').pop();
        v = new Song(URL.createObjectURL(new Blob([this.rt.assets.files.get(p)! as BlobPart], { type: ext === 'mp3' ? 'audio/mpeg' : `audio/${ext}` })), name);
        break;
      }
      case 'Effect':
        this.rt.warnOnce('effect', 'Effects (shaders HLSL) não são suportados no preview web: Load<Effect> devolve um efeito vazio.');
        v = new Effect(name);
        break;
      default:
        throw ex('NotSupportedException', `Content.Load<${t}> não é suportado no preview web (suportados: Texture2D, SpriteFont, SoundEffect, Song, Effect).`);
    }
    this.cache.set(key, v);
    return v;
  }
  Unload() { this.cache.clear(); }
}

/* ============================================================ game base */

class GameWindow {
  static csName = 'GameWindow';
  Title = 'MonoGame';
  AllowUserResizing = false;
  IsBorderless = false;
  constructor(private rt: XnaRuntime) {}
  get ClientBounds() { return new Rectangle(0, 0, this.rt.backW, this.rt.backH); }
  ClientSizeChanged = null;
}

const DisplayOrientation = enumOf({ Default: 0, LandscapeLeft: 1, LandscapeRight: 2, Portrait: 4, PortraitDown: 8, Unknown: 16 }, 'DisplayOrientation');
const GraphicsProfile = enumOf(['Reach', 'HiDef'], 'GraphicsProfile');

export class GraphicsDeviceManager {
  static csName = 'GraphicsDeviceManager';
  PreferredBackBufferWidth = 800;
  PreferredBackBufferHeight = 480;
  IsFullScreen = false;
  SupportedOrientations = 0;
  SynchronizeWithVerticalRetrace = true;
  PreferMultiSampling = false;
  HardwareModeSwitch = true;
  GraphicsProfile = 0;
  PreferredBackBufferFormat = 0;
  constructor(private rt: XnaRuntime, game: any) {
    if (!(game instanceof CsObject) || !game.host) throw ex('ArgumentNullException', 'game');
    rt.graphics = this;
  }
  get GraphicsDevice() { return this.rt.gd; }
  ApplyChanges() { this.rt.applyBackBuffer(); }
  ToggleFullScreen() { this.IsFullScreen = !this.IsFullScreen; this.ApplyChanges(); }
}

class GameServices { private m = new Map<string, any>(); AddService(t: any, v: any) { this.m.set(String(t), v); } GetService(t: any) { return this.m.get(String(t)) ?? null; } RemoveService(t: any) { this.m.delete(String(t)); } }

class GameBase {
  Content: ContentManager;
  IsMouseVisible = false;
  IsFixedTimeStep = true;
  TargetElapsedTime = TimeSpan.FromSeconds(1 / 60);
  InactiveSleepTime = TimeSpan.FromSeconds(0.02);
  MaxElapsedTime = TimeSpan.FromMilliseconds(500);
  Window: GameWindow;
  Services = new GameServices();
  Components = new CsList();
  LaunchParameters = new CsDictionary();
  constructor(private rt: XnaRuntime, private self: CsObject) { this.Content = new ContentManager(rt); this.Window = new GameWindow(rt); }
  get GraphicsDevice() { return this.rt.gd; }
  get IsActive() { return document.hasFocus(); }
  Exit() { this.rt.exit(); }
  Run() { /* o preview chama o loop */ }
  RunOneFrame() { /* noop */ }
  ResetElapsedTime() { this.rt.resetElapsed(); }
  SuppressDraw() { this.rt.suppressDraw = true; }
  Tick() { /* noop */ }
  /** base.Initialize(): chama LoadContent (virtual), como no MonoGame */
  Initialize() { this.rt.callGame(this.self, 'LoadContent', []); }
  LoadContent() { /* virtual */ }
  UnloadContent() { /* virtual */ }
  Update(_gt: GameTime) { /* virtual */ }
  Draw(_gt: GameTime) { /* virtual */ }
  BeginRun() { /* virtual */ }
  EndRun() { /* virtual */ }
  OnExiting() { /* virtual */ }
  Dispose() { /* nada */ }
}

/* ================================================================ runtime */

const BUTTON_KEY: Record<number, 'l' | 'r' | 'm' | undefined> = { 0: 'l', 1: 'm', 2: 'r' };

interface Pointer { id: number; x: number; y: number; sx: number; sy: number; t0: number; state: number; moved: boolean; mouse: boolean; lastX: number; lastY: number; lastT: number; pendingUp?: boolean }

/** estado compartilhado do "jogo" emulado: tela, entrada, áudio, assets */
export class XnaRuntime implements Host {
  ctx: CanvasRenderingContext2D;
  gd: GraphicsDevice;
  graphics: GraphicsDeviceManager | null = null;
  backW = 800; backH = 480;
  fullScreen = false;
  suppressDraw = false;
  interp!: Interpreter;
  private keys = new Set<number>();
  private mouse = { x: 0, y: 0, l: 0, r: 0, m: 0, wheel: 0 };
  /** botões apertados e soltos antes de um Update ver o clique: soltam só no fim do próximo quadro */
  private mouseSeen = { l: true, r: true, m: true };
  private mousePendingUp = { l: false, r: false, m: false };
  private pointers = new Map<number, Pointer>();
  private released: Pointer[] = [];
  private gestures: GestureSample[] = [];
  enabledGestures = 0;
  private lastTap = { t: 0, x: 0, y: 0 };
  private warned = new Set<string>();
  private actx: AudioContext | null = null;
  private globals: Record<string, any>;
  private disposers: (() => void)[] = [];
  onExit: () => void = () => undefined;
  onResetElapsed: () => void = () => undefined;
  callGame: (self: CsObject, name: string, args: any[]) => any = () => undefined;

  constructor(public canvas: HTMLCanvasElement, public assets: Assets, public log: Host['log']) {
    this.ctx = canvas.getContext('2d')!;
    activeRuntime = this;
    this.gd = new GraphicsDevice(this);
    this.globals = this.buildGlobals();
    this.bindInput();
  }

  /* ------------------------------------------------------------ screen */
  applyBackBuffer() {
    const g = this.graphics;
    this.fullScreen = !!g?.IsFullScreen;
    if (this.fullScreen) { this.backW = this.canvas.width; this.backH = this.canvas.height; }
    else if (g) { this.backW = Math.max(1, g.PreferredBackBufferWidth | 0); this.backH = Math.max(1, g.PreferredBackBufferHeight | 0); }
  }
  onCanvasResize() { if (this.fullScreen) this.applyBackBuffer(); }
  /** escala "letterbox" do back buffer para o canvas do preview */
  screenMatrix(): DOMMatrix {
    const cw = this.canvas.width, ch = this.canvas.height;
    const s = Math.min(cw / this.backW, ch / this.backH);
    return new DOMMatrix([s, 0, 0, s, (cw - this.backW * s) / 2, (ch - this.backH * s) / 2]);
  }
  beginFrame() {
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    if (this.backW !== this.canvas.width || this.backH !== this.canvas.height) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, this.canvas.width, this.canvas.height); }
    this.gd.target = null;
    this.gd.drawCalls = 0;
  }
  exit() { this.onExit(); }
  resetElapsed() { this.onResetElapsed(); }
  warnOnce(key: string, msg: string) { if (this.warned.has(key)) return; this.warned.add(key); this.log('warn', msg); }

  audio(): AudioContext {
    if (!this.actx) this.actx = new AudioContext();
    if (this.actx.state === 'suspended') void this.actx.resume().catch(() => undefined);
    return this.actx;
  }

  /* ------------------------------------------------------------- input */
  private toGame(clientX: number, clientY: number) {
    const r = this.canvas.getBoundingClientRect();
    const cx = (clientX - r.left) * (this.canvas.width / (r.width || 1));
    const cy = (clientY - r.top) * (this.canvas.height / (r.height || 1));
    const m = this.screenMatrix().inverse();
    const p = new DOMPoint(cx, cy).matrixTransform(m);
    return { x: p.x, y: p.y };
  }

  private bindInput() {
    const on = <K extends keyof WindowEventMap>(t: EventTarget, ev: K | string, fn: (e: any) => void, opts?: AddEventListenerOptions) => { t.addEventListener(ev, fn, opts); this.disposers.push(() => t.removeEventListener(ev, fn, opts)); };
    on(window, 'keydown', (e: KeyboardEvent) => { const k = keyCodeOf(e); if (k !== null) { this.keys.add(k); if (k >= 32 && k <= 40) e.preventDefault?.(); } });
    on(window, 'keyup', (e: KeyboardEvent) => { const k = keyCodeOf(e); if (k !== null) this.keys.delete(k); });
    on(window, 'blur', () => this.keys.clear());
    const c = this.canvas;
    c.style.touchAction = 'none';
    on(c, 'pointerdown', (e: PointerEvent) => {
      try { c.setPointerCapture?.(e.pointerId); } catch { /* ponteiro já liberado */ }
      if (this.actx?.state === 'suspended') void this.actx.resume();
      const p = this.toGame(e.clientX, e.clientY);
      if (e.pointerType === 'mouse') {
        this.mouse.x = p.x; this.mouse.y = p.y;
        const b = BUTTON_KEY[e.button];
        if (b) { this.mouse[b] = 1; this.mouseSeen[b] = false; this.mousePendingUp[b] = false; }
      }
      // mouse (botão esquerdo) também vira toque, como TouchPanel.EnableMouseTouchPoint
      if (e.pointerType !== 'mouse' || e.button === 0) {
        const now = performance.now();
        this.pointers.set(e.pointerId, { id: e.pointerId, x: p.x, y: p.y, sx: p.x, sy: p.y, t0: now, state: TouchLocationState.Pressed, moved: false, mouse: e.pointerType === 'mouse', lastX: p.x, lastY: p.y, lastT: now });
      }
    });
    on(c, 'pointermove', (e: PointerEvent) => {
      const p = this.toGame(e.clientX, e.clientY);
      if (e.pointerType === 'mouse') { this.mouse.x = p.x; this.mouse.y = p.y; }
      const t = this.pointers.get(e.pointerId);
      if (!t) return;
      const dx = p.x - t.x, dy = p.y - t.y;
      t.lastX = t.x; t.lastY = t.y; t.lastT = performance.now();
      t.x = p.x; t.y = p.y;
      if (Math.hypot(p.x - t.sx, p.y - t.sy) > 10) {
        if (!t.moved) t.moved = true;
        const g = this.enabledGestures;
        if (g & GestureType.FreeDrag) this.pushGesture(GestureType.FreeDrag, p, new Vector2(dx, dy));
        else if (g & GestureType.HorizontalDrag && Math.abs(dx) >= Math.abs(dy)) this.pushGesture(GestureType.HorizontalDrag, p, new Vector2(dx, 0));
        else if (g & GestureType.VerticalDrag && Math.abs(dy) > Math.abs(dx)) this.pushGesture(GestureType.VerticalDrag, p, new Vector2(0, dy));
      }
    });
    const up = (e: PointerEvent) => {
      const p = this.toGame(e.clientX, e.clientY);
      if (e.pointerType === 'mouse') {
        const b = BUTTON_KEY[e.button];
        if (b) { if (this.mouseSeen[b]) this.mouse[b] = 0; else this.mousePendingUp[b] = true; }
      }
      const t = this.pointers.get(e.pointerId);
      if (!t) return;
      t.x = p.x; t.y = p.y;
      // toque rápido (apertou e soltou entre dois Updates): o jogo ainda vê Pressed neste quadro
      if (t.state === TouchLocationState.Pressed) t.pendingUp = true;
      else { this.pointers.delete(e.pointerId); t.state = TouchLocationState.Released; this.released.push(t); }
      const now = performance.now();
      const g = this.enabledGestures;
      if (!t.moved && now - t.t0 < 400) {
        if (g & GestureType.DoubleTap && now - this.lastTap.t < 300 && Math.hypot(p.x - this.lastTap.x, p.y - this.lastTap.y) < 30) this.pushGesture(GestureType.DoubleTap, p);
        else if (g & GestureType.Tap) this.pushGesture(GestureType.Tap, p);
        this.lastTap = { t: now, x: p.x, y: p.y };
      } else if (t.moved) {
        const dt = Math.max(1, now - t.lastT) / 1000;
        const vx = (p.x - t.lastX) / dt, vy = (p.y - t.lastY) / dt;
        if (g & GestureType.Flick && Math.hypot(vx, vy) > 600) this.pushGesture(GestureType.Flick, p, new Vector2(vx, vy));
        if (g & (GestureType.FreeDrag | GestureType.HorizontalDrag | GestureType.VerticalDrag) && g & GestureType.DragComplete) this.pushGesture(GestureType.DragComplete, p);
      }
    };
    on(c, 'pointerup', up);
    on(c, 'pointercancel', up);
    on(c, 'wheel', (e: WheelEvent) => { this.mouse.wheel -= Math.sign(e.deltaY) * 120; e.preventDefault(); }, { passive: false });
    on(c, 'contextmenu', (e: Event) => e.preventDefault());
  }

  private pushGesture(type: number, p: { x: number; y: number }, delta = Vector2.Zero) {
    if (!(this.enabledGestures & type)) return;
    if (this.gestures.length > 64) this.gestures.shift();
    this.gestures.push(new GestureSample(type, new Vector2(p.x, p.y), delta));
  }

  /** chamado após cada Update: Pressed -> Moved, solta os Released */
  endInputFrame() {
    const pend = [...this.pointers.values()].filter((p) => p.pendingUp);
    for (const p of this.pointers.values()) if (p.state === TouchLocationState.Pressed) p.state = TouchLocationState.Moved;
    this.released = [];
    for (const p of pend) { this.pointers.delete(p.id); p.pendingUp = false; p.state = TouchLocationState.Released; this.released.push(p); }
    for (const b of ['l', 'r', 'm'] as const) {
      if (this.mousePendingUp[b]) { this.mouse[b] = 0; this.mousePendingUp[b] = false; }
      this.mouseSeen[b] = true;
    }
    if (this.enabledGestures & GestureType.Hold) {
      const now = performance.now();
      for (const p of this.pointers.values()) if (!p.moved && now - p.t0 > 1000 && !(p as any).held) { (p as any).held = true; this.pushGesture(GestureType.Hold, p); }
    }
  }

  private touches(): TouchCollection {
    const list = [...this.pointers.values(), ...this.released].map((p) => new TouchLocation(p.id, new Vector2(p.x, p.y), p.state));
    return new TouchCollection(list);
  }

  /* ----------------------------------------------------------- globals */
  private buildGlobals(): Record<string, any> {
    const rt = this;
    const write = (level: 'log' | 'warn' | 'error') => (...a: any[]) => {
      const loc = rt.interp?.location;
      let msg = a.length ? rt.interp.str(a[0]) : '';
      if (a.length > 1 && typeof a[0] === 'string') msg = rt.global('string').Format(a[0], ...a.slice(1));
      // saída do REPL não aponta para arquivo do jogo
      if (!loc || loc.file === '<repl>') rt.log(level, msg); else rt.log(level, msg, loc.file, loc.line);
    };
    const Console = { WriteLine: write('log'), Write: write('log') };
    const Debug = { WriteLine: write('log'), Write: write('log'), Print: write('log'), Assert: (c: boolean, m?: string) => { if (!c) write('error')('Assert falhou' + (m ? ': ' + m : '')); }, Fail: write('error') };
    const Keyboard = { GetState: () => new KeyboardState(new Set(rt.keys)) };
    const Mouse = { GetState: () => new MouseState(Math.trunc(rt.mouse.x), Math.trunc(rt.mouse.y), rt.mouse.l, rt.mouse.r, rt.mouse.m, rt.mouse.wheel), SetPosition: () => undefined, get WindowHandle() { return 0; } };
    const TouchPanel = {
      GetState: () => rt.touches(),
      get EnabledGestures() { return rt.enabledGestures; }, set EnabledGestures(v: number) { rt.enabledGestures = v; },
      get IsGestureAvailable() { return rt.gestures.length > 0; },
      ReadGesture: () => { const g = rt.gestures.shift(); if (!g) throw ex('InvalidOperationException', 'Nenhum gesto disponível (verifique IsGestureAvailable).'); return g; },
      DisplayWidth: 0, DisplayHeight: 0, DisplayOrientation: 0, EnableMouseTouchPoint: true, EnableMouseGestures: true, EnableHighFrequencyTouch: false,
      GetCapabilities: () => ({ IsConnected: true, MaximumTouchCount: 10, HasPressure: false }),
    };
    const GamePad = {
      GetState: (i: any = 0) => GamePadState.from((navigator.getGamepads?.() ?? [])[typeof i === 'number' ? i : 0] ?? null),
      SetVibration: () => false,
      GetCapabilities: (i: any = 0) => ({ IsConnected: !!(navigator.getGamepads?.() ?? [])[i], GamePadType: 1 }),
      MaximumGamePadCount: 4,
    };
    const parseNum = (int: boolean) => (s: string) => { const v = int ? parseInt(s, 10) : parseFloat(s); if (Number.isNaN(v)) throw ex('FormatException', `Input string '${s}' was not in a correct format.`); return v; };
    const tryParse = (int: boolean) => (s: string, box: OutBox) => { const v = int ? parseInt(s, 10) : parseFloat(s); box.v = Number.isNaN(v) ? 0 : v; return !Number.isNaN(v); };
    const intT = { MaxValue: 2147483647, MinValue: -2147483648, Parse: parseNum(true), TryParse: tryParse(true) };
    const floatT = { MaxValue: 3.4028235e38, MinValue: -3.4028235e38, Epsilon: 1.401298e-45, PositiveInfinity: Infinity, NegativeInfinity: -Infinity, NaN: NaN, Parse: parseNum(false), TryParse: tryParse(false), IsNaN: Number.isNaN, IsInfinity: (v: number) => !Number.isFinite(v) && !Number.isNaN(v) };
    const stringT = {
      Empty: '', IsNullOrEmpty: (s: any) => s == null || s === '', IsNullOrWhiteSpace: (s: any) => s == null || !String(s).trim(),
      Format: (f: string, ...a: any[]) => { if (a.length === 1 && Array.isArray(a[0])) a = a[0]; return f.replace(/\{\{|\}\}|\{(\d+)(?:,(-?\d+))?(?::([^}]+))?\}/g, (m, i, al, fm) => (m === '{{' ? '{' : m === '}}' ? '}' : padAlign(rt.interp.str(a[+i], fm), al ? +al : undefined))); },
      Join: (sep: string, ...a: any[]) => (a.length === 1 && typeof a[0] === 'object' ? toArray(a[0]) : a).map((x) => rt.interp.str(x)).join(sep),
      Concat: (...a: any[]) => a.map((x) => rt.interp.str(x)).join(''),
      Compare: (a: string, b: string, c?: any) => { if (c === true || ic(c)) { a = a?.toLowerCase(); b = b?.toLowerCase(); } return a < b ? -1 : a > b ? 1 : 0; },
      CompareOrdinal: (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0),
      Equals: (a: string, b: string, c?: any) => (ic(c) ? a?.toLowerCase() === b?.toLowerCase() : a === b),
    };
    const isLetter = (c: string) => /\p{L}/u.test(c);
    const ch = (f: (c: string) => boolean) => (a: any, i?: number) => { const c = typeof i === 'number' ? String(a)[i] : String(a); return !!c && f(c); };
    const charT = {
      MinValue: '\0', MaxValue: '\uffff',
      IsDigit: ch((c) => /\p{Nd}/u.test(c)), IsNumber: ch((c) => /\p{N}/u.test(c)), IsLetter: ch(isLetter), IsLetterOrDigit: ch((c) => /[\p{L}\p{Nd}]/u.test(c)),
      IsWhiteSpace: ch((c) => /\s/.test(c)), IsUpper: ch((c) => isLetter(c) && c === c.toUpperCase() && c !== c.toLowerCase()), IsLower: ch((c) => isLetter(c) && c === c.toLowerCase() && c !== c.toUpperCase()),
      IsPunctuation: ch((c) => /\p{P}/u.test(c)), IsSymbol: ch((c) => /\p{S}/u.test(c)), IsControl: ch((c) => /\p{Cc}/u.test(c)), IsSeparator: ch((c) => /\p{Z}/u.test(c)),
      IsAscii: ch((c) => c.charCodeAt(0) < 128), IsAsciiDigit: ch((c) => c >= '0' && c <= '9'), IsAsciiLetter: ch((c) => /[A-Za-z]/.test(c)), IsAsciiLetterOrDigit: ch((c) => /[A-Za-z0-9]/.test(c)),
      IsSurrogate: ch((c) => /[\ud800-\udfff]/.test(c)), IsHighSurrogate: ch((c) => /[\ud800-\udbff]/.test(c)), IsLowSurrogate: ch((c) => /[\udc00-\udfff]/.test(c)),
      ToUpper: (c: string) => c.toUpperCase(), ToLower: (c: string) => c.toLowerCase(), ToUpperInvariant: (c: string) => c.toUpperCase(), ToLowerInvariant: (c: string) => c.toLowerCase(),
      GetNumericValue: (c: string, i?: number) => { const x = typeof i === 'number' ? c[i] : c; return /[0-9]/.test(x) ? +x : -1; },
      Parse: (s: string) => { if (typeof s !== 'string' || s.length !== 1) throw ex('FormatException', 'String must be exactly one character long.'); return s; },
      TryParse: (s: string, box: OutBox) => { const ok = typeof s === 'string' && s.length === 1; box.v = ok ? s : '\0'; return ok; },
      ConvertFromUtf32: (n: number) => String.fromCodePoint(n), ConvertToUtf32: (s: string, i = 0) => s.codePointAt(i),
    };
    const roundEven = (v: number) => { const r = Math.round(v); return Math.abs(v % 1) === 0.5 && r % 2 !== 0 ? r - 1 : r; };
    const toNum = (int: boolean) => (v: any, base?: number) => {
      if (typeof v === 'number') return int ? roundEven(v) : v;
      if (typeof v === 'boolean') return v ? 1 : 0;
      if (v == null) return 0;
      if (typeof v === 'string' && v.length === 1 && !/[0-9]/.test(v) && int) return v.charCodeAt(0);
      const n = int ? parseInt(String(v), base ?? 10) : parseFloat(String(v));
      if (Number.isNaN(n)) throw ex('FormatException', `Input string '${v}' was not in a correct format.`);
      return n;
    };
    const Convert = {
      ToInt32: toNum(true), ToInt64: toNum(true), ToInt16: toNum(true), ToByte: toNum(true), ToUInt32: toNum(true),
      ToSingle: toNum(false), ToDouble: toNum(false), ToDecimal: toNum(false),
      ToBoolean: (v: any) => (typeof v === 'string' ? /^true$/i.test(v.trim()) : !!v),
      ToString: (v: any, b?: number) => (typeof v === 'number' && b ? Math.trunc(v).toString(b) : rt.interp.str(v)),
      ToChar: (v: any) => (typeof v === 'number' ? String.fromCharCode(v) : String(v)[0]),
      ToBase64String: (a: any) => btoa(String.fromCharCode(...toArray(a))), FromBase64String: (s: string) => [...atob(s)].map((c) => c.charCodeAt(0)),
    };
    const no = () => false;
    const OperatingSystem = {
      IsAndroid: no, IsIOS: no, IsWindows: no, IsLinux: no, IsMacOS: no, IsMacCatalyst: no, IsTvOS: no, IsWatchOS: no, IsFreeBSD: no, IsWasi: no,
      IsBrowser: () => true, IsOSPlatform: (p: string) => /^browser$/i.test(String(p)),
      IsAndroidVersionAtLeast: no, IsIOSVersionAtLeast: no, IsWindowsVersionAtLeast: no, IsMacOSVersionAtLeast: no,
    };
    const OSPlatform = { Windows: 'Windows', Linux: 'Linux', OSX: 'OSX', FreeBSD: 'FreeBSD', Create: (s: string) => s };
    const RuntimeInformation = { IsOSPlatform: (p: string) => p === 'Browser', OSDescription: 'Browser (GameIDE preview web)', FrameworkDescription: 'GameIDE C# (preview web)', OSArchitecture: 'Wasm', ProcessArchitecture: 'Wasm' };
    const arr = (a: any) => (Array.isArray(a) ? a : toArray(a));
    const ArrayT = {
      Empty: () => [], Reverse: (a: any[], i?: number, n?: number) => { if (i === undefined) a.reverse(); else a.splice(i, n!, ...a.slice(i, i + n!).reverse()); },
      Sort: (a: any[], b?: any) => { if (Array.isArray(b)) { const idx = a.map((_, i) => i).sort((x, y) => cmpKeys(a[x], a[y])); const ka = idx.map((i) => a[i]), vb = idx.map((i) => b[i]); ka.forEach((v, i) => { a[i] = v; b[i] = vb[i]; }); } else a.sort(typeof b === 'function' ? b : (x: any, y: any) => cmpKeys(x, y, b)); },
      IndexOf: (a: any[], v: any, from = 0) => a.findIndex((x, i) => i >= from && eq(x, v)), LastIndexOf: (a: any[], v: any) => { for (let i = a.length - 1; i >= 0; i--) if (eq(a[i], v)) return i; return -1; },
      Clear: (a: any[], i = 0, n?: number) => { const d = typeof a[0] === 'number' ? 0 : typeof a[0] === 'boolean' ? false : null; for (let k = i; k < i + (n ?? a.length - i); k++) a[k] = d; },
      Copy: (...x: any[]) => { if (x.length === 3) { const [s, d, n] = x; for (let i = 0; i < n; i++) d[i] = s[i]; } else { const [s, si, d, di, n] = x; const tmp = s.slice(si, si + n); for (let i = 0; i < n; i++) d[di + i] = tmp[i]; } },
      Fill: (a: any[], v: any, i = 0, n?: number) => { for (let k = i; k < i + (n ?? a.length - i); k++) a[k] = v?.__clone ? v.__clone() : v; },
      ConvertAll: (a: any, f: (v: any) => any) => arr(a).map((v) => f(v)),
      Find: (a: any, p: (v: any) => boolean) => arr(a).find(p) ?? null, FindAll: (a: any, p: (v: any) => boolean) => arr(a).filter(p),
      FindIndex: (a: any, p: (v: any) => boolean) => arr(a).findIndex(p), FindLast: (a: any, p: (v: any) => boolean) => [...arr(a)].reverse().find(p) ?? null,
      Exists: (a: any, p: (v: any) => boolean) => arr(a).some(p), TrueForAll: (a: any, p: (v: any) => boolean) => arr(a).every(p),
      ForEach: (a: any, f: (v: any) => void) => { for (const v of arr(a)) f(v); },
      Resize: (box: OutBox, n: number) => { const a: any[] = box.v ?? []; const d = typeof a[0] === 'number' ? 0 : typeof a[0] === 'boolean' ? false : null; box.v = Array.from({ length: n }, (_, i) => (i < a.length ? a[i] : d)); },
      BinarySearch: (a: any[], v: any) => new CsList(a).BinarySearch(v),
    };
    const Tuple = { Create: (...a: any[]) => new CsTuple(a) };
    const Guid = { NewGuid: () => { const id = crypto.randomUUID?.() ?? Math.random().toString(16).slice(2); return { ToString: () => id, toString: () => id }; }, Empty: { ToString: () => '00000000-0000-0000-0000-000000000000' } };
    const ExceptionT = (name: string) => { const f = function (msg?: string) { return new CsException(name, msg ?? `Exception of type '${name}' was thrown.`); }; (f as any).csName = name; return f; };
    const g: Record<string, any> = {
      Vector2, Vector3, Point, Rectangle, Color, Matrix, MathHelper, Math: MathNet, MathF: MathNet, TimeSpan, GameTime, Random: RandomCs,
      Texture2D, RenderTarget2D, SpriteFont, SpriteBatch, GraphicsDevice, GraphicsDeviceManager, Viewport, Effect, BasicEffect: Effect,
      SpriteSortMode, SpriteEffects, BlendState, SamplerState, DepthStencilState, RasterizerState, SurfaceFormat: enumOf(['Color'], 'SurfaceFormat'), DepthFormat: enumOf(['None', 'Depth16', 'Depth24', 'Depth24Stencil8'], 'DepthFormat'),
      Keyboard, Keys, KeyboardState, Mouse, MouseState, ButtonState, TouchPanel, TouchLocation, TouchCollection, TouchLocationState, GestureType, GestureSample,
      GamePad, GamePadState, Buttons, PlayerIndex, SoundEffect, SoundEffectInstance, SoundState, Song, MediaPlayer, MediaState,
      DisplayOrientation, GraphicsProfile, ContentManager, GameWindow,
      List: CsList, Dictionary: CsDictionary, HashSet: CsHashSet, Queue: CsQueue, Stack: CsStack, KeyValuePair,
      Console, Debug, Trace: Debug,
      int: intT, Int32: intT, long: intT, Int64: intT, short: intT, Int16: intT, byte: { ...intT, MaxValue: 255, MinValue: 0 }, Byte: { ...intT, MaxValue: 255, MinValue: 0 }, uint: { ...intT, MaxValue: 4294967295, MinValue: 0 },
      float: floatT, Single: floatT, double: { ...floatT, MaxValue: Number.MAX_VALUE, MinValue: -Number.MAX_VALUE, Epsilon: Number.MIN_VALUE }, Double: { ...floatT, MaxValue: Number.MAX_VALUE, MinValue: -Number.MAX_VALUE, Epsilon: Number.MIN_VALUE }, decimal: floatT, Decimal: floatT,
      object: { Equals: (a: any, b: any) => rt.interp.csEquals(a, b), ReferenceEquals: (a: any, b: any) => a === b }, Object: { Equals: (a: any, b: any) => rt.interp.csEquals(a, b), ReferenceEquals: (a: any, b: any) => a === b },
      string: stringT, String: stringT, char: charT, Char: charT, Convert, OperatingSystem, OSPlatform, RuntimeInformation, Tuple, Guid,
      StringComparison: enumOf(['CurrentCulture', 'CurrentCultureIgnoreCase', 'InvariantCulture', 'InvariantCultureIgnoreCase', 'Ordinal', 'OrdinalIgnoreCase'], 'StringComparison'),
      StringSplitOptions: Object.assign(enumOf(['None', 'RemoveEmptyEntries'], 'StringSplitOptions'), { TrimEntries: 2 }),
      bool: { Parse: (s: string) => /^true$/i.test(s.trim()) }, Boolean: { Parse: (s: string) => /^true$/i.test(s.trim()) },
      Exception: ExceptionT('Exception'), InvalidOperationException: ExceptionT('InvalidOperationException'), ArgumentException: ExceptionT('ArgumentException'),
      ArgumentNullException: ExceptionT('ArgumentNullException'), ArgumentOutOfRangeException: ExceptionT('ArgumentOutOfRangeException'), NotImplementedException: ExceptionT('NotImplementedException'),
      NotSupportedException: ExceptionT('NotSupportedException'), IndexOutOfRangeException: ExceptionT('IndexOutOfRangeException'), NullReferenceException: ExceptionT('NullReferenceException'),
      Environment: { get TickCount() { return Math.trunc(performance.now()); }, NewLine: '\n', Exit: () => rt.exit(), GetFolderPath: () => 'appdata', GetEnvironmentVariable: () => null, SpecialFolder: enumOf(['ApplicationData', 'LocalApplicationData', 'Personal', 'MyDocuments', 'UserProfile'], 'SpecialFolder'), get OSVersion() { return { Platform: 'Web' }; } },
      TitleContainer: { OpenStream: (p: string) => { const k = findProjectFile(rt, String(p)); if (!k) throw ex('FileNotFoundException', `Could not find file '${p}'.`); return new CsStream(k, rt.assets.files.get(k)!); } },
      StreamReader, StringReader: StreamReader, File: IOFile, Directory: IODirectory, Path: IOPath,
      FileNotFoundException: ExceptionT('FileNotFoundException'), IOException: ExceptionT('IOException'), FormatException: ExceptionT('FormatException'),
      DateTime: { get UtcNow() { return (g.DateTime as any).Now; }, get Now() { const d = new Date(); return { Hour: d.getHours(), Minute: d.getMinutes(), Second: d.getSeconds(), Millisecond: d.getMilliseconds(), Year: d.getFullYear(), Month: d.getMonth() + 1, Day: d.getDate(), Ticks: d.getTime() * 10000, toString: () => d.toLocaleString() }; } },
      Stopwatch: class { static csName = 'Stopwatch'; private t0 = 0; private acc = 0; private running = false; static StartNew() { const s = new (g.Stopwatch)(); s.Start(); return s; } Start() { if (!this.running) { this.t0 = performance.now(); this.running = true; } } Stop() { if (this.running) { this.acc += performance.now() - this.t0; this.running = false; } } Reset() { this.acc = 0; this.running = false; } Restart() { this.Reset(); this.Start(); } get ElapsedMilliseconds() { return Math.trunc(this.acc + (this.running ? performance.now() - this.t0 : 0)); } get Elapsed() { return new TimeSpan(this.acc + (this.running ? performance.now() - this.t0 : 0)); } get IsRunning() { return this.running; } },
      Array: ArrayT,
      Enumerable: { Range: (s: number, n: number) => new CsList(Array.from({ length: n }, (_, i) => s + i)), Repeat: (v: any, n: number) => new CsList(Array(n).fill(v)), Empty: () => new CsList() },
    };
    return g;
  }

  /* ------------------------------------------------------- Host contract */
  global(name: string) { return this.globals[name]; }

  construct(type: string, typeArgs: string[], args: any[], argInts: boolean[]): any {
    switch (type) {
      case 'Color': { Color.nextInts = argInts; return new Color(...args); }
      case 'GraphicsDeviceManager': return new GraphicsDeviceManager(this, args[0]);
      case 'Texture2D': return new Texture2D(args[0], args[1], args[2]);
      case 'RenderTarget2D': return new RenderTarget2D(args[0], args[1], args[2]);
      case 'List': case 'HashSet': case 'Queue': case 'Stack': { const C = this.globals[type]; const l = new C(); if (args[0] !== undefined && typeof args[0] !== 'number') l.AddRange(args[0]); void typeArgs; return l; }
      case 'Dictionary': case 'SortedDictionary': {
        const d = new CsDictionary();
        if (typeArgs[1]) { const t = typeArgs[1]; d.vdef = () => this.defaultOf(t); }
        if (args[0] instanceof CsDictionary) for (const kv of args[0]) d.set_Item(kv.Key, kv.Value);
        return d;
      }
      case 'SpriteFont': throw ex('NotSupportedException', 'SpriteFont deve ser carregada com Content.Load<SpriteFont>()');
      case 'string': case 'String': return typeof args[0] === 'string' ? args[0].repeat(args[1] ?? 1) : args[0] ? toArray(args[0]).slice(args[1] ?? 0, args[2] !== undefined ? (args[1] ?? 0) + args[2] : undefined).join('') : '';
      case 'StringBuilder': return new StringBuilder(args[0]);
      case 'StringReader': return new StreamReader(new CsStream('<string>', new TextEncoder().encode(String(args[0] ?? ''))));
    }
    const C = this.globals[type];
    if (typeof C === 'function') {
      if (/Exception$/.test(type)) return C(...args);
      try { return new C(...args); } catch (e) { if (e instanceof CsException) throw e; throw ex('NotSupportedException', `new ${type}(...) não é suportado no preview web: ${(e as Error).message}`); }
    }
    return undefined;
  }

  defaultOf(type: string): any {
    if (!type || type.endsWith('?') || type.endsWith('[]')) return null;
    const t = type.replace(/<.*$/, '').split('.').pop()!;
    switch (t) {
      case 'int': case 'float': case 'double': case 'long': case 'short': case 'byte': case 'uint': case 'ulong': case 'ushort': case 'sbyte': case 'decimal': return 0;
      case 'bool': return false;
      case 'char': return '\0';
      case 'Vector2': return new Vector2(0, 0);
      case 'Vector3': return new Vector3();
      case 'Point': return new Point(0, 0);
      case 'Rectangle': return new Rectangle();
      case 'Color': return Color.raw(0, 0, 0, 0);
      case 'Matrix': return new Matrix(...new Array(16).fill(0));
      case 'TimeSpan': return new TimeSpan();
      case 'KeyboardState': return new KeyboardState();
      case 'MouseState': return new MouseState();
      case 'GamePadState': return GamePadState.from(null);
      case 'TouchCollection': return new TouchCollection([]);
    }
    const g = this.globals[t];
    if (g && typeof g === 'object' && (g as any).csName && Object.values(g).every((v) => typeof v === 'number')) return 0; // enum
    const cls = this.interp?.classes.get(t);
    if (cls?.enumValues) return 0;
    if (cls?.isStruct) return this.interp.instantiate(cls, []);
    return null;
  }

  createBase(type: string, self: CsObject, args: any[]): any {
    if (type === 'Game') return new GameBase(this, self);
    // class MeuErro : Exception { public MeuErro(string m) : base(m) {} }
    if (/Exception$/.test(type)) return { __exception: true, Message: args[0] ?? `Exception of type '${self.cls.name}' was thrown.`, InnerException: args[1] ?? null, StackTrace: '', Source: '', HelpLink: null, Data: new CsDictionary(), HResult: 0, ToString: () => `${self.cls.name}: ${args[0] ?? ''}` };
    throw ex('NotSupportedException', `herdar de '${type}' não é suportado no preview web`);
  }

  intMember(owner: any, name: string): boolean {
    if (owner instanceof Rectangle || owner instanceof Point) return ['X', 'Y', 'Width', 'Height', 'Left', 'Right', 'Top', 'Bottom'].includes(name);
    if (owner instanceof Texture2D || owner instanceof Viewport) return ['Width', 'Height', 'X', 'Y'].includes(name);
    if (owner instanceof Color) return ['R', 'G', 'B', 'A'].includes(name);
    if (owner instanceof MouseState) return ['X', 'Y', 'ScrollWheelValue'].includes(name);
    if (owner instanceof GraphicsDeviceManager) return name.startsWith('PreferredBackBuffer');
    if (owner instanceof SpriteFont) return name === 'LineSpacing';
    if (owner instanceof TimeSpan) return ['Seconds', 'Milliseconds', 'Minutes', 'Ticks'].includes(name);
    if (owner && typeof owner === 'object' && (owner as any).csName && typeof owner[name] === 'number' && Object.values(owner).every((v) => typeof v === 'number')) return true; // enum
    if (owner === this.globals.int) return true;
    if (owner && owner.BackBufferWidth !== undefined) return true;
    return false;
  }

  getPrimitive(v: any, name: string): { ok: boolean; v?: any } {
    if (typeof v === 'string') {
      if (name === 'Length') return { ok: true, v: v.length };
    }
    if (Array.isArray(v)) {
      if (name === 'Length' || name === 'Count') return { ok: true, v: v.length };
      if (name === 'Rank') return { ok: true, v: 1 };
    }
    if (v instanceof CsException) {
      if (name === 'Message') return { ok: true, v: v.message };
      if (name === 'InnerException') return { ok: true, v: null };
    }
    return { ok: false };
  }

  callPrimitive(v: any, name: string, args: any[]): { ok: boolean; v?: any } {
    if (typeof v === 'string') {
      const s = v;
      switch (name) {
        case 'ToUpper': case 'ToUpperInvariant': return { ok: true, v: s.toUpperCase() };
        case 'ToLower': case 'ToLowerInvariant': return { ok: true, v: s.toLowerCase() };
        case 'Trim': return { ok: true, v: trimChars(s, args, true, true) };
        case 'TrimStart': return { ok: true, v: trimChars(s, args, true, false) };
        case 'TrimEnd': return { ok: true, v: trimChars(s, args, false, true) };
        case 'Substring': return { ok: true, v: args.length > 1 ? s.substr(args[0], args[1]) : s.slice(args[0]) };
        case 'Contains': return { ok: true, v: ic(args[1]) ? s.toLowerCase().includes(String(args[0]).toLowerCase()) : s.includes(args[0]) };
        case 'StartsWith': return { ok: true, v: ic(args[1]) ? s.toLowerCase().startsWith(String(args[0]).toLowerCase()) : s.startsWith(args[0]) };
        case 'EndsWith': return { ok: true, v: ic(args[1]) ? s.toLowerCase().endsWith(String(args[0]).toLowerCase()) : s.endsWith(args[0]) };
        case 'IndexOf': {
          const cmp = args.length > 1 && isCmp(args[args.length - 1]) ? args.pop() : undefined;
          const from = typeof args[1] === 'number' ? args[1] : 0;
          const r = ic(cmp) ? s.toLowerCase().indexOf(String(args[0]).toLowerCase(), from) : s.indexOf(args[0], from);
          return { ok: true, v: typeof args[2] === 'number' && r >= from + args[2] ? -1 : r };
        }
        case 'LastIndexOf': return { ok: true, v: typeof args[1] === 'number' ? s.lastIndexOf(args[0], args[1]) : s.lastIndexOf(args[0]) };
        case 'IndexOfAny': { const set = toArray(args[0]); const from = args[1] ?? 0; for (let i = from; i < s.length; i++) if (set.includes(s[i])) return { ok: true, v: i }; return { ok: true, v: -1 }; }
        case 'LastIndexOfAny': { const set = toArray(args[0]); for (let i = s.length - 1; i >= 0; i--) if (set.includes(s[i])) return { ok: true, v: i }; return { ok: true, v: -1 }; }
        case 'Clone': case 'Normalize': case 'ToString': return { ok: true, v: s };
        case 'Replace': return { ok: true, v: s.split(args[0]).join(args[1]) };
        case 'Split': return { ok: true, v: splitCs(s, args) };
        case 'PadLeft': return { ok: true, v: s.padStart(args[0], args[1] ?? ' ') };
        case 'PadRight': return { ok: true, v: s.padEnd(args[0], args[1] ?? ' ') };
        case 'Insert': return { ok: true, v: s.slice(0, args[0]) + args[1] + s.slice(args[0]) };
        case 'Remove': return { ok: true, v: args.length > 1 ? s.slice(0, args[0]) + s.slice(args[0] + args[1]) : s.slice(0, args[0]) };
        case 'ToCharArray': return { ok: true, v: args.length ? [...s.substr(args[0], args[1])] : [...s] };
        case 'Equals': return { ok: true, v: ic(args[1]) ? typeof args[0] === 'string' && s.toLowerCase() === args[0].toLowerCase() : s === args[0] };
        case 'CompareTo': return { ok: true, v: s < args[0] ? -1 : s > args[0] ? 1 : 0 };
        case 'GetHashCode': { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0; return { ok: true, v: h }; }
      }
    }
    if (typeof v === 'number') {
      switch (name) {
        case 'CompareTo': return { ok: true, v: v < args[0] ? -1 : v > args[0] ? 1 : 0 };
        case 'Equals': return { ok: true, v: v === args[0] };
        case 'GetHashCode': return { ok: true, v: v | 0 };
        case 'HasFlag': return { ok: true, v: (v & args[0]) === args[0] };
      }
    }
    if (Array.isArray(v) || v instanceof CsList || (v && typeof v[Symbol.iterator] === 'function' && typeof v !== 'string')) {
      if (Array.isArray(v) && name === 'Clone') return { ok: true, v: v.slice() };
      const r = linq(v, name, args);
      if (r.ok) return r;
    }
    if (typeof v === 'string') { const r = linq(v, name, args); if (r.ok) return r; }
    return { ok: false };
  }

  dispose() {
    for (const d of this.disposers) d();
    this.disposers = [];
    MediaPlayer.Stop();
    void this.actx?.close().catch(() => undefined);
    this.actx = null;
  }
}

const strOf = (v: any) => (typeof v === 'string' ? v : activeRuntime?.interp ? activeRuntime.interp.str(v) : String(v ?? ''));
class StringBuilder {
  static csName = 'StringBuilder';
  private s: string;
  constructor(init?: any) { this.s = typeof init === 'string' ? init : ''; }
  Append(v: any, n?: number) { this.s += typeof n === 'number' && typeof v === 'string' && v.length === 1 ? v.repeat(n) : strOf(v); return this; }
  AppendLine(v: any = '') { this.s += strOf(v) + '\n'; return this; }
  AppendFormat(f: string, ...a: any[]) { this.s += activeRuntime!.global('string').Format(f, ...a); return this; }
  AppendJoin(sep: any, ...a: any[]) { this.s += activeRuntime!.global('string').Join(sep, ...a); return this; }
  Insert(i: number, v: any) { this.s = this.s.slice(0, i) + strOf(v) + this.s.slice(i); return this; }
  Remove(i: number, n: number) { this.s = this.s.slice(0, i) + this.s.slice(i + n); return this; }
  Replace(a: string, b: string) { this.s = this.s.split(a).join(b); return this; }
  get_Item(i: number) { return this.s[i]; }
  set_Item(i: number, c: string) { this.s = this.s.slice(0, i) + c + this.s.slice(i + 1); }
  Clear() { this.s = ''; return this; }
  get Length() { return this.s.length; }
  set Length(n: number) { this.s = n <= this.s.length ? this.s.slice(0, n) : this.s.padEnd(n, '\0'); }
  get Capacity() { return Math.max(16, this.s.length); }
  toString() { return this.s; }
  ToString() { return this.s; }
}
