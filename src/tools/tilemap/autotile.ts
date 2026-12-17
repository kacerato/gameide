import type { TileLayer, TilemapFile, Tileset } from './model';

/** Built-in terrain kit names (terrain-kit.ts). Tilesets may define any other key. */
export const names: Record<string, string> = { grass: 'Grama', dirt: 'Terra', water: 'Água' };
export type Terrain = 'grass' | 'dirt' | 'water';
export const terrains: Terrain[] = ['grass', 'dirt', 'water'];
/** terrain key -> 16 local tile indices (4-neighbor masks) */
export type TerrainRules = Record<string, number[]>;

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
  { dx: 1, dy: -1, bit: 16, pair: 3, text: 'nordeste' }, { dx: 1, dy: 1, bit: 32, pair: 6, text: 'sudeste' },
  { dx: -1, dy: 1, bit: 64, pair: 12, text: 'sudoeste' }, { dx: -1, dy: -1, bit: 128, pair: 9, text: 'noroeste' },
];
export const neighbors = [...steps, ...corners];
const full = (mask: number) => corners.reduce((m, c) => (m & c.pair) === c.pair ? m | c.bit : m, mask);
/** the 47 blob masks; the first 16 are the cardinal masks with every possible corner filled */
export const blobOrder = Array.from({ length: 16 }, (_, i) => full(i));
for (let mask = 0; mask < 256; mask++) {
  if ((mask & full(mask & 15)) === mask && !blobOrder.includes(mask)) blobOrder.push(mask);
}

/** A blob retains the original sixteen cardinal entries as its first page. */
export function blobFor(ts: Tileset, terrain: string) {
  const b = ts.blob;
  if (!b || b.type !== terrain || !b.indices || !Array.isArray(b.fills) ||
      !Number.isInteger(b.frames) || b.frames < 1 || Object.keys(b.indices).length !== blobOrder.length) return;
  const bases = [...blobOrder.map(mask => b.indices[mask]), ...b.fills];
  if (new Set(bases).size !== bases.length ||
      !bases.every(i => Number.isInteger(i) && i >= 0 && i % b.frames === 0 && i + b.frames <= ts.tileCount)) return;
  return b;
}

/* ------------------------------------------------------------ terrain catalog */

/** One paintable terrain, defined by a tileset (no fixed list). */
export interface TerrainDef {
  /** unique key inside the map: tileset id, or "tilesetId:ruleKey" for multi-terrain tilesets */
  key: string;
  name: string;
  ts: Tileset;
  /** key inside ts.terrainRules / ts.blob.type */
  rule: string;
  /** 16 cardinal local indices */
  cardinal: number[];
  blob?: NonNullable<Tileset['blob']>;
}

const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'tileset';
export const tilesetKey = (ts: Tileset) => ts.id ?? slug(ts.name);

export function terrainDefs(map: Pick<TilemapFile, 'tilesets'>): TerrainDef[] {
  const out: TerrainDef[] = [];
  for (const ts of map.tilesets) {
    const id = tilesetKey(ts);
    const b = ts.blob ? blobFor(ts, ts.blob.type) : undefined;
    if (b) {
      const rule = ts.terrainRules?.[b.type];
      out.push({ key: id, name: ts.terrainNames?.[b.type] ?? ts.name, ts, rule: b.type, blob: b,
        cardinal: valid(rule, ts) ? rule : blobOrder.slice(0, 16).map(m => b.indices[m]) });
    }
    const rules = Object.entries(ts.terrainRules ?? {}).filter(([k, r]) => !(b && k === b.type) && valid(r, ts));
    for (const [k, r] of rules) {
      out.push({ key: rules.length === 1 && !b ? id : `${id}:${k}`, name: ts.terrainNames?.[k] ?? (rules.length === 1 && !b && !names[k] ? ts.name : names[k] ?? k), ts, rule: k, cardinal: r });
    }
  }
  return out;
}

type Family = { def: TerrainDef; cardinal: number[]; corners?: Map<number, number>; fills?: Set<number> };

export function terrainIndex(map: Pick<TilemapFile, 'tilesets'>) {
  const byId = new Map<number, Family>();
  for (const def of terrainDefs(map)) {
    const ts = def.ts;
    const family: Family = { def, cardinal: def.cardinal.map(n => n + ts.firstGid) };
    for (const gid of family.cardinal) byId.set(gid, family);
    const b = def.blob;
    if (!b) continue;
    family.corners = new Map(blobOrder.map(mask => [mask, ts.firstGid + b.indices[mask]]));
    family.fills = new Set(b.fills.map(i => ts.firstGid + i));
    for (const i of [...Object.values(b.indices), ...b.fills]) for (let t = 0; t < b.frames; t++) byId.set(ts.firstGid + i + t, family);
  }
  return byId;
}

