/** Snapshot-based undo/redo stack. */
export class History<T> {
  private undoStack: T[] = [];
  private redoStack: T[] = [];
  onChange?: () => void;
  constructor(private limit = 60) {}
  /** store the state BEFORE a change */
  push(snapshot: T) {
    this.undoStack.push(snapshot);
    if (this.undoStack.length > this.limit) this.undoStack.shift();
    this.redoStack.length = 0;
    this.onChange?.();
  }
  /** drop the last pushed snapshot (e.g. cancelled stroke) */
  pop(): T | undefined { const s = this.undoStack.pop(); this.onChange?.(); return s; }
  undo(current: T): T | null {
    const s = this.undoStack.pop();
    if (s === undefined) return null;
    this.redoStack.push(current);
    this.onChange?.();
    return s;
  }
  redo(current: T): T | null {
    const s = this.redoStack.pop();
    if (s === undefined) return null;
    this.undoStack.push(current);
    this.onChange?.();
    return s;
  }
  get canUndo() { return this.undoStack.length > 0; }
  get canRedo() { return this.redoStack.length > 0; }
  clear() { this.undoStack.length = 0; this.redoStack.length = 0; this.onChange?.(); }
}
