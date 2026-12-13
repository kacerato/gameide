import { Pix, ink, rect, orb, clip, dirs, sparkle } from './kit.mjs';
const cave = ['gosma', 'morcego', 'pedra_viva'];
const spirits = [
  'tsuru',
  'raposa',
  'lanterna',
  'kappa',
  'leque',
  'gota_de_tinta',
  'tanuki',
  'vespa',
  'mascara',
  'carpa',
  'bambu',
  'aranha_de_papel',
];
function burst(c, t, p, tint) {
  const r = t + 3,
    x = c.w / 2,
    y = c.h / 2;
  for (let j = 0; j < 9; j++) {
    const a = j * 0.698 + t * 0.14,
      u = Math.round(x + Math.sin(a) * r),
      v = Math.round(y + Math.cos(a) * r + t * 0.4);
    if (t > 4 && j % 2) continue;
    if (j % 2)
      c.polygon(
        [
          [u - 1, v + 1],
          [u + 1, v - 2],
          [u + 2, v + 1],
        ],
        tint
      );
    else sparkle(c, u, v, t < 4 ? 2 : 1, j % 4 ? p.cream : p.gold);
  }
}
function creature(id, p, d, a, t) {
  const c = new Pix(32, 32),
    hit = a === 'atacar',
    dy = hit ? [1, 2, -1, -3, -1, 1][t] : [0, -1, -2, -2, -1, 0][t];
  const back = d === 2,
    side = d % 2,
    move = hit ? [0, -2, 0, 3, 2, 0][t] : 0,
    k = [0, 1, 2, 1, 0, -1][t];
  const x = 15 + (side ? move : 0),
    y = 17 + dy + (side ? 0 : back ? -move : move),
    sgn = back ? -1 : 1;
  const line = (u, v, l, m, col) => c.line(x + u, y + v, x + l, y + m, col);
  const poly = (pts, col) =>
    c.polygon(
      pts.map(([u, v]) => [u + x, v + y]),
      col
    );
  const box = (u, v, w, h, col) => c.box(x + u, y + v, w, h, col);
  const oval = (u, v, r, h, col) => c.oval(x + u, y + v, r, h, col);
  const sides = [-1, 1];
  let eyes = ink,
    ey = 0;
  if (a === 'morrer' && t >= 2) {
    burst(c, t, p, cave.includes(id) ? p.aqua : p.coral);
    return c;
  }
  switch (id) {
    case 'gosma':
      oval(0, 4, 10 + dy, 5 - dy, p.pine);
      oval(0, 1, 8 + dy, 7 - dy, p.fern);
      oval(-1, -2, 6, 4, p.teal);
      box(-5, -4, 4, 1, p.white);
      box(-6, -3, 2, 2, p.ice);
      box(4, 6, 3, 1, p.grass);
      ey = 2;
      break;
    case 'morcego':
    case 'tsuru':
    case 'vespa': {
      const bat = id === 'morcego',
        bee = id === 'vespa',
        wing = [-10, -6, 1, 6, 1, -6][t];
      for (const z of sides) {
        if (bat) {
          poly(
            [
              [z * 3, -3],
              [z * 9, wing - 1],
              [z * 13, wing + 1],
              [z * 12, wing + 9],
              [z * 9, wing + 5],
              [z * 7, wing + 9],
              [z * 4, 4],
            ],
            p.plum
          );
          line(z * 3, -2, z * 9, wing, p.pink);
          line(z * 9, wing, z * 8, wing + 6, p.night);
          poly(
            [
              [z, -3],
              [z * 5, -10],
              [z * 6, -2],
            ],
            p.storm
          );
        } else {
          poly(
            [
              [z * 2, 3],
              [z * 13, wing - 2],
              [z * 9, wing + 7],
              [z * 3, 6],
            ],
            bee ? p.aqua : p.cream
          );
          poly(
            [
              [z * 2, 3],
              [z * 11, wing + 1],
              [z * 9, wing + 6],
            ],
            bee ? p.blue : p.coral
          );
        }
      }
      if (bee) {
        oval(0, 2, 5, 7, p.honey);
        box(-5, 2, 10, 2, p.night);
        box(-4, 6, 8, 2, p.night);
        box(0, 9, 1, 3, p.plum);
        for (const z of sides) line(z, -3, z * 4, -7, p.ink);
      } else if (bat) {
        oval(0, 1, 5, 6, p.night);
        box(-1, 4, 3, 2, p.white);
        eyes = p.red;
      } else {
        poly(
          [
            [-5, 2],
            [1, 9],
            [5, 2],
            [2, -5],
            [-1, -6],
          ],
          p.white
        );
        box(-1, -7, 4, 2, p.red);
        poly(
          [
            [2, -4],
            [8, -1],
            [1, -2],
          ],
          p.gold
        );
        ey = -3;
      }
      break;
    }
    case 'pedra_viva':
      for (const z of sides) {
        const step = z * ((t % 3) - 1);
        oval(z * 5, 8 + step, 3, 2, p.slate);
        oval(z * 9, 3 - step, 3, 4, p.storm);
        box(z * 9 - 1, 1 - step, 3, 2, p.steel);
      }
      poly(
        [
          [-7, 5],
          [-8, -4],
          [-4, -9],
          [4, -9],
          [7, -4],
          [7, 6],
          [2, 8],
          [-3, 7],
        ],
        p.slate
      );
      poly(
        [
          [-7, -3],
          [-3, -9],
          [3, -9],
          [0, -5],
        ],
        p.steel
      );
      box(-5, -2, 11, 4, p.night);
      eyes = p.gold;
      poly(
        [
          [-2, -7],
          [0, -12],
          [3, -8],
          [1, -5],
        ],
        p.aqua
      );
      line(3, 4, -1, 6, p.storm);
      break;
    case 'raposa':
    case 'tanuki':
    case 'mascara': {
      const fox = id === 'raposa',
        mask = id === 'mascara',
        fur = fox ? p.honey : mask ? p.cream : p.clay;
      if (!mask) {
        oval(-7, 5 + k, 5, 3, fur);
        oval(-10, 3 + k, 2, 3, p.cream);
        for (const s of sides) box(4 * s - 2, 6 + (t % 3 === s + 1 ? 1 : 0), 4, 3, p.umber);
        oval(0, 4, 6, 5, fur);
        box(-5, 4, 10, 2, fox ? p.red : p.pine);
      }
      for (const s of sides) {
        poly(
          [
            [s * 2, -5],
            [s * 8, -11],
            [s * 7, -1],
          ],
          mask ? p.gold : fur
        );
        line(s * 6, -7, s * 5, -4, p.red);
      }
      oval(0, -1, 8, 6, fur);
      if (!back) {
        poly(
          [
            [-8, -1],
            [0, 2],
            [8, -1],
            [1, 5],
            [0, 5],
          ],
          p.white
        );
        box(-2, 1, 4, 1, p.ink);
        if (!fox) for (const s of sides) oval(4 * s, -1, 3, 2, mask ? p.red : p.umber);
        if (mask) {
          box(-1, -6, 3, 4, p.red);
          line(-4, 2, -6, 4, p.red);
          line(4, 2, 6, 4, p.red);
        }
      }
      if (mask)
        for (const s of sides) {
          line(s * 6, 2, s * 8, 7 + k, p.gold);
          box(s * 8 - 1, 6 + k, 3, 4, p.red);
        }
      ey = -2;
      break;
    }
    case 'lanterna':
      box(-4, -10, 9, 20, p.plum);
      oval(0, -1, 8, 8, p.red);
      oval(-1, 0, 6, 6, p.coral);
      for (let j = -6; j <= 5; j += 3) box(-6, j, 13, 1, p.brick);
      box(-3, -1, 7, 3, p.gold);
      box(-1, 8, 3, 4, p.gold);
      box(k, 11, 2, 2, p.red);
      break;
    case 'kappa':
      oval(0, 4, 7, 6, p.pine);
      oval(0, 4, 4, 5, p.lime);
      oval(0, -2, 7, 6, p.fern);
      oval(0, -8, 7, 2, p.grass);
      oval(0, -9, 5, 2, p.aqua);
      box(-3, 1, 7, 2, p.gold);
      for (const s of sides) {
        oval(s * 7, 4 - k, 2, 2, p.grass);
        box(4 * s - 2, 8 + s * (k % 2), 4, 2, p.fern);
      }
      ey = -2;
      break;
    case 'leque':
      for (let j = -4; j < 4; j++) {
        const angle = j * 0.31 * (1 + 0.1 * k);
        poly(
          [
            [0, 6],
            [12 * Math.sin(angle), 5 - 13 * Math.cos(angle)],
            [12 * Math.sin(angle + 0.34), 5 - 13 * Math.cos(angle + 0.34)],
          ],
          j % 2 ? p.red : p.cream
        );
      }
      oval(0, 2, 5, 4, p.plum);
      box(-1, 6, 3, 4, p.gold);
      eyes = p.gold;
      ey = 1;
      break;
    case 'gota_de_tinta':
      oval(0, 1, 8, 8, p.night);
      poly(
        [
          [-6, 0],
          [4 + k, -12],
          [2, -4],
          [7, 2],
        ],
        p.storm
      );
      oval(-4, -2, 2, 2, p.slate);
      for (let j = 0; j < 4; j++) box(-6 + j * 4, 5, 2, 3 + ((t + j) % 5), p.night);
      eyes = p.aqua;
      break;
    case 'carpa':
      poly(
        [
          [-5, 1],
          [-12, -6 + k],
          [-11, 7 - k],
        ],
        p.red
      );
      oval(0, 0, 8, 6, p.white);
      oval(-2, -3, 3, 3, p.coral);
      oval(5, 2, 3, 3, p.red);
      poly(
        [
          [0, 3],
          [-7, 7 + k],
          [2, 6],
        ],
        p.gold
      );
      break;
    case 'bambu':
      for (const s of sides) {
        line(s * 3, 3, s * 8, 7 - s * k, p.pine);
        line(s * 2, 5, s * 4, 10, p.fern);
      }
      box(-4, -8, 9, 15, p.pine);
      box(-3, -8, 5, 15, p.grass);
      box(-2, -8, 1, 14, p.lime);
      for (const z of [-7, 3]) box(-5, z, 11, 2, p.fern);
      poly(
        [
          [-3, -6],
          [2, -12],
          [8, -11],
          [5, -8],
        ],
        p.lime
      );
      break;
    case 'aranha_de_papel':
      for (const s of sides)
        for (let j = 0; j < 4; j++) {
          const t0 = 3 * j - 5,
            swing = (t + j) % 3;
          line(s * 3, t0, s * 10, t0 - 3 + swing, p.coral);
          line(s * 10, t0 - 3 + swing, s * 12, t0 + 3, p.cream);
        }
      oval(0, -2, 6, 7, p.plum);
      poly(
        [
          [-5, -4],
          [0, -9],
          [5, -4],
          [0, 0],
        ],
        p.white
      );
      oval(0, 3, 6, 4, p.red);
      ey = 2;
      break;
  }
  if (!back) {
    for (const a of side ? [4] : [-3, 3]) {
      box(a - 1, ey - 1, 2, 3, eyes);
      if (!hit) box(a, ey - 1, 1, 1, p.cream);
    }
    if (hit && t >= 2 && t < 5) {
      box(-1, ey + 2, 4, 2, p.wine);
      box(0, ey + 2, 1, 1, p.cream);
    }
  } else box(-1, -3, 3, 2, id === 'morcego' ? p.slate : p.light);
  if (hit) {
    if (t < 2) sparkle(c, x - 6, y - 8, 2 + t, p.gold);
    else if (t < 5) {
      const u = side ? 10 : 0,
        v = side ? 0 : sgn * 10;
      for (let j = -4; j <= 4; j++)
        c.dot(x + u + (side ? -Math.abs(j >> 1) : j), y + v + (side ? j : -sgn * Math.abs(j >> 1)), p.gold);
    }
  }
  if (a === 'morrer') for (let j = 0; j < 12; j++) c.dot(3 + 2 * j, 5 + ((j * 7 + t) % 20), p.cream);
  const out = c.outline();
  return d === 3 ? out.flip() : out;
}
export function mobs(w) {
  const ids = w.id === 'vale-do-orvalho' ? cave : spirits;
  for (const id of ids) {
    const rows = dirs.flatMap((dir, d) =>
      ['andar', 'atacar', 'morrer'].map((a, i) =>
        clip(a + '_' + dir, 6, [8, 11, 10][i], (t) => creature(id, w.p, d, a, t), i === 0 ? 'loop' : 'once', {
          anchor: [16, 26],
          ...(i === 1 ? { warning: [0, 1], contact: [2, 3, 4] } : {}),
        })
      )
    );
    w.sheet('inimigos/' + id, rows);
  }
}
