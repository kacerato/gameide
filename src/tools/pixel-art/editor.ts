import type { Disposable, ExtensionContext } from '../../core/types';
import { fill, h, onLongPress } from '../../ui/dom';
import { History } from '../asset-kit/history';
import { AutoSaver, baseOf, canvasToPng, download, newCanvas, pickDeviceFiles, pickProjectFile, readBytes, readText, sibling, stem, writeChecked, writeFile } from '../asset-kit/io';
import { btn, clamp, hexToRgba, iconBtn, injectStyles, numField, rgbaToHex, section, sep, smallBtn, token, type RGBA } from '../asset-kit/ui';
import { CanvasView, drawChecker, drawGrid, type ToolHandler } from '../asset-kit/view';
import {
  blankCel, celToCanvas, cloneDoc, deserialize, drawFrame, flattenStrip, fromImageBytes, newDoc, paletteToGpl,
  parsePalette, resizeDoc, serialize, type PixelDoc,
} from './model';

type ToolId = 'pencil' | 'eraser' | 'bucket' | 'picker' | 'line' | 'rect' | 'circle' | 'select' | 'hand';
type SideId = 'palette' | 'layers' | 'frames' | null;

interface Floating { data: Uint8ClampedArray; w: number; h: number; x: number; y: number }

const TOOLS: { id: ToolId; label: string; title: string }[] = [
  { id: 'pencil', label: 'pencil', title: 'Lápis (B)' },
  { id: 'eraser', label: 'eraser', title: 'Borracha (E)' },
  { id: 'bucket', label: 'bucket', title: 'Balde (G)' },
  { id: 'picker', label: 'picker', title: 'Conta-gotas (I)' },
  { id: 'line', label: 'line', title: 'Linha (L)' },
  { id: 'rect', label: 'rect', title: 'Retângulo (R)' },
  { id: 'circle', label: 'circle', title: 'Círculo (C)' },
  { id: 'select', label: 'select', title: 'Seleção / mover (M)' },
  { id: 'hand', label: 'hand', title: 'Mover a vista (H)' },
];

