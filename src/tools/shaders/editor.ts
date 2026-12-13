import { EditorState } from '@codemirror/state';
import { EditorView, drawSelection, highlightActiveLine, keymap, lineNumbers } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { bracketMatching, indentOnInput } from '@codemirror/language';
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { editorTheme } from '../../editor/theme';
import type { Disposable, ExtensionContext } from '../../core/types';
import { fill, h } from '../../ui/dom';
import { cmLanguage } from '../../editor/languages';
import { AutoSaver, IMAGE_RE, loadImage, pickProjectFile, readText, sibling, stem, writeChecked, writeFile } from '../asset-kit/io';
import { btn, hexToRgba, injectStyles, rgbaToHex, sep } from '../asset-kit/ui';
import { TEMPLATES, VERTEX, autoBinding, buildFragment, detectMode, parseUniforms, portabilityWarnings, solarKernel, type ShaderMode, type UniformDecl } from './glsl';

type UVal = number | number[] | boolean | string; // string = texture id

function sampleTexture(kind: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  if (kind === 'checker') {
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#e8e8e8' : '#4a4e63'; g.fillRect(x * 32, y * 32, 32, 32); }
  } else if (kind === 'palette' || kind === 'gradient') {
    ['#101320','#3b4a86','#80d9ff','#5ef2be','#ffba61','#ff7588','#caabff','#f3f6ff'].forEach((color,i) => {
      g.fillStyle = color;
      g.fillRect(i * 32,0,32,256);
    });
  } else {
    g.translate(48,32);
    g.scale(10,12);
    g.fillStyle = '#5ef2be';
    g.fill(new Path2D('M2 5h12v1h1v2h1v5h-2v2h-3v-2H5v2H2v-2H0V8h1V6h1zM3 7v1H2v3h1v1h10v-1h1V8h-1V7zM5 8h2v3H5zM9 8h2v3H9z'), 'evenodd');
    g.fillStyle = '#ffbb62';
    g.fill(new Path2D('M7 5V4H4V3H3V1h3v1h1v1h2V2h1V1h3v2h-1v1H9v1z'));
  }
  return c;
}

