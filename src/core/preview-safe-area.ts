import type { Resolution } from './types';
export interface PreviewInsets { left: number; top: number; right: number; bottom: number }
export const NO_PREVIEW_INSETS: Readonly<PreviewInsets> = Object.freeze({ left: 0, top: 0, right: 0, bottom: 0 });

/** The simulated device top becomes the left edge in landscape, as in the bezel. */
export function frameInsets(size: Resolution, frame: { height: number; top: number; bottom: number }): PreviewInsets {
  const horizontal = size.width > size.height;
  const axis = horizontal ? size.width : size.height;
  const head = Math.round(axis * frame.top / frame.height);
  const foot = Math.round(axis * frame.bottom / frame.height);
  return horizontal ? { left: head, top: 0, right: foot, bottom: 0 } : { left: 0, top: head, right: 0, bottom: foot };
}
