import type { SceneLayer, SceneObject } from '../../core/types';
import { h, icon } from '../../ui/dom';
import { sheet } from '../../ui/sheets';
import type { SceneEditor } from './editor';
import { drawIcon } from './icons';
import { newLayer, newObject, uniqueName } from './model';
import { type Fields, row, section } from './ui';

const kit = [
  { key: 'joystick', label: 'Joystick', action: 'mover', x: .16, y: .75, size: .28, color: '#69e6cb' },
  { key: 'button-a', label: 'Botão A', action: 'pular', x: .86, y: .67, size: .18, color: '#ffbc68' },
  { key: 'button-b', label: 'Botão B', action: 'atacar', x: .71, y: .81, size: .18, color: '#ff8fb4' },
  { key: 'touch-zone', label: 'Área de toque', action: 'interagir', x: .5, y: .34, size: .25, color: '#99c5ff' },
  { key: 'pause', label: 'Pausa', action: 'pausar', x: .88, y: .14, size: .125, color: '#c5b5ff' },
];

export function controlOf(o: SceneObject) {
  return o.tags.includes('gameide-control') && kit.find(k => k.key === o.props.control);
}

export function isControlLayer(layer: SceneLayer) {
  return !layer.parallaxX && !layer.parallaxY && layer.objects.some(controlOf);
}

function addControls(ed: SceneEditor, list: typeof kit) {
  const s = ed.store, { camera } = s.doc;
  const [rw, rh] = ed.viewport.projectRes();
  const w = rw / (camera.zoom || 1), hgt = rh / (camera.zoom || 1);
  const layer = s.doc.layers.find(isControlLayer) ?? newLayer('Controles');
  if (layer.locked || !layer.visible) {
    ed.ctx.notify.warn('Destrave e mostre a camada Controles para editar.');
    return;
  }
  const ids: string[] = [];
  s.edit(() => {
    if (!s.doc.layers.includes(layer)) {
      layer.parallaxX = layer.parallaxY = 0;
      s.doc.layers.push(layer);
    }
    for (const item of list) {
      const zone = item.key === 'touch-zone';
      const size = Math.round(Math.min(w, hgt) * item.size);
      const o = newObject(zone ? 'rect' : 'circle', Math.round(w * (item.x - .5)), Math.round(hgt * (item.y - .5)), uniqueName(s.doc, item.label));
      o.width = zone ? Math.round(.35 * w) : size;
      o.height = size;
      o.color = item.color + (zone ? '44' : 'ba');
      o.tags = ['gameide-control'];
      o.props = { control: item.key, action: item.action, touchPadding: Math.round(size * .12), showZone: true };
      layer.objects.push(o);
      ids.push(o.id);
    }
  }, 'structure');
  s.tool = 'move';
  s.multi = false;
  s.select([ids[0]]);
  ed.showTab('insp');
}

export function controlKit(ed: SceneEditor) {
  const { body, close } = sheet('Controles virtuais');
  const add = (items: typeof kit) => { close(); addControls(ed, items); };
  body.append(
    h('p', { class: 'se-note' }, 'Arraste na cena e ajuste o tamanho pelas alças. O tracejado mostra a área sensível ao toque.'),
    h('div', { class: 'se-control-grid' }, ...kit.map(k =>
      h('button', { class: 'se-control-choice', onclick: () => add([k]) },
        h('span', { style: { background: k.color } }, icon(k.key)), h('b', null, k.label), h('small', null, k.action)))),
    h('button', { class: 'btn primary se-fill', onclick: () => add(kit) }, icon('gamepad'), 'Adicionar conjunto completo'));
}

export function controlFields(ed: SceneEditor, o: SceneObject, f: Fields) {
  const k = controlOf(o);
  if (!k) return null;
  const action = f.text('Ação', () => String(o.props.action ?? ''), v => { o.props.action = v.trim(); });
  const show = (ids: string[]) => {
    const items = [...new Set([String(o.props.action), ...ids])];
    const id = 'actions-' + o.id;
    action.querySelector('input')!.setAttribute('list', id);
    action.append(h('datalist', { id }, ...items.map(value => h('option', { value }))));
  };
  void ed.ctx.fs.readText(ed.ctx.project.abs('input-map.json')).then(text => {
    const ids = JSON.parse(text).actions?.map((a: { id: string }) => a.id);
    if (action.isConnected && ids?.length && !action.contains(document.activeElement)) show(ids);
  }).catch(() => { /* Without a map, keep the editable action ID. */ });
  return section(k.label, true,
    action,
    row(f.num('Largura', () => o.width, n => { o.width = n; }, { min: 1 }),
      f.num('Altura', () => o.height, n => { o.height = n; }, { min: 1 })),
    row(f.check('Zona de toque', () => !!o.props.showZone, v => { o.props.showZone = v; }),
      f.num('Margem', () => Number(o.props.touchPadding), n => { o.props.touchPadding = n; }, { min: 0 })));
}

export function drawControl(g: CanvasRenderingContext2D, o: SceneObject, x: number, y: number, w: number, hgt: number) {
  const entry = controlOf(o);
  if (!entry) return false;
  const color = o.color ?? entry.color;
  const cx = x + w / 2, cy = y + hgt / 2;
  const rect = entry.key === 'touch-zone';
  const edge = (pad: number) => {
    g.beginPath();
    if (rect) g.rect(x - pad, y - pad, w + 2 * pad, hgt + 2 * pad);
    else g.ellipse(cx, cy, Math.abs(w) / 2 + pad, Math.abs(hgt) / 2 + pad, 0, 0, Math.PI * 2);
  };
  g.save();
  g.lineWidth = Math.max(1.5, Math.min(w, hgt) / 30);
  g.strokeStyle = color.slice(0, 7);
  edge(0);
  if (rect) {
    g.fillStyle = '#10132099';
    g.fill();
  }
  g.fillStyle = color;
  g.fill();
  g.stroke();
  if (o.props.showZone) {
    g.setLineDash([6, 5]);
    edge(Math.max(0, Number(o.props.touchPadding) || 0));
    g.save();
    g.strokeStyle = '#101320bb';
    g.lineWidth *= 1.9;
    g.stroke();
    g.restore();
    g.stroke();
  }
  const size = Math.min(w, hgt);
  drawIcon(g, entry.key, cx, cy, size * .6, rect ? '#e4f1ff' : '#101320');
  g.restore();
  return true;
}
