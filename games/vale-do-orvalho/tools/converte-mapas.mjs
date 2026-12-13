// Converte os mapas pintados com o tileset provisório (assets/tmp/terreno) para os TERRENOS FINAIS
// de assets/tileset.json (blob de 47 peças com máscara de 8 vizinhos, variantes e água animada).
// Tiles sem terreno final (paredes internas, capacho, decoração) continuam no tileset provisório.
// Depois disso os mapas são editados no editor de tilemap da IDE com os terrenos finais.
// node games/vale-do-orvalho/tools/converte-mapas.mjs [--so=fazenda]
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const TS = read('assets/tileset.json').tilesets;
const byId = Object.fromEntries(TS.map((t) => [t.id, t]));
const NAMES = Object.fromEntries(Object.entries(read('assets/tmp/terreno.indices.json')).map(([n, i]) => [i, n]));
const only = (process.argv.find((a) => a.startsWith('--so=')) || '').slice(5);

// tile provisório -> tileset final (mesma tabela que o manifesto usava para redesenhar)
const MAPA = [
  [/^grama/, 'grama'], [/^terra(_auto_\d+)?$/, 'terra_batida'], [/^agua_auto_/, 'agua_rasa'], [/^agua_funda$/, 'agua_funda'],
  [/^areia/, 'areia'], [/^caminho_pedra$/, 'caminho_de_pedra'], [/^paralelepipedo$/, 'paralelepipedo'], [/^calcada$/, 'calcada'],
  [/^canteiro$/, 'canteiro'], [/^piso_madeira$/, 'piso_de_madeira'], [/^piso_pedra$/, 'piso_de_pedra'], [/^tapete$/, 'tapete'],
  [/^caverna_chao/, 'chao_de_caverna'], [/^caverna_teto$/, 'parede_de_mina'], [/^deco_trilho$/, 'trilhos'], [/^ponte_[vh]$/, 'ponte_de_madeira'],
  [/^penhasco$/, 'penhasco'],
];
const finalFor = (name) => { for (const [re, id] of MAPA) if (re.test(name)) return id; return null; };

// propriedades por tileset (lidas pelo jogo e pelo editor)
const PROPS = { agua_rasa: { agua: true, solid: true }, agua_funda: { agua: true, solid: true }, parede_de_mina: { solid: true }, penhasco: { solid: true } };

function rnd(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function convert(id) {
  const path = `maps/${id}.tilemap.json`;
  const map = read(path);
  const W = map.width, H = map.height;
  const tmp = map.tilesets.find((t) => t.image === 'assets/tmp/terreno.png');
  if (!tmp) { console.log(id, 'já convertido'); return; }
  const r = rnd(id.length * 7349);
  // 1) terreno final de cada célula por camada
  const used = new Set();
  const layers = map.layers.filter((l) => l.type === 'tile' && !l.collision);
  const terr = new Map();
  for (const l of layers) {
    const t = l.data.map((g) => (g >= tmp.firstGid && g < tmp.firstGid + tmp.tileCount ? finalFor(NAMES[g - tmp.firstGid] ?? '') : null));
    t.forEach((k) => k && used.add(k));
    terr.set(l, t);
  }
  // 2) tilesets: provisório mantém os gids 1..128; os finais vêm depois
  let next = tmp.firstGid + tmp.tileCount;
  const finals = {};
  const tilesets = [tmp];
  for (const tid of [...used].sort()) {
    const src = byId[tid];
    const ts = { ...JSON.parse(JSON.stringify(src)), firstGid: next };
    if (PROPS[tid]) ts.properties = { ...(ts.properties ?? {}), ...PROPS[tid] };
    finals[tid] = ts;
    tilesets.push(ts);
    next += ts.tileCount;
  }
  // 3) pinta com máscara blob (borda do mapa conecta)
  const N = [[0, -1, 1], [1, 0, 2], [0, 1, 4], [-1, 0, 8]];
  const C = [[1, -1, 16, 3], [1, 1, 32, 6], [-1, 1, 64, 12], [-1, -1, 128, 9]];
  for (const l of layers) {
    const t = terr.get(l);
    const same = (x, y, k) => (x < 0 || y < 0 || x >= W || y >= H) ? true : t[y * W + x] === k;
    l.data = l.data.map((g, i) => {
      const k = t[i];
      if (!k) return g;
      const ts = finals[k];
      const x = i % W, y = Math.floor(i / W);
      let m = 0;
      for (const [dx, dy, bit] of N) if (same(x + dx, y + dy, k)) m |= bit;
      for (const [dx, dy, bit, pair] of C) if ((m & pair) === pair && same(x + dx, y + dy, k)) m |= bit;
      let local = ts.blob.indices[m];
      if (m === 255 && ts.blob.fills?.length && r() < 0.22) local = ts.blob.fills[Math.floor(r() * ts.blob.fills.length)];
      return ts.firstGid + local;
    });
  }
  map.tilesets = tilesets;
  map.autotile = { ...(map.autotile ?? {}), edgeConnects: true };
  writeFileSync(join(ROOT, path), JSON.stringify(map, null, 2));
  console.log(id, '->', [...used].sort().join(', '));
}

for (const id of ['fazenda', 'vila', 'praia', 'casa', 'loja', 'caverna']) if (!only || only === id) convert(id);
