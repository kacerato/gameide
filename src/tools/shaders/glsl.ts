export type ShaderMode = 'love' | 'solar' | 'glsl';

export function detectMode(src: string): ShaderMode {
  if (/\bvec4\s+effect\s*\(/.test(src) || /\bextern\b/.test(src) || /\bTexel\s*\(/.test(src)) return 'love';
  if (/FragmentKernel\s*\(/.test(src) || /\bCorona\w+/.test(src)) return 'solar';
  return 'glsl';
}

export const VERTEX = `attribute vec2 a_pos;
varying vec2 v_uv;
varying vec4 v_color;
void main() {
  v_uv = vec2(a_pos.x * 0.5 + 0.5, 0.5 - a_pos.y * 0.5);
  v_color = vec4(1.0);
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const HEADERS: Record<ShaderMode, string> = {
  love: `precision highp float;
#define number float
#define Image sampler2D
#define ArrayImage sampler2D
#define extern uniform
#define Texel texture2D
#define love_PixelColor gl_FragColor
varying vec2 v_uv;
varying vec4 v_color;
uniform sampler2D u_texture;
uniform vec4 love_ScreenSize;
`,
  solar: `precision highp float;
#define P_COLOR
#define P_UV
#define P_DEFAULT
#define P_POSITION
#define P_NORMAL
#define P_RANDOM
varying vec2 v_uv;
varying vec4 v_color;
uniform sampler2D CoronaSampler0;
uniform sampler2D CoronaSampler1;
uniform float CoronaTotalTime;
uniform vec4 CoronaTexelSize;
uniform vec4 CoronaContentScale;
uniform vec4 CoronaVertexUserData;
vec4 CoronaColorScale(vec4 c) { return c * v_color; }
`,
  glsl: '',
};

const FOOTERS: Record<ShaderMode, string> = {
  love: `\nvoid main() {\n  gl_FragColor = effect(v_color, u_texture, v_uv, vec2(gl_FragCoord.x, love_ScreenSize.y - gl_FragCoord.y));\n}\n`,
  solar: `\nvoid main() {\n  gl_FragColor = FragmentKernel(v_uv);\n}\n`,
  glsl: '',
};

/** Builds a WebGL1 fragment shader. Returns the source and how many lines were prepended. */
export function buildFragment(src: string, mode: ShaderMode): { code: string; offset: number } {
  let body = src.replace(/^\s*#pragma\s+language.*$/gm, '').replace(/^\s*#version.*$/gm, '');
  let header = HEADERS[mode];
  if (mode === 'glsl') {
    // a precision statement must precede our varyings; repeating it is legal in GLSL ES
    header += 'precision highp float;\n';
    if (!/varying\s+vec2\s+v_uv/.test(body)) header += 'varying vec2 v_uv;\n';
    if (!/varying\s+vec4\s+v_color/.test(body)) header += 'varying vec4 v_color;\n';
  }
  // GLSL ES does not allow initialisers on uniforms (LÖVE desktop does)
  body = stripInitialisers(body);
  if (mode === 'love') body = body.replace(/\buniform\s+Image\b/g, 'uniform sampler2D');
  const offset = header.split('\n').length - 1;
  return { code: header + body + FOOTERS[mode], offset };
}

function stripInitialisers(src: string): string {
  return src.replace(/(\b(?:uniform|extern)\s+(?:lowp\s+|mediump\s+|highp\s+)?\w+\s+\w+)\s*=\s*[^;]+;/g, '$1;');
}

/** portability warnings (things desktop GLSL accepts but GLSL ES rejects) */
export function portabilityWarnings(src: string): { line: number; message: string }[] {
  const out: { line: number; message: string }[] = [];
  src.split('\n').forEach((l, i) => {
    if (/^\s*(?:uniform|extern)\s+(?:lowp\s+|mediump\s+|highp\s+)?\w+\s+\w+\s*=/.test(l.replace(/\/\/.*$/, ''))) {
      out.push({ line: i + 1, message: 'extern/uniform com valor inicial não compila em GLSL ES (LÖVE no Android/iOS e no preview). Use const ou envie com shader:send().' });
    }
  });
  return out;
}

export interface UniformDecl { name: string; type: string; array?: number; init?: number[] }

/** uniforms declared by the user (extern/uniform), with LÖVE type aliases normalised */
export function parseUniforms(src: string): UniformDecl[] {
  const inits = new Map<string, number[]>();
  for (const m of src.matchAll(/\b(?:uniform|extern)\s+(?:lowp\s+|mediump\s+|highp\s+)?\w+\s+(\w+)\s*=\s*([^;]+);/g)) {
    const nums = (m[2].match(/-?\d*\.?\d+(?:e-?\d+)?/gi) ?? []).map(Number);
    if (nums.length) inits.set(m[1], nums);
  }
  const clean = stripInitialisers(src).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const out: UniformDecl[] = [];
  const re = /\b(?:uniform|extern)\s+(?:lowp\s+|mediump\s+|highp\s+)?(\w+)\s+([\w\s,[\]]+);/g;
  for (const m of clean.matchAll(re)) {
    const type = ({ number: 'float', Image: 'sampler2D', ArrayImage: 'sampler2D' } as Record<string, string>)[m[1]] ?? m[1];
    for (const part of m[2].split(',')) {
      const pm = /(\w+)\s*(?:\[(\d+)\])?/.exec(part.trim());
      if (pm) out.push({ name: pm[1], type, array: pm[2] ? +pm[2] : undefined, init: inits.get(pm[1]) });
    }
  }
  return out;
}

export type AutoKind = 'time' | 'resolution' | 'mouse' | null;
export function autoBinding(u: UniformDecl): AutoKind {
  if (u.type === 'float' && /time/i.test(u.name)) return 'time';
  if (/^vec[234]$/.test(u.type) && /resolution|screen_?size|ScreenSize/i.test(u.name)) return 'resolution';
  if (/^vec[234]$/.test(u.type) && /mouse|touch|pointer/i.test(u.name)) return 'mouse';
  return null;
}

export function solarKernel(name: string, src: string): string {
  const timed = /CoronaTotalTime/.test(src);
  return `-- Gerado pelo GameIDE. Uso:\n--   graphics.defineEffect(require("<módulo>"))\n--   obj.fill.effect = "filter.custom.${name}"\nlocal kernel = { category = "filter", group = "custom", name = "${name}"${timed ? ', isTimeDependent = true' : ''} }\n\nkernel.fragment = [[\n${src.trim()}\n]]\n\nreturn kernel\n`;
}

export const TEMPLATES: Record<ShaderMode, string> = {
  love: `// Shader de pixel LÖVE: love.graphics.newShader("este_arquivo.glsl")
extern number time;
const vec3 tint = vec3(1.0, 0.8, 0.6); // extern não pode ter valor inicial em GLSL ES (Android/iOS/web)

vec4 effect(vec4 color, Image tex, vec2 uv, vec2 screen_coords) {
    vec2 p = uv;
    p.x += sin(p.y * 12.0 + time * 3.0) * 0.01;
    vec4 c = Texel(tex, p) * color;
    return vec4(c.rgb * tint, c.a);
}
`,
  solar: `// Kernel de efeito Solar2D (fragment)
P_COLOR vec4 FragmentKernel( P_UV vec2 texCoord )
{
    P_UV vec2 uv = texCoord;
    uv.y += sin( uv.x * 10.0 + CoronaTotalTime * 2.0 ) * 0.02;
    P_COLOR vec4 c = texture2D( CoronaSampler0, uv );
    return CoronaColorScale( c );
}
`,
  glsl: `// Fragment shader GLSL ES 1.0 (WebGL)
precision mediump float;
uniform float u_time;
uniform vec2 u_resolution;
uniform vec2 u_mouse;
varying vec2 v_uv;

void main() {
    vec2 p = (gl_FragCoord.xy * 2.0 - u_resolution) / u_resolution.y;
    float d = length(p - (u_mouse / u_resolution * 2.0 - 1.0) * vec2(u_resolution.x / u_resolution.y, 1.0));
    vec3 col = 0.5 + 0.5 * cos(u_time + v_uv.xyx * 3.0 + vec3(0.0, 2.0, 4.0));
    col *= smoothstep(0.9, 0.2, d) + 0.2;
    gl_FragColor = vec4(col, 1.0);
}
`,
};
