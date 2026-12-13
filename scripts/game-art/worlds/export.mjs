// Exporte depois de gerar e validar os PNGs. Requer jszip, já usado pelo GameIDE.
import fs from 'node:fs';
import { join, basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';
import { games, sheetPreview, save } from '../pixels.mjs';
const here = fileURLToPath(new URL('.', import.meta.url)),
  root = dirname(games.replace(/[\\/]$/, ''));
const read = (f) => fs.readFileSync(f),
  info = (f) => JSON.parse(read(f));
const uri = (file, mime = 'image/png') => 'data:' + mime + ';base64,' + read(file).toString('base64');
const zip = new JSZip(),
  date = new Date(2000, 0, 1);
function add(dest, from = join(root, dest)) {
  const body = Buffer.isBuffer(from) ? from : read(from);
  if (!zip.file(dest)) zip.file(dest, body, { date });
}
const nice = (str) => str.replaceAll('_', ' ').replace(/^./, (v) => v.toUpperCase());
const special = {
  agua_rasa: 'Água rasa',
  agua_funda: 'Água funda',
  arvores: 'Árvores',
  modulos: 'Módulos',
  itens: 'Inventário',
  clima_pesca: 'Clima e pesca',
  luzes: 'Luzes noturnas',
  irrigacao: 'Irrigação',
  poco: 'Poço',
  regras: 'Regras',
  rei: 'Rei deposto',
  mensageira: 'Sumirê',
  dialogo: 'Diálogo',
  dialogo_exemplo: 'Diálogo com retrato',
  ceu: 'Céu',
  tensao: 'Tensão da linha',
  hud: 'HUD',
  npcs: 'Moradores',
  tome: 'Tomé',
  sumire: 'Sumirê',
};
const packs = [];
for (const [i, [id, name, accent]] of [
  ['vale-do-orvalho', 'Vale do Orvalho', '#83edc0'],
  ['ecos-de-sumire', 'Ecos de Sumirê', '#ffadb8'],
  ['coroa-de-ferrugem', 'Coroa de Ferrugem', '#ffbb62'],
].entries()) {
  const base = join(games, id),
    catalog = info(join(base, 'assets/mundo/catalogo.json')),
    sets = info(join(base, catalog.tileset)).tilesets;
  const images = [],
    prefix = 'games/' + id + '/';
  const insert = (path) => add(prefix + path);
  for (const path of [
    'ASSETS_LICENSES.md',
    'assets/mundo/catalogo.json',
    catalog.tileset,
    'assets/fundo.png',
    'assets/logo.png',
    'assets/titulo.png',
    'assets/titulo.json',
    'assets/jogar.png',
  ])
    insert(path);
  if (!i) {
    for (const n of ['cartografa', 'retratos', 'efeitos'])
      for (const ext of ['.png', '.json', '.atlas.json', '.anim.json']) insert('assets/' + n + ext);
    for (const n of ['elenco.json', 'paleta.hex', 'pomar.png', 'regar.pixel.json']) insert('assets/' + n);
    for (const f of fs.readdirSync(join(base, 'assets/ui')))
      if (/^[\w.-]+\.(png|json)$/.test(f)) insert('assets/ui/' + f);
  }
  if (i === 2) {
    insert('assets/sprites.json');
    insert('assets/mundo/parallax.json');
  }
  if (i) insert('assets/mundo/ui/layout.json');
  for (const file of [['fazenda', 'vila', 'casa', 'mina'], ['papel', 'bambu', 'templo'], ['castelo']][i]) {
    const path = 'assets/mundo/mapas/' + file + '.tilemap.json',
      src = join(sheetPreview, 'mundo', file + '.png');
    insert(path);
    const map = info(join(base, path));
    images.push({
      category: 'Mapas',
      title: nice(file),
      name: file,
      map,
      path,
      width: map.width * 16,
      height: map.height * 16,
      src: uri(src),
    });
  }
  const groups = [
    'Mapa e cenário',
    'Personagens',
    'Plantações e objetos',
    'Inimigos',
    'Chefes',
    'Terrenos',
    'Interface e efeitos',
    'No jogo',
  ];
  const entries = [];
  for (const spec of catalog.entries) {
    const { key, path } = spec,
      [folder] = key.split('/'),
      n = basename(key);
    const group =
      folder === 'jogo'
        ? 7
        : folder === 'terrenos'
          ? 5
          : folder === 'inimigos'
            ? 3
            : folder === 'chefes'
              ? 4
              : ['ui', 'pesca', 'luzes', 'noite', 'clima_pesca', 'efeitos'].includes(folder)
                ? 6
                : ['moradores', 'animais', 'rei', 'mensageira', 'retratos'].includes(folder)
                  ? 1
                  : [
                        'arvores',
                        'natureza',
                        'paisagem',
                        'modulos',
                        'parallax',
                        'vila',
                        'paredes',
                        'telhados',
                      ].includes(folder)
                    ? 0
                    : 2;
    insert(path + '.png');
    const { name: label, blob } = sets.find((s) => s.image === path + '.png') ?? {};
    const item = {
      ...spec,
      category: groups[group],
      group,
      name: n,
      title: label ?? special[n] ?? nice(n),
      src: uri(join(base, path + '.png')),
      blob,
    };
    if (spec.frames) {
      for (const [suffix, k] of [
        ['.json', 'meta'],
        ['.anim.json', 'anim'],
        ['.atlas.json', 'atlas'],
      ]) {
        insert(path + suffix);
        item[k] = info(join(base, path + suffix));
      }
      item.rows = item.meta.animations.map(({ name, frames, fps, mode }) => ({ name, frames, fps, mode }));
    }
    entries.push(item);
  }
  images.push(...entries.sort((a, b) => a.group - b.group));
  packs.push({ id, name, accent, images });
}
const logo = uri(join(root, 'public/brand/logo.svg'), 'image/svg+xml');
add('public/brand/logo.svg');
const html = String(read(join(here, 'gallery.html')))
  .replace('@logo', logo)
  .replace('@data', () => JSON.stringify(packs).replaceAll('<', '\\u003c'));
save(sheetPreview, 'mundos.html', html);
add('index.html', Buffer.from(html));
for (const file of fs.readdirSync(join(root, 'scripts/game-art'), { recursive: true })) {
  const path = file.replaceAll('\\', '/');
  if (/^(?:[\w-]+\.mjs|worlds\/[\w-]+\.(?:mjs|html)|pranchas\/(?:mundo\/)?[\w-]+\.png)$/.test(path))
    add('scripts/game-art/' + path);
}
add('scripts/game-art/README.md');
const contents = await zip.generateAsync({
  type: 'nodebuffer',
  compression: 'DEFLATE',
  compressionOptions: { level: 7 },
});
const checked = await JSZip.loadAsync(contents, { checkCRC32: true });
for (const { images, id } of packs)
  for (const n of images) {
    if (n.atlas)
      for (const file of [n.atlas.image, n.anim.atlas]) if (!zip.file('games/' + id + '/' + file)) throw Error(file);
  }
save(join(root, 'docs'), 'GameIDE-mundos.zip', contents);
console.log(
  'GameIDE-mundos.zip',
  Object.values(checked.files).filter((f) => !f.dir).length,
  'arquivos',
  contents.length,
  'bytes'
);
