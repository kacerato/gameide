import { Pix, rng, json } from './kit.mjs';
import { maskAt, masks } from './terrain.mjs';
import { cartographer } from '../cartographer.mjs';
import { crops } from './orchards.mjs';
import { sheetPreview } from '../pixels.mjs';

// O mapa usa GIDs das folhas originais. A prancha também mostra os atores, que ficam como marcadores no editor.
function buildMap(w, id, width, height, background) {
  const random = rng(4290),
    gids = new Map(),
    layers = [],
    objects = [];
  const tilesets = w.tilesets.map((ts) => ({ ...ts }));
  const canvas = new Pix(width * 16, height * 16, background);
  const lookup = (key) => tilesets.find((ts) => ts.id === key);
  const mat = (name) => {
    const layer = {
      id: layers.length + 1,
      name,
      type: 'tile',
      visible: true,
      opacity: 1,
      collision: false,
      data: Array(width * height).fill(0),
    };
    layers.push(layer);
    return layer;
  };
  const inside = (x, y) => x >= 0 && y >= 0 && x < width && y < height;
  const paint = (name, condition, variation = 0) => {
    const ts = lookup(name);
    if (!ts) throw Error('Terreno ausente ' + name);
    const l = mat(ts.name),
      has = (x, y) => inside(x, y) && condition(x, y);
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++)
        if (has(x, y)) {
          const mask = maskAt(x, y, has);
          let n = ts.blob.indices[mask];
          if (mask === 255 && variation && random(4) < 2) n = ts.blob.fills[random(variation)];
          l.data[x + y * width] = ts.firstGid + n;
        }
  };
  function object(name, type, x, y, width, height, properties = {}) {
    objects.push({ id: objects.length + 1, name, type, x, y, width, height, properties });
  }
  const place = (key, anim, x, y, level = 'Objetos', frame = 0) => {
    if (!Number.isInteger(x) || !Number.isInteger(y)) throw Error('Posição inválida ' + key + '/' + anim);
    const cell = w.get(key, anim, frame),
      asset = w.images.get(key),
      index = asset.animations.find((k) => k.name === anim);
    if (cell.w % 16 || cell.h % 16) throw Error(key + ' não alinhado');
    let ts = lookup(key);
    if (!ts) {
      const last = tilesets.at(-1),
        { w: ww, h: hh } = asset.canvas;
      ts = {
        id: key,
        name: key.replaceAll('_', ' '),
        image: 'assets/mundo/' + key + '.png',
        imageWidth: ww,
        imageHeight: hh,
        tileWidth: 16,
        tileHeight: 16,
        columns: ww / 16,
        tileCount: (ww * hh) / 256,
        margin: 0,
        spacing: 0,
        firstGid: last.firstGid + last.tileCount,
      };
      tilesets.push(ts);
    }
    const i = index.frames[frame],
      sx = ((i * cell.w) % asset.canvas.w) / 16,
      sy = (Math.floor((i * cell.w) / asset.canvas.w) * cell.h) / 16;
    const parts = [];
    for (let j = 0; j < cell.h / 16; j++)
      for (let u = 0; u < cell.w / 16; u++) {
        if (!inside(x + u, y + j)) continue;
        let valid = false;
        for (let h = 0; h < 16 && !valid; h++)
          for (let a = 0; a < 16; a++)
            if (cell.sample(16 * u + a, 16 * j + h)) {
              valid = true;
              break;
            }
        if (valid) parts.push([(y + j) * width + x + u, ts.firstGid + sx + u + (j + sy) * ts.columns]);
      }
    if (!parts.length) return;
    let l = layers.at(-1);
    if (!l || !l.name.startsWith(level) || parts.some(([n]) => l.data[n]))
      l = mat(level + ' ' + (1 + layers.filter((r) => r.name.startsWith(level)).length));
    for (const [n, g] of parts) l.data[n] = g;
    if (index.collision && Array.isArray(index.collision) && key !== 'telhados') {
      const [dx, dy, b, h] = index.collision;
      object(anim, 'colisao', 16 * x + dx, 16 * y + dy, b, h, { asset: key });
      if (index.door)
        object(anim, 'entrada', 16 * x + index.door[0] - 7, 16 * y + index.door[1] - 4, 14, 8, {
          roof: 'telhados',
          clip: anim,
        });
    }
    if (key === 'modulos' && index.collision !== 'none')
      object(anim, index.collision, x * 16, y * 16, 16, index.collision === 'oneWay' ? 5 : 16);
  };
  const actors = [];
  function actor(key, anim, x, y, i = 0) {
    const lia = key === 'cartografa';
    const c = lia ? cartographer('regar', 'leste', i) : w.get(key, anim, i);
    object(anim, 'ator', x, y, c.w, c.h, {
      atlas: 'assets/' + (lia ? '' : 'mundo/') + key + '.atlas.json',
      clip: anim,
      frame: i,
    });
    actors.push([c, x, y]);
  }
  function finish() {
    const used = new Set(layers.flatMap((l) => l.data));
    if (id === 'castelo')
      for (let i = 0; i < 3; i++) {
        const bg = w.get('parallax/' + ['ceu', 'torres', 'muralha'][i]);
        canvas.stamp(bg, 0, 0);
        canvas.stamp(bg, 320, 0);
      }
    for (const ts of tilesets) {
      const src = w.get(ts.image.slice(13, -4));
      for (let i = 0; i < ts.tileCount; i++)
        if (used.has(ts.firstGid + i)) {
          const tile = new Pix(16, 16),
            x = (i % ts.columns) * 16,
            y = Math.floor(i / ts.columns) * 16;
          for (let v = 0; v < 16; v++) for (let u = 0; u < 16; u++) tile.dot(u, v, src.sample(x + u, y + v));
          gids.set(ts.firstGid + i, tile);
        }
    }
    for (const l of layers)
      l.data.forEach((gid, i) => {
        if (gid) canvas.stamp(gids.get(gid), (i % width) * 16, Math.floor(i / width) * 16);
      });
    for (const a of actors) canvas.stamp(...a);
    layers.push({
      id: layers.length + 1,
      type: 'object',
      name: 'Atores e colisões',
      visible: false,
      opacity: 1,
      color: '#eb5771',
      objects,
    });
    if (!used.size) throw Error('Mapa vazio ' + id);
    json(w.dir, 'mundo/mapas/' + id + '.tilemap', {
      format: 'gameide-tilemap',
      version: 1,
      width,
      height,
      tileWidth: 16,
      tileHeight: 16,
      background: '#' + background.toString(16).padStart(6, '0'),
      tilesets,
      layers,
      nextLayerId: layers.length + 1,
      nextObjectId: objects.length + 1,
      properties: { name: id, license: 'CC0-1.0' },
    });
    canvas.zoom(3).save(sheetPreview, 'mundo/' + id);
    return canvas;
  }
  const area = (name, x, y, r, b, v = 0) => paint(name, (u, j) => u >= x && j >= y && u < x + r && j < y + b, v);
  const house = (name, x, y) => {
    place('paredes', name, x, y, 'Fachadas');
    place('telhados', name, x, y, 'Telhados');
  };
  const tree = (name, x, y) => place('arvores', name, x, y, 'Árvores');
  const prop = (name, x, y) => place('objetos', name, x, y, 'Móveis');
  const rock = (name, x, y) => place('natureza', name, x, y, 'Natureza');
  const module = (name, x, y) => place('modulos', name, x, y, 'Estruturas');
  return { paint, place, actor, area, house, tree, prop, rock, module, finish, random };
}
function farm(w) {
  const { paint, place, actor, area, house, tree, prop, rock, finish, random } = buildMap(
    w,
    'fazenda',
    30,
    18,
    w.p.grass
  );
  const coast = (y) => 23 + Math.round(Math.sin(y * 0.46) * 1.6);
  paint('grama', () => true, 6);
  paint('areia', (x, y) => x >= coast(y) - 1, 5);
  paint('agua_rasa', (x, y) => x >= coast(y), 4);
  paint('agua_funda', (x, y) => x >= coast(y) + 3, 4);
  paint(
    'terra_batida',
    (x, y) => (x >= 7 && x <= 9 && y > 2) || (y >= 7 && y <= 8 && x < 22) || (x >= 16 && x <= 18 && y > 3 && y < 9),
    5
  );
  paint('caminho_de_pedra', (x, y) => (x === 8 && y >= 5 && y < 16) || (y === 8 && x >= 9 && x < 22), 4);
  area('ponte_de_madeira', 21, 7, 9, 2, 3);
  paint(
    'cerca',
    (x, y) => x >= 1 && x <= 15 && y >= 10 && y <= 16 && (x === 1 || x === 15 || y === 10 || y === 16) && x !== 8
  );
  for (const [i, x] of [2, 10].entries()) area(i ? 'arado_molhado' : 'arado_seco', x, 11, 5, 5, 4);
  for (let j = 0; j < 10; j++)
    tree(['macieira_verao', 'carvalho_verao', 'pinheiro_verao'][j % 3], j * 2, -2 + random(2));
  house('casa_lia', 5, 0);
  house('galinheiro', 14, 0);
  for (const [id, x, y] of [
    ['macieira_verao', 0, 0],
    ['macieira_verao', 2, 2],
    ['pinheiro_primavera', 11, 1],
    ['carvalho_verao', 19, 0],
    ['macieira_primavera', 0, 3],
    ['macieira_verao', 17, 11],
    ['carvalho_verao', 20, 13],
  ])
    tree(id, x, y);
  place('vila', 'poco', 11, 3);
  place('vila', 'cais', 22, 11);
  prop('caixa_envio', 9, 4);
  prop('caixa_correio', 5, 5);
  prop('espantalho', 15, 9);
  prop('bau', 18, 5);
  for (let j = 0; j < 5; j++)
    for (let i = 0; i < 10; i++) {
      const stage = ['broto', 'muda', 'folhas', 'flor', 'madura'][j];
      place('cultivos', crops[i] + '_' + stage, (i < 5 ? 2 : 5) + i, 10 + j, 'Horta');
    }
  prop('portao_aberto', 7, 9);
  prop('aspersor', 6, 14);
  for (const [a, x, y] of [
    ['margarida', 3, 5],
    ['capim', 20, 5],
    ['taboa', 22, 9],
    ['amora', 16, 15],
    ['pedra', 19, 15],
    ['malva', 0, 8],
    ['cogumelos', 12, 6],
    ['papoula', 13, 6],
    ['mirtilo', 2, 15],
    ['arbusto', 0, 15],
    ['hibisco', 20, 9],
  ])
    rock(a, x, y);
  actor('cartografa', 'regar_leste', 144, 218, 3);
  actor('animais/vaca', 'andar_oeste', 256, 118, 1);
  actor('animais/gato', 'parado_sul', 107, 85);
  actor('animais/galinha', 'comer_leste', 245, 83, 2);
  actor('animais/galinha', 'andar_sul', 270, 87, 3);
  actor('moradores/bento', 'parado_leste', 389, 191, 4);
  actor('moradores/iara', 'andar_oeste', 79, 123, 3);
  actor('clima_pesca', 'flutuador', 434, 203, 1);
  return finish();
}
function town(w) {
  const { paint, area, house, tree, place, prop, rock, actor, finish } = buildMap(w, 'vila', 32, 20, w.p.grass);
  paint('grama', () => true, 7);
  paint('calcada', (x, y) => x > 1 && x < 30 && y > 3 && y < 16, 6);
  paint(
    'paralelepipedo',
    (x, y) => (x >= 13 && x <= 18) || (y >= 8 && y <= 11) || (x > 10 && x < 21 && y > 5 && y < 14),
    5
  );
  for (const x of [4, 21]) area('canteiro', x, 6, 7, 2, 6);
  for (const x of [0, 3, 6, 9, 12, 15, 18, 21, 24, 27, 29])
    tree(x % 2 ? 'carvalho_primavera' : 'macieira_primavera', x, -2);
  for (const [i, id] of ['casa_bento', 'mercearia', 'ferreiro', 'casa_iara', 'casa_lume'].entries())
    house(id, [3, 13, 23, 4, 22][i], i < 3 ? 0 : 12);
  place('vila', 'fonte', 14, 8, 'Praça', 2);
  place('vila', 'quadro_de_avisos', 19, 7);
  place('vila', 'poco', 9, 8);
  for (let a of [0, 29]) for (let b of [2, 5, 11, 14, 16]) tree(b % 2 ? 'pinheiro_verao' : 'macieira_outono', a, b);
  for (const x of [2, 27, 12, 18]) for (const y of [6, 12]) prop('lampiao', x, y);
  for (const x of [10, 19, 2, 27]) rock('azaleia', x, 16);
  for (const [i, n] of ['bento', 'iara', 'tome', 'bia', 'lume', 'nilo'].entries())
    actor(
      'moradores/' + n,
      'andar_' + ['leste', 'sul', 'oeste'][i % 3],
      [83, 149, 365, 206, 336, 257][i],
      [143, 111, 123, 190, 213, 102][i],
      i
    );
  return finish();
}
function indoor(w, cave) {
  const { paint, area, prop, rock, actor, finish, place } = buildMap(w, cave ? 'mina' : 'casa', 20, 12, w.p.ink);
  if (cave) {
    paint('parede_de_mina', () => true, 6);
    paint(
      'chao_de_caverna',
      (x, y) =>
        x > 0 && x < 19 && y > 1 && y < 11 && !(((x === 7 || x === 8) && y < 5) || (x > 12 && x < 16 && y > 7)),
      7
    );
    paint(
      'trilhos',
      (x, y) => (x >= 3 && x <= 16 && y === 6) || (y >= 2 && y < 7 && x === 11) || (x === 5 && y > 6 && y < 11)
    );
    prop('escada_subir', 1, 1);
    prop('escada_descer', 16, 8);
    for (const [i, x] of [4, 7, 12, 17, 1, 7, 10, 13].entries())
      rock(['geodo', 'ferro', 'cobre', 'rocha'][i % 4], x, i < 4 ? 2 : 8);
    for (const [j, k] of ['gosma', 'morcego', 'pedra_viva'].entries())
      actor('inimigos/' + k, 'andar_sul', 63 + 70 * j, [108, 39, 68][j], 1);
    for (const x of [4, 16]) prop('lampiao', x, 4);
  } else {
    paint('piso_de_madeira', () => true, 4);
    area('parede_com_rodape', 0, 0, 20, 3);
    area('piso_de_pedra', 14, 3, 6, 5, 4);
    area('tapete', 5, 4, 8, 6, 3);
    for (let y = 1; y < 11; y += 2) {
      prop('parede_esquerda', -1, y);
      prop('parede_direita', 19, y);
    }
    for (const [i, k] of ['estante', 'janela', 'quadro_dia', 'porta', 'janela', 'quadro_noite', 'fogao'].entries())
      prop(k, [1, 4, 7, 9, 12, 15, 17][i], 1);
    prop('cama', 1, 4);
    prop('planta', 4, 4);
    prop('planta', 17, 8);
    prop('bigorna', 15, 5);
    prop('balcao', 17, 5);
    prop('bau', 2, 8);
    prop('cadeira_sul', 8, 5);
    prop('mesa', 8, 6);
    prop('cadeira_norte', 8, 7);
    prop('cadeira_leste', 6, 6);
    prop('cadeira_oeste', 10, 6);
    actor('moradores/bia', 'falar_leste', 86, 110, 2);
    actor('animais/gato', 'andar_oeste', 198, 136, 4);
  }
  return finish();
}
function archipelago(w, n) {
  const id = ['papel', 'bambu', 'templo'][n],
    { paint, area, place, actor, finish } = buildMap(w, id, 24, 15, w.p.night);
  if (n === 2) {
    paint('laca_do_templo', () => true, 6);
    area('tatame', 3, 4, 18, 9, 6);
    area('muralha_do_templo', 0, 0, 24, 3);
    area('caminho_do_santuario', 10, 2, 4, 13, 3);
  } else {
    const island = (x, y) => ((x - 11.5) / 10) ** 2 + ((y - 7) / 6) ** 2 < 1 || (x > 3 && x < 20 && y > 2 && y < 12);
    paint(n ? 'lago_de_jade' : 'canal_da_tinta', () => true, 7);
    paint(n ? 'musgo' : 'papel_dourado', island, 7);
    paint(n ? 'passarela_de_bambu' : 'caminho_do_santuario', (x, y) => (x > 10 && x < 13) || (y > 6 && y < 9), 5);
    if (!n) paint('jardim_rubro', (x, y) => island(x, y) && x !== 11 && x !== 12 && (y === 3 || y === 11), 6);
  }
  for (const x of [3, 17])
    for (const y of [2, 5, 9])
      place('paisagem', n === 2 ? 'lanterna' : n ? 'bambuzal' : y === 9 ? 'bordo' : 'cerejeira', x, y);
  for (const x of [7, 14]) {
    place('paisagem', n === 2 ? 'torii' : n ? 'casa_bambu' : 'casa_papel', x, 2);
    place('paisagem', 'lanterna', x, 8);
  }
  place('paisagem', 'torii', 10, 2);
  if (n !== 2) for (const x of [0, 20]) place('paisagem', 'lotus', x, 10);
  actor('mensageira', 'andar_norte', 172, 155, 2);
  if (n < 2)
    for (let j = 0; j < 3; j++)
      actor(
        'moradores/' + (n ? ['kaito', 'ao', 'kiyo'] : ['orihime', 'ume', 'akari'])[j],
        'parado_sul',
        [118, 230, 250][j],
        [80, 98, 163][j]
      );
  actor(
    n === 2 ? 'chefes/kitsune_das_dobras' : n ? 'inimigos/bambu' : 'inimigos/tsuru',
    n === 2 ? 'fase_1_aviso' : 'andar_sul',
    n === 2 ? 151 : 93,
    n === 2 ? 62 : 112,
    2
  );
  return finish();
}
function castle(w) {
  const { paint, area, module, place, actor, finish } = buildMap(w, 'castelo', 30, 12, w.p.night);
  paint('pedra_do_castelo', (x, y) => y > 9 || (y > 7 && x < 6) || (x > 24 && y > 6), 6);
  area('madeira_antiga', 17, 7, 5, 1, 3);
  area('metal_oxidado', 11, 7, 2, 1);
  for (let x = 5; x <= 10; x++)
    module(['plataforma_inicio', 'plataforma', 'plataforma_fim'][x === 5 ? 0 : x === 10 ? 2 : 1], x, 5);
  for (let y = 5; y < 10; y++) module(y === 5 ? 'escada_topo' : 'escada', 7, y);
  for (let x = 13; x < 17; x++) module('espinhos', x, 9);
  for (let x of [2, 15, 23]) for (let y = 0; y < 4; y++) module('corrente', x, y);
  place('objetos', 'caixa', 9, 8);
  place('objetos', 'porta_trancada', 27, 5);
  for (const [i, k] of ['checkpoint', 'bomba', 'canhao', 'chave', 'alavanca', 'coracao'].entries())
    place('mecanismos', k, [0, 4, 25, 14, 23, 19][i], [6, 6, 5, 5, 8, 4][i]);
  for (let x = 5; x < 11; x += 2) place('mecanismos', 'moeda', x, 3, 'Bônus', x % 7);
  actor('rei', 'correr', 27, 76, 2);
  actor('inimigos/sentinela', 'andar', 295, 73, 2);
  actor('inimigos/vespa_mecanica', 'andar', 200, 35, 4);
  actor('inimigos/javali_de_ferro', 'andar', 312, 120, 3);
  return finish();
}
export function maps(w) {
  const views =
    w.id === 'vale-do-orvalho'
      ? [farm(w), town(w), indoor(w, false), indoor(w, true)]
      : w.id === 'ecos-de-sumire'
        ? [0, 1, 2].map((n) => archipelago(w, n))
        : [castle(w)];
  return views;
}
