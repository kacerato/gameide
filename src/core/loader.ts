import { createContext } from './context';
import { registry, discoverBuiltins, onLateExtension } from './registry';
import type { Extension } from './types';

const KEY = 'gameide.externalExtensions';

/** Activate an extension: register contributions and call activate(). */
export async function activate(ext: Extension): Promise<void> {
  registry.addExtension(ext);
  // one slow or broken extension must never block the IDE from starting
  const timeout = new Promise<'timeout'>((r) => setTimeout(() => r('timeout'), 4000));
  try {
    const r = await Promise.race([Promise.resolve(ext.activate?.(createContext(ext.id))), timeout]);
    if (r === 'timeout') console.warn(`activate ${ext.id} demorou mais de 4s; seguindo sem esperar`);
  } catch (e) { console.error(`activate ${ext.id} failed`, e); }
}

/**
 * Load a third-party extension (ES module whose default export is an
 * Extension) from a URL or from a blob URL created from a downloaded file.
 */
export async function loadExternalExtension(url: string, persist = true): Promise<Extension> {
  const mod = await import(/* @vite-ignore */ url);
  const ext = mod.default as Extension;
  if (!ext?.id || !ext.kind) throw new Error('Módulo não exporta uma extensão válida (default export com id e kind)');
  if (registry.frameworks.has(ext.id) || registry.tools.has(ext.id)) throw new Error(`Extensão ${ext.id} já instalada`);
  await activate(ext);
  registry.external.set(ext.id, url);
  if (persist && !url.startsWith('blob:')) {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]') as { id: string; url: string }[];
    localStorage.setItem(KEY, JSON.stringify([...list.filter((x) => x.id !== ext.id), { id: ext.id, url }]));
  }
  return ext;
}

export async function loadAllExtensions(): Promise<void> {
  onLateExtension((ext) => { if (!registry.frameworks.has(ext.id) && !registry.tools.has(ext.id)) void activate(ext); });
  const builtins = await discoverBuiltins();
  // frameworks first so tools can see them on activate
  builtins.sort((a, b) => (a.kind === b.kind ? a.id.localeCompare(b.id) : a.kind === 'framework' ? -1 : 1));
  for (const ext of builtins) await activate(ext);
  const external = JSON.parse(localStorage.getItem(KEY) || '[]') as { id: string; url: string }[];
  for (const { url } of external) {
    try { await loadExternalExtension(url, false); } catch (e) { console.warn('external extension failed', url, e); }
  }
}
