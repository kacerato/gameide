import { Pix, ink, rust as p, rng, rect, orb, clip, still, sparkle, json } from './kit.mjs';
const phases = [
  'parado',
  'correr',
  'pular',
  'cair',
  'aterrissar',
  'martelo',
  'dano',
  'morte',
  'pegar_bomba',
  'arremessar_bomba',
  'carregar_bomba',
  'escalada',
];
function crown(c, x, y) {
  c.polygon(
    [
      [x - 7, y - 6],
      [x - 3, y - 3],
      [x, y - 8],
      [x + 3, y - 3],
      [x + 7, y - 6],
      [x + 5, y],
      [x - 5, y],
    ],
    p.honey
  );
  c.box(x - 5, y - 2, 11, 2, p.gold);
  c.box(x - 1, y - 4, 3, 3, p.red);
  c.dot(x, y - 4, p.cream);
  for (let dx of [-6, 0, 6]) c.dot(x + dx, y - (dx === 0 ? 8 : 6), p.cream);
}
function bomb(c, x, y, t) {
  orb(c, x, y, 6, p.slate, p.ice, p.night);
  c.oval(x + 1, y + 1, 3, 3, p.storm);
  c.box(x - 2, y - 7, 5, 2, p.steel);
  c.path(
    [
      [x, y - 7],
      [x + 1, y - 9],
      [x + 4, y - 9],
    ],
    p.sand
  );
  sparkle(c, x + 4, y - 9, [1, 2, 1, 3][t % 4], p.honey);
  c.dot(x + 4, y - 9, p.cream);
}
function king(a, t) {
  const c = new Pix(56, 56),
    run = a === 1 || a === 10,
    climb = a === 11,
    hurt = a === 6,
    dead = a === 7,
    attack = a === 5;
  const bounce = [0, -1, -2, -1, 0, 1, 2, 1][t];
  const x = 25 + (hurt ? [0, -2, -5, -4, -3, -2, -1, 0][t] : attack ? [0, -1, -2, 0, 3, 4, 3, 1][t] : 0);
  let y = 30 + (run ? bounce : Math.round(bounce * 0.5));
  if (a === 2) y += [3, 2, 0, -2, -4, -5, -5, -4][t];
  if (a === 3) y -= [5, 5, 4, 4, 3, 2, 1, 0][t];
  if (a === 4 || a === 8) y += [1, 3, 5, 5, 4, 2, 1, 0][t];
  if (dead) y += [0, 1, 2, 4, 7, 10, 14, 16][t];
  if (dead && t > 4) {
    c.oval(25, 48, 19, 4, p.wine);
    c.box(14, 43, 17, 6, p.steel);
    c.oval(35, 46, 7, 5, p.umber);
    c.box(34, 43, 7, 3, p.oat);
    c.box(17, 42, 3, 7, p.gold);
    crown(c, 44, 42 + (t - 5) * 4);
    return c.outline();
  }
  const wind = run ? 6 : a === 2 || a === 3 ? 3 : 0;
  c.polygon(
    [
      [x - 4, y - 5],
      [x - 13 - wind, y + 1 + bounce],
      [x - 15 - wind, y + 14 - wind],
      [x - 9 - wind, y + 12 - wind],
      [x - 4, y + 17],
      [x + 6, y + 14],
      [x + 3, y - 3],
    ],
    p.wine
  );
  c.polygon(
    [
      [x - 5, y - 3],
      [x - 11 - wind, y + 1 + bounce],
      [x - 14 - wind, y + 11 - wind],
      [x - 7 - wind, y + 8 - wind],
    ],
    p.red
  );
  c.line(x - 14 - wind, y + 12 - wind, x - 10 - wind, y + 10 - wind, p.gold);
  for (const s of [-1, 1]) {
    const stride = run ? [0, 4, 6, 4, 0, -4, -6, -4][t] : climb ? 1 : 0;
    const fx = x + s * (4 + stride),
      fy =
        (a === 2 || a === 3 ? 43 + 3 * s : 49) -
        (run && s * stride < 0 ? Math.abs(stride) : 0) -
        (climb ? 4 + s * bounce * 2 : 0);
    c.line(x + s * 3, y + 8, fx, fy - 3, p.night);
    c.box(fx - 2, fy - 6, 5, 6, p.storm);
    c.box(fx - 2, fy - 2, 7, 4, p.umber);
    c.box(fx - 2, fy - 4, 5, 2, p.copper);
  }
  rect(c, x - 6, y - 3, 14, 14, p.steel, p.night);
  c.box(x - 3, y - 1, 8, 6, p.light);
  c.box(x - 5, y + 6, 12, 4, p.umber);
  rect(c, x, y + 6, 4, 4, p.gold, p.clay);
  c.oval(x + 6, y - 1, 4, 4, p.slate);
  c.box(x + 5, y - 4, 5, 2, p.gold);
  const face = hurt && t % 2 ? p.coral : p.oat;
  c.oval(x, y - 10, 8, 8, p.umber);
  c.box(x - 3, y - 14, 11, 9, climb ? p.clay : face);
  if (!climb) {
    c.box(x + 2, y - 11, 2, 3, ink);
    c.box(x + 7, y - 10, 3, 3, p.sand);
    c.line(x + 1, y - 13, x + 5, y - 12, p.umber);
    c.polygon(
      [
        [x - 5, y - 10],
        [x - 1, y - 6],
        [x + 7, y - 7],
        [x + 5, y - 1],
        [x + 1, y + 2],
        [x - 4, y - 3],
      ],
      p.clay
    );
    c.box(x - 1, y - 7, 8, 2, p.umber);
    c.box(x, y - 3, 4, 1, p.copper);
  }
  crown(c, x, y - 14 + (hurt ? -2 : 0));
  c.oval(x - 5, y, 5, 5, p.slate);
  c.oval(x - 6, y - 2, 4, 3, p.steel);
  c.box(x - 9, y - 2, 7, 1, p.light);
  const arm = (u, v) => {
    c.line(x - 4, y + 2, u, v, p.umber);
    c.line(x - 4, y + 1, u, v - 1, p.honey);
    c.oval(u, v, 3, 3, p.copper);
    c.box(u - 2, v - 1, 4, 1, p.gold);
  };
  if (attack) {
    const angle = [-2.2, -2.4, -1.7, -0.8, 0.1, 0.65, 0.77, 0.35][t],
      ux = Math.cos(angle),
      uy = Math.sin(angle);
    const hx = Math.round(x + 2 + ux * 19),
      hy = Math.round(y + uy * 19);
    for (let i = -1; i <= 1; i++) c.line(x + 1, y + i, hx, hy + i, i === 0 ? p.gold : p.umber);
    for (let i = -4; i <= 4; i++)
      for (let j = -7; j <= 7; j++)
        c.dot(hx + i * ux - j * uy, hy + i * uy + j * ux, Math.abs(j) > 5 ? p.gold : i < 0 ? p.steel : p.slate);
    orb(c, hx, hy, 3, p.coral, p.cream, p.honey);
    arm(x + ux * 7, y + uy * 7);
    if (t === 5 || t === 6) for (let i = 0; i < 6; i++) sparkle(c, 36 + 3 * i, 49 - ((i * t) % 9), 2, p.gold);
  } else if (a >= 8 && a <= 10) {
    const bx = a === 8 ? x + 13 : x + (a === 9 ? [1, -4, -5, 1, 8, 14, 16, 15][t] : 0),
      by = a === 8 ? [44, 43, 42, 41, 37, 30, 23, 16][t] : a === 9 ? [13, 13, 14, 13, 14, 17, 22, 24][t] : y - 18;
    const px = a === 10 ? x + 11 : bx,
      py = a === 10 ? y - 10 : by;
    if (a !== 9 || t < 5) bomb(c, px, py, t);
    arm(px - 4, py + 4);
    c.oval(px + 4, py + 4, 2, 2, p.honey);
  } else if (climb) {
    arm(x - 7, y - 9 + bounce * 3);
    c.oval(x + 7, y - 9 - bounce * 3, 2, 3, p.honey);
  } else arm(x - 4 + (run ? bounce * 3 : 2), y + (a === 3 ? -7 : 6));
  if (hurt && t < 5) sparkle(c, 9 + t * 2, 15, 3, p.cream);
  return c.outline();
}
function monster(i, a, t) {
  const boss = i === 4,
    n = boss ? 72 : 40,
    c = new Pix(n, n),
    step = [0, 1, 2, 1, 0, -1, -2, -1][t],
    wind = a === 1,
    hit = a === 2;
  const x = n / 2 + (hit ? Math.round(Math.sin(t * 0.45) * 4) : 0),
    y = n - 17 + step - (wind ? 2 : 0) - (boss ? 14 : 0);
  if (a === 3 && t > 1) {
    for (let j = 0; j < 10; j++)
      sparkle(
        c,
        x + Math.round(Math.sin(j * 1.8) * t * 2),
        y + Math.round(Math.cos(j * 1.8) * t * 2),
        t > 5 ? 1 : 2,
        j % 3 ? p.orange : p.gold
      );
    return c;
  }
  if (!i || boss) {
    const r = boss ? 17 : 9;
    for (const s of [-1, 1]) {
      const foot = x + s * (r - 3 + step);
      rect(c, foot - 4, n - 11, 9, 9, p.slate, p.night);
      c.box(foot - 3, n - 6, 7, 2, p.copper);
    }
    c.oval(x, y, r, r, p.storm);
    c.oval(x - 2, y - 2, r - 2, r - 3, p.steel);
    c.box(x - r + 1, y - r + 4, 2 * r - 2, 6, p.night);
    c.box(x + 1, y - r + 6, r - 3, 2, wind ? p.white : p.red);
    for (const s of [-1, 1]) {
      const u = x + s * r,
        v = y + (hit ? -5 : 3);
      c.oval(u, v, boss ? 8 : 4, boss ? 10 : 5, p.slate);
      c.box(u - 3, v - 3, 6, 2, p.copper);
      orb(c, u, v + 3, 3, p.orange, p.gold);
    }
    if (boss) {
      for (const s of [-1, 1])
        c.polygon(
          [
            [x + s * 12, y - 9],
            [x + s * 21, y - 25],
            [x + s * 9, y - 17],
          ],
          p.gold
        );
      crown(c, x, y - 15);
      orb(c, x, y + 4, 8, p.red, p.cream, p.copper);
      orb(c, x, y + 4, 4, p.orange, p.white, p.gold);
      for (const s of [-1, 1])
        for (let j = 0; j < 3; j++) rect(c, x + s * 15 - 4, y - 4 + j * 4, 9, 4, p.clay, p.umber);
    } else {
      c.box(x - 1, y - r - 5, 3, 6, p.wine);
      c.box(x - 7, y - r - 6, 9, 3, p.red);
      c.box(x - 6, y + 4, 12, 2, p.umber);
    }
  } else if (i === 1) {
    for (let s of [-1, 1]) {
      const z = x + s * 10;
      c.polygon(
        [
          [x, y],
          [z, y - 12 + step * 2],
          [z + 6 * s, y - 9 + step * 2],
          [z, y + 3],
        ],
        p.copper
      );
      c.line(x, y, z, y - 9 + step * 2, p.gold);
    }
    orb(c, x, y, 8, p.slate, p.ice, p.night);
    orb(c, x + 3, y, 4, p.red, p.white, p.copper);
    c.box(x - 2, y + 7, 4, 4, p.gold);
  } else if (i === 2) {
    c.oval(x - 2, y + 5, 13, 8, p.umber);
    c.oval(x - 2, y + 2, 12, 6, p.copper);
    for (let j = 0; j < 4; j++) c.box(x - 12 + j * 6, y - 3, 2, 12, p.slate);
    c.oval(x + 8, y + 3, 7, 8, p.storm);
    orb(c, x + 10, y, 3, p.gold, p.white);
    c.box(x + 9, y + 7, 7, 3, p.ice);
    c.box(x + 2, y - 10, 3, 8, p.copper);
    c.box(x - 11, y + 10, 6, 3, p.night);
  } else {
    c.polygon(
      [
        [x - 13, y + 12],
        [x - 6, y - 6],
        [x + 3, y - 13],
        [x + 9, y - 2],
        [x + 3, y + 5],
        [x + 7, y + 11],
      ],
      p.plum
    );
    c.oval(x + 1, y - 4, 8, 7, p.wine);
    c.box(x - 1, y - 5, 10, 4, p.night);
    c.box(x + 4, y - 4, 4, 2, p.gold);
    bomb(c, x + 10, y + 5, t);
    c.box(x - 5, y + 3, 11, 3, p.red);
  }
  if (wind) sparkle(c, x + 7, y - (boss ? 21 : 10), 3 + (t % 3), p.gold);
  if (hit) for (const u of [-1, 1]) sparkle(c, n - 6, y + u * (3 + t), 3, p.orange);
  return c.outline();
}
function object(id, t) {
  const c = new Pix(32, 32),
    f = [0, 1, 2, 3, 2, 1, 0, -1][t];
  switch (id) {
    case 'bomba':
      bomb(c, 15, 19, t);
      break;
    case 'explosao': {
      const r = [3, 7, 12, 14, 12, 10, 6, 2][t];
      for (let i = 0; i < 9; i++) {
        const x = 15 + Math.cos(i * 0.7) * r * 0.75,
          y = 15 + Math.sin(i * 0.7) * r * 0.75;
        c.oval(Math.round(x), Math.round(y), Math.ceil(r * 0.4), Math.ceil(r * 0.4), i % 2 ? p.orange : p.red);
      }
      c.oval(15, 15, r - 1, r - 1, p.gold);
      sparkle(c, 15, 15, r, p.cream);
      break;
    }
    case 'canhao':
      rect(c, 3, 13, 22, 10, p.slate, p.night);
      rect(c, 22 - f, 11, 6, 14, p.steel, p.night);
      c.box(4, 15, 16 - f, 2, p.light);
      orb(c, 11, 24, 6, p.clay, p.sand, p.umber);
      orb(c, 11, 24, 3, p.steel, p.white);
      if (t < 3) sparkle(c, 28, 18, t + 1, p.orange);
      break;
    case 'caixa':
      rect(c, 3, 5, 26, 25, p.clay, p.umber);
      for (let i = 0; i < 4; i++) c.box(5 + i * 6, 6, 2, 22, p.umber);
      for (let k = 0; k < 3; k++) {
        c.line(4, 6 + k, 27, 26 + k, p.sand);
        c.line(4, 26 + k, 27, 6 + k, p.sand);
      }
      for (let x of [5, 26]) for (let y of [7, 27]) c.oval(x, y, 1, 1, p.steel);
      break;
    case 'alavanca': {
      let x = 5 + 3 * t;
      rect(c, 5, 23, 22, 7, p.slate);
      for (let i = -1; i <= 1; i++) c.line(15 + i, 24, x + i, 9, p.steel);
      orb(c, x, 9, 4, t < 4 ? p.red : p.teal, p.cream);
      break;
    }
    case 'porta_trancada':
    case 'porta_aberta':
      rect(c, 5, 3, 22, 27, p.storm);
      c.oval(15, 9, 10, 7, p.slate);
      rect(c, 8, 7, 16, 23, p.night);
      if (id === 'porta_trancada') {
        for (let x of [9, 13, 17, 21]) c.box(x, 8, 2, 21, p.steel);
        rect(c, 11, 16, 10, 9, p.honey);
        c.oval(16, 19, 1, 2, p.night);
        c.box(16, 19, 1, 4, p.night);
      }
      break;
    case 'chave':
      c.oval(10, 12 - f, 6, 6, p.gold);
      c.oval(10, 12 - f, 3, 3, 0);
      for (let k = 0; k < 3; k++) c.line(13, 15 - f + k, 23, 25 - f + k, p.honey);
      c.line(17, 20 - f, 20, 17 - f, p.gold);
      c.line(22, 24 - f, 26, 20 - f, p.gold);
      break;
    case 'moeda': {
      let r = [7, 5, 2, 1, 3, 6, 7, 7][t];
      c.oval(16, 16 - f, r, 8, p.honey);
      c.oval(16, 15 - f, r - 1, 6, p.gold);
      if (r >= 4) {
        c.box(15, 11 - f, 2, 9, p.honey);
        c.box(12, 13 - f, 2, 3, p.cream);
      }
      break;
    }
    case 'coracao': {
      const y = 16 - f;
      for (let x of [11, 20]) c.oval(x, y, 5, 5, p.red);
      c.polygon(
        [
          [6, y],
          [25, y],
          [16, y + 11],
        ],
        p.red
      );
      c.box(9, y - 3, 4, 2, p.cream);
      c.line(18, y + 7, 23, y + 1, p.wine);
      break;
    }
    case 'checkpoint':
      c.box(7, 4, 2, 25, p.steel);
      orb(c, 8, 4, 2, p.gold, p.cream);
      for (let i = 0; i < 18; i++) {
        const y = 6 + Math.round(2 * Math.sin(i * 0.35 + t * 0.785));
        c.box(9 + i, y, 1, 11 - (i % 3), p.red);
        c.dot(9 + i, y, p.coral);
        if (i >= 5 && i <= 11) c.dot(9 + i, y + 5, p.gold);
      }
      c.box(4, 28, 9, 2, p.slate);
      break;
  }
  return c.outline();
}
function castle(c, x, y, r, col, light, turret) {
  c.box(x - r, y, r * 2, 180 - y, col);
  c.box(x - r, y, 3, 180 - y, light);
  c.box(x - r - 3, y - 4, r * 2 + 6, 5, col);
  for (let j = -r - 2; j < r + 2; j += 6) c.box(x + j, y - 8, 4, 7, col);
  if (turret) {
    c.polygon(
      [
        [x - r - 2, y - 6],
        [x, y - 41],
        [x + r + 2, y - 6],
      ],
      col
    );
    c.line(x, y - 42, x, y - 52, light);
    c.polygon(
      [
        [x, y - 52],
        [x + 12, y - 49],
        [x, y - 46],
      ],
      p.wine
    );
  }
  for (let u = -r + 6; u < r - 2; u += 9)
    for (let j = y + 9; j < 177; j += 19) {
      c.box(x + u, j, 3, 8, light);
      c.dot(x + u + 1, j - 1, light);
      if ((x + j + u) % 5 === 0) c.box(x + u, j + 2, 2, 5, p.orange);
    }
}
function panorama(w) {
  const sky = new Pix(320, 180, p.plum),
    keep = new Pix(320, 180),
    near = new Pix(320, 180),
    r = rng(430);
  sky.oval(218, 74, 38, 38, p.orange);
  sky.oval(218, 74, 29, 29, p.honey);
  for (let i = 0; i < 120; i++) sky.dot(r(320), r(140), p.sand);
  for (let j = 0; j < 9; j++) {
    const x = r(320),
      y = 17 + r(100);
    for (const u of [x - 320, x, x + 320]) {
      sky.box(u, y, 43, 2, p.wine);
      sky.box(u + 6, y - 2, 29, 3, p.wine);
    }
  }
  for (let j = 0; j < 10; j++) castle(sky, j * 32 + 16, 109 + r(25), 14, p.wine, p.brick, !!(j % 3));
  for (let j = 0; j < 5; j++) {
    const x = 32 + j * 64;
    keep.box(x - 32, 120, 64, 60, p.slate);
    castle(keep, x, 65 + r(54), 17, p.slate, p.fir, j % 2 === 1);
    castle(keep, x + 20, 110 + r(24), 9, p.storm, p.slate, false);
  }
  for (let j = 0; j < 4; j++) {
    const x = 40 + j * 80,
      y = 115 + r(36);
    castle(near, x, y, 15, p.night, p.storm, false);
    for (let i = 0; i < 80; i++)
      near.box((x + i) % 320, 130 + Math.round(14 * Math.sin((i * Math.PI) / 80)), 1, 2, p.night);
  }
  near.box(0, 166, 320, 14, p.night);
  const layers = [sky, keep, near].map((c, i) => {
    const key = 'parallax/' + ['ceu', 'torres', 'muralha'][i];
    w.image(key, c);
    return { image: 'assets/mundo/' + key + '.png', factor: [0.08, 0.33, 0.73][i], repeatX: true };
  });
  json(w.dir, 'mundo/parallax', { width: 320, height: 180, layers });
}
export function citadel(w) {
  w.sheet(
    'rei',
    phases.map((name, i) =>
      clip(
        name,
        8,
        [6, 12, 14, 9, 14, 14, 11, 9, 12, 12, 12, 10][i],
        (t) => king(i, t),
        [0, 1, 3, 10, 11].includes(i) ? 'loop' : 'once',
        {
          anchor: [25, 51],
          collision: [18, 15, 15, 35],
          ...(i === 9 ? { release: 5 } : i === 5 ? { contact: [4, 5, 6] } : {}),
        }
      )
    )
  );
  for (const [i, id] of [
    'sentinela',
    'vespa_mecanica',
    'javali_de_ferro',
    'alquimista',
    'regente_da_fornalha',
  ].entries()) {
    w.sheet(
      (i === 4 ? 'chefes/' : 'inimigos/') + id,
      ['andar', 'aviso', 'atacar', 'morrer'].map((a, k) =>
        clip(a, 8, [8, 8, 14, 11][k], (t) => monster(i, k, t), k === 0 ? 'loop' : 'once')
      )
    );
  }
  const objects = 'bomba explosao canhao alavanca chave moeda coracao checkpoint'.split(' ');
  w.sheet(
    'mecanismos',
    objects.map((n, i) =>
      clip(n, 8, [8, 14, 10, 12, 6, 9, 6, 10][i], (t) => object(n, t), [1, 2, 3].includes(i) ? 'once' : 'loop')
    )
  );
  w.sheet(
    'objetos',
    ['caixa', 'porta_trancada', 'porta_aberta'].map((n) => still(n, object(n, 0))),
    3
  );
  panorama(w);
}
