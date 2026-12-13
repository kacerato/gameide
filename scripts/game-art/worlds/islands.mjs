import { Pix, paper as p, ink, rect, orb, still, clip, sparkle } from './kit.mjs';

function boss(id, phase, state, t) {
  const c = new Pix(80, 80),
    a = state === 'ataque',
    warn = state === 'aviso',
    death = state === 'morte';
  const float = [0, 1, 2, 2, 1, 0, -1, -1][t],
    f = a ? [0, 2, 6, 9, 7, 4, 2, 0][t] : warn ? -Math.floor(t / 2) : float;
  const y = 30 + f,
    plume = phase === 2 ? p.gold : p.cream,
    robe = phase === 2 ? p.plum : p.red;
  if (death && t >= 3) {
    for (let j = 0; j < 30; j++) {
      const angle = j * 0.69,
        dist = (t - 2) * 6 + (j % 7),
        x = 39 + Math.round(Math.cos(angle) * dist),
        b = 39 + Math.round(Math.sin(angle) * dist);
      c.polygon(
        [
          [x, b],
          [x + 3, b - 3],
          [x + 5, b + 2],
        ],
        j % 2 ? p.gold : p.cream
      );
    }
    return c;
  }
  if (!id) {
    for (let s of [-1, 1]) {
      for (let j = 0; j < 6; j++) {
        let u = 6 + j * 4,
          tip = warn ? 7 + j * 4 : a ? 1 + j * 6 : 5 + j * 5 + float;
        let v = y + tip - 21 + Math.round(f * 0.6);
        c.polygon(
          [
            [40 + s * 6, y + 10],
            [40 + s * (u + 6), v],
            [40 + s * (u + 8), v + 13],
            [40 + s * 15, y + 24],
          ],
          j % 2 ? p.coral : p.red
        );
        c.polygon(
          [
            [40 + s * 8, y + 13],
            [40 + s * (u + 6), v],
            [40 + s * (u + 5), v + 9],
          ],
          plume
        );
        c.line(40 + s * 6, y + 17, 40 + s * (u + 6), v, p.plum);
      }
    }
    c.polygon(
      [
        [24, y + 25],
        [40, y - 6],
        [56, y + 25],
        [40, y + 34],
      ],
      robe
    );
    c.polygon(
      [
        [32, y + 17],
        [40, y + 7],
        [48, y + 17],
        [40, y + 28],
      ],
      plume
    );
    for (let s of [-1, 1]) {
      c.polygon(
        [
          [40 + s * 2, y - 6],
          [40 + s * 16, y - 22],
          [40 + s * 14, y + 2],
        ],
        p.cream
      );
      c.polygon(
        [
          [40 + s * 5, y - 6],
          [40 + s * 14, y - 16],
          [40 + s * 10, y + 1],
        ],
        p.red
      );
    }
    c.polygon(
      [
        [22, y - 3],
        [31, y - 11],
        [48, y - 11],
        [58, y - 3],
        [55, y + 6],
        [40, y + 17],
        [25, y + 6],
      ],
      p.white
    );
    for (let s of [-1, 1]) {
      c.line(40 + s * 4, y + 5, 40 + s * 13, y - 2, p.plum);
      c.line(40 + s * 5, y + 6, 40 + s * 13, y - 1, p.plum);
      c.box(39 + s * 8, y + 2, 3, 2, warn ? p.red : p.gold);
      c.line(40 + s * 12, y + 5, 40 + s * 7, y + 9, p.red);
      c.line(40 + s * 16, y + 2, 40 + s * 19, y + 15, p.gold);
      c.oval(40 + s * 19, y + 18, 3, 4, robe);
    }
    orb(c, 40, y - 6, 5, robe, p.cream, p.gold);
    c.polygon(
      [
        [37, y + 8],
        [43, y + 8],
        [40, y + 12],
      ],
      p.plum
    );
  } else {
    for (let s of [-1, 1])
      for (let j = 0; j < 3; j++) {
        const x = 40 + s * (18 + j * 6),
          h = y - 14 + j * 6;
        c.box(x - 3, h, 7, 38, p.pine);
        c.box(x - 2, h, 3, 38, p.grass);
        for (let i = 1; i < 4; i++) c.box(x - 4, h + i * 8, 9, 2, p.fern);
        c.polygon(
          [
            [x, h + 4],
            [x + s * 8, h - 5],
            [x + s * 5, h - 7],
          ],
          p.lime
        );
      }
    c.polygon(
      [
        [17, y + 30],
        [26, y + 2],
        [54, y + 2],
        [63, y + 30],
        [40, y + 34],
      ],
      p.night
    );
    for (let j = 0; j < 5; j++) {
      const x = 22 + j * 8;
      c.box(x, y + 9, 6, 20, p.fern);
      c.box(x + 1, y + 10, 3, 17, p.teal);
      c.box(x + 1, y + 22, 5, 2, p.pine);
    }
    for (let s of [-1, 1]) {
      const x = 40 + s * 23,
        v = y + 12 + (a ? f : 0);
      c.oval(x, v, 10, 11, p.pine);
      c.oval(x - 2, v - 2, 7, 8, p.fern);
      for (let i = 0; i < 3; i++) rect(c, x - 7 + i * 5, v, 5, 9, p.lime, p.pine);
    }
    c.oval(40, y, 16, 15, p.slate);
    c.oval(40, y, 14, 13, p.night);
    c.polygon(
      [
        [15, y - 7],
        [40, y - 22],
        [65, y - 7],
        [56, y - 4],
        [23, y - 4],
      ],
      p.fern
    );
    for (let j = -3; j < 4; j++) c.line(40, y - 21, 40 + 7 * j, y - 7, p.lime);
    c.box(15, y - 7, 50, 3, p.gold);
    for (let s of [-1, 1]) orb(c, 40 + s * 7, y + 2, 4, warn ? p.coral : p.teal, p.cream, p.fern);
    c.polygon(
      [
        [35, y + 6],
        [45, y + 6],
        [40, y + 14],
      ],
      p.gold
    );
    orb(c, 40, y + 21, 7, plume, p.white, p.copper);
  }
  if (warn || a) {
    const rad = a ? 10 + t * 3 : 35 - t * 2;
    for (let j = 0; j < 16; j++) {
      const angle = (j * Math.PI) / 8 + t * 0.1,
        x = 40 + Math.round(Math.cos(angle) * rad),
        v = 40 + Math.round(Math.sin(angle) * rad);
      if (j % 2) c.oval(x, v, 1, 1, p.gold);
      else sparkle(c, x, v, a ? 3 : 2, plume);
    }
    if (warn) {
      rect(c, 36, 1, 9, 15, p.red);
      c.box(39, 3, 3, 6, p.white);
      c.box(39, 11, 3, 2, p.white);
    } else
      for (const x of phase === 1 ? [40] : [18, 40, 62]) {
        const v = y + 25 + t * 2;
        c.polygon(
          [
            [x - 5, v - 6],
            [x, v + 6],
            [x + 5, v - 6],
            [x, v - 1],
          ],
          id ? p.teal : p.coral
        );
        c.line(x, v - 2, x, v + 5, p.cream);
      }
  }
  if (death) for (let n = 0; n < 12; n++) sparkle(c, 20 + n * 3, 20 + ((n * 13 + t) % 32), 3, p.cream);
  return c.outline();
}
function scenery(i) {
  const c = new Pix(48, 48);
  if (i === 0 || i === 1) {
    const leaves = i ? p.red : p.coral;
    c.polygon(
      [
        [18, 45],
        [22, 28],
        [21, 13],
        [27, 13],
        [26, 34],
        [32, 45],
      ],
      p.plum
    );
    for (let j = 0; j < 9; j++) {
      let x = 8 + ((j * 9) % 32),
        y = 7 + ((j * 13) % 20);
      c.line(24, 30, x, y, p.plum);
      c.oval(x, y, 7, 6, p.pink);
      c.oval(x - 1, y - 2, 6, 4, leaves);
      c.box(x - 3, y - 4, 4, 1, p.cream);
      c.dot(x + 3, y - 2, p.gold);
    }
  } else if (i === 2) {
    for (let j = 0; j < 4; j++) {
      let x = 9 + j * 9,
        y = 3 + ((j * 7) % 10);
      rect(c, x - 2, y, 6, 46 - y, p.fern, p.pine);
      c.box(x, y + 2, 1, 43 - y, p.lime);
      for (let k = y + 4; k < 40; k += 10) {
        c.box(x - 2, k, 6, 2, p.pine);
        const z = k % 3 === 1 ? -1 : 1;
        c.polygon(
          [
            [x, k],
            [x + z * 9, k - 7],
            [x + z * 6, k - 1],
          ],
          p.grass
        );
        c.line(x, k, x + z * 9, k - 7, p.lime);
      }
    }
  } else if (i === 3) {
    for (let x of [10, 33]) {
      rect(c, x, 8, 6, 37, p.red, p.plum);
      c.box(x + 1, 11, 2, 27, p.coral);
      c.box(x, 37, 6, 8, p.night);
    }
    rect(c, 5, 17, 39, 4, p.red, p.plum);
    rect(c, 3, 8, 43, 6, p.red, p.plum);
    c.polygon(
      [
        [1, 3],
        [13, 6],
        [35, 6],
        [46, 3],
        [43, 9],
        [5, 9],
      ],
      p.night
    );
    rect(c, 20, 10, 9, 11, p.gold, p.plum);
  } else if (i === 4 || i === 5) {
    const green = i === 5;
    rect(c, 6, 23, 36, 22, p.oat, p.plum);
    for (let x = 8; x < 42; x += 6) c.box(x, 23, 2, 21, p.copper);
    rect(c, 18, 28, 12, 17, p.plum);
    c.box(20, 30, 8, 6, p.gold);
    for (let j = 0; j < 2; j++) {
      const x = j * 4,
        y = 23 - j * 9;
      c.polygon(
        [
          [2 + x, y],
          [19, y - 10],
          [29, y - 10],
          [45 - x, y],
          [42 - x, y + 3],
          [5 + x, y + 3],
        ],
        green ? p.pine : p.plum
      );
      c.box(5 + x, y, 38 - 2 * x, 2, green ? p.fern : p.coral);
      c.box(4 + x, y - 1, 40 - 2 * x, 1, p.gold);
    }
    for (let x = 10; x < 41; x += 6) {
      c.box(x, 21, 1, 2, p.gold);
      c.box(x, 14, 1, 3, p.coral);
    }
    for (let x of [9, 31]) {
      c.box(x, 30, 7, 9, p.plum);
      c.box(x + 1, 31, 5, 7, p.cream);
      c.box(x + 3, 31, 1, 7, p.copper);
      c.box(x + 1, 34, 5, 1, p.copper);
    }
    c.box(24, 31, 1, 6, p.plum);
    c.box(20, 33, 8, 1, p.plum);
    c.dot(26, 39, p.gold);
    c.box(17, 43, 14, 2, p.copper);
    c.box(23, 1, 2, 7, p.gold);
    c.oval(10, 28, 3, 5, p.red);
    c.oval(37, 28, 3, 5, p.red);
  } else if (i === 6) {
    rect(c, 18, 35, 13, 9, p.storm);
    rect(c, 21, 18, 7, 20, p.slate);
    rect(c, 16, 14, 17, 14, p.gold, p.storm);
    c.box(20, 16, 3, 10, p.cream);
    c.polygon(
      [
        [12, 14],
        [24, 5],
        [36, 14],
      ],
      p.pine
    );
    c.box(11, 14, 26, 2, p.fern);
  } else {
    for (let j = 0; j < 5; j++) {
      let x = 7 + j * 8;
      c.oval(x, 38 - (j % 2) * 4, 6, 3, p.fern);
      c.polygon(
        [
          [x - 4, 36],
          [x, 26 + (j % 3)],
          [x + 4, 36],
        ],
        j % 2 ? p.coral : p.cream
      );
      c.box(x - 1, 33, 3, 2, p.gold);
    }
  }
  return c.outline();
}
export function islands(w) {
  for (let j of [0, 1]) {
    const rows = [];
    for (let phase of [1, 2])
      for (const [i, state] of ['espera', 'aviso', 'ataque', 'recuperacao'].entries()) {
        rows.push(
          clip(
            'fase_' + phase + '_' + state,
            8,
            [6, 8, 13, 9][i],
            (t) => boss(j, phase, state, t),
            i ? 'once' : 'loop',
            { phase, telegraph: i === 1, contact: i === 2 ? [2, 3, 4, 5] : [] }
          )
        );
      }
    rows.push(clip('morte', 8, 9, (t) => boss(j, 2, 'morte', t), 'once'));
    w.sheet('chefes/' + ['kitsune_das_dobras', 'guardiao_de_jade'][j], rows);
  }
  w.sheet(
    'paisagem',
    'cerejeira bordo bambuzal torii casa_papel casa_bambu lanterna lotus'
      .split(' ')
      .map((id, i) => still(id, scenery(i))),
    4
  );
  w.sheet(
    'efeitos',
    ['golpe', 'impacto', 'restaurar_cor', 'aviso', 'petalas', 'pincel'].map((id, i) =>
      clip(
        id,
        8,
        12,
        (t) => {
          const c = new Pix(32, 32),
            r = t + 4,
            a = t * 0.7;
          if (i === 0 || i === 5) {
            for (let j = 0; j < 26; j++) {
              const angle = a - j * 0.08,
                rad = 12 - Math.floor(j / 8);
              c.oval(
                Math.round(16 + Math.cos(angle) * rad),
                Math.round(16 + Math.sin(angle) * rad),
                1,
                1,
                j < 10 ? p.cream : i ? p.plum : p.coral
              );
            }
          } else
            for (let j = 0; j < 9; j++) {
              const angle = j * 0.698 + a / 3,
                dist = i === 3 ? 14 - t : r;
              const x = Math.round(16 + Math.cos(angle) * dist),
                y = Math.round(16 + Math.sin(angle) * dist);
              const col = [p.red, p.teal, p.gold, p.blue, p.coral, p.lime, p.pink, p.cream, p.plum][j];
              if (i === 1)
                c.line(
                  x,
                  y,
                  16 + Math.round(Math.cos(angle) * t),
                  16 + Math.round(Math.sin(angle) * t),
                  j % 2 ? p.gold : p.white
                );
              if (i === 2) sparkle(c, x, y, 1 + (j % 3), col);
              if (i === 3) c.oval(x, y, 1, 1, p.red);
              if (i === 4)
                c.polygon(
                  [
                    [x - 2, y],
                    [x, y - 3],
                    [x + 2, y],
                    [x, y + 2],
                  ],
                  j % 2 ? p.pink : p.coral
                );
            }
          return c;
        },
        'once'
      )
    )
  );
}
