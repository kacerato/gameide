import { Pix, text } from './kit.mjs';
import { sheetPreview } from '../pixels.mjs';
const night = 0x101320,
  white = 0xfff6dc,
  accent = 0x74ebbb,
  bg = 0x242c40;
const root = sheetPreview + '/mundo';
export function proofs([vale, ecos, coroa]) {
  const c = new Pix(1056, 820, night);
  text(c, 'Vale do Orvalho', 24, 19, accent, 2);
  text(c, 'Pomar e vila', 826, 25, white);
  c.stamp(vale.views[0], 24, 49);
  c.stamp(vale.views[1], 520, 49);
  for (const [i, k] of [
    'enxada_2',
    'regador_2',
    'machado_2',
    'picareta_2',
    'foice_2',
    'vara_2',
    'pao',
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
    'sardinha',
    'presente',
    'geleia',
    'cristal',
    'maca',
  ].entries())
    c.stamp(vale.get('itens', k), 32 + 21 * i, 347);
  text(c, 'Ecos de Sumirê', 24, 393, 0xfa8589, 2);
  text(c, 'Coroa de Ferrugem', 552, 393, 0xffc54e, 2);
  c.stamp(ecos.views[1], 25, 428);
  c.stamp(coroa.views[0], 552, 428);
  for (let j = 0; j < 4; j++)
    c.stamp(ecos.get('retratos', ['orihime', 'kaito', 'ume', 'ren'][j] + '_neutro'), 24 + 96 * j, 695, 2);
  for (const [i, key] of ['kitsune_das_dobras', 'guardiao_de_jade'].entries())
    c.stamp(ecos.get('chefes/' + key, 'fase_1_aviso', 4), 437, 448 + 93 * i);
  c.stamp(ecos.get('mensageira', 'golpe_leste', 3), 440, 625, 2);
  c.stamp(coroa.get('rei', 'martelo', 3), 536, 648, 2);
  c.stamp(coroa.get('chefes/regente_da_fornalha', 'aviso', 1), 854, 647, 2);
  for (const [i, n] of ['bomba', 'chave', 'moeda', 'coracao', 'checkpoint'].entries())
    c.stamp(coroa.get('mecanismos', n), 632 + i * 45, 707);
  text(c, 'GameIDE / CC0', 660, 770, accent);
  c.save(root, 'mundos');
  function plate(w, name, keys) {
    const width = 1040;
    let x = 12,
      y = 44,
      h = 0;
    const areas = [];
    for (const [key, label, scale] of keys) {
      const art = w.get(key),
        a = art.w * scale + 16,
        b = art.h * scale + 36;
      if (x + a > width - 12) {
        x = 12;
        y += h + 12;
        h = 0;
      }
      if (x + a > width - 12) throw Error(key);
      h = Math.max(h, b);
      areas.push({ label, x, y, a, b, art, scale });
      x += a + 12;
    }
    const page = new Pix(width, y + h + 12, night);
    text(page, name.replaceAll('_', ' '), 12, 14, accent, 2);
    for (const { label, x, y, a, b, art, scale } of areas) {
      page.box(x, y, a, b, bg);
      text(page, label, x + 8, y + 8, white);
      page.stamp(art, x + 8, y + 27, scale);
    }
    page.save(root, name);
  }
  plate(vale, 'colecao_do_vale', [
    ['arvores', 'Quatro estações', 2],
    ['objetos', 'Casa e fazenda', 2],
    ['cultivos', 'Da semente à colheita', 3],
    ['itens', 'Itens', 3],
    ['natureza', 'Natureza', 3],
    ['vila', 'Vila', 1],
    ['clima_pesca', 'Clima e pesca', 2],
    ['paredes', 'Fachadas', 1],
    ['telhados', 'Telhados', 1],
  ]);
  for (const w of [vale, ecos, coroa]) {
    const ids = w.entries.filter((a) => a.key.startsWith('terrenos/'));
    const page = new Pix(1024, Math.ceil(ids.length / 4) * 166 + 52, night);
    text(page, 'Terrenos / ' + w.id.replaceAll('-', ' '), 16, 15, accent, 2);
    for (const [i, a] of ids.entries()) {
      const x = 12 + (i % 4) * 253,
        y = 46 + Math.floor(i / 4) * 166,
        asset = w.images.get(a.key);
      text(page, w.tilesets[i].name, x, y, white);
      page.box(x, y + 16, 241, 134, bg);
      for (let j = 0; j < 56; j++)
        page.stamp(
          asset.lookup.get(asset.animations[j].name)[0],
          x + 2 + (j % 10) * 24,
          y + 17 + Math.floor(j / 10) * 22
        );
    }
    page.save(root, 'terrenos-' + w.id);
  }
}
