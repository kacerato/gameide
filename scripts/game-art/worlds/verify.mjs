import assert from 'node:assert/strict';
import { join } from 'node:path';
import { readdirSync } from 'node:fs';
import { games } from '../pixels.mjs';
import { masks, maskAt } from './terrain.mjs';

function fingerprints(canvas, frames) {
  return frames.map((f) => {
    let data = [];
    for (let j = 0; j < f.h; j++)
      data.push(...canvas.data.subarray((f.y + j) * canvas.w + f.x, (f.y + j) * canvas.w + f.x + f.w));
    assert(data.some(Boolean), 'Quadro vazio ' + f.name);
    return data.join(',');
  });
}
export function verifyWorlds(png, info, palette) {
  assert.equal(new Set(masks).size, 47);
  for (const [g, game] of ['vale-do-orvalho', 'ecos-de-sumire', 'coroa-de-ferrugem'].entries()) {
    const dir = join(games, game),
      base = join(dir, 'assets/mundo'),
      files = info(join(base, 'catalogo.json')).entries;
    const inventory = new Map(),
      colors = new Set();
    let frames = 0,
      clips = 0,
      animCount = 0;
    for (const spec of files) {
      const path = join(dir, spec.path),
        c = png(path + '.png');
      for (const color of c.data) if (color) colors.add(color);
      assert.equal(c.w, (spec.columns ?? 1) * spec.width, spec.key);
      if (!spec.frames) {
        assert.equal(c.h, spec.height);
        continue;
      }
      const atlas = info(path + '.atlas.json'),
        anim = info(path + '.anim.json'),
        meta = info(path + '.json');
      assert.equal(atlas.format, 'gameide-atlas');
      assert.equal(anim.format, 'gameide-anim');
      assert.equal(atlas.image, spec.path + '.png');
      assert.equal(anim.atlas, spec.path + '.atlas.json');
      assert.equal(atlas.frames.length, spec.frames);
      assert.equal(anim.clips.length, spec.clips);
      assert.equal(meta.image, spec.key.split('/').at(-1) + '.png');
      assert.equal(c.w * c.h, spec.frames * spec.width * spec.height);
      assert.equal(atlas.grid.cellW, spec.width);
      assert.equal(atlas.grid.cellH, spec.height);
      assert.equal(new Set(atlas.frames.map((f) => f.name)).size, spec.frames);
      const signatures = fingerprints(c, atlas.frames);
      atlas.frames.forEach((f, i) => {
        assert.equal(f.w, spec.width);
        assert.equal(f.h, spec.height);
        assert.equal(f.x, (i % spec.columns) * f.w);
        assert.equal(f.y, Math.floor(i / spec.columns) * f.h);
      });
      const all = new Set();
      for (const [i, clip] of anim.clips.entries()) {
        const row = meta.animations[i];
        assert.equal(row.name, clip.name);
        assert.equal(row.fps, clip.fps);
        assert.equal(row.mode, clip.mode);
        assert(row.fps > 0 && row.frames.length);
        assert.deepEqual(
          clip.frames,
          row.frames.map((idx) => atlas.frames[idx].name)
        );
        for (const idx of row.frames) all.add(idx);
        if (row.frames.length > 1) {
          animCount++;
          const n = new Set(row.frames.map((f) => signatures[f])).size;
          assert(n >= 2, spec.key + ' sem movimento em ' + row.name);
        }
      }
      assert.equal(all.size, spec.frames);
      frames += spec.frames;
      clips += spec.clips;
      if (spec.key.startsWith('terrenos/')) {
        const baseFrames = meta.animations.slice(0, 47).map((a) => signatures[a.frames[0]]);
        assert.equal(new Set(baseFrames).size, 47, spec.key + ' repete bordas');
        assert.equal(
          new Set(meta.animations.slice(47).map((a) => signatures[a.frames[0]])).size,
          9,
          spec.key + ' repete variações'
        );
      }
      inventory.set(spec.path + '.atlas.json', meta);
    }
    if (!g) for (const color of colors) assert(palette.has(color), 'Fora da paleta ' + color.toString(16));
    assert(colors.has(0x3f2631));
    const sets = info(join(dir, 'assets/tileset.json')).tilesets;
    let first = 1;
    for (const ts of sets) {
      assert.equal(ts.firstGid, first);
      first += ts.tileCount;
      if (!ts.blob) continue;
      const { type, indices, frames: n } = ts.blob;
      assert.equal(ts.tileCount, 56 * n);
      assert.equal(Object.keys(indices).length, 47);
      assert.equal(new Set(Object.values(indices)).size, 47);
      assert.equal(ts.terrainRules[type].length, 16);
      for (const [i, mask] of masks.entries()) {
        assert.equal(indices[mask], i * n);
        if (i < 16) assert.equal(ts.terrainRules[type][i], i * n);
      }
      if (type === 'water') assert.equal(n, 4);
    }
    const list = readdirSync(join(base, 'mapas')).filter((x) => x.endsWith('.tilemap.json'));
    assert.equal(list.length, [4, 3, 1][g]);
    for (const f of list) {
      const map = info(join(base, 'mapas', f)),
        ids = new Set();
      for (const set of map.tilesets) {
        const image = png(join(dir, set.image));
        assert.equal(image.w, set.imageWidth);
        assert.equal(image.h, set.imageHeight);
        for (let i = 0; i < set.tileCount; i++) {
          assert(!ids.has(set.firstGid + i));
          ids.add(set.firstGid + i);
        }
      }
      for (const layer of map.layers)
        if (layer.type === 'tile') {
          assert.equal(layer.data.length, map.width * map.height);
          for (const gid of layer.data) assert(!gid || ids.has(gid), f + ' GID ' + gid);
          assert(layer.data.some(Boolean), f + ' camada vazia ' + layer.name);
          const ts = map.tilesets.find((s) => s.name === layer.name);
          if (!ts?.blob) continue;
          for (let i = 0; i < layer.data.length; i++)
            if (layer.data[i]) {
              const mask = maskAt(
                i % map.width,
                Math.floor(i / map.width),
                (x, y) => x >= 0 && x < map.width && y >= 0 && y < map.height && layer.data[x + y * map.width]
              );
              const idx = layer.data[i] - ts.firstGid;
              assert(
                ts.blob.indices[mask] === idx || (mask === 255 && ts.blob.fills.includes(idx)),
                layer.name + ' ' + idx
              );
            }
        } else
          for (const obj of layer.objects)
            if (obj.type === 'ator') {
              const { atlas, clip, frame } = obj.properties;
              const meta = inventory.get(atlas) ?? info(join(dir, atlas.replace('.atlas.json', '.json')));
              assert(
                meta.animations.some((a) => a.name === clip && a.frames.length > frame),
                atlas + ' ' + clip
              );
            }
    }
    console.log(
      game,
      files.length,
      'imagens',
      inventory.size,
      'atlas',
      frames,
      'quadros',
      clips,
      'clipes',
      animCount,
      'animados',
      sets.length - 1,
      'terrenos',
      list.length,
      'mapas'
    );
  }
}
