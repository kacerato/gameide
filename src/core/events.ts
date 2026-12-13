import type { Disposable } from './types';

type Handler = (payload: any) => void;

/**
 * App-wide event bus. Known events (payload):
 *  fs:changed        { path, kind: 'write'|'delete'|'rename'|'mkdir', to? }
 *  project:opened    { root, manifest }
 *  project:closed    {}
 *  editor:opened     { path }
 *  editor:active     { path | null }
 *  editor:saved      { path, text }
 *  editor:changed    { path, text }
 *  panel:shown       { id }
 *  runtime:event     RuntimeEvent
 *  debug:state       DebugState
 *  diagnostics       { file, items: Diagnostic[] }
 *  settings:changed  { key, value }
 *  registry:changed  {}
 */
export class EventBus {
  private map = new Map<string, Set<Handler>>();

  on<T = any>(event: string, h: (payload: T) => void): Disposable {
    let set = this.map.get(event);
    if (!set) this.map.set(event, (set = new Set()));
    set.add(h);
    return { dispose: () => set!.delete(h) };
  }

  once<T = any>(event: string, h: (payload: T) => void): Disposable {
    const d = this.on<T>(event, (p) => { d.dispose(); h(p); });
    return d;
  }

  emit(event: string, payload?: unknown): void {
    const set = this.map.get(event);
    if (!set) return;
    for (const h of [...set]) {
      try { h(payload); } catch (e) { console.error(`[event ${event}]`, e); }
    }
  }
}

export const events = new EventBus();

export function disposeAll(list: (Disposable | void | undefined)[]): void {
  for (const d of list) try { d?.dispose(); } catch (e) { console.error(e); }
  list.length = 0;
}
