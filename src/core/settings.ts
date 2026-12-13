import { events } from './events';

const DEFAULTS: Record<string, unknown> = {
  'editor.fontSize': 14,
  'editor.tabSize': 2,
  'editor.useTabs': false,
  'editor.wordWrap': typeof window !== 'undefined' && window.matchMedia('(max-width: 540px)').matches,
  'editor.lineNumbers': true,
  'editor.minimapOutline': true,
  'editor.formatOnSave': false,
  'editor.autoSave': true,
  'editor.accessoryBar': true,
  'preview.autoRestart': true,
  'preview.hotReload': true,
  'preview.showMetrics': true,
  'preview.virtualGamepad': false,
  'preview.scaleMode': 'fit', // fit | pixel | native
  'build.serverUrl': '',
  'git.authorName': '',
  'git.authorEmail': '',
  'git.corsProxy': 'https://cors.isomorphic-git.org',
  'ui.theme': 'dark',
  'ui.split': true,
  'ui.haptics': true,
  'editor.ligatures': false,
};

/** Persistent key/value settings (localStorage). Tokens are never stored here: use secrets. */
export class Settings {
  private data: Record<string, unknown>;
  constructor(private storageKey = 'gameide.settings') {
    try { this.data = JSON.parse(localStorage.getItem(storageKey) || '{}'); } catch { this.data = {}; }
  }
  get<T = unknown>(key: string, fallback?: T): T {
    if (key in this.data) return this.data[key] as T;
    if (key in DEFAULTS) return DEFAULTS[key] as T;
    return fallback as T;
  }
  set(key: string, value: unknown): void {
    this.data[key] = value;
    localStorage.setItem(this.storageKey, JSON.stringify(this.data));
    events.emit('settings:changed', { key, value });
  }
  /** register defaults from an extension */
  defaults(values: Record<string, unknown>): void {
    for (const [k, v] of Object.entries(values)) if (!(k in DEFAULTS)) DEFAULTS[k] = v;
  }
  keys(): string[] { return [...new Set([...Object.keys(DEFAULTS), ...Object.keys(this.data)])].sort(); }
}

export const settings = new Settings();
