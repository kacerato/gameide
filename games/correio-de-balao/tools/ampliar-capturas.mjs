// Amplia as capturas brutas do preview (docs/bruto/*.png, 1 px = 1 unidade do jogo) para docs/<nome>.png ×3.
//   node games/correio-de-balao/tools/ampliar-capturas.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lerPng, ampliar } from './px.mjs';
const DOCS = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs');
for (const f of readdirSync(join(DOCS, 'bruto')).filter((x) => /^\d\d-.*\.png$/.test(x))) {
  ampliar(lerPng(readFileSync(join(DOCS, 'bruto', f))), 3).save(join(DOCS, f));
  console.log(f);
}
