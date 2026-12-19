import type { LuaVM } from '../../../runtime/lua';
import { Handles, multi, arr, local, nz, type Mat } from './common';
import type { Graphics, ImageDataObj, Texture } from './graphics';
import type { Audio } from './audio';
import type { Input } from './input';
import type { Physics } from './physics';
import { ParticleSystem } from './particles';
import { Rng, loveNoise, triangulate, hash } from './util';

/** state shared between the runtime and the bridge */
export interface LoveEnv {
  h: Handles;
  gfx: Graphics;
  audio: Audio;
  input: Input;
  physics: Physics;
  vm: () => LuaVM;
  files: Map<string, Uint8Array>;
  canvas: HTMLCanvasElement;
  previewSafeInsets?: () => { left: number; top: number; right: number; bottom: number };
  timer: { last: number; dt: number; fps: number; frames: number; fpsTime: number; avg: number[]; start: number; updateMs: number; drawMs: number; win: { frames: number; update: number; draw: number } };
  save: SaveFS;
  title: string;
  fullscreen: boolean;
  quit(status: unknown): void;
  restart(): void;
  pushEvent(e: unknown[]): void;
  log(level: 'log' | 'warn' | 'info', msg: string): void;
}

/** love.filesystem save directory persisted in localStorage (per identity) */
export class SaveFS {
  identity = 'love';
  files = new Map<string, { data: string; mod: number }>();
  dirs = new Set<string>();
  private key() { return `gameide.love.save:${this.identity}`; }
  load() {
    this.files.clear(); this.dirs.clear();
    try {
      const raw = JSON.parse(localStorage.getItem(this.key()) || '{}') as { f?: Record<string, { data: string; mod: number }>; d?: string[] };
      for (const [k, v] of Object.entries(raw.f ?? {})) this.files.set(k, v);
      for (const d of raw.d ?? []) this.dirs.add(d);
    } catch { /* ignore */ }
  }
  persist() {
    try { localStorage.setItem(this.key(), JSON.stringify({ f: Object.fromEntries(this.files), d: [...this.dirs] })); }
    catch { /* quota */ }
  }
  setIdentity(id: string) { this.identity = id || 'love'; this.load(); }
}

const norm = (p: string) => String(p ?? '').replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+$/, '').replace(/\/{2,}/g, '/');
const dec = new TextDecoder();

function osName(): string {
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return 'Android';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS';
  if (/Windows/i.test(ua)) return 'Windows';
  if (/Mac OS X|Macintosh/i.test(ua)) return 'OS X';
  if (/Linux/i.test(ua)) return 'Linux';
  return 'Web';
}

