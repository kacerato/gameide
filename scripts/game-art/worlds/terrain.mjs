import { Pix, seq, clip, rng, slug } from './kit.mjs';

// A diagonal só afeta o canto quando os dois lados estão conectados.
const pairs = [3, 6, 12, 9];
const full = (m) => pairs.reduce((v, p, i) => ((m & p) === p ? v | (16 << i) : v), m);
export const masks = seq(16, full);
for (let m = 0; m < 256; m++) if ((full(m & 15) & m) === m && !masks.includes(m)) masks.push(m);
export function maskAt(x, y, has) {
  let m = 0;
  for (const [dx, dy, b] of [
    [0, -1, 1],
    [1, 0, 2],
    [0, 1, 4],
    [-1, 0, 8],
    [1, -1, 16],
    [1, 1, 32],
    [-1, 1, 64],
    [-1, -1, 128],
  ])
    if (has(x + dx, y + dy)) m |= b;
  return full(m & 15) & m;
}
const vale = [
  ['Grama', 'grass', 'grass fern lime pine'],
  ['Terra batida', 'soil', 'sand clay oat umber'],
  ['Arado seco', 'rows', 'copper umber sand clay'],
  ['Arado molhado', 'rows', 'umber ink clay night'],
  ['Caminho de pedra', 'stone', 'steel slate light storm'],
  ['Areia', 'sand', 'oat sand peach copper'],
  ['Água rasa', 'water', 'blue navy aqua white'],
  ['Água funda', 'water', 'navy storm blue aqua'],
  ['Penhasco', 'cliff', 'clay umber sand ink'],
  ['Ponte de madeira', 'plank', 'copper clay oat umber'],
  ['Paralelepípedo', 'brick', 'light steel ice slate'],
  ['Calçada', 'slab', 'steel slate light storm'],
  ['Canteiro', 'garden', 'clay umber sand brick'],
  ['Piso de madeira', 'plank', 'sand clay oat umber'],
  ['Piso de pedra', 'slab', 'slate storm steel night'],
  ['Tapete', 'rug', 'red brick gold wine'],
  ['Parede com rodapé', 'wall', 'oat copper peach umber'],
  ['Chão de caverna', 'stone', 'slate storm steel night'],
  ['Parede de mina', 'cliff', 'storm night slate ink'],
  ['Trilhos', 'rail', 'copper umber light storm'],
  ['Cerca', 'fence', 'sand umber oat ink'],
];
const ecos = [
  ['Papel dourado', 'paper', 'cream sand white copper'],
  ['Jardim rubro', 'grass', 'coral pink cream brick'],
  ['Canal da tinta', 'water', 'slate storm pink cream'],
  ['Passarela de bambu', 'bamboo', 'lime fern cream pine'],
  ['Musgo', 'grass', 'grass fern lime pine'],
  ['Lago de jade', 'water', 'fern pine teal aqua'],
  ['Tatame', 'rug', 'oat sand cream pine'],
  ['Laca do templo', 'plank', 'red brick coral plum'],
  ['Muralha do templo', 'wall', 'cream pink white plum'],
  ['Caminho do santuário', 'slab', 'steel slate light storm'],
];
const coroa = [
  ['Pedra do castelo', 'brick', 'steel slate light storm'],
  ['Madeira antiga', 'plank', 'clay umber sand ink'],
  ['Ladrilho real', 'slab', 'slate storm steel night'],
  ['Muralha', 'brick', 'slate storm fir night'],
  ['Tapete real', 'rug', 'wine plum honey ink'],
  ['Metal oxidado', 'metal', 'fir slate copper night'],
];

