import { Pix, v as p, rng, orb, still } from './kit.mjs';
const seasons = ['primavera', 'verao', 'outono', 'inverno'];
function flower(c, x, y, col) {
  c.box(x - 2, y, 5, 1, col);
  c.box(x, y - 2, 1, 5, col);
  c.oval(x, y, 1, 1, col);
  c.dot(x, y, p.gold);
}
function leaves(c, x, y, r, col, rand) {
  const [low, base, hi, shine] = col;
  c.oval(x, y, r, r - 1, low);
  c.oval(x - 1, y - 2, r - 1, r - 2, base);
  c.oval(x - 2, y - 3, r - 3, r - 4, hi);
  for (let i = 0; i < r; i++) {
    const a = x - r + 2 + rand(2 * r - 4),
      b = y - 4 + rand(r);
    c.box(a, b, 2, 1, i % 2 ? hi : base);
    c.dot(a + 1, b - 1, i % 3 ? base : low);
  }
  c.box(x - 3, y - r + 2, 3, 1, shine);
  c.dot(x - 4, y - r + 3, shine);
}
function tree(type, s) {
  const c = new Pix(48, 64),
    rand = rng(192 + type),
    pine = type === 1,
    apple = type === 0;
  const cols = [
    [p.fir, p.grass, p.lime, p.cream],
    [p.pine, p.fern, p.grass, p.lime],
    [p.wine, p.brick, p.honey, p.gold],
    [p.storm, p.steel, p.ice, p.white],
  ][s];
  if (pine && s === 2) cols.splice(0, 4, p.pine, p.fir, p.grass, p.lime);
  c.polygon(
    [
      [14, 60],
      [19, 55],
      [21, 31],
      [27, 31],
      [28, 54],
      [33, 61],
      [26, 59],
      [23, 62],
      [21, 59],
    ],
    p.umber
  );
  c.polygon(
    [
      [16, 59],
      [21, 54],
      [22, 29],
      [25, 29],
      [24, 55],
      [21, 58],
    ],
    p.clay
  );
  c.line(22, 47, 22, 53, p.sand);
  c.line(26, 51, 28, 57, p.clay);
  if (pine) {
    for (let k = 0; k < 4; k++) {
      const r = 21 - k * 4,
        y = 49 - k * 10;
      for (let a = -r; a <= r; a++) {
        const py = y - Math.floor(Math.abs(a) / 4) + (Math.abs(a) % 5 === 0 ? 2 : 0);
        const top = y - 17 + Math.floor((Math.abs(a) * 14) / r);
        c.line(23 + a, top, 23 + a, py, cols[0]);
        c.line(23 + a, top, 23 + a, py - 3, cols[1]);
        if (a < r / 2) c.line(23 + a, top, 23 + a, py - 6, cols[2]);
      }
      for (let j = 0; j < 8; j++) {
        const x = 22 + rand(r) - r / 2;
        c.box(x, y - 8 + rand(5), 2, 1, j % 3 ? cols[1] : cols[3]);
      }
    }
    c.polygon(
      [
        [20, 11],
        [23, 3],
        [27, 12],
      ],
      cols[2]
    );
    c.line(23, 4, 22, 9, cols[3]);
  } else {
    const blobs = apple
      ? [
          [12, 36, 10],
          [32, 35, 12],
          [22, 39, 10],
          [21, 25, 15],
          [10, 24, 8],
          [35, 24, 9],
          [29, 17, 10],
          [18, 17, 10],
          [23, 12, 9],
        ]
      : [
          [12, 33, 11],
          [33, 32, 12],
          [23, 39, 11],
          [26, 25, 14],
          [10, 22, 8],
          [36, 20, 8],
          [17, 15, 12],
          [30, 13, 10],
          [23, 10, 8],
        ];
    for (const [x, y, r] of blobs) {
      c.line(24, 45, x, y, p.umber);
      c.line(23, 44, x - 2, y, p.umber);
    }
    for (const [x, y, r] of blobs) {
      if (s !== 3) leaves(c, x, y, r, cols, rand);
      else {
        c.line(x, y, x + 4, y - 8, p.umber);
        c.line(x, y - 2, x - 4, y - 6, p.clay);
        c.oval(x, y - 5, 5, 2, p.light);
        c.oval(x, y - 6, 4, 1, p.white);
      }
    }
    if (apple)
      for (const [x, y] of [
        [10, 26],
        [18, 16],
        [30, 11],
        [25, 32],
        [36, 24],
        [14, 38],
        [33, 40],
        [25, 22],
      ]) {
        if (!s) flower(c, x, y, x % 3 ? p.white : p.pink);
        if (s === 1 || s === 2) {
          orb(c, x, y, 2, s === 1 ? p.red : p.gold, p.cream, s === 1 ? p.wine : p.brick);
          c.dot(x, y - 3, p.umber);
          c.box(x + 1, y - 3, 2, 1, p.lime);
        }
      }
  }
  return c.outline();
}
function nature(i) {
  const c = new Pix(32, 32),
    r = rng(163 + i);
  if (i < 4) {
    for (const [x, y, d] of [
      [9, 23, 7],
      [22, 22, 8],
      [15, 19, 9],
    ])
      leaves(c, x, y, d, [p.pine, p.fern, p.grass, p.lime], r);
    if (i)
      for (let k = 0; k < 8; k++) {
        let x = 5 + r(21),
          y = 16 + r(10);
        if (i === 3) flower(c, x, y, p.cream);
        else orb(c, x, y, 1, i === 2 ? p.plum : p.red, p.coral, p.wine);
      }
  } else if (i < 10) {
    const s = i === 4 ? 5 : i === 5 ? 8 : 13;
    c.polygon(
      [
        [16 - s, 28],
        [16 - s, 24],
        [14 - s / 2, 28 - s],
        [15, 25 - s],
        [17 + s / 2, 26 - s],
        [16 + s, 23],
        [16 + s, 28],
        [19, 30],
        [9, 30],
      ],
      p.slate
    );
    c.polygon(
      [
        [16 - s, 25],
        [14 - s / 2, 28 - s],
        [16, 25 - s],
        [17 + s / 2, 27 - s],
        [19, 25],
        [10, 27],
      ],
      p.steel
    );
    c.line(14 - s / 2, 28 - s, 16, 25 - s, p.light);
    c.box(13, 29 - s, 4, 1, p.light);
    if (i >= 7)
      for (const [x, y] of [
        [7, 24],
        [15, 17],
        [19, 22],
        [25, 25],
        [12, 26],
      ]) {
        const col = [p.copper, p.light, p.teal][i - 7];
        c.polygon(
          [
            [x - 2, y],
            [x - 1, y - 4],
            [x + 1, y - 5],
            [x + 2, y - 1],
            [x, y + 1],
          ],
          col
        );
        c.line(x - 1, y - 3, x, y - 4, p.white);
        c.box(x, y + 1, 2, 1, p.storm);
      }
  } else if (i === 10 || i === 11) {
    if (i === 10) {
      c.box(6, 16, 20, 12, p.umber);
      for (const x of [5, 11, 17, 24]) c.box(x, 18, 3, 11, p.clay);
      c.oval(15, 16, 10, 5, p.sand);
      c.oval(15, 16, 7, 3, p.umber);
      c.oval(15, 16, 6, 2, p.oat);
      c.oval(15, 16, 3, 1, p.copper);
    } else {
      c.box(4, 17, 22, 10, p.umber);
      c.box(5, 18, 21, 4, p.clay);
      c.box(8, 15, 5, 5, p.umber);
      c.box(9, 14, 3, 3, p.sand);
      c.oval(25, 22, 4, 5, p.oat);
      c.oval(25, 22, 2, 3, p.clay);
      c.dot(25, 22, p.gold);
      c.line(3, 20, 18, 20, p.copper);
    }
  } else if (i < 18) {
    for (let k = 0; k < 9; k++) {
      const x = 8 + r(17),
        y = 30 - r(7),
        dx = r(9) - 4;
      c.line(x, y, x + dx, y - 4 - r(3), k % 2 ? p.fern : p.grass);
      c.line(x, y - 2, x + dx + 1, y - 6, p.lime);
      if (i > 12 && k % 2) flower(c, x + dx, y - 8, [p.red, p.gold, p.pink, p.white, p.coral][i - 13]);
    }
  } else if (i === 18) {
    for (const x of [9, 17, 23]) {
      const y = x === 17 ? 17 : 23;
      c.box(x - 1, y, 3, 6, p.oat);
      c.oval(x, y, 5, 3, p.wine);
      c.oval(x - 1, y - 1, 4, 2, p.red);
      c.dot(x + 1, y - 1, p.white);
      c.dot(x - 3, y, p.white);
    }
  } else {
    for (const x of [8, 13, 21, 25]) {
      c.line(16, 28, x, 10 + r(9), p.fern);
      c.box(x, 8 + r(2), 2, 8, p.umber);
      c.dot(x, 9, p.oat);
    }
  }
  return c.outline();
}
export const crops = [
  'nabo',
  'cenoura',
  'batata',
  'morango',
  'tomate',
  'milho',
  'abobora',
  'girassol',
  'melancia',
  'uva',
];
const produce = [
  ['white', 'pink'],
  ['honey', 'brick'],
  ['oat', 'copper'],
  ['red', 'wine'],
  ['red', 'brick'],
  ['gold', 'honey'],
  ['honey', 'brick'],
  ['gold', 'umber'],
  ['grass', 'pine'],
  ['pink', 'plum'],
];
export function fruit(i) {
  const c = new Pix(16, 16),
    [a, b] = produce[i].map((k) => p[k]);
  if (i === 9) {
    for (const [x, y] of [
      [8, 12],
      [6, 10],
      [10, 10],
      [4, 7],
      [8, 7],
      [12, 7],
      [6, 5],
      [10, 5],
    ])
      orb(c, x, y, 2, a, p.cream, b);
  } else if (i === 7) {
    for (let k = 0; k < 8; k++)
      c.oval(7 + Math.round(Math.cos(k * 0.785) * 5), 7 + Math.round(Math.sin(k * 0.785) * 5), 2, 2, p.gold);
    c.oval(7, 7, 4, 4, b);
    c.oval(6, 6, 2, 2, p.copper);
    c.dot(6, 5, p.oat);
    return c.outline();
  } else if (i === 1) {
    c.polygon(
      [
        [3, 6],
        [8, 5],
        [11, 8],
        [4, 14],
      ],
      b
    );
    c.polygon(
      [
        [3, 6],
        [7, 5],
        [10, 7],
        [4, 13],
      ],
      a
    );
    c.box(5, 8, 3, 1, p.oat);
    c.dot(6, 10, b);
  } else if (i === 5) {
    c.oval(8, 7, 3, 6, b);
    c.oval(7, 7, 3, 5, a);
    for (let y = 3; y < 11; y += 2) for (let x = 6; x < 11; x += 2) c.dot(x, y, p.cream);
    c.polygon(
      [
        [2, 6],
        [7, 11],
        [13, 7],
        [10, 13],
        [6, 14],
      ],
      p.fern
    );
    c.line(3, 8, 8, 13, p.lime);
    return c.outline();
  } else {
    let r = i === 6 || i === 8 ? 6 : i === 2 ? 5 : 4;
    c.oval(7, 9, r, 4, b);
    c.oval(7, 8, r - 1, 4, a);
    if (i === 0) {
      c.oval(7, 6, 4, 2, p.pink);
      c.line(6, 12, 8, 14, p.cream);
    }
    if (i === 3) {
      c.polygon(
        [
          [3, 9],
          [11, 9],
          [7, 14],
        ],
        b
      );
      c.polygon(
        [
          [4, 8],
          [10, 8],
          [7, 13],
        ],
        a
      );
      for (let x = 5; x < 11; x += 2) c.dot(x, 7 + (x % 3), p.gold);
    }
    if (i === 2) for (const x of [4, 8, 10]) c.dot(x, 6 + (x % 4), b);
    if (i === 6 || i === 8)
      for (let x of [4, 8, 11])
        c.path(
          [
            [x, 5],
            [x - 1, 7],
            [x - 1, 10],
            [x, 12],
          ],
          b
        );
    c.box(5, 7, 2, 1, p.cream);
  }
  if (i !== 2 && i !== 8) {
    c.box(7, 2, 2, 4, p.pine);
    c.line(7, 4, 4, 2, p.fern);
    c.box(3, 2, 3, 2, p.grass);
    c.line(8, 5, 11, 2, p.fern);
    c.box(10, 2, 3, 2, p.lime);
  }
  return c.outline();
}
function plant(i, s) {
  const c = new Pix(16, 32),
    dead = s > 5,
    low = dead ? p.umber : p.fern,
    hi = dead ? (s === 7 ? p.clay : p.gold) : p.grass;
  const bush = [3, 4, 9].includes(i),
    tall = [4, 5, 7, 9].includes(i),
    top = 29 - (s === 0 ? 0 : [0, 4, 7, 11, 15, 18, 10, 5][s] + (tall && s > 2 && s < 6 ? 9 : 0));
  if (!s) {
    c.oval(7, 28, 5, 2, p.umber);
    c.box(5, 27, 2, 1, p.oat);
    c.dot(9, 28, p.gold);
    c.dot(8, 27, p.sand);
    return c;
  }
  if ((i === 4 || i === 9) && s >= 2) {
    c.box(9, 5, 2, 25, p.umber);
    c.box(9, 5, 1, 24, p.sand);
    if (i === 9) for (let y of [7, 14]) c.box(2, y, 12, 2, p.clay);
  }
  c.line(7, 29, 7, top, low);
  c.line(8, 28, 8, top, hi);
  for (let j = 0; j < Math.min(s, 4); j++)
    for (let sign of [-1, 1]) {
      let x = 7 + sign * (2 + ((i + j) % 3)),
        y = Math.round(28 - ((29 - top) * (j + 1)) / (Math.min(s, 4) + 1));
      c.line(7, y + 1, x, y, low);
      const dy = dead ? 2 : -2;
      c.oval(x, y + dy, 2, 1, low);
      c.box(x - 1, y + dy - 1, 3, 1, hi);
      c.dot(x + sign * 2, y + dy - 2, dead ? p.sand : p.lime);
    }
  if (!dead && s > 1) {
    if (i === 1 || i === 5)
      for (const dx of [-5, -3, 0, 3, 5])
        c.line(7, top + 6, 7 + dx, top + Math.abs(dx) - 2, dx < 0 ? p.lime : p.fern);
    if ([0, 2, 6, 8].includes(i))
      for (const x of [4, 10]) {
        c.oval(x, top + 3, i === 2 ? 2 : 3, i === 0 ? 3 : 2, p.fern);
        c.line(x - 2, top + 2, x + 1, top + 4, i === 8 ? p.pine : p.lime);
      }
    if (i === 3) c.box(4, top + 3, 2, 1, p.red);
    if (i === 9)
      c.path(
        [
          [8, top],
          [12, top - 1],
          [13, top + 2],
        ],
        p.pine
      );
  }
  if (s === 4 || (s === 3 && bush)) flower(c, 6, top + 1, i === 4 ? p.gold : i === 9 ? p.pink : p.cream);
  if (s === 5) {
    const [a, b] = produce[i].map((k) => p[k]);
    if (bush)
      for (const [x, y] of [
        [4, top + 6],
        [11, top + 9],
        [7, top + 14],
      ]) {
        orb(c, x, y, 2, a, p.cream, b);
        c.box(x - 1, y - 3, 3, 1, p.lime);
        if (i === 9) c.box(x, y + 3, 1, 2, p.plum);
      }
    else if (i === 5) {
      for (const x of [4, 10]) {
        c.oval(x, x + 6, 2, 4, a);
        c.line(x + 2, x + 3, x, x + 9, p.honey);
      }
      c.box(7, 1, 2, 4, p.gold);
    } else if (i === 7) c.stamp(fruit(i), 0, 0);
    else if (i === 1 || i === 0 || i === 2) {
      c.oval(7, 28, 4, 2, b);
      c.oval(7, 27, 3, 1, a);
      c.dot(6, 27, p.white);
    } else c.stamp(fruit(i), 0, 16);
  }
  return c.outline();
}
export function orchard(w) {
  const trees = [];
  for (const [i, id] of ['macieira', 'pinheiro', 'carvalho'].entries())
    for (const [s, season] of seasons.entries()) {
      trees.push(
        still(id + '_' + season, tree(i, s), { anchor: [24, 59], collision: [20, 54, 8, 7], stump: 'toco' })
      );
    }
  w.sheet('arvores', trees, 4);
  w.sheet(
    'natureza',
    'arbusto amora mirtilo azaleia cascalho pedra rocha cobre ferro geodo toco tronco capim papoula dente_de_leao malva margarida hibisco cogumelos taboa'
      .split(' ')
      .map((n, i) => still(n, nature(i), { anchor: [16, 30], collision: i < 12 ? [8, 24, 16, 6] : null })),
    5
  );
  const states = ['semente', 'broto', 'muda', 'folhas', 'flor', 'madura', 'murcha', 'morta'];
  w.sheet(
    'cultivos',
    crops.flatMap((name, i) =>
      states.map((s, k) => still(name + '_' + s, plant(i, k), { crop: name, stage: k, anchor: [8, 29] }))
    ),
    8,
    {
      states,
      crops: crops.map((id, i) => ({
        id,
        seed: 'semente_' + id,
        harvest: id,
        regrowStage: [3, 4, 9].includes(i) ? 3 : null,
        stake: [4, 9].includes(i),
      })),
    }
  );
}
