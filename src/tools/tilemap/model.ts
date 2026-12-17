import { relativeTo, resolveFrom } from '../asset-kit/io';
import { retileAll, terrainIndex, type TerrainRules } from './autotile';

export interface Tileset {
  name: string;
  /** project-relative image path */
  image: string;
  imageWidth: number; imageHeight: number;
  tileWidth: number; tileHeight: number;
  margin: number; spacing: number;
  columns: number; tileCount: number;
  firstGid: number;
  /** Optional four-neighbor masks. Values are local tile indices, independent of firstGid. */
  terrainRules?: TerrainRules;
  /** Optional 47-tile family. Diagonal bits NE, SE, SW, NW follow the cardinal bits. */
  blob?: {type: string; indices: Record<number, number>; fills: number[]; frames: number; fps: number};
  /** stable id from tileset.json (terrain id for one-terrain tilesets) */
  id?: string;
  /** display names of terrainRules keys (any key is a terrain, not only grass/dirt/water) */
  terrainNames?: Record<string, string>;
  /** properties of every tile of this tileset (solid, platform, ladder, spike, water…) */
  properties?: Record<string, PropValue>;
  /** properties per terrain key (multi-terrain tilesets) */
  terrainProperties?: Record<string, Record<string, PropValue>>;
  /** properties per local tile index */
  tileProperties?: Record<string, Record<string, PropValue>>;
}

/** standard per-tile flags understood by the editor (collision sync) and exporters */
export const TILE_FLAGS = [
  { key: 'solid', label: 'Sólido' },
  { key: 'platform', label: 'Plataforma' },
  { key: 'ladder', label: 'Escada' },
  { key: 'spike', label: 'Espinho' },
  { key: 'water', label: 'Água' },
] as const;
export type PropValue = string | number | boolean;
export interface MapObject { id: number; name: string; type: string; x: number; y: number; width: number; height: number; properties: Record<string, PropValue> }
export interface TileLayer { id: number; name: string; type: 'tile'; visible: boolean; opacity: number; collision: boolean; data: number[]; /** drawn over entities (roofs, treetops) */ above?: boolean }
export interface ObjectLayer { id: number; name: string; type: 'object'; visible: boolean; opacity: number; color: string; objects: MapObject[] }
export type MapLayer = TileLayer | ObjectLayer;

export interface TilemapFile {
  format: 'gameide-tilemap';
  version: 1;
  width: number; height: number;
  tileWidth: number; tileHeight: number;
  background: string;
  tilesets: Tileset[];
  layers: MapLayer[];
  nextLayerId: number;
  nextObjectId: number;
  properties: Record<string, PropValue>;
  /** autotile options: map border counts as the same terrain (default true) */
  autotile?: { edgeConnects?: boolean };
}

export const ABOVE_NAME = /^(acima|above|topo|frente|overlay|sobre)/i;

export function newTilemap(w = 30, h = 20, tw = 16, th = 16): TilemapFile {
  return {
    format: 'gameide-tilemap', version: 1, width: w, height: h, tileWidth: tw, tileHeight: th, background: '#20242c', tilesets: [],
    layers: [
      { id: 1, name: 'Chão', type: 'tile', visible: true, opacity: 1, collision: false, data: new Array(w * h).fill(0) },
      { id: 2, name: 'Colisão', type: 'tile', visible: true, opacity: 0.5, collision: true, data: new Array(w * h).fill(0) },
      { id: 3, name: 'Objetos', type: 'object', visible: true, opacity: 1, color: '#4fa3ff', objects: [] },
    ],
    nextLayerId: 4, nextObjectId: 1, properties: {},
  };
}

export function normalizeTilemap(m: Partial<TilemapFile>): TilemapFile {
  const d = newTilemap(m.width ?? 30, m.height ?? 20, m.tileWidth ?? 16, m.tileHeight ?? 16);
  const n = (m.width ?? d.width) * (m.height ?? d.height);
  return {
    ...d, ...m,
    tilesets: m.tilesets ?? [],
    layers: (m.layers ?? d.layers).map((l) => l.type === 'object'
      ? { ...l, color: l.color ?? '#4fa3ff', objects: (l.objects ?? []).map((o) => ({ ...o, properties: o.properties ?? {} })) }
      : { ...l, collision: !!l.collision, ...(l.above === undefined && !l.collision && ABOVE_NAME.test(l.name) ? { above: true } : {}), data: l.data?.length === n ? l.data : [...(l.data ?? []), ...new Array(Math.max(0, n - (l.data?.length ?? 0))).fill(0)].slice(0, n) }),
    properties: m.properties ?? {},
    format: 'gameide-tilemap', version: 1,
  };
}

type TerrainIndex = ReturnType<typeof terrainIndex>;

function inheritedTileProps(ts: Tileset, gid: number, index: TerrainIndex): Record<string, PropValue> {
  const family = index.get(gid)?.def;
  const terrain = family?.ts === ts ? ts.terrainProperties?.[family.rule] : undefined;
  return { ...ts.properties, ...terrain };
}

/** Effective properties: tileset < terrain (including blob variants and frames) < individual tile. */
export function tileProps(map: TilemapFile, gid: number, index?: TerrainIndex): Record<string, PropValue> {
  const ts = tilesetFor(map, gid);
  if (!ts) return {};
  return {
    ...(ts.terrainProperties ? inheritedTileProps(ts, gid, index ?? terrainIndex(map)) : ts.properties),
    ...ts.tileProperties?.[gid - ts.firstGid],
  };
}

