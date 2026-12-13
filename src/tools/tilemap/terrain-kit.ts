import type { ExtensionContext } from '../../core/types';
import { h } from '../../ui/dom';
import { exists, writeFile } from '../asset-kit/io';
import { type Terrain, terrains, type TerrainRules } from './autotile';
import type { Tileset } from './model';

const colors = {
  grass: ['#325052','#4b9561','#7fc75b','#aedc65','#eff49a'],
  dirt:  ['#77404a','#ad6247','#d89059','#edb879','#ffe299'],
  water: ['#25508c','#2877b5','#3ca6de','#69d6e5','#cefafa'],
};

function tile(g: CanvasRenderingContext2D, type: Terrain, mask: number) {
  const pal = colors[type];
  const pixel = (x: number, y: number, color: number, w = 1, hgt = 1) => {
    g.fillStyle = pal[color];
    g.fillRect(x, y, w, hgt);
  };
  const n = mask & 1, e = mask & 2, s = mask & 4, w = mask & 8;
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const dy = y < 8 ? n : s, dx = x < 8 ? w : e;
      const vx = Math.min(x, 15 - x), vy = Math.min(y, 15 - y);
      const edge = Math.min(dx ? 16 : vx, dy ? 16 : vy, dx || dy ? 16 : vx + vy - 2);
      if (edge < 0) continue;
      pixel(x, y, edge === 0 ? 0 : edge === 1 ? (y >= 8 && !s ? 1 : 3) :
        edge === 2 && y >= 8 && !s ? 1 : 2);
    }
  }
  if (type === 'grass') {
    pixel(5, 5, 1, 1, 2); pixel(6, 6, 1); pixel(7, 5, 3); pixel(5, 4, 4);
    pixel(10, 10, 3, 2); pixel(11, 9, 4); pixel(4, 11, 3);
  } else if (type === 'dirt') {
    pixel(5, 6, 1, 3); pixel(5, 5, 3, 2); pixel(10, 9, 1, 2); pixel(10, 8, 4); pixel(7, 11, 3);
  } else {
    pixel(3, 6, 3, 3); pixel(6, 5, 4, 3); pixel(9, 6, 3, 2); pixel(8, 11, 3, 2); pixel(10, 10, 3, 3);
    if (!n) { pixel(3, 2, 4, 4); pixel(7, 3, 4, 2); }
  }
}

export function terrainSample(type: Terrain, mask = 15) {
  const sample = h('canvas', { width: 16, height: 16, 'aria-hidden': true });
  tile(sample.getContext('2d')!, type, mask);
  return sample;
}

export async function terrainKit(ctx: ExtensionContext, w: number, hgt: number) {
  const canvas = h('canvas', { width: 8 * w, height: 6 * hgt });
  const g = canvas.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  const terrainRules: TerrainRules = {};
  terrains.forEach((type, row) => {
    terrainRules[type] = Array.from({ length: 16 }, (_, mask) => {
      const i = row * 16 + mask;
      g.drawImage(terrainSample(type, mask), (i % 8) * w, Math.floor(i / 8) * hgt, w, hgt);
      return i;
    });
  });
  const png = await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('Falha ao criar o PNG.'))));
  const bytes = new Uint8Array(await png.arrayBuffer());
  const stem = 'assets/terrenos-' + w + 'x' + hgt;
  let image = stem + '.png';
  for (let i = 2; await exists(ctx, image); i++) {
    const prev = await ctx.fs.readBinary(ctx.project.abs(image));
    if (prev.length === bytes.length && prev.every((v, n) => bytes[n] === v)) break;
    image = stem + '-' + i + '.png';
  }
  if (!await exists(ctx, image)) await writeFile(ctx, image, bytes);
  const ts: Tileset = {
    name: 'Vale do Broto', image, imageWidth: canvas.width, imageHeight: canvas.height,
    tileWidth: w, tileHeight: hgt, margin: 0, spacing: 0, columns: 8, tileCount: 48, firstGid: 0, terrainRules,
  };
  return { ts, bitmap: await createImageBitmap(png) };
}
