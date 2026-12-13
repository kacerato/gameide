import { Pix, ink, v as p, paper as q, rect, orb, clip, dirs, still } from './kit.mjs';
import { cast } from '../portraits.mjs';
export const islanders = [
  ['sumi', q.peach, q.coral, q.night, q.plum, q.red, q.brick, q.cream],
  ['orihime', q.peach, q.sand, q.storm, q.night, q.cream, q.coral, q.red],
  ['kaito', q.sand, q.copper, q.pine, q.night, q.fern, q.pine, q.gold],
  ['ume', q.oat, q.coral, q.light, q.slate, q.pink, q.plum, q.white],
  ['ren', q.clay, q.umber, q.ink, q.night, q.blue, q.navy, q.aqua],
  ['nagi', q.peach, q.coral, q.brick, q.plum, q.gold, q.copper, q.red],
  ['iro', q.sand, q.copper, q.slate, q.storm, q.plum, q.night, q.pink],
  ['momo', q.oat, q.sand, q.pink, q.plum, q.lime, q.pine, q.gold],
  ['akari', q.peach, q.sand, q.night, q.plum, q.coral, q.red, q.white],
  ['ao', q.clay, q.umber, q.cream, q.slate, q.teal, q.fern, q.aqua],
  ['kiyo', q.oat, q.copper, q.pine, q.night, q.storm, q.plum, q.lime],
];
function person(profile, d, a, t, orient = false) {
  const c = new Pix(16, 24),
    side = d % 2,
    back = d === 2,
    walk = a === 'andar',
    chat = a === 'falar',
    talk = chat && t % 3 !== 0;
  const [id, skin, shade, hair, low, coat, deep, accent] = profile;
  const bob = walk ? [0, -1, 0, 0, -1, 0][t] : [0, 0, 0, 1, 1, 1][t],
    step = walk ? [0, 1, 2, 0, -1, -2][t] : 0;
  const wide = id === 'tome' || id === 'bento',
    rise = chat && t > 0 && t < 4 ? 2 : 0;
  for (let s of [-1, 1]) {
    const x = side ? 7 + s * (1 + step) : 7 + (s < 0 ? -2 : 2),
      y = 19 - (Math.sign(step) === s ? 1 : 0);
    c.box(x - 1, y - 2, 3, 4, deep);
    c.box(x - 1, y + 1, side ? 4 : 3, 2, low);
    c.box(x - 1, y + 1, 2, 1, orient ? q.cream : p.sand);
  }
  const y = 13 + bob,
    r = wide ? 5 : 4;
  c.box(8 - r, y, 2 * r, 7, deep);
  c.box(9 - r, y + 1, 2 * r - 2, 5, coat);
  if (orient) {
    c.polygon(
      [
        [6, y],
        [10, y],
        [13, 19],
        [3, 19],
      ],
      coat
    );
    c.box(4, y + 3, 8, 2, accent);
    if (!back)
      c.path(
        [
          [5, y],
          [8, y + 3],
          [11, y],
        ],
        deep
      );
    else c.box(6, y + 2, 4, 4, accent);
  } else {
    c.box(8 - r, y + 4, 2 * r, 1, p.umber);
    c.dot(8, y + 4, p.gold);
    if (id === 'nilo' || id === 'bia') {
      c.line(4, y + 5, 10, y, p.umber);
      rect(c, 3, y + 3, 5, 4, p.sand, p.umber);
    }
    if (id === 'tome' || id === 'iara') {
      c.box(5, y + 1, 6, 6, id === 'iara' ? p.cream : p.clay);
      c.box(6, y + 2, 4, 1, p.oat);
    }
  }
  for (let s of [-1, 1]) {
    if (side && s === 1) continue;
    const x = side ? 6 - step : 7 + (s < 0 ? -r : r),
      z = y + 1 - (s === -1 ? rise : 0) + (side ? 0 : Math.max(-1, Math.min(1, s * step)));
    c.box(x - 1, z, 3, 4, deep);
    c.box(x - 1, z, 2, 3, coat);
    c.box(x, z + 3, 2, 2, skin);
    if (rise && s === -1) c.box(x - 1, z + 2, 2, 2, skin);
  }
  const j = 3 + bob;
  c.oval(7, j + 5, 5, 5, low);
  c.oval(7, j + 3, 5, 3, hair);
  if (id === 'iara' || id === 'bia' || id === 'sumi' || id === 'akari') {
    c.oval(side ? 3 : 12, j + 6, 2, 4, hair);
    c.box(side ? 2 : 11, j + 4, 3, 1, accent || p.coral);
  }
  if (!back) {
    c.box(side ? 7 : 4, j + 4, side ? 6 : 8, 6, skin);
    c.box(side ? 8 : 5, j + 10, side ? 4 : 6, 1, shade);
    c.box(3, j + 3, side ? 5 : 2, 5, hair);
    c.box(4, j + 3, 9, 2, hair);
    if (!side) c.box(11, j + 4, 2, 3, low);
    c.dot(6, j + 5, hair);
    c.dot(9, j + 5, hair);
    for (let x of side ? [11] : [5, 10]) {
      c.box(x, j + 6, 1, t === 5 && !walk ? 1 : 2, ink);
      if (id === 'lume') {
        rect(c, x - 1, j + 5, 3, 4, p.cream, p.plum);
        c.dot(x, j + 7, ink);
      }
    }
    if (talk) c.box(side ? 11 : 7, j + 9, 2, 1, ink);
    if (id === 'tome' || id === 'bento') {
      c.box(side ? 7 : 4, j + 8, side ? 3 : 8, 2, low);
      c.box(6, j + 10, side ? 5 : 4, 2, hair);
      c.box(side ? 10 : 7, j + 9, 2, 1, talk ? ink : skin);
    }
  } else {
    c.box(4, j + 7, 8, 3, hair);
    c.box(5, j + 8, 4, 1, low);
  }
  if (id === 'bento' || id === 'nilo') {
    c.oval(7, j + 1, 5, 3, coat);
    c.box(2, j + 2, 11, 2, deep);
    c.box(4, j + 4, side ? 11 : 9, 1, coat);
    c.box(5, j, 4, 1, id === 'nilo' ? p.lime : p.aqua);
    if (id === 'bento') c.box(7, j + 1, 2, 2, p.ice);
  } else if (id === 'iara') {
    for (const x of [3, 7, 11]) c.oval(x, j + 2, 3, 3, hair);
    for (let x of [2, 5]) {
      c.oval(x, j + 3, 1, 1, x === 2 ? p.coral : p.white);
      c.dot(x, j + 3, p.gold);
    }
  } else if (id === 'bia') {
    for (let x of [5, 10]) orb(c, x, j + 2, 2, p.navy, p.aqua, p.honey);
  } else if (id === 'lume') {
    c.line(8, j + 3, 12, j, p.gold);
    c.dot(11, j + 2, p.coral);
  } else if (id === 'tome') {
    for (let x of [4, 7, 10]) c.oval(x, j + 1, 2, 2, hair);
    c.box(5, j, 3, 1, p.copper);
  }
  if (orient) {
    const k = islanders.indexOf(profile);
    if (k % 4 === 2 || k === 9) {
      c.polygon(
        [
          [1, j + 3],
          [7, j - 2],
          [14, j + 3],
        ],
        k === 2 ? q.gold : accent
      );
      c.box(1, j + 3, 14, 1, deep);
    } else if (k % 4 === 0 || k === 3) {
      c.oval(6, j, 3, 2, low);
      c.box(3, j + 1, 7, 1, accent);
      c.box(2, j, 2, 3, coat);
    } else if (k % 4 === 1) {
      c.box(2, j + 2, 11, 2, accent);
      c.polygon(
        [
          [3, j + 3],
          [1, j - 1],
          [6, j + 1],
        ],
        q.cream
      );
    } else {
      c.box(5, j - 1, 6, 5, deep);
      c.box(4, j + 1, 8, 1, accent);
    }
    c.oval(12, j + 3, 1, 1, accent);
    c.dot(12, j + 3, q.gold);
    if (!k) {
      c.box(3, y, 10, 2, q.red);
      c.box(4, y + 1, 8, 1, q.coral);
      rect(c, 3, y + 3, 5, 4, q.oat, q.plum);
    }
  }
  const out = c.outline();
  return d === 3 ? out.flip() : out;
}
function villagers(w, profiles, orient) {
  for (const profile of profiles) {
    const entry = orient ? profile : [profile[0], ...profile.slice(2)];
    const rows = dirs.flatMap((dir, d) =>
      ['parado', 'andar', 'falar'].map((a) =>
        clip(
          a + '_' + dir,
          6,
          a === 'andar' ? 10 : a === 'falar' ? 7 : 4,
          (t) => person(entry, d, a, t, orient),
          'loop',
          { anchor: [8, 22], collision: [5, 19, 6, 4] }
        )
      )
    );
    w.sheet('moradores/' + profile[0], rows);
  }
}
function animal(kind, d, a, t) {
  const c = new Pix(32, 24),
    side = d % 2,
    back = d === 2,
    walk = a === 'andar',
    bite = a === 'comer',
    chick = kind === 0,
    cow = kind === 1;
  const step = walk ? [0, 2, 1, 0, -2, -1][t] : 0,
    bob = walk ? [0, -1, 0, 0, -1, 0][t] : [0, 0, 0, 1, 1, 1][t];
  let y = (cow ? 11 : 14) + bob,
    x = side ? 13 : 15,
    fur = chick ? p.white : cow ? p.cream : p.honey;
  for (let j of [-1, 1])
    for (let k of [-1, 1]) {
      if (chick && j < 0) continue;
      const fx = x + (side ? j * (cow ? 7 : 4) + k * step : j * (cow ? 5 : 3)),
        fy = 18 - (step * k * j > 0 ? 1 : 0);
      c.box(fx, fy - 3, chick ? 1 : 3, 7, chick ? p.honey : fur);
      c.box(fx, fy + 2, 3, 2, cow ? p.umber : chick ? p.gold : p.cream);
    }
  if (kind === 2) {
    const u = side ? 6 : 10,
      z = y - 3 + Math.sign(t - 2);
    for (let l = 0; l < 3; l++)
      c.path(
        [
          [u + l, y + 2],
          [u - 3 + l, z],
          [u - 2 + l, z - 6],
          [u + l, z - 6],
        ],
        l === 2 ? p.brick : p.honey
      );
    c.box(u - 2, z - 7, 4, 2, p.white);
  }
  if (chick)
    c.polygon(
      [
        [x - 3, y],
        [x - 8, y - 4],
        [x - 7, y + 2],
        [x, y + 4],
      ],
      p.light
    );
  if (cow)
    c.path(
      [
        [x - 9, y],
        [x - 11, y + 5],
        [x - 11 + Math.sign(t - 2), y + 7],
      ],
      p.umber
    );
  c.oval(x, y + 1, cow ? (side ? 10 : 8) : 6, cow ? 7 : 4, fur);
  if (chick) c.oval(x - 1, y + 2, 4, 2, p.light);
  if (cow) {
    c.oval(x - 4, y, 3, 4, p.umber);
    c.oval(x + 4, y + 2, 2, 2, p.umber);
    c.box(x - 2, y + 6, 5, 2, p.coral);
  }
  if (kind === 2) {
    for (let a of [-3, 0, 3]) c.box(x + a, y - 3, 1, 4, p.brick);
    c.box(x - 2, y + 3, 6, 2, p.cream);
  }
  const aX = side ? (cow ? 23 : 20) : 15,
    aY = (cow ? 8 : chick ? 10 : 11) + bob + (bite ? [1, 4, 6, 6, 4, 1][t] : 0);
  if (!back) {
    if (cow)
      for (let s of [-1, 1]) {
        c.box(aX + s * 5 - 2, aY - 3, 4, 3, p.clay);
        c.box(aX + s * 4, aY - 6, 2, 4, p.gold);
      }
    if (kind === 2)
      for (let z of [-4, 3]) {
        c.polygon(
          [
            [aX + z - 1, aY - 2],
            [aX + z, aY - 7],
            [aX + z + 3, aY - 1],
          ],
          p.honey
        );
        c.dot(aX + z, aY - 4, p.coral);
      }
    c.oval(aX, aY, cow ? 6 : chick ? 4 : 5, cow ? 5 : 4, fur);
    if (chick) {
      c.box(aX - 2, aY - 6, 4, 3, p.red);
      c.box(aX, aY - 7, 2, 2, p.red);
      c.box(side ? aX + 3 : aX - 1, aY + 1, 3, 2, p.honey);
    }
    if (cow) {
      c.oval(aX - 2, aY - 1, 2, 3, p.umber);
      c.oval(aX + (side ? 2 : 0), aY + 3, 4, 2, p.coral);
      c.dot(aX, aY + 3, p.ink);
      c.dot(aX + 2, aY + 3, p.ink);
    }
    if (kind === 2) {
      c.oval(aX + 1, aY + 2, 3, 2, p.cream);
      c.dot(aX + 1, aY + 1, p.umber);
    }
    for (let u of side ? [2] : [-2, 2]) c.box(aX + u, aY - 1, 1, t === 4 && !walk ? 1 : 2, ink);
    if (bite) c.box(aX + (side ? 3 : -2), aY + 4, 4, 1, p.fern);
  } else {
    c.oval(x, y - 4, 5, 4, fur);
    c.box(x - 1, y + 1, 3, 5, cow ? p.clay : p.oat);
    if (chick) c.box(x - 1, y - 9, 3, 3, p.red);
    else for (let s of [-1, 1]) c.box(x + s * 4 - 1, y - 9, 3, 4, cow ? p.umber : p.copper);
    if (bite) c.box(x - 2, y - 5, 4, 3, p.sand);
  }
  const out = c.outline();
  return d === 3 ? out.flip() : out;
}
export function locals(w) {
  villagers(w, cast.slice(1), false);
  for (const [k, id] of ['galinha', 'vaca', 'gato'].entries()) {
    w.sheet(
      'animais/' + id,
      dirs.flatMap((dir, d) =>
        ['parado', 'andar', 'comer'].map((a) =>
          clip(a + '_' + dir, 6, a === 'andar' ? 10 : a === 'comer' ? 7 : 4, (t) => animal(k, d, a, t), 'loop', {
            anchor: [16, 21],
          })
        )
      )
    );
  }
}
export function islandPeople(w) {
  villagers(w, islanders.slice(1), true);
  const moves = ['parado', 'andar', 'golpe', 'esquiva', 'dano', 'morte'];
  w.sheet(
    'mensageira',
    moves.flatMap((a, i) =>
      dirs.map((dir, d) =>
        clip(
          a + '_' + dir,
          6,
          [4, 10, 13, 15, 10, 8][i],
          (t) => {
            const c = new Pix(32, 32),
              slide = i === 3 ? [0, 3, 5, 6, 4, 0][t] : i === 4 ? [0, -3, -4, -2, -1, 0][t] : 0,
              dx = [0, 1, 0, -1][d] * slide,
              dy = [1, 0, -1, 0][d] * slide;
            const body = person(islanders[0], d, i === 1 || i === 3 ? 'andar' : 'parado', t, true);
            if (i === 5 && t >= 2) {
              c.oval(16, 26, Math.max(1, 10 - t), 2, q.plum);
              for (let j = 0; j < 9; j++) {
                let x = 14 + Math.round(Math.cos(j * 4) * t * 2),
                  y = 24 - ((j * 17 + t * 3) % 21);
                c.polygon(
                  [
                    [x, y],
                    [x + 2, y - 2],
                    [x + 2, y + 1],
                  ],
                  j % 2 ? q.coral : q.cream
                );
              }
              return c;
            }
            if (i === 3 || i === 1)
              c.polygon(
                [
                  [12 + dx, 19 + dy],
                  [4 + dx, 15 + (t % 3) + dy],
                  [9 + dx, 20 + dy],
                  [1 + dx, 20 + dy],
                  [14 + dx, 23 + dy],
                ],
                q.coral
              );
            if (i === 4 && t % 2) c.oval(16, 16, 13, 13, q.coral);
            c.stamp(body, 8 + dx, 4 + dy + (i === 3 ? [0, 1, 1, 1, 1, 0][t] : 0));
            if (i === 2) {
              const angle = ((1 - d) * Math.PI) / 2 - 1.65 + t * 0.65;
              const x = (r) => 16 + Math.round(Math.cos(r) * 14),
                y = (r) => 16 + Math.round(Math.sin(r) * 14);
              for (let j = 1; j < 15; j++) {
                const z = angle - j * 0.08;
                c.line(x(z), y(z), x(z + 0.08), y(z + 0.08), j < 9 ? q.cream : q.coral);
              }
              c.line(16, 17, x(angle), y(angle), q.red);
              c.line(16, 16, x(angle), y(angle), q.gold);
            }
            return c;
          },
          i < 2 ? 'loop' : 'once',
          { anchor: [16, 26], collision: [12, 23, 8, 4] }
        )
      )
    )
  );
  w.sheet(
    'retratos',
    islanders.flatMap((profile, index) =>
      ['neutro', 'feliz', 'triste'].map((m, emotion) => {
        const [, skin, shade, hair, low, coat, deep, accent] = profile,
          c = new Pix(48, 48),
          i = index - 1;
        c.oval(23, 22, 17, 19, low);
        c.polygon(
          [
            [2, 47],
            [9, 39],
            [21, 35],
            [28, 35],
            [40, 39],
            [46, 47],
          ],
          deep
        );
        c.polygon(
          [
            [5, 47],
            [14, 38],
            [27, 36],
            [38, 41],
            [42, 47],
          ],
          coat
        );
        c.polygon(
          [
            [12, 38],
            [22, 37],
            [35, 40],
            [19, 47],
          ],
          accent
        );
        c.oval(24, 23, 13, 15, shade);
        c.oval(24, 22, 12, 14, skin);
        c.oval(22, 12, 14, 8, hair);
        for (let j = 0; j < 5; j++) {
          let x = 10 + j * 6;
          c.polygon(
            [
              [x, 11],
              [x + 6, 13],
              [x + 2, 18 + ((i + j) % 5)],
            ],
            hair
          );
        }
        for (let x of [18, 30]) {
          c.line(x - 2, 21, x + 2, 21 + (emotion === 2 ? Math.sign(24 - x) * -2 : 0), low);
          if (emotion === 1)
            c.path(
              [
                [x - 2, 26],
                [x, 24],
                [x + 2, 26],
              ],
              ink
            );
          else {
            c.box(x - 1, 24, 3, 4, ink);
            c.dot(x, 24, q.white);
            c.box(x - 2, 29, 4, 1, q.coral);
          }
        }
        c.path(
          [
            [22, 33],
            [24, 34 - (emotion % 3)],
            [26, 33],
          ],
          deep
        );
        if (i === 1) {
          c.polygon(
            [
              [3, 15],
              [24, 2],
              [45, 15],
            ],
            q.gold
          );
          c.box(5, 15, 38, 2, q.copper);
          c.line(10, 13, 23, 5, q.white);
        }
        if (i === 0) {
          c.box(6, 11, 34, 5, q.red);
          c.polygon(
            [
              [5, 12],
              [2, 2],
              [18, 12],
              [7, 24],
            ],
            q.cream
          );
        }
        if (i === 2) {
          c.oval(16, 6, 9, 5, low);
          c.box(9, 10, 26, 2, q.cream);
          for (let x of [12, 36]) c.box(x, 27, 2, 9, accent);
        }
        if (i === 3) {
          c.box(13, 8, 24, 3, q.aqua);
          c.polygon(
            [
              [14, 33],
              [22, 36],
              [32, 31],
              [29, 39],
              [20, 39],
            ],
            q.night
          );
        }
        if (i === -1) {
          c.oval(19, 6, 10, 5, low);
          c.box(8, 10, 28, 3, q.red);
          c.polygon(
            [
              [7, 34],
              [21, 39],
              [37, 34],
              [31, 42],
              [19, 44],
            ],
            q.red
          );
          c.box(5, 9, 6, 4, q.cream);
        }
        if (i === 4) {
          c.box(11, 8, 26, 3, accent);
          for (const x of [8, 39]) {
            c.oval(x, 21, 4, 11, hair);
            c.box(x - 2, 22, 5, 3, q.red);
          }
        }
        if (i === 5) {
          c.polygon(
            [
              [7, 14],
              [12, 3],
              [35, 3],
              [40, 14],
            ],
            deep
          );
          c.box(10, 11, 28, 2, accent);
          c.box(20, 6, 7, 5, q.gold);
        }
        if (i === 6) {
          for (let x of [10, 37]) {
            c.oval(x, 10, 6, 6, low);
            c.oval(x, 9, 5, 4, hair);
            c.box(x - 3, 12, 7, 2, accent);
          }
        }
        if (i === 7) {
          c.box(8, 11, 32, 2, accent);
          c.polygon(
            [
              [26, 11],
              [31, 1],
              [36, 11],
            ],
            q.gold
          );
          c.line(11, 15, 7, 27, q.cream);
        }
        if (i === 8) {
          c.box(8, 12, 32, 2, q.copper);
          for (const x of [17, 30]) orb(c, x, 11, 5, q.navy, q.aqua, q.gold);
          c.box(10, 34, 3, 6, q.honey);
        }
        if (i === 9) {
          c.box(9, 11, 30, 2, accent);
          c.path(
            [
              [13, 12],
              [9, 5],
              [11, 2],
              [15, 10],
            ],
            q.cream
          );
          c.box(34, 24, 3, 9, q.teal);
        }
        orb(c, 36, 15, 4, accent, q.white, deep);
        c.box(36, 19, 1, 9, q.gold);
        return still(profile[0] + '_' + m, c.outline());
      })
    ),
    3
  );
}