/** True when some visible-or-not drawable tile layer has a solid tile at cell index k. */
export function solidCell(map: TilemapFile, k: number, index?: TerrainIndex): boolean {
  for (const l of map.layers) if (l.type === 'tile' && !l.collision && l.data[k] && tileProps(map, l.data[k], index).solid === true) return true;
  return false;
}

/**
 * Stable, diff-friendly JSON: 2-space indentation, one map row per line in
 * tile layers, keys in the order they were loaded.
 */
export function stringifyMap(map: TilemapFile): string {
  const rows = new Map<string, string>();
  const tmp = { ...map, layers: map.layers.map((l, i) => {
    if (l.type !== 'tile') return l;
    const key = `@@rows${i}@@`;
    const lines: string[] = [];
    for (let r = 0; r < l.data.length; r += map.width) lines.push('        ' + l.data.slice(r, r + map.width).join(', '));
    rows.set(key, lines.length ? '[\n' + lines.join(',\n') + '\n      ]' : '[]');
    return { ...l, data: key };
  }) };
  let out = JSON.stringify(tmp, null, 2);
  for (const [k, v] of rows) out = out.replace(`"${k}"`, v);
  return out + '\n';
}

export function tilesetFor(map: TilemapFile, gid: number): Tileset | undefined {
  let best: Tileset | undefined;
  for (const ts of map.tilesets) if (gid >= ts.firstGid && (!best || ts.firstGid > best.firstGid)) best = ts;
  return best && gid < best.firstGid + best.tileCount ? best : undefined;
}

export function tileRect(ts: Tileset, local: number): { x: number; y: number; w: number; h: number } {
  const col = local % ts.columns, row = Math.floor(local / ts.columns);
  return { x: ts.margin + col * (ts.tileWidth + ts.spacing), y: ts.margin + row * (ts.tileHeight + ts.spacing), w: ts.tileWidth, h: ts.tileHeight };
}

export function computeTilesetGrid(ts: Pick<Tileset, 'imageWidth' | 'imageHeight' | 'tileWidth' | 'tileHeight' | 'margin' | 'spacing'>): { columns: number; tileCount: number } {
  const columns = Math.max(1, Math.floor((ts.imageWidth - 2 * ts.margin + ts.spacing) / (ts.tileWidth + ts.spacing)));
  const rows = Math.max(1, Math.floor((ts.imageHeight - 2 * ts.margin + ts.spacing) / (ts.tileHeight + ts.spacing)));
  return { columns, tileCount: columns * rows };
}

/** reassign firstGids sequentially and remap layer data; tiles of removed tilesets become 0 */
export function relayoutTilesets(map: TilemapFile, newList: Tileset[]): void {
  const oldOf = new Map(newList.map((t) => [t, t.firstGid]));
  let next = 1;
  const remap = new Map<number, number>(); // old firstGid -> delta
  for (const ts of newList) { remap.set(oldOf.get(ts)!, next - oldOf.get(ts)!); ts.firstGid = next; next += ts.tileCount; }
  const oldSets = map.tilesets.map((t) => ({ first: oldOf.get(t) ?? t.firstGid, count: t.tileCount, kept: newList.includes(t) }));
  for (const l of map.layers) {
    if (l.type !== 'tile' || l.collision) continue;
    l.data = l.data.map((g) => {
      if (!g) return 0;
      const s = oldSets.find((o) => g >= o.first && g < o.first + o.count);
      if (!s || !s.kept) return 0;
      return g + (remap.get(s.first) ?? 0);
    });
  }
  map.tilesets = newList;
}

export function resizeMap(map: TilemapFile, w: number, h: number): void {
  for (const l of map.layers) {
    if (l.type !== 'tile') continue;
    const out = new Array(w * h).fill(0);
    for (let y = 0; y < Math.min(h, map.height); y++) for (let x = 0; x < Math.min(w, map.width); x++) out[y * w + x] = l.data[y * map.width + x];
    l.data = out;
  }
  map.width = w; map.height = h;
  retileAll(map);
}

/* ================================================================ Tiled export */

function tiledProps(p: Record<string, PropValue>): { name: string; type: string; value: PropValue }[] {
  return Object.entries(p).map(([name, value]) => ({ name, type: typeof value === 'boolean' ? 'bool' : typeof value === 'number' ? (Number.isInteger(value) ? 'int' : 'float') : 'string', value }));
}

const GAMEIDE_MAP = 'gameide:autotile:v1';
const GAMEIDE_TERRAIN = 'gameide:terrain:v1';

function tilesetExportProperties(ts: Tileset): Record<string, PropValue> {
  const { id, blob, terrainRules, terrainNames, terrainProperties } = ts;
  if (id == null && !blob && !terrainRules && !terrainNames && !terrainProperties) return ts.properties ?? {};
  // The public tile values remain authoritative if edited in Tiled. Keep only which were explicit.
  const overrides = Object.fromEntries(Object.entries(ts.tileProperties ?? {}).map(([i, props]) => [i, Object.keys(props)]));
  return {
    ...ts.properties,
    [GAMEIDE_TERRAIN]: JSON.stringify({ id, blob, terrainRules, terrainNames, terrainProperties, overrides }),
  };
}

/** Standard properties for other Tiled readers, plus individual overrides to preserve inheritance. */
function tilePropEntries(map: TilemapFile, ts: Tileset, index: TerrainIndex): [number, Record<string, PropValue>][] {
  const out: [number, Record<string, PropValue>][] = [];
  if (!ts.terrainProperties && !ts.tileProperties) return out;
  for (let i = 0; i < ts.tileCount; i++) {
    const all = inheritedTileProps(ts, ts.firstGid + i, index);
    const own = { ...Object.fromEntries(Object.entries(all).filter(([k, v]) => ts.properties?.[k] !== v)), ...ts.tileProperties?.[i] };
    if (Object.keys(own).length) out.push([i, own]);
  }
  return out;
}

