import { events } from './events';
import { project } from './project';
import { registry } from './registry';
import { settings } from './settings';
import type { BootRequest, PreviewCommand, PreviewMessage, PreviewTransport } from './preview-protocol';
import { frameInsets } from './preview-safe-area';
import type { Disposable, Resolution, RuntimeEvent } from './types';

export type PreviewStatus = 'idle' | 'booting' | 'running' | 'paused' | 'stopped' | 'error';

export interface ResolutionPreset { label: string; width: number; height: number; group: string }

export const RESOLUTION_PRESETS: ResolutionPreset[] = [
  { group: 'Projeto', label: 'Resolução do projeto', width: 0, height: 0 },
  { group: 'Celular', label: 'Android pequeno 360×640', width: 360, height: 640 },
  { group: 'Celular', label: 'iPhone 13/14 390×844', width: 390, height: 844 },
  { group: 'Celular', label: 'iPhone SE 375×667', width: 375, height: 667 },
  { group: 'Celular', label: 'Pixel 7 412×915', width: 412, height: 915 },
  { group: 'Celular', label: 'Galaxy S20 360×800', width: 360, height: 800 },
  { group: 'Celular', label: 'Ultralongo 22:9 360×880', width: 360, height: 880 },
  { group: 'Tablet', label: 'iPad 810×1080', width: 810, height: 1080 },
  { group: 'Tablet', label: 'Tablet Android 800×1280', width: 800, height: 1280 },
  { group: 'Desktop', label: 'HD 1280×720', width: 1280, height: 720 },
  { group: 'Desktop', label: 'Full HD 1920×1080', width: 1920, height: 1080 },
  { group: 'Retro', label: 'Pixel art 320×180', width: 320, height: 180 },
  { group: 'Retro', label: 'GBA 240×160', width: 240, height: 160 },
];

/**
 * Owns the lifecycle of the running game. UI (preview panel, debugger,
 * profiler) talks only to this controller; the controller talks to the
 * selected transport.
 */
interface PreviewOptions { stopOnEntry?: boolean; transportId?: string; sceneFiles?: ReadonlyMap<string, Uint8Array> }

export class PreviewController {
  private sceneFiles?: PreviewOptions['sceneFiles'];
  status: PreviewStatus = 'idle';
  transports: PreviewTransport[] = [];
  active: PreviewTransport | null = null;
  resolution: Resolution | null = null; // null = project resolution
  private frameMargins?: { height: number; top: number; bottom: number };
  landscape: boolean | null = null; // null = project orientation
  debugMode = true;
  private host: HTMLElement | null = null;
  private reqId = 1;
  private pending = new Map<number, { resolve(v: any): void; reject(e: Error): void }>();

  registerTransport(t: PreviewTransport): Disposable {
    this.transports.push(t);
    events.emit('preview:transports', {});
    return { dispose: () => { this.transports = this.transports.filter((x) => x !== t); events.emit('preview:transports', {}); } };
  }

  /** element where embedded transports render (set by the preview panel) */
  attach(el: HTMLElement | null) { this.host = el; }

  preferredTransportId(): string { return settings.get<string>('preview.transport', 'web')!; }

  async transportsFor(framework: string): Promise<PreviewTransport[]> {
    const out: PreviewTransport[] = [];
    for (const t of this.transports) {
      if (t.frameworks !== '*' && !t.frameworks.includes(framework)) continue;
      try { if (await t.available()) out.push(t); } catch { /* ignore */ }
    }
    return out;
  }

  effectiveResolution(): Resolution {
    const m = project.manifest!;
    let r = this.resolution && this.resolution.width ? { ...this.resolution } : { ...m.resolution };
    const wantLandscape = this.landscape ?? m.orientation === 'landscape';
    if (wantLandscape !== r.width > r.height && r.width !== r.height) r = { width: r.height, height: r.width };
    return r;
  }

  async start(opts: PreviewOptions = {}): Promise<void> {
    if (!project.isOpen) throw new Error('Nenhum projeto aberto');
    this.stop();
    const fw = project.manifest!.framework;
    const avail = await this.transportsFor(fw);
    const want = opts.transportId ?? this.preferredTransportId();
    const t = opts.sceneFiles ? avail.find((x) => x.id === 'web') : (avail.find((x) => x.id === want) ?? avail[0]);
    if (!t) throw new Error(`Nenhum runtime disponível para ${registry.frameworks.get(fw)?.name ?? fw}`);
    const files = await project.snapshot();
    for (const [path, data] of opts.sceneFiles ?? []) files.set(path, data);
    this.sceneFiles = opts.sceneFiles;
    this.active = t;
    this.setStatus('booting');
    events.emit('preview:starting', { transport: t.id });
    const req: BootRequest = {
      framework: fw,
      files,
      manifest: opts.sceneFiles ? { ...project.manifest!, entry: 'main.lua' } : project.manifest!,
      resolution: this.effectiveResolution(),
      safeInsets: this.frameMargins && frameInsets(this.effectiveResolution(), this.frameMargins),
      breakpoints: (await import('./debug')).debug.allBreakpoints(),
      debug: this.debugMode,
      stopOnEntry: !!opts.stopOnEntry,
    };
    try {
      await t.boot(req, { el: this.host ?? document.body, onMessage: (m) => this.onMessage(m) });
    } catch (e: any) {
      this.setStatus('error');
      this.onMessage({ type: 'runtime', event: { type: 'error', message: String(e?.message ?? e), fatal: true } });
      throw e;
    }
  }

