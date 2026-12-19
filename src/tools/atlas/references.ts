import type { SceneDocument, SceneObject } from '../../core/types';
import type { AnimFile } from '../animation/model';

export function renamedFrameNames(before: readonly string[], after: readonly string[]): Set<string> {
  if (before.length !== after.length) throw new Error('Compare a mesma lista de quadros ao renomear.');
  const changed = new Set(before.filter((name, i) => name !== after[i]));
  if (!changed.size) return changed;
  if (after.some((name) => !name.trim()) || new Set(after).size !== after.length)
    throw new Error('Use um nome diferente e não vazio para cada quadro.');
  return changed;
}

/** Known editor references. Scripts and any external consumers are not inferred. */
export function atlasRenameReferences(
  path: string, text: string, atlasPath: string, changed: ReadonlySet<string>,
): string[] {
  if (!changed.size) return [];
  const json = JSON.parse(text);
  if (/\.anim\.json$/i.test(path)) {
    const a = json as Partial<AnimFile> | null;
    if (a?.atlas !== atlasPath) return [];
    if (!Array.isArray(a.clips)) throw new Error(`${path}: clipes inválidos.`);
    return a.clips.flatMap(({ name, frames }) => {
      if (!Array.isArray(frames)) throw new Error(`${path}: lista de quadros inválida.`);
      return [...new Set(frames.filter((frame) => changed.has(frame)))].map((frame) => `${path} · clipe "${name}" · "${frame}"`);
    });
  }
  const d = json as Partial<SceneDocument> | null;
  const out: string[] = [];
  function walk(objects: SceneObject[]) {
    for (const o of objects) {
      const spr = o.sprite;
      if (spr?.asset === atlasPath && typeof spr.frame === 'string' && changed.has(spr.frame))
        out.push(`${path} · objeto "${o.name}" · "${spr.frame}"`);
      if (o.children) walk(o.children);
    }
  }
  for (const layer of d?.layers ?? []) walk(layer.objects ?? []);
  return out;
}
