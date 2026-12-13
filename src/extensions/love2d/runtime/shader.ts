import type { Mat } from './common';
import type { Texture } from './graphics';

/**
 * LÖVE pixel shaders on WebGL 1. A shader is applied when an Image/Canvas
 * (or SpriteBatch/ParticleSystem entry) is drawn: the source region is
 * rendered through the shader into an offscreen WebGL canvas and the result
 * is composited by the Canvas2D renderer. Vertex shaders (`position()`)
 * are ignored; primitives (rectangle, circle...) are drawn without shader.
 */

const VERT = `attribute vec2 aPos;
varying vec2 VaryingTexCoord;
uniform vec4 gide_src;
void main() {
  VaryingTexCoord = gide_src.xy + aPos * gide_src.zw;
  gl_Position = vec4(aPos.x * 2.0 - 1.0, 1.0 - aPos.y * 2.0, 0.0, 1.0);
}`;

const HEADER = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
#define PIXEL 1
#define LOVE_GLSL1_ON_GLSL3 0
#define number float
#define Image sampler2D
#define ArrayImage sampler2D
#define VolumeImage sampler2D
#define CubeImage samplerCube
#define extern uniform
#define Texel texture2D
#define love_PixelColor gl_FragColor
#define DepthImage sampler2D
uniform sampler2D MainTex;
uniform vec4 love_ScreenSize;
uniform vec4 gide_color;
uniform vec2 gide_offset;
varying vec2 VaryingTexCoord;
vec4 VaryingColor;
`;

export interface ShaderProgram {
  prog: WebGLProgram;
  uniforms: Map<string, { loc: WebGLUniformLocation; type: number; size: number }>;
  values: Map<string, unknown[]>;
  warnings: string;
}

/** translate LÖVE GLSL to a WebGL1 fragment shader */
export function translate(code: string): string {
  let src = code.replace(/\r\n/g, '\n');
  // drop vertex-only sections
  src = src.replace(/#ifdef\s+VERTEX[\s\S]*?#endif/g, '');
  src = src.replace(/#ifdef\s+PIXEL\s*\n([\s\S]*?)#endif/g, '$1');
  src = src.replace(/^\s*#pragma\s+language\s+\w+\s*$/gm, '');
  src = src.replace(/\btexture\s*\(/g, 'texture2D(');
  const hasEffect = /vec4\s+effect\s*\(/.test(src);
  const hasVoidEffect = /void\s+effect\s*\(\s*\)/.test(src);
  let main = '';
  if (hasEffect) main = 'void main() { vec2 sc = vec2(gl_FragCoord.x, love_ScreenSize.y - gl_FragCoord.y) + gide_offset; VaryingColor = gide_color; gl_FragColor = effect(gide_color, MainTex, VaryingTexCoord, sc); }';
  else if (hasVoidEffect) main = 'void main() { VaryingColor = gide_color; effect(); }';
  else throw new Error('Shader sem função effect() (pixel shader) — vertex shaders não são suportados no preview web');
  return HEADER + src + '\n' + main;
}

export class ShaderEngine {
  current = 0;
  private gl: WebGLRenderingContext | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private programs = new Map<number, ShaderProgram>();
  private nextId = 1;
  private buf: WebGLBuffer | null = null;
  private texCache = new Map<number, { tex: WebGLTexture; version: number; src: CanvasImageSource }>();

  private ensure(): WebGLRenderingContext {
    if (this.gl) return this.gl;
    this.canvas = document.createElement('canvas');
    const gl = this.canvas.getContext('webgl', { premultipliedAlpha: false, preserveDrawingBuffer: true, antialias: false });
    if (!gl) throw new Error('WebGL indisponível: shaders não podem ser usados neste dispositivo');
    this.gl = gl;
    this.buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    return gl;
  }

  compile(code: string): number {
    const gl = this.ensure();
    const fs = translate(code);
    const sh = (type: number, s: string) => {
      const o = gl.createShader(type)!;
      gl.shaderSource(o, s);
      gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(o) ?? '';
        gl.deleteShader(o);
        const headerLines = HEADER.split('\n').length - 1;
        throw new Error('Erro ao compilar shader:\n' + log.replace(/ERROR: 0:(\d+)/g, (_m, l) => `linha ${Math.max(1, +l - headerLines)}`));
      }
      return o;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(prog, 0, 'aPos');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('Erro ao ligar shader: ' + gl.getProgramInfoLog(prog));
    const uniforms = new Map<string, { loc: WebGLUniformLocation; type: number; size: number }>();
    const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(prog, i)!;
      const name = info.name.replace(/\[0\]$/, '');
      uniforms.set(name, { loc: gl.getUniformLocation(prog, info.name)!, type: info.type, size: info.size });
    }
    const id = this.nextId++;
    this.programs.set(id, { prog, uniforms, values: new Map(), warnings: '' });
    return id;
  }

  has(id: number, name: string) { return !!this.programs.get(id)?.uniforms.has(name); }
  warnings(id: number) { return this.programs.get(id)?.warnings ?? ''; }

  send(id: number, name: string, values: unknown[]) {
    const p = this.programs.get(id);
    if (!p) throw new Error('Shader inválido');
    if (!p.uniforms.has(name)) throw new Error(`Shader não tem a variável uniform '${name}' (ou ela não é usada e foi otimizada)`);
    p.values.set(name, values);
  }

  private texture(gl: WebGLRenderingContext, key: number, t: Texture): WebGLTexture {
    let c = this.texCache.get(key);
    if (!c || c.version !== t.version || c.src !== t.src) {
      const tex = c?.tex ?? gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, t.src as TexImageSource);
      const nearest = t.mag === 'nearest';
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, nearest ? gl.NEAREST : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, nearest ? gl.NEAREST : gl.LINEAR);
      const pot = (n: number) => (n & (n - 1)) === 0;
      const rep = t.wrapH === 'repeat' && pot(t.w) && pot(t.h);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, rep ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, rep ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      c = { tex, version: t.version, src: t.src };
      this.texCache.set(key, c);
    }
    return c.tex;
  }

  /** render region (sx,sy,sw,sh) of t through shader `id`; returns a canvas holding sw x sh pixels */
  apply(id: number, t: Texture, texKey: number, sx: number, sy: number, sw: number, sh: number, color: number[], m: Mat, lm: Mat,
    screenW: number, screenH: number, getTex: (id: number) => Texture | undefined): HTMLCanvasElement | null {
    const p = this.programs.get(id);
    if (!p) return null;
    const gl = this.ensure();
    const cv = this.canvas!;
    const w = Math.max(1, Math.ceil(sw)), h = Math.max(1, Math.ceil(sh));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(p.prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture(gl, texKey, t));
    const set = (name: string, fn: (loc: WebGLUniformLocation) => void) => { const u = p.uniforms.get(name); if (u) fn(u.loc); };
    set('MainTex', (l) => gl.uniform1i(l, 0));
    set('gide_src', (l) => gl.uniform4f(l, sx / t.w, sy / t.h, sw / t.w, sh / t.h));
    set('gide_color', (l) => gl.uniform4f(l, color[0], color[1], color[2], color[3]));
    set('love_ScreenSize', (l) => gl.uniform4f(l, screenW, screenH, 1, 0));
    // approximate screen position of the drawn quad's origin
    const ox = m.a * lm.e + m.c * lm.f + m.e, oy = m.b * lm.e + m.d * lm.f + m.f;
    set('gide_offset', (l) => gl.uniform2f(l, ox, oy - (screenH - h)));
    let unit = 1;
    for (const [name, vals] of p.values) {
      const u = p.uniforms.get(name)!;
      const flat: number[] = [];
      let texId = 0;
      for (const v of vals) {
        if (v && typeof v === 'object' && '__tex' in (v as any)) texId = (v as any).__tex;
        else if (Array.isArray(v)) flat.push(...v.map(Number));
        else if (typeof v === 'boolean') flat.push(v ? 1 : 0);
        else if (v && typeof v === 'object') flat.push(...Object.values(v as Record<string, number>).map(Number));
        else flat.push(Number(v));
      }
      if (texId) {
        const tt = getTex(texId);
        if (tt) {
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, this.texture(gl, texId, tt));
          gl.uniform1i(u.loc, unit++);
          gl.activeTexture(gl.TEXTURE0);
        }
        continue;
      }
      const f = new Float32Array(flat);
      switch (u.type) {
        case gl.FLOAT: gl.uniform1fv(u.loc, f); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(u.loc, f); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(u.loc, f); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(u.loc, f); break;
        case gl.FLOAT_MAT2: gl.uniformMatrix2fv(u.loc, false, f); break;
        case gl.FLOAT_MAT3: gl.uniformMatrix3fv(u.loc, false, f); break;
        case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.loc, false, f); break;
        case gl.INT: case gl.BOOL: gl.uniform1iv(u.loc, new Int32Array(flat)); break;
        case gl.INT_VEC2: case gl.BOOL_VEC2: gl.uniform2iv(u.loc, new Int32Array(flat)); break;
        case gl.INT_VEC3: case gl.BOOL_VEC3: gl.uniform3iv(u.loc, new Int32Array(flat)); break;
        case gl.INT_VEC4: case gl.BOOL_VEC4: gl.uniform4iv(u.loc, new Int32Array(flat)); break;
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return cv;
  }

  validate(code: string): [boolean, string | undefined] {
    try { const id = this.compile(code); this.programs.delete(id); return [true, undefined]; }
    catch (e: any) { return [false, String(e?.message ?? e)]; }
  }
}
