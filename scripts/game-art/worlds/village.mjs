import { Pix, v as p, ink, orb, still, rect, clip } from './kit.mjs';
const timber = (c, x, y, w, h, light = p.sand, base = p.clay) => {
  rect(c, x, y, w, h, base);
  c.box(x + 1, y + 1, w - 2, 1, light);
  c.box(x + 1, y + 1, 1, h - 2, light);
  if (w > 8) c.box(x + 3, y + h - 2, 3, 1, p.umber);
  if (h > 10) c.box(x + 2, y + 5, 1, 4, p.umber);
};
function glass(c, x, y, w = 12, h = 14) {
  rect(c, x, y, w, h, p.umber);
  c.box(x + 2, y + 2, w - 4, h - 4, p.navy);
  c.box(x + 2, y + 2, w - 4, h - 7, p.aqua);
  c.line(x + 2, y + 5, x + 5, y + 2, p.ice);
  c.box(x + (w >> 1), y + 2, 1, h - 4, p.umber);
  c.box(x + 2, y + 6, w - 4, 1, p.umber);
  c.box(x - 1, y + h - 2, w + 2, 2, p.sand);
  c.box(x, y + h, w, 1, p.umber);
}
function chimney(c, x, y) {
  rect(c, x, y, 10, 20, p.clay);
  c.box(x + 1, y + 2, 3, 16, p.sand);
  for (let k = 1; k < 5; k++) c.box(x + 1, y + k * 4, 8, 1, p.umber);
  rect(c, x - 2, y, 14, 5, p.brick);
  c.box(x - 1, y + 1, 12, 1, p.coral);
}
function roof(c, x, y, w, h, col, low, hi) {
  for (let j = 0; j < h; j++) {
    const cut = Math.floor((h - j) / 4);
    c.box(x + cut, y + j, w - 2 * cut, 1, j % 5 === 4 ? low : col);
    if (!(j % 5)) c.box(x + cut, y + j, w - 2 * cut, 1, hi);
    for (let u = cut + (((j / 5) | 0) % 2) * 4; u < w - cut; u += 8) {
      c.dot(x + u, y + j, low);
      if (j % 5 === 1) c.box(x + u + 1, y + j, 3, 1, hi);
    }
    c.dot(x + cut, y + j, p.umber);
    c.dot(x + w - cut - 1, y + j, p.umber);
  }
  timber(c, x - 1, y + h, w + 2, 5, hi, low);
  c.box(x + Math.floor(h / 4) - 1, y - 2, w - 2 * Math.floor(h / 4) + 2, 3, low);
  c.box(x + Math.floor(h / 4), y - 2, w - 2 * Math.floor(h / 4), 1, hi);
}
const houses = ['casa_lia', 'mercearia', 'ferreiro', 'casa_bento', 'casa_iara', 'casa_lume', 'galinheiro'];
function house(i) {
  const wall = new Pix(96, 96),
    top = new Pix(96, 96),
    coop = i === 6;
  const [tile, low, hi] = [
    [p.brick, p.wine, p.coral],
    [p.pine, p.umber, p.lime],
    [p.slate, p.night, p.steel],
    [p.blue, p.navy, p.aqua],
    [p.pink, p.plum, p.cream],
    [p.red, p.wine, p.cream],
    [p.honey, p.clay, p.gold],
  ][i];
  const x = coop ? 22 : i === 1 ? 5 : i === 5 ? 16 : 10,
    w = 96 - 2 * x,
    y = coop ? 57 : 43,
    h = 87 - y;
  const stone = i === 2;
  wall.box(x, y, w, h, stone ? p.steel : p.oat);
  for (let j = 0; j < h; j += 5) {
    wall.box(x, y + j, w, 1, stone ? p.slate : p.sand);
    if (stone) for (let k = 0; k < w - 2; k += 10) wall.box(x + k + (j % 2) * 4, y + j, 1, 5, p.slate);
  }
  for (const a of [x, x + w - 5, 36, 55]) timber(wall, a, y, 5, h);
  timber(wall, x - 1, 82, w + 2, 6);
  wall.box(x, y, w, 10, p.umber);
  wall.box(x + 3, y + 10, w - 6, 2, p.clay);
  rect(wall, 39, 60, 18, 27, p.umber);
  wall.box(41, 62, 14, 23, p.copper);
  for (let j = 42; j < 55; j += 4) wall.box(j, 63, 1, 22, p.umber);
  if (coop) wall.box(41, 65, 14, 21, p.ink);
  else {
    glass(wall, 42, 62, 12, 10);
    wall.box(51, 77, 2, 2, p.gold);
  }
  timber(wall, 36, 86, 24, 5);
  timber(wall, 34, 90, 28, 4);
  for (const a of [x + 8, 96 - x - 21]) {
    if (coop) continue;
    glass(wall, a, 61, 13, 15);
    if (i === 4 || i === 0) {
      timber(wall, a - 2, 76, 17, 5);
      for (let j = 0; j < 5; j++) {
        const xx = a + 3 * j;
        wall.box(xx, 74 - (j % 2), 2, 3, p.fern);
        wall.box(xx, 72 - (j % 2), 2, 2, j % 2 ? p.cream : p.red);
      }
    }
  }
  if (i === 2) {
    rect(wall, x + 5, 58, 20, 24, p.slate);
    wall.oval(x + 14, 71, 7, 8, p.ink);
    for (let a = 0; a < 4; a++) {
      wall.box(x + 9 + 3 * a, 70 - (a % 2) * 4, 3, 9, p.red);
      wall.box(x + 10 + 3 * a, 73, 2, 6, p.gold);
    }
  }
  if (i === 1) {
    for (let j = 0; j < 10; j++) {
      const a = 8 + 8 * j;
      wall.box(a, 52, 8, 8, j % 2 ? p.white : p.red);
      wall.oval(a + 4, 60, 4, 3, j % 2 ? p.oat : p.brick);
    }
    rect(wall, 60, 71, 29, 14, p.clay);
    for (let j = 0; j < 7; j++) orb(wall, 64 + j * 3, 74 - (j % 2) * 3, 3, j % 2 ? p.red : p.grass, p.cream, p.umber);
  }
  if (i === 3)
    for (let j = 0; j < 3; j++) {
      wall.line(x + 6 + j * 6, 55, x + 6 + j * 6, 74, p.umber);
      wall.oval(x + 6 + j * 6, 75, 2, 5, p.blue);
      wall.dot(x + 6 + j * 6, 77, p.ice);
    }
  if (i === 5) {
    rect(top, 35, 9, 26, 26, p.cream);
    glass(top, 38, 11, 20, 16);
    top.box(40, 16, 16, 4, p.gold);
    roof(top, 31, 5, 34, 6, tile, low, hi);
  } else if (!coop) chimney(top, i % 2 ? x + 7 : x + w - 16, 8);
  const ty = coop ? 37 : i === 5 ? 27 : 19;
  roof(top, x - 6, ty, w + 12, y - ty + 6, tile, low, hi);
  if (!coop) {
    const dx = i === 3 ? 27 : 48;
    top.polygon(
      [
        [dx - 18, 48],
        [dx, 23],
        [dx + 18, 48],
      ],
      p.umber
    );
    top.polygon(
      [
        [dx - 14, 47],
        [dx, 28],
        [dx + 14, 47],
      ],
      p.oat
    );
    for (let u = 0; u < 4; u++)
      top.path(
        [
          [dx - 19, 47 + u],
          [dx, 21 + u],
          [dx + 19, 47 + u],
        ],
        u === 0 ? hi : u === 3 ? p.ink : low
      );
    if (i === 1) {
      orb(top, dx, 39, 5, p.red, p.white, p.wine);
      top.box(dx + 1, 32, 4, 3, p.fern);
    } else if (i === 2) {
      top.box(dx - 7, 37, 14, 3, ink);
      top.box(dx - 3, 40, 6, 4, ink);
      top.box(dx - 5, 43, 10, 2, ink);
    } else glass(top, dx - 5, 34, 10, 10);
  } else {
    top.box(43, 26, 2, 10, p.umber);
    top.polygon(
      [
        [45, 24],
        [54, 27],
        [45, 31],
      ],
      p.red
    );
  }
  return [
    wall.outline(),
    top.outline(),
    { door: [48, 87], anchor: [48, 88], collision: [x, y + 12, w, h - 11], occlusion: [x - 6, ty, w + 12, 54 - ty] },
  ];
}
function structure(i, t) {
  const c = new Pix(64, 64);
  if (!i) {
    for (let x = 3; x < 60; x += 10) timber(c, x, 1, 11, 60);
    for (let x of [2, 51])
      for (let y of [4, 43]) {
        timber(c, x, y, 10, 17);
        c.oval(x + 5, y, 5, 3, p.umber);
        c.oval(x + 5, y, 4, 2, p.oat);
        c.oval(x + 5, y, 2, 1, p.copper);
        c.box(x, y + 7, 10, 2, p.sand);
      }
    for (let a = 0; a < 4; a++) c.line(7 + a, 18, 7 + a, 44, p.oat);
  } else if (i === 1) {
    c.oval(31, 46, 29, 14, p.slate);
    c.oval(31, 41, 29, 14, p.light);
    c.oval(31, 41, 25, 11, p.navy);
    c.oval(31, 42, 24, 9, p.blue);
    rect(c, 25, 17, 13, 28, p.steel);
    c.box(27, 22, 3, 21, p.light);
    c.oval(31, 20, 16, 7, p.slate);
    c.oval(31, 17, 16, 6, p.light);
    c.oval(31, 16, 13, 4, p.blue);
    c.box(29, 6, 5, 12, p.aqua);
    orb(c, 31, 6, 4, p.aqua, p.white, p.navy);
    for (const s of [-1, 1])
      for (let j = 0; j < 3; j++) {
        const a = 31 + s * (6 + j * 4);
        c.line(a, 19, a + s * 4, 41, p.aqua);
        c.box(a + s * 4, 40, 2, 3, p.white);
        c.box(a + s * 2, ((t * 4 + j * 6) % 19) + 21, 2, 2, p.white);
        c.box(a + s * 3, 44 + ((t + j) % 4), 3, 1, p.ice);
      }
  } else if (i === 2) {
    for (let x of [11, 46]) timber(c, x, 19, 7, 42);
    rect(c, 8, 16, 48, 33, p.umber);
    rect(c, 11, 19, 42, 27, p.clay);
    for (let j = 0; j < 4; j++) {
      const x = 14 + j * 9,
        y = 23 + (j % 2) * 4;
      c.box(x, y, 8, 14, j === 2 ? p.gold : p.oat);
      c.dot(x + 3, y, p.wine);
      c.box(x + 1, y + 4, 6, 1, p.umber);
      c.box(x + 1, y + 7, 4, 1, p.umber);
    }
    roof(c, 5, 8, 54, 8, p.red, p.wine, p.coral);
  } else {
    c.box(11, 40, 42, 13, p.slate);
    c.oval(32, 53, 21, 7, p.slate);
    for (let j = 0; j < 5; j++) rect(c, 13 + j * 8, 45, 8, 11, p.steel, p.slate);
    c.oval(32, 40, 22, 8, p.light);
    c.oval(32, 40, 18, 5, p.night);
    c.oval(32, 42, 14, 2, p.blue);
    for (let x of [14, 45]) timber(c, x, 16, 5, 27);
    timber(c, 12, 23, 42, 4);
    c.line(31, 24, 31, 35, p.oat);
    timber(c, 26, 33, 11, 8);
    roof(c, 8, 7, 48, 11, p.pine, p.umber, p.lime);
  }
  return c.outline();
}
export function furnishing(i, t = 0) {
  const c = new Pix(32, 32),
    wood = (...a) => timber(c, ...a);
  switch (i) {
    case 0:
    case 1:
      for (let x of [1, 25]) wood(x, 8, 6, 22);
      if (i === 0) {
        wood(5, 12, 22, 5);
        wood(5, 21, 22, 5);
        for (let d = 0; d < 3; d++) c.line(7, 23 - d, 23, 13 - d, p.umber);
      } else {
        wood(4, 4, 5, 18);
        wood(23, 4, 5, 18);
      }
      break;
    case 2:
    case 3:
    case 4:
      wood(3, 14, 26, 15);
      c.box(4, 18, 24, 2, p.umber);
      wood(3, i === 4 ? 4 : 9, 26, 9);
      if (i === 4) {
        c.box(5, 12, 22, 6, ink);
        c.box(6, 15, 20, 3, p.honey);
      }
      for (let x of [6, 22]) c.box(x, 11, 3, 17, p.umber);
      rect(c, 13, 16, 6, 7, p.gold);
      c.dot(16, 19, ink);
      if (i === 2) {
        c.box(6, 11, 20, 3, ink);
        c.box(23, 2, 2, 10, p.umber);
        c.box(24, 3, 6, 4, p.red);
      }
      break;
    case 5:
      wood(14, 9, 4, 21);
      wood(3, 13, 26, 4);
      c.polygon(
        [
          [10, 14],
          [21, 14],
          [24, 24],
          [8, 24],
        ],
        p.blue
      );
      c.box(9, 13, 14, 4, p.red);
      c.oval(15, 10, 6, 5, p.oat);
      c.dot(12, 10, ink);
      c.dot(18, 10, ink);
      c.box(10, 3, 11, 5, p.honey);
      c.box(6, 6, 19, 3, p.gold);
      c.box(10, 5, 11, 1, p.umber);
      break;
    case 6:
      rect(c, 10, 20, 12, 8, p.slate);
      rect(c, 13, 10, 6, 13, p.light);
      rect(c, 8, 10, 16, 5, p.steel);
      c.box(13, 7, 6, 4, p.blue);
      for (let j = 0; j < 4; j++) {
        const a = (j + t * 3) % 5;
        c.dot(6 - a, 8 + a * a, p.blue);
        c.box(24 + a, 8 + a * a, 2, 2, p.aqua);
      }
      break;
    case 7:
      wood(7, 2, 18, 28);
      c.box(8, 5, 16, 22, p.white);
      c.box(9, 11, 14, 17, p.red);
      c.box(9, 11, 14, 3, p.coral);
      c.box(19, 14, 3, 14, p.wine);
      wood(7, 25, 18, 5);
      break;
    case 8:
    case 15:
      for (let x of [3, 24]) wood(x, 16, 5, 13);
      wood(1, 7, 30, 14);
      if (i === 15) {
        wood(2, 18, 28, 10);
        c.box(6, 10, 8, 6, p.oat);
        c.box(8, 11, 5, 1, p.umber);
        orb(c, 23, 11, 4, p.gold, p.white);
      }
      break;
    case 9:
    case 10:
    case 11:
    case 12:
      for (let x of [8, 20]) wood(x, 20, 4, 9);
      wood(7, 15, 18, 8);
      if (i < 11) {
        wood(7, i === 9 ? 6 : 17, 18, 6);
        for (let x of [7, 21]) wood(x, i === 9 ? 6 : 17, 4, 13);
      } else wood(i === 11 ? 7 : 20, 6, 5, 18);
      break;
    case 13:
      rect(c, 4, 10, 24, 19, p.slate);
      rect(c, 4, 8, 24, 8, p.light);
      for (let x of [11, 21]) c.oval(x, 11, 4, 2, ink);
      rect(c, 8, 18, 16, 9, p.night);
      c.box(10, 23, 12, 2, p.red);
      c.oval(16, 23, 2, 2, p.gold);
      break;
    case 14:
      wood(4, 2, 24, 28);
      for (let y of [5, 16]) {
        c.box(6, y, 20, 9, p.umber);
        for (let x = 7; x < 25; x += 3) {
          let k = ((x - 7) / 3 + y) % 3;
          c.box(x, y + 1 + k, 2, 8 - k, [p.grass, p.red, p.aqua][k]);
          c.dot(x, y + 3 + k, p.gold);
        }
      }
      break;
    case 16:
      c.polygon(
        [
          [3, 8],
          [29, 8],
          [22, 16],
          [18, 16],
          [18, 23],
          [24, 25],
          [7, 25],
          [12, 21],
          [12, 15],
        ],
        p.storm
      );
      c.box(2, 8, 26, 3, p.steel);
      c.box(11, 19, 4, 4, p.slate);
      c.box(7, 24, 17, 3, p.slate);
      break;
    case 17:
      for (let x of [8, 17, 23]) {
        c.line(16, 22, x, 10, p.fern);
        c.oval(x, 10, 4, 6, p.fern);
        c.box(x - 2, 6, 2, 7, p.grass);
      }
      wood(10, 18, 13, 12);
      c.box(9, 18, 15, 3, p.brick);
      break;
    case 18:
    case 19:
      wood(4, 5, 24, 21);
      c.box(7, 8, 18, 15, i === 18 ? p.aqua : p.navy);
      c.oval(19, 12, 3, 3, i === 18 ? p.gold : p.cream);
      c.polygon(
        [
          [7, 19],
          [12, 12],
          [22, 22],
          [7, 22],
        ],
        p.pine
      );
      c.polygon(
        [
          [10, 22],
          [21, 15],
          [24, 18],
          [24, 22],
        ],
        p.fern
      );
      break;
    case 20:
      glass(c, 6, 5, 20, 21);
      break;
    case 21:
    case 22:
      wood(6, 2, 20, 28);
      rect(c, 9, 4, 14, 25, i === 22 ? p.night : p.clay);
      if (i === 21) {
        glass(c, 10, 6, 12, 11);
        c.box(18, 21, 3, 2, p.gold);
      }
      break;
    case 23:
    case 24:
      if (i === 24) c.oval(15, 21, 14, 8, p.night);
      for (let x of [7, 21]) wood(x, i === 23 ? 2 : 9, 4, i === 23 ? 27 : 17);
      for (let y = i === 23 ? 5 : 12; y < 27; y += 5) wood(10, y, 12, 3);
      break;
    case 25:
    case 26:
      c.box(8, 1, 16, 30, p.oat);
      wood(i === 25 ? 7 : 19, 1, 6, 30);
      c.box(13, 1, 6, 30, p.sand);
      break;
    case 27:
      for (let j = 0; j < 6; j++) rect(c, 5, 2 + j * 5, 22, 5, p.steel, p.storm);
      break;
    case 28:
      wood(14, 6, 4, 24);
      wood(7, 4, 18, 3);
      rect(c, 8, 7, 9, 11, p.gold);
      c.box(11, 9, 3, 7, p.cream);
      break;
    case 29:
      wood(3, 8, 25, 20);
      c.line(5, 10, 26, 25, p.umber);
      c.line(26, 10, 5, 25, p.umber);
      c.box(6, 12, 3, 2, p.oat);
      break;
    case 30:
      wood(6, 17, 20, 12);
      wood(5, 11, 22, 11);
      rect(c, 7, 6, 18, 10, p.red);
      c.box(11, 9, 10, 3, p.cream);
      break;
    case 31:
      wood(4, 18, 24, 7);
      for (const x of [8, 15, 22]) {
        c.line(x, 6, x, 19, p.fern);
        flowerpot(c, x);
      }
      break;
  }
  return c.outline();
}
function flowerpot(c, x) {
  c.oval(x, 10, 3, 3, p.coral);
  c.dot(x, 10, p.gold);
  c.box(x - 1, 13, 3, 3, p.grass);
}
export function village(w) {
  const built = houses.map((id, i) => house(i));
  for (const [j, k] of ['paredes', 'telhados'].entries())
    w.sheet(
      k,
      houses.map((id, i) => still(id, built[i][j], built[i][2])),
      7
    );
  w.sheet(
    'vila',
    [
      still('cais', structure(0)),
      still('quadro_de_avisos', structure(2)),
      still('poco', structure(3)),
      clip('fonte', 5, 7, (t) => structure(1, t)),
    ],
    4
  );
  const names =
    'portao portao_aberto caixa_envio bau bau_aberto espantalho aspersor cama mesa cadeira_sul cadeira_norte cadeira_leste cadeira_oeste fogao estante balcao bigorna planta quadro_dia quadro_noite janela porta porta_aberta escada_subir escada_descer parede_esquerda parede_direita escadaria lampiao caixote caixa_correio floreira'.split(
      ' '
    );
  w.sheet(
    'objetos',
    names.map((name, i) => still(name, furnishing(i))),
    8
  );
  w.sheet('irrigacao', [clip('aspersor', 5, 8, (t) => furnishing(6, t))]);
}
