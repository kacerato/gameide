import { world, v, paper, rust } from './kit.mjs';
import { terrains } from './terrain.mjs';
import { orchard } from './orchards.mjs';
import { village } from './village.mjs';
import { inventory, weather } from './inventory.mjs';
import { locals, islandPeople } from './people.mjs';
import { mobs } from './bestiary.mjs';
import { islands } from './islands.mjs';
import { citadel } from './citadel.mjs';
import { ui, modules } from './interface.mjs';
import { profiles } from './profiles.mjs';
import { maps } from './maps.mjs';
import { proofs } from './proofs.mjs';

const packs = [
  ['vale-do-orvalho', v, [terrains, modules, orchard, village, inventory, weather, locals, mobs]],
  ['ecos-de-sumire', paper, [terrains, modules, islandPeople, mobs, islands, ui]],
  ['coroa-de-ferrugem', rust, [terrains, modules, citadel, ui]],
];
export const worlds = [];
for (const [id, p, fns] of packs) {
  const w = world(id, p);
  for (const fn of fns) fn(w);
  profiles(w);
  w.finish();
  w.views = maps(w);
  worlds.push(w);
  console.log(
    id,
    w.entries.length,
    'imagens',
    w.entries.reduce((a, b) => a + (b.frames ?? 0), 0),
    'quadros'
  );
}
proofs(worlds);