/** Tiled JSON map object (images relative to `mapRel`) */
export function toTiled(map: TilemapFile, mapRel: string): any {
  const index = terrainIndex(map);
  return {
    type: 'map', version: '1.10', tiledversion: '1.10.2', orientation: 'orthogonal', renderorder: 'right-down', infinite: false,
    width: map.width, height: map.height, tilewidth: map.tileWidth, tileheight: map.tileHeight,
    backgroundcolor: map.background, nextlayerid: map.nextLayerId, nextobjectid: map.nextObjectId, compressionlevel: -1,
    properties: tiledProps(map.autotile ? { ...map.properties, [GAMEIDE_MAP]: JSON.stringify(map.autotile) } : map.properties),
    tilesets: map.tilesets.map((ts) => {
      const entries = tilePropEntries(map, ts, index);
      const properties = tiledProps(tilesetExportProperties(ts));
      return {
        firstgid: ts.firstGid, name: ts.name, image: relativeTo(mapRel, ts.image), imagewidth: ts.imageWidth, imageheight: ts.imageHeight,
        tilewidth: ts.tileWidth, tileheight: ts.tileHeight, margin: ts.margin, spacing: ts.spacing, columns: ts.columns, tilecount: ts.tileCount,
        ...(properties.length ? { properties } : {}),
        ...(entries.length ? { tiles: entries.map(([id, p]) => ({ id, properties: tiledProps(p) })) } : {}),
      };
    }),
    layers: map.layers.map((l) => l.type === 'tile'
      ? {
        id: l.id, name: l.name, type: 'tilelayer', x: 0, y: 0, width: map.width, height: map.height, opacity: l.opacity, visible: l.visible,
        // collision cells store 1; give them the first tile so engines see a solid cell
        data: l.collision ? l.data.map((v) => (v ? 1 : 0)) : l.data,
        properties: tiledProps({ collision: l.collision, ...(l.above === undefined ? {} : { above: l.above }) }),
      }
      : {
        id: l.id, name: l.name, type: 'objectgroup', draworder: 'topdown', x: 0, y: 0, opacity: l.opacity, visible: l.visible, color: l.color,
        objects: l.objects.map((o) => ({ id: o.id, name: o.name, type: o.type, class: o.type, x: o.x, y: o.y, width: o.width, height: o.height, rotation: 0, visible: true, properties: tiledProps(o.properties) })),
      }),
  };
}

function luaValue(v: any, indent: string): string {
  if (v === null || v === undefined) return 'nil';
  if (typeof v === 'string') return JSON.stringify(v);
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  const inner = indent + '  ';
  if (Array.isArray(v)) {
    if (v.every((x) => typeof x === 'number')) {
      const rows: string[] = [];
      for (let i = 0; i < v.length; i += 40) rows.push(v.slice(i, i + 40).join(', '));
      return '{\n' + rows.map((r) => inner + r).join(',\n') + '\n' + indent + '}';
    }
    return '{\n' + v.map((x) => inner + luaValue(x, inner)).join(',\n') + '\n' + indent + '}';
  }
  const ents = Object.entries(v).filter(([, x]) => x !== undefined);
  if (!ents.length) return '{}';
  return '{\n' + ents.map(([k, x]) => inner + (/^[A-Za-z_][A-Za-z0-9_]*$/.test(k) ? k : `[${JSON.stringify(k)}]`) + ' = ' + luaValue(x, inner)).join(',\n') + '\n' + indent + '}';
}

/** Tiled Lua export format (loadable by STI: sti("map.lua")) */
export function toTiledLua(map: TilemapFile, mapRel: string): string {
  const t = toTiled(map, mapRel);
  const propsObj = (arr: { name: string; value: PropValue }[]) => Object.fromEntries(arr.map((p) => [p.name, p.value]));
  const lua = {
    version: '1.10', luaversion: '5.1', tiledversion: '1.10.2', class: '', orientation: 'orthogonal', renderorder: 'right-down',
    width: t.width, height: t.height, tilewidth: t.tilewidth, tileheight: t.tileheight, nextlayerid: t.nextlayerid, nextobjectid: t.nextobjectid,
    properties: propsObj(t.properties),
    tilesets: t.tilesets.map((ts: any) => ({ ...ts, class: '', objectalignment: 'unspecified', tilerendersize: 'tile', fillmode: 'stretch', tileoffset: { x: 0, y: 0 }, grid: { orientation: 'orthogonal', width: ts.tilewidth, height: ts.tileheight }, properties: propsObj(ts.properties ?? []), wangsets: [], tilecount: ts.tilecount, tiles: (ts.tiles ?? []).map((tile: any) => ({ ...tile, properties: propsObj(tile.properties ?? []) })) })),
    layers: t.layers.map((l: any) => l.type === 'tilelayer'
      ? { ...l, class: '', offsetx: 0, offsety: 0, parallaxx: 1, parallaxy: 1, encoding: 'lua', properties: propsObj(l.properties) }
      : { ...l, class: '', offsetx: 0, offsety: 0, parallaxx: 1, parallaxy: 1, objects: l.objects.map((o: any) => ({ ...o, shape: 'rectangle', properties: propsObj(o.properties) })), properties: {} }),
  };
  return `-- Gerado pelo GameIDE a partir de ${mapRel} (formato Lua do Tiled)\nreturn ${luaValue(lua, '')}\n`;
}