export const edgeConnects = (map: TilemapFile) => map.autotile?.edgeConnects ?? (typeof map.properties?.bordaConecta === 'boolean' ? map.properties.bordaConecta : true);

/**
 * Guess how an existing map treated its border from the pieces already on it:
 * terrain cells on the edge whose piece "opens" outward mean the border
 * connected. Returns undefined when the map has no evidence either way.
 */
export function inferEdgeConnects(map: TilemapFile): boolean | undefined {
  const index = terrainIndex(map);
  if (!index.size) return undefined;
  const maskOf = new Map<number, number>();
  for (const fam of new Set(index.values())) {
    fam.cardinal.forEach((gid, m) => { if (!maskOf.has(gid)) maskOf.set(gid, m); });
    fam.corners?.forEach((gid, m) => maskOf.set(gid, m));
    fam.fills?.forEach((gid) => maskOf.set(gid, 255));
  }
  let open = 0, closed = 0;
  for (const l of map.layers) {
    if (l.type !== 'tile' || l.collision) continue;
    for (let i = 0; i < l.data.length; i++) {
      const m = maskOf.get(l.data[i]);
      if (m === undefined) continue;
      const x = i % map.width, y = Math.floor(i / map.width);
      const out = (y === 0 ? 1 : 0) | (x === map.width - 1 ? 2 : 0) | (y === map.height - 1 ? 4 : 0) | (x === 0 ? 8 : 0);
      if (!out) continue;
      if ((m & out) === out) open++; else closed++;
    }
  }
  if (!open && !closed) return undefined;
  return open >= closed;
}

/** Resolve diagonals only after both adjoining sides have connected. */
export function retile(map: TilemapFile, layer: TileLayer, index: ReturnType<typeof terrainIndex>, x: number, y: number) {
  if (layer.collision || x < 0 || x >= map.width || y < 0 || y >= map.height) return;
  const n = y * map.width + x;
  const family = index.get(layer.data[n]);
  if (!family) return;
  const edge = edgeConnects(map);
  let mask = 0;
  for (const step of family.corners ? neighbors : steps) {
    if ('pair' in step && typeof step.pair === 'number' && (mask & step.pair) !== step.pair) continue;
    const { dx, dy, bit } = step;
    const cx = x + dx, cy = y + dy;
    const inside = cx >= 0 && cy >= 0 && cx < map.width && cy < map.height;
    if (inside ? index.get(layer.data[cy * map.width + cx]) === family : edge) mask |= bit;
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

/** retile only a rectangle (plus a 1-cell border) of one layer */
export function retileRect(map: TilemapFile, layer: TileLayer, index: ReturnType<typeof terrainIndex>, x0: number, y0: number, x1: number, y1: number) {
  for (let y = y0 - 1; y <= y1 + 1; y++) for (let x = x0 - 1; x <= x1 + 1; x++) retile(map, layer, index, x, y);
}

/** the tile placed by the terrain brush before neighbours are resolved (fully connected piece) */
export function terrainBase(def: TerrainDef): number {
  return def.ts.firstGid + (def.blob ? def.blob.indices[255] : def.cardinal[15]);
}

export function assignRule(map: TilemapFile, ts: Tileset, type: string, rule: number[]) {
  const old = ts.terrainRules?.[type];
  const b = blobFor(ts, type);
  if (b) {
    const available = new Set(Object.values(b.indices));
    if (rule.length !== blobOrder.length || new Set(rule).size !== rule.length || rule.some(id => !available.has(id))) return;
    b.indices = Object.fromEntries(blobOrder.map((mask, i) => [mask, rule[i]]));
    (ts.terrainRules ??= {})[type] = rule.slice(0, 16);
    retileAll(map);
    return;
  }
  if (!valid(rule, ts)) return;
  if (valid(old, ts)) {
    if (rule.every((id, i) => old[i] === id)) return;
    const ids = new Set(old.map(i => ts.firstGid + i));
    for (const layer of map.layers) {
      if (layer.type !== 'tile' || layer.collision) continue;
      for (let i = 0; i < layer.data.length; i++) if (ids.has(layer.data[i])) layer.data[i] = ts.firstGid + rule[0];
    }
  }
  (ts.terrainRules ??= {})[type] = rule;
  retileAll(map);
}
