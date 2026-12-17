import type { Disposable, ExtensionContext } from '../../core/types';
import { fill, h, icon, onLongPress } from '../../ui/dom';
import { exported } from '../asset-kit/codegen';
import { History } from '../asset-kit/history';
import { AutoSaver, IMAGE_RE, baseOf, download, loadImage, pickProjectFile, readJSON, readText, sibling, stem, writeChecked, writeFile } from '../asset-kit/io';
import { btn, colorField, iconBtn, injectStyles, intField, numField, section, sep, smallBtn, textField, token } from '../asset-kit/ui';
import { CanvasView, drawGrid, type ToolHandler } from '../asset-kit/view';
import { assignRule, edgeConnects, inferEdgeConnects, retile, retileAll, retileRect, neighbors, terrainBase, terrainDefs, terrainIndex, tilesetKey, type TerrainDef } from './autotile';
import { moveBlock, planBlockMove, type Cell } from './block-move';
import { sheet } from '../../ui/sheets';
import { terrainKit, terrainSample } from './terrain-kit';
import { configureRules, tileSwatch } from './terrain-rules';
import './terrain.css';
import {
  TILE_FLAGS, computeTilesetGrid, fromTiled, newTilemap, normalizeTilemap, relayoutTilesets, resizeMap, solidCell, stringifyMap, tileProps, tileRect, tilesetFor, toLoveModule, toSolarModule, toTiled, toTiledLua, toTmx,
  type MapObject, type ObjectLayer, type PropValue, type TileLayer, type TilemapFile, type Tileset,
} from './model';

type ToolId = 'brush' | 'terrain' | 'eraser' | 'bucket' | 'rect' | 'picker' | 'region' | 'object' | 'hand';
type TerrainShape = 'brush' | 'rect' | 'fill';
type Side = 'tiles' | 'terrain' | 'layers' | 'object' | 'map' | null;
/** skipEmpty: copied regions keep holes (0 = leave the cell as is) */
interface Stamp { w: number; h: number; gids: number[]; skipEmpty?: boolean }
interface Region { x0: number; y0: number; x1: number; y1: number }