export function toTmx(map: TilemapFile, mapRel: string): string {
  const t = toTiled(map, mapRel);
  const esc = (s: string) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/\r/g, '&#13;').replace(/\n/g, '&#10;').replace(/\t/g, '&#9;');
  const props = (arr: { name: string; type: string; value: PropValue }[], ind: string) => arr.length ? `${ind}<properties>\n${arr.map((p) => `${ind} <property name="${esc(p.name)}"${p.type !== 'string' ? ` type="${p.type}"` : ''} value="${esc(String(p.value))}"/>`).join('\n')}\n${ind}</properties>\n` : '';
  let x = `<?xml version="1.0" encoding="UTF-8"?>\n<map version="1.10" tiledversion="1.10.2" orientation="orthogonal" renderorder="right-down" width="${t.width}" height="${t.height}" tilewidth="${t.tilewidth}" tileheight="${t.tileheight}" infinite="0" backgroundcolor="${esc(t.backgroundcolor)}" nextlayerid="${t.nextlayerid}" nextobjectid="${t.nextobjectid}">\n`;
  x += props(t.properties, ' ');
  for (const ts of t.tilesets) {
    x += ` <tileset firstgid="${ts.firstgid}" name="${esc(ts.name)}" tilewidth="${ts.tilewidth}" tileheight="${ts.tileheight}" spacing="${ts.spacing}" margin="${ts.margin}" tilecount="${ts.tilecount}" columns="${ts.columns}">\n`;
    x += props(ts.properties ?? [], '  ');
    x += `  <image source="${esc(ts.image)}" width="${ts.imagewidth}" height="${ts.imageheight}"/>\n`;
    for (const tile of ts.tiles ?? []) x += `  <tile id="${tile.id}">\n${props(tile.properties, '   ')}  </tile>\n`;
    x += ' </tileset>\n';
  }
  for (const l of t.layers) {
    if (l.type === 'tilelayer') {
      x += ` <layer id="${l.id}" name="${esc(l.name)}" width="${l.width}" height="${l.height}"${l.visible ? '' : ' visible="0"'}${l.opacity !== 1 ? ` opacity="${l.opacity}"` : ''}>\n${props(l.properties, '  ')}  <data encoding="csv">\n`;
      const rows: string[] = [];
      for (let r = 0; r < l.height; r++) rows.push(l.data.slice(r * l.width, (r + 1) * l.width).join(','));
      x += rows.join(',\n') + '\n</data>\n </layer>\n';
    } else {
      x += ` <objectgroup id="${l.id}" name="${esc(l.name)}" color="${esc(l.color)}"${l.visible ? '' : ' visible="0"'}${l.opacity !== 1 ? ` opacity="${l.opacity}"` : ''}>\n`;
      for (const o of l.objects) x += `  <object id="${o.id}" name="${esc(o.name)}" type="${esc(o.type)}" x="${o.x}" y="${o.y}" width="${o.width}" height="${o.height}"${o.properties.length ? `>\n${props(o.properties, '   ')}  </object>\n` : '/>\n'}`;
      x += ' </objectgroup>\n';
    }
  }
  return x + '</map>\n';
}

/* ================================================================ Tiled import */

export interface ImportIO {
  readText(rel: string): Promise<string>;
  imageSize(rel: string): Promise<{ w: number; h: number }>;
}

// Tiled uses the upper four bits for orientation flags; GameIDE stores only the base GID.
const GID_MASK = 0x0fffffff;

async function inflate(bytes: Uint8Array, kind: 'zlib' | 'gzip'): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') throw new Error('Este navegador não descompacta camadas zlib/gzip');
  const ds = new DecompressionStream(kind === 'zlib' ? 'deflate' : 'gzip');
  const out = await new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(ds)).arrayBuffer();
  return new Uint8Array(out);
}

async function decodeData(raw: string | number[], encoding?: string, compression?: string): Promise<number[]> {
  if (Array.isArray(raw)) return raw.map((g) => (g >>> 0) & GID_MASK);
  if (encoding === 'csv' || (!encoding && /[,\d]/.test(raw))) return raw.split(/[,\s]+/).filter(Boolean).map((s) => (Number(s) >>> 0) & GID_MASK);
  if (encoding === 'base64') {
    let bytes: Uint8Array = Uint8Array.from(atob(raw.trim()), (c) => c.charCodeAt(0));
    if (compression === 'zlib' || compression === 'gzip') bytes = await inflate(bytes, compression);
    else if (compression) throw new Error(`Compressão "${compression}" não suportada (use CSV, base64, zlib ou gzip)`);
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const out: number[] = [];
    for (let i = 0; i + 3 < bytes.length; i += 4) out.push(dv.getUint32(i, true) & GID_MASK);
    return out;
  }
  throw new Error(`Codificação "${encoding}" não suportada`);
}

function dataRecord(x: unknown): x is Record<string, unknown> {
  return !!x && typeof x === 'object' && !Array.isArray(x);
}

function scalarProps(p: unknown): Record<string, PropValue> {
  return Object.fromEntries(Object.entries(dataRecord(p) ? p : {}).filter((e): e is [string, PropValue] =>
    typeof e[1] === 'string' || typeof e[1] === 'boolean' || (typeof e[1] === 'number' && Number.isFinite(e[1]))));
}

function propsFromTiled(p: any): Record<string, PropValue> {
  return scalarProps(Array.isArray(p) ? Object.fromEntries(p.map((x) => [x.name, x.value])) : p);
}

