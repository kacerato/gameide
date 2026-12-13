import type { ExtensionContext } from '../../core/types';

/**
 * Loads project assets for drawing in the viewport. Formats from the assets
 * tools (atlas / tilemap / particles) are parsed leniently: several common
 * shapes are accepted (TexturePacker-like, Tiled-like, GameIDE own).
 */

export interface Frame { name: string; x: number; y: number; w: number; h: number }
export interface Atlas { image: string; frames: Frame[]; animations: Record<string, string[]> }
export interface TilemapInfo {
  width: number; height: number; tileW: number; tileH: number;
  layers: number[][]; sets: SpriteTiles[];
}
interface SpriteTiles {
  image?: string; columns?: number; margin: number; spacing: number; firstGid: number;
  w: number; h: number; count: number;
}

export const IMAGE_RE = /\.(png|jpe?g|gif|webp|bmp)$/i;
export const AUDIO_RE = /\.(wav|ogg|mp3|flac|m4a)$/i;
export const ATLAS_RE = /\.atlas\.json$/i;

type Entry<T> = { value: T | null; promise: Promise<T | null> };

export class AssetCache {
  private images = new Map<string, Entry<HTMLImageElement>>();
  private json = new Map<string, Entry<any>>();
  private urls: string[] = [];
  onLoad: () => void = () => {};

  constructor(private ctx: ExtensionContext) {}

  invalidate(rel: string) {
    this.images.delete(rel);
    this.json.delete(rel);
  }

  dispose() { for (const u of this.urls) URL.revokeObjectURL(u); this.urls = []; this.images.clear(); this.json.clear(); }

  /** sync access for drawing; kicks off loading and calls onLoad later */
  image(rel: string): HTMLImageElement | null {
    if (!rel) return null;
    let e = this.images.get(rel);
    if (!e) {
      const entry: Entry<HTMLImageElement> = { value: null, promise: null as any };
      entry.promise = this.loadImage(rel).then((img) => { entry.value = img; this.onLoad(); return img; }, () => null);
      this.images.set(rel, (e = entry));
    }
    return e.value;
  }

  imageAsync(rel: string): Promise<HTMLImageElement | null> { this.image(rel); return this.images.get(rel)!.promise; }

  private async loadImage(rel: string): Promise<HTMLImageElement> {
    const data = await this.ctx.fs.readBinary(this.ctx.project.abs(rel));
    const url = URL.createObjectURL(new Blob([data as BlobPart]));
    this.urls.push(url);
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  }

  private jsonSync<T>(rel: string, parse: (raw: any, rel: string) => T): T | null {
    if (!rel) return null;
    let e = this.json.get(rel);
    if (!e) {
      const entry: Entry<any> = { value: null, promise: null as any };
      entry.promise = this.ctx.fs.readText(this.ctx.project.abs(rel))
        .then((t) => { entry.value = parse(JSON.parse(t), rel); this.onLoad(); return entry.value; })
        .catch(() => null);
      this.json.set(rel, (e = entry));
    }
    return e.value;
  }

  atlas(rel: string): Atlas | null { return this.jsonSync(rel, parseAtlas); }
  async atlasAsync(rel: string): Promise<Atlas | null> { this.atlas(rel); return this.json.get(rel)!.promise; }
  tilemap(rel: string): TilemapInfo | null { return this.jsonSync(rel, parseTilemap); }
  async tilemapAsync(rel: string): Promise<TilemapInfo | null> { this.tilemap(rel); return this.json.get(rel)!.promise; }
  particles(rel: string): any { return this.jsonSync(rel, (r) => r); }
}

function dirOf(rel: string) { const i = rel.lastIndexOf('/'); return i < 0 ? '' : rel.slice(0, i + 1); }

/** resolve a path written inside an asset file relative to that file (or project root as fallback) */
function resolveRel(from: string, p: string): string {
  if (!p) return p;
  if (p.startsWith('/')) return p.slice(1);
  const parts = (dirOf(from) + p).split('/');
  const out: string[] = [];
  for (const s of parts) { if (s === '..') out.pop(); else if (s && s !== '.') out.push(s); }
  return out.join('/');
}

