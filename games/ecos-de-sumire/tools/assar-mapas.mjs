// "Assa" as camadas de tiles de cada mapa em imagens inteiras (uma por camada
// e por variante de cor). O preview web do Solar2D desenha cada tile como um
// objeto; com a imagem assada o chão do mapa vira 1 draw. O jogo confere o
// hash das camadas: se o mapa foi editado na IDE depois de assado, ele volta a
// desenhar tile a tile (e avisa no console) até rodar este script de novo.
//   node games/ecos-de-sumire/tools/assar-mapas.mjs
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { Pixels, writeJson } from './px.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

function lerPng(file) {
  const b = readFileSync(file); let i = 8, w, h; const idat = [];
  while (i < b.length) {
    const len = b.readUInt32BE(i), t = b.toString('ascii', i + 4, i + 8), d = b.subarray(i + 8, i + 8 + len);
    if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); if (d[9] !== 6 || d[8] !== 8) throw new Error('só PNG RGBA 8 bits: ' + file); }
    if (t === 'IDAT') idat.push(d);
    i += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const p = new Pixels(w, h), stride = w * 4 + 1;
  const prev = new Uint8Array(stride - 1), cur = new Uint8Array(stride - 1);
  for (let y = 0; y < h; y++) {
    const f = raw[y * stride];
    for (let x = 0; x < stride - 1; x++) {
      const v = raw[y * stride + 1 + x], a = x >= 4 ? cur[x - 4] : 0, up = prev[x], c = x >= 4 ? prev[x - 4] : 0;
      let r = v;
      if (f === 1) r = v + a; else if (f === 2) r = v + up; else if (f === 3) r = v + ((a + up) >> 1);
      else if (f === 4) { const pp = a + up - c, pa = Math.abs(pp - a), pb = Math.abs(pp - up), pc = Math.abs(pp - c); r = v + (pa <= pb && pa <= pc ? a : pb <= pc ? up : c); }
      cur[x] = r & 255;
    }
    for (let x = 0; x < w; x++) p.d[y * w + x] = ((cur[x * 4] << 24) | (cur[x * 4 + 1] << 16) | (cur[x * 4 + 2] << 8) | cur[x * 4 + 3]) >>> 0;
    prev.set(cur);
  }
  return p;
}

/** mesmo cálculo de lib/mapa.lua */
export function hashCamadas(map) {
  let h = 7;
  for (const l of map.layers) {
    if (l.type !== 'tile' || l.collision) continue;
    l.data.forEach((g, i) => { h = (h * 31 + g + (i % 977)) % 2147483647; });
  }
  return h;
}

/** imagens do tileset segundo assets/manifest.lua (primeiro candidato existente) */
const MANIFESTO = readFileSync(join(ROOT, 'assets/manifest.lua'), 'utf8');
function tileset(nome) {
  const bloco = new RegExp('\\["' + nome.replace(/[-]/g, '\\-') + '"\\]\\s*=\\s*\\{([\\s\\S]*?)\\n\\t\\}').exec(MANIFESTO);
  if (!bloco) throw new Error('tileset ' + nome + ' não está em assets/manifest.lua');
  const lista = (k) => [...(new RegExp(k + '\\s*=\\s*\\{([^}]*)\\}').exec(bloco[1])?.[1] ?? '').matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  const primeiro = (l) => l.find((c) => existsSync(join(ROOT, c))) ?? l[l.length - 1];
  return { cor: primeiro(lista('cor')), semcor: primeiro(lista('semCor')) };
}

for (const f of readdirSync(join(ROOT, 'maps')).filter((n) => n.endsWith('.tilemap.json'))) {
  const id = f.replace('.tilemap.json', '');
  const map = JSON.parse(readFileSync(join(ROOT, 'maps', f), 'utf8'));
  const ts = map.tilesets[0];
  const nome = ts.name || 'ilha-papel';
  const imgs = tileset(nome);
  const out = { versao: 1, hash: hashCamadas(map), tileset: imgs.cor, camadas: {} };
  for (const variante of ['cor', 'semcor']) {
    const img = lerPng(join(ROOT, imgs[variante]));
    const grupos = { baixo: new Pixels(map.width * 16, map.height * 16), acima: new Pixels(map.width * 16, map.height * 16) };
    let temAcima = false;
    for (const l of map.layers) {
      if (l.type !== 'tile' || l.collision || l.visible === false) continue;
      const alvo = l.name === 'Acima' ? grupos.acima : grupos.baixo;
      l.data.forEach((g, i) => {
        if (!g) return;
        const t = g - ts.firstGid;
        if (l.name === 'Acima') temAcima = true;
        alvo.stamp(img.crop((t % ts.columns) * ts.tileWidth, Math.floor(t / ts.columns) * ts.tileHeight, ts.tileWidth, ts.tileHeight), (i % map.width) * 16, Math.floor(i / map.width) * 16);
      });
    }
    for (const [k, px] of Object.entries(grupos)) {
      if (k === 'acima' && !temAcima) continue;
      const rel = `maps/assado/${id}_${k}_${variante}.png`;
      px.save(join(ROOT, rel));
      (out.camadas[variante] ??= {})[k] = rel;
    }
  }
  writeJson(join(ROOT, 'maps/assado', id + '.json'), out);
  console.log('assado', id, out.hash);
}
