// Nomes de busca usados pelos carregadores LÖVE, Solar2D e MonoGame dos exemplos.
import { Pix, v as p, clip, still, dirs, seq, rect, orb, sparkle, json } from './kit.mjs';
import { islanders } from './people.mjs';
import { crops } from './orchards.mjs';
import { masks } from './terrain.mjs';

function fit(src, width, height) {
  const c = new Pix(width, height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      c.dot(x, y, src.sample(Math.floor(((x + 0.5) * src.w) / width), Math.floor(((y + 0.5) * src.h) / height)));
  return c;
}
function profile(w, id, rows, columns) {
  w.sheet('jogo/' + id, rows, columns, { runtime: true });
}
function extra(id) {
  const c = new Pix(16, 16);
  if (id === 'seiva') {
    c.polygon(
      [
        [3, 10],
        [7, 2],
        [12, 10],
        [10, 13],
        [6, 14],
      ],
      p.honey
    );
    c.box(6, 7, 1, 4, p.cream);
  }
  if (id === 'amora')
    for (const [x, y] of [
      [6, 6],
      [10, 6],
      [7, 10],
    ]) {
      orb(c, x, y, 3, p.plum, p.pink, p.night);
      c.box(x - 1, y - 4, 3, 2, p.fern);
    }
  if (id === 'cogumelo') {
    c.box(6, 7, 4, 7, p.oat);
    c.oval(7, 6, 6, 4, p.red);
    c.box(4, 4, 3, 2, p.cream);
    c.box(10, 6, 2, 2, p.cream);
  }
  if (id === 'concha') {
    for (let i = -2; i <= 2; i++) {
      c.line(8, 12, 7 + 3 * i, 3 + Math.abs(i), p.coral);
      c.line(7, 12, 8 + 3 * i, 4 + Math.abs(i), p.oat);
    }
    c.box(5, 12, 6, 2, p.sand);
  }
  if (id === 'coral')
    for (let j = 0; j < 3; j++) {
      const x = j * 4 + 3;
      c.box(x, 3 + Math.abs(j - 1) * 2, 2, 8, p.red);
      c.box(x - 1, j + 4, 2, 4, p.coral);
      c.line(x, 10, 7, 13, p.coral);
    }
  if (id === 'cha_ervas') {
    c.oval(10, 9, 4, 3, p.ice);
    c.oval(10, 9, 2, 2, 0);
    c.box(2, 6, 9, 7, p.oat);
    c.oval(6, 6, 4, 1, p.fern);
    c.line(6, 6, 10, 2, p.grass);
    c.box(8, 2, 3, 2, p.lime);
  }
  if (id === 'bolo_cenoura' || id === 'torta_maca') {
    const cake = id === 'bolo_cenoura';
    c.box(2, 6, 12, 7, p.clay);
    c.box(2, 8, 12, 2, cake ? p.oat : p.wine);
    c.oval(7, 6, 6, 3, cake ? p.white : p.honey);
    if (cake) {
      c.box(6, 4, 5, 2, p.honey);
      c.dot(11, 3, p.fern);
    } else for (let x of [4, 7, 10]) c.line(x, 5, x + 1, 7, p.oat);
  }
  if (id.startsWith('adubo')) {
    c.oval(7, 10, 6, 4, p.sand);
    c.box(5, 3, 6, 4, p.oat);
    c.box(4, 5, 8, 2, p.umber);
    c.box(6, 8, 4, 5, id === 'adubo' ? p.fern : p.plum);
    c.dot(7, 9, p.white);
  }
  if (id === 'tocha') {
    c.box(6, 8, 3, 6, p.umber);
    c.oval(7, 6, 4, 4, p.red);
    c.oval(7, 6, 2, 3, p.gold);
    c.box(7, 2, 2, 4, p.honey);
  }
  return c.outline();
}
function vale(w) {
  for (const name of ['bento', 'iara', 'tome', 'bia', 'lume', 'nilo']) {
    const key = 'moradores/' + name;
    profile(
      w,
      'npc_' + name,
      dirs.flatMap((dir) =>
        ['parado', 'andar', 'falar'].map((action, i) =>
          clip((i === 0 ? 'parada' : action) + '_' + dir, 6, [4, 10, 7][i], (t) => w.get(key, action + '_' + dir, t))
        )
      ),
      6
    );
  }
  const rows = [];
  for (const name of crops)
    for (const [i, s] of ['semente', 'muda', 'folhas', 'flor', 'madura'].entries())
      rows.push(still(name + '_' + i, w.get('cultivos', name + '_' + s)));
  for (const s of ['murcha', 'morta']) rows.push(still(s, w.get('cultivos', 'nabo_' + s)));
  profile(w, 'plantas', rows, 4);
  profile(
    w,
    'solo',
    ['arado_seco', 'arado_molhado'].flatMap((n) =>
      seq(16, (i) => still(n + '_' + i, w.get('terrenos/' + n, 'mascara_' + masks[i])))
    ),
    8
  );
  const items =
    'enxada regador machado picareta foice vara madeira pedra fibra carvao minerio_cobre minerio_ferro barra_cobre barra_ferro cristal seiva maca amora cogumelo concha coral flor_silvestre torta_maca cha_ervas pao_milho geleia_morango sopa_abobora bolo_cenoura cerca espantalho aspersor bau adubo adubo_bom caminho_pedra tocha'.split(
      ' '
    );
  items.push(
    ...crops.flatMap((id) => [id, 'semente_' + id]),
    ...'sardinha tilapia robalo linguado carpa bagre peixe_lua enguia_cega'.split(' ')
  );
  const names = {
    flor_silvestre: 'buque',
    pao_milho: 'pao',
    geleia_morango: 'geleia',
    sopa_abobora: 'sopa',
    tilapia: 'lambari',
    robalo: 'atum',
    linguado: 'baiacu',
    carpa: 'dourado',
    bagre: 'bagre_luminoso',
    peixe_lua: 'truta',
    enguia_cega: 'peixe_ametista',
  };
  profile(
    w,
    'itens',
    items.map((id, i) => {
      const key = i < 6 ? id + '_1' : (names[id] ?? id);
      const c =
        id === 'caminho_pedra'
          ? w.get('terrenos/caminho_de_pedra', 'mascara_255')
          : (w.images.get('itens').lookup.get(key)?.[0] ?? extra(id));
      return still(id, c);
    }),
    8
  );
}
function ecos(w) {
  const roles = [
    'sumire',
    'anciao',
    'lojista',
    'carteiro',
    'menina',
    'pescador',
    'tecela',
    'guarda',
    'monge',
    'ferreira',
    'poeta',
  ];
  const rows = dirs.flatMap((dir) =>
    ['parada', 'andar', 'golpe', 'esquiva', 'dano', 'usar', 'morte'].map((id, i) => {
      const key = (i === 0 || i === 5 ? 'parado' : id) + '_' + dir;
      return clip(
        id + '_' + dir,
        6,
        [4, 10, 14, 14, 12, 10, 8][i],
        (t) => {
          const c = fit(w.get('mensageira', key, t), 16, 16);
          if (i === 5) sparkle(c, 12, 9 - t, 1 + (t % 3), w.p.gold);
          return c;
        },
        i < 2 ? 'loop' : 'once'
      );
    })
  );
  profile(w, 'sumire', rows, 6);
  profile(
    w,
    'npcs',
    islanders
      .slice(1)
      .flatMap(([id], i) =>
        dirs.map((dir) =>
          clip(roles[i + 1] + '_' + dir, 6, 5, (t) => fit(w.get('moradores/' + id, 'parado_' + dir, t), 16, 16))
        )
      ),
    6
  );
  profile(
    w,
    'retratos',
    islanders.flatMap(([id], i) =>
      ['neutro', 'feliz', 'triste'].map((s) => still(roles[i] + '_' + s, w.get('retratos', id + '_' + s)))
    ),
    3
  );
  const atlas = ['vida', 'meia_vida', 'dano', 'moeda', 'jade', null, 'seta', null, 'pincel'];
  profile(
    w,
    'ui',
    'coracao_cheio coracao_meio coracao_vazio moeda fragmento pausa seta vento pincel mochila balao exclamacao cursor'
      .split(' ')
      .map((id, i) => {
        if (atlas[i]) return still(id, w.get('ui/icones', atlas[i]));
        const c = new Pix(16, 16),
          p = w.p;
        if (i === 5) {
          c.box(3, 2, 4, 12, p.cream);
          c.box(9, 2, 4, 12, p.cream);
        }
        if (i === 7)
          for (const y of [5, 10])
            c.path(
              [
                [2, y],
                [12, y],
                [13, y - 2],
                [10, y - 3],
                [9, y - 2],
              ],
              p.teal
            );
        if (i === 9) {
          rect(c, 3, 4, 10, 10, p.copper);
          c.box(5, 2, 6, 2, p.umber);
          rect(c, 4, 7, 8, 6, p.sand);
          c.box(7, 8, 2, 2, p.gold);
        }
        if (i === 10) {
          c.box(1, 2, 14, 10, p.cream);
          c.polygon(
            [
              [4, 11],
              [4, 14],
              [8, 11],
            ],
            p.cream
          );
          for (let x of [4, 7, 10]) c.dot(x, 7, p.plum);
        }
        if (i === 11) {
          c.box(6, 1, 4, 9, p.gold);
          c.box(6, 12, 4, 3, p.red);
        }
        if (i === 12)
          c.polygon(
            [
              [3, 2],
              [13, 8],
              [3, 14],
            ],
            p.cream
          );
        return still(id, c.outline());
      }),
    13
  );
}
function coroa(w) {
  const sprites = {};
  const add = (id, key, ox, oy, states) => {
    const sheet = w.images.get(key),
      spec = w.entries.find((e) => e.key === key),
      anims = {};
    for (const [name, [source, frames, fps, loop = true]] of Object.entries(states)) {
      const anim = sheet.animations.find((c) => c.name === source);
      anims[name] = { frames: frames.map((t) => anim.frames[t]), fps, loop };
    }
    sprites[id] = { image: spec.path.slice(7), w: spec.width, h: spec.height, ox, oy, anims };
  };
  const all = seq(8, (i) => i),
    king = w.images.get('rei');
  w.sheet(
    'jogo/rei',
    king.animations.map((a) => clip(a.name, 8, a.fps, (t) => fit(w.get('rei', a.name, t), 32, 32), a.mode)),
    8,
    { runtime: true, framePrefix: 'rei' }
  );
  add('rei', 'jogo/rei', 14, 30, {
    idle: ['parado', all, 6],
    run: ['correr', all, 14],
    jump: ['pular', [5], 1],
    fall: ['cair', [2], 1],
    land: ['aterrissar', [3], 1],
    attack: ['martelo', [0, 2, 4, 6], 20, false],
    hurt: ['dano', [1, 3], 12],
    dead: ['morte', [1, 3, 5, 7], 6, false],
    carry_idle: ['carregar_bomba', [0, 4], 4],
    carry_run: ['carregar_bomba', all, 14],
    throw: ['arremessar_bomba', [2, 6], 12, false],
    climb: ['escalada', all, 11],
  });
  for (const [id, wid, hgt] of [
    ['bomba', 16, 16],
    ['bandeira', 16, 32],
    ['explosao', 48, 48],
  ]) {
    const source = id === 'bandeira' ? 'checkpoint' : id;
    profile(w, id, [clip(id, 8, 12, (t) => fit(w.get('mecanismos', source, t), wid, hgt))], 8);
  }
  add('bomba', 'jogo/bomba', 8, 10, { idle: ['bomba', [0], 1], lit: ['bomba', all, 10], fast: ['bomba', all, 16] });
  add('bandeira', 'jogo/bandeira', 4, 31, { baixa: ['bandeira', [0], 1], alta: ['bandeira', all, 10] });
  add('explosao', 'jogo/explosao', 24, 24, { boom: ['explosao', all, 16, false] });
  json(w.dir, 'sprites', sprites);
}
export function profiles(w) {
  if (w.id === 'vale-do-orvalho') vale(w);
  else if (w.id === 'ecos-de-sumire') ecos(w);
  else coroa(w);
}
