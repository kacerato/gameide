/**
 * Android back button, through Tauri's official `back-button` event
 * (`onBackButtonPress`). Order:
 *   1. a cancelable `gameide:back` event on window: listeners call preventDefault()
 *      when they handled it (here: Escape on the topmost layer: sheet, fullscreen, drawer)
 *   2. WebView history (sheets and dialogs push history state)
 *   3. send the IDE to the background (MainActivity's `GameIDEAndroid.moveToBack()`)
 *      instead of destroying it, so open files and the running game survive.
 */
import { onBackButtonPress } from '@tauri-apps/api/app';
import type { Disposable } from '../../core/types';

const escape = () => new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });

/**
 * Back = Escape on the topmost layer, following the core's keyboard contract:
 * modals/sheets (`.modal-back`), CSS pseudo-fullscreen of the preview, then the drawer.
 */
function closeTopLayer(e: Event): void {
  if (e.defaultPrevented) return;
  const modals = document.querySelectorAll<HTMLElement>('.modal-back');
  const top = modals[modals.length - 1];
  if (top) {
    (top.querySelector<HTMLElement>('.modal') ?? top).dispatchEvent(escape());
    e.preventDefault();
    return;
  }
  if (document.documentElement.classList.contains('pv-pseudo-full-on')) {
    window.dispatchEvent(escape());
    e.preventDefault();
    return;
  }
  const drawer = document.querySelector<HTMLElement>('.drawer-open .drawer');
  if (drawer) {
    drawer.dispatchEvent(escape());
    e.preventDefault();
  }
}

export function handleAndroidBack(): Disposable {
  window.addEventListener('gameide:back', closeTopLayer);

  let disposed = false;
  let unregister: (() => Promise<void> | void) | null = null;
  onBackButtonPress(({ canGoBack }) => {
    if (!window.dispatchEvent(new CustomEvent('gameide:back', { cancelable: true }))) return;
    if (canGoBack) { history.back(); return; }
    (window as unknown as { GameIDEAndroid?: { moveToBack(): void } }).GameIDEAndroid?.moveToBack();
  }).then((l) => { if (disposed) void l.unregister(); else unregister = () => l.unregister(); }, () => { /* not Android */ });

  return {
    dispose() {
      disposed = true;
      window.removeEventListener('gameide:back', closeTopLayer);
      void unregister?.();
    },
  };
}
