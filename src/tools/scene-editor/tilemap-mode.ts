import type { ExtensionContext, SceneDocument, SceneLayer, SceneObject } from '../../core/types';
import { ATLAS_RE, IMAGE_RE } from './assets';
import { newLayer, newObject, newScene } from './model';
import { stringifyMap, type TilemapFile } from '../tilemap/model';

/**
 * "Objects of a tilemap" mode: the scene editor edits the object layers of a
 * `.tilemap.json` with the map drawn underneath. Only `layers[type=object].objects`
 * (and `nextObjectId` / `nextLayerId`) are written back; everything else in the
 * file is preserved as read from disk at save time.
 *
 * Tiled object -> scene object:
 *   x, y (top-left), width, height -> x, y with origin (0, 0), width, height
 *   name, type, properties          -> name, tiled.type, props
 *   properties.sprite / atlas+frame -> sprite at its own size, anchored at the bottom center of the rect
 *   (same rules and anchor as the tilemap editor and the games)
 */

/** open path suffix that routes a .tilemap.json to the scene editor */
export const OBJECTS_SUFFIX = '#objetos';
export const isObjectsPath = (p: string) => p.endsWith(OBJECTS_SUFFIX);
export const realPath = (p: string) => (isObjectsPath(p) ? p.slice(0, -OBJECTS_SUFFIX.length) : p);

export interface TiledInfo { id: number; type: string; name: string; sprite?: string }
type TObj = SceneObject & { tiled?: TiledInfo };

const BG_LAYER = 'tilemap-bg';
const layerKey = (id: number) => 'tl' + id;

interface MapObj { id: number; name?: string; type?: string; class?: string; x: number; y: number; width?: number; height?: number; properties?: Record<string, unknown> | { name: string; value: unknown }[]; [k: string]: unknown }

function props(o: MapObj): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  if (Array.isArray(o.properties)) for (const p of o.properties) out[p.name] = p.value as any;
  else for (const [k, v] of Object.entries(o.properties ?? {})) if (['string', 'number', 'boolean'].includes(typeof v)) out[k] = v as any;
  return out;
}

