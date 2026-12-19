import type { SceneCollider } from '../../core/types';

export const DEFAULT_CATEGORY_BITS = 1;
export const DEFAULT_MASK_BITS = 0xffff;

/** The scene stores *bit fields*, not LÖVE's numbered category arguments. */
export function colliderFilters(collider: SceneCollider, name: string) {
  const category = collider.category ?? DEFAULT_CATEGORY_BITS;
  const mask = collider.mask ?? DEFAULT_MASK_BITS;
  if (![category, mask].every(v => Number.isInteger(v) && v >= 0 && v <= DEFAULT_MASK_BITS)) {
    throw Error(`Colisor de "${name}": categoria e máscara devem ser inteiros de 0 a 65535.`);
  }
  return { category, mask };
}