// Use direct children: XML's :scope selectors are not reliably supported in WebViews.
const xmlChildren = (el: Element | null | undefined, tag: string) => Array.from(el?.children ?? []).filter(e => e.localName === tag);
const xmlChild = (el: Element | null | undefined, tag: string) => xmlChildren(el, tag)[0];

function propsFromXml(el: Element | undefined): Record<string, PropValue> {
  return scalarProps(Object.fromEntries(xmlChildren(xmlChild(el, 'properties'), 'property').map(p => {
    const type = p.getAttribute('type'), v = p.getAttribute('value') ?? p.textContent ?? '';
    return [p.getAttribute('name') ?? '', type === 'bool' ? (v === 'true' || v === '1') : type === 'int' || type === 'float' ? Number(v) : v];
  })));
}

function privateProps(props: Record<string, PropValue>, name: string): Record<string, unknown> | undefined {
  const raw = props[name];
  if (typeof raw !== 'string') return;
  let data: unknown;
  try { data = JSON.parse(raw); } catch { return; }
  if (!dataRecord(data)) return;
  delete props[name];
  return data;
}

type ImportedTileset = Partial<Tileset> & { image: string };
async function finishTileset(ts: ImportedTileset, io: ImportIO): Promise<Tileset> {
  let iw = ts.imageWidth ?? 0, ih = ts.imageHeight ?? 0;
  if (!iw || !ih) { try { const s = await io.imageSize(ts.image); iw = s.w; ih = s.h; } catch { /* missing image */ } }
  const base = { imageWidth: iw, imageHeight: ih, tileWidth: ts.tileWidth ?? 16, tileHeight: ts.tileHeight ?? 16, margin: ts.margin ?? 0, spacing: ts.spacing ?? 0 };
  const grid = computeTilesetGrid(base);
  const result: Tileset = { name: ts.name ?? 'tiles', image: ts.image, ...base, columns: ts.columns || grid.columns, tileCount: ts.tileCount || grid.tileCount, firstGid: ts.firstGid ?? 1 };
  const props = { ...ts.properties };
  const metadata = privateProps(props, GAMEIDE_TERRAIN);
  if (Object.keys(props).length) result.properties = props;
  if (metadata) {
    if (typeof metadata.id === 'string') result.id = metadata.id;
    if (dataRecord(metadata.terrainNames)) result.terrainNames = Object.fromEntries(Object.entries(metadata.terrainNames).filter((e): e is [string, string] => typeof e[1] === 'string'));
    if (dataRecord(metadata.terrainProperties)) result.terrainProperties = Object.fromEntries(Object.entries(metadata.terrainProperties).map(([name, p]) => [name, scalarProps(p)]));
    if (dataRecord(metadata.terrainRules)) result.terrainRules = Object.fromEntries(Object.entries(metadata.terrainRules).filter((e): e is [string, number[]] => Array.isArray(e[1]) && e[1].length === 16 && e[1].every(Number.isInteger)));
    const b = metadata.blob;
    if (dataRecord(b) && typeof b.type === 'string' && typeof b.frames === 'number' && Number.isInteger(b.frames) && b.frames > 0
      && typeof b.fps === 'number' && Number.isFinite(b.fps) && dataRecord(b.indices) && Array.isArray(b.fills)) {
      result.blob = {
        type: b.type, frames: b.frames, fps: b.fps,
        indices: Object.fromEntries(Object.entries(b.indices).filter((e): e is [string, number] => Number.isInteger(e[1]))),
        fills: b.fills.filter(Number.isInteger),
      };
    }
  }
  // Remove only values flattened from terrain inheritance, so future terrain changes still propagate.
  const index = terrainIndex({ tilesets: [result] });
  const overrides = dataRecord(metadata?.overrides) ? metadata.overrides : {};
  for (const [id, p] of Object.entries(ts.tileProperties ?? {})) {
    const local = Number(id);
    if (!Number.isInteger(local) || local < 0 || local >= result.tileCount) continue;
    const inherited = inheritedTileProps(result, result.firstGid + local, index);
    const explicit = overrides[id];
    const own = Object.fromEntries(Object.entries(p).filter(([k, v]) => !metadata || v !== inherited[k] || (Array.isArray(explicit) && explicit.includes(k))));
    if (Object.keys(own).length) (result.tileProperties ??= {})[local] = own;
  }
  return result;
}

function tileOverrides<T>(tiles: T[], id: (tile: T) => number, properties: (tile: T) => Record<string, PropValue>) {
  return Object.fromEntries(tiles.map(tile => [id(tile), properties(tile)]));
}

function jsonTileset(t: any, baseRel: string, firstGid: number): ImportedTileset {
  if (typeof t.image !== 'string' || !t.image) throw new Error(`Tileset "${t.name}" usa imagens individuais (coleção), não suportado`);
  return { name: t.name, image: resolveFrom(baseRel, t.image), imageWidth: t.imagewidth, imageHeight: t.imageheight,
    tileWidth: t.tilewidth, tileHeight: t.tileheight, margin: t.margin, spacing: t.spacing, columns: t.columns,
    tileCount: t.tilecount, firstGid, properties: propsFromTiled(t.properties),
    tileProperties: tileOverrides(t.tiles ?? [], (tile: any) => tile.id, (tile: any) => propsFromTiled(tile.properties)) };
}