export function openPixelEditor(el: HTMLElement, file: string, ctx: ExtensionContext): Disposable {
  injectStyles();
  const isPng = /\.png$/i.test(file);
  let doc: PixelDoc = newDoc();
  let frame = 0, layer = 0;
  let tool: ToolId = 'pencil';
  let color: RGBA = [0, 0, 0, 255];
  let brush = 1;
  let mirrorX = false, mirrorY = false, grid = true, onion = false, fillShapes = false;
  let side: SideId = null;
  let selection: { x: number; y: number; w: number; h: number } | null = null;
  let floating: Floating | null = null;
  let shapePreview: [number, number][] = [];
  let playing = 0;
  let loaded = false;
  let warnedPngLayers = false;
  const history = new History<PixelDoc>(50);
  const layerCanvas = newCanvas(1, 1);
  const compCanvas = newCanvas(1, 1);
  const onionCanvas = newCanvas(1, 1);
  const disposables: Disposable[] = [];

  const saver = new AutoSaver(async () => {
    if (!loaded) return;
    commitFloating(false);
    if (isPng) {
      const c = doc.frames.length > 1 ? flattenStrip(doc) : flattenStrip({ ...doc, frames: [doc.frames[0]] });
      await writeFile(ctx, file, await canvasToPng(c));
    } else {
      await writeFile(ctx, file, serialize(doc));
    }
    status.textContent = 'salvo';
  }, 800, (e) => ctx.notify.error(`Erro ao salvar ${baseOf(file)}: ${String(e)}`));

  /* ---------------------------------------------------------------- layout */
  const root = h('div', { class: 'ak-root', tabindex: '0' });
  const toolBar = h('div', { class: 'ak-bar' });
  const stage = h('div', { class: 'ak-stage' });
  const info = h('div', { class: 'ak-info' });
  const sidePanel = h('div', { class: 'ak-side' });
  const bottomBar = h('div', { class: 'ak-bar bottom' });
  const status = h('span', { class: 'ak-title' }, '');
  stage.append(info);
  bottomBar.classList.add('pixel-controls');
  root.append(stage, sidePanel, toolBar, bottomBar);
  el.append(root);

  const cur = () => doc.frames[frame].cels[layer];
  const W = () => doc.width, H = () => doc.height;

  const view = new CanvasView(stage, { draw: drawView, maxScale: 80, onViewChange: () => updateInfo() });
  disposables.push({ dispose: () => view.dispose() });

  /* ---------------------------------------------------------------- render */
  function composite() {
    const w = W(), hh = H();
    if (compCanvas.width !== w || compCanvas.height !== hh) { compCanvas.width = w; compCanvas.height = hh; }
    const g = compCanvas.getContext('2d')!;
    g.clearRect(0, 0, w, hh);
    drawFrame(g, doc, frame, 0, 0, layerCanvas);
    if (floating) {
      const fc = celToCanvas(floating.data, floating.w, floating.h);
      g.drawImage(fc, floating.x, floating.y);
    }
    return compCanvas;
  }

  function drawView(g: CanvasRenderingContext2D, v: CanvasView) {
    const w = W(), hh = H();
    drawChecker(g, v, w, hh);
    v.worldTransform();
    g.imageSmoothingEnabled = false;
    if (onion && !playing && doc.frames.length > 1) {
      const og = onionCanvas.getContext('2d')!;
      onionCanvas.width = w; onionCanvas.height = hh;
      for (const [fi, a] of [[frame - 1, 0.3], [frame + 1, 0.15]] as const) {
        if (fi < 0 || fi >= doc.frames.length) continue;
        og.clearRect(0, 0, w, hh);
        drawFrame(og, doc, fi, 0, 0, layerCanvas);
        g.globalAlpha = a;
        g.drawImage(onionCanvas, 0, 0);
      }
      g.globalAlpha = 1;
    }
    g.drawImage(composite(), 0, 0);
    if (shapePreview.length) {
      g.fillStyle = rgbaToHex(color);
      for (const [x, y] of shapePreview) g.fillRect(x, y, 1, 1);
    }
    if (grid) drawGrid(g, v, w, hh, 1, 1, 'rgba(255,255,255,0.08)');
    // outer border
    v.screenTransform();
    g.strokeStyle = token('--line-strong'); g.lineWidth = 1;
    g.strokeRect(Math.round(v.ox) - 0.5, Math.round(v.oy) - 0.5, w * v.scale + 1, hh * v.scale + 1);
    if (mirrorX || mirrorY) {
      g.strokeStyle = token('--fw'); g.setLineDash([4, 4]);
      g.beginPath();
      if (mirrorX) { const x = v.ox + (w / 2) * v.scale; g.moveTo(x, v.oy); g.lineTo(x, v.oy + hh * v.scale); }
      if (mirrorY) { const y = v.oy + (hh / 2) * v.scale; g.moveTo(v.ox, y); g.lineTo(v.ox + w * v.scale, y); }
      g.stroke(); g.setLineDash([]);
    }
    const sel = floating ? { x: floating.x, y: floating.y, w: floating.w, h: floating.h } : selection;
    if (sel) {
      g.setLineDash([5, 4]);
      g.strokeStyle = token('--text'); g.lineDashOffset = (performance.now() / 60) % 9;
      g.strokeRect(v.ox + sel.x * v.scale + 0.5, v.oy + sel.y * v.scale + 0.5, sel.w * v.scale - 1, sel.h * v.scale - 1);
      g.setLineDash([]);
    }
  }

  const render = () => view.render();

  function updateInfo(x?: number, y?: number) {
    const pos = x != null && y != null && x >= 0 && y >= 0 && x < W() && y < H() ? `${x},${y} · ` : '';
    info.textContent = `${pos}${W()}×${H()} · ${Math.round(view.scale * 100)}% · F${frame + 1}/${doc.frames.length} · ${doc.layers[layer]?.name ?? ''}`;
  }

  /* --------------------------------------------------------------- editing */
  function changed() { saver.touch(); status.textContent = 'não salvo'; render(); updateInfo(); if (side === 'frames') renderSide(); }

  function snapshot() { history.push(cloneDoc(doc)); }

  function restore(d: PixelDoc) {
    doc = d;
    frame = Math.min(frame, doc.frames.length - 1);
    layer = Math.min(layer, doc.layers.length - 1);
    floating = null; selection = null;
    renderSide(); changed();
  }

  function setPx(cel: Uint8ClampedArray, x: number, y: number, c: RGBA) {
    if (x < 0 || y < 0 || x >= W() || y >= H()) return;
    if (selection && !floating && (x < selection.x || y < selection.y || x >= selection.x + selection.w || y >= selection.y + selection.h)) return;
    const i = (y * W() + x) * 4;
    cel[i] = c[0]; cel[i + 1] = c[1]; cel[i + 2] = c[2]; cel[i + 3] = c[3];
  }

  /** plot with brush size and symmetry */
  function plot(x: number, y: number, c: RGBA) {
    const cel = cur();
    const off = Math.floor((brush - 1) / 2);
    for (let by = 0; by < brush; by++) for (let bx = 0; bx < brush; bx++) {
      const px = x - off + bx, py = y - off + by;
      setPx(cel, px, py, c);
      if (mirrorX) setPx(cel, W() - 1 - px, py, c);
      if (mirrorY) setPx(cel, px, H() - 1 - py, c);
      if (mirrorX && mirrorY) setPx(cel, W() - 1 - px, H() - 1 - py, c);
    }
  }

  function linePts(x0: number, y0: number, x1: number, y1: number): [number, number][] {
    const out: [number, number][] = [];
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      out.push([x0, y0]);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
    return out;
  }

  function rectPts(x0: number, y0: number, x1: number, y1: number, filled: boolean): [number, number][] {
    const out: [number, number][] = [];
    const [ax, bx] = [Math.min(x0, x1), Math.max(x0, x1)], [ay, by] = [Math.min(y0, y1), Math.max(y0, y1)];
    for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) if (filled || x === ax || x === bx || y === ay || y === by) out.push([x, y]);
    return out;
  }

  function ellipsePts(x0: number, y0: number, x1: number, y1: number, filled: boolean): [number, number][] {
    const [ax, bx] = [Math.min(x0, x1), Math.max(x0, x1)], [ay, by] = [Math.min(y0, y1), Math.max(y0, y1)];
    const cx = (ax + bx) / 2, cy = (ay + by) / 2, rx = (bx - ax) / 2 + 0.5, ry = (by - ay) / 2 + 0.5;
    const inside = (x: number, y: number) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
    const out: [number, number][] = [];
    for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) {
      if (!inside(x, y)) continue;
      if (filled || !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)) out.push([x, y]);
    }
    return out;
  }

  function floodFill(x: number, y: number, c: RGBA) {
    const w = W(), hh = H(), cel = cur();
    if (x < 0 || y < 0 || x >= w || y >= hh) return;
    const i0 = (y * w + x) * 4;
    const t = [cel[i0], cel[i0 + 1], cel[i0 + 2], cel[i0 + 3]];
    if (t[0] === c[0] && t[1] === c[1] && t[2] === c[2] && t[3] === c[3]) return;
    const same = (i: number) => cel[i] === t[0] && cel[i + 1] === t[1] && cel[i + 2] === t[2] && cel[i + 3] === t[3];
    const inSel = (px: number, py: number) => !selection || (px >= selection.x && py >= selection.y && px < selection.x + selection.w && py < selection.y + selection.h);
    const stack = [x, y];
    const seen = new Uint8Array(w * hh);
    while (stack.length) {
      const py = stack.pop()!, px = stack.pop()!;
      if (px < 0 || py < 0 || px >= w || py >= hh) continue;
      const k = py * w + px;
      if (seen[k] || !inSel(px, py)) continue;
      seen[k] = 1;
      const i = k * 4;
      if (!same(i)) continue;
      cel[i] = c[0]; cel[i + 1] = c[1]; cel[i + 2] = c[2]; cel[i + 3] = c[3];
      stack.push(px + 1, py, px - 1, py, px, py + 1, px, py - 1);
    }
  }

  function pickAt(x: number, y: number): RGBA | null {
    if (x < 0 || y < 0 || x >= W() || y >= H()) return null;
    const d = composite().getContext('2d', { willReadFrequently: true })!.getImageData(x, y, 1, 1).data;
    return [d[0], d[1], d[2], d[3]];
  }

  /* ----------------------------------------------------- selection / move */
  function liftSelection() {
    if (!selection || floating) return;
    const { x, y, w, h: hh } = selection;
    const data = new Uint8ClampedArray(w * hh * 4);
    const cel = cur();
    for (let yy = 0; yy < hh; yy++) for (let xx = 0; xx < w; xx++) {
      const sx = x + xx, sy = y + yy;
      if (sx < 0 || sy < 0 || sx >= W() || sy >= H()) continue;
      const s = (sy * W() + sx) * 4, t = (yy * w + xx) * 4;
      for (let k = 0; k < 4; k++) { data[t + k] = cel[s + k]; cel[s + k] = 0; }
    }
    floating = { data, w, h: hh, x, y };
  }

  function commitFloating(notify = true) {
    if (!floating) return;
    const f = floating, cel = cur();
    for (let yy = 0; yy < f.h; yy++) for (let xx = 0; xx < f.w; xx++) {
      const tx = f.x + xx, ty = f.y + yy;
      if (tx < 0 || ty < 0 || tx >= W() || ty >= H()) continue;
      const s = (yy * f.w + xx) * 4;
      if (!f.data[s + 3]) continue;
      const t = (ty * W() + tx) * 4;
      for (let k = 0; k < 4; k++) cel[t + k] = f.data[s + k];
    }
    selection = { x: f.x, y: f.y, w: f.w, h: f.h };
    floating = null;
    if (notify) changed();
  }

  /* ------------------------------------------------------------- tools */
  let sx = 0, sy = 0, lx = 0, ly = 0, active = false, moveStart = { x: 0, y: 0, fx: 0, fy: 0 };
  const P = (v: number) => Math.floor(v);

  const handler: ToolHandler = {
    down(x, y) {
      const px = P(x), py = P(y);
      sx = lx = px; sy = ly = py; active = true;
      if (tool === 'hand') return;
      if (tool === 'picker') { const c = pickAt(px, py); if (c && c[3]) setColor(c); return; }
      if (tool === 'select') {
        const box = floating ?? selection;
        if (box && px >= box.x && py >= box.y && px < box.x + box.w && py < box.y + box.h) {
          snapshot();
          liftSelection();
          moveStart = { x: px, y: py, fx: floating!.x, fy: floating!.y };
        } else {
          commitFloating();
          selection = null;
          moveStart = { x: -1, y: -1, fx: 0, fy: 0 };
        }
        render();
        return;
      }
      if (isPng && doc.layers.length > 1 && !warnedPngLayers) { warnedPngLayers = true; ctx.notify.warn('PNG não guarda camadas: use Mais ações > Salvar como .pixel.json'); }
      snapshot();
      if (tool === 'bucket') { floodFill(px, py, color); changed(); active = false; return; }
      if (tool === 'pencil' || tool === 'eraser') { plot(px, py, tool === 'eraser' ? [0, 0, 0, 0] : color); render(); }
      if (tool === 'line' || tool === 'rect' || tool === 'circle') { shapePreview = [[px, py]]; render(); }
    },
    move(x, y) {
      if (!active) return;
      const px = P(x), py = P(y);
      updateInfo(px, py);
      if (px === lx && py === ly) return;
      if (tool === 'pencil' || tool === 'eraser') {
        const c: RGBA = tool === 'eraser' ? [0, 0, 0, 0] : color;
        for (const [qx, qy] of linePts(lx, ly, px, py)) plot(qx, qy, c);
        render();
      } else if (tool === 'line') { shapePreview = linePts(sx, sy, px, py); render(); }
      else if (tool === 'rect') { shapePreview = rectPts(sx, sy, px, py, fillShapes); render(); }
      else if (tool === 'circle') { shapePreview = ellipsePts(sx, sy, px, py, fillShapes); render(); }
      else if (tool === 'select') {
        if (floating) { floating.x = moveStart.fx + px - moveStart.x; floating.y = moveStart.fy + py - moveStart.y; }
        else selection = { x: Math.min(sx, px), y: Math.min(sy, py), w: Math.abs(px - sx) + 1, h: Math.abs(py - sy) + 1 };
        render();
      } else if (tool === 'picker') { const c = pickAt(px, py); if (c && c[3]) setColor(c, false); }
      lx = px; ly = py;
    },
    up() {
      if (!active) return;
      active = false;
      if (tool === 'hand') return;
      if (tool === 'picker') { setTool('pencil'); return; }
      if (tool === 'select') {
        if (floating) changed();
        else if (selection && selection.w * selection.h <= 1 && moveStart.x === -1) selection = null;
        renderTop();
        render();
        return;
      }
      if (shapePreview.length) {
        const c: RGBA = color;
        for (const [x, y] of shapePreview) plot(x, y, c);
        shapePreview = [];
      }
      changed();
    },
    cancel() {
      if (!active) return;
      active = false;
      shapePreview = [];
      if (tool !== 'hand' && tool !== 'picker' && !(tool === 'select' && !floating)) { const s = history.pop(); if (s) restore(s); }
      render();
    },
    hover(x, y) { updateInfo(P(x), P(y)); },
  };
  view.setTool(handler);

  function setTool(t: ToolId) {
    if (t !== 'select') commitFloating();
    tool = t;
    view.panMode = t === 'hand';
    renderTop();
  }

  function setColor(c: RGBA, rerender = true) {
    color = c;
    if (rerender) { renderBottom(); if (side === 'palette') renderSide(); }
  }

  /* ----------------------------------------------------------- actions */
  function undo() { commitFloating(false); const s = history.undo(cloneDoc(doc)); if (s) restore(s); }
  function redo() { const s = history.redo(cloneDoc(doc)); if (s) restore(s); }

  function flip(axis: 'x' | 'y') {
    snapshot();
    const flipBuf = (data: Uint8ClampedArray, w: number, hh: number) => {
      const out = new Uint8ClampedArray(data.length);
      for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) {
        const tx = axis === 'x' ? w - 1 - x : x, ty = axis === 'y' ? hh - 1 - y : y;
        out.set(data.subarray((y * w + x) * 4, (y * w + x) * 4 + 4), (ty * w + tx) * 4);
      }
      return out;
    };
    if (selection && !floating) liftSelection();
    if (floating) floating.data = flipBuf(floating.data, floating.w, floating.h);
    else doc.frames[frame].cels[layer] = flipBuf(cur(), W(), H());
    changed();
  }

  function clearArea() {
    snapshot();
    if (floating) { floating = null; selection = null; }
    else if (selection) { const s = selection; for (let y = s.y; y < s.y + s.h; y++) for (let x = s.x; x < s.x + s.w; x++) setPx(cur(), x, y, [0, 0, 0, 0]); }
    else doc.frames[frame].cels[layer] = blankCel(W(), H());
    changed(); renderTop();
  }

  async function resizeCanvas() {
    const v = await ctx.notify.prompt('Novo tamanho (L×A), ex.: 64x64', `${W()}x${H()}`);
    const m = v && /^(\d+)\s*[x×*,]\s*(\d+)$/.exec(v.trim());
    if (!m) return;
    const w = clamp(+m[1], 1, 1024), hh = clamp(+m[2], 1, 1024);
    const anchor = await ctx.notify.pick<[number, number]>('Âncora', [
      { label: 'Centro', value: [0.5, 0.5] }, { label: 'Canto superior esquerdo', value: [0, 0] }, { label: 'Base (centro inferior)', value: [0.5, 1] },
    ]);
    if (!anchor) return;
    commitFloating(false);
    snapshot();
    resizeDoc(doc, w, hh, anchor[0], anchor[1]);
    selection = null;
    view.fit(w, hh, 24);
    changed();
  }

  async function exportPng() {
    commitFloating(false);
    const strip = flattenStrip(doc);
    const png = await canvasToPng(strip);
    const target = isPng ? file.replace(/\.png$/i, '-export.png') : sibling(file, stem(file) + '.png');
    if (!(await writeChecked(ctx, target, png))) return;
    if (doc.frames.length > 1) {
      // frames become an atlas, ready for the animation editor
      const atlasRel = sibling(file, stem(file) + '.atlas.json');
      // only overwrite an atlas that was generated from this image
      const prev = await readText(ctx, atlasRel).then((t) => JSON.parse(t) as { image?: string }, () => null);
      if (prev && prev.image !== target && !(await ctx.notify.confirm(`Substituir ${atlasRel}?`, 'Substituir'))) return;
      const atlas = {
        format: 'gameide-atlas', version: 1, image: target, mode: 'slice', padding: 0,
        grid: { cellW: W(), cellH: H(), margin: 0, spacing: 0 },
        frames: doc.frames.map((_f, i) => ({ name: `${stem(file)}_${i}`, x: i * W(), y: 0, w: W(), h: H() })),
      };
      await writeFile(ctx, atlasRel, JSON.stringify(atlas, null, 2));
      ctx.notify.info(`Exportado ${target} + ${baseOf(atlasRel)} (${doc.frames.length} frames)`, { label: 'Abrir atlas', run: () => void ctx.workbench.openFile(atlasRel) });
    } else ctx.notify.info(`Exportado ${target}`);
  }

  async function saveAsPixelJson() {
    commitFloating(false);
    const target = file.replace(/\.png$/i, '.pixel.json');
    if (!(await writeChecked(ctx, target, serialize(doc)))) return;
    ctx.notify.info(`Salvo ${target}`, { label: 'Abrir', run: () => void ctx.workbench.openFile(target) });
  }

  async function importImage() {
    const rel = await pickProjectFile(ctx, 'Importar imagem na camada atual', (f) => /\.(png|jpe?g|gif|webp|bmp)$/i.test(f), 'image/*');
    if (!rel) return;
    const src = await fromImageBytes(await readBytes(ctx, rel));
    snapshot();
    const tmp = newDoc(W(), H());
    const sc = celToCanvas(src.frames[0].cels[0], src.width, src.height);
    const c = newCanvas(W(), H());
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(sc, 0, 0);
    tmp.frames[0].cels[0] = g.getImageData(0, 0, W(), H()).data;
    doc.frames[frame].cels[layer] = tmp.frames[0].cels[0];
    changed();
  }

  async function moreMenu() {
    const items: { label: string; detail?: string; value: () => unknown }[] = [
      { label: 'Exportar PNG', detail: doc.frames.length > 1 ? 'frames em tira horizontal + .atlas.json' : 'imagem achatada', value: exportPng },
      { label: 'Baixar PNG no dispositivo', value: async () => download(stem(file) + '.png', await canvasToPng(flattenStrip(doc)), 'image/png') },
      { label: 'Redimensionar tela…', detail: `${W()}×${H()}`, value: resizeCanvas },
      { label: 'Espelhar horizontalmente', detail: selection ? 'seleção' : 'camada atual', value: () => flip('x') },
      { label: 'Espelhar verticalmente', detail: selection ? 'seleção' : 'camada atual', value: () => flip('y') },
      { label: selection ? 'Apagar seleção' : 'Limpar camada', value: clearArea },
      { label: 'Importar imagem na camada', value: importImage },
      { label: fillShapes ? 'Formas: contorno' : 'Formas: preenchidas', value: () => { fillShapes = !fillShapes; } },
    ];
    if (isPng) items.push({ label: 'Salvar como .pixel.json (camadas e frames)', value: saveAsPixelJson });
    const run = await ctx.notify.pick('Pixel art', items);
    await run?.();
  }

  /* -------------------------------------------------------------- bars */
  function renderTop() {
    fill(toolBar,
      ...TOOLS.map((t) => btn(t.label, t.title, () => setTool(t.id), tool === t.id ? 'on' : '')),
      sep(),
      btn('mirrorx', 'Simetria X', () => { mirrorX = !mirrorX; renderTop(); render(); }, mirrorX ? 'on' : ''),
      btn('mirrory', 'Simetria Y', () => { mirrorY = !mirrorY; renderTop(); render(); }, mirrorY ? 'on' : ''),
      btn('hash', 'Grade', () => { grid = !grid; renderTop(); render(); }, grid ? 'on' : ''),
      sep(),
      (selection || floating) && btn('close', 'Desmarcar seleção', () => { commitFloating(); selection = null; renderTop(); render(); }),
      btn('undo', 'Desfazer', undo),
      btn('redo', 'Refazer', redo),
      btn('more', 'Mais ações', () => void moreMenu()),
    );
  }

  function renderBottom() {
    const sw = h('span', { class: 'ak-swatch-ico', style: { background: rgbaToHex(color) } });
    const brushEl = h('span', { class: 'ak-title' }, `${brush}px`);
    fill(bottomBar,
      btn(sw, 'Cor e paleta', () => toggleSide('palette'), side === 'palette' ? 'on' : ''),
      btn(h('small', null, 'Camadas'), 'Camadas', () => toggleSide('layers'), side === 'layers' ? 'on' : ''),
      btn(h('small', null, `Frames ${frame + 1}/${doc.frames.length}`), 'Frames e animação', () => toggleSide('frames'), side === 'frames' ? 'on' : ''),
      sep(),
      btn('minus', 'Pincel menor', () => { brush = Math.max(1, brush - 1); renderBottom(); }),
      brushEl,
      btn('plus', 'Pincel maior', () => { brush = Math.min(16, brush + 1); renderBottom(); }),
      sep(),
      btn('zoomout', 'Diminuir zoom', () => view.zoomBy(1 / 1.5)),
      btn('zoomin', 'Aumentar zoom', () => view.zoomBy(1.5)),
      btn('fullscreen', 'Ajustar à tela', () => view.fit(W(), H(), 24)),
      status,
    );
  }

  function toggleSide(s: SideId) { side = side === s ? null : s; renderSide(); renderBottom(); }

  function renderSide() {
    sidePanel.hidden = !side;
    if (!side) { fill(sidePanel); return; }
    if (side === 'palette') fill(sidePanel, paletteSection());
    if (side === 'layers') fill(sidePanel, layersSection());
    if (side === 'frames') fill(sidePanel, framesSection());
  }

  function paletteSection(): HTMLElement {
    const picker = h('input', { type: 'color', value: rgbaToHex(color, false).slice(0, 7), style: { width: '48px', height: '36px' } }) as HTMLInputElement;
    picker.addEventListener('input', () => { color = [...hexToRgba(picker.value).slice(0, 3), color[3]] as RGBA; renderBottom(); });
    const alpha = numField('Opacidade', () => color[3], (v) => { color = [color[0], color[1], color[2], v]; renderBottom(); }, { min: 0, max: 255 });
    const hex = rgbaToHex(color, false);
    const sw = doc.palette.map((c) => {
      const s = h('div', { class: 'ak-swatch' + (c.toLowerCase() === hex.toLowerCase() ? ' on' : ''), style: { background: c }, title: c, onclick: () => setColor([...hexToRgba(c).slice(0, 3), 255] as RGBA) });
      onLongPress(s, async () => {
        if (await ctx.notify.confirm(`Remover ${c} da paleta?`, 'Remover')) { doc.palette = doc.palette.filter((x) => x !== c); changed(); renderSide(); }
      });
      return s;
    });
    const sec = section('Paleta',
      h('div', { class: 'ak-row', style: { marginBottom: '8px' } }, picker,
        smallBtn('plus', 'Adicionar', () => { if (!doc.palette.includes(hex)) { doc.palette.push(hex); changed(); renderSide(); } }),
        smallBtn('upload', 'Importar .hex/.gpl', () => void importPalette()),
        smallBtn('download', 'Exportar', () => void exportPalette())),
      alpha,
      h('div', { class: 'ak-swatches' }, ...sw),
      h('p', { class: 'muted', style: { fontSize: '12px', margin: '6px 0 0' } }, 'Toque para escolher · segure para remover'));
    return sec;
  }

  async function importPalette() {
    const src = await ctx.notify.pick('Importar paleta', [{ label: 'Do dispositivo', value: 'device' }, { label: 'Do projeto', value: 'project' }]);
    let name = '', text = '';
    if (src === 'device') {
      const [f] = await pickDeviceFiles('.hex,.gpl,.txt');
      if (!f) return;
      name = f.name; text = await f.text();
    } else if (src === 'project') {
      const rel = await pickProjectFile(ctx, 'Arquivo de paleta', (f) => /\.(hex|gpl)$/i.test(f));
      if (!rel) return;
      name = rel; text = await readText(ctx, rel);
    } else return;
    const colors = parsePalette(name, text);
    if (!colors.length) { ctx.notify.warn('Nenhuma cor encontrada'); return; }
    const mode = await ctx.notify.pick(`${colors.length} cores`, [{ label: 'Substituir paleta', value: 'replace' }, { label: 'Adicionar à paleta', value: 'add' }]);
    if (!mode) return;
    doc.palette = mode === 'replace' ? colors : [...new Set([...doc.palette, ...colors])];
    changed(); renderSide();
  }

  async function exportPalette() {
    const fmt = await ctx.notify.pick('Formato', [{ label: '.gpl (GIMP/Aseprite)', value: 'gpl' }, { label: '.hex (lista de cores)', value: 'hex' }]);
    if (!fmt) return;
    const rel = sibling(file, `${stem(file)}.${fmt}`);
    const text = fmt === 'gpl' ? paletteToGpl(stem(file), doc.palette) : doc.palette.map((c) => c.slice(1, 7)).join('\n') + '\n';
    if (await writeChecked(ctx, rel, text)) ctx.notify.info(`Paleta salva em ${rel}`);
  }

  function layersSection(): HTMLElement {
    const items = doc.layers.map((l, i) => ({ l, i })).reverse().map(({ l, i }) => {
      const row = h('div', { class: 'ak-item' + (i === layer ? ' on' : ''), onclick: () => { commitFloating(); layer = i; renderSide(); updateInfo(); } },
        iconBtn('eye', l.visible ? 'Ocultar' : 'Mostrar', (e) => { e.stopPropagation(); l.visible = !l.visible; changed(); renderSide(); }, l.visible ? '' : 'ak-dim'),
        h('span', { class: 'grow' }, l.name),
        iconBtn('pencil', 'Renomear', async (e) => { e.stopPropagation(); const n = await ctx.notify.prompt('Nome da camada', l.name); if (n) { l.name = n; changed(); renderSide(); } }));
      return row;
    });
    const L = doc.layers[layer];
    return section('Camadas',
      h('div', { class: 'ak-row', style: { marginBottom: '6px' } },
        smallBtn('plus', 'Nova', () => addLayer(false)),
        smallBtn('copy', 'Duplicar', () => addLayer(true)),
        smallBtn('up', '', () => moveLayer(1), { title: 'Subir camada' }),
        smallBtn('down', '', () => moveLayer(-1), { title: 'Descer camada' }),
        smallBtn('layers', 'Mesclar abaixo', mergeDown, { disabled: layer === 0 }),
        smallBtn('trash', 'Excluir', () => void deleteLayer(), { disabled: doc.layers.length < 2 })),
      L && numField('Opacidade', () => Math.round(L.opacity * 100), (v) => { L.opacity = v / 100; changed(); }, { min: 0, max: 100 }),
      h('div', { class: 'ak-list' }, ...items));
  }

  function addLayer(dup: boolean) {
    commitFloating(false); snapshot();
    const src = doc.layers[layer];
    doc.layers.splice(layer + 1, 0, { name: dup ? src.name + ' cópia' : `Camada ${doc.layers.length + 1}`, visible: true, opacity: dup ? src.opacity : 1 });
    for (const f of doc.frames) f.cels.splice(layer + 1, 0, dup ? new Uint8ClampedArray(f.cels[layer]) : blankCel(W(), H()));
    layer++;
    changed(); renderSide();
  }
  function moveLayer(dir: number) {
    const j = layer + dir;
    if (j < 0 || j >= doc.layers.length) return;
    commitFloating(false); snapshot();
    [doc.layers[layer], doc.layers[j]] = [doc.layers[j], doc.layers[layer]];
    for (const f of doc.frames) [f.cels[layer], f.cels[j]] = [f.cels[j], f.cels[layer]];
    layer = j; changed(); renderSide();
  }
  function mergeDown() {
    if (layer === 0) return;
    commitFloating(false); snapshot();
    const top = doc.layers[layer];
    for (const f of doc.frames) {
      const c = celToCanvas(f.cels[layer - 1], W(), H());
      const g = c.getContext('2d', { willReadFrequently: true })!;
      g.globalAlpha = top.visible ? top.opacity : 0;
      g.drawImage(celToCanvas(f.cels[layer], W(), H()), 0, 0);
      f.cels[layer - 1] = g.getImageData(0, 0, W(), H()).data;
      f.cels.splice(layer, 1);
    }
    doc.layers.splice(layer, 1);
    layer--; changed(); renderSide();
  }
  async function deleteLayer() {
    if (doc.layers.length < 2) return;
    if (!(await ctx.notify.confirm(`Excluir camada "${doc.layers[layer].name}"?`, 'Excluir'))) return;
    commitFloating(false); snapshot();
    doc.layers.splice(layer, 1);
    for (const f of doc.frames) f.cels.splice(layer, 1);
    layer = Math.max(0, layer - 1); changed(); renderSide();
  }

  function framesSection(): HTMLElement {
    const thumbSize = 56;
    const thumbs = doc.frames.map((_f, i) => {
      const s = Math.min(thumbSize / W(), thumbSize / H());
      const c = newCanvas(Math.max(1, Math.round(W() * s)), Math.max(1, Math.round(H() * s)));
      const g = c.getContext('2d')!;
      g.imageSmoothingEnabled = false;
      const tmp = newCanvas(W(), H());
      drawFrame(tmp.getContext('2d')!, doc, i, 0, 0, layerCanvas);
      g.drawImage(tmp, 0, 0, c.width, c.height);
      return h('div', { class: 'ak-thumb' + (i === frame ? ' on' : ''), style: { width: thumbSize + 8 + 'px', height: thumbSize + 8 + 'px' }, onclick: () => goFrame(i) }, c, h('small', null, String(i + 1)));
    });
    return section('Frames',
      h('div', { class: 'ak-row', style: { marginBottom: '6px' } },
        smallBtn('plus', 'Novo', () => addFrame(false)),
        smallBtn('copy', 'Duplicar', () => addFrame(true)),
        smallBtn('left', '', () => moveFrame(-1), { title: 'Mover frame para a esquerda' }),
        smallBtn('right', '', () => moveFrame(1), { title: 'Mover frame para a direita' }),
        smallBtn('trash', 'Excluir', () => void deleteFrame(), { disabled: doc.frames.length < 2 }),
        smallBtn('onion', 'Onion skin', () => { onion = !onion; renderSide(); render(); }, { primary: onion }),
        smallBtn(playing ? 'stop' : 'play', playing ? 'Parar' : 'Tocar', togglePlay, { primary: !!playing })),
      numField('FPS', () => doc.fps, (v) => { doc.fps = v; for (const f of doc.frames) f.duration = Math.round(1000 / v); saver.touch(); }, { min: 1, max: 60 }),
      h('div', { class: 'ak-thumbs' }, ...thumbs));
  }

  function goFrame(i: number) { commitFloating(); frame = clamp(i, 0, doc.frames.length - 1); renderSide(); renderBottom(); render(); updateInfo(); }
  function addFrame(dup: boolean) {
    commitFloating(false); snapshot();
    const src = doc.frames[frame];
    doc.frames.splice(frame + 1, 0, { duration: src.duration, cels: src.cels.map((c) => (dup ? new Uint8ClampedArray(c) : blankCel(W(), H()))) });
    frame++; changed(); renderSide(); renderBottom();
  }
  function moveFrame(dir: number) {
    const j = frame + dir;
    if (j < 0 || j >= doc.frames.length) return;
    commitFloating(false); snapshot();
    [doc.frames[frame], doc.frames[j]] = [doc.frames[j], doc.frames[frame]];
    frame = j; changed(); renderSide(); renderBottom();
  }
  async function deleteFrame() {
    if (doc.frames.length < 2 || !(await ctx.notify.confirm(`Excluir frame ${frame + 1}?`, 'Excluir'))) return;
    commitFloating(false); snapshot();
    doc.frames.splice(frame, 1);
    frame = Math.min(frame, doc.frames.length - 1); changed(); renderSide(); renderBottom();
  }
  function togglePlay() {
    if (playing) { clearInterval(playing); playing = 0; renderSide(); render(); return; }
    commitFloating();
    playing = window.setInterval(() => { frame = (frame + 1) % doc.frames.length; render(); updateInfo(); }, 1000 / Math.max(1, doc.fps));
    renderSide();
  }
  disposables.push({ dispose: () => clearInterval(playing) });

  /* ----------------------------------------------------------- keyboard */
  root.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); redo(); return; }
    const map: Record<string, ToolId> = { b: 'pencil', e: 'eraser', g: 'bucket', i: 'picker', l: 'line', r: 'rect', c: 'circle', m: 'select', h: 'hand' };
    if (map[k] && !e.ctrlKey && !e.metaKey) setTool(map[k]);
    if (k === 'delete' || k === 'backspace') clearArea();
  });
  stage.addEventListener('pointerdown', () => root.focus({ preventScroll: true }));

  // marching ants while a selection exists
  const ants = window.setInterval(() => { if (selection || floating) render(); }, 120);
  disposables.push({ dispose: () => clearInterval(ants) });

  /* --------------------------------------------------------------- load */
  renderTop(); renderBottom(); renderSide();
  (async () => {
    try {
      if (isPng) {
        const bytes = await readBytes(ctx, file);
        doc = bytes.length ? await fromImageBytes(bytes) : newDoc();
      } else {
        const text = await readText(ctx, file);
        doc = text.trim() ? await deserialize(text) : newDoc();
      }
      loaded = true;
      view.fit(W(), H(), 24);
      renderBottom(); renderSide(); render(); updateInfo();
    } catch (e: any) {
      fill(stage, h('div', { class: 'ak-empty' }, h('b', null, 'Não foi possível abrir'), h('span', { class: 'ak-err' }, String(e?.message ?? e)),
        h('button', { class: 'btn', onclick: () => { ctx.workbench.closeFile(file); void ctx.workbench.openFile(file, { asText: true }); } }, 'Abrir como texto')));
    }
  })();

  return {
    dispose() {
      void saver.close();
      for (const d of disposables) d.dispose();
      root.remove();
    },
  };
}
