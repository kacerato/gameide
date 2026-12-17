import type { SceneObject } from '../../core/types';
import { uid } from './model';

export type PrefabLink = { path: string; base: SceneObject; ids?: Record<string, string> };
export type PrefabInstance = SceneObject & { prefab?: PrefabLink };

type Entry = { object: SceneObject; parent: string | null; children: string[] };
type Tree = Map<string, Entry>;
const source = (id: string) => 'source:' + id;
const local = (id: string) => 'local:' + id;
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const children = (o: SceneObject) => o.children ?? [];
const keyOf = (o: SceneObject) => JSON.stringify([o.name, o.type]);

function tree(root: SceneObject, keyOf: (o: SceneObject) => string): Tree {
  const out: Tree = new Map();
  const visit = (o: SceneObject, parent: string | null) => {
    const key = keyOf(o);
    if (!o.id || out.has(key)) throw Error('O prefab contém objetos sem ID único.');
    out.set(key, { object: o, parent, children: children(o).map(keyOf) });
    for (const child of children(o)) visit(child, key);
  };
  visit(root, null);
  return out;
}

/** Legacy files had no correspondence map. Match by exact ID or an unambiguous name+type, never slot. */
function legacyIds(base: SceneObject, instance: SceneObject) {
  const ids = new Map<string, string>();
  const visit = (a: SceneObject, b: SceneObject) => {
    ids.set(a.id, b.id);
    const aLeft = new Set(children(a)), bLeft = new Set(children(b));
    const match = (x: SceneObject, y: SceneObject) => { aLeft.delete(x); bLeft.delete(y); visit(x, y); };
    for (const x of aLeft) for (const y of bLeft) if (x.id === y.id) { match(x, y); break; }
    for (const x of aLeft) {
      const ys = [...bLeft].filter(y => keyOf(y) === keyOf(x));
      if (ys.length === 1 && [...aLeft].filter(y => keyOf(y) === keyOf(x)).length === 1) match(x, ys[0]);
    }
    if (aLeft.size && bLeft.size) throw Error('Prefab antigo com filhos ambíguos. Desvincule antes de criar um novo prefab.');
  };
  visit(base, instance);
  return ids;
}

function boundIds(link: PrefabLink, instance: SceneObject) {
  const ids = link.ids ? new Map(Object.entries(link.ids)) : legacyIds(link.base, instance);
  ids.set(link.base.id, instance.id);
  if (new Set(ids.values()).size !== ids.size) throw Error('O prefab contém vínculos duplicados.');
  return ids;
}

/** Capture model IDs on creation and explicitly track the IDs minted for a new instance. */
export function newPrefabInstance(path: string, base: SceneObject): PrefabInstance {
  tree(base, o => source(o.id));
  const ids = new Map<string, string>();
  const visit = (o: SceneObject): SceneObject => {
    const { children, prefab, ...fields } = o as PrefabInstance;
    const copy: SceneObject = clone(fields);
    copy.id = uid();
    ids.set(o.id, copy.id);
    if (children) copy.children = children.map(visit);
    return copy;
  };
  const result: PrefabInstance = visit(base);
  result.prefab = { path, base: clone(base), ids: Object.fromEntries(ids) };
  return result;
}

/** Publish local changes using the model's original IDs, including for moved descendants. */
export function prefabTemplate(instance: PrefabInstance, name: string) {
  const link = instance.prefab;
  const ids = link ? boundIds(link, instance) : new Map<string, string>();
  const old = new Map([...ids].map(([a, b]) => [b, a]));
  const newIds = new Map<string, string>();
  const instanceTree = tree(clone(instance), o => local(o.id));
  const reserved = new Set(ids.keys());
  for (const { object } of instanceTree.values()) {
    const oldId = object.id;
    let id = old.get(oldId) ?? oldId;
    while (!old.has(oldId) && reserved.has(id)) id = uid();
    reserved.add(id);
    object.id = id;
    delete (object as PrefabInstance).prefab;
    newIds.set(id, oldId);
  }
  const object = instanceTree.values().next().value!.object;
  object.name = name;
  object.x = object.y = 0;
  return { object, ids: Object.fromEntries(newIds) };
}

const rootLocal = new Set(['id', 'name', 'x', 'y', 'prefab', 'children']);
const childLocal = new Set(['id', 'prefab', 'children']);

function addMissing(order: string[], other: string[]) {
  for (let i = 0; i < other.length; i++) {
    const key = other[i];
    if (order.includes(key)) continue;
    const anchor = other.slice(i + 1).find(k => order.includes(k));
    if (anchor === undefined) order.push(key);
    else order.splice(order.indexOf(anchor), 0, key);
  }
}

