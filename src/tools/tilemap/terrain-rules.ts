import { h, icon } from '../../ui/dom';
import { sheet } from '../../ui/sheets';
import { blobFor, blobOrder, corners, names, steps, valid } from './autotile';
import { type Tileset, tileRect } from './model';

export function tileSwatch(ts: Tileset, image: ImageBitmap, index: number) {
  const c = h('canvas', { width: ts.tileWidth, height: ts.tileHeight, 'aria-hidden': true });
  const r = tileRect(ts, index);
  c.getContext('2d')!.drawImage(image, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
  return c;
}

export function configureRules(ts: Tileset, image: ImageBitmap, type: string, onSave: (rule: number[]) => void) {
  const { body, close } = sheet('Regras de ' + (ts.blob ? ts.name : (ts.terrainNames?.[type] ?? names[type] ?? type).toLowerCase()));
  const used = new Set(Object.keys(ts.terrainRules ?? {}).filter(k => k !== type).flatMap(k => ts.terrainRules?.[k] ?? []));
  const blob = blobFor(ts, type);
  const available = blob ? Object.values(blob.indices).sort((a,b) => a-b) : Array.from({ length: ts.tileCount }, (_, i) => i).filter(i => !used.has(i));
  const old = ts.terrainRules?.[type];
  const rule = blob ? blobOrder.map(m => blob.indices[m]) : valid(old, ts) ? [...old] : Array.from({ length: 16 }, (_, i) => available[i % available.length]);
  const masks = h('div', { class: blob ? 'tr-masks tr-blob' : 'tr-masks' });
  const hint = h('b', { class: 'tr-hint' });
  const warning = h('small', { class: 'err', role: 'status' });
  const thumb = h('div', { class: 'tr-tile' });
  const save = h('button', { class: 'btn primary', onclick: () => { onSave(rule); close(); } }, icon('check'), 'Salvar regras');
  const field = h('input', { class: 'input', type: 'number', min: 1, max: ts.tileCount, step: 1, inputmode: 'numeric', 'aria-label': 'Número do tile' });
  let active = 0;
  const label = (i:number) => {
    const mask = blob ? blobOrder[i] : i;
    const sides = steps.filter(s => mask & s.bit).map(s => s.text);
    const gaps = blob ? corners.filter(c => (mask & c.pair) === c.pair && !(mask & c.bit)).map(c => c.text) : [];
    return (sides.join(', ') || 'Isolado') + (gaps.length ? '. Recorte ' + gaps.join(', ') : '');
  };
  function choose(i: number) {
    active = i;
    for (const [j, el] of Array.from(masks.children).entries()) el.setAttribute('aria-pressed', String(j === i));
    hint.textContent = i === 0 ? 'Tile isolado' : 'Conecta ao ' + label(i);
    field.value = String(rule[i] + 1);
    warning.textContent = '';
    save.disabled = false;
    thumb.replaceChildren(tileSwatch(ts, image, rule[i]));
  }
  function draw() {
    masks.replaceChildren(...rule.map((index, i) =>
      h('button', { 'aria-label': label(i), title: label(i), onclick: () => choose(i) },
        tileSwatch(ts, image, index), ...steps.filter(s => (blob ? blobOrder[i] : i) & s.bit).map(s => h('span', { class: 'tr-bit-' + s.bit })))));
    choose(active);
  }
  function select(index: number) {
    if (used.has(index) || !Number.isInteger(index) || index < 0 || index >= ts.tileCount) {
      warning.textContent = used.has(index) ? 'Este tile já pertence a outro terreno.' : 'Use um número de 1 a ' + ts.tileCount + '.';
      save.disabled = true;
      return;
    }
    if (blob) {
      const other = rule.indexOf(index);
      if (other < 0) {
        warning.textContent = 'Escolha o quadro inicial de uma das 47 peças.';
        save.disabled = true;
        return;
      }
      rule[other] = rule[active];
    }
    rule[active] = index;
    draw();
  }
  const shift = (dir: number) => {
    const i = available.indexOf(rule[active]);
    select(available[(i + dir + available.length) % available.length]);
  };
  field.addEventListener('change', () => select(Number(field.value) - 1));
  const controls = h('div', { class: 'tr-picker' },
    h('button', { class: 'tb-btn', 'aria-label': 'Tile anterior', onclick: () => shift(-1) }, icon('back')),
    thumb, field, h('small', { class: 'muted' }, 'de ' + ts.tileCount),
    h('button', { class: 'tb-btn', 'aria-label': 'Próximo tile', onclick: () => shift(1) }, icon('right')));
  const reset = h('button', { class: 'btn', onclick: () => {
    const start = available.indexOf(rule[active]);
    for (let i = 0; i < rule.length; i++) rule[i] = available[((blob ? 0 : start) + i) % available.length];
    draw();
  } }, blob ? 'Ordem original' : 'Em sequência');
  body.classList.add('tr-config');
  body.append(h('small', null, ts.name + ' (' + ts.tileWidth + ' × ' + ts.tileHeight + ' px)'));
  if (!available.length) {
    body.append(h('p', { class: 'err' }, 'Todos os tiles já estão em uso. Escolha outro tileset para este terreno.'));
    return;
  }
  body.append(h('p', null, blob ? '47 peças. Escolha uma conexão e troque sua posição com outra peça. As animações ficam juntas.' :
    'Toque em uma combinação e escolha o tile. As marcas indicam os lados conectados ao mesmo terreno.'),
    masks, hint, controls, warning, h('div', { class: 'tr-actions' }, reset, save));
  draw();
}