function texture(p, kind, colors, k, t) {
  const [base, low, hi, dark] = colors,
    c = new Pix(16, 16, base),
    rand = rng(5568 + k * 4971);
  if (['brick', 'slab', 'stone', 'plank', 'bamboo', 'metal'].includes(kind)) {
    const size = kind === 'metal' ? 16 : kind === 'slab' ? 8 : kind === 'bamboo' ? 4 : 8;
    const h = ['brick', 'plank', 'bamboo'].includes(kind) ? 4 : size;
    for (let y = 0; y < 16; y += h)
      for (let x = (y / h) % 2 && kind !== 'slab' ? -size / 2 : 0; x < 16; x += size) {
        c.box(x, y, size, h, low);
        c.box(x + 1, y + 1, size - 1, h - 1, base);
        c.box(x + 1, y + 1, 2 + rand(size - 2), 1, hi);
        c.dot(x + 1, y + h - 1, low);
        if (kind === 'plank') {
          c.box(x + 2 + rand(2), y + 2, 2 + rand(3), 1, low);
          c.dot(x + 7, y + 1, dark);
        }
        if (kind === 'bamboo') c.box(x + 1, y + 1, 1, h - 1, hi);
        if (kind === 'stone')
          c.path(
            [
              [x + 4, y + 7],
              [x + 6, y + 6],
              [x + 7, y + 4],
            ],
            low
          );
        if (kind === 'metal')
          for (const a of [2, 13])
            for (const b of [2, 13]) {
              c.box(a, b, 2, 2, dark);
              c.dot(a, b, hi);
            }
      }
  } else if (kind === 'water') {
    for (let n = 0; n < 4; n++) {
      const x = (rand(16) + t * (n % 2 ? 1 : -1) + 16) % 16,
        y = n * 4 + rand(3) + 1;
      for (let u = 0; u < 3; u++) c.dot((x + u) % 16, y - (u === 1 && n % 2), n % 2 ? hi : low);
      c.dot((x + 4) % 16, y, n % 2 ? dark : hi);
    }
  } else if (kind === 'rows') {
    for (let y = 1; y < 16; y += 5) {
      c.box(0, y + 1, 16, 2, low);
      c.box(0, y - 1, 16, 1, hi);
      for (let x = 0; x < 16; x += 3) c.dot(x + rand(3), y + (rand(2) ? -1 : 1), base);
    }
    for (let j = 0; j < 6; j++) c.dot(rand(16), rand(16), low);
  } else if (kind === 'wall') {
    for (let x of [0, 13]) {
      c.box(x, 0, 3, 16, dark);
      c.box(x + 1, 0, 1, 16, low);
    }
    c.box(3, 2, 10, 1, hi);
    c.box(3, 12, 10, 4, dark);
    c.box(3, 13, 10, 2, low);
    c.box(3, 13, 9, 1, hi);
    c.box(5 + rand(6), 6, 1, 3, low);
  } else if (kind === 'rug' || kind === 'paper') {
    for (let i = 0; i < 16; i++) {
      c.dot(i, i, low);
      c.dot(15 - i, i, low);
      if (kind === 'paper') {
        c.dot(0, i, low);
        c.dot(i, 0, low);
        c.dot(i, i + 1, hi);
      }
    }
    c.oval(7, 7, 3, 3, hi);
    c.oval(7, 7, 2, 2, low);
    c.dot(7, 7, dark);
    c.dot(2 + rand(12), 2 + rand(12), hi);
  } else if (kind === 'cliff') {
    for (let y = 0; y < 16; y += 8)
      for (let x = -y / 2; x < 16; x += 8) {
        c.box(x + 1, y, 7, 2, hi);
        c.box(x + 1, y + 2, 2, 4, hi);
        c.box(x + 5, y + 3, 3, 5, low);
        c.box(x + 1, y + 7, 7, 1, dark);
        c.box(x + 4, y + 6, rand(3) + 1, 1, low);
      }
  } else if (kind === 'grass' || kind === 'garden') {
    for (let a = 0; a < (kind === 'garden' ? 6 : 4); a++) {
      const x = 2 + rand(12),
        y = 2 + rand(12);
      c.dot(x - 1, y, low);
      c.dot(x, y + 1, low);
      c.dot(x + 1, y - 1, hi);
      c.dot(x + 1, y, hi);
      if ((k > 3 && a < k - 3) || kind === 'garden') {
        c.box(x, y, 1, 3, p.fern);
        c.dot(x - 1, y + 1, p.lime);
        const col = [p.cream, p.gold, p.pink, p.red, p.coral][(k + a) % 5];
        c.box(x - 1, y - 1, 3, 1, col);
        c.box(x, y - 2, 1, 3, col);
        c.dot(x, y - 1, p.honey);
      }
    }
  } else {
    for (let i = 0; i < 15; i++) {
      const x = rand(16),
        y = rand(16);
      c.box(x, y, 1 + rand(2), 1, i % 2 ? hi : low);
      if (i % 5 === 1) c.dot(x, y + 1, low);
    }
    if (kind === 'sand' && k % 2) {
      const x = 3 + rand(9);
      c.box(x, 9, 3, 2, p.coral);
      c.box(x + 1, 9, 2, 1, p.cream);
    }
  }
  return c;
}
function connectors(p, kind, [base, low, hi, dark], m, k) {
  const c = new Pix(16, 16),
    rail = kind === 'rail';
  if (rail) {
    for (const [bit, x, y, w, h] of [
      [1, 4, 0, 8, 9],
      [4, 4, 7, 8, 9],
      [2, 7, 4, 9, 8],
      [8, 0, 4, 9, 8],
    ]) {
      if (!(m & bit)) continue;
      for (let j = 0; j < 2; j++)
        if (bit & 5) {
          c.box(2, y + j * 4, 12, 3, low);
          c.box(3, y + j * 4, 10, 1, base);
        } else {
          c.box(x + j * 4, 2, 3, 12, low);
          c.box(x + j * 4, 3, 1, 10, base);
        }
    }
    for (const i of [4, 10]) {
      if (m & 5 || !m) {
        const a = m & 1 ? 0 : 4,
          b = m & 4 ? 16 : 12;
        c.box(i, a, 2, b - a, dark);
        c.box(i, a, 1, b - a, hi);
      }
      if (m & 10) {
        const a = m & 8 ? 0 : 4,
          b = m & 2 ? 16 : 12;
        c.box(a, i, b - a, 2, dark);
        c.box(a, i, b - a, 1, hi);
      }
    }
  } else {
    if (m & 5) {
      const y = m & 1 ? 0 : 7,
        hh = (m & 4 ? 16 : 10) - y;
      c.box(6, y, 4, hh, dark);
      c.box(7, y, 2, hh, low);
      c.box(7, y, 1, hh, base);
    }
    for (const y of [5, 10]) {
      const x = m & 8 ? 0 : 6,
        w = (m & 2 ? 16 : 10) - x;
      c.box(x, y, w, 4, dark);
      c.box(x, y + 1, w, 2, low);
      c.box(x, y + 1, w, 1, base);
    }
    c.box(5, 3, 6, 12, dark);
    c.box(6, 2, 4, 12, low);
    c.box(6, 3, 3, 10, base);
    c.box(6, 3, 4, 2, hi);
    c.dot(7, 6, dark);
    c.dot(7, 11, low);
    if (k) c.box(7, 2, 2, 2, [p.fern, p.red, p.coral, p.pink, p.aqua, p.plum, p.grass, p.lime, p.gold][k - 1]);
  }
  for (let j = 0; j < 4; j++)
    if ((m & pairs[j]) === pairs[j] && !(m & (16 << j))) {
      const x = j < 2 ? 10 : 4,
        y = j === 0 || j === 3 ? 4 : 10;
      c.box(x, y, 2, 2, dark);
      c.dot(x, y, rail ? p.gold : hi);
    }
  if (rail && k) c.dot(5, 5, [p.gold, p.red, p.pine, p.clay, p.white, p.orange, p.coral, p.steel, p.plum][k - 1]);
  return c;
}
function tile(p, kind, colors, m, k, t) {
  if (['rail', 'fence'].includes(kind)) return connectors(p, kind, colors, m, k);
  const c = texture(p, kind, colors, k, t),
    [, low, hi, dark] = colors,
    wet = kind === 'water';
  if (k && !wet && kind !== 'grass' && kind !== 'garden') {
    const x = 3 + ((k * 3) % 10),
      y = 3 + ((k * 7) % 9);
    c.box(x, y, 2, 1, low);
    c.dot(x + 1, y - 1, hi);
    c.dot(x + 2, y + 1, dark);
  }
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const edges = [y, 15 - x, 15 - y, x];
      let d = 16;
      for (let i = 0; i < 4; i++) {
        const a = edges[i],
          b = edges[(i + 1) % 4],
          u = m & (1 << i),
          v = m & (1 << (i + 1) % 4);
        if (!u) d = Math.min(d, a);
        if (!v && !u) d = Math.min(d, a + b - 3);
        if (u && v && !(m & (16 << i))) d = Math.min(d, a + b - 4);
      }
      if (d < 0) c.dot(x, y, 0);
      else if (d === 0)
        c.dot(x, y, wet ? dark : kind === 'grass' ? p.fir : kind === 'sand' ? low : kind === 'soil' ? low : dark);
      else if (wet && d === 1) c.dot(x, y, hi);
      else if (wet && d === 2 + ((x + y + t * 2) % 7 < 3 ? 1 : 0)) c.dot(x, y, (x + y + t * 2) % 7 < 3 ? dark : hi);
      else if (!wet && d === 1) c.dot(x, y, kind === 'cliff' && y > 9 ? low : hi);
      else if (d === 2 && kind === 'rug') c.dot(x, y, dark);
    }
  return c;
}
export function terrains(w) {
  const families = [vale, ecos, coroa][['vale-do-orvalho', 'ecos-de-sumire', 'coroa-de-ferrugem'].indexOf(w.id)];
  let gid = 1;
  for (const [label, kind, palette] of families) {
    const id = slug(label),
      colors = palette.split(' ').map((k) => w.p[k]),
      n = kind === 'water' ? 4 : 1;
    const type = kind === 'water' ? 'water' : kind === 'grass' ? 'grass' : 'dirt';
    const rows = seq(56, (i) =>
      clip(
        i < 47 ? 'mascara_' + masks[i] : 'variante_' + (i - 46),
        n,
        n === 4 ? 5 : 1,
        (t) => tile(w.p, kind, colors, masks[i] ?? 255, Math.max(0, i - 46), t),
        n > 1 ? 'loop' : 'once'
      )
    );
    const key = 'terrenos/' + id,
      canvas = w.sheet(key, rows, 8, { masks });
    const ts = {
      id,
      name: label,
      image: 'assets/mundo/' + key + '.png',
      tileWidth: 16,
      tileHeight: 16,
      imageWidth: canvas.w,
      imageHeight: canvas.h,
      margin: 0,
      spacing: 0,
      firstGid: gid,
      columns: 8,
      tileCount: n * 56,
      terrainRules: { [type]: seq(16, (i) => i * n) },
      blob: {
        type,
        indices: Object.fromEntries(masks.map((m, i) => [m, i * n])),
        fills: seq(9, (i) => (47 + i) * n),
        frames: n,
        fps: n === 4 ? 5 : 1,
      },
    };
    gid += ts.tileCount;
    w.tilesets.push(ts);
  }
}