export function openTilemapEditor(el: HTMLElement, file: string, ctx: ExtensionContext): Disposable {
  injectStyles();
  let map: TilemapFile = newTilemap();
  let layerIdx = 0;
  let tool: ToolId = 'brush';
  let stamp: Stamp = { w: 1, h: 1, gids: [1] };
  let tsIdx = 0;
  let terrainKey = '';
  let terrainShape: TerrainShape = 'brush';
  let families = terrainIndex(map);
  let region: Region | null = null;
  let block: { layers: Set<number>; dest: Cell | null; previous: Cell | null } | null = null;
  let blockPreview: ReturnType<typeof planBlockMove> | null = null;
  let solidBefore: Uint8Array | null = null;
  let busy = false;
  let side: Side = 'tiles';
  let grid = true;
  let snap = true;
  let selObj: MapObject | null = null;
  let loaded = false;
  let paletteArea = false;
  const images = new Map<string, ImageBitmap>();
  const history = new History<string>(60);
  /** last text this editor wrote/read: anything else on disk came from another tool (scene editor, game scripts) */
  let diskText = '';
  const saver = new AutoSaver(async () => { if (loaded) { diskText = stringifyMap(map); await writeFile(ctx, file, diskText); } }, 700, (e) => ctx.notify.error(`Erro ao salvar: ${String(e)}`));

  const root = h('div', { class: 'ak-root tm-root' });
  const topBar = h('div', { class: 'ak-bar' });
  const stage = h('div', { class: 'ak-stage' });
  const info = h('div', { class: 'ak-info' });
  const sidePanel = h('div', { class: 'ak-side' });
  const tabs = h('div', { class: 'ak-bar bottom' });
  stage.append(info);
  root.append(topBar, h('div', { class: 'tm-main' }, stage, sidePanel), tabs);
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

  /* ---------------------------------------------------- object sprites */
  type Frame = { x: number; y: number; w: number; h: number };
  let frameIndex: Map<string, { atlas: string; image: string; f: Frame }[]> | null = null;
  const spriteCache = new Map<string, { img: ImageBitmap; f: Frame } | null>();
  async function buildFrameIndex() {
    const { listProject } = await import('../asset-kit/io');
    const idx = new Map<string, { atlas: string; image: string; f: Frame }[]>();
    for (const rel of await listProject(ctx, (f) => f.endsWith('.atlas.json'))) {
      try {
        const a = JSON.parse(await readText(ctx, rel));
        if (!a?.image || !Array.isArray(a.frames)) continue;
        for (const fr of a.frames) {
          if (!fr?.name || !fr.w || !fr.h) continue;
          const list = idx.get(fr.name) ?? [];
          list.push({ atlas: rel, image: a.image, f: { x: fr.x, y: fr.y, w: fr.w, h: fr.h } });
          idx.set(fr.name, list);
        }
      } catch { /* not an atlas */ }
    }
    frameIndex = idx;
    view.render();
  }
  /** properties.sprite = frame name (or "atlas.json#frame"); final art beats placeholder atlases in tmp/ */
  function spriteFor(o: MapObject): { img: ImageBitmap; f: Frame } | null {
    // accepted keys (shared with the scene editor): sprite = frame name | "atlas#frame" | image path; or atlas + frame
    const p = o.properties;
    const name = typeof p.atlas === 'string' && typeof p.frame === 'string' ? `${p.atlas}#${p.frame}` : p.sprite;
    if (typeof name !== 'string' || !name || !frameIndex) return null;
    if (IMAGE_RE.test(name)) {
      const img = images.get(name);
      if (img) return { img, f: { x: 0, y: 0, w: img.width, h: img.height } };
      if (!pendingImages.has(name)) { pendingImages.add(name); void loadImage(ctx, name).then((im) => { images.set(name, im); view.render(); }, () => undefined); }
      return null;
    }
    if (spriteCache.has(name)) return spriteCache.get(name)!;
    const [atlasPart, framePart] = name.includes('#') ? name.split('#') : [null, name];
    const cands = [...(frameIndex.get(framePart) ?? []), ...(frameIndex.get(framePart + '_0') ?? [])]
      .filter((c) => !atlasPart || c.atlas.includes(atlasPart))
      .sort((a, b) => Number(/(^|\/)tmp\//.test(a.atlas)) - Number(/(^|\/)tmp\//.test(b.atlas)));
    const c = cands[0];
    if (!c) { spriteCache.set(name, null); return null; }
    const img = images.get(c.image);
    if (img) { const v = { img, f: c.f }; spriteCache.set(name, v); return v; }
    if (!pendingImages.has(c.image)) {
      pendingImages.add(c.image);
      void loadImage(ctx, c.image).then((im) => { images.set(c.image, im); view.render(); }, () => spriteCache.set(name, null));
    }
    return null;
  }
  const pendingImages = new Set<string>();

  /** object labels placed without overlapping (greedy; hidden when there is no room) */
  function drawLabels(g: CanvasRenderingContext2D, v: CanvasView) {
    const objs: MapObject[] = [];
    for (const l of map.layers) if (l.type === 'object' && l.visible) for (const o of l.objects) if (o.name || o.type) objs.push(o);
    if (!objs.length) return;
    if (selObj && objs.includes(selObj)) { objs.splice(objs.indexOf(selObj), 1); objs.unshift(selObj); }
    v.screenTransform();
    g.font = '11px ' + token('--ui', 'system-ui');
    g.textBaseline = 'middle';
    const placed: { x: number; y: number; w: number; h: number }[] = [];
    const hit = (r: { x: number; y: number; w: number; h: number }) => placed.some((p) => r.x < p.x + p.w && r.x + r.w > p.x && r.y < p.y + p.h && r.y + r.h > p.y);
    const panel = token('--panel'), text = token('--text'), acc = token('--fw');
    for (const o of objs) {
      if (v.scale < 0.75 && o !== selObj) break;
      const label = o.name || o.type;
      const w = Math.ceil(g.measureText(label).width) + 8, hh = 15;
      const sx = v.ox + o.x * v.scale, sy = v.oy + o.y * v.scale, sw = (o.width || TW() / 2) * v.scale, sh = (o.height || TH() / 2) * v.scale;
      const spots = [{ x: sx + 2, y: sy + 2 }, { x: sx, y: sy - hh - 2 }, { x: sx, y: sy + sh + 2 }, { x: sx + sw + 2, y: sy }, { x: sx - w - 2, y: sy }];
      const spot = spots.map((p) => ({ ...p, w, h: hh })).find((r) => !hit(r)) ?? (o === selObj ? { ...spots[0], w, h: hh } : null);
      if (!spot) continue;
      placed.push(spot);
      g.globalAlpha = 0.85; g.fillStyle = panel; g.fillRect(spot.x, spot.y, spot.w, spot.h);
      g.globalAlpha = 1; g.fillStyle = o === selObj ? acc : text; g.fillText(label, spot.x + 4, spot.y + hh / 2 + 0.5);
    }
    g.textBaseline = 'alphabetic';
    v.worldTransform();
  }

  function draw(g: CanvasRenderingContext2D, v: CanvasView) {
    const textC = token('--text'), accentC = token('--fw'), lineC = token('--line'), errC = token('--err');
    const W = map.width * TW(), H = map.height * TH();
    g.fillStyle = map.background || token('--panel');
    g.fillRect(0, 0, W, H);
    // visible cell range (culling)
    const x0 = Math.max(0, Math.floor(-v.ox / v.scale / TW())), y0 = Math.max(0, Math.floor(-v.oy / v.scale / TH()));
    const x1 = Math.min(map.width, Math.ceil((v.cssW - v.ox) / v.scale / TW()) + 1), y1 = Math.min(map.height, Math.ceil((v.cssH - v.oy) / v.scale / TH()) + 1);
    const drawLayer = (l: TilemapFile['layers'][number], li: number) => {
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
          const w = o.width || TW() / 2, hh = o.height || TH() / 2;
          const spr = spriteFor(o);
          if (spr) {
            // same anchor the games use: bottom-centre of the object rectangle
            const f = spr.f;
            g.drawImage(spr.img, f.x, f.y, f.w, f.h, Math.round(o.x + w / 2 - f.w / 2), Math.round(o.y + hh - f.h), f.w, f.h);
          } else { g.fillStyle = l.color + '33'; g.fillRect(o.x, o.y, w, hh); }
          g.strokeStyle = o === selObj ? textC : l.color; g.lineWidth = (o === selObj ? 2 : 1) / v.scale;
          if (spr && o !== selObj) g.setLineDash([3 / v.scale, 3 / v.scale]);
          g.strokeRect(o.x, o.y, w, hh);
          g.setLineDash([]);
        }
      }
    };
    // tile layers marked "above" are drawn after every object layer, like in the game
    map.layers.forEach((l, li) => { if (!(l.type === 'tile' && l.above)) drawLayer(l, li); });
    map.layers.forEach((l, li) => { if (l.type === 'tile' && l.above) drawLayer(l, li); });
    g.globalAlpha = 1;
    if (grid) {
      g.globalAlpha = document.documentElement.dataset.theme === 'light' ? .27 : .72;
      drawGrid(g, v, W, H, TW(), TH(), lineC);
      g.globalAlpha = 1;
    }
    v.worldTransform();
    drawLabels(g, v);
    // previews
    const L = layer();
    if (hoverCell && L?.type === 'tile' && tool === 'brush') {
      g.globalAlpha = 0.6;
      stampCells(hoverCell.x, hoverCell.y, (x, y, gid) => { if (L.collision) { g.fillStyle = errC; g.fillRect(x * TW(), y * TH(), TW(), TH()); } else drawTile(g, gid, x * TW(), y * TH()); });
      g.globalAlpha = 1;
    }
    if (rectPreview) {
      const ax = Math.min(rectPreview.x0, rectPreview.x1), ay = Math.min(rectPreview.y0, rectPreview.y1);
      g.strokeStyle = accentC; g.lineWidth = 2 / v.scale;
      g.strokeRect(ax * TW(), ay * TH(), (Math.abs(rectPreview.x1 - rectPreview.x0) + 1) * TW(), (Math.abs(rectPreview.y1 - rectPreview.y0) + 1) * TH());
    }
    if (tool === 'region' && region) {
      const r = regionRect()!;
      g.strokeStyle = accentC; g.lineWidth = 2 / v.scale; g.setLineDash([5 / v.scale, 4 / v.scale]);
      g.strokeRect(r.ax * TW(), r.ay * TH(), (r.bx - r.ax + 1) * TW(), (r.by - r.ay + 1) * TH());
      g.setLineDash([]);
    }
    if (block?.dest && region) {
      const { x, y } = block.dest;
      const r = regionRect()!;
      g.save();
      if (blockPreview?.ok) {
        g.globalAlpha = .6;
        for (const group of blockPreview.layers) {
          if (group.type === 'tile') for (const t of group.cells) {
            if (group.collision) {
              g.fillStyle = errC; g.fillRect(t.x * TW(), t.y * TH(), TW(), TH());
            } else drawTile(g, t.gid, t.x * TW(), t.y * TH());
          }
          else for (const o of group.objects) {
            g.fillStyle = accentC; g.fillRect(o.x, o.y, o.width || TW() / 2, o.height || TH() / 2);
          }
        }
        g.globalAlpha = 1;
      }
      g.strokeStyle = blockPreview?.ok && !blockPreview.overwritten ? accentC : errC;
      g.lineWidth = 2 / v.scale;
      g.strokeRect(x * TW(), y * TH(), (r.bx - r.ax + 1) * TW(), (r.by - r.ay + 1) * TH());
      g.restore();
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
  function changed() {
    if (block) { block = null; blockPreview = null; region = null; renderRegionBar(); }
    saver.touch(); view.render(); updateInfo();
  }
  function restore(s: string) {
    map = normalizeTilemap(JSON.parse(s));
    layerIdx = Math.min(layerIdx, map.layers.length - 1);
    tsIdx = Math.max(0, Math.min(tsIdx, map.tilesets.length - 1));
    selObj = null; region = null; block = null; blockPreview = null; renderRegionBar();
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

  const collisionLayer = () => map.layers.find((l): l is TileLayer => l.type === 'tile' && l.collision);
  const hasSolidProps = () => map.tilesets.some((t) => t.properties?.solid !== undefined || Object.values(t.terrainProperties ?? {}).some((p) => p.solid !== undefined) || Object.values(t.tileProperties ?? {}).some((p) => p.solid !== undefined));
  function solidSnapshot(): Uint8Array | null {
    if (!collisionLayer() || !hasSolidProps()) return null;
    const index = terrainIndex(map);
    const out = new Uint8Array(map.width * map.height);
    for (let k = 0; k < out.length; k++) out[k] = solidCell(map, k, index) ? 1 : 0;
    return out;
  }
  /** apply only what changed since `before`: manual collision marks elsewhere are kept */
  function syncCollision(before: Uint8Array | null) {
    const C = collisionLayer();
    if (!before || !C) return 0;
    const index = terrainIndex(map);
    let n = 0;
    for (let k = 0; k < before.length; k++) {
      const now = solidCell(map, k, index) ? 1 : 0;
      if (now !== before[k]) { C.data[k] = now; n++; }
    }
    return n;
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
      const def = currentTerrain();
      if (def) put(cx, cy, terrainBase(def));
    } else {
      // multi-tile stamps tile seamlessly along the stroke instead of overlapping
      if (stamp.w * stamp.h > 1 && (((cx - start.x) % stamp.w) || ((cy - start.y) % stamp.h))) return;
      stampCells(cx, cy, (x, y, gid) => { if (!(stamp.skipEmpty && !gid)) put(x, y, L.collision ? 1 : gid); });
    }
  }

  function bucket(cx: number, cy: number) {
    const L = layer();
    if (L?.type !== 'tile' || cx < 0 || cy < 0 || cx >= map.width || cy >= map.height) return;
    const target = L.data[cy * map.width + cx];
    const def = tool === 'terrain' ? currentTerrain() : undefined;
    const val = (x: number, y: number) => (L.collision ? 1 : def ? terrainBase(def) : stamp.gids[((y - cy) % stamp.h + stamp.h) % stamp.h * stamp.w + ((x - cx) % stamp.w + stamp.w) % stamp.w]);
    if (stamp.w === 1 && stamp.h === 1 && target === val(cx, cy)) return;
    const seen = new Uint8Array(map.width * map.height);
    const st = [cx, cy];
    let bx0 = map.width, by0 = map.height, bx1 = -1, by1 = -1;
    while (st.length) {
      const y = st.pop()!, x = st.pop()!;
      if (x < 0 || y < 0 || x >= map.width || y >= map.height) continue;
      const k = y * map.width + x;
      if (seen[k] || L.data[k] !== target) continue;
      seen[k] = 1;
      L.data[k] = val(x, y);
      if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y;
      st.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1);
    }
    // only the filled area (and its border) is re-tiled: hand-placed pieces elsewhere stay as they are
    if (!L.collision && bx1 >= bx0) retileRect(map, L, terrainIndex(map), bx0, by0, bx1, by1);
  }

  function fillRect(x0: number, y0: number, x1: number, y1: number) {
    const L = layer();
    if (L?.type !== 'tile') return;
    const ax = Math.max(0, Math.min(x0, x1)), ay = Math.max(0, Math.min(y0, y1)), bx = Math.min(map.width - 1, Math.max(x0, x1)), by = Math.min(map.height - 1, Math.max(y0, y1));
    if (ax > bx || ay > by) return; // entirely outside the map
    const def = tool === 'terrain' ? currentTerrain() : undefined;
    for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) {
      const gid = L.collision ? 1 : def ? terrainBase(def) : stamp.gids[((y - ay) % stamp.h) * stamp.w + ((x - ax) % stamp.w)];
      if (stamp.skipEmpty && !def && !gid) continue;
      L.data[y * map.width + x] = gid;
    }
    if (!L.collision) retileRect(map, L, terrainIndex(map), ax, ay, bx, by);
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
        if (L?.type !== 'tile' || L.collision || !L.visible) {
          active = false; ctx.notify.warn('Selecione uma camada de tiles visível para pintar terreno.'); return;
        }
        if (!currentTerrain()) {
          active = false; setSide('terrain'); ctx.notify.warn('Escolha um terreno (ou adicione um tileset com regras).'); return;
        }
      }
      if (tool === 'region' && block) { block.previous = block.dest; previewBlock(c); return; }
      if (tool === 'region') { region = { x0: c.x, y0: c.y, x1: c.x, y1: c.y }; renderRegionBar(); view.render(); return; }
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
      solidBefore = L.collision ? null : solidSnapshot();
      const shape = tool === 'terrain' ? terrainShape : tool;
      if (shape === 'fill' || shape === 'bucket') { bucket(c.x, c.y); syncCollision(solidBefore); changed(); active = false; }
      else if (shape === 'rect') { rectPreview = { x0: c.x, y0: c.y, x1: c.x, y1: c.y }; view.render(); }
      else if (tool === 'brush' || tool === 'terrain' || tool === 'eraser') { paint(c.x, c.y, tool === 'eraser'); view.render(); }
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
      if (tool === 'region' && block) { last = c; previewBlock(c); return; }
      if (tool === 'region' && region) { region.x1 = c.x; region.y1 = c.y; last = c; view.render(); return; }
      if (rectPreview) { rectPreview.x1 = c.x; rectPreview.y1 = c.y; last = c; view.render(); return; }
      if (tool === 'brush' || tool === 'terrain' || tool === 'eraser') {
        // interpolate cells for fast strokes
        const n = Math.max(Math.abs(c.x - last.x), Math.abs(c.y - last.y));
        for (let i = 1; i <= n; i++) paint(Math.round(last.x + (c.x - last.x) * i / n), Math.round(last.y + (c.y - last.y) * i / n), tool === 'eraser');
        view.render();
      }
      last = c;
      updateInfo();
    },
    up(x, y) {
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
      if (tool === 'region') { if (block) previewBlock(cell(x, y)); else renderRegionBar(); return; }
      if (rectPreview) { fillRect(rectPreview.x0, rectPreview.y0, rectPreview.x1, rectPreview.y1); rectPreview = null; }
      if (solidBefore) { syncCollision(solidBefore); solidBefore = null; }
      if (tool !== 'hand' && tool !== 'picker') changed();
    },
    cancel() {
      if (!active) return;
      active = false; rectPreview = null; objPreview = null;
      if (dragObj) { restore(dragObj.before); dragObj = null; return; }
      if (tool === 'region') {
        if (block) previewBlock(block.previous);
        else { region = null; renderRegionBar(); }
      }
      if (tool === 'brush' || tool === 'terrain' || tool === 'eraser' || tool === 'rect') { const s = history.pop(); if (s) restore(s); }
      solidBefore = null;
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
    if (t !== 'region') { region = null; block = null; blockPreview = null; }
    tool = t; view.panMode = t === 'hand'; renderTop(); renderRegionBar();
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
      t('region', 'copy', 'Selecionar região (copiar, recortar, preencher)'),
      t('object', 'select', 'Objetos (criar/mover)'), t('hand', 'hand', 'Mover a vista'),
      sep(),
      btn('hash', 'Grade', () => { grid = !grid; renderTop(); view.render(); }, grid ? 'on' : ''),
      btn('undo', 'Desfazer', undo), btn('redo', 'Refazer', redo),
      btn('fullscreen', 'Ajustar o mapa à tela', () => view.fit(map.width * TW(), map.height * TH(), 4)),
      btn('layers', side ? 'Esconder painel (mais espaço para o mapa)' : 'Mostrar painel', () => {
        setSide(side ? null : lastSide);
        requestAnimationFrame(() => view.fit(map.width * TW(), map.height * TH(), 4));
      }, side ? '' : 'on'),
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

  let lastSide: Side = 'tiles';
  function setSide(s: Side) {
    if (s) lastSide = s;
    side = s;
    renderTop();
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

  function currentTerrain(): TerrainDef | undefined {
    const defs = terrainDefs(map);
    return defs.find((d) => d.key === terrainKey) ?? (terrainKey ? undefined : defs[0]);
  }

  /** where a terrain's properties live: whole tileset (one-terrain tilesets) or per terrain key */
  function terrainPropsOf(def: TerrainDef, create = false): Record<string, PropValue> {
    const ts = def.ts;
    const single = !!def.blob || Object.keys(ts.terrainRules ?? {}).length <= 1;
    if (!create) return (single ? ts.properties : ts.terrainProperties?.[def.rule]) ?? {};
    if (single) return (ts.properties ??= {});
    return ((ts.terrainProperties ??= {})[def.rule] ??= {});
  }
  /** drop empty property bags so reading never adds noise to the file */
  function pruneProps() {
    for (const ts of map.tilesets) {
      if (ts.properties && !Object.keys(ts.properties).length) delete ts.properties;
      for (const k of ['terrainProperties', 'tileProperties'] as const) {
        const bag = ts[k];
        if (!bag) continue;
        for (const [key, v] of Object.entries(bag)) if (!Object.keys(v).length) delete bag[key];
        if (!Object.keys(bag).length) delete ts[k];
      }
    }
  }

  /** boolean flags the game defined itself (e.g. caminho, construivel), found in any property bag of the map */
  function customFlags(): { key: string; label: string }[] {
    const std = new Set<string>(TILE_FLAGS.map((f) => f.key));
    const keys = new Set<string>();
    for (const t of map.tilesets)
      for (const bag of [t.properties ?? {}, ...Object.values(t.terrainProperties ?? {}), ...Object.values(t.tileProperties ?? {})])
        for (const [k, v] of Object.entries(bag)) if (typeof v === 'boolean' && !std.has(k)) keys.add(k);
    return [...keys].sort().map((k) => ({ key: k, label: k.charAt(0).toUpperCase() + k.slice(1).replace(/ivel$/, 'ível').replace(/avel$/, 'ável') }));
  }

  /** toggles a boolean flag and syncs the collision layer with the change */
  function flagChips(get: (create?: boolean) => Record<string, PropValue>, label: string): HTMLElement {
    const props = get(false);
    const addFlag = h('button', { class: 'ak-chip', title: 'Nova propriedade booleana do jogo (ex.: construivel)', onclick: async () => {
      const k = (await ctx.notify.prompt('Nome da propriedade', ''))?.trim();
      if (!k) return;
      snapshot();
      get(true)[k] = true;
      changed(); renderSide();
    } }, '+ Propriedade');
    return h('div', { class: 'tm-flags', role: 'group', 'aria-label': label },
      ...[...TILE_FLAGS, ...customFlags()].map((f) => h('button', { class: 'ak-chip' + (props[f.key] === true ? ' on' : ''), 'aria-pressed': String(props[f.key] === true), onclick: () => {
        snapshot();
        const before = solidSnapshot() ?? (collisionLayer() ? new Uint8Array(map.width * map.height).map((_v, k) => (solidCell(map, k) ? 1 : 0)) : null);
        const p = get(true);
        if (p[f.key] === true) delete p[f.key]; else p[f.key] = true;
        pruneProps();
        const n = syncCollision(before);
        changed(); renderSide();
        if (f.key === 'solid' && n) ctx.notify.info(`Colisão atualizada em ${n} células`);
      } }, f.label)), addFlag);
  }

  function terrainPane() {
    const defs = terrainDefs(map);
    const def = currentTerrain();
    if (def) terrainKey = def.key;
    const pane = h('div', { class: 'ak-sec tr-pane' });
    if (!defs.length) {
      pane.append(h('p', null, map.tilesets.length ? 'Nenhum tileset deste mapa define terrenos. Configure as regras de um tileset ou importe um tileset.json.' : 'Comece com 48 tiles de grama, terra e água, ou use a sua imagem.'));
    } else {
      const options = h('div', { class: 'tr-options tm-terrains' }, ...defs.map((d) => {
        const img = images.get(d.ts.image);
        const sample = img ? tileSwatch(d.ts, img, d.blob ? d.blob.indices[255] : d.cardinal[15]) : terrainSample('grass');
        return h('button', { 'aria-pressed': String(tool === 'terrain' && d.key === terrainKey), title: d.name,
          onclick: () => {
            terrainKey = d.key; tsIdx = map.tilesets.indexOf(d.ts);
            // maps with one layer per terrain: paint on that terrain's own layer
            const own = map.layers.findIndex((l) => l.type === 'tile' && !l.collision && l.name.trim().toLowerCase() === d.name.trim().toLowerCase());
            if (own >= 0 && own !== layerIdx) { layerIdx = own; updateInfo(); ctx.notify.info(`Camada "${map.layers[own].name}" selecionada`); }
            setTool('terrain');
          } }, sample, h('span', null, d.name),
          h('small', { class: 'muted' }, d.blob ? '47' : '16'));
      }));
      pane.append(options);
    }
    if (def) {
      const img = images.get(def.ts.image);
      const shapes: [TerrainShape, string, string][] = [['brush', 'pencil', 'Pincel'], ['rect', 'rect', 'Retângulo'], ['fill', 'bucket', 'Balde']];
      pane.append(
        h('div', { class: 'tm-shapes', role: 'group', 'aria-label': 'Forma do terreno' }, ...shapes.map(([id, ic, label]) =>
          h('button', { class: 'ak-chip' + (terrainShape === id ? ' on' : ''), 'aria-pressed': String(terrainShape === id), onclick: () => { terrainShape = id; setTool('terrain'); } }, icon(ic), label))),
        h('p', null, `${def.name}: ${def.blob ? '47 peças com cantos' : '16 bordas'}. Propriedades de todos os tiles deste terreno:`),
        flagChips((create) => terrainPropsOf(def, create), 'Propriedades do terreno'),
        h('div', { class: 'tr-actions' },
          smallBtn('autotile-rules', 'Regras', () => {
            if (!img) return;
            configureRules(def.ts, img, def.rule, (rule) => {
              snapshot(); assignRule(map, def.ts, def.rule, rule);
              changed(); setTool('terrain'); ctx.notify.info('Regras salvas e bordas atualizadas.');
            });
          }, { disabled: !img })),
        ...(!img ? [h('p', null, 'Verifique a imagem do tileset em ' + def.ts.image)] : []));
    }
    pane.append(h('label', { class: 'ak-field' }, h('label', null, 'Borda do mapa conecta'), (() => {
      const c = h('input', { type: 'checkbox', checked: edgeConnects(map) }) as HTMLInputElement;
      c.onchange = () => { snapshot(); map.autotile = { ...(map.autotile ?? {}), edgeConnects: c.checked }; retileAll(map); changed(); };
      return c;
    })()));
    const actions = h('div', { class: 'tr-actions' },
      smallBtn('upload', 'tileset.json', () => void importTilesetJson(), { title: 'Adicionar ou atualizar terrenos de um tileset.json' }));
    if (!map.tilesets.some(t => t.name === 'Vale do Broto' && t.terrainRules && t.tileWidth === TW() && t.tileHeight === TH())) {
      actions.append(smallBtn('terrain-brush', busy ? 'Gerando tiles…' : 'Terrenos prontos', () => void addTerrainKit(), { disabled: !loaded || busy }));
    }
    if (!map.tilesets.length) actions.append(smallBtn('image', 'Escolher tileset', () => void addTileset()));
    pane.append(actions);
    return pane;
  }

  /* --------------------------------------------------------- tileset.json */
  async function tilesetJsonFiles(): Promise<string[]> {
    const { listProject } = await import('../asset-kit/io');
    return listProject(ctx, (f) => /(^|\/)tileset\.json$/i.test(f));
  }

  async function importTilesetJson() {
    const files = await tilesetJsonFiles();
    const rel = files.length === 1 ? files[0] : await pickProjectFile(ctx, 'tileset.json', (f) => /\.json$/i.test(f) && !/\.(tilemap|atlas|anim|particles|scene|pixel|sfx)\.json$/i.test(f));
    if (!rel) return;
    let defs: Tileset[];
    try {
      const raw = JSON.parse(await readText(ctx, rel));
      defs = (Array.isArray(raw?.tilesets) ? raw.tilesets : Array.isArray(raw) ? raw : [raw]).filter((t: any) => t && t.image);
    } catch (e) { ctx.notify.error(`tileset.json inválido: ${String(e)}`); return; }
    if (!defs.length) { ctx.notify.warn('Nenhum tileset nesse arquivo'); return; }
    const byKey = new Map(map.tilesets.map((t) => [tilesetKey(t), t]));
    const missing = defs.filter((d) => !byKey.has(tilesetKey(d)));
    const choice = await ctx.notify.pick(`${baseOf(rel)}: ${defs.length} tilesets`, [
      { label: 'Atualizar os que já estão no mapa', detail: `${defs.length - missing.length} por id: regras, blob, propriedades`, value: '__update' },
      ...(missing.length ? [{ label: `Adicionar todos os ${missing.length} que faltam`, value: '__all' }] : []),
      ...missing.map((d) => ({ label: `Adicionar ${d.name}`, detail: d.id ?? d.image, value: tilesetKey(d) })),
    ]);
    if (!choice) return;
    snapshot();
    const list = [...map.tilesets];
    const keep = ['firstGid'] as const;
    for (const d of defs) {
      const cur = byKey.get(tilesetKey(d));
      if (cur && choice === '__update') {
        const fg = cur[keep[0]];
        Object.assign(cur, JSON.parse(JSON.stringify(d)), { firstGid: fg });
      } else if (!cur && (choice === '__all' || choice === tilesetKey(d))) list.push({ ...JSON.parse(JSON.stringify(d)), firstGid: 0 });
    }
    relayoutTilesets(map, list);
    retileAll(map);
    await ensureImages();
    changed(); renderSide();
    ctx.notify.info('Terrenos do tileset.json aplicados');
  }

  async function saveTilesetJson() {
    const files = await tilesetJsonFiles();
    let saved = 0;
    for (const rel of files) {
      let raw: any;
      try { raw = JSON.parse(await readText(ctx, rel)); } catch { continue; }
      const list: any[] = Array.isArray(raw?.tilesets) ? raw.tilesets : [];
      let touched = false;
      for (const entry of list) {
        const ts = map.tilesets.find((t) => t.id && t.id === entry.id);
        if (!ts) continue;
        for (const k of ['properties', 'terrainProperties', 'tileProperties', 'terrainNames'] as const) {
          if (ts[k] && Object.keys(ts[k]!).length) entry[k] = ts[k]; else delete entry[k];
        }
        touched = true; saved++;
      }
      if (touched) await writeFile(ctx, rel, JSON.stringify(raw, null, 1) + '\n');
    }
    ctx.notify[saved ? 'info' : 'warn'](saved ? `Propriedades gravadas em ${saved} tilesets` : 'Nenhum tileset deste mapa tem id em um tileset.json do projeto');
  }

  /* --------------------------------------------------------------- region */
  const regionBar = h('div', { class: 'tm-region', hidden: true });
  stage.append(regionBar);
  const regionRect = () => region && { ax: Math.max(0, Math.min(region.x0, region.x1)), ay: Math.max(0, Math.min(region.y0, region.y1)), bx: Math.min(map.width - 1, Math.max(region.x0, region.x1)), by: Math.min(map.height - 1, Math.max(region.y0, region.y1)) };
  function copyRegion(cut: boolean) {
    const r = regionRect(); const L = layer();
    if (!r || L?.type !== 'tile') return;
    const gids: number[] = [];
    for (let y = r.ay; y <= r.by; y++) for (let x = r.ax; x <= r.bx; x++) gids.push(L.data[y * map.width + x]);
    stamp = { w: r.bx - r.ax + 1, h: r.by - r.ay + 1, gids, skipEmpty: true };
    if (cut) clearRegion();
    region = null; renderRegionBar(); setTool('brush');
    ctx.notify.info(`Carimbo ${stamp.w}×${stamp.h} pronto: toque no mapa para colar`);
  }
  function clearRegion() {
    const r = regionRect(); const L = layer();
    if (!r || L?.type !== 'tile') return;
    snapshot(); const before = L.collision ? null : solidSnapshot();
    for (let y = r.ay; y <= r.by; y++) for (let x = r.ax; x <= r.bx; x++) L.data[y * map.width + x] = 0;
    if (!L.collision) retileRect(map, L, terrainIndex(map), r.ax, r.ay, r.bx, r.by);
    syncCollision(before); changed();
  }
  function fillRegion() {
    const r = regionRect(); const L = layer();
    if (!r || L?.type !== 'tile') return;
    snapshot(); const before = L.collision ? null : solidSnapshot();
    fillRect(r.ax, r.ay, r.bx, r.by);
    syncCollision(before); changed();
  }
  function chooseBlockLayers() {
    const bounds = regionRect();
    if (!bounds || bounds.ax > bounds.bx || bounds.ay > bounds.by) return;
    const selected = new Set(block?.layers ?? map.layers.filter(l => l.visible).map(l => l.id));
    const opened = sheet('Mover bloco · camadas');
    const rows = map.layers.map(layer => h('label', { class: 'ak-row' },
      h('input', { type: 'checkbox', checked: selected.has(layer.id), onchange: (e: Event) => {
        if ((e.currentTarget as HTMLInputElement).checked) selected.add(layer.id); else selected.delete(layer.id);
      } }), layer.name + (layer.type === 'object' ? ' · objetos' : layer.collision ? ' · colisão' : '') + (layer.visible ? '' : ' · oculta')));
    opened.body.append(h('p', null, 'Escolha as camadas que devem viajar juntas. Os objetos entram pela posição da sua âncora; espaços vazios não substituem tiles no destino.'),
      ...rows, h('button', { class: 'btn primary', onclick: () => {
        if (!selected.size) { ctx.notify.warn('Selecione pelo menos uma camada.'); return; }
        if (!regionRect()) { opened.close(); return; }
        const old = block?.dest ?? null;
        block = { layers: selected, dest: null, previous: null };
        opened.close(); previewBlock(old);
      } }, 'Escolher destino'));
  }

  function previewBlock(dest: Cell | null) {
    if (!block) return;
    block.dest = dest;
    const src = regionRect();
    blockPreview = src && dest ? planBlockMove(map, src, dest, block.layers) : null;
    renderRegionBar(); view.render();
  }

  function confirmBlock() {
    const src = regionRect();
    if (!block?.dest || !src) return;
    const result = moveBlock(map, src, block.dest, block.layers);
    if (!result.ok) { ctx.notify.warn(result.reason); return; }
    snapshot(); map = result.map; region = null; block = null; blockPreview = null; selObj = null;
    changed(); renderRegionBar(); renderSide();
  }

  function renderRegionBar() {
    const r = tool === 'region' && regionRect();
    regionBar.hidden = !r;
    if (!r) { fill(regionBar); return; }
    if (block) {
      const p = blockPreview;
      const hint = p ? p.ok ? p.objects + ' objeto(s) · ' + p.layers.length + ' camada(s)' : p.reason
        : 'Toque no destino do canto superior esquerdo.';
      const caption = p?.ok && p.overwritten ? `Mover e substituir ${p.overwritten} célula(s)` : 'Confirmar movimento';
      fill(regionBar, h('small', { role: 'status' }, hint),
        h('button', { class: 'btn small', onclick: chooseBlockLayers }, 'Camadas'),
        h('button', { class: 'btn primary small', disabled: !p?.ok, onclick: confirmBlock }, caption),
        h('button', { class: 'btn small', onclick: () => { block = null; blockPreview = null; renderRegionBar(); view.render(); } }, 'Cancelar'));
      return;
    }
    fill(regionBar,
      h('small', null, `${r.bx - r.ax + 1}×${r.by - r.ay + 1}`),
      smallBtn('move', 'Mover bloco', chooseBlockLayers),
      smallBtn('copy', 'Copiar', () => copyRegion(false)),
      smallBtn('scissors', 'Recortar', () => copyRegion(true)),
      smallBtn('bucket', 'Preencher', () => fillRegion(), { title: 'Preencher com o carimbo atual' }),
      smallBtn('trash', 'Apagar', () => clearRegion()),
      iconBtn('close', 'Cancelar seleção', () => { region = null; renderRegionBar(); view.render(); }));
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
    const single = stamp.w * stamp.h === 1 && !stamp.skipEmpty && tilesetFor(map, stamp.gids[0]) === ts ? stamp.gids[0] - ts.firstGid : -1;
    const propsSec = single >= 0 ? h('div', { class: 'tm-tileprops' },
      h('small', { class: 'muted' }, `Tile ${single + 1}: propriedades próprias (além das do terreno: ${Object.keys(tileProps(map, stamp.gids[0])).filter((k) => !(ts.tileProperties?.[single] ?? {})[k]).join(', ') || 'nenhuma'})`),
      flagChips((create) => (create ? ((ts.tileProperties ??= {})[single] ??= {}) : ts.tileProperties?.[single] ?? {}), 'Propriedades do tile')) : null;
    return section('Tiles', chips, note, h('div', { style: { overflow: 'auto', maxHeight: '30dvh' } }, c), propsSec);
  }

  function layersSec(): HTMLElement {
    const items = map.layers.map((l, i) => ({ l, i })).reverse().map(({ l, i }) => {
      const row = h('div', { class: 'ak-item' + (i === layerIdx ? ' on' : ''), onclick: () => { layerIdx = i; selObj = null; if (l.type === 'object') setTool('object'); else if (tool === 'object') setTool('brush'); renderSide(); view.render(); updateInfo(); } },
        iconBtn('eye', l.visible ? 'Ocultar' : 'Mostrar', (e) => { e.stopPropagation(); l.visible = !l.visible; changed(); renderSide(); }, l.visible ? '' : 'ak-dim'),
        icon(l.type === 'object' ? 'select' : l.collision ? 'collision' : 'tilemap'),
        h('span', { class: 'grow' }, l.name),
        l.type === 'tile' && l.above ? h('small', { class: 'muted' }, 'acima') : null,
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
      L?.type === 'tile' && !L.collision && h('label', { class: 'ak-field' }, h('label', null, 'Acima das entidades'), (() => {
        const c = h('input', { type: 'checkbox', checked: !!L.above }) as HTMLInputElement;
        c.onchange = () => { snapshot(); if (c.checked) L.above = true; else L.above = false; changed(); renderSide(); };
        return c;
      })()),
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
          h('button', { class: 'btn small', onclick: () => void exportMenu() }, 'Exportar…')),
        h('div', { class: 'ak-row', style: { marginTop: '6px' } },
          smallBtn('upload', 'Terrenos do tileset.json', () => void importTilesetJson()),
          smallBtn('download', 'Gravar propriedades no tileset.json', () => void saveTilesetJson()))),
      section('Tilesets', smallBtn('plus', 'Adicionar tileset', () => void addTileset()), ...tsList));
  }

  /* -------------------------------------------------------------- load */
  renderTop(); renderSide();
  (async () => {
    try {
      try { diskText = await readText(ctx, file); } catch { diskText = ''; }
      map = normalizeTilemap(await readJSON<Partial<TilemapFile>>(ctx, file, () => newTilemap()));
      // existing maps keep their border convention (art maps close it, draft maps open it)
      if (map.autotile?.edgeConnects === undefined && typeof map.properties.bordaConecta !== 'boolean') {
        const guess = inferEdgeConnects(map);
        if (guess !== undefined) map.autotile = { ...(map.autotile ?? {}), edgeConnects: guess };
      }
      loaded = true;
      layerIdx = Math.max(0, map.layers.findIndex((l) => l.type === 'tile' && !l.collision));
      view.fit(map.width * TW(), map.height * TH());
      await ensureImages();
      if (map.tilesets.length) stamp = { w: 1, h: 1, gids: [map.tilesets[0].firstGid] };
      renderSide(); updateInfo();
      void buildFrameIndex();
    } catch (e: any) {
      fill(stage, h('div', { class: 'ak-empty' }, h('b', null, 'JSON inválido'), h('span', { class: 'ak-err' }, String(e?.message ?? e))));
    }
  })();

  const themeChanged = ctx.events.on('settings:changed', () => view.render());
  // another tool wrote this file (e.g. the scene editor editing the object layer): reload when we have nothing pending
  const external = ctx.events.on('fs:changed', (e: { path: string; kind: string }) => {
    if (!loaded || e.kind !== 'write' || e.path !== ctx.project.abs(file)) return;
    void readText(ctx, file).then((t) => {
      if (t === diskText) return;
      if (saver.dirty) { ctx.notify.warn(`${baseOf(file)} mudou fora do editor; as suas alterações pendentes serão gravadas por cima`); return; }
      try {
        snapshot();
        map = normalizeTilemap(JSON.parse(t));
        diskText = t;
        layerIdx = Math.min(layerIdx, map.layers.length - 1);
        selObj = null; region = null; block = null; blockPreview = null; renderRegionBar(); spriteCache.clear();
        void ensureImages(); view.render(); renderSide(); updateInfo();
      } catch { /* half-written file: the next write event will bring the full text */ }
    });
  });
  return { dispose() {
    themeChanged.dispose();
    external.dispose();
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
