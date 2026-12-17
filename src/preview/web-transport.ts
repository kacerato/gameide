import { runtimeModules } from '../core/registry';
import { settings } from '../core/settings';
import type { BootRequest, PreviewCommand, PreviewMessage, PreviewTransport } from '../core/preview-protocol';

/**
 * Runs the game inside an iframe using the framework's web runtime
 * (src/extensions/<id>/runtime). Fast to start, supports hot reload and
 * debugging; API coverage depends on each runtime's emulation layer.
 */
export class WebTransport implements PreviewTransport {
  id = 'web';
  label = 'Preview web (emulado)';
  presentation = 'embedded' as const;
  notes = 'Executa no próprio app com as APIs do framework reimplementadas em WebAssembly/JS. Ideal para iterar rápido; para compatibilidade total use o runtime nativo.';
  private iframe: HTMLIFrameElement | null = null;
  private onMsg: ((e: MessageEvent) => void) | null = null;

  get frameworks(): string[] { return Object.keys(runtimeModules).map((k) => k.split('/')[2]); }

  async available() { return true; }

  boot(req: BootRequest, host: { el: HTMLElement; onMessage(m: PreviewMessage): void }): Promise<void> {
    this.dispose();
    const iframe = document.createElement('iframe');
    iframe.className = 'preview-frame';
    iframe.allow = 'fullscreen; gamepad; autoplay; accelerometer; gyroscope';
    iframe.src = new URL('preview.html', document.baseURI).href;
    this.iframe = iframe;
    return new Promise((resolve) => {
      this.onMsg = (e: MessageEvent) => {
        if (e.source !== iframe.contentWindow) return;
        const d = e.data;
        if (d?.type === 'frame:ready') {
          this.options({ scaleMode: settings.get('preview.scaleMode'), gamepad: settings.get('preview.virtualGamepad') });
          const files: Record<string, Uint8Array> = {};
          for (const [k, v] of req.files) files[k] = v;
          iframe.contentWindow!.postMessage({ type: 'boot', framework: req.framework, files, manifest: req.manifest, resolution: req.resolution, safeInsets: req.safeInsets, breakpoints: req.breakpoints, debug: req.debug, stopOnEntry: req.stopOnEntry }, '*');
          resolve();
        } else if (d?.type === 'runtime' || d?.type === 'response') host.onMessage(d);
      };
      addEventListener('message', this.onMsg);
      host.el.append(iframe);
    });
  }

  options(o: { scaleMode?: unknown; gamepad?: unknown }) {
    this.iframe?.contentWindow?.postMessage({ type: 'frame:options', ...o }, '*');
  }

  send(cmd: PreviewCommand): void { this.iframe?.contentWindow?.postMessage(cmd, '*'); }

  focus() { this.iframe?.focus(); }

  dispose(): void {
    if (this.onMsg) removeEventListener('message', this.onMsg);
    this.onMsg = null;
    this.iframe?.remove();
    this.iframe = null;
  }
}
