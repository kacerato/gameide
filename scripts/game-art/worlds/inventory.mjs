import { Pix, seq, v as p, ink, rect, orb, clip, still, sparkle, panel } from './kit.mjs';
import { fruit, crops } from './orchards.mjs';

function tool(i, l) {
  const c = new Pix(16, 16),
    hi = l ? p.gold : p.ice,
    base = l ? p.honey : p.steel,
    low = l ? p.brick : p.slate;
  c.line(2, 13, 10, 5, p.umber);
  c.line(3, 13, 11, 5, p.sand);
  c.line(3, 12, 5, 10, p.clay);
  switch (i) {
    case 0:
      c.polygon(
        [
          [5, 2],
          [13, 6],
          [13, 9],
          [9, 9],
          [7, 5],
          [4, 4],
        ],
        base
      );
      c.box(9, 8, 5, 2, low);
      c.box(9, 9, 5, 1, hi);
      c.line(6, 2, 12, 5, hi);
      break;
    case 1:
      c.data.fill(0);
      c.oval(11, 9, 3, 3, base);
      c.oval(11, 9, 2, 2, 0);
      c.polygon(
        [
          [6, 10],
          [3, 7],
          [2, 9],
          [6, 13],
        ],
        base
      );
      rect(c, 4, 6, 8, 8, base, low);
      c.oval(8, 6, 3, 1, p.navy);
      c.oval(7, 6, 2, 1, p.aqua);
      c.box(6, 8, 2, 4, hi);
      c.box(1, 7, 3, 2, low);
      c.oval(8, 5, 3, 2, base);
      c.box(7, 4, 2, 3, 0);
      break;
    case 2:
      c.polygon(
        [
          [6, 2],
          [12, 4],
          [13, 8],
          [8, 12],
          [6, 9],
          [8, 6],
          [5, 4],
        ],
        base
      );
      c.line(7, 10, 9, 12, hi);
      c.line(9, 12, 13, 8, hi);
      c.box(8, 5, 3, 2, low);
      break;
    case 3:
      c.path(
        [
          [3, 2],
          [8, 2],
          [13, 7],
          [13, 12],
        ],
        low
      );
      c.path(
        [
          [2, 2],
          [8, 3],
          [12, 7],
          [13, 13],
        ],
        base
      );
      c.line(7, 2, 13, 8, hi);
      c.box(9, 5, 2, 2, low);
      break;
    case 4:
      c.data.fill(0);
      c.line(2, 13, 7, 8, p.clay);
      c.line(3, 13, 8, 8, p.sand);
      c.path(
        [
          [7, 9],
          [11, 8],
          [13, 5],
          [11, 2],
          [6, 1],
          [3, 3],
        ],
        hi
      );
      c.path(
        [
          [6, 8],
          [10, 7],
          [12, 5],
          [11, 3],
          [7, 2],
        ],
        base
      );
      c.box(6, 8, 3, 2, low);
      break;
    case 5:
      c.line(7, 8, 11, 2, p.sand);
      c.line(5, 9, 10, 2, p.clay);
      c.line(11, 2, 13, 10, p.light);
      c.box(12, 9, 3, 3, p.red);
      c.box(12, 11, 3, 2, hi);
      orb(c, 6, 11, 2, base, hi, low);
      break;
  }
  if (l) c.dot(3, 12, p.gold);
  return c.outline();
}
function resource(i) {
  const c = new Pix(16, 16);
  if (!i) {
    for (let j = 0; j < 2; j++) {
      c.box(2 + j, 4 + j * 5, 9, 4, p.umber);
      c.box(3 + j, 4 + j * 5, 8, 2, p.clay);
      c.oval(11 + j, 6 + j * 5, 2, 2, p.sand);
      c.dot(11 + j, 6 + j * 5, p.umber);
    }
  } else if (i === 2) {
    for (let j = 0; j < 4; j++) {
      c.line(3 + j, 13, 8 + j, 3, p.fern);
      c.line(7 + j, 12, 5 + j, 2, p.lime);
      c.line(8 + j, 13, 11 + j, 4, p.grass);
    }
    c.box(5, 9, 7, 2, p.copper);
  } else if (i === 6 || i === 7) {
    c.polygon(
      [
        [2, 8],
        [7, 5],
        [14, 5],
        [14, 9],
        [9, 12],
        [1, 12],
      ],
      i === 6 ? p.clay : p.slate
    );
    c.polygon(
      [
        [2, 8],
        [7, 4],
        [14, 4],
        [9, 8],
      ],
      i === 6 ? p.sand : p.light
    );
    c.box(2, 9, 7, 2, i === 6 ? p.copper : p.steel);
    c.box(6, 5, 4, 1, p.white);
  } else if (i === 8) {
    for (let x of [4, 11, 8]) {
      let y = x === 8 ? 2 : 7;
      c.polygon(
        [
          [x - 2, 12],
          [x - 2, y + 2],
          [x, y],
          [x + 2, y + 2],
          [x + 2, 12],
          [x, 14],
        ],
        p.blue
      );
      c.line(x, y + 2, x, 12, p.aqua);
      c.dot(x, y + 1, p.white);
    }
  } else {
    c.polygon(
      [
        [1, 10],
        [5, 4],
        [10, 3],
        [14, 9],
        [10, 13],
        [4, 13],
      ],
      i === 3 ? p.night : p.slate
    );
    c.polygon(
      [
        [2, 10],
        [6, 4],
        [10, 4],
        [8, 9],
      ],
      i === 3 ? p.storm : p.steel
    );
    c.box(6, 5, 3, 1, i === 3 ? p.slate : p.light);
    if (i > 3)
      for (let x of [4, 8, 11])
        orb(c, x, x === 8 ? 5 : 9, 2, i === 4 ? p.copper : p.ice, p.white, i === 4 ? p.umber : p.steel);
  }
  return c.outline();
}
function fish(i) {
  const c = new Pix(16, 16),
    [a, b] = [
      [p.fern, p.lime],
      [p.coral, p.oat],
      [p.honey, p.gold],
      [p.navy, p.blue],
      [p.pink, p.plum],
      [p.blue, p.aqua],
      [p.night, p.teal],
      [p.plum, p.pink],
    ][i];
  const r = [2, 3, 4, 2, 4, 3, 2, 4][i];
  c.polygon(
    [
      [2, 4],
      [6, 8],
      [2, 12],
      [3, 8],
    ],
    a
  );
  c.polygon(
    [
      [5, 5],
      [8, 2],
      [11, 6],
    ],
    b
  );
  c.oval(9, 8, 5, r, a);
  c.oval(9, 9, 4, r - 1, b);
  c.box(11, 7, 2, 2, ink);
  c.dot(12, 7, p.white);
  c.line(8, 9, 6, 11, a);
  if (i % 2) c.box(7, 7, 1, 3, p.cream);
  else c.dot(8, 7, p.cream);
  if (i >= 6) {
    c.path(
      [
        [10, 5],
        [10, 2],
        [13, 2],
      ],
      a
    );
    c.box(12, 1, 2, 2, p.teal);
  }
  if (i === 4) c.box(5, 11, 5, 2, p.coral);
  return c.outline();
}
function snack(i) {
  const c = new Pix(16, 16);
  if (i === 0) {
    c.oval(7, 9, 6, 4, p.clay);
    c.oval(7, 8, 5, 3, p.honey);
    for (let x of [4, 7, 10]) c.line(x, 6, x + 1, 8, p.oat);
  }
  if (i === 1) {
    c.oval(7, 9, 6, 4, p.steel);
    c.oval(7, 7, 6, 3, p.white);
    c.oval(7, 7, 5, 2, p.brick);
    c.box(5, 6, 2, 1, p.fern);
    c.box(9, 6, 2, 2, p.gold);
    c.dot(8, 3, p.white);
  }
  if (i === 2) {
    c.box(4, 5, 8, 9, p.wine);
    c.box(4, 6, 7, 6, p.red);
    c.box(5, 8, 5, 3, p.cream);
    c.box(3, 3, 10, 3, p.gold);
    c.dot(7, 9, p.red);
  }
  if (i === 3) {
    c.oval(7, 8, 4, 5, p.red);
    c.oval(10, 7, 3, 4, p.coral);
    c.line(8, 5, 7, 2, p.umber);
    c.box(8, 2, 4, 2, p.grass);
    c.dot(5, 6, p.cream);
  }
  if (i === 4) {
    for (const x of [4, 11, 8]) {
      c.line(7, 14, x, 5, p.fern);
      orb(c, x, x === 8 ? 4 : 7, 3, x === 8 ? p.pink : p.red, p.white, p.wine);
    }
    c.box(5, 11, 6, 2, p.gold);
  }
  if (i === 5) {
    rect(c, 3, 5, 10, 8, p.blue, p.navy);
    c.box(2, 4, 12, 3, p.aqua);
    c.box(7, 4, 2, 9, p.gold);
    c.line(7, 4, 5, 2, p.honey);
    c.line(8, 4, 11, 2, p.honey);
  }
  return c.outline();
}
function craft(i) {
  const c = new Pix(16, 16);
  if (!i) {
    c.box(1, 6, 14, 2, p.clay);
    c.box(1, 10, 14, 2, p.clay);
    for (let x of [2, 10]) {
      c.box(x, 4, 3, 10, p.copper);
      c.box(x, 3, 3, 2, p.oat);
      c.dot(x + 1, 7, ink);
    }
  }
  if (i === 1) {
    c.box(7, 6, 2, 8, p.clay);
    c.box(2, 7, 12, 2, p.copper);
    c.box(5, 8, 6, 4, p.blue);
    c.oval(7, 5, 3, 3, p.oat);
    c.box(3, 3, 10, 2, p.honey);
    c.dot(6, 6, ink);
    c.dot(9, 6, ink);
    c.box(6, 8, 5, 1, p.red);
  }
  if (i === 2) {
    c.box(6, 5, 4, 8, p.steel);
    c.box(4, 11, 8, 3, p.slate);
    c.box(4, 5, 8, 3, p.light);
    c.box(7, 3, 2, 2, p.blue);
    for (const x of [2, 12]) c.box(x, 4, 2, 2, p.aqua);
  }
  if (i === 3) {
    c.box(2, 5, 12, 9, p.clay);
    c.box(3, 4, 10, 3, p.sand);
    c.box(2, 8, 12, 1, ink);
    c.box(7, 7, 3, 4, p.gold);
    c.dot(8, 8, ink);
  }
  return c.outline();
}
function seed(i) {
  const c = new Pix(16, 16);
  c.box(3, 2, 10, 12, p.sand);
  c.box(4, 3, 8, 9, p.cream);
  c.box(3, 3, 10, 2, p.fern);
  c.box(5, 2, 5, 1, p.lime);
  const a = fruit(i);
  for (let y = 0; y < 7; y++)
    for (let x = 0; x < 7; x++) {
      const col = a.sample(2 * x + 1, 2 * y + 1);
      if (col && col !== ink) c.dot(x + 4, y + 5, col);
    }
  return c.outline();
}
export function inventory(w) {
  const list = [];
  function pack(ids, draw, meta = () => ({})) {
    ids.split(' ').forEach((id, i) => list.push(still(id, draw(i), meta(i))));
  }
  for (let l = 0; l < 2; l++)
    pack(
      'enxada regador machado picareta foice vara'
        .split(' ')
        .map((x) => x + '_' + (l + 1))
        .join(' '),
      (i) => tool(i, l),
      () => ({ level: l + 1 })
    );
  pack('madeira pedra fibra carvao minerio_cobre minerio_ferro barra_cobre barra_ferro cristal', resource);
  pack('lambari truta dourado atum baiacu sardinha bagre_luminoso peixe_ametista', fish, (i) => ({
    water: i < 3 ? 'rio' : i < 6 ? 'mar' : 'mina',
  }));
  pack('pao sopa geleia maca buque presente', snack);
  pack('cerca espantalho aspersor bau', craft);
  for (let i = 0; i < 10; i++) list.push(still('semente_' + crops[i], seed(i)), still(crops[i], fruit(i)));
  list.push(
    still(
      'isca',
      (() => {
        const c = new Pix(16, 16);
        c.path(
          [
            [4, 11],
            [7, 13],
            [11, 8],
            [8, 4],
            [4, 6],
            [3, 4],
          ],
          p.coral
        );
        c.path(
          [
            [4, 10],
            [7, 12],
            [10, 8],
            [8, 5],
            [4, 7],
          ],
          p.red
        );
        return c.outline();
      })()
    )
  );
  w.sheet('itens', list, 10);
}
export function weather(w) {
  const rows = [
    'chuva',
    'respingo',
    'folha',
    'neve',
    'orvalho',
    'polen',
    'flutuador',
    'peixe',
    'bolha',
    'vento',
    'vaga_lume',
    'anel',
  ].map((n, i) =>
    clip(
      n,
      6,
      [14, 12, 7, 6, 7, 8, 5, 8, 8, 10, 6, 8][i],
      (t) => {
        const c = new Pix(16, 16),
          x = [6, 7, 9, 10, 8, 6][t],
          y = 2 * t + 2;
        switch (i) {
          case 0:
            c.line(11 - t, 0, 8 - t, y, p.aqua);
            c.box(7 - t, y, 2, 2, p.ice);
            break;
          case 1:
          case 11:
            c.oval(7, 10, t + 2, Math.min(t, 3) + 1, p.aqua);
            c.oval(7, 10, t + 1, Math.min(t, 3), 0);
            if (i === 1) for (const s of [-1, 1]) c.box(7 + s * t, 3 + Math.abs(3 - t) * 2, 2, 2, p.ice);
            break;
          case 2:
            c.oval(x, y, Math.abs(3 - t) + 1, 2, p.honey);
            c.line(x - 2, y + 2, x + 2, y - 2, p.brick);
            break;
          case 3:
            sparkle(c, x, y, 2, p.white);
            c.dot(x + 1, y - 1, p.aqua);
            break;
          case 4:
            sparkle(c, 7, 7, [1, 3, 5, 3, 2, 1][t], p.cream);
            c.dot(x, y, p.gold);
            break;
          case 5:
          case 10:
            c.oval(x, 15 - y, i === 5 ? 1 : 2, 1, i === 5 ? p.gold : p.lime);
            c.dot(x, 15 - y, p.white);
            break;
          case 6: {
            let z = [6, 5, 6, 7, 8, 7][t];
            c.oval(8, 11, 6, 2, p.aqua);
            c.oval(8, 11, 5, 1, p.blue);
            orb(c, 8, z + 1, 4, p.red, p.white, p.wine);
            c.box(5, z + 2, 7, 2, p.white);
            c.box(7, z - 5, 2, 4, ink);
            break;
          }
          case 7:
            c.stamp(fish(3), 0, [0, 1, 2, 1, 0, -1][t]);
            c.dot(1, 5 + t, p.gold);
            break;
          case 8:
            c.oval(x, 14 - y, 2, 2, p.ice);
            c.oval(x, 14 - y, 1, 1, 0);
            break;
          case 9:
            c.path(
              [
                [t, 10],
                [t + 5, 10],
                [t + 10, 7],
                [t + 8, 5],
                [t + 6, 7],
              ],
              p.ice
            );
            break;
        }
        return c;
      },
      [1, 4, 11].includes(i) ? 'once' : 'loop'
    )
  );
  w.sheet('clima_pesca', rows);
  const bar = new Pix(24, 128);
  panel(bar, 0, 0, 24, 128, p.night, p.umber, p.gold);
  for (let j = 0; j < 116; j++) {
    bar.box(5, 6 + j, 14, 1, j < 19 || j > 95 ? p.red : j < 37 || j > 75 ? p.gold : p.grass);
    if (j % 6 === 0) bar.box(5, 6 + j, 3, 1, p.cream);
  }
  w.image('pesca/tensao', bar);
  const marker = new Pix(24, 12);
  for (let x = 0; x < 5; x++) {
    marker.box(x, 1 + x, 1, 10 - 2 * x, p.white);
    marker.box(23 - x, 1 + x, 1, 10 - 2 * x, p.white);
  }
  w.image('pesca/cursor', marker);
  w.sheet(
    'luzes',
    ['janela', 'lanterna', 'lareira'].map((n, i) =>
      clip(n, 4, 5, (t) => {
        const c = new Pix(48, 48),
          r = [12, 13, 14, 13][t];
        for (let y = 1; y < 47; y++)
          for (let x = 1; x < 47; x++) {
            const d = (x - 24) ** 2 + (y - 24) ** 2;
            if (d <= (r + 7) ** 2 && (x + 2 * y + t) % 5 === 0) c.dot(x, y, p.honey);
            if (d < r * r && (x + y + t) % 2 === 0) c.dot(x, y, p.gold);
          }
        if (!i) {
          c.box(18, 16, 13, 16, p.gold);
          c.box(19, 17, 11, 11, p.oat);
          c.box(24, 16, 1, 16, 0);
          c.box(18, 23, 13, 1, 0);
        } else if (i === 1) {
          orb(c, 24, 24, 5, p.gold, p.cream, p.honey);
          c.box(23, 21, 3, 6, p.white);
        } else
          for (let a = -2; a <= 2; a++) c.oval(24 + a * 3, 26, 2, ((t + a + 4) % 4) + 4, a % 2 ? p.gold : p.honey);
        return c;
      })
    ),
    4,
    { blend: 'add', opacity: 0.75 }
  );
  const veil = new Pix(16, 16, p.night);
  w.image('noite', veil);
}
