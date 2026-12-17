import { retileRect, terrainIndex } from './autotile';
import type { MapObject, TilemapFile } from './model';

export interface TileRegion { ax: number; ay: number; bx: number; by: number }
export interface Cell { x: number; y: number }
interface TileChange { from: number; to: number; x: number; y: number; gid: number }
type LayerMove =
  | { type: 'tile'; id: number; collision: boolean; cells: TileChange[] }
  | { type: 'object'; id: number; objects: MapObject[] };
type MovePlan = { ok: true; layers: LayerMove[]; dx: number; dy: number; overwritten: number; objects: number } |
  { ok: false; reason: string };

function inside(r: TileRegion, x: number, y: number) {
  return x >= r.ax && y >= r.ay && x <= r.bx && y <= r.by;
}
function bounds(map: TilemapFile, r: TileRegion) {
  return [r.ax, r.ay, r.bx, r.by].every(Number.isInteger)
    && r.ax >= 0 && r.ay >= 0 && r.bx >= r.ax && r.by >= r.ay && r.bx < map.width && r.by < map.height;
}
function shift(r: TileRegion, dx: number, dy: number): TileRegion {
  return { ax: r.ax + dx, ay: r.ay + dy, bx: r.bx + dx, by: r.by + dy };
}

/** Prepare without editing: holes stay transparent and overlapping source/destination is safe. */
export function planBlockMove(map: TilemapFile, src: TileRegion, dest: Cell, layerIds: ReadonlySet<number>): MovePlan {
  const dx = dest.x - src.ax, dy = dest.y - src.ay;
  if (!bounds(map, src)) return { ok: false, reason: 'Selecione uma região dentro do mapa.' };
  if (!bounds(map, shift(src, dx, dy))) return { ok: false, reason: 'O bloco não cabe no destino.' };
  if (!dx && !dy) return { ok: false, reason: 'Escolha um destino diferente da origem.' };
  const layers: LayerMove[] = [];
  let overwritten = 0, objects = 0;
  const px = dx * map.tileWidth, py = dy * map.tileHeight;
  for (const layer of map.layers) {
    if (!layerIds.has(layer.id)) continue;
    if (layer.type === 'tile') {
      const cells: TileChange[] = [];
      for (let y = src.ay; y <= src.by; y++) for (let x = src.ax; x <= src.bx; x++) {
        const from = y * map.width + x;
        const gid = layer.data[from];
        if (!gid) continue;
        const nx = x + dx, ny = y + dy, to = ny * map.width + nx;
        if (layer.data[to] && !inside(src, nx, ny) && layer.data[to] !== gid) overwritten++;
        cells.push({ from, to, x: nx, y: ny, gid });
      }
      if (cells.length) layers.push({ type: 'tile', id: layer.id, collision: layer.collision, cells });
    } else {
      // Use the anchor rather than the sprite's drawn extents (which may overhang the selection).
      const picked = layer.objects.filter(o => inside(src, Math.floor(o.x / map.tileWidth), Math.floor(o.y / map.tileHeight)));
      if (!picked.length) continue;
      const translated = picked.map(o => ({ ...o, x: o.x + px, y: o.y + py }));
      // Some maps author a boundary/portal straddling the edge. Moving an existing overhang along
      // that edge is okay; prevent introducing a new one.
      if (translated.some((o, i) => {
        const prev = picked[i];
        const overflowX = map.width * map.tileWidth, overflowY = map.height * map.tileHeight;
        return o.x + o.width > Math.max(overflowX, prev.x + prev.width)
          || o.y + o.height > Math.max(overflowY, prev.y + prev.height);
      })) return { ok: false, reason: 'Ao menos um objeto passaria da borda do mapa.' };
      layers.push({ type: 'object', id: layer.id, objects: translated });
      objects += picked.length;
    }
  }
  if (!layers.length) return { ok: false, reason: 'Nenhum tile ou objeto nas camadas selecionadas.' };
  return { ok: true, layers, dx, dy, overwritten, objects };
}

/** Returns a new map, so an error or cancelled preview never erases the source. */
export function moveBlock(map: TilemapFile, src: TileRegion, dest: Cell, layerIds: ReadonlySet<number>) {
  const plan = planBlockMove(map, src, dest, layerIds);
  if (!plan.ok) return plan;
  const dst = shift(src, plan.dx, plan.dy);
  const index = terrainIndex(map);
  const changes = new Map(plan.layers.map(l => [l.id, l]));
  const layers = map.layers.map(l => {
    const change = changes.get(l.id);
    if (l.type === 'tile' && change?.type === 'tile') {
      const updated = { ...l, data: l.data.slice() };
      // Read all source cells in the plan first, clear sources, then place the snapshot.
      for (const tile of change.cells) updated.data[tile.from] = 0;
      for (const tile of change.cells) updated.data[tile.to] = tile.gid;
      if (!l.collision) {
        retileRect(map, updated, index, src.ax, src.ay, src.bx, src.by);
        retileRect(map, updated, index, dst.ax, dst.ay, dst.bx, dst.by);
      }
      return updated;
    }
    if (l.type === 'object' && change?.type === 'object') {
      const moved = new Map(change.objects.map(o => [o.id, o]));
      return { ...l, objects: l.objects.map(o => moved.get(o.id) ?? o) };
    }
    return l;
  });
  return { ok: true as const, map: { ...map, layers } };
}
