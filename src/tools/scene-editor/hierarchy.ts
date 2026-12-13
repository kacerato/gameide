import { h, icon, onLongPress } from '../../ui/dom';
import type { SceneObject } from '../../core/types';
import { OBJECT_ICON } from './icons';
import type { SceneEditor } from './editor';
import { btn } from './ui';
import { controlOf } from './controls';
import { isPrefab } from './prefabs';

export type DropTarget = { kind: 'layer'; layerId: string } | { kind: 'obj'; id: string; where: 'before' | 'after' | 'inside' };

/** Tree of layers > objects > children with drag to reorder / nest. */
export class Hierarchy {
  readonly el = h('div', { class: 'se-tree' });
  private collapsed = new Set<string>();

  constructor(private ed: SceneEditor) {}

  render() {
    const s = this.ed.store, d = s.doc;
    const rows: HTMLElement[] = [];
    rows.push(h('div', { class: 'se-row', style: { justifyContent: 'space-between', padding: '2px 0 4px' } },
      h('small', { class: 'muted' }, 'De cima (fundo) para baixo (frente). Arraste pela alça para mover ou aninhar.'),
      btn(s.multi ? 'Multi: sim' : 'Multi: não', () => { s.multi = !s.multi; this.ed.refreshToolbar(); this.render(); }, 'Seleção múltipla', s.multi ? 'primary' : '', 'multi')));
    for (const layer of d.layers) {
      const active = layer.id === s.activeLayer;
      const row = h('div', { class: 'se-node layer' + (active ? ' active' : ''), 'data-layer': layer.id },
        h('span', { class: 'ty' }, icon('layers')),
        h('span', { class: 'nm', onclick: () => { s.activeLayer = layer.id; s.emit('structure'); } }, layer.name, h('span', { class: 'cnt' }, String(layer.objects.length))),
        h('button', { class: 'mini' + (layer.visible ? '' : ' off'), title: layer.visible ? 'Ocultar camada' : 'Mostrar camada', 'aria-label': 'Visível', onclick: () => s.edit(() => { layer.visible = !layer.visible; }, 'structure') }, icon(layer.visible ? 'eye' : 'eyeoff')),
        h('button', { class: 'mini' + (layer.locked ? '' : ' off'), title: layer.locked ? 'Destravar camada' : 'Travar camada', 'aria-label': 'Travar', onclick: () => s.edit(() => { layer.locked = !layer.locked; }, 'structure') }, icon(layer.locked ? 'lock' : 'unlock')));
      rows.push(row);
      const rec = (list: SceneObject[], depth: number) => {
        for (const o of list) {
          rows.push(this.node(o, depth));
          if (o.children?.length && !this.collapsed.has(o.id)) rec(o.children, depth + 1);
        }
      };
      if (!layer.objects.length) rows.push(h('div', { class: 'se-empty', style: { padding: '6px 6px 6px 30px', textAlign: 'left' } }, 'vazia'));
      rec(layer.objects, 1);
    }
    this.el.replaceChildren(...rows);
  }

  private node(o: SceneObject, depth: number): HTMLElement {
    const s = this.ed.store;
    const sel = s.selection.includes(o.id);
    const hasKids = !!o.children?.length;
    const control = controlOf(o);
    const grip = h('span', { class: 'grip', title: 'Arrastar' }, icon('menu'));
    const el = h('div', { class: 'se-node' + (sel ? ' sel' : '') + (o.visible ? '' : ' hid'), 'data-id': o.id, style: { paddingLeft: depth * 14 + 'px' } },
      h('span', { class: 'tw', onclick: (e: Event) => { e.stopPropagation(); if (!hasKids) return; this.collapsed.has(o.id) ? this.collapsed.delete(o.id) : this.collapsed.add(o.id); this.render(); } },
        hasKids ? icon(this.collapsed.has(o.id) ? 'right' : 'down') : null),
      h('span', { class: 'ty' }, icon(isPrefab(o) ? 'prefab-instance' : control ? control.key : OBJECT_ICON[o.type] ?? 'empty')),
      h('span', { class: 'nm' }, o.name, o.collider ? icon('collider') : null, o.script ? icon('code') : null),
      h('button', { class: 'mini' + (o.visible ? '' : ' off'), title: o.visible ? 'Ocultar' : 'Mostrar', 'aria-label': 'Visível', onclick: (e: Event) => { e.stopPropagation(); s.edit(() => { o.visible = !o.visible; }, 'structure'); } }, icon(o.visible ? 'eye' : 'eyeoff')),
      grip);
    el.addEventListener('click', () => {
      if (s.multi) s.toggle(o.id); else s.select([o.id]);
      const l = s.layerOf(o.id); if (l) s.activeLayer = l.id;
    });
    el.addEventListener('dblclick', () => this.ed.viewport.focus([o.id]));
    onLongPress(el, () => void this.menu(o));
    this.dragSource(grip, o);
    return el;
  }