export function createBridge(env: LoveEnv): Record<string, (...a: any[]) => unknown> {
  const { h, gfx, audio, input, physics } = env;
  const rngs = new Map<number, Rng>();
  let rngNext = 1;
  const imgdata = (id: number) => h.must<ImageDataObj>(id, 'ImageData');
  const tex = (id: number) => h.must<Texture>(id, 'Texture');
  const ps = (id: number) => h.must<ParticleSystem>(id, 'ParticleSystem');
  const bitmapData = (path: string): ImageDataObj => {
    const bmp = gfx.bitmaps.get(path);
    if (!bmp) throw new Error(`Não foi possível abrir a imagem "${path}"`);
    const c = document.createElement('canvas');
    c.width = bmp.width; c.height = bmp.height;
    const x = c.getContext('2d', { willReadFrequently: true })!;
    x.drawImage(bmp, 0, 0);
    return { w: c.width, h: c.height, data: new Uint8ClampedArray(x.getImageData(0, 0, c.width, c.height).data) };
  };
  const projText = (p: string): string | undefined => {
    const b = env.files.get(norm(p));
    return b ? dec.decode(b) : undefined;
  };
  const fsInfo = (p: string): [string, number, number] | undefined => {
    const n = norm(p);
    const s = env.save.files.get(n);
    if (s) return ['file', s.data.length, Math.floor(s.mod / 1000)];
    const f = env.files.get(n);
    if (f) return ['file', f.length, Math.floor(Date.now() / 1000)];
    if (n === '' || env.save.dirs.has(n)) return ['directory', 0, 0];
    const pre = n + '/';
    for (const k of env.files.keys()) if (k.startsWith(pre)) return ['directory', 0, 0];
    for (const k of env.save.files.keys()) if (k.startsWith(pre)) return ['directory', 0, 0];
    return undefined;
  };

  return {
    release: (id: number) => { if (id > 0) h.release(id); },

    /* --- math --- */
    rng_new: () => { const id = rngNext++; const r = new Rng(); r.setSeed(0xCBBF7A44, 0x0139408D); rngs.set(id, r); return id; },
    rng_random: (id: number) => rngs.get(id)!.random(),
    rng_normal: (id: number, sd: number, mean: number) => rngs.get(id)!.normal(sd, mean),
    rng_setseed: (id: number, lo: number, hi?: number) => rngs.get(id)!.setSeed(lo, hi),
    rng_getseed: (id: number) => multi(...rngs.get(id)!.getSeed()),
    rng_getstate: (id: number) => rngs.get(id)!.getState(),
    rng_setstate: (id: number, s: string) => rngs.get(id)!.setState(s),
    noise: (x: number, y?: number, z?: number, w?: number) => loveNoise(x, y, z, w),
    triangulate: (flat: unknown) => triangulate(arr<number>(flat)),
    hash: (fn: string, s: string) => hash(fn, s),

    /* --- timer --- */
    t_step: () => {
      const t = env.timer;
      const now = performance.now();
      t.dt = Math.min(Math.max(0, (now - t.last) / 1000), 0.25);
      t.last = now;
      t.frames++;
      t.avg.push(t.dt); if (t.avg.length > 60) t.avg.shift();
      if (now - t.fpsTime >= 1000) { t.fps = Math.round((t.frames * 1000) / (now - t.fpsTime)); t.frames = 0; t.fpsTime = now; }
      return t.dt;
    },
    t_delta: () => env.timer.dt,
    t_fps: () => env.timer.fps,
    t_avg: () => { const a = env.timer.avg; return a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0; },
    t_time: () => (performance.now() - env.timer.start) / 1000,
    t_now: () => performance.now(),
    t_phase: (p: string) => env.vm().setProfilePhase(p),
    t_mark: (u: number, d: number) => { const t = env.timer; t.updateMs = u; t.drawMs = d; t.win.frames++; t.win.update += u; t.win.draw += d; },

    /* --- events --- */
    ev_pump: () => { input.pollPads(); const q = input.takeEvents(); return q.length ? q : undefined; },
    ev_restart: () => env.restart(),

    /* --- textures / images --- */
    img_new: (path: string) => gfx.newImage(norm(path)),
    img_fromdata: (id: number) => gfx.imageFromData(imgdata(id)),
    img_replace: (tid: number, did: number) => gfx.replacePixels(tid, imgdata(did)),
    tex_dims: (id: number) => { const t = tex(id); return multi(t.w, t.h); },
    tex_setfilter: (id: number, mn: string, mg: string) => { const t = tex(id); t.min = mn as any; t.mag = mg as any; t.version++; },
    tex_getfilter: (id: number) => { const t = tex(id); return multi(t.min, t.mag, 1); },
    tex_setwrap: (id: number, hh: string, vv: string) => { const t = tex(id); t.wrapH = hh; t.wrapV = vv; },
    tex_getwrap: (id: number) => { const t = tex(id); return multi(t.wrapH, t.wrapV); },
    canvas_new: (w: number, hh: number) => gfx.newCanvas(w, hh),
    canvas_imagedata: (id: number, x: number, y: number, w: number, hh: number) => h.add(gfx.canvasImageData(id, x, y, w, hh)),
    quad_new: (x: number, y: number, w: number, hh: number, sw: number, sh: number) => h.add({ kind: 'quad', x, y, w, h: hh, sw, sh }),
    quad_set: (id: number, x: number, y: number, w: number, hh: number, sw?: number, sh?: number) => { const q = h.must<any>(id, 'Quad'); Object.assign(q, { x, y, w, h: hh }); if (sw != null) q.sw = sw; if (sh != null) q.sh = sh; },
    quad_get: (id: number) => { const q = h.must<any>(id, 'Quad'); return multi(q.x, q.y, q.w, q.h, q.sw, q.sh); },

    /* --- graphics state --- */
    g_dims: () => multi(...gfx.dims()),
    win_safearea: () => {
      const [w, h] = gfx.dims(), s = env.previewSafeInsets?.();
      if (!s) return multi(0, 0, w, h);
      const sx = w / (env.canvas.width || w || 1), sy = h / (env.canvas.height || h || 1);
      return multi(s.left * sx, s.top * sy, Math.max(0, w - (s.left + s.right) * sx), Math.max(0, h - (s.top + s.bottom) * sy));
    },
    g_setcolor: (r: number, g: number, b: number, a: number) => gfx.setColor(nz(r, 1), nz(g, 1), nz(b, 1), nz(a, 1)),
    g_getcolor: () => multi(...gfx.st.color),
    g_setbg: (r: number, g: number, b: number, a: number) => { gfx.st.bg = [nz(r), nz(g), nz(b), nz(a, 1)]; },
    g_getbg: () => multi(...gfx.st.bg),
    g_clear: (r: number, g: number, b: number, a: number, has: boolean) => gfx.clear(r, g, b, a, has),
    g_present: () => {},
    g_stats: () => ({ ...gfx.stats, texturememory: gfx.textureMemoryKB() * 1024, ...gfx.counts() }),
    g_screenshot: () => h.add(gfx.screenshot()),
    g_screenshotfile: (name: string) => { env.log('warn', `captureScreenshot("${name}"): gravar arquivos binários não é suportado no preview web; use o callback de ImageData`); },
    g_setdefaultfilter: (mn: string, mg: string, an: number) => gfx.setDefaultFilter(mn as any, mg as any, an),
    g_getdefaultfilter: () => gfx.getDefaultFilter(),
    g_setlinewidth: (w: number) => { gfx.st.lineWidth = w; },
    g_getlinewidth: () => gfx.st.lineWidth,
    g_setlinestyle: (s: string) => { gfx.st.lineStyle = s; },
    g_getlinestyle: () => gfx.st.lineStyle,
    g_setlinejoin: (j: string) => { gfx.st.lineJoin = j; },
    g_getlinejoin: () => gfx.st.lineJoin,
    g_setpointsize: (s: number) => { gfx.st.pointSize = s; },
    g_getpointsize: () => gfx.st.pointSize,
    g_setblend: (m: string, am: string) => { gfx.st.blend = m; gfx.st.alphaMode = am; },
    g_getblend: () => multi(gfx.st.blend, gfx.st.alphaMode),
    g_setscissor: (x?: number, y?: number, w?: number, hh?: number) => gfx.setScissor(x ?? undefined, y ?? undefined, w ?? undefined, hh ?? undefined),
    g_intersectscissor: (x: number, y: number, w: number, hh: number) => gfx.intersectScissor(x, y, w, hh),
    g_getscissor: () => (gfx.st.scissor ? multi(...gfx.st.scissor) : undefined),
    g_origin: () => gfx.origin(),
    g_reset: () => gfx.reset(),
    g_mul: (a: number, b: number, c: number, d: number, e: number, f: number) => gfx.mulTransform(a, b, c, d, e, f),
    g_transformpoint: (x: number, y: number) => gfx.transformPoint(x, y),
    g_inversetransformpoint: (x: number, y: number) => gfx.inverseTransformPoint(x, y),
    g_push: (k: string) => gfx.push(k),
    g_pop: () => gfx.pop(),
    g_stackdepth: () => gfx.stackDepth(),
    g_setcanvas: (id: number) => gfx.setCanvas(id),
    g_setshader: (id: number) => { if (gfx.shaders.current !== id) gfx.stats.shaderswitches++; gfx.shaders.current = id; gfx.st.shader = id; },
    g_setfont: (id: number) => { gfx.st.font = id; },
    g_getfont: () => gfx.st.font,

    /* --- primitives --- */
    g_rect: (mode: string, x: number, y: number, w: number, hh: number, rx: number, ry: number) => gfx.rect(mode, nz(x), nz(y), nz(w), nz(hh), rx, ry),
    g_ellipse: (mode: string, x: number, y: number, rx: number, ry: number) => gfx.ellipse(mode, nz(x), nz(y), nz(rx), nz(ry)),
    g_arc: (mode: string, type: string, x: number, y: number, r: number, a1: number, a2: number) => gfx.arc(mode, type, x, y, r, a1, a2),
    g_poly: (mode: string, pts: unknown) => gfx.polygon(mode, arr<number>(pts)),
    g_line: (pts: unknown) => gfx.line(arr<number>(pts)),
    g_points: (pts: unknown) => gfx.points(arr<number>(pts)),
    g_stencilbegin: (action: string, value: number, keep: boolean) => gfx.stencilBegin(action, value, keep),
    g_stencilend: () => gfx.stencilEnd(),
    g_setstenciltest: (cmp?: string, v?: number) => gfx.setStencilTest(cmp ?? undefined, v ?? undefined),
    g_getstenciltest: () => (gfx.st.stencilTest ? multi(...gfx.st.stencilTest) : multi('always', 0)),
    g_draw: (id: number, q: number, x: number, y: number, r: number, sx: number, sy: number, ox: number, oy: number, kx: number, ky: number) =>
      gfx.draw(id, q, local(x, y, r, sx, sy, ox, oy, kx, ky)),
    g_drawm: (id: number, q: number, a: number, b: number, c: number, d: number, e: number, f: number) => gfx.draw(id, q, { a, b, c, d, e, f }),
    g_print: (fid: number, spans: unknown, x: number, y: number, r: number, sx: number, sy: number, ox: number, oy: number, kx: number, ky: number, limit: number, align: string,
      ma?: number, mb?: number, mc?: number, md?: number, me?: number, mf?: number) => {
      const m: Mat = ma != null ? { a: ma, b: mb!, c: mc!, d: md!, e: me!, f: mf! } : local(x, y, r, sx, sy, ox, oy, kx, ky);
      gfx.print(fid, spans, m, limit, align);
    },

    /* --- shaders --- */
    shader_new: (code: string) => { try { return gfx.shaders.compile(code); } catch (e: any) { return multi(undefined, String(e?.message ?? e)); } },
    shader_validate: (code: string) => multi(...gfx.shaders.validate(code)),
    shader_send: (id: number, name: string, vals: unknown) => gfx.shaders.send(id, name, arr(vals)),
    shader_has: (id: number, name: string) => gfx.shaders.has(id, name),
    shader_warnings: (id: number) => gfx.shaders.warnings(id),

    /* --- fonts --- */
    font_new: (path: string | null, size: number) => {
      try {
        if (path != null && /\.fnt$/i.test(path)) return gfx.newBMFont(norm(path), projText);
        return gfx.newFont(path == null ? null : norm(path), size);
      } catch (e: any) { return multi(undefined, String(e.message)); }
    },
    font_setfilter: (id: number, _mn: string, mg: string) => { const f = h.must<any>(id, 'Font'); f.filter = mg; if (f.image) f.image.tex.mag = mg; if (f.bm) for (const t of f.bm.pages) if (t) t.mag = mg; },
    font_newimage: (src: string | number, glyphs: string, spacing: number) => {
      try { return gfx.newImageFont(typeof src === 'string' ? norm(src) : src, glyphs, spacing, imgdata); } catch (e: any) { return multi(undefined, String(e.message)); }
    },
    font_width: (id: number, s: string) => gfx.textWidth(id, s),
    font_height: (id: number) => h.must<any>(id, 'Font').height,
    font_getlineheight: (id: number) => h.must<any>(id, 'Font').lineHeight,
    font_setlineheight: (id: number, v: number) => { h.must<any>(id, 'Font').lineHeight = v; },
    font_ascent: (id: number) => h.must<any>(id, 'Font').ascent,
    font_descent: (id: number) => -h.must<any>(id, 'Font').descent,
    font_getfilter: (id: number) => { const f = h.must<any>(id, 'Font'); return multi(f.filter, f.filter, 1); },
    font_wrap: (id: number, text: string, limit: number) => gfx.wrap(id, text, limit),

    /* --- sprite batches --- */
    batch_new: (t: number, size: number) => gfx.newBatch(t, size),
    batch_add: (id: number, q: number, index: number, x: number, y: number, r: number, sx: number, sy: number, ox: number, oy: number, kx: number, ky: number) =>
      gfx.batchAdd(id, q, index, local(x, y, r, sx, sy, ox, oy, kx, ky)),
    batch_addm: (id: number, q: number, index: number, a: number, b: number, c: number, d: number, e: number, f: number) => gfx.batchAdd(id, q, index, { a, b, c, d, e, f }),
    batch_clear: (id: number) => { h.must<any>(id).entries = []; },
    batch_setcolor: (id: number, r?: number, g?: number, b?: number, a?: number) => { h.must<any>(id).color = r == null ? null : [r, g, b, a ?? 1]; },
    batch_getcolor: (id: number) => { const c = h.must<any>(id).color; return c ? multi(...c) : undefined; },
    batch_count: (id: number) => h.must<any>(id).entries.length,
    batch_size: (id: number) => h.must<any>(id).size,
    batch_settex: (id: number, t: number) => { h.must<any>(id).tex = t; },
    batch_range: (id: number, a: number, b: number) => { h.must<any>(id).range = a ? [a, b] : null; },

    /* --- meshes --- */
    mesh_new: (verts: unknown, mode: string) => gfx.newMesh(verts, mode),
    mesh_settex: (id: number, t: number) => { h.must<any>(id).tex = t; },
    mesh_setverts: (id: number, verts: unknown, start: number) => {
      const m = h.must<any>(id, 'Mesh');
      arr<unknown>(verts).forEach((v, i) => { const a = arr<number>(v); m.verts[start - 1 + i] = [nz(a[0]), nz(a[1]), nz(a[2]), nz(a[3]), a[4] ?? 1, a[5] ?? 1, a[6] ?? 1, a[7] ?? 1]; });
    },
    mesh_getvert: (id: number, i: number) => h.must<any>(id).verts[i - 1] ?? [],
    mesh_count: (id: number) => h.must<any>(id).verts.length,
    mesh_setmap: (id: number, map: unknown) => { const a = arr<number>(map); h.must<any>(id).map = a.length ? a : null; },
    mesh_getmap: (id: number) => h.must<any>(id).map ?? undefined,
    mesh_setmode: (id: number, m: string) => { h.must<any>(id).mode = m; },
    mesh_getmode: (id: number) => h.must<any>(id).mode,
    mesh_range: (id: number, a: number, b: number) => { h.must<any>(id).range = a ? [a, b] : null; },
    mesh_getrange: (id: number) => { const r = h.must<any>(id).range; return r ? multi(...r) : undefined; },

    /* --- particles --- */
    ps_new: (t: number, size: number) => h.add(new ParticleSystem(t, size)),
    ps_call: (id: number, name: string, ...a: unknown[]) => ps(id).call(name, a),
    ps_clone: (id: number) => h.add(ps(id).clone()),

    /* --- image data --- */
    imgdata_new: (w: number, hh: number) => h.add({ w: Math.floor(w), h: Math.floor(hh), data: new Uint8ClampedArray(Math.floor(w) * Math.floor(hh) * 4) }),
    imgdata_load: (path: string) => { try { return h.add(bitmapData(norm(path))); } catch (e: any) { return multi(undefined, String(e.message)); } },
    imgdata_dims: (id: number) => { const d = imgdata(id); return multi(d.w, d.h); },
    imgdata_get: (id: number, x: number, y: number) => {
      const d = imgdata(id);
      x = Math.floor(x); y = Math.floor(y);
      if (x < 0 || y < 0 || x >= d.w || y >= d.h) throw new Error(`Pixel fora da imagem: ${x}, ${y}`);
      const i = (y * d.w + x) * 4;
      return multi(d.data[i] / 255, d.data[i + 1] / 255, d.data[i + 2] / 255, d.data[i + 3] / 255);
    },
    imgdata_set: (id: number, x: number, y: number, r: number, g: number, b: number, a: number) => {
      const d = imgdata(id);
      x = Math.floor(x); y = Math.floor(y);
      if (x < 0 || y < 0 || x >= d.w || y >= d.h) throw new Error(`Pixel fora da imagem: ${x}, ${y}`);
      const i = (y * d.w + x) * 4;
      d.data[i] = nz(r) * 255; d.data[i + 1] = nz(g) * 255; d.data[i + 2] = nz(b) * 255; d.data[i + 3] = nz(a, 1) * 255;
    },
    imgdata_paste: (dst: number, src: number, dx: number, dy: number, sx: number, sy: number, sw: number, sh: number) => {
      const d = imgdata(dst), s = imgdata(src);
      if (!sw) sw = s.w; if (!sh) sh = s.h;
      for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
        const tx = dx + x, ty = dy + y, fx = sx + x, fy = sy + y;
        if (tx < 0 || ty < 0 || tx >= d.w || ty >= d.h || fx < 0 || fy < 0 || fx >= s.w || fy >= s.h) continue;
        const di = (ty * d.w + tx) * 4, si = (fy * s.w + fx) * 4;
        for (let k = 0; k < 4; k++) d.data[di + k] = s.data[si + k];
      }
    },
    imgdata_encode: (_id: number) => { env.log('warn', 'ImageData:encode não grava bytes no preview web'); return ''; },
    imgdata_clone: (id: number) => { const d = imgdata(id); return h.add({ w: d.w, h: d.h, data: new Uint8ClampedArray(d.data) }); },

    /* --- window --- */
    win_setmode: (w: number, hh: number, flags: any) => {
      const c = env.canvas;
      c.width = Math.max(1, Math.floor(w)); c.height = Math.max(1, Math.floor(hh));
      const s = Math.min(innerWidth / c.width, innerHeight / c.height);
      c.style.width = c.width * s + 'px'; c.style.height = c.height * s + 'px';
      if (flags && flags.fullscreen != null) env.fullscreen = !!flags.fullscreen;
    },
    win_flags: () => ({ fullscreen: env.fullscreen, fullscreentype: 'desktop', vsync: 1, msaa: 0, resizable: false, borderless: false, centered: true, display: 1, minwidth: 1, minheight: 1, highdpi: false, refreshrate: 60, x: 0, y: 0 }),
    win_settitle: (t: string) => { env.title = String(t); },
    win_gettitle: () => env.title,
    win_setfullscreen: (f: boolean) => { env.fullscreen = !!f; },
    win_getfullscreen: () => env.fullscreen,
    win_desktop: () => multi(screen.width, screen.height),
    win_orientation: () => (screen.orientation?.type?.startsWith('portrait') ? 'portrait' : 'landscape'),
    win_hasfocus: () => input.focus,
    win_message: (title: string, msg: string) => env.log('info', `[${title}] ${msg}`),

    /* --- keyboard / mouse / touch / joystick --- */
    kb_isdown: (keys: unknown) => arr<string>(keys).some((k) => input.keys.has(k)),
    kb_isscancodedown: (keys: unknown) => arr<string>(keys).some((k) => input.scancodes.has(k)),
    kb_keyfromscancode: (s: string) => s,
    kb_scancodefromkey: (k: string) => k,
    kb_setrepeat: (e: boolean) => { input.keyRepeat = !!e; },
    kb_hasrepeat: () => input.keyRepeat,
    kb_settextinput: (e: boolean) => { input.textInput = !!e; },
    kb_hastextinput: () => input.textInput,
    sys_touch: () => 'ontouchstart' in window || navigator.maxTouchPoints > 0,
    mouse_pos: () => multi(input.mouse.x, input.mouse.y),
    mouse_setpos: (x: number, y: number) => { input.mouse.x = x; input.mouse.y = y; },
    mouse_isdown: (b: unknown) => arr<number>(b).some((x) => input.mouse.buttons.has(x)),
    mouse_setvisible: (v: boolean) => { input.mouse.visible = !!v; env.canvas.style.cursor = v ? '' : 'none'; },
    mouse_isvisible: () => input.mouse.visible,
    mouse_setrelative: (m: boolean) => { input.mouse.relative = !!m; },
    mouse_getrelative: () => input.mouse.relative,
    mouse_setcursor: (kind: string) => {
      const map: Record<string, string> = { arrow: 'default', ibeam: 'text', wait: 'wait', crosshair: 'crosshair', hand: 'pointer', sizeall: 'move', no: 'not-allowed', sizewe: 'ew-resize', sizens: 'ns-resize' };
      env.canvas.style.cursor = map[kind] ?? '';
    },
    touch_list: () => [...input.touches.keys()],
    touch_pos: (id: number) => { const t = input.touches.get(id); return t ? multi(t.x, t.y) : undefined; },
    touch_pressure: (id: number) => input.touches.get(id)?.pressure ?? 0,
    joy_list: () => input.joysticks(),
    joy_connected: (j: number) => !!input.gamepad(j)?.connected,
    joy_name: (j: number) => input.gamepad(j)?.id ?? '',
    joy_isgamepad: (j: number) => input.gamepad(j)?.mapping === 'standard',
    joy_axiscount: (j: number) => input.gamepad(j)?.axes.length ?? 0,
    joy_buttoncount: (j: number) => input.gamepad(j)?.buttons.length ?? 0,
    joy_axis: (j: number, i: number) => input.gamepad(j)?.axes[i - 1] ?? 0,
    joy_axes: (j: number) => [...(input.gamepad(j)?.axes ?? [])],
    joy_isdown: (j: number, b: unknown) => arr<number>(b).some((i) => !!input.gamepad(j)?.buttons[i - 1]?.pressed),
    joy_isgamepaddown: (j: number, b: unknown) => input.gamepadDown(j, arr<string>(b)),
    joy_gamepadaxis: (j: number, a: string) => input.gamepadAxis(j, a),
    joy_vibrate: (j: number, l: number, r: number, d: number) => {
      const act = (input.gamepad(j) as any)?.vibrationActuator;
      if (!act) return false;
      void act.playEffect?.('dual-rumble', { duration: d < 0 ? 1000 : d * 1000, strongMagnitude: l, weakMagnitude: r });
      return true;
    },

    /* --- audio --- */
    au_new: (path: string, kind: string) => { try { return audio.newSource(norm(path), kind); } catch (e: any) { return multi(undefined, String(e.message)); } },
    au_call: (id: number, name: string, ...a: unknown[]) => audio.call(id, name, a),
    au_clone: (id: number) => audio.clone(id),
    au_stopall: () => audio.stopAll(),
    au_pauseall: () => audio.pauseAll(),
    au_setmaster: (v: number) => audio.setMaster(v),
    au_getmaster: () => audio.getMaster(),
    au_active: () => audio.active(),

    /* --- filesystem --- */
    fs_exists: (p: string) => fsInfo(p) !== undefined,
    fs_read: (p: string) => { const n = norm(p); const s = env.save.files.get(n); if (s) return s.data; return projText(n); },
    fs_write: (p: string, data: string, append: boolean) => {
      const n = norm(p);
      const old = append ? env.save.files.get(n)?.data ?? '' : '';
      env.save.files.set(n, { data: old + String(data ?? ''), mod: Date.now() });
      env.save.persist();
      return true;
    },
    fs_info: (p: string) => { const i = fsInfo(p); return i ? multi(...i) : undefined; },
    fs_list: (d: string) => {
      const pre = norm(d) ? norm(d) + '/' : '';
      const out = new Set<string>();
      for (const k of [...env.files.keys(), ...env.save.files.keys(), ...env.save.dirs]) {
        if (!k.startsWith(pre)) continue;
        const rest = k.slice(pre.length);
        if (rest) out.add(rest.split('/')[0]);
      }
      return [...out].sort();
    },
    fs_mkdir: (d: string) => { env.save.dirs.add(norm(d)); env.save.persist(); return true; },
    fs_remove: (p: string) => { const n = norm(p); const ok = env.save.files.delete(n) || env.save.dirs.delete(n); env.save.persist(); return ok; },
    fs_identity: () => env.save.identity,
    fs_setidentity: (id: string) => env.save.setIdentity(String(id)),
    fs_insave: (p: string) => env.save.files.has(norm(p)),

    /* --- system --- */
    sys_os: () => osName(),
    sys_cpus: () => navigator.hardwareConcurrency || 1,
    sys_power: () => multi('unknown', undefined, undefined),
    sys_getclip: () => '',
    sys_setclip: (t: string) => { void navigator.clipboard?.writeText(String(t)).catch(() => {}); },
    sys_openurl: (u: string) => { window.open(String(u), '_blank', 'noopener'); return true; },
    sys_vibrate: (s: number) => { navigator.vibrate?.(Math.round(s * 1000)); },
    sys_locales: () => [...(navigator.languages ?? [navigator.language])].map((l) => l.replace('-', '_')),

    /* --- physics --- */
    ph_setmeter: (m: number) => { if (m <= 0) throw new Error('O metro precisa ser maior que 0'); physics.meter = m; },
    ph_getmeter: () => physics.meter,
    ph_newworld: (gx: number, gy: number, sleep: boolean) => physics.newWorld(gx, gy, sleep),
    ph_newbody: (w: number, x: number, y: number, t: string) => physics.newBody(w, x, y, t),
    ph_newfixture: (b: number, s: number, d: number) => physics.newFixture(b, s, d),
    ph_circle: (x: number, y: number, r: number) => physics.circle(x, y, r),
    ph_rect: (x: number, y: number, w: number, hh: number, a: number) => physics.rect(x, y, w, hh, a),
    ph_polygon: (pts: unknown) => physics.polygon(pts),
    ph_edge: (x1: number, y1: number, x2: number, y2: number) => physics.edge(x1, y1, x2, y2),
    ph_chain: (loop: boolean, pts: unknown) => physics.chain(loop, pts),
    ph_shapetype: (id: number) => physics.shapeType(id),
    ph_shape: (id: number, name: string, ...a: unknown[]) => physics.shapeCall(id, name, a),
    ph_distance: (a: number, b: number) => physics.distance(a, b),
    ph_joint: (kind: string, ...a: unknown[]) => physics.newJoint(kind, a),
    ph_jointcall: (id: number, name: string, ...a: unknown[]) => physics.jointCall(id, name, a),
    ph_step: (id: number, dt: number) => physics.step1(id, dt),
    ph_step2: (id: number) => physics.step2(id),
    ph_setcallbacks: (id: number, pre: boolean) => physics.setCallbacks(id, pre),
    ph_setgravity: (id: number, x: number, y: number) => physics.setGravity(id, x, y),
    ph_getgravity: (id: number) => physics.getGravity(id),
    ph_bodies: (id: number) => physics.bodies(id),
    ph_joints: (id: number) => physics.joints(id),
    ph_contacts: (id: number) => physics.contactsList(id),
    ph_query: (id: number, x1: number, y1: number, x2: number, y2: number) => physics.query(id, x1, y1, x2, y2),
    ph_raycast: (id: number, x1: number, y1: number, x2: number, y2: number) => physics.raycast(id, x1, y1, x2, y2),
    ph_setsleep: (id: number, s: boolean) => physics.setSleep(id, s),
    ph_getsleep: (id: number) => physics.getSleep(id),
    ph_translateorigin: (id: number, x: number, y: number) => physics.translateOrigin(id, x, y),
    ph_destroy: (id: number) => physics.destroyWorld(id),
    ph_isdestroyed: (id: number) => physics.isDestroyed(id),
    ph_body: (id: number, name: string, ...a: unknown[]) => physics.bodyCall(id, name, a),
    ph_fixture: (id: number, name: string, ...a: unknown[]) => physics.fixtureCall(id, name, a),
    ph_contactenable: (a: number, b: number, e: boolean) => physics.contactEnable(a, b, e),
    ph_contactinfo: (a: number, b: number, what: string) => physics.contactInfo(a, b, what),
  };
}