function xmlTileset(el: Element, baseRel: string): ImportedTileset {
  const img = xmlChild(el, 'image');
  if (el.localName !== 'tileset' || !img) throw new Error(`Tileset "${el.getAttribute('name') ?? baseRel}" inválido ou usa imagens individuais (coleção)`);
  const num = (a: string, d = 0) => Number(el.getAttribute(a) ?? d);
  return {
    name: el.getAttribute('name') ?? 'tiles', image: resolveFrom(baseRel, img.getAttribute('source') ?? ''),
    imageWidth: Number(img.getAttribute('width') ?? 0), imageHeight: Number(img.getAttribute('height') ?? 0),
    tileWidth: num('tilewidth', 16), tileHeight: num('tileheight', 16), margin: num('margin'), spacing: num('spacing'),
    columns: num('columns'), tileCount: num('tilecount'), properties: propsFromXml(el),
    tileProperties: tileOverrides(xmlChildren(el, 'tile'), tile => Number(tile.getAttribute('id') ?? NaN), propsFromXml),
  };
}

const LAYER_COLLISION = (name: string, props: Record<string, PropValue>) => typeof props.collision === 'boolean' ? props.collision : /^(colis[aã]o|collision|collide|solid)/i.test(name);
const layerAbove = (props: Record<string, PropValue>, name: string, collision: boolean) =>
  typeof props.above === 'boolean' ? { above: props.above } : !collision && ABOVE_NAME.test(name) ? { above: true } : {};

/** Imports a Tiled map (.tmx XML or .tmj/.json). `mapRel` is the project-relative source path. */
export async function fromTiled(text: string, mapRel: string, io: ImportIO): Promise<TilemapFile> {
  const isXml = text.trimStart().startsWith('<');
  const m = newTilemap(1, 1);
  m.layers = [];
  let nextId = 1;
  let layerCounter = 1, objectCounter = 1;
  const usedIds = new Set<number>();
  const layerId = (requested: number) => {
    if (Number.isInteger(requested) && requested > 0 && !usedIds.has(requested)) {
      usedIds.add(requested);
      return requested;
    }
    while (usedIds.has(nextId)) nextId++;
    usedIds.add(nextId);
    return nextId++;
  };
  if (!isXml) {
    const j = JSON.parse(text);
    if (j.orientation && j.orientation !== 'orthogonal') throw new Error('Apenas mapas ortogonais são suportados');
    if (j.infinite) throw new Error('Mapas infinitos não são suportados');
    Object.assign(m, { width: j.width, height: j.height, tileWidth: j.tilewidth, tileHeight: j.tileheight, background: j.backgroundcolor ?? m.background, properties: propsFromTiled(j.properties) });
    layerCounter = j.nextlayerid ?? 1; objectCounter = j.nextobjectid ?? 1;
    for (const t of j.tilesets ?? []) {
      if (t.source) {
        const tsxRel = resolveFrom(mapRel, t.source);
        const src = await io.readText(tsxRel);
        if (src.trimStart().startsWith('<')) {
          const el = new DOMParser().parseFromString(src, 'application/xml').documentElement;
          m.tilesets.push(await finishTileset({ ...xmlTileset(el, tsxRel), firstGid: t.firstgid }, io));
        } else {
          const tj = JSON.parse(src);
          m.tilesets.push(await finishTileset(jsonTileset(tj, tsxRel, t.firstgid), io));
        }
      } else {
        m.tilesets.push(await finishTileset(jsonTileset(t, mapRel, t.firstgid), io));
      }
    }
    const walk = async (layers: any[]) => {
      for (const l of layers) {
        if (l.type === 'group') { await walk(l.layers ?? []); continue; }
        const props = propsFromTiled(l.properties);
        if (l.type === 'tilelayer') {
          const data = await decodeData(l.data, l.encoding, l.compression);
          const collision = LAYER_COLLISION(l.name, props);
          m.layers.push({ id: layerId(l.id), name: l.name, type: 'tile', visible: l.visible !== false, opacity: l.opacity ?? 1, collision, ...layerAbove(props, l.name, collision), data: collision ? data.map((g) => (g ? 1 : 0)) : data });
        } else if (l.type === 'objectgroup') {
          m.layers.push({
            id: layerId(l.id), name: l.name, type: 'object', visible: l.visible !== false, opacity: l.opacity ?? 1, color: l.color ?? '#4fa3ff',
            objects: (l.objects ?? []).map((o: any) => ({ id: o.id, name: o.name ?? '', type: o.type ?? o.class ?? '', x: o.x, y: o.y, width: o.width || 0, height: o.height || 0, properties: propsFromTiled(o.properties) })),
          });
        }
      }
    };
    await walk(j.layers ?? []);
  } else {
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    const map = doc.documentElement;
    if (map.nodeName !== 'map') throw new Error('XML não é um mapa TMX');
    if ((map.getAttribute('orientation') ?? 'orthogonal') !== 'orthogonal') throw new Error('Apenas mapas ortogonais são suportados');
    if (map.getAttribute('infinite') === '1') throw new Error('Mapas infinitos não são suportados');
    const num = (el: Element, a: string, d = 0) => Number(el.getAttribute(a) ?? d);
    Object.assign(m, { width: num(map, 'width'), height: num(map, 'height'), tileWidth: num(map, 'tilewidth'), tileHeight: num(map, 'tileheight'), background: map.getAttribute('backgroundcolor') ?? m.background, properties: propsFromXml(map) });
    layerCounter = num(map, 'nextlayerid', 1); objectCounter = num(map, 'nextobjectid', 1);
    for (const t of xmlChildren(map, 'tileset')) {
      const first = num(t, 'firstgid', 1);
      const source = t.getAttribute('source');
      if (source) {
        const tsxRel = resolveFrom(mapRel, source);
        const el = new DOMParser().parseFromString(await io.readText(tsxRel), 'application/xml').documentElement;
        m.tilesets.push(await finishTileset({ ...xmlTileset(el, tsxRel), firstGid: first }, io));
      } else {
        m.tilesets.push(await finishTileset({ ...xmlTileset(t, mapRel), firstGid: first }, io));
      }
    }
    const walk = async (parent: Element) => {
      for (const l of Array.from(parent.children)) {
        const props = propsFromXml(l);
        const name = l.getAttribute('name') ?? '';
        const visible = l.getAttribute('visible') !== '0', opacity = Number(l.getAttribute('opacity') ?? 1);
        if (l.nodeName === 'group') await walk(l);
        else if (l.nodeName === 'layer') {
          const d = xmlChild(l, 'data');
          if (!d) throw new Error(`Camada "${name}" sem dados`);
          if (d.querySelector('chunk')) throw new Error('Mapas infinitos (chunks) não são suportados');
          let data: number[];
          const tiles = xmlChildren(d, 'tile');
          if (!d.getAttribute('encoding') && tiles.length) data = Array.from(tiles).map((x) => (Number(x.getAttribute('gid') ?? 0) >>> 0) & GID_MASK);
          else data = await decodeData(d.textContent ?? '', d.getAttribute('encoding') ?? undefined, d.getAttribute('compression') ?? undefined);
          const collision = LAYER_COLLISION(name, props);
          m.layers.push({ id: layerId(num(l, 'id')), name, type: 'tile', visible, opacity, collision, ...layerAbove(props, name, collision), data: collision ? data.map((g) => (g ? 1 : 0)) : data });
        } else if (l.nodeName === 'objectgroup') {
          m.layers.push({
            id: layerId(num(l, 'id')), name, type: 'object', visible, opacity, color: l.getAttribute('color') ?? '#4fa3ff',
            objects: xmlChildren(l, 'object').map((o) => ({
              id: num(o, 'id'), name: o.getAttribute('name') ?? '', type: o.getAttribute('type') ?? o.getAttribute('class') ?? '',
              x: num(o, 'x'), y: num(o, 'y'), width: num(o, 'width'), height: num(o, 'height'), properties: propsFromXml(o),
            })),
          });
        }
      }
    };
    await walk(map);
  }
  const n = m.width * m.height;
  for (const l of m.layers) if (l.type === 'tile' && l.data.length !== n) l.data = [...l.data, ...new Array(Math.max(0, n - l.data.length)).fill(0)].slice(0, n);
  const auto = privateProps(m.properties, GAMEIDE_MAP);
  if (typeof auto?.edgeConnects === 'boolean') m.autotile = { edgeConnects: auto.edgeConnects };
  m.nextLayerId = Math.max(Number.isInteger(layerCounter) ? layerCounter : 1, 1, ...m.layers.map(l => l.id + 1));
  m.nextObjectId = Math.max(Number.isInteger(objectCounter) ? objectCounter : 1, 1, ...m.layers.flatMap((l) => (l.type === 'object' ? l.objects.map((o) => o.id + 1) : [])));
  return m;
}