  private async menu(o: SceneObject) {
    const s = this.ed.store;
    if (!s.selection.includes(o.id)) s.select([o.id]);
    const a = await this.ed.ctx.notify.pick(o.name, [
      { label: 'Renomear', value: 'rename' }, { label: 'Focar na vista', value: 'focus' },
      { label: 'Duplicar', value: 'dup' }, { label: 'Copiar', value: 'copy' }, { label: 'Colar dentro', value: 'pasteIn' },
      { label: 'Tirar do pai (nível da camada)', value: 'unparent' }, { label: 'Excluir', value: 'del' },
    ]);
    if (a === 'rename') { const n = await this.ed.ctx.notify.prompt('Nome:', o.name); if (n) s.edit(() => { o.name = n; }, 'structure'); }
    if (a === 'focus') this.ed.viewport.focus([o.id]);
    if (a === 'dup') this.ed.duplicate();
    if (a === 'copy') this.ed.copy();
    if (a === 'pasteIn') this.ed.paste(o.id);
    if (a === 'unparent') { const l = s.layerOf(o.id); if (l) this.ed.moveTo(o.id, { kind: 'layer', layerId: l.id }); }
    if (a === 'del') this.ed.deleteSelected();
  }

  private dragSource(grip: HTMLElement, o: SceneObject) {
    let ghost: HTMLElement | null = null;
    let target: DropTarget | null = null;
    let marked: HTMLElement | null = null;
    let scrollTimer = 0;
    const pane = () => this.el.parentElement as HTMLElement;
    const clearMark = () => { marked?.classList.remove('drop-before', 'drop-after', 'drop-inside'); marked = null; };
    grip.addEventListener('click', (e) => e.stopPropagation());
    grip.addEventListener('pointerdown', (e) => {
      e.stopPropagation(); e.preventDefault();
      grip.setPointerCapture(e.pointerId);
      ghost = h('div', { class: 'se-ghost' }, icon(OBJECT_ICON[o.type] ?? 'empty'), o.name);
      document.body.append(ghost);
      move(e);
    });
    const move = (e: PointerEvent) => {
      if (!ghost) return;
      ghost.style.left = e.clientX + 12 + 'px'; ghost.style.top = e.clientY - 14 + 'px';
      clearMark(); target = null;
      const p = pane();
      const pr = p.getBoundingClientRect();
      clearInterval(scrollTimer);
      if (e.clientY < pr.top + 30) scrollTimer = window.setInterval(() => (p.scrollTop -= 8), 16);
      else if (e.clientY > pr.bottom - 30) scrollTimer = window.setInterval(() => (p.scrollTop += 8), 16);
      const under = document.elementFromPoint(e.clientX, e.clientY)?.closest('.se-node') as HTMLElement | null;
      if (!under || !this.el.contains(under)) return;
      const lid = under.dataset.layer, id = under.dataset.id;
      if (lid) { target = { kind: 'layer', layerId: lid }; under.classList.add('drop-inside'); marked = under; return; }
      if (!id || id === o.id) return;
      const r = under.getBoundingClientRect();
      const f = (e.clientY - r.top) / r.height;
      const where = f < 0.3 ? 'before' : f > 0.7 ? 'after' : 'inside';
      target = { kind: 'obj', id, where };
      under.classList.add('drop-' + where); marked = under;
    };
    grip.addEventListener('pointermove', move);
    const end = (commit: boolean) => {
      clearInterval(scrollTimer);
      ghost?.remove(); ghost = null; clearMark();
      if (commit && target) this.ed.moveTo(o.id, target);
      target = null;
    };
    grip.addEventListener('pointerup', () => end(true));
    grip.addEventListener('pointercancel', () => end(false));
  }
}
