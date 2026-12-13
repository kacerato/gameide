import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { games } from '../pixels.mjs';
import { masks } from './terrain.mjs';

export async function verifyEditor() {
  const file = join(games, '..', 'src/tools/tilemap/autotile.ts');
  if (!existsSync(file)) return;
  const { assignRule, retile, terrainIndex, retileAll, blobOrder } = await import(pathToFileURL(file));
  assert.deepEqual(blobOrder, masks);
  let total = 0;
  for (const id of ['vale-do-orvalho', 'ecos-de-sumire', 'coroa-de-ferrugem']) {
    const dir = join(games, id, 'assets'),
      catalog = JSON.parse(readFileSync(join(dir, 'tileset.json')));
    const grid = { type: 'tile', collision: false, data: Array(9).fill(0) };
    const map = { width: 3, height: 3, tilesets: catalog.tilesets, layers: [grid] };
    const index = terrainIndex(map);
    for (const ts of map.tilesets.filter((s) => s.blob)) {
      const b = ts.blob,
        offset = ts.firstGid;
      for (let m = 0; m < 256; m++) {
        grid.data.fill(0);
        grid.data[4] = offset;
        [1, 5, 7, 3, 2, 8, 6, 0].forEach((pos, i) => {
          if (m & (1 << i)) grid.data[pos] = offset;
        });
        retile(map, grid, index, 1, 1);
        let expected = m & 15;
        [3, 6, 12, 9].forEach((pair, j) => {
          if ((m & pair) === pair) expected |= m & (16 << j);
        });
        assert.equal(grid.data[4], offset + b.indices[expected], ts.id + ' ' + m);
        total++;
      }
      const rule = masks.map((m) => b.indices[m]);
      [rule[0], rule[16]] = [rule[16], rule[0]];
      grid.data.fill(0);
      grid.data[4] = offset;
      assignRule(map, ts, b.type, rule);
      assert.equal(grid.data[4], offset + rule[0]);
      assert.deepEqual(ts.terrainRules[b.type], rule.slice(0, 16));
      const reopened = JSON.parse(JSON.stringify(map));
      retileAll(reopened);
      assert.equal(reopened.layers[0].data[4], offset + rule[0]);
      assert.equal(Object.keys(reopened.tilesets.find((x) => x.id === ts.id).blob.indices).length, 47);
    }
  }
  const oldMap = {
    width: 3,
    height: 3,
    tilesets: [{ tileCount: 16, firstGid: 1, terrainRules: { grass: Array.from({ length: 16 }, (_, i) => i) } }],
    layers: [
      { type: 'tile', data: Array(9).fill(1) },
      { type: 'tile', collision: true, data: Array(9).fill(1) },
    ],
  };
  retileAll(oldMap);
  assert.deepEqual(oldMap.layers[0].data, [7, 15, 13, 8, 16, 14, 4, 12, 10]);
  assert.deepEqual(oldMap.layers[1].data, Array(9).fill(1));
  console.log('GameIDE', total, 'vizinhanças, edição, persistência e família legada de 16 peças');
}
