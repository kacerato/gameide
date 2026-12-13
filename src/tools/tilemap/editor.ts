import type { Disposable, ExtensionContext } from '../../core/types';
import { fill, h, icon, onLongPress } from '../../ui/dom';
import { exported } from '../asset-kit/codegen';
import { History } from '../asset-kit/history';
import { AutoSaver, IMAGE_RE, baseOf, download, loadImage, pickProjectFile, readJSON, readText, sibling, stem, writeChecked, writeFile } from '../asset-kit/io';
import { btn, colorField, iconBtn, injectStyles, intField, numField, section, sep, smallBtn, textField, token } from '../asset-kit/ui';
import { CanvasView, drawGrid, type ToolHandler } from '../asset-kit/view';
import { assignRule, blobFor, names, retile, retileAll, neighbors, terrainIndex, terrains, type Terrain, valid } from './autotile';
import { terrainKit, terrainSample } from './terrain-kit';
import { configureRules, tileSwatch } from './terrain-rules';
import './terrain.css';
import {
  computeTilesetGrid, fromTiled, newTilemap, normalizeTilemap, relayoutTilesets, resizeMap, tileRect, tilesetFor, toLoveModule, toSolarModule, toTiled, toTiledLua, toTmx,
  type MapObject, type ObjectLayer, type PropValue, type TileLayer, type TilemapFile, type Tileset,
} from './model';

type ToolId = 'brush' | 'terrain' | 'eraser' | 'bucket' | 'rect' | 'picker' | 'object' | 'hand';
type Side = 'tiles' | 'terrain' | 'layers' | 'object' | 'map' | null;
interface Stamp { w: number; h: number; gids: number[] }

