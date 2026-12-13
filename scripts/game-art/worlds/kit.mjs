import { join } from 'node:path';
import { Pixels, games, tiny, json, rng, sparkle } from '../pixels.mjs';
export { Pixels as Pix, tiny as v, json, rng, sparkle };
export { text } from '../letters.mjs';
export const seq = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
export const dirs = ['sul', 'leste', 'norte', 'oeste'];
export const ink = tiny.ink;
export const paper = {
  ...tiny,
  night: 0x34274d,
  storm: 0x584575,
  slate: 0x8766a0,
  steel: 0xb395bb,
  light: 0xdec9d6,
  white: 0xfffcf1,
  plum: 0x762d56,
  pink: 0xc45179,
  red: 0xd74949,
  brick: 0xa33552,
  coral: 0xfa8589,
  cream: 0xffe8bb,
  oat: 0xffd79a,
  gold: 0xffc54e,
  teal: 0x66d8af,
  pine: 0x25665e,
  fern: 0x349576,
  grass: 0x89c853,
  lime: 0xcde682,
  aqua: 0x8de9eb,
  blue: 0x4998b9,
};
export const rust = {
  ...tiny,
  night: 0x191728,
  storm: 0x28243b,
  slate: 0x38374b,
  steel: 0x666078,
  light: 0xa2a0ad,
  fir: 0x574357,
  plum: 0x502746,
  wine: 0x842e43,
  red: 0xc4353b,
  coral: 0xff6250,
  brick: 0xa84b37,
  copper: 0xcc6738,
  orange: 0xf6713b,
  honey: 0xeea043,
  gold: 0xffd267,
  cream: 0xffedb7,
  teal: 0x53c4bb,
  blue: 0x347092,
  aqua: 0x92e5df,
};
export const rect = (c, x, y, w, h, col, edge = ink) => {
  c.box(x, y, w, h, edge);
  c.box(x + 1, y + 1, w - 2, h - 2, col);
};
export function orb(c, x, y, r, col, hi, low = ink) {
  c.oval(x, y, r, r, low);
  c.oval(x, y - 1, r - 1, r - 1, col);
  c.box(x - Math.floor(r / 2), y - Math.floor(r / 2), r > 3 ? 2 : 1, 1, hi);
}
export function panel(c, x, y, w, h, back, edge, light) {
  c.box(x + 2, y, w - 4, h, ink);
  c.box(x, y + 2, w, h - 4, ink);
  c.box(x + 2, y + 1, w - 4, h - 2, edge);
  c.box(x + 1, y + 2, w - 2, h - 4, edge);
  c.box(x + 3, y + 2, w - 6, 1, light);
  c.box(x + 3, y + 3, w - 6, h - 6, back);
}
export const clip = (name, n, fps, fn, mode = 'loop', meta = {}) => ({ name, cells: seq(n, fn), fps, mode, ...meta });
export const still = (name, cell, meta = {}) => ({ name, cells: [cell], fps: 1, mode: 'once', ...meta });
export function world(id, p) {
  const dir = join(games, id, 'assets'),
    entries = [],
    images = new Map(),
    tilesets = [];
  function sheet(key, rows, cols = rows[0].cells.length, extra = {}) {
    const { w, h } = rows[0].cells[0],
      size = rows.reduce((s, r) => s + r.cells.length, 0);
    if (size % cols || images.has(key)) throw Error('Grade incompleta ' + key + ' ' + size + '/' + cols);
    const canvas = new Pixels(cols * w, (size / cols) * h),
      frames = [],
      clips = [],
      animations = [],
      lookup = new Map();
    for (const { name, cells, fps, mode, ...meta } of rows) {
      if (lookup.has(name)) throw Error(key + ' ' + name);
      const indices = [];
      const ids = cells.map((cell, i) => {
        if (cell.w !== w || cell.h !== h || !cell.data.some(Boolean))
          throw Error('Quadro inválido ' + key + ' ' + name + ' ' + i);
        const n = frames.length,
          x = (n % cols) * w,
          y = Math.floor(n / cols) * h,
          id = extra.framePrefix
            ? extra.framePrefix + '_' + n
            : extra.runtime && cells.length === 1
              ? name
              : name + '_' + i;
        indices.push(n);
        frames.push({ name: id, x, y, w, h });
        canvas.stamp(cell, x, y);
        return id;
      });
      clips.push({ name, frames: ids, fps, mode });
      animations.push({ name, frames: indices, fps, mode, ...meta });
      lookup.set(name, cells);
    }
    const path = extra.runtime ? key.split('/').at(-1) : 'mundo/' + key,
      ref = 'assets/' + path;
    canvas.save(dir, path);
    json(dir, path + '.atlas', {
      format: 'gameide-atlas',
      version: 1,
      image: ref + '.png',
      mode: 'slice',
      grid: { cellW: w, cellH: h, margin: 0, spacing: 0 },
      sources: [],
      padding: 0,
      pot: false,
      frames,
    });
    json(dir, path + '.anim', { format: 'gameide-anim', version: 1, atlas: ref + '.atlas.json', clips });
    json(dir, path, {
      image: key.split('/').at(-1) + '.png',
      frameWidth: w,
      frameHeight: h,
      columns: cols,
      firstFrame: 0,
      animations,
      ...extra,
    });
    entries.push({ key, path: ref, columns: cols, width: w, height: h, frames: size, clips: rows.length });
    images.set(key, { canvas, lookup, animations });
    return canvas;
  }
  function image(key, c) {
    c.save(dir, 'mundo/' + key);
    images.set(key, { canvas: c });
    entries.push({ key, path: 'assets/mundo/' + key, width: c.w, height: c.h });
  }
  function get(key, name, i = 0) {
    const asset = images.get(key),
      c = name == null ? asset?.canvas : asset?.lookup.get(name)?.[i];
    if (!c) throw Error([id, key, name, i].join('/'));
    return c;
  }
  function finish() {
    json(dir, 'tileset', { version: 1, tileWidth: 16, tileHeight: 16, tilesets });
    json(dir, 'mundo/catalogo', {
      id,
      license: 'CC0-1.0',
      sampling: 'nearest',
      outline: '#3F2631',
      tileset: 'assets/tileset.json',
      entries,
    });
  }
  return { id, p, dir, sheet, image, get, entries, images, tilesets, finish };
}
export const slug = (s) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w]+/g, '_')
    .toLowerCase();