export function openShaderEditor(el: HTMLElement, file: string, ctx: ExtensionContext): Disposable {
  injectStyles();
  let source = '';
  let mode: ShaderMode = 'glsl';
  let autoMode = true;
  let playing = true;
  let showUniforms = false;
  let loaded = false;
  const storeKey = `gameide.shader.${ctx.project.root}/${file}`;
  const values: Record<string, UVal> = (() => { try { return JSON.parse(localStorage.getItem(storeKey) || '{}'); } catch { return {}; } })();
  const persist = () => localStorage.setItem(storeKey, JSON.stringify(values));

  const saver = new AutoSaver(async () => { if (loaded) await writeFile(ctx, file, source); }, 700, (e) => ctx.notify.error(`Erro ao salvar: ${String(e)}`));

  /* ------------------------------------------------------------- layout */
  const root = h('div', { class: 'ak-root' });
  const topBar = h('div', { class: 'ak-bar' });
  const stage = h('div', { class: 'ak-stage', style: { flex: '0 0 34%' } });
  const canvas = h('canvas', { class: 'ak-view' }) as HTMLCanvasElement;
  const info = h('div', { class: 'ak-info' });
  stage.append(canvas, info);
  const uniformsPanel = h('div', { class: 'ak-side', hidden: true });
  const errors = h('div', { class: 'ak-err', style: { maxHeight: '22%', overflow: 'auto', background: 'var(--panel)', borderTop: '1px solid var(--line)', padding: '0 10px', flexShrink: '0' } });
  const edHost = h('div', { style: { flex: '1', minHeight: '0', position: 'relative' } });
  const divider = h('div', {
    class:'shader-divider', role:'separator', tabindex:0, 'aria-label':'Altura da prévia',
    'aria-valuemin':'16', 'aria-valuemax':'74', 'aria-valuenow':'34',
  });
  const split = h('div',{class:'shader-split'},edHost,divider,stage);
  const resize = (pct:number) => {
    const value = Math.round(Math.max(16, Math.min(74, pct)));
    stage.style.flexBasis = value + '%';
    divider.setAttribute('aria-valuenow',String(value));
  };
  divider.onpointerdown = e => divider.setPointerCapture(e.pointerId);
  divider.onpointermove = e => {
    if (!divider.hasPointerCapture(e.pointerId)) return;
    const { bottom, height } = split.getBoundingClientRect();
    if (height > 0) resize(100 * (bottom - e.clientY - divider.offsetHeight / 2) / height);
  };
  divider.onkeydown = e => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    resize(Number(divider.getAttribute('aria-valuenow')) + (e.key === 'ArrowUp' ? 5 : -5));
  };
  root.append(topBar, split, errors, uniformsPanel);
  el.append(root);

  /* --------------------------------------------------------------- WebGL */
  const gl = canvas.getContext('webgl', { premultipliedAlpha: false, preserveDrawingBuffer: false }) as WebGLRenderingContext | null;
  let prog: WebGLProgram | null = null;
  let decls: UniformDecl[] = [];
  const textures = new Map<string, WebGLTexture>();
  let t0 = performance.now(), pausedAt = 0;
  const mouse = { x: 0, y: 0 };
  let raf = 0;

  function texture(id: string, src?: TexImageSource): WebGLTexture | null {
    if (!gl) return null;
    let t = textures.get(id);
    if (t && !src) return t;
    if (!t) { t = gl.createTexture()!; textures.set(id, t); }
    const img = src ?? (id.startsWith('builtin:') ? sampleTexture(id.slice(8)) : null);
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (img) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 0, 255, 255]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (!img && id.startsWith('file:')) {
      void loadImage(ctx, id.slice(5)).then((bmp) => texture(id, bmp)).catch(() => ctx.notify.warn(`Textura não encontrada: ${id.slice(5)}`));
    }
    return t;
  }

  function compile() {
    if (!gl) return;
    if (autoMode) mode = detectMode(source);
    const { code, offset } = buildFragment(source, mode);
    const sh = (type: number, s: string) => { const x = gl.createShader(type)!; gl.shaderSource(x, s); gl.compileShader(x); return x; };
    const vs = sh(gl.VERTEX_SHADER, VERTEX), fs = sh(gl.FRAGMENT_SHADER, code);
    const errs: string[] = [];
    if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
      for (const line of (gl.getShaderInfoLog(fs) ?? '').split('\n').filter(Boolean)) {
        const m = /^(ERROR|WARNING):\s*\d+:(\d+):\s*(.*)$/.exec(line);
        errs.push(m ? `${m[1] === 'ERROR' ? 'erro' : 'aviso'} linha ${+m[2] - offset}: ${m[3]}` : line);
      }
    }
    let p: WebGLProgram | null = null;
    if (!errs.length) {
      p = gl.createProgram()!;
      gl.attachShader(p, vs); gl.attachShader(p, fs);
      gl.bindAttribLocation(p, 0, 'a_pos');
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { errs.push(gl.getProgramInfoLog(p) ?? 'falha ao ligar o programa'); p = null; }
    }
    gl.deleteShader(vs); gl.deleteShader(fs);
    renderErrors([...errs, ...portabilityWarnings(source).map((w) => `aviso linha ${w.line}: ${w.message}`)]);
    if (p) {
      if (prog) gl.deleteProgram(prog);
      prog = p;
      const next = parseUniforms(source);
      const changed = JSON.stringify(next) !== JSON.stringify(decls);
      decls = next;
      if (changed) renderUniforms();
    }
    renderTop();
  }

  function renderErrors(errs: string[]) {
    fill(errors, ...errs.map((e) => {
      const m = /linha (\d+)/.exec(e);
      return h('div', { style: { padding: '4px 0', cursor: m ? 'pointer' : 'default' }, onclick: () => { if (m) gotoLine(+m[1]); } }, e);
    }));
  }

  function gotoLine(n: number) {
    const doc = view.state.doc;
    const line = doc.line(Math.max(1, Math.min(doc.lines, n)));
    view.dispatch({ selection: { anchor: line.from }, scrollIntoView: true });
    view.focus();
  }

  // full-screen quad
  if (gl) {
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  }

  function defaultValue(u: UniformDecl): UVal {
    if (u.type === 'sampler2D') return 'builtin:sprite';
    if (u.type === 'bool') return false;
    if (u.init?.length) {
      const n = u.type === 'float' || u.type === 'int' ? 1 : +u.type.slice(-1) || 1;
      const v = Array.from({ length: n }, (_, i) => u.init![Math.min(i, u.init!.length - 1)]);
      return n === 1 ? v[0] : v;
    }
    if (u.type === 'float' || u.type === 'int') return u.type === 'int' ? 1 : 0.5;
    const n = +u.type.slice(-1) || 1;
    return /color|colour|tint/i.test(u.name) ? [1, 1, 1, 1].slice(0, n) : new Array(n).fill(0.5);
  }

  function frame() {
    raf = requestAnimationFrame(frame);
    if (!gl || !prog) return;
    const r = stage.getBoundingClientRect();
    if (r.width < 2) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    gl.viewport(0, 0, W, H);
    gl.clearColor(0.08, 0.09, 0.1, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(prog);
    const time = (playing ? performance.now() - t0 : pausedAt) / 1000;
    const loc = (n: string) => gl.getUniformLocation(prog!, n);
    let unit = 0;
    const bindTex = (name: string, id: string) => { const l = loc(name); if (!l) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, texture(id)); gl.uniform1i(l, unit++); };
    // built-ins of each mode
    bindTex(mode === 'solar' ? 'CoronaSampler0' : 'u_texture', String(values.__texture ?? 'builtin:sprite'));
    gl.uniform4f(loc('love_ScreenSize'), W, H, 1, 0);
    gl.uniform1f(loc('CoronaTotalTime'), time);
    gl.uniform4f(loc('CoronaTexelSize'), 1 / 256, 1 / 256, 256, 256);
    gl.uniform4f(loc('CoronaContentScale'), 1, 1, 1, 1);
    const my = mode === 'glsl' ? H - mouse.y * dpr : mouse.y * dpr;
    for (const u of decls) {
      const l = loc(u.name);
      if (!l || u.array) continue;
      const auto = autoBinding(u);
      if (auto === 'time') { gl.uniform1f(l, time); continue; }
      if (auto === 'resolution') { const v = [W, H, 1, 0]; setVec(l, u.type, v); continue; }
      if (auto === 'mouse') { setVec(l, u.type, [mouse.x * dpr, my, 0, 0]); continue; }
      const v = values[u.name] ?? defaultValue(u);
      if (u.type === 'sampler2D') bindTex(u.name, String(v));
      else if (u.type === 'float') gl.uniform1f(l, +v);
      else if (u.type === 'int') gl.uniform1i(l, Math.round(+v));
      else if (u.type === 'bool') gl.uniform1i(l, v ? 1 : 0);
      else if (Array.isArray(v)) setVec(l, u.type, v);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    info.textContent = `${{ love: 'LÖVE', solar: 'Solar2D', glsl: 'GLSL' }[mode]} · ${time.toFixed(1)}s · ${W}×${H}`;
  }
  function setVec(l: WebGLUniformLocation, type: string, v: number[]) {
    if (!gl) return;
    if (type === 'vec2') gl.uniform2f(l, v[0] ?? 0, v[1] ?? 0);
    else if (type === 'vec3') gl.uniform3f(l, v[0] ?? 0, v[1] ?? 0, v[2] ?? 0);
    else if (type === 'vec4') gl.uniform4f(l, v[0] ?? 0, v[1] ?? 0, v[2] ?? 0, v[3] ?? 1);
  }
  raf = requestAnimationFrame(frame);

  const setMouse = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; };
  canvas.addEventListener('pointerdown', (e) => { try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic or already released pointer */ } setMouse(e); });
  canvas.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'mouse') setMouse(e); });

  /* ----------------------------------------------------------- uniforms UI */
  async function chooseTexture(name: string) {
    const v = await ctx.notify.pick('Textura', [
      { label: 'Sprite de exemplo', value: 'builtin:sprite' }, { label: 'Xadrez', value: 'builtin:checker' }, { label: 'Paleta de cores', value: 'builtin:palette' },
      { label: 'Imagem do projeto…', value: 'project' },
    ]);
    if (!v) return;
    let id = v;
    if (v === 'project') { const rel = await pickProjectFile(ctx, 'Imagem', (f) => IMAGE_RE.test(f), 'image/*'); if (!rel) return; id = 'file:' + rel; textures.delete(id); }
    values[name] = id; persist(); renderUniforms();
  }

  function renderUniforms() {
    uniformsPanel.hidden = !showUniforms;
    if (!showUniforms) return;
    const texLabel = (id: string) => id.startsWith('file:') ? id.slice(5) : ({ 'builtin:sprite': 'sprite de exemplo', 'builtin:checker': 'xadrez', 'builtin:palette': 'paleta de cores', 'builtin:gradient': 'paleta de cores' } as Record<string, string>)[id] ?? id;
    const rows: HTMLElement[] = [
      h('div', { class: 'ak-field' }, h('label', null, mode === 'solar' ? 'CoronaSampler0' : 'Textura (tex)'),
        h('button', { class: 'btn small', onclick: () => void chooseTexture('__texture') }, texLabel(String(values.__texture ?? 'builtin:sprite')))),
    ];
    for (const u of decls) {
      const auto = autoBinding(u);
      if (auto) { rows.push(h('div', { class: 'ak-field' }, h('label', null, u.name), h('span', { class: 'muted' }, { time: 'tempo (s) automático', resolution: 'resolução automática', mouse: 'toque/mouse automático' }[auto]))); continue; }
      if (u.array) { rows.push(h('div', { class: 'ak-field' }, h('label', null, u.name), h('span', { class: 'muted' }, `array[${u.array}] não editável`))); continue; }
      const v = values[u.name] ?? defaultValue(u);
      const set = (nv: UVal) => { values[u.name] = nv; persist(); };
      if (u.type === 'sampler2D') rows.push(h('div', { class: 'ak-field' }, h('label', null, u.name), h('button', { class: 'btn small', onclick: () => void chooseTexture(u.name) }, texLabel(String(v)))));
      else if (u.type === 'bool') { const c = h('input', { type: 'checkbox', checked: !!v }) as HTMLInputElement; c.onchange = () => set(c.checked); rows.push(h('label', { class: 'ak-field' }, h('label', null, u.name), c)); }
      else if (u.type === 'float' || u.type === 'int') rows.push(slider(u.name, +v, (x) => set(x), u.type === 'int' ? 1 : 0.01));
      else if (Array.isArray(v) && /color|colour|tint/i.test(u.name) && (u.type === 'vec3' || u.type === 'vec4')) {
        const col = h('input', { type: 'color', value: rgbaToHex([v[0] * 255, v[1] * 255, v[2] * 255, 255], false) }) as HTMLInputElement;
        col.addEventListener('input', () => { const c = hexToRgba(col.value); set([c[0] / 255, c[1] / 255, c[2] / 255, ...(u.type === 'vec4' ? [(v as number[])[3] ?? 1] : [])]); });
        rows.push(h('div', { class: 'ak-field' }, h('label', null, u.name), col));
        if (u.type === 'vec4') rows.push(slider(`${u.name}.a`, v[3] ?? 1, (x) => { const cur = (values[u.name] as number[]) ?? v; set([cur[0], cur[1], cur[2], x]); }, 0.01, 0, 1));
      } else if (Array.isArray(v)) {
        v.forEach((comp, i) => rows.push(slider(`${u.name}.${'xyzw'[i]}`, comp, (x) => { const cur = [...((values[u.name] as number[]) ?? v)]; cur[i] = x; set(cur); }, 0.01)));
      }
    }
    fill(uniformsPanel, h('div', { class: 'ak-sec' }, h('h4', null, h('span', null, 'Uniforms')), ...rows));
  }

  function slider(label: string, value: number, onInput: (v: number) => void, step: number, min = Math.min(0, value * 2), max = Math.max(1, value * 2)): HTMLElement {
    const r = h('input', { type: 'range', min, max, step, value: String(value) }) as HTMLInputElement;
    const b = h('input', { type: 'number', class: 'ak-numv', step, value: String(value) }) as HTMLInputElement;
    r.addEventListener('input', () => { b.value = r.value; onInput(+r.value); });
    b.addEventListener('change', () => { const x = +b.value; if (Number.isFinite(x)) { if (x > +r.max) r.max = String(x); if (x < +r.min) r.min = String(x); r.value = String(x); onInput(x); } });
    return h('div', { class: 'ak-field' }, h('label', null, label), r, b);
  }

  /* ------------------------------------------------------------- top bar */
  function renderTop() {
    const modeSel = h('select', { class: 'input small', style: { flexShrink: '0', minHeight: '44px', padding: '0 8px' } },
      h('option', { value: 'auto', selected: autoMode }, `Auto (${{ love: 'LÖVE', solar: 'Solar2D', glsl: 'GLSL' }[mode]})`),
      h('option', { value: 'love', selected: !autoMode && mode === 'love' }, 'LÖVE effect()'),
      h('option', { value: 'solar', selected: !autoMode && mode === 'solar' }, 'Solar2D kernel'),
      h('option', { value: 'glsl', selected: !autoMode && mode === 'glsl' }, 'GLSL puro')) as HTMLSelectElement;
    modeSel.addEventListener('change', () => { autoMode = modeSel.value === 'auto'; if (!autoMode) mode = modeSel.value as ShaderMode; compile(); });
    fill(topBar,
      modeSel,
      btn(playing ? 'pause' : 'play', playing ? 'Pausar tempo' : 'Continuar', () => { if (playing) pausedAt = performance.now() - t0; else t0 = performance.now() - pausedAt; playing = !playing; renderTop(); }),
      btn('restart', 'Reiniciar tempo', () => { t0 = performance.now(); pausedAt = 0; }),
      btn(h('small', null, 'Uniforms'), 'Uniforms e textura', () => { showUniforms = !showUniforms; renderUniforms(); renderTop(); }, showUniforms ? 'on' : ''),
      sep(),
      btn('more', 'Modelos e exportação', () => void menu()),
    );
  }

  async function menu() {
    const a = await ctx.notify.pick('Shader', [
      { label: 'Inserir modelo LÖVE (effect)', value: 'tpl:love' },
      { label: 'Inserir modelo Solar2D (kernel)', value: 'tpl:solar' },
      { label: 'Inserir modelo GLSL', value: 'tpl:glsl' },
      { label: 'Gerar kernel Solar2D (.lua)', detail: `${stem(file)}_kernel.lua`, value: 'solar' },
      { label: 'Abrir no editor de texto completo', value: 'text' },
    ]);
    if (!a) return;
    if (a.startsWith('tpl:')) {

      if (source.trim() && !(await ctx.notify.confirm('Substituir o código atual pelo modelo?', 'Substituir'))) return;
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: TEMPLATES[a.slice(4) as ShaderMode] } });
    }
    if (a === 'solar') {
      const rel = sibling(file, `${stem(file)}_kernel.lua`);
      if (await writeChecked(ctx, rel, solarKernel(stem(file).replace(/\W/g, '_'), source))) ctx.notify.info(`Gerado ${rel}`);
    }
    if (a === 'text') { await saver.flush(); ctx.workbench.closeFile(file); await ctx.workbench.openFile(file, { asText: true }); }
  }

  /* --------------------------------------------------------- code editor */
  let compileTimer = 0;
  const lang = cmLanguage('glsl');
  const view = new EditorView({
    parent: edHost,
    state: EditorState.create({
      doc: '',
      extensions: [
        lineNumbers(), history(), drawSelection(), highlightActiveLine(), indentOnInput(), bracketMatching(), closeBrackets(),
        keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, indentWithTab]),
        editorTheme, ...(lang ? [lang] : []),
        EditorView.theme({ '&': { height: '100%', fontSize: '13.5px' }, '.cm-scroller': { fontFamily: "'JetBrains Mono', ui-monospace, Menlo, Consolas, monospace" } }),
        EditorView.updateListener.of((u) => {
          if (!u.docChanged) return;
          source = u.state.doc.toString();
          saver.touch();
          clearTimeout(compileTimer);
          compileTimer = window.setTimeout(compile, 350);
        }),
      ],
    }),
  });
  view.dom.style.position = 'absolute';
  view.dom.style.inset = '0';

  renderTop();
  if (!gl) fill(stage, h('div', { class: 'ak-empty' }, 'WebGL indisponível neste dispositivo'));
  (async () => {
    try { source = await readText(ctx, file); } catch { source = ''; }
    loaded = true;
    if (!source.trim()) {
      const { TEMPLATES } = await import('./glsl');
      const fw = (ctx.project.manifest?.framework ?? '').toLowerCase();
      source = TEMPLATES[fw.includes('love') ? 'love' : fw.includes('solar') ? 'solar' : 'glsl'];
      saver.touch();
    }
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: source } });
    compile();
  })();

  return {
    dispose() {
      cancelAnimationFrame(raf); clearTimeout(compileTimer);
      void saver.close();
      view.destroy();
      if (gl) { for (const t of textures.values()) gl.deleteTexture(t); if (prog) gl.deleteProgram(prog); gl.getExtension('WEBGL_lose_context')?.loseContext(); }
      root.remove();
    },
  };
}