export function parseAtlas(raw: any, rel: string): Atlas {
  const img = raw?.image ?? raw?.texture ?? raw?.meta?.image ?? raw?.imagePath ?? '';
  const frames: Frame[] = [];
  const push = (name: string, f: any) => {
    const r = f?.frame ?? f?.rect ?? f;
    const x = Number(r?.x ?? r?.[0]) || 0, y = Number(r?.y ?? r?.[1]) || 0;
    const w = Number(r?.w ?? r?.width ?? r?.[2]) || 0, h = Number(r?.h ?? r?.height ?? r?.[3]) || 0;
    if (w && h) frames.push({ name: String(f?.name ?? f?.filename ?? name), x, y, w, h });
  };
  const fr = raw?.frames ?? raw?.sprites ?? raw?.regions;
  if (Array.isArray(fr)) fr.forEach((f, i) => push(String(f?.name ?? f?.filename ?? i), f));
  else if (fr && typeof fr === 'object') for (const [k, v] of Object.entries(fr)) push(k, v);
  // uniform grid sheets: { frameWidth, frameHeight, columns, rows/count }
  if (!frames.length && raw?.frameWidth && raw?.frameHeight) {
    const fw = Number(raw.frameWidth), fh = Number(raw.frameHeight), cols = Number(raw.columns) || 1;
    let inferred = cols;
    if (Array.isArray(raw.animations)) for (const anim of raw.animations) {
      if (Array.isArray(anim?.frames)) for (const i of anim.frames) {
        if (Number.isInteger(i)) inferred = Math.max(inferred, i + 1);
      }
    }
    const count = Math.min(65536, Number(raw.count ?? (Number(raw.rows) * cols || inferred)));
    for (let i = 0; i < count; i++) frames.push({ name: String(i), x: (i % cols) * fw, y: Math.floor(i / cols) * fh, w: fw, h: fh });
  }
  const animations: Record<string, string[]> = {};
  const an = raw?.animations ?? raw?.meta?.frameTags;
  if (Array.isArray(an)) {
    for (const a of an) {
      if (a?.name && Array.isArray(a.frames)) animations[a.name] = a.frames.map((x: any) => (typeof x === 'number' ? frames[x]?.name ?? String(x) : String(x?.name ?? x)));
      else if (a?.name && a.from != null) animations[a.name] = frames.slice(a.from, Number(a.to) + 1).map((f) => f.name);
    }
  } else if (an && typeof an === 'object') {
    for (const [k, v] of Object.entries<any>(an)) {
      const list = Array.isArray(v) ? v : v?.frames;
      if (Array.isArray(list)) animations[k] = list.map((x: any) => (typeof x === 'number' ? frames[x]?.name ?? String(x) : String(x?.name ?? x)));
    }
  }
  // GameIDE's own asset files store project-relative paths
  const own = typeof raw?.format === 'string' && raw.format.startsWith('gameide');
  return { image: own ? String(img).replace(/^\/+/, '') : resolveRel(rel, String(img)), frames, animations };
}

export function parseTilemap(raw: any, rel: string): TilemapInfo {
  const ts = Array.isArray(raw?.tilesets) ? raw.tilesets[0] : raw?.tileset;
  const tileW = Number(raw?.tileWidth ?? raw?.tilewidth ?? raw?.tileSize ?? ts?.tileWidth ?? ts?.tilewidth) || 16;
  const tileH = Number(raw?.tileHeight ?? raw?.tileheight ?? raw?.tileSize ?? ts?.tileHeight ?? ts?.tileheight) || tileW;
  const width = Number(raw?.width ?? raw?.columns ?? raw?.cols) || 16;
  const height = Number(raw?.height ?? raw?.rows) || 16;
  const layers: number[][] = [];
  const ls = Array.isArray(raw?.layers) ? raw.layers : raw?.data ? [{ data: raw.data }] : [];
  for (const l of ls) {
    if (l?.visible === false || l?.collision === true) continue;
    const d = l?.data ?? l?.tiles;
    if (Array.isArray(d)) layers.push(Array.isArray(d[0]) ? (d as any[]).flat().map(Number) : d.map(Number));
  }
  const sources: any[] = Array.isArray(raw?.tilesets) && raw.tilesets.length ? raw.tilesets : [ts];
  const sets = sources.map((set): SpriteTiles => {
    const image = set?.image ?? raw?.image ?? raw?.tilesetImage;
    const own = typeof raw?.format === 'string' && raw.format.startsWith('gameide');
    return {
      image: image ? own ? String(image).replace(/^\/+/, '') : resolveRel(rel, String(image)) : undefined,
      columns: Number(set?.columns) || undefined,
      margin: Number(set?.margin) || 0, spacing: Number(set?.spacing) || 0,
      firstGid: Number(set?.firstgid ?? set?.firstGid ?? raw?.indexBase ?? 1),
      w: Number(set?.tileWidth ?? set?.tilewidth) || tileW,
      h: Number(set?.tileHeight ?? set?.tileheight) || tileH,
      count: Number(set?.tileCount ?? set?.tilecount) || Infinity,
    };
  }).sort((a, b) => b.firstGid - a.firstGid);
  return { width, height, tileW, tileH, layers, sets };
}