export function openTilemapEditor(el: HTMLElement, file: string, ctx: ExtensionContext): Disposable {
  injectStyles();
  let map: TilemapFile = newTilemap();
  let layerIdx = 0;
  let tool: ToolId = 'brush';
  let stamp: Stamp = { w: 1, h: 1, gids: [1] };
  let tsIdx = 0;
  let terrain: Terrain = 'grass';
  let families = terrainIndex(map);
  let busy = false;
  let side: Side = 'tiles';
  let grid = true;
  let snap = true;
  let selObj: MapObject | null = null;
  let loaded = false;
  let paletteArea = false;
  const images = new Map<string, ImageBitmap>();
  const history = new History<string>(60);
  const saver = new AutoSaver(async () => { if (loaded) await writeFile(ctx, file, JSON.stringify(map)); }, 700, (e) => ctx.notify.error(`Erro ao salvar: ${String(e)}`));

  const root = h('div', { class: 'ak-root' });
  const topBar = h('div', { class: 'ak-bar' });
  const stage = h('div', { class: 'ak-stage' });
  const info = h('div', { class: 'ak-info' });
  const sidePanel = h('div', { class: 'ak-side' });
  const tabs = h('div', { class: 'ak-bar bottom' });
  stage.append(info);
  root.append(topBar, stage, sidePanel, tabs);
  el.append(root);

  const layer = () => map.layers[layerIdx];
  const TW = () => map.tileWidth, TH = () => map.tileHeight;
  const view = new CanvasView(stage, { draw, maxScale: 16, onViewChange: () => updateInfo() });

  /* ------------------------------------------------------------ render */
  let hoverCell: { x: number; y: number } | null = null;
  let rectPreview: { x0: number; y0: number; x1: number; y1: number } | null = null;
  let objPreview: { x: number; y: number; w: number; h: number } | null = null;

  function drawTile(g: CanvasRenderingContext2D, gid: number, dx: number, dy: number) {
    const ts = tilesetFor(map, gid);
    if (!ts) return;
    const img = images.get(ts.image);
    if (!img) return;
    const r = tileRect(ts, gid - ts.firstGid);
    g.drawImage(img, r.x, r.y, r.w, r.h, dx, dy + TH() - r.h, r.w, r.h);
  }

  function draw(g: CanvasRenderingContext2D, v: CanvasView) {
    const textC = token('--text'), accentC = token('--fw'), lineC = token('--line'), errC = token('--err');
    const W = map.width * TW(), H = map.height * TH();
    g.fillStyle = map.background || token('--panel');
    g.fillRect(0, 0, W, H);
    // visible cell range (culling)
    const x0 = Math.max(0, Math.floor(-v.ox / v.scale / TW())), y0 = Math.max(0, Math.floor(-v.oy / v.scale / TH()));
    const x1 = Math.min(map.width, Math.ceil((v.cssW - v.ox) / v.scale / TW()) + 1), y1 = Math.min(map.height, Math.ceil((v.cssH - v.oy) / v.scale / TH()) + 1);
    map.layers.forEach((l, li) => {
      if (!l.visible) return;
      g.globalAlpha = l.opacity * (li !== layerIdx && layer()?.type === 'tile' && (layer() as TileLayer).collision ? 0.6 : 1);
      if (l.type === 'tile') {
        if (l.collision) {
          g.fillStyle = errC;
          for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (l.data[y * map.width + x]) g.fillRect(x * TW(), y * TH(), TW(), TH());
        } else {
          for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const gid = l.data[y * map.width + x]; if (gid) drawTile(g, gid, x * TW(), y * TH()); }
        }
      } else {
        g.globalAlpha = l.opacity;
        for (const o of l.objects) {
          g.fillStyle = l.color + '33'; g.fillRect(o.x, o.y, o.width || TW() / 2, o.height || TH() / 2);
          g.strokeStyle = o === selObj ? textC : l.color; g.lineWidth = (o === selObj ? 2 : 1) / v.scale;
          g.strokeRect(o.x, o.y, o.width || TW() / 2, o.height || TH() / 2);
        }
      }
    });
    g.globalAlpha = 1;
    if (grid) {
      g.globalAlpha = document.documentElement.dataset.theme === 'light' ? .27 : .72;
      drawGrid(g, v, W, H, TW(), TH(), lineC);
      g.globalAlpha = 1;
    }
    v.worldTransform();
    // object labels
    for (const l of map.layers) if (l.type === 'object' && l.visible) for (const o of l.objects) if (o.name || o.type) {
      v.screenTransform();
      g.font = '11px ' + token('--ui', 'system-ui'); g.fillStyle = textC;
      g.fillText(o.name || o.type, v.ox + o.x * v.scale + 3, v.oy + o.y * v.scale + 12);
      v.worldTransform();
    }
    // previews
    const L = layer();
    if (hoverCell && L?.type === 'tile' && (tool === 'brush')) {
      g.globalAlpha = 0.6;
      stampCells(hoverCell.x, hoverCell.y, (x, y, gid) => { if (L.collision) { g.fillStyle = errC; g.fillRect(x * TW(), y * TH(), TW(), TH()); } else drawTile(g, gid, x * TW(), y * TH()); });
      g.globalAlpha = 1;
    }
    if (rectPreview) {
      const ax = Math.min(rectPreview.x0, rectPreview.x1), ay = Math.min(rectPreview.y0, rectPreview.y1);
      g.strokeStyle = accentC; g.lineWidth = 2 / v.scale;
      g.strokeRect(ax * TW(), ay * TH(), (Math.abs(rectPreview.x1 - rectPreview.x0) + 1) * TW(), (Math.abs(rectPreview.y1 - rectPreview.y0) + 1) * TH());
    }
    if (objPreview) { g.strokeStyle = textC; g.setLineDash([4 / v.scale, 3 / v.scale]); g.lineWidth = 1 / v.scale; g.strokeRect(objPreview.x, objPreview.y, objPreview.w, objPreview.h); g.setLineDash([]); }
    v.screenTransform();
    g.strokeStyle = token('--line-strong'); g.lineWidth = 1;
    g.strokeRect(Math.round(v.ox) - 0.5, Math.round(v.oy) - 0.5, W * v.scale + 1, H * v.scale + 1);
  }

  function updateInfo() {
    const c = hoverCell ? `${hoverCell.x},${hoverCell.y} · ` : '';
    info.textContent = `${c}${map.width}×${map.height} · ${layer()?.name ?? ''} · ${Math.round(view.scale * 100)}%`;
  }

  /* ----------------------------------------------------------- editing */
  function snapshot() { history.push(JSON.stringify(map)); }
  function changed() { saver.touch(); view.render(); updateInfo(); }
  function restore(s: string) {
    map = normalizeTilemap(JSON.parse(s));
    layerIdx = Math.min(layerIdx, map.layers.length - 1);
    tsIdx = Math.max(0, Math.min(tsIdx, map.tilesets.length - 1));
    selObj = null;
    changed(); renderSide();
    void ensureImages().then(renderSide);
  }
  function undo() { const s = history.undo(JSON.stringify(map)); if (s) restore(s); }
  function redo() { const s = history.redo(JSON.stringify(map)); if (s) restore(s); }

  function stampCells(cx: number, cy: number, f: (x: number, y: number, gid: number) => void) {
    for (let y = 0; y < stamp.h; y++) for (let x = 0; x < stamp.w; x++) {
      const tx = cx + x, ty = cy + y;
      if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) continue;
      f(tx, ty, stamp.gids[y * stamp.w + x]);
    }
  }

  function paint(cx: number, cy: number, erase: boolean) {
    const L = layer();
    if (L?.type !== 'tile') return;
    const put = (x: number, y: number, gid: number) => {
      if (x < 0 || y < 0 || x >= map.width || y >= map.height) return;
      L.data[y * map.width + x] = gid;
      if (L.collision || !families.size) return;
      retile(map, L, families, x, y);
      for (const step of neighbors) retile(map, L, families, x + step.dx, y + step.dy);
    };
    if (erase) put(cx, cy, 0);
    else if (tool === 'terrain') {
      const ts = map.tilesets[tsIdx];
      const rule = ts?.terrainRules?.[terrain];
      if (ts && valid(rule, ts)) put(cx, cy, ts.firstGid + rule[0]);
    } else stampCells(cx, cy, (x, y, gid) => put(x, y, L.collision ? 1 : gid));
  }

  function bucket(cx: number, cy: number) {
    const L = layer();
    if (L?.type !== 'tile' || cx < 0 || cy < 0 || cx >= map.width || cy >= map.height) return;
    const target = L.data[cy * map.width + cx];
    const val = (x: number, y: number) => (L.collision ? 1 : stamp.gids[((y - cy) % stamp.h + stamp.h) % stamp.h * stamp.w + ((x - cx) % stamp.w + stamp.w) % stamp.w]);
    if (stamp.w === 1 && stamp.h === 1 && target === val(cx, cy)) return;
    const seen = new Uint8Array(map.width * map.height);
    const st = [cx, cy];
    while (st.length) {
      const y = st.pop()!, x = st.pop()!;
      if (x < 0 || y < 0 || x >= map.width || y >= map.height) continue;
      const k = y * map.width + x;
      if (seen[k] || L.data[k] !== target) continue;
      seen[k] = 1;
      L.data[k] = val(x, y);
      st.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1);
    }
    retileAll(map);
  }

  function fillRect(x0: number, y0: number, x1: number, y1: number) {
    const L = layer();
    if (L?.type !== 'tile') return;
    const ax = Math.max(0, Math.min(x0, x1)), ay = Math.max(0, Math.min(y0, y1)), bx = Math.min(map.width - 1, Math.max(x0, x1)), by = Math.min(map.height - 1, Math.max(y0, y1));
    for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) L.data[y * map.width + x] = L.collision ? 1 : stamp.gids[((y - ay) % stamp.h) * stamp.w + ((x - ax) % stamp.w)];
    retileAll(map);
  }

  const cell = (x: number, y: number) => ({ x: Math.floor(x / TW()), y: Math.floor(y / TH()) });
  const snapV = (v: number, s: number) => (snap ? Math.round(v / s) * s : Math.round(v));
  let active = false, last = { x: -1, y: -1 }, start = { x: 0, y: 0 }, wStart = { x: 0, y: 0 };
  let dragObj: { o: MapObject; dx: number; dy: number; before: string } | null = null;

  const handler: ToolHandler = {
    down(x, y) {
      const c = cell(x, y);
      active = true; last = c; start = c; wStart = { x, y };
      const L = layer();
      if (tool === 'hand') return;
      if (tool === 'terrain') {
        const ts = map.tilesets[tsIdx];
        if (L?.type !== 'tile' || L.collision || !L.visible) {
          active = false; ctx.notify.warn('Selecione uma camada de tiles visível para pintar terreno.'); return;
        }
        if (!ts || !images.has(ts.image) || !valid(ts.terrainRules?.[terrain], ts)) {
          active = false; setSide('terrain'); ctx.notify.warn('Adicione um conjunto ou configure as regras do terreno.'); return;
        }
      }
      if (tool === 'object' || L?.type === 'object') {
        if (L?.type !== 'object') { ctx.notify.warn('Selecione uma camada de objetos'); active = false; return; }
        const hit = [...L.objects].reverse().find((o) => x >= o.x && y >= o.y && x <= o.x + (o.width || TW() / 2) && y <= o.y + (o.height || TH() / 2));
        selObj = hit ?? null;
        if (hit) dragObj = { o: hit, dx: x - hit.x, dy: y - hit.y, before: JSON.stringify(map) };
        else objPreview = { x: snapV(x, TW()), y: snapV(y, TH()), w: 0, h: 0 };
        if (side === 'object') renderSide();
        view.render();
        return;
      }
      if (L?.type !== 'tile') return;
      if (tool === 'picker') { pick(c.x, c.y); active = false; return; }
      families = terrainIndex(map);
      snapshot();
      if (tool === 'brush' || tool === 'terrain' || tool === 'eraser') { paint(c.x, c.y, tool === 'eraser'); view.render(); }
      else if (tool === 'bucket') { bucket(c.x, c.y); changed(); active = false; }
      else if (tool === 'rect') { rectPreview = { x0: c.x, y0: c.y, x1: c.x, y1: c.y }; view.render(); }
    },
    move(x, y) {
      const c = cell(x, y);
      hoverCell = c;
      if (!active) return;
      if (dragObj) { dragObj.o.x = snapV(x - dragObj.dx, TW() / 2); dragObj.o.y = snapV(y - dragObj.dy, TH() / 2); view.render(); return; }
      if (objPreview) {
        const x0 = snapV(Math.min(wStart.x, x), TW()), y0 = snapV(Math.min(wStart.y, y), TH());
        const x1 = snapV(Math.max(wStart.x, x), TW()), y1 = snapV(Math.max(wStart.y, y), TH());
        objPreview = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; view.render(); return;
      }
      if (c.x === last.x && c.y === last.y) return;
      if (tool === 'brush' || tool === 'terrain' || tool === 'eraser') {
        // interpolate cells for fast strokes
        const n = Math.max(Math.abs(c.x - last.x), Math.abs(c.y - last.y));
        for (let i = 1; i <= n; i++) paint(Math.round(last.x + (c.x - last.x) * i / n), Math.round(last.y + (c.y - last.y) * i / n), tool === 'eraser');
        view.render();
      } else if (tool === 'rect' && rectPreview) { rectPreview.x1 = c.x; rectPreview.y1 = c.y; view.render(); }
      last = c;
      updateInfo();
    },
    up() {
      if (!active) return;
      active = false;
      if (dragObj) {
        if (JSON.stringify(map) !== dragObj.before) { history.push(dragObj.before); changed(); }
        dragObj = null; if (side === 'object') renderSide(); return;
      }
      if (objPreview) {
        const L = layer() as ObjectLayer;
        snapshot();
        const o: MapObject = { id: map.nextObjectId++, name: '', type: '', x: objPreview.x, y: objPreview.y, width: objPreview.w, height: objPreview.h, properties: {} };
        L.objects.push(o); selObj = o; objPreview = null;
        changed(); setSide('object');
        return;
      }
      if (rectPreview) { fillRect(rectPreview.x0, rectPreview.y0, rectPreview.x1, rectPreview.y1); rectPreview = null; }
      if (tool !== 'hand' && tool !== 'picker') changed();
    },
    cancel() {
      if (!active) return;
      active = false; rectPreview = null; objPreview = null;
      if (dragObj) { restore(dragObj.before); dragObj = null; return; }
      if (tool === 'brush' || tool === 'terrain' || tool === 'eraser' || tool === 'rect') { const s = history.pop(); if (s) restore(s); }
      view.render();
    },
    hover(x, y) { hoverCell = cell(x, y); view.render(); updateInfo(); },
  };
  view.setTool(handler);

  function pick(cx: number, cy: number) {
    for (let i = map.layers.length - 1; i >= 0; i--) {
      const l = map.layers[i];
      if (l.type !== 'tile' || l.collision || !l.visible) continue;
      const g = l.data[cy * map.width + cx];
      if (g) { stamp = { w: 1, h: 1, gids: [g] }; tsIdx = Math.max(0, map.tilesets.indexOf(tilesetFor(map, g)!)); setTool('brush'); renderSide(); return; }
    }
  }

  function setTool(t: ToolId) {
    tool = t; view.panMode = t === 'hand'; renderTop();
    if (side === 'terrain') renderSide();
  }

  /* ------------------------------------------------------------ images */
  async function ensureImages() {
    for (const ts of map.tilesets) {
      if (images.has(ts.image)) continue;
      try { images.set(ts.image, await loadImage(ctx, ts.image)); } catch { ctx.notify.warn(`Imagem do tileset não encontrada: ${ts.image}`); }
    }
    view.render();
  }

  /* ------------------------------------------------------------ tilesets */
  async function addTileset() {
    const rel = await pickProjectFile(ctx, 'Imagem do tileset', (f) => IMAGE_RE.test(f), 'image/*');
    if (!rel) return;
    const img = await loadImage(ctx, rel);
    images.set(rel, img);
    const tw = TW(), th = TH();
    const base = { imageWidth: img.width, imageHeight: img.height, tileWidth: tw, tileHeight: th, margin: 0, spacing: 0 };
    const ts: Tileset = { name: stem(rel), image: rel, ...base, ...computeTilesetGrid(base), firstGid: 0 };
    snapshot();
    relayoutTilesets(map, [...map.tilesets, ts]);
    tsIdx = map.tilesets.length - 1;
    stamp = { w: 1, h: 1, gids: [ts.firstGid] };
    changed(); renderSide();
  }

  async function removeTileset(i: number) {
    if (!(await ctx.notify.confirm(`Remover tileset "${map.tilesets[i].name}"? Os tiles dele serão apagados do mapa.`, 'Remover'))) return;
    snapshot();
    relayoutTilesets(map, map.tilesets.filter((_t, j) => j !== i));
    tsIdx = 0; changed(); renderSide();
  }

  function updateTilesetGrid(ts: Tileset) {
    snapshot();
    const list = [...map.tilesets];
    Object.assign(ts, computeTilesetGrid(ts));
    relayoutTilesets(map, list);
    changed(); renderSide();
  }

  /* ----------------------------------------------------------- import/export */
  async function importTiled() {
    const rel = await pickProjectFile(ctx, 'Mapa do Tiled (.tmx, .tmj, .json)', (f) => /\.(tmx|tmj|json)$/i.test(f) && !/\.(tilemap|atlas|anim|particles|scene|pixel|sfx)\.json$/i.test(f) && !f.endsWith('gameide.json'), '.tmx,.tmj,.json,.tsx,.tsj');
    if (!rel) return;
    try {
      const m = await fromTiled(await readText(ctx, rel), rel, {
        readText: (r) => readText(ctx, r),
        imageSize: async (r) => { const im = await loadImage(ctx, r); images.set(r, im); return { w: im.width, h: im.height }; },
      });
      snapshot();
      map = m; layerIdx = 0; selObj = null; tsIdx = 0;
      await ensureImages();
      view.fit(map.width * TW(), map.height * TH());
      changed(); renderSide();
      ctx.notify.info(`Importado ${baseOf(rel)}: ${map.layers.length} camadas, ${map.tilesets.length} tilesets`);
    } catch (e: any) { ctx.notify.error(`Falha ao importar: ${e?.message ?? e}`); }
  }

  async function exportMenu() {
    const a = await ctx.notify.pick('Exportar mapa', [
      { label: 'LÖVE (sem bibliotecas)', detail: `${baseOf(exported.tilemapLove(file))}: map.draw(), map.solidAt(x, y)`, value: 'love' },
      { label: 'Solar2D (display groups)', detail: `${baseOf(exported.tilemapSolar(file))}: map.new(group)`, value: 'solar' },
      { label: 'Tiled JSON (.tmj)', detail: `${baseOf(exported.tilemapTiled(file))} para Solar2D, MonoGame e Tiled`, value: 'tmj' },
      { label: 'Tiled Lua (STI para LÖVE)', detail: baseOf(exported.tilemapLua(file)), value: 'lua' },
      { label: 'Tiled TMX (XML)', detail: `${stem(file)}.tmx`, value: 'tmx' },
      { label: 'Baixar .tmj no dispositivo', value: 'dl' },
    ]);
    if (!a) return;
    if (a === 'love') { const r = exported.tilemapLove(file); await writeFile(ctx, r, toLoveModule(map, file)); ctx.notify.info(`Exportado ${r}`); }
    if (a === 'solar') { const r = exported.tilemapSolar(file); await writeFile(ctx, r, toSolarModule(map, file)); ctx.notify.info(`Exportado ${r}`); }
    if (a === 'tmj') { const r = exported.tilemapTiled(file); await writeFile(ctx, r, JSON.stringify(toTiled(map, r), null, 1)); ctx.notify.info(`Exportado ${r}`); }
    if (a === 'lua') { const r = exported.tilemapLua(file); await writeFile(ctx, r, toTiledLua(map, r)); ctx.notify.info(`Exportado ${r}`); }
    if (a === 'tmx') { const r = sibling(file, stem(file) + '.tmx'); if (await writeChecked(ctx, r, toTmx(map, r))) ctx.notify.info(`Exportado ${r}`); }
    if (a === 'dl') download(stem(file) + '.tmj', JSON.stringify(toTiled(map, file), null, 1), 'application/json');
  }

  async function resize() {
    const v = await ctx.notify.prompt('Tamanho do mapa em tiles (L×A)', `${map.width}x${map.height}`);
    const m = v && /^(\d+)\s*[x×]\s*(\d+)$/.exec(v.trim());
    if (!m) return;
    snapshot();
    resizeMap(map, Math.max(1, Math.min(1000, +m[1])), Math.max(1, Math.min(1000, +m[2])));
    changed(); renderSide();
  }

  /* --------------------------------------------------------------- UI */
  function renderTop() {
    const t = (id: ToolId, label: string, title: string) => btn(label, title, () => setTool(id), tool === id ? 'on' : '');
    fill(topBar,
      t('brush', 'pencil', 'Pincel'),
      btn('terrain-brush', 'Pintar terreno', () => setSide('terrain'), tool === 'terrain' ? 'on' : ''),
      t('eraser', 'eraser', 'Borracha'), t('bucket', 'bucket', 'Balde'), t('rect', 'rect', 'Retângulo preenchido'), t('picker', 'picker', 'Conta-gotas'),
      t('object', 'select', 'Objetos (criar/mover)'), t('hand', 'hand', 'Mover a vista'),
      sep(),
      btn('hash', 'Grade', () => { grid = !grid; renderTop(); view.render(); }, grid ? 'on' : ''),
      btn('undo', 'Desfazer', undo), btn('redo', 'Refazer', redo),
      btn('fullscreen', 'Ajustar', () => view.fit(map.width * TW(), map.height * TH())),
      btn('more', 'Importar/exportar', async () => {
        const a = await ctx.notify.pick('Mapa', [{ label: 'Importar do Tiled (.tmx/.tmj)…', value: 'imp' }, { label: 'Exportar…', value: 'exp' }, { label: 'Redimensionar mapa…', value: 'size' }]);
        if (a === 'imp') await importTiled(); if (a === 'exp') await exportMenu(); if (a === 'size') await resize();
      }),
    );
  }

  function renderTabs() {
    const t = (id: Exclude<Side, null>, label: string) => btn(h('small', null, label), label, () => setSide(side === id ? null : id), side === id ? 'on' : '');
    fill(tabs, t('tiles', 'Tiles'), t('terrain', 'Terreno'), t('layers', 'Camadas'), t('object', 'Objeto'), t('map', 'Mapa'));
  }

  function setSide(s: Side) {
    side = s;
    if (s === 'terrain') setTool('terrain');
    else {
      if (s === 'tiles' && tool === 'terrain') setTool('brush');
      renderSide();
    }
  }

  function renderSide() {
    renderTabs();
    sidePanel.hidden = !side;
    if (side === 'tiles') fill(sidePanel, tilesSec());
    else if (side === 'terrain') fill(sidePanel, terrainPane());
    else if (side === 'layers') fill(sidePanel, layersSec());
    else if (side === 'object') fill(sidePanel, objectSec());
    else if (side === 'map') fill(sidePanel, mapSec());
    else fill(sidePanel);
  }

  async function addTerrainKit() {
    if (busy || !loaded) return;
    busy = true;
    renderSide();
    const current = map;
    try {
      const { ts, bitmap } = await terrainKit(ctx, TW(), TH());
      if (current !== map || !root.isConnected) { bitmap.close(); return; }
      snapshot();
      relayoutTilesets(map, [...map.tilesets, ts]);
      images.set(ts.image, bitmap);
      tsIdx = map.tilesets.length - 1;
      stamp = { w: 1, h: 1, gids: [ts.firstGid] };
      changed(); setTool('terrain');
    } catch (e) { ctx.notify.error('Falha ao gerar o tileset. ' + String(e)); }
    finally { busy = false; renderSide(); }
  }

  function terrainPane() {
    const ts = map.tilesets[tsIdx];
    const img = ts && images.get(ts.image);
    const pane = h('div', { class: 'ak-sec tr-pane' });
    const blob = ts?.blob && blobFor(ts, ts.blob.type);
    if (blob && terrains.includes(blob.type)) terrain = blob.type;
    const options = h('div', { class: 'tr-options' }, ...(blob ? [terrain] : terrains).map(type => {
      const rule = ts?.terrainRules?.[type];
      const sample = img && valid(rule, ts) ? tileSwatch(ts, img, rule[15]) : terrainSample(type);
      return h('button', { 'aria-pressed': String(tool === 'terrain' && type === terrain),
        onclick: () => { terrain = type; setTool('terrain'); } }, sample, blob ? ts.name : names[type]);
    }));
    if (blob) options.style.gridTemplateColumns = '1fr';
    pane.append(options);
    if (ts) {
      const select = h('select', { class: 'input', 'aria-label': 'Tileset do terreno' },
        ...map.tilesets.map((set, i) => h('option', { value: i, selected: tsIdx === i }, set.name)));
      select.onchange = () => { tsIdx = Number(select.value); renderSide(); };
      pane.append(h('div', { class: 'tr-actions' }, select, smallBtn('autotile-rules', 'Regras', () => {
        if (!img) return;
        configureRules(ts, img, terrain, rule => {
          snapshot(); assignRule(map, ts, terrain, rule);
          changed(); setTool('terrain'); ctx.notify.info('Regras salvas e bordas atualizadas.');
        });
      }, { disabled: !img })));
      if (!img) pane.append(h('p', null, 'Verifique a imagem do tileset em ' + ts.image));
      else if (valid(ts.terrainRules?.[terrain], ts)) pane.append(h('p', null, blob ? '47 peças com cantos automáticos. Arraste para pintar.' : 'Arraste para pintar com bordas automáticas.'));
      else pane.append(h('p', null, 'Configure 16 combinações ou adicione o conjunto pronto.'));
    } else pane.append(h('p', null, 'Comece com 48 tiles de grama, terra e água, ou use a sua imagem.'));
    if (!map.tilesets.some(t => t.name === 'Vale do Broto' && t.terrainRules && t.tileWidth === TW() && t.tileHeight === TH())) {
      pane.append(smallBtn('terrain-brush', busy ? 'Gerando tiles…' : 'Adicionar terrenos prontos', () => void addTerrainKit(), { disabled: !loaded || busy, primary: !ts }));
    }
    if (!ts) pane.append(smallBtn('image', 'Escolher tileset', () => void addTileset()));
    return pane;
  }

  function tilesSec(): HTMLElement {
    if (!map.tilesets.length) return section('Tilesets', h('div', { class: 'ak-empty' }, 'Nenhum tileset', h('button', { class: 'btn primary', onclick: () => void addTileset() }, icon('plus'), 'Adicionar tileset')));
    const ts = map.tilesets[Math.min(tsIdx, map.tilesets.length - 1)];
    const img = images.get(ts.image);
    const chips = h('div', { class: 'ak-chips', style: { padding: '0 0 6px' } },
      ...map.tilesets.map((t, i) => h('button', { class: 'ak-chip' + (t === ts ? ' on' : ''), onclick: () => { tsIdx = i; renderSide(); } }, t.name)),
      h('button', { class: 'ak-chip', title: 'Adicionar tileset', onclick: () => void addTileset() }, icon('plus')),
      h('button', { class: 'ak-chip' + (paletteArea ? ' on' : ''), onclick: () => { paletteArea = !paletteArea; renderSide(); } }, 'Selecionar área'));
    const L = layer();
    const note = L?.type === 'tile' && L.collision ? h('p', { class: 'muted', style: { margin: '4px 0', fontSize: '12.5px' } }, 'Camada de colisão: o pincel marca células sólidas.') : null;
    if (!img) return section('Tiles', chips, h('p', { class: 'muted' }, 'Carregando imagem…'));
    // palette canvas
    const avail = Math.max(200, sidePanel.clientWidth - 24 || el.clientWidth - 24);
    // ~40px per tile on screen, shrink to fit narrow screens, never below 1:1 for big sheets (scrolls instead)
    const scale = Math.min(Math.max(1, Math.round(40 / ts.tileWidth)), Math.max(1, avail / img.width));
    const c = h('canvas', { style: { width: img.width * scale + 'px', height: img.height * scale + 'px', imageRendering: 'pixelated', touchAction: paletteArea ? 'none' : 'pan-x pan-y', display: 'block', background: 'var(--ink)' } }) as HTMLCanvasElement;
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(img.width * scale * dpr); c.height = Math.round(img.height * scale * dpr);
    const drawPal = (sel?: { c0: number; r0: number; c1: number; r1: number }) => {
      const g = c.getContext('2d')!;
      g.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
      g.imageSmoothingEnabled = false;
      g.clearRect(0, 0, img.width, img.height);
      g.drawImage(img, 0, 0);
      g.strokeStyle = token('--line'); g.lineWidth = 1 / scale;
      for (let i = 0; i < ts.tileCount; i++) { const r = tileRect(ts, i); g.strokeRect(r.x, r.y, r.w, r.h); }
      // current stamp
      const local0 = stamp.gids[0] - ts.firstGid;
      g.strokeStyle = token('--fw'); g.lineWidth = 2 / scale;
      if (sel) { const a = tileRect(ts, sel.r0 * ts.columns + sel.c0), b = tileRect(ts, sel.r1 * ts.columns + sel.c1); g.strokeRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x) + ts.tileWidth, Math.abs(b.y - a.y) + ts.tileHeight); }
      else if (local0 >= 0 && local0 < ts.tileCount) { const r = tileRect(ts, local0); const b = tileRect(ts, local0 + (stamp.h - 1) * ts.columns + stamp.w - 1); g.strokeRect(r.x, r.y, b.x - r.x + ts.tileWidth, b.y - r.y + ts.tileHeight); }
    };
    drawPal();
    const tileAt = (e: PointerEvent) => {
      const r = c.getBoundingClientRect();
      const x = (e.clientX - r.left) / scale, y = (e.clientY - r.top) / scale;
      const col = Math.max(0, Math.min(ts.columns - 1, Math.floor((x - ts.margin) / (ts.tileWidth + ts.spacing))));
      const row = Math.max(0, Math.min(Math.ceil(ts.tileCount / ts.columns) - 1, Math.floor((y - ts.margin) / (ts.tileHeight + ts.spacing))));
      return { col, row };
    };
    let down: { col: number; row: number } | null = null, moved = false, sp = { x: 0, y: 0 };
    const sel = (a: { col: number; row: number }, b: { col: number; row: number }) => ({ c0: Math.min(a.col, b.col), r0: Math.min(a.row, b.row), c1: Math.max(a.col, b.col), r1: Math.max(a.row, b.row) });
    c.addEventListener('pointerdown', (e) => { down = tileAt(e); moved = false; sp = { x: e.clientX, y: e.clientY }; if (paletteArea) try { c.setPointerCapture(e.pointerId); } catch { /* synthetic or already released pointer */ } });
    c.addEventListener('pointermove', (e) => { if (!down) return; if (Math.hypot(e.clientX - sp.x, e.clientY - sp.y) > 6) moved = true; if (paletteArea) drawPal(sel(down, tileAt(e))); });
    c.addEventListener('pointercancel', () => { down = null; drawPal(); });
    c.addEventListener('pointerup', (e) => {
      if (!down) return;
      const s2 = paletteArea ? sel(down, tileAt(e)) : moved ? null : sel(down, down);
      down = null;
      if (!s2) return;
      const w = s2.c1 - s2.c0 + 1, hh = s2.r1 - s2.r0 + 1, gids: number[] = [];
      for (let r = s2.r0; r <= s2.r1; r++) for (let cc = s2.c0; cc <= s2.c1; cc++) gids.push(ts.firstGid + r * ts.columns + cc);
      stamp = { w, h: hh, gids };
      if (tool !== 'bucket' && tool !== 'rect') setTool('brush');
      drawPal();
    });
    return section('Tiles', chips, note, h('div', { style: { overflow: 'auto', maxHeight: '32dvh' } }, c));
  }

  function layersSec(): HTMLElement {
    const items = map.layers.map((l, i) => ({ l, i })).reverse().map(({ l, i }) => {
      const row = h('div', { class: 'ak-item' + (i === layerIdx ? ' on' : ''), onclick: () => { layerIdx = i; selObj = null; if (l.type === 'object') setTool('object'); else if (tool === 'object') setTool('brush'); renderSide(); view.render(); updateInfo(); } },
        iconBtn('eye', l.visible ? 'Ocultar' : 'Mostrar', (e) => { e.stopPropagation(); l.visible = !l.visible; changed(); renderSide(); }, l.visible ? '' : 'ak-dim'),
        icon(l.type === 'object' ? 'select' : l.collision ? 'collision' : 'tilemap'),
        h('span', { class: 'grow' }, l.name),
        iconBtn('pencil', 'Renomear', async (e) => { e.stopPropagation(); const n = await ctx.notify.prompt('Nome da camada', l.name); if (n) { snapshot(); l.name = n; changed(); renderSide(); } }));
      return row;
    });
    const L = layer();
    const newLayer = (type: 'tile' | 'collision' | 'object') => {
      snapshot();
      const id = map.nextLayerId++;
      const l = type === 'object'
        ? { id, name: `Objetos ${id}`, type: 'object' as const, visible: true, opacity: 1, color: '#4fa3ff', objects: [] }
        : { id, name: type === 'collision' ? `Colisão ${id}` : `Camada ${id}`, type: 'tile' as const, visible: true, opacity: type === 'collision' ? 0.5 : 1, collision: type === 'collision', data: new Array(map.width * map.height).fill(0) };
      map.layers.splice(layerIdx + 1, 0, l);
      layerIdx++; changed(); renderSide();
    };
    const move = (d: number) => { const j = layerIdx + d; if (j < 0 || j >= map.layers.length) return; snapshot(); [map.layers[layerIdx], map.layers[j]] = [map.layers[j], map.layers[layerIdx]]; layerIdx = j; changed(); renderSide(); };
    return section('Camadas',
      h('div', { class: 'ak-row', style: { marginBottom: '6px' } },
        smallBtn('tilemap', 'Tiles', () => newLayer('tile'), { title: 'Nova camada de tiles' }),
        smallBtn('collision', 'Colisão', () => newLayer('collision'), { title: 'Nova camada de colisão' }),
        smallBtn('select', 'Objetos', () => newLayer('object'), { title: 'Nova camada de objetos' }),
        smallBtn('up', '', () => move(1), { title: 'Subir camada' }),
        smallBtn('down', '', () => move(-1), { title: 'Descer camada' }),
        h('button', { class: 'btn small', disabled: map.layers.length < 2, onclick: async () => {
          if (!(await ctx.notify.confirm(`Excluir camada "${L.name}"?`, 'Excluir'))) return;
          snapshot(); map.layers.splice(layerIdx, 1); layerIdx = Math.max(0, layerIdx - 1); changed(); renderSide();
        } }, 'Excluir')),
      L && numField('Opacidade', () => Math.round(L.opacity * 100), (v) => { L.opacity = v / 100; changed(); }, { min: 0, max: 100 }),
      L?.type === 'object' && colorField('Cor', () => L.color, (v) => { L.color = v; changed(); }),
      h('div', { class: 'ak-list' }, ...items));
  }

  function objectSec(): HTMLElement {
    const L = layer();
    if (L?.type !== 'object') return section('Objeto', h('p', { class: 'muted', style: { margin: '0' } }, 'Escolha uma camada de objetos e desenhe retângulos (spawn, gatilhos, zonas) com a ferramenta de objetos.'));
    if (!selObj) {
      return section(`Objetos (${L.objects.length})`,
        h('label', { class: 'ak-field' }, h('label', null, 'Encaixar na grade'), (() => { const c = h('input', { type: 'checkbox', checked: snap }) as HTMLInputElement; c.onchange = () => { snap = c.checked; }; return c; })()),
        h('div', { class: 'ak-list' }, ...L.objects.map((o) => h('div', { class: 'ak-item', onclick: () => { selObj = o; renderSide(); view.render(); } }, h('span', { class: 'grow' }, o.name || `#${o.id}`), h('small', { class: 'muted' }, `${o.type} ${o.x},${o.y}`)))));
    }
    const o = selObj;
    const props = Object.entries(o.properties).map(([k, v]) => {
      const row = h('div', { class: 'ak-item' }, h('span', { class: 'grow' }, `${k} = ${JSON.stringify(v)}`),
        iconBtn('close', 'Remover propriedade', () => { snapshot(); delete o.properties[k]; changed(); renderSide(); }));
      return row;
    });
    const set = (fn: () => void) => { snapshot(); fn(); changed(); };
    return section(`Objeto #${o.id}`,
      textField('Nome', () => o.name, (v) => set(() => { o.name = v; })),
      textField('Tipo / classe', () => o.type, (v) => set(() => { o.type = v; }), 'spawn, porta, inimigo…'),
      h('div', { class: 'ak-row' }, ...(['x', 'y', 'width', 'height'] as const).map((k) => h('div', { class: 'ak-grow', style: { minWidth: '90px' } }, intField(k === 'width' ? 'L' : k === 'height' ? 'A' : k.toUpperCase(), () => o[k], (v) => set(() => { o[k] = v; }), k === 'x' || k === 'y' ? -99999 : 0)))),
      h('div', { class: 'ak-row', style: { margin: '6px 0' } },
        h('button', { class: 'btn small', title: 'Adicionar propriedade', onclick: async () => {
          const kv = await ctx.notify.prompt('Propriedade (chave=valor)', 'vida=3');
          const m = kv && /^\s*([^=]+?)\s*=\s*(.*)$/.exec(kv);
          if (!m) return;
          const raw = m[2]; const val: PropValue = raw === 'true' ? true : raw === 'false' ? false : raw !== '' && !isNaN(+raw) ? +raw : raw;
          set(() => { o.properties[m[1]] = val; }); renderSide();
        } }, icon('plus'), 'Propriedade'),
        h('button', { class: 'btn small', onclick: () => { selObj = null; renderSide(); view.render(); } }, 'Fechar'),
        h('button', { class: 'btn small', onclick: () => { set(() => { L.objects = L.objects.filter((x) => x !== o); }); selObj = null; renderSide(); } }, 'Excluir')),
      h('div', { class: 'ak-list' }, ...props));
  }

  function mapSec(): HTMLElement {
    const tsList = map.tilesets.map((ts, i) => {
      const row = h('div', { class: 'ak-sec', style: { padding: '6px 0' } },
        h('div', { class: 'ak-row' }, h('b', { class: 'ak-grow' }, ts.name), h('small', { class: 'muted' }, `${ts.image} · ${ts.tileCount} tiles · gid ${ts.firstGid}`),
          h('button', { class: 'btn small', onclick: () => void removeTileset(i) }, 'Remover')),
        h('div', { class: 'ak-row' },
          ...(['tileWidth', 'tileHeight', 'margin', 'spacing'] as const).map((k) => h('div', { class: 'ak-grow', style: { minWidth: '120px' } },
            intField({ tileWidth: 'Tile L', tileHeight: 'Tile A', margin: 'Margem', spacing: 'Espaço' }[k], () => ts[k], (v) => { ts[k] = v; updateTilesetGrid(ts); }, k.startsWith('tile') ? 1 : 0)))));
      onLongPress(row, () => void removeTileset(i));
      return row;
    });
    return h('div', null,
      section('Mapa',
        h('div', { class: 'ak-row' }, h('span', { class: 'ak-grow' }, `${map.width} × ${map.height} tiles`), h('button', { class: 'btn small', onclick: () => void resize() }, 'Redimensionar…')),
        intField('Largura do tile', () => map.tileWidth, (v) => { snapshot(); map.tileWidth = v; changed(); }, 1, 512),
        intField('Altura do tile', () => map.tileHeight, (v) => { snapshot(); map.tileHeight = v; changed(); }, 1, 512),
        colorField('Fundo', () => map.background, (v) => { map.background = v; changed(); }),
        h('div', { class: 'ak-row', style: { marginTop: '6px' } },
          h('button', { class: 'btn small', onclick: () => void importTiled() }, 'Importar Tiled…'),
          h('button', { class: 'btn small', onclick: () => void exportMenu() }, 'Exportar…'))),
      section('Tilesets', smallBtn('plus', 'Adicionar tileset', () => void addTileset()), ...tsList));
  }

  /* -------------------------------------------------------------- load */
  renderTop(); renderSide();
  (async () => {
    try {
      map = normalizeTilemap(await readJSON<Partial<TilemapFile>>(ctx, file, () => newTilemap()));
      loaded = true;
      layerIdx = Math.max(0, map.layers.findIndex((l) => l.type === 'tile' && !l.collision));
      view.fit(map.width * TW(), map.height * TH());
      await ensureImages();
      if (map.tilesets.length) stamp = { w: 1, h: 1, gids: [map.tilesets[0].firstGid] };
      renderSide(); updateInfo();
    } catch (e: any) {
      fill(stage, h('div', { class: 'ak-empty' }, h('b', null, 'JSON inválido'), h('span', { class: 'ak-err' }, String(e?.message ?? e))));
    }
  })();

  const themeChanged = ctx.events.on('settings:changed', () => view.render());
  return { dispose() {
    themeChanged.dispose();
    void saver.close();
    view.dispose();
    for (const image of images.values()) image.close();
    root.remove();
  } };
}

