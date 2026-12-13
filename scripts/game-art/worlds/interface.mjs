import { Pix, ink, rect, orb, still, panel, sparkle, json, text } from './kit.mjs';
function glyph(i, p) {
  const c = new Pix(16, 16);
  if (i < 3) {
    c.polygon(
      [
        [1, 6],
        [7, 14],
        [14, 6],
        [13, 3],
        [10, 2],
        [7, 4],
        [4, 2],
        [2, 3],
      ],
      p.wine
    );
    c.polygon(
      [
        [2, 5],
        [7, 12],
        [13, 5],
        [11, 3],
        [7, 5],
        [4, 3],
      ],
      i === 2 ? p.slate : p.red
    );
    if (i === 1)
      c.polygon(
        [
          [8, 5],
          [11, 3],
          [13, 5],
          [8, 11],
        ],
        p.slate
      );
    c.box(3, 4, 2, 2, p.white);
  } else if (i === 3) orb(c, 8, 8, 6, p.gold, p.white, p.honey);
  else if (i === 4) {
    orb(c, 5, 6, 4, p.gold, p.cream);
    c.oval(5, 6, 1, 1, 0);
    c.line(7, 9, 12, 14, p.honey);
    c.line(10, 11, 12, 9, p.honey);
  } else if (i === 5) {
    orb(c, 7, 9, 5, p.slate, p.ice, p.night);
    c.box(6, 3, 3, 2, p.copper);
    sparkle(c, 10, 3, 2, p.gold);
  } else if (i === 6) {
    c.polygon(
      [
        [7, 2],
        [13, 7],
        [7, 14],
        [2, 7],
      ],
      p.teal
    );
    c.line(7, 3, 4, 8, p.white);
    c.line(12, 8, 7, 14, p.pine);
  } else if (i === 7) {
    c.polygon(
      [
        [1, 5],
        [7, 8],
        [14, 3],
        [11, 10],
        [7, 13],
      ],
      p.cream
    );
    c.line(7, 8, 7, 13, p.coral);
    c.line(3, 8, 2, 3, p.red);
  } else if (i === 8) {
    c.box(4, 5, 8, 9, p.blue);
    c.box(5, 3, 6, 3, p.oat);
    c.box(6, 2, 4, 2, p.clay);
    c.box(5, 7, 6, 5, p.coral);
    c.dot(6, 8, p.white);
  } else if (i === 9) {
    c.box(4, 3, 8, 10, p.cream);
    c.box(3, 2, 10, 2, p.gold);
    c.box(3, 12, 10, 2, p.honey);
    c.box(6, 6, 4, 1, p.plum);
    c.box(6, 8, 3, 1, p.plum);
  } else if (i === 10) {
    c.line(3, 13, 11, 4, p.clay);
    c.line(3, 12, 11, 3, p.gold);
    c.polygon(
      [
        [9, 4],
        [14, 1],
        [12, 6],
        [8, 8],
      ],
      p.red
    );
  } else if (i === 11) {
    for (let j = 0; j < 6; j++) {
      const a = (j * Math.PI) / 3;
      c.oval(8 + Math.round(Math.cos(a) * 4), 8 + Math.round(Math.sin(a) * 4), 2, 2, p.coral);
    }
    c.oval(8, 8, 2, 2, p.gold);
  } else if (i === 12) {
    c.polygon(
      [
        [1, 4],
        [5, 7],
        [8, 2],
        [11, 7],
        [14, 4],
        [13, 12],
        [2, 12],
      ],
      p.gold
    );
    c.box(2, 11, 12, 2, p.honey);
    c.box(7, 8, 3, 2, p.red);
  } else if (i === 13) {
    c.box(3, 7, 10, 7, p.honey);
    rect(c, 5, 2, 6, 7, p.slate, p.light);
    c.dot(8, 10, ink);
    c.dot(8, 11, ink);
  } else if (i === 14) {
    c.box(3, 2, 2, 12, p.steel);
    c.polygon(
      [
        [4, 2],
        [13, 3],
        [11, 6],
        [13, 9],
        [4, 8],
      ],
      p.red
    );
    c.box(6, 4, 3, 2, p.gold);
  } else {
    c.polygon(
      [
        [2, 11],
        [7, 2],
        [13, 11],
        [7, 9],
      ],
      p.cream
    );
    c.line(7, 3, 7, 8, p.red);
  }
  return c.outline();
}
export function ui(w) {
  const p = w.p,
    ecos = w.id === 'ecos-de-sumire';
  const names =
    'vida meia_vida dano moeda chave bomba jade tsuru pocao pergaminho pincel sakura coroa cadeado bandeira seta'.split(
      ' '
    );
  const pics = names.map((n, i) => glyph(i, p));
  w.sheet(
    'ui/icones',
    pics.map((g, i) => still(names[i], g)),
    8
  );
  const edge = ecos ? p.pink : p.copper,
    back = ecos ? p.plum : p.storm;
  function tab(c, x, y, b, h) {
    panel(c, x, y, b, h, back, edge, p.gold);
  }
  const hud = new Pix(320, ecos ? 58 : 36);
  tab(hud, 2, 2, 100, 26);
  for (let i = 0; i < 5; i++) hud.stamp(pics[i < 3 ? 0 : i === 3 ? 1 : 2], 9 + i * 18, 7);
  const slot = new Pix(24, 24);
  tab(slot, 0, 0, 24, 24);
  w.image('ui/slot', slot);
  if (ecos) {
    for (let i = 0; i < 3; i++) {
      hud.stamp(slot, 3 + i * 26, 31);
      hud.stamp(pics[[10, 7, 8][i]], 7 + i * 26, 35);
    }
    const m = new Pix(64, 56);
    tab(m, 0, 0, 64, 56);
    m.box(5, 5, 54, 46, p.night);
    for (const [x, y, r] of [
      [16, 15, 8],
      [39, 20, 10],
      [27, 39, 6],
      [50, 41, 4],
    ]) {
      m.oval(x, y, r, r - 2, p.cream);
      m.oval(x - 1, y - 1, r - 2, r - 4, p.fern);
      m.dot(x - 1, y, p.gold);
    }
    for (let i = 0; i < 11; i++) m.box(13 + i * 3, 14 + Math.floor(i / 4) * 2, 2, 1, p.gold);
    m.polygon(
      [
        [40, 15],
        [43, 23],
        [40, 21],
        [36, 23],
      ],
      p.red
    );
    w.image('ui/minimapa', m);
    hud.stamp(m, 254, 1);
    const base = new Pix(304, 64);
    tab(base, 0, 0, 304, 64);
    base.box(5, 5, 294, 54, p.cream);
    base.box(9, 8, 48, 48, p.coral);
    for (let i = 0; i < 4; i++) {
      base.box(290 - i, 55 - i, 2 * i + 1, 1, p.red);
      base.box(66, 23 + i, 46, 1, p.sand);
    }
    w.image('ui/dialogo', base);
    const example = new Pix(304, 64);
    example.stamp(base);
    example.stamp(w.get('retratos', 'orihime_neutro'), 9, 8);
    text(example, 'Orihime', 66, 12, p.brick);
    text(example, 'O rio esqueceu o azul.', 66, 32, ink);
    text(example, 'Traga a tinta do templo.', 66, 44, ink);
    w.image('ui/dialogo_exemplo', example);
  } else {
    tab(hud, 197, 2, 121, 26);
    for (let i = 0; i < 3; i++) {
      hud.stamp(pics[[3, 5, 4][i]], 201 + 38 * i, 7);
      text(hud, ['08', '02', '01'][i], 221 + 38 * i, 12, p.cream);
    }
    for (let j = 0; j < 2; j++) {
      const c = new Pix(320, 180);
      tab(c, 47, 16, 226, 148);
      c.box(55, 23, 210, 134, p.night);
      for (let s of [0, 1]) {
        const x = s ? 243 : 60;
        c.box(x, 24, 16, 62, p.wine);
        c.polygon(
          [
            [x, 86],
            [x + 8, 98],
            [x + 15, 86],
          ],
          p.wine
        );
        c.stamp(pics[12], x, 33);
      }
      c.stamp(pics[j ? 12 : 14], 144, 25, 2);
      text(c, j ? 'Fase concluída' : 'Pausa', 160, 61, p.gold, 2, true);
      if (j) {
        for (let i = 0; i < 3; i++) {
          const x = 114 + 37 * i;
          c.stamp(pics[[3, 4, 14][i]], x, 90);
          text(c, ['08', '01', '03'][i], x + 2, 110, p.cream);
        }
      } else text(c, 'Pátio da fornalha', 160, 97, p.light, 1, true);
      rect(c, 102, 124, 116, 21, p.red, p.wine);
      text(c, j ? 'Próxima fase' : 'Continuar', 160, 131, p.cream, 1, true);
      w.image(j ? 'ui/fim_de_fase' : 'ui/pausa', c);
    }
  }
  w.image('ui/hud', hud);
  json(w.dir, 'mundo/ui/layout', {
    width: 320,
    height: 180,
    hearts: { x: 9, y: 7, count: 5, spacing: 18 },
    icons: 'assets/mundo/ui/icones.atlas.json',
    ...(ecos
      ? { portrait: [9, 8, 48, 48], dialogueText: [66, 29, 213, 23], map: [254, 1, 64, 56], slots: [3, 31, 26] }
      : { action: [102, 124, 116, 21], counters: [201, 7, 38] }),
  });
}
function block(i, p) {
  const c = new Pix(16, 16);
  if (i <= 2) {
    c.box(0, 1, 16, 5, p.umber);
    c.box(0, 1, 16, 1, p.gold);
    c.box(0, 2, 16, 2, p.copper);
    c.box(6, 3, 2, 2, p.slate);
    if (i !== 1) {
      const x = i === 0 ? 2 : 13;
      c.box(x - 1, 5, 3, 9, p.slate);
      c.line(x, 12, i === 0 ? 9 : 6, 5, p.honey);
    }
  } else if (i === 3 || i === 4) {
    for (let x of [2, 11]) {
      c.box(x, 0, 3, 16, p.umber);
      c.box(x, 0, 1, 16, p.sand);
    }
    for (let y of [2, 10]) {
      c.box(4, y, 8, 3, p.clay);
      c.box(4, y, 8, 1, p.oat);
    }
    if (i === 4) {
      c.box(0, 0, 16, 2, p.gold);
      c.box(0, 2, 16, 1, p.umber);
    }
  } else if (i === 5 || i === 6) {
    for (let x of [0, 8]) {
      c.polygon(
        [
          [x, 15],
          [x + 4, 2],
          [x + 7, 15],
        ],
        p.slate
      );
      c.polygon(
        [
          [x + 1, 14],
          [x + 4, 2],
          [x + 4, 14],
        ],
        i === 5 ? p.light : p.orange
      );
      c.dot(x + 4, 2, p.cream);
    }
    c.box(0, 14, 16, 2, p.night);
  } else if (i === 7) {
    for (let j = 0; j < 2; j++) {
      c.oval(7, j * 8 + 4, 3, 4, p.steel);
      c.oval(7, j * 8 + 4, 1, 2, 0);
      c.box(7, j * 8, 1, 2, p.honey);
    }
  } else if (i === 8 || i === 9) {
    rect(c, 1, 0, 14, 16, p.umber);
    for (let x of [3, 7, 11]) c.box(x, 1, 2, 14, p.clay);
    if (i === 8) rect(c, 4, 4, 8, 9, p.gold);
    else c.box(1, 1, 14, 14, p.night);
  } else if (i === 10) {
    c.box(4, 0, 8, 16, p.steel);
    c.box(5, 0, 2, 16, p.light);
    c.box(9, 0, 3, 16, p.slate);
  } else if (i === 11) {
    c.box(0, 11, 16, 5, p.wine);
    for (let x = 0; x < 16; x += 4) {
      c.oval(x, 11, 3, 2, p.orange);
      c.dot(x, 10, p.gold);
    }
  } else if (i === 12) {
    c.box(3, 5, 10, 11, p.slate);
    c.oval(8, 5, 5, 4, p.light);
    rect(c, 5, 4, 6, 12, p.gold);
    c.box(8, 5, 1, 10, p.umber);
  } else if (i === 13) {
    rect(c, 2, 1, 12, 14, p.navy);
    c.box(4, 2, 3, 11, p.aqua);
    c.box(3, 8, 10, 1, p.light);
  } else if (i === 14) {
    c.box(0, 1, 16, 15, p.sand);
    c.box(0, 2, 16, 2, p.clay);
    c.box(0, 11, 16, 5, p.umber);
    c.box(0, 12, 16, 1, p.oat);
  } else {
    c.box(0, 2, 16, 14, p.slate);
    c.box(0, 2, 16, 3, p.light);
    c.box(0, 12, 16, 4, p.storm);
    c.dot(5, 7, p.steel);
  }
  return c;
}
export function modules(w) {
  const side = w.id === 'coroa-de-ferrugem',
    items =
      'plataforma_inicio plataforma plataforma_fim escada escada_topo espinhos braseiro corrente porta fechadura_aberta coluna lava janela janela_azul rodape degrau'.split(
        ' '
      );
  const selected = side ? items : items.slice(8);
  const c = w.sheet(
    'modulos',
    selected.map((id, j) =>
      still(id, block(items.indexOf(id), w.p), {
        collision:
          side && j < 3
            ? 'oneWay'
            : id.startsWith('escada')
              ? 'ladder'
              : id === 'espinhos' || id === 'lava'
                ? 'hazard'
                : 'none',
      })
    ),
    8
  );
  const last = w.tilesets.at(-1);
  w.tilesets.push({
    id: 'modulos',
    name: 'Módulos',
    image: 'assets/mundo/modulos.png',
    imageWidth: c.w,
    imageHeight: c.h,
    columns: 8,
    tileWidth: 16,
    tileHeight: 16,
    spacing: 0,
    margin: 0,
    firstGid: last.firstGid + last.tileCount,
    tileCount: selected.length,
  });
}
