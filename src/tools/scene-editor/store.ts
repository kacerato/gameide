import type { SceneDocument, SceneLayer, SceneObject } from '../../core/types';
import { allObjects, apply, IDENTITY, invert, locate, localMatrix, mul, type Mat } from './model';

export type ChangeKind = 'values' | 'structure' | 'selection' | 'view';
export type Tool = 'move' | 'collider' | 'camera' | 'pan';

/**
 * Editor state: the document, selection, active layer, editor options and an
 * undo/redo history made of JSON snapshots (simple and robust).
 */
export class SceneStore {
  doc: SceneDocument;
  selection: string[] = [];
  activeLayer: string;
  tool: Tool = 'move';
  multi = false;
  dirty = false;
  opts = { grid: 16, snap: true, showGrid: true, showCamera: true, showColliders: true, parallax: false, rotSnap: 15 };

  private undoStack: string[] = [];
  private redoStack: string[] = [];
  private pending: string | null = null;
  private listeners = new Set<(k: ChangeKind) => void>();

  constructor(doc: SceneDocument) {
    this.doc = doc;
    this.activeLayer = doc.layers[doc.layers.length - 1].id;
  }

  on(fn: (k: ChangeKind) => void) { this.listeners.add(fn); return { dispose: () => this.listeners.delete(fn) }; }
  emit(k: ChangeKind) { for (const l of [...this.listeners]) try { l(k); } catch (e) { console.error(e); } }

  /* ------------------------------------------------------------ history */

  /** call before a (possibly continuous) mutation */
  begin() { if (this.pending == null) this.pending = JSON.stringify(this.doc); }
  /** close the mutation opened with begin(); records an undo step when something changed */
  end() {
    if (this.pending == null) return;
    const now = JSON.stringify(this.doc);
    if (now !== this.pending) {
      this.undoStack.push(this.pending);
      if (this.undoStack.length > 150) this.undoStack.shift();
      this.redoStack.length = 0;
      this.markDirty();
    }
    this.pending = null;
  }
  /** one-shot mutation */
  edit(fn: () => void, kind: ChangeKind = 'values') { this.begin(); fn(); this.end(); this.emit(kind); }

  canUndo() { return this.undoStack.length > 0; }
  canRedo() { return this.redoStack.length > 0; }
  undo() { this.end(); const s = this.undoStack.pop(); if (!s) return; this.redoStack.push(JSON.stringify(this.doc)); this.restore(s); }
  redo() { this.end(); const s = this.redoStack.pop(); if (!s) return; this.undoStack.push(JSON.stringify(this.doc)); this.restore(s); }
  private restore(s: string) {
    this.doc = JSON.parse(s);
    this.selection = this.selection.filter((id) => locate(this.doc, id));
    if (!this.doc.layers.some((l) => l.id === this.activeLayer)) this.activeLayer = this.doc.layers[0].id;
    this.markDirty();
    this.emit('structure');
  }

  /** replace the whole document (external reload) */
  replace(doc: SceneDocument) { this.doc = doc; this.undoStack.length = 0; this.redoStack.length = 0; this.pending = null; this.restore(JSON.stringify(doc)); this.dirty = false; }

  onDirty: () => void = () => {};
  markDirty() { this.dirty = true; this.onDirty(); }

  /* ---------------------------------------------------------- selection */

  select(ids: string[]) { this.selection = ids; this.emit('selection'); }
  toggle(id: string) {
    this.selection = this.selection.includes(id) ? this.selection.filter((x) => x !== id) : [...this.selection, id];
    this.emit('selection');
  }
  selected(): SceneObject[] { return this.selection.map((id) => locate(this.doc, id)?.obj).filter((o): o is SceneObject => !!o); }
  primary(): SceneObject | null { const id = this.selection[this.selection.length - 1]; return id ? locate(this.doc, id)?.obj ?? null : null; }
  /** selected objects whose ancestors are not selected too (for move/delete/copy) */
  roots(): SceneObject[] {
    const sel = new Set(this.selection);
    return this.selected().filter((o) => {
      const all = allObjects(this.doc);
      return !all.some((p) => p !== o && sel.has(p.id) && p.children && containsDeep(p, o.id));
    });
  }

  layer(): SceneLayer { return this.doc.layers.find((l) => l.id === this.activeLayer) ?? this.doc.layers[this.doc.layers.length - 1]; }
  layerOf(id: string): SceneLayer | null { return locate(this.doc, id)?.layer ?? null; }

  /* ---------------------------------------------------------- transforms */

  /** world matrix of an object (without parallax) */
  world(id: string): Mat {
    const chain: SceneObject[] = [];
    let cur = locate(this.doc, id);
    while (cur) { chain.unshift(cur.obj); cur = cur.parent ? locate(this.doc, cur.parent.id) : null; }
    let m: Mat = IDENTITY;
    for (const o of chain) m = mul(m, localMatrix(o));
    return m;
  }
  parentWorld(id: string): Mat {
    const l = locate(this.doc, id);
    return l?.parent ? this.world(l.parent.id) : IDENTITY;
  }
  worldPos(id: string): [number, number] { const m = this.world(id); return [m[4], m[5]]; }
  setWorldPos(o: SceneObject, wx: number, wy: number) {
    const [x, y] = apply(invert(this.parentWorld(o.id)), wx, wy);
    o.x = Math.round(x * 100) / 100; o.y = Math.round(y * 100) / 100;
  }
}

function containsDeep(p: SceneObject, id: string): boolean {
  for (const c of p.children ?? []) if (c.id === id || containsDeep(c, id)) return true;
  return false;
}