/** sprite name -> asset (image / atlas path) and frame, using the project's atlases */
export async function spriteResolver(ctx: ExtensionContext, files: string[]) {
  const frames = new Map<string, string>(); // frame name -> atlas path
  // same rules as the tilemap editor: atlases outside /tmp/ win
  const atlases = files.filter((x) => ATLAS_RE.test(x)).sort((a, b) => Number(/(^|\/)tmp\//.test(a)) - Number(/(^|\/)tmp\//.test(b)));
  for (const f of atlases) {
    try {
      const a = JSON.parse(await ctx.fs.readText(ctx.project.abs(f)));
      const list = Array.isArray(a?.frames) ? a.frames.map((x: any) => x?.name) : Object.keys(a?.frames ?? {});
      for (const n of list) if (n != null && !frames.has(String(n))) frames.set(String(n), f);
    } catch { /* ignore */ }
  }
  const set = new Set(files);
  return (p: Record<string, string | number | boolean>): { asset: string; frame?: string } | null => {
    const sprite = typeof p.sprite === 'string' ? p.sprite : '';
    const atlas = typeof p.atlas === 'string' ? p.atlas : '';
    const frame = p.frame != null ? String(p.frame) : undefined;
    // priority: atlas + frame, then sprite = "file.atlas.json#frame" | image/atlas path | frame name (exact, then <name>_0)
    if (atlas && set.has(atlas)) return { asset: atlas, frame: frame ?? (sprite || undefined) };
    const hash = sprite.indexOf('#');
    if (hash > 0 && set.has(sprite.slice(0, hash))) return { asset: sprite.slice(0, hash), frame: sprite.slice(hash + 1) || undefined };
    if (sprite && set.has(sprite) && (IMAGE_RE.test(sprite) || ATLAS_RE.test(sprite))) return { asset: sprite, frame };
    if (sprite && frames.has(sprite)) return { asset: frames.get(sprite)!, frame: sprite };
    if (sprite && frames.has(sprite + '_0')) return { asset: frames.get(sprite + '_0')!, frame: sprite + '_0' };
    if (sprite) for (const f of files) if (IMAGE_RE.test(f) && f.replace(/^.*\//, '').replace(/\.\w+$/, '') === sprite) return { asset: f };
    return null;
  };
}

export async function tilemapToScene(ctx: ExtensionContext, raw: any, path: string, files: string[]): Promise<SceneDocument> {
  const tw = Number(raw?.tileWidth ?? raw?.tilewidth) || 16, th = Number(raw?.tileHeight ?? raw?.tileheight) || 16;
  const name = path.replace(/^.*\//, '').replace(/\.tilemap\.json$/i, '');
  const doc = newScene(name, (Number(raw?.width) || 16) * tw, (Number(raw?.height) || 16) * th);
  if (typeof raw?.background === 'string') doc.background = raw.background.length === 7 ? raw.background + 'ff' : raw.background;
  delete doc.gravity;
  doc.camera = { x: doc.width / 2, y: doc.height / 2, zoom: 1, rotation: 0 };
  const resolve = await spriteResolver(ctx, files);
  const bg: SceneLayer = { ...newLayer('Mapa (tiles)'), id: BG_LAYER, locked: true };
  const map = newObject('tilemap', 0, 0, 'Mapa');
  map.id = 'tilemap-bg-obj';
  map.tilemap = { asset: path };
  bg.objects.push(map);
  doc.layers = [bg];
  for (const l of raw?.layers ?? []) {
    if (l?.type !== 'object' && l?.type !== 'objectgroup') continue;
    const layer: SceneLayer = { ...newLayer(String(l.name ?? 'Objetos')), id: layerKey(Number(l.id)), visible: l.visible !== false, opacity: Number(l.opacity ?? 1) };
    const col = typeof l.color === 'string' ? l.color.slice(0, 7) : '#4fa3ff';
    for (const o of (l.objects ?? []) as MapObj[]) layer.objects.push(objectFromTiled(o, col, resolve));
    doc.layers.push(layer);
  }
  if (doc.layers.length === 1) doc.layers.push({ ...newLayer('Objetos'), id: 'new-objects' });
  (doc as any).tilemapObjects = true;
  return doc;
}

export function objectFromTiled(o: MapObj, color: string, resolve: (p: Record<string, string | number | boolean>) => { asset: string; frame?: string } | null): TObj {
  const p = props(o);
  const type = String(o.type ?? o.class ?? '');
  const sp = resolve(p);
  const obj: TObj = newObject(sp ? 'sprite' : 'rect', Number(o.x) || 0, Number(o.y) || 0, String(o.name || type || 'objeto'));
  obj.id = 't' + o.id;
  obj.originX = 0; obj.originY = 0;
  obj.width = Number(o.width) || 16; obj.height = Number(o.height) || 16;
  obj.props = p;
  obj.tags = type ? [type] : [];
  if (sp) obj.sprite = { asset: sp.asset, frame: sp.frame };
  else obj.color = color + '55';
  obj.tiled = { id: Number(o.id), type, name: String(o.name ?? ''), sprite: sp ? sp.asset + '|' + (sp.frame ?? '') : undefined };
  return obj;
}

/** merge the edited object layers back into the tilemap JSON read from disk */
export function sceneToTilemap(doc: SceneDocument, raw: any, worldTopLeft: (o: SceneObject) => [number, number]): any {
  const out = raw && typeof raw === 'object' ? raw : {};
  out.layers ??= [];
  let nextObj = Math.max(Number(out.nextObjectId) || 1, 1);
  let nextLayer = Math.max(Number(out.nextLayerId) || 1, 1);
  for (const l of out.layers) {
    for (const o of l?.objects ?? []) nextObj = Math.max(nextObj, Number(o.id) + 1);
    nextLayer = Math.max(nextLayer, Number(l?.id) + 1);
  }
  const used = new Set<number>();
  const keep = new Set<any>();
  for (const sl of doc.layers) {
    if (sl.id === BG_LAYER) continue;
    let rl = out.layers.find((l: any) => (l?.type === 'object' || l?.type === 'objectgroup') && layerKey(Number(l.id)) === sl.id);
    if (!rl) {
      rl = { id: nextLayer++, name: sl.name, type: 'object', visible: sl.visible, opacity: sl.opacity, color: '#4fa3ff', objects: [] };
      out.layers.push(rl);
      sl.id = layerKey(rl.id);
    }
    keep.add(rl);
    rl.name = sl.name; rl.visible = sl.visible; rl.opacity = sl.opacity;
    const before = new Map<number, any>((rl.objects ?? []).map((o: any) => [Number(o.id), o]));
    const objs: any[] = [];
    const flat: TObj[] = [];
    const rec = (list: SceneObject[]) => { for (const o of list) { flat.push(o); if (o.children) rec(o.children); } };
    rec(sl.objects);
    for (const o of flat) {
      const t = o.tiled ?? { id: 0, type: o.tags[0] ?? '', name: '' };
      let id = t.id && !used.has(t.id) ? t.id : 0;
      if (!id) id = nextObj++;
      used.add(id);
      o.tiled = { ...t, id };
      o.id = 't' + id;
      const [x, y] = worldTopLeft(o);
      const w = Math.round(Math.abs((o.width ?? 16) * o.scaleX)), h = Math.round(Math.abs((o.height ?? 16) * o.scaleY));
      const prev = before.get(id) ?? {};
      const label = t.type || 'objeto';
      // keep an empty Tiled name when the editor only showed the type as a label
      const name = !t.name && (o.name === label || o.name === t.type) ? '' : o.name;
      const properties: Record<string, string | number | boolean> = {};
      for (const [k, v] of Object.entries(o.props ?? {})) if (['string', 'number', 'boolean'].includes(typeof v)) properties[k] = v;
      // sprite changed in the editor: write it back as properties the loaders/editor understand
      if (o.type === 'sprite' && o.sprite?.asset) {
        const now = o.sprite.asset + '|' + (o.sprite.frame ?? '');
        if (now !== t.sprite) {
          if (/\.atlas\.json$/i.test(o.sprite.asset)) {
            properties.atlas = o.sprite.asset;
            if (o.sprite.frame != null) properties.frame = o.sprite.frame; else delete properties.frame;
            if (!properties.sprite || typeof properties.sprite !== 'string') delete properties.sprite;
            else if (o.sprite.frame != null) properties.sprite = String(o.sprite.frame);
          } else {
            properties.sprite = o.sprite.asset;
            delete properties.atlas; delete properties.frame;
          }
          o.tiled.sprite = now;
        }
      }
      objs.push({ ...prev, id, name, type: t.type, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, width: w, height: h, properties });
    }
    rl.objects = objs;
  }
  // object layers removed in the editor
  out.layers = out.layers.filter((l: any) => (l?.type !== 'object' && l?.type !== 'objectgroup') || keep.has(l));
  out.nextObjectId = nextObj;
  out.nextLayerId = nextLayer;
  return out;
}

/** same writer as the tilemap editor (2 spaces, one line per tile row, key order kept) */
export function stringifyLike(_original: string, data: unknown): string {
  try { return stringifyMap(data as TilemapFile); }
  catch { return JSON.stringify(data, null, 2) + '\n'; } // not a GameIDE map (e.g. missing width): plain indented JSON
}
