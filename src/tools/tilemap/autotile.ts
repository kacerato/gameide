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
export const corners = [
  {dx:1, dy:-1, bit:16, pair:3, text:'nordeste'}, {dx:1, dy:1, bit:32, pair:6, text:'sudeste'},
  {dx:-1, dy:1, bit:64, pair:12, text:'sudoeste'}, {dx:-1, dy:-1, bit:128, pair:9, text:'noroeste'},
];
export const neighbors = [...steps, ...corners];
const full = (mask: number) => corners.reduce((m,c) => (m & c.pair) === c.pair ? m | c.bit : m, mask);
export const blobOrder = Array.from({length:16}, (_,i) => full(i));
for (let mask=0; mask<256; mask++) {
  if ((mask & full(mask & 15)) === mask && !blobOrder.includes(mask)) blobOrder.push(mask);
}

/** A blob retains the original sixteen cardinal entries as its first page. */
export function blobFor(ts: Tileset, terrain: Terrain) {
  const b = ts.blob;
  if (!b || b.type !== terrain || !b.indices || !Array.isArray(b.fills) ||
      !Number.isInteger(b.frames) || b.frames < 1 || Object.keys(b.indices).length !== blobOrder.length) return;
  const bases = [...blobOrder.map(mask => b.indices[mask]), ...b.fills];
  if (new Set(bases).size !== bases.length ||
      !bases.every(i => Number.isInteger(i) && i >= 0 && i % b.frames === 0 && i+b.frames <= ts.tileCount)) return;
  return b;
}
type Family = { cardinal: number[]; corners?: Map<number, number>; fills?: Set<number> };

export function terrainIndex(map: TilemapFile) {
  const byId = new Map<number, Family>();
  for (const ts of map.tilesets) {
    for (const terrain of terrains) {
      const local = ts.terrainRules?.[terrain];
      if (!valid(local, ts)) continue;
      const gids = local.map(n => n + ts.firstGid);
      const family: Family = {cardinal:gids};
      for (const gid of gids) byId.set(gid, family);
      const b = blobFor(ts, terrain);
      if (!b) continue;
      const bases = [...Object.values(b.indices), ...b.fills];
      family.corners = new Map(blobOrder.map(mask => [mask, ts.firstGid+b.indices[mask]]));
      family.fills = new Set(b.fills.map(i => ts.firstGid+i));
      for (const i of bases) for (let t=0; t<b.frames; t++) byId.set(ts.firstGid+i+t, family);
    }
  }
  return byId;
}

/** Resolve diagonals only after both adjoining sides have connected. */
export function retile(map: TilemapFile, layer: TileLayer, index: ReturnType<typeof terrainIndex>, x: number, y: number) {
  if (layer.collision || x < 0 || x >= map.width || y < 0 || y >= map.height) return;
  const n = y * map.width + x;
  const family = index.get(layer.data[n]);
  if (!family) return;
  let mask = 0;
  for (const step of family.corners ? neighbors : steps) {
    if ('pair' in step && typeof step.pair === 'number' && (mask & step.pair) !== step.pair) continue;
    const { dx, dy, bit } = step;
    const cx = x + dx, cy = y + dy;
    if (cx >= 0 && cy >= 0 && cx < map.width && cy < map.height &&
      index.get(layer.data[cy * map.width + cx]) === family) mask |= bit;
  }
  if (mask === 255 && family.fills?.has(layer.data[n])) return;
  layer.data[n] = family.corners?.get(mask) ?? family.cardinal[mask & 15];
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
  const b = blobFor(ts, type);
  if (b) {
    const available = new Set(Object.values(b.indices));
    if (rule.length !== blobOrder.length || new Set(rule).size !== rule.length || rule.some(id => !available.has(id))) return;
    b.indices = Object.fromEntries(blobOrder.map((mask,i) => [mask, rule[i]]));
    (ts.terrainRules ??= {})[type] = rule.slice(0,16);
    retileAll(map);
    return;
  }
  if (!valid(rule, ts)) return;
  if (valid(old, ts)) {
    if (rule.every((id,i) => old[i] === id)) return;
    const ids = new Set(old.map(i => ts.firstGid + i));
    for (const layer of map.layers) {
      if (layer.type !== 'tile' || layer.collision) continue;
      for (let i = 0; i < layer.data.length; i++) if (ids.has(layer.data[i])) layer.data[i] = ts.firstGid + rule[0];
    }
  }
  (ts.terrainRules ??= {})[type] = rule;
  retileAll(map);
}