  stop(): void {
    this.sceneFiles = undefined;
    if (!this.active) return;
    try { this.active.send({ type: 'stop' }); this.active.dispose(); } catch (e) { console.error(e); }
    this.active = null;
    for (const p of this.pending.values()) p.reject(new Error('runtime stopped'));
    this.pending.clear();
    this.setStatus('stopped');
  }

  async restart(): Promise<void> { await this.start({ transportId: this.active?.id, sceneFiles: this.sceneFiles }); }

  send(cmd: PreviewCommand): void { this.active?.send(cmd); }
  pause() { this.send({ type: 'pause' }); }
  resume() { this.send({ type: 'resume' }); }

  request<T>(make: (id: number) => PreviewCommand, timeoutMs = 5000): Promise<T> {
    if (!this.active) return Promise.reject(new Error('runtime não está rodando'));
    const id = this.reqId++;
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error('timeout')); }, timeoutMs);
      this.pending.set(id, { resolve: (v) => { clearTimeout(timer); resolve(v); }, reject: (e) => { clearTimeout(timer); reject(e); } });
      this.send(make(id));
    });
  }

  private reloadQueue = new Map<string, Uint8Array>();
  private reloadTimer: ReturnType<typeof setTimeout> | undefined;

  /**
   * Files that never reach the running game: changing them must not reload or
   * restart it (docs, build outputs, dev tools, notes). Projects can add path
   * prefixes in gameide.json -> settings.previewIgnore.
   */
  static ignored(path: string): boolean {
    if (/^(docs|builds|tools|\.git|bin|obj|node_modules)\//.test(path) || /\.(md|txt)$/i.test(path)) return true;
    const extra = project.manifest?.settings?.previewIgnore;
    return Array.isArray(extra) && extra.some((p) => typeof p === 'string' && path.startsWith(p));
  }

  /** queue changed files; many writes in a burst become ONE hot reload or restart */
  async hotReload(changed: { path: string; data: Uint8Array }[]): Promise<void> {
    if (!this.active || (this.status !== 'running' && this.status !== 'paused')) return;
    for (const c of changed) if (!PreviewController.ignored(c.path)) this.reloadQueue.set(c.path, c.data);
    if (!this.reloadQueue.size) return;
    clearTimeout(this.reloadTimer);
    this.reloadTimer = setTimeout(() => void this.flushReload(), 250);
  }

  private async flushReload() {
    const changed = [...this.reloadQueue].map(([path, data]) => ({ path, data }));
    this.reloadQueue.clear();
    if (!changed.length || !this.active) return;
    const caps = registry.frameworks.get(project.manifest!.framework)?.runtime.capabilities;
    if (this.sceneFiles) return; // Preserve the scene snapshot until explicitly tested again.
    if (caps?.hotReload && settings.get('preview.hotReload')) this.send({ type: 'hotReload', changed });
    else if (settings.get('preview.autoRestart')) await this.restart();
  }

  clearFrameMargins() { this.frameMargins = undefined; }

  setResolution(r: Resolution | null, margins?: { height: number; top: number; bottom: number }) {
    this.resolution = r;
    this.frameMargins = margins;
    const resolution = this.effectiveResolution();
    if (this.active) this.send({ type: 'resize', resolution, safeInsets: margins && frameInsets(resolution, margins) });
    events.emit('preview:resolution', resolution);
  }

  private setStatus(s: PreviewStatus) {
    this.status = s;
    events.emit('preview:status', s);
  }

  private onMessage(m: PreviewMessage) {
    if (m.type === 'response') {
      const p = this.pending.get(m.id);
      if (!p) return;
      this.pending.delete(m.id);
      m.error ? p.reject(new Error(m.error)) : p.resolve(m.result);
      return;
    }
    const ev: RuntimeEvent = m.event;
    switch (ev.type) {
      case 'started': this.setStatus('running'); break;
      case 'paused': this.setStatus('paused'); break;
      case 'resumed': this.setStatus('running'); break;
      case 'stopped': this.setStatus('stopped'); break;
      case 'error': if (ev.fatal) this.setStatus('error'); break;
    }
    events.emit('runtime:event', ev);
  }
}

export const preview = new PreviewController();
