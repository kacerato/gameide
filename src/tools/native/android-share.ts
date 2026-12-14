/**
 * Android: the WebView silently ignores `<a download href="blob:…">`. Downloads
 * (build artifacts, keystores, exports…) are written to the app cache through
 * the Rust backend and handed to the system share sheet (MainActivity's
 * `GameIDEAndroid.shareFile`), from where the user saves or sends them.
 */
import type { Disposable } from '../../core/types';
import { syncTo } from './workspace';

interface AndroidBridge { cacheDir(): string; shareFile(path: string, mime: string): boolean }
const bridge = () => (window as unknown as { GameIDEAndroid?: AndroidBridge }).GameIDEAndroid;

const safeName = (n: string) => n.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'arquivo';

async function share(href: string, name: string): Promise<void> {
  const b = bridge();
  if (!b) throw new Error('compartilhamento indisponível');
  const blob = await (await fetch(href)).blob();
  const dir = b.cacheDir().replace(/\/$/, '') + '/share';
  const file = safeName(name);
  await syncTo(dir, new Map([[file, new Uint8Array(await blob.arrayBuffer())]]), true);
  if (!b.shareFile(`${dir}/${file}`, blob.type || 'application/octet-stream')) throw new Error('não foi possível compartilhar ' + file);
}

export function handleAndroidDownloads(onError: (msg: string) => void): Disposable {
  const isBlobDownload = (a: HTMLAnchorElement) => !!a.download && a.href.startsWith('blob:');
  const run = (a: HTMLAnchorElement) => void share(a.href, a.download).catch((e) => onError(String(e?.message ?? e)));

  // programmatic a.click() on a detached anchor (the common download helper)
  const origClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
    if (isBlobDownload(this) && bridge()) { run(this); return; }
    return origClick.call(this);
  };
  // anchors in the page clicked by the user
  const onClick = (e: MouseEvent) => {
    const a = (e.target as Element | null)?.closest?.('a');
    if (a && isBlobDownload(a) && bridge()) { e.preventDefault(); run(a); }
  };
  document.addEventListener('click', onClick, true);
  return {
    dispose() {
      HTMLAnchorElement.prototype.click = origClick;
      document.removeEventListener('click', onClick, true);
    },
  };
}