/* ======================================================= self-contained modules */

const lstr = (s: string) => JSON.stringify(s);
const luaProps = (p: Record<string, PropValue>) => '{ ' + Object.entries(p).map(([k, v]) => `[${lstr(k)}] = ${typeof v === 'string' ? lstr(v) : String(v)}`).join(', ') + ' }';

/** map data as a Lua table body shared by the LÖVE and Solar2D modules (no external library needed) */
function luaPropsTable(map: TilemapFile): string {
  const used = new Set<number>();
  for (const l of map.layers) if (l.type === 'tile' && !l.collision) for (const g of l.data) if (g) used.add(g);
  const out: string[] = [];
  const index = terrainIndex(map);
  for (const g of [...used].sort((a, b) => a - b)) {
    const p = tileProps(map, g, index);
    if (Object.keys(p).length) out.push(`  [${g}] = ${luaProps(p)},`);
  }
  return out.join('\n');
}

function luaMapData(map: TilemapFile): string {
  const rows = (data: number[]) => { const out: string[] = []; for (let i = 0; i < data.length; i += map.width) out.push('      ' + data.slice(i, i + map.width).join(', ') + ','); return out.join('\n'); };
  return `local M = { width = ${map.width}, height = ${map.height}, tilewidth = ${map.tileWidth}, tileheight = ${map.tileHeight} }

M.tilesets = {
${map.tilesets.map((ts) => `  { name = ${lstr(ts.name)}, image = ${lstr(ts.image)}, firstgid = ${ts.firstGid}, columns = ${ts.columns}, count = ${ts.tileCount}, tw = ${ts.tileWidth}, th = ${ts.tileHeight}, margin = ${ts.margin}, spacing = ${ts.spacing} },`).join('\n')}
}

M.layers = {
${map.layers.filter((l): l is TileLayer => l.type === 'tile').map((l) => `  { name = ${lstr(l.name)}, visible = ${l.visible}, opacity = ${l.opacity}, collision = ${l.collision}, above = ${!!l.above}, data = {\n${rows(l.data)}\n    } },`).join('\n')}
}

M.objects = {
${map.layers.filter((l): l is ObjectLayer => l.type === 'object').flatMap((l) => l.objects.map((o) => `  { layer = ${lstr(l.name)}, id = ${o.id}, name = ${lstr(o.name)}, type = ${lstr(o.type)}, x = ${o.x}, y = ${o.y}, width = ${o.width}, height = ${o.height}, properties = ${luaProps(o.properties)} },`)).join('\n')}
}

-- propriedades por gid (sólido, plataforma, escada, espinho, água…)
M.props = {
${luaPropsTable(map)}
}

local function tilesetOf(gid)
  local best
  for i, ts in ipairs(M.tilesets) do if gid >= ts.firstgid then best = i end end
  return best and M.tilesets[best], best
end

local function rectOf(ts, t)
  local cx, cy = t % ts.columns, math.floor(t / ts.columns)
  return ts.margin + cx * (ts.tw + ts.spacing), ts.margin + cy * (ts.th + ts.spacing)
end

-- true se a célula (em tiles) é sólida em alguma camada de colisão (fora do mapa conta como sólido)
function M.isSolid(tx, ty)
  if tx < 0 or ty < 0 or tx >= M.width or ty >= M.height then return true end
  for _, l in ipairs(M.layers) do
    local gid = l.data[ty * M.width + tx + 1]
    if l.collision and gid ~= 0 then return true end
    if not l.collision and gid > 0 and M.props[gid] and M.props[gid].solid then return true end
  end
  return false
end

-- propriedades do tile mais alto na célula (em tiles)
function M.propsAt(tx, ty)
  local k = ty * M.width + tx + 1
  for i = #M.layers, 1, -1 do
    local l = M.layers[i]
    local gid = not l.collision and l.data[k] or 0
    if gid > 0 and M.props[gid] then return M.props[gid] end
  end
  return {}
end

-- mesmo teste em pixels
function M.solidAt(px, py) return M.isSolid(math.floor(px / M.tilewidth), math.floor(py / M.tileheight)) end

-- objetos cujo tipo ou nome bate com o filtro (ou todos)
function M.findObjects(filter)
  local out = {}
  for _, o in ipairs(M.objects) do if not filter or o.type == filter or o.name == filter then out[#out + 1] = o end end
  return out
end
`;
}

