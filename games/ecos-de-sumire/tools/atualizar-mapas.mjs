// Atualiza mapas já editados na IDE sem regenerar o desenho: bloco do tileset
// (propriedades por tile/terreno), camada "Acima" com above=true e objetos novos.
//   node games/ecos-de-sumire/tools/atualizar-mapas.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { tilesetDe } from './gerar-mapas.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const novos = {
  vila: [{ type: 'barco', x: 24, y: 24, w: 1, h: 1, properties: { para: 'porto', spawn: 'barco', id: 'barco_vila', precisaFlag: 'barco_liberado' } }],
};
for (const id of ['vila', 'trilha', 'bosque', 'santuario']) {
  const f = join(ROOT, 'maps', id + '.tilemap.json');
  const m = JSON.parse(readFileSync(f, 'utf8'));
  const ts = m.tilesets[0];
  m.tilesets[0] = { ...tilesetDe(ts.name || 'ilha-papel'), firstGid: ts.firstGid };
  for (const l of m.layers) if (l.type === 'tile' && /^acima/i.test(l.name)) l.above = true;
  const objs = m.layers.find((l) => l.type === 'object').objects;
  for (const o of novos[id] ?? []) {
    if (objs.some((x) => x.type === o.type && x.properties?.id === o.properties.id)) continue;
    objs.push({ id: m.nextObjectId++, name: o.properties.id, type: o.type, x: o.x * 16, y: o.y * 16, width: o.w * 16, height: o.h * 16, properties: o.properties });
  }
  writeFileSync(f, JSON.stringify(m, null, 1) + '\n');
  console.log('atualizado', id);
}