/** Three-way, field-level update. Build a complete result first so a malformed merge never changes the scene. */
export function mergePrefab(instance: PrefabInstance, next: SceneObject, keepOverrides = true) {
  const link = instance.prefab!;
  if (link.base.id !== next.id) throw Error('O ID da raiz do modelo mudou.');
  const base = tree(link.base, o => source(o.id));
  const template = tree(next, o => source(o.id));
  const ids = boundIds(link, instance);
  const inverse = new Map([...ids].map(([a, b]) => [b, source(a)]));
  const current = tree(instance, o => inverse.get(o.id) ?? local(o.id));
  const root = source(next.id);
  const overrides = new Set<string>();
  const output: Tree = new Map();

  function fields(a: Record<string, unknown>, b: Record<string, unknown>, out: Record<string, unknown>,
                  prefix: string, skip?: Set<string>) {
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (skip?.has(key)) continue;
      const before = Object.hasOwn(a, key) ? a[key] : undefined;
      const now = Object.hasOwn(b, key) ? b[key] : undefined;
      if (same(before, now)) continue;
      const target = Object.hasOwn(out, key) ? out[key] : undefined;
      const label = prefix + key;
      if (record(before) && record(now) && record(target)) fields(before, now, target, label + ' / ');
      else {
        overrides.add(label);
        if (now === undefined) delete out[key];
        else Object.defineProperty(out, key, { value: clone(now), enumerable: true, writable: true, configurable: true });
      }
    }
  }

  // A removed model node with local edits keeps its ID as an unlinked node.
  // Keep its former ancestors when needed to preserve the local layout.
  const keepLocal = new Set<string>();
  if (keepOverrides) for (const [key, entry] of current) {
    if (template.has(key)) continue;
    const prev = base.get(key);
    const values = (o: SceneObject) => {
      const { id, children, prefab, ...rest } = o as PrefabInstance;
      return rest;
    };
    if (prev && prev.parent === entry.parent && same(values(prev.object), values(entry.object))) continue;
    let k: string | null = key;
    while (k && !keepLocal.has(k) && !template.has(k)) {
      keepLocal.add(k);
      k = current.get(k)?.parent ?? null;
    }
  }
  for (const key of new Set([...template.keys(), ...current.keys(), ...base.keys()])) {
    const a = base.get(key), b = current.get(key), c = template.get(key);
    if (!c && !keepLocal.has(key)) continue;
    if (keepOverrides && a && !b) { overrides.add(a.object.name + ' / removido'); continue; }
    const { children: originalChildren, prefab: originalLink, ...values } = (c ?? b)!.object as PrefabInstance;
    const object = clone(values) as PrefabInstance;
    object.id = b?.object.id ?? uid();
    if (key === root) {
      Object.assign(object, { id: instance.id, name: instance.name, x: instance.x, y: instance.y });
    } else if (b && (b.object as PrefabInstance).prefab) {
      object.prefab = clone((b.object as PrefabInstance).prefab);
    } else {
      delete object.prefab;
    }
    if (keepOverrides && b && a && c) {
      fields(a.object as unknown as Record<string, unknown>, b.object as unknown as Record<string, unknown>,
        object as unknown as Record<string, unknown>, key === root ? '' : b.object.name + ' / ', key === root ? rootLocal : childLocal);
    }
    const localMove = keepOverrides && a && b && a.parent !== b.parent;
    if (!c) overrides.add(object.name + (a ? ' / mantido após remoção do original' : ' / adicionado'));
    if (localMove) overrides.add(object.name + ' / movido');
    output.set(key, { object, parent: localMove ? b.parent : (c ?? b)!.parent, children: [] });
  }

  for (const [key, entry] of output) {
    if (key === root) continue;
    // A local addition underneath a removed parent survives. A source child of a
    // removed instance branch does not unexpectedly appear at the root.
    if (entry.parent && !output.has(entry.parent) && template.has(key)) { output.delete(key); continue; }
    const seen = new Set([key]);
    let up = entry.parent;
    while (up && !output.has(up) && !seen.has(up)) {
      seen.add(up);
      up = (current.get(up) ?? base.get(up) ?? template.get(up))?.parent ?? null;
    }
    entry.parent = up && output.has(up) ? up : root;
  }
  // Remove disconnected model descendants in any order (parents may have been
  // visited after a child, e.g. following a local reparent).
  let removed: boolean;
  do {
    removed = false;
    for (const [key, entry] of output) if (key !== root && !output.has(entry.parent ?? '')) {
      if (template.has(key)) { output.delete(key); removed = true; }
      else entry.parent = root;
    }
  } while (removed);

  const grouped = new Map<string, string[]>();
  for (const [key, entry] of output) if (entry.parent) {
    const siblings = grouped.get(entry.parent) ?? [];
    siblings.push(key);
    grouped.set(entry.parent, siblings);
  }
  for (const [key, entry] of output) {
    const planned = grouped.get(key) ?? [];
    const allowed = new Set(planned);
    const fromInstance = (current.get(key)?.children ?? []).filter(k => allowed.has(k));
    const fromModel = (template.get(key)?.children ?? []).filter(k => allowed.has(k));
    const originally = base.get(key)?.children ?? [];
    const stable = new Set(fromInstance.filter(k => originally.includes(k)));
    const reordered = keepOverrides && !same(originally.filter(k => stable.has(k)), fromInstance.filter(k => stable.has(k)));
    if (reordered) overrides.add(entry.object.name + ' / ordem dos filhos');
    const order = reordered ? fromInstance : fromModel;
    addMissing(order, reordered ? fromModel : fromInstance);
    addMissing(order, planned);
    entry.children = order;
    entry.object.children = order.map(k => output.get(k)!.object);
  }

  const visited = new Set<string>();
  const check = (key: string) => {
    if (visited.has(key)) throw Error('As mudanças de pai do prefab formaram um ciclo.');
    visited.add(key);
    for (const k of output.get(key)!.children) check(k);
  };
  check(root);
  if (visited.size !== output.size) throw Error('As mudanças de pai do prefab formaram um ciclo.');

  const result = output.get(root)!.object as PrefabInstance;
  // Include locally removed source children until the model also removes them.
  // If reverted after they left this tree, mint new IDs rather than reusing IDs
  // that might already belong to reparented objects elsewhere in the scene.
  const mapping = new Map<string, string>();
  for (const [k, e] of template) {
    const id = output.get(k)?.object.id ?? ids.get(e.object.id);
    if (id) mapping.set(e.object.id, id);
  }
  result.prefab = { path: link.path, base: clone(next), ids: Object.fromEntries(mapping) };
  return { instance: result, overrides: [...overrides] };
}