/** LÖVE module: tilemap drawn with quads, no library required. */
export function toLoveModule(map: TilemapFile, src: string): string {
  return `-- Gerado pelo GameIDE a partir de ${src}. Edite o .tilemap.json, não este arquivo.
-- Uso: local map = require("...")  |  love.draw: map.draw() ... entidades ... map.drawAbove()  |  map.solidAt(x, y), map.propsAt(tx, ty)
${luaMapData(map)}
local loaded = false
local function load()
  for _, ts in ipairs(M.tilesets) do
    ts.img = love.graphics.newImage(ts.image)
    ts.img:setFilter("nearest", "nearest")
    local iw, ih = ts.img:getDimensions()
    ts.quads = {}
    for t = 0, ts.count - 1 do
      local x, y = rectOf(ts, t)
      ts.quads[t] = love.graphics.newQuad(x, y, ts.tw, ts.th, iw, ih)
    end
  end
  loaded = true
end

-- camadas normais (antes das entidades); camadas marcadas "acima" ficam para M.drawAbove()
local function drawLayers(ox, oy, above)
  if not loaded then load() end
  ox, oy = ox or 0, oy or 0
  local r, g, b, a = love.graphics.getColor()
  for _, l in ipairs(M.layers) do
    if l.visible and not l.collision and l.above == above then
      love.graphics.setColor(1, 1, 1, l.opacity)
      for i, gid in ipairs(l.data) do
        if gid > 0 then
          local ts = tilesetOf(gid)
          local q = ts and ts.quads[gid - ts.firstgid]
          if q then
            local x, y = (i - 1) % M.width, math.floor((i - 1) / M.width)
            love.graphics.draw(ts.img, q, ox + x * M.tilewidth, oy + (y + 1) * M.tileheight - ts.th)
          end
        end
      end
    end
  end
  love.graphics.setColor(r, g, b, a)
end

function M.draw(ox, oy) drawLayers(ox, oy, false) end
function M.drawAbove(ox, oy) drawLayers(ox, oy, true) end

return M
`;
}

/** Solar2D module: builds a display group with one image per tile (imageSheet per tileset). */
export function toSolarModule(map: TilemapFile, src: string): string {
  return `-- Gerado pelo GameIDE a partir de ${src}. Edite o .tilemap.json, não este arquivo.
-- Uso: local map = require("...")  |  local group = map.new(parentGroup)  |  map.solidAt(x, y)
${luaMapData(map)}
function M.new(parent)
  local group = display.newGroup()
  if parent then parent:insert(group) end
  -- camadas "acima das entidades": insira as entidades entre group e group.above
  local above = display.newGroup()
  if parent then parent:insert(above) end
  group.above = above
  local sheets = {}
  for i, ts in ipairs(M.tilesets) do
    local frames = {}
    for t = 0, ts.count - 1 do
      local x, y = rectOf(ts, t)
      frames[t + 1] = { x = x, y = y, width = ts.tw, height = ts.th }
    end
    sheets[i] = graphics.newImageSheet(ts.image, { frames = frames })
  end
  for _, l in ipairs(M.layers) do
    local lg = display.newGroup()
    if l.above then above:insert(lg) else group:insert(lg) end
    lg.alpha = l.opacity
    lg.isVisible = l.visible and not l.collision
    if not l.collision then
      for i, gid in ipairs(l.data) do
        if gid > 0 then
          local ts, k = tilesetOf(gid)
          if ts and sheets[k] then
            local x, y = (i - 1) % M.width, math.floor((i - 1) / M.width)
            local img = display.newImage(lg, sheets[k], gid - ts.firstgid + 1)
            if img then
              img.x = x * M.tilewidth + ts.tw / 2
              img.y = (y + 1) * M.tileheight - ts.th / 2
            end
          end
        end
      end
    end
  end
  group.map = M
  return group
end

return M
`;
}
