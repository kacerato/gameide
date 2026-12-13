import type { Disposable, ExtensionContext } from '../../core/types';
import { fill, h } from '../../ui/dom';
import { exported } from '../asset-kit/codegen';
import { History } from '../asset-kit/history';
import { AutoSaver, IMAGE_RE, baseOf, canvasToPng, copyText, exists, loadImage, pickProjectFile, readJSON, sibling, stem, writeFile } from '../asset-kit/io';
import { btn, codeBlock, hexToRgba, iconBtn, injectStyles, numField, rgbaToHex, section, selectField, sep, smallBtn, token } from '../asset-kit/ui';
import { sizeCurve } from './curve';
import { PRESETS, ParticleSim, defaultTexture, exportLove, exportSolar, newParticles, normalizeParticles, type AreaDist, type Blend, type ParticlesFile, type Range } from './model';

export function openParticlesEditor(el: HTMLElement, file: string, ctx: ExtensionContext): Disposable {
  injectStyles();
  let cfg: ParticlesFile = newParticles();
  const sim = new ParticleSim(cfg);
  let tex: CanvasImageSource & { width: number; height: number } = defaultTexture(32, cfg.pixelTexture);
  let playing = true;
  let bg = 0;
  let emitter = { x: 0.5, y: 0.6 }; // relative to the preview
  let loaded = false;
  let raf = 0, last = performance.now();
  const BGS = [token('--ink'), '#000000', '#6aa0d8', '#e8e8e8']; // preview backdrops (content, not UI chrome)
  const history = new History<string>(80);
  const saver = new AutoSaver(async () => { if (loaded) await writeFile(ctx, file, JSON.stringify(cfg, null, 2)); }, 600, (e) => ctx.notify.error(`Erro ao salvar: ${String(e)}`));

  const root = h('div', { class: 'ak-root' });
  const topBar = h('div', { class: 'ak-bar' });
  const stage = h('div', { class: 'ak-stage', style: { flex: '0 0 42%' } });
  const canvas = h('canvas', { class: 'ak-view' }) as HTMLCanvasElement;
  const info = h('div', { class: 'ak-info' });
  stage.append(canvas, info);
  const body = h('div', { class: 'scroll', style: { flex: '1', minHeight: '0', background: 'var(--bg2)' } });
  root.append(topBar, stage, body);
  el.append(root);

  /* --------------------------------------------------------- preview */
  function loop(now: number) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const r = stage.getBoundingClientRect();
    if (r.width < 2) return;
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(r.width * dpr) || canvas.height !== Math.round(r.height * dpr)) { canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr); }
    const ex = emitter.x * r.width, ey = emitter.y * r.height;
    if (playing) {
      sim.update(dt, ex, ey);
      if (sim.finished) setTimeout(() => sim.reset(), 400); // one-shot effects loop in the preview
    }
    const g = canvas.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = BGS[bg];
    g.fillRect(0, 0, r.width, r.height);
    sim.draw(g, tex);
    // emitter marker + area
    g.strokeStyle = token('--dim'); g.lineWidth = 1;
    g.beginPath(); g.moveTo(ex - 6, ey); g.lineTo(ex + 6, ey); g.moveTo(ex, ey - 6); g.lineTo(ex, ey + 6); g.stroke();
    if (cfg.area.distribution !== 'none') {
      g.setLineDash([3, 3]);
      if (cfg.area.distribution === 'ellipse') { g.beginPath(); g.ellipse(ex, ey, Math.max(1, cfg.area.dx), Math.max(1, cfg.area.dy), 0, 0, Math.PI * 2); g.stroke(); }
      else g.strokeRect(ex - cfg.area.dx, ey - cfg.area.dy, cfg.area.dx * 2, cfg.area.dy * 2);
      g.setLineDash([]);
    }
    info.textContent = `${sim.count}/${cfg.maxParticles} partículas · arraste para mover o emissor`;
  }
  raf = requestAnimationFrame(loop);

  let dragging = false;
  const moveEmitter = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); emitter = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; };
  canvas.addEventListener('pointerdown', (e) => { dragging = true; try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic or already released pointer */ } moveEmitter(e); });
  canvas.addEventListener('pointermove', (e) => { if (dragging) moveEmitter(e); });
  canvas.addEventListener('pointerup', () => { dragging = false; });
  canvas.addEventListener('pointercancel', () => { dragging = false; });

  /* --------------------------------------------------------- editing */
  let lastSnap = 0;
  function edit(fn: () => void, rerender = false) {
    // group rapid slider changes into one undo step
    const now = performance.now();
    if (now - lastSnap > 800) history.push(JSON.stringify(cfg));
    lastSnap = now;
    fn();
    sim.cfg = cfg;
    saver.touch();
    if (rerender) render();
  }
  function restore(s: string) { cfg = normalizeParticles(JSON.parse(s)); sim.cfg = cfg; sim.reset(); saver.touch(); void loadTexture(); render(); }
  function undo() { const s = history.undo(JSON.stringify(cfg)); if (s) restore(s); }
  function redo() { const s = history.redo(JSON.stringify(cfg)); if (s) restore(s); }

  async function loadTexture() {
    if (!cfg.texture) { tex = defaultTexture(32, cfg.pixelTexture); return; }
    try { tex = await loadImage(ctx, cfg.texture); } catch { ctx.notify.warn(`Textura não encontrada: ${cfg.texture}`); tex = defaultTexture(32, cfg.pixelTexture); }
  }

  /** texture path used by exports; writes the generated sprite when needed */
  async function textureForExport(): Promise<string> {
    if (cfg.texture) return cfg.texture;
    const rel = sibling(file, cfg.pixelTexture ? 'particle-pixel.png' : 'particle.png');
    if (!(await exists(ctx, rel))) await writeFile(ctx, rel, await canvasToPng(defaultTexture(32, cfg.pixelTexture)));
    return rel;
  }

  async function doExport(which: 'love' | 'solar' | 'all') {
    const texRel = await textureForExport();
    const out: string[] = [];
    if (which !== 'solar') { const r = exported.particlesLove(file); await writeFile(ctx, r, exportLove(cfg, file, texRel)); out.push(r); }
    if (which !== 'love') { const r = exported.particlesSolar(file); await writeFile(ctx, r, JSON.stringify(exportSolar(cfg, texRel, tex.width), null, 2)); out.push(r); }
    ctx.notify.info(`Exportado: ${out.map(baseOf).join(', ')}`);
  }

  /* -------------------------------------------------------------- UI */
  const range = (label: string, get: () => Range, set: (r: Range) => void, min: number, max: number, step = 1) => [
    numField(`${label} mín.`, () => get()[0], (v) => edit(() => set([v, Math.max(v, get()[1])])), { min, max, step }),
    numField(`${label} máx.`, () => get()[1], (v) => edit(() => set([Math.min(get()[0], v), v])), { min, max, step }),
  ];

  function colorsEditor(): HTMLElement {
    const rows = cfg.colors.map((c, i) => {
      const rgba = hexToRgba(c);
      const pick = h('input', { type: 'color', value: rgbaToHex([rgba[0], rgba[1], rgba[2], 255], false) }) as HTMLInputElement;
      pick.addEventListener('input', () => edit(() => { const cur = hexToRgba(cfg.colors[i]); const n = hexToRgba(pick.value); cfg.colors[i] = rgbaToHex([n[0], n[1], n[2], cur[3]]).padEnd(9, 'f'); }));
      const alpha = h('input', { type: 'range', min: 0, max: 255, value: String(rgba[3]), style: { flex: '1' } }) as HTMLInputElement;
      alpha.addEventListener('input', () => edit(() => { const cur = hexToRgba(cfg.colors[i]); cfg.colors[i] = rgbaToHex([cur[0], cur[1], cur[2], +alpha.value], true).padEnd(9, 'f'); }));
      pick.setAttribute('aria-label', 'Cor ' + (i+1));
      alpha.setAttribute('aria-label', 'Opacidade ' + (i+1));
      const refresh = () => { grad.children[i].setAttribute('style', 'flex:1;background:' + cfg.colors[i]); };
      pick.addEventListener('input', refresh);
      alpha.addEventListener('input', refresh);
      return h('div', { class: 'ak-field' }, h('label', { style: { flex: '0 0 auto' } }, `${i + 1}`), pick, h('small', { class: 'muted' }, 'Alfa'), alpha,
        Object.assign(iconBtn('close', 'Remover cor', () => edit(() => cfg.colors.splice(i, 1), true)), { disabled: cfg.colors.length < 2 }));
    });
    // stepped strip of the life colours (no gradient: each block is one key)
    const grad = h('div', { style: { display: 'flex', height: '20px', borderRadius: 'var(--r)', overflow: 'hidden', margin: '4px 0 6px', border: '1px solid var(--line)' } },
      ...cfg.colors.map((c) => { const r = hexToRgba(c); return h('div', { style: { flex: '1', background: `rgba(${r[0]},${r[1]},${r[2]},${(r[3] / 255).toFixed(2)})` } }); }));
    return h('div', null, grad, ...rows,
      smallBtn('plus', 'Cor', () => edit(() => cfg.colors.push(cfg.colors[cfg.colors.length - 1]), true), { disabled: cfg.colors.length >= 8, title: 'Adicionar cor' }));
  }

  function render() {
    fill(topBar,
      btn(playing ? 'pause' : 'play', playing ? 'Pausar' : 'Tocar', () => { playing = !playing; render(); }),
      btn('restart', 'Reiniciar', () => sim.reset()),
      btn('burst', 'Rajada (30 partículas)', () => { const r = stage.getBoundingClientRect(); const save = cfg.emissionRate; cfg.emissionRate = 30 / 0.016; sim.update(0.016, emitter.x * r.width, emitter.y * r.height); cfg.emissionRate = save; }),
      btn('contrast', 'Fundo', () => { bg = (bg + 1) % BGS.length; }),
      sep(),
      btn('undo', 'Desfazer', undo), btn('redo', 'Refazer', redo),
      btn('download', 'Exportar', () => void exportMenu()),
    );
    const p = cfg;
    fill(body,
      section('Predefinição',
        h('div', { class: 'ak-chips', style: { padding: '0' } }, ...Object.entries(PRESETS).map(([name, pr]) =>
          h('button', { class: 'ak-chip', onclick: () => edit(() => { cfg = normalizeParticles({ ...newParticles(), ...pr, texture: cfg.texture, pixelTexture:cfg.pixelTexture }); sim.cfg = cfg; sim.reset(); }, true) }, name)))),
      section('Emissão',
        numField('Taxa (/s)', () => p.emissionRate, (v) => edit(() => { p.emissionRate = v; }), { min: 0, max: 2000 }),
        numField('Máx. partículas', () => p.maxParticles, (v) => edit(() => { p.maxParticles = v; }), { min: 1, max: 5000 }),
        numField('Duração (s, -1 = sempre)', () => p.emitterLifetime, (v) => edit(() => { p.emitterLifetime = v; sim.reset(); }), { min: -1, max: 30, step: 0.05 }),
        ...range('Vida (s)', () => p.lifetime, (r) => { p.lifetime = r; }, 0.05, 20, 0.05)),
      section('Movimento',
        ...range('Velocidade', () => p.speed, (r) => { p.speed = r; }, 0, 1000),
        numField('Direção (°)', () => p.direction, (v) => edit(() => { p.direction = v; }), { min: -180, max: 180, title: '-90 = para cima' }),
        numField('Abertura (°)', () => p.spread, (v) => edit(() => { p.spread = v; }), { min: 0, max: 360 }),
        numField('Gravidade X', () => p.gravity.x, (v) => edit(() => { p.gravity.x = v; }), { min: -1000, max: 1000 }),
        numField('Gravidade Y', () => p.gravity.y, (v) => edit(() => { p.gravity.y = v; }), { min: -1000, max: 1000 }),
        ...range('Acel. radial', () => p.radialAcceleration, (r) => { p.radialAcceleration = r; }, -500, 500),
        ...range('Acel. tangencial', () => p.tangentialAcceleration, (r) => { p.tangentialAcceleration = r; }, -500, 500),
        numField('Amortecimento', () => p.linearDamping, (v) => edit(() => { p.linearDamping = v; }), { min: 0, max: 10, step: 0.1 })),
      section('Área de emissão',
        selectField<AreaDist>('Distribuição', [{ value: 'none', label: 'Ponto' }, { value: 'uniform', label: 'Retângulo (uniforme)' }, { value: 'normal', label: 'Normal' }, { value: 'ellipse', label: 'Elipse' }], () => p.area.distribution, (v) => edit(() => { p.area.distribution = v; })),
        numField('Raio X', () => p.area.dx, (v) => edit(() => { p.area.dx = v; }), { min: 0, max: 400 }),
        numField('Raio Y', () => p.area.dy, (v) => edit(() => { p.area.dy = v; }), { min: 0, max: 400 })),
      section('Aparência',
        h('div', { class: 'ak-row', style: { marginBottom: '6px' } },
          h('span', { class: 'ak-grow' }, `Textura: ${p.texture || (p.pixelTexture ? 'pixel' : 'círculo suave')} · ${tex.width}×${tex.height}`),
          h('button', { class: 'btn small', onclick: async () => { const r = await pickProjectFile(ctx, 'Textura', (f) => IMAGE_RE.test(f), 'image/*'); if (r) { edit(() => { p.texture = r; }); await loadTexture(); render(); } } }, 'Escolher'),
          p.texture && h('button', { class: 'btn small', onclick: async () => { edit(() => { p.texture = ''; }); await loadTexture(); render(); } }, 'Padrão')),
        selectField<Blend>('Mistura', [{ value: 'add', label: 'Aditiva (brilho)' }, { value: 'alpha', label: 'Alfa (normal)' }], () => p.blend, (v) => edit(() => { p.blend = v; })),
        sizeCurve(p.sizes, (v, rebuild) => edit(() => { p.sizes = v; },rebuild)),
        numField('Variação de tamanho', () => p.sizeVariation, (v) => edit(() => { p.sizeVariation = v; }), { min: 0, max: 1, step: 0.05 }),
        ...range('Rotação (°)', () => p.rotation, (r) => { p.rotation = r; }, -360, 360),
        ...range('Giro (°/s)', () => p.spin, (r) => { p.spin = r; }, -1080, 1080)),
      section('Cores ao longo da vida', colorsEditor()),
    );
  }

  async function exportMenu() {
    const a = await ctx.notify.pick('Exportar partículas', [
      { label: 'LÖVE: love.graphics.newParticleSystem', detail: baseOf(exported.particlesLove(file)), value: 'love' },
      { label: 'Solar2D: parâmetros de display.newEmitter', detail: baseOf(exported.particlesSolar(file)), value: 'solar' },
      { label: 'Ambos', value: 'all' },
      { label: 'Ver código LÖVE', value: 'viewLove' },
      { label: 'MonoGame: copiar exemplo C#', value: 'mono' },
    ]);
    if (a === 'love' || a === 'solar' || a === 'all') await doExport(a);
    if (a === 'viewLove') {
      const code = exportLove(cfg, file, cfg.texture || sibling(file, cfg.pixelTexture ? 'particle-pixel.png' : 'particle.png'));
      ctx.workbench.sheet('Código LÖVE', (b) => b.append(h('button', { class: 'btn small', style: { marginBottom: '6px' }, onclick: () => void copyText(ctx, code) }, 'Copiar'), codeBlock(code)));
    }
    if (a === 'mono') await copyText(ctx, monoExample(), 'Exemplo C# copiado');
  }

  const monoExample = () => `// ${file} é JSON: leia com System.Text.Json e alimente seu sistema de partículas
// (ou MonoGame.Extended.Particles). Campos: emissionRate, lifetime[min,max], speed[min,max],
// direction/spread (graus, -90 = cima), gravity{x,y}, sizes[], colors["#rrggbbaa"], blend.
var p = JsonDocument.Parse(File.ReadAllText("${file}")).RootElement;
float rate = p.GetProperty("emissionRate").GetSingle();
`;

  /* ------------------------------------------------------------ load */
  render();
  (async () => {
    try {
      cfg = normalizeParticles(await readJSON<Partial<ParticlesFile>>(ctx, file, newParticles));
      sim.cfg = cfg;
      loaded = true;
      await loadTexture();
      render();
    } catch (e: any) {
      fill(body, h('div', { class: 'ak-empty' }, h('b', null, 'JSON inválido'), h('span', { class: 'ak-err' }, String(e?.message ?? e))));
    }
  })();

  void stem;
  return { dispose() { cancelAnimationFrame(raf); void saver.close(); root.remove(); } };
}
