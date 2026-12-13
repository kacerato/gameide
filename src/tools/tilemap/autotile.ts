import type { TileLayer, TilemapFile, Tileset } from './model';

export const names = { grass: 'Grama', dirt: 'Terra', water: 'Água' };
export type Terrain = keyof typeof names;
export const terrains = Object.keys(names) as Terrain[];
export type TerrainRules = Partial<Record<Terrain, number[]>>;
export const steps = [
  { dx: 0, dy: -1, bit: 1, text: 'norte' },
  { dx: 1, dy: 0, bit: 2, text: 'leste' },
  { dx: 0, dy: 1, bit: 4, text: 'sul' },
  { dx: -1, dy: 0, bit: 8, text: 'oeste' },
];

export function valid(rule: number[] | undefined, ts: Tileset): rule is number[] {
  return !!rule && Array.isArray(rule) && rule.length === 16 &&
    rule.every(i => Number.isInteger(i) && i >= 0 && i < ts.tileCount);
}
export function terrainIndex(map: TilemapFile) {
  const byId = new Map<number, number[]>();
  for (const ts of map.tilesets) {
    for (const terrain of terrains) {
      const local = ts.terrainRules?.[terrain];
      if (!valid(local, ts)) continue;
      const gids = local.map(n => n + ts.firstGid);
      for (const gid of gids) byId.set(gid, gids);
    }
  }
  return byId;
}

/** One family of 16 variants per terrain. Save only real tile IDs, so exports
 * and scene previews see exactly the image that was painted. */
export function retile(map: TilemapFile, layer: TileLayer, index: ReturnType<typeof terrainIndex>, x: number, y: number) {
  if (layer.collision || x < 0 || x >= map.width || y < 0 || y >= map.height) return;
  const n = y * map.width + x;
  const family = index.get(layer.data[n]);
  if (!family) return;
  let mask = 0;
  for (const { dx, dy, bit } of steps) {
    const cx = x + dx, cy = y + dy;
    if (cx >= 0 && cy >= 0 && cx < map.width && cy < map.height &&
      index.get(layer.data[cy * map.width + cx]) === family) mask |= bit;
  }
  layer.data[n] = family[mask];
}

export function retileAll(map: TilemapFile) {
  const index = terrainIndex(map);
  if (!index.size) return;
  for (const layer of map.layers) {
    if (layer.type !== 'tile' || layer.collision) continue;
    for (let i = 0; i < layer.data.length; i++) {
      if (index.has(layer.data[i])) retile(map, layer, index, i % map.width, Math.floor(i / map.width));
    }
  }
}

export function assignRule(map: TilemapFile, ts: Tileset, type: Terrain, rule: number[]) {
  const old = ts.terrainRules?.[type];
  if (valid(old, ts)) {
    const ids = new Set(old.map(i => ts.firstGid + i));
    for (const layer of map.layers) {
      if (layer.type !== 'tile' || layer.collision) continue;
      for (let i = 0; i < layer.data.length; i++) if (ids.has(layer.data[i])) layer.data[i] = ts.firstGid + rule[0];
    }
  }
  (ts.terrainRules ??= {})[type] = rule;
  retileAll(map);
}