/** Small screen for .tmx/.tmj files: convert to an editable .tilemap.json. */
export function openTiledImport(el: HTMLElement, file: string, ctx: ExtensionContext): Disposable {
  injectStyles();
  const target = sibling(file, stem(file) + '.tilemap.json');
  const root = h('div', { class: 'ak-root' },
    h('div', { class: 'ak-empty', style: { margin: 'auto' } },
      h('b', null, `Mapa do Tiled: ${baseOf(file)}`),
      h('span', null, 'Converta para .tilemap.json para editar no GameIDE (camadas, colisão e objetos são preservados).'),
      h('div', { class: 'ak-row', style: { justifyContent: 'center' } },
        h('button', { class: 'btn primary', onclick: async () => {
          try {
            const images = new Map<string, ImageBitmap>();
            const m = await fromTiled(await readText(ctx, file), file, {
              readText: (r) => readText(ctx, r),
              imageSize: async (r) => { const im = images.get(r) ?? await loadImage(ctx, r); images.set(r, im); return { w: im.width, h: im.height }; },
            });
            if (!(await writeChecked(ctx, target, JSON.stringify(m)))) return;
            await ctx.workbench.openFile(target);
          } catch (e: any) { ctx.notify.error(`Falha ao converter: ${e?.message ?? e}`); }
        } }, `Converter para ${baseOf(target)}`),
        h('button', { class: 'btn', onclick: () => { ctx.workbench.closeFile(file); void ctx.workbench.openFile(file, { asText: true }); } }, 'Abrir como texto'))));
  el.append(root);
  return { dispose: () => root.remove() };
}
