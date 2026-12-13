import { debug } from './debug';
import { events } from './events';
import { vfs } from './fs';
import { preview } from './preview-controller';
import { project } from './project';
import { registry } from './registry';
import { settings } from './settings';
import { workbench } from './workbench';
import type { ExtensionContext, Notifier } from './types';

let notifier: Notifier | null = null;
export function setNotifier(n: Notifier) { notifier = n; }
export const notify: Notifier = new Proxy({} as Notifier, {
  get: (_t, k) => (notifier as any)?.[k] ?? (() => undefined),
});

export function createContext(extensionId: string): ExtensionContext {
  return {
    extensionId,
    fs: vfs,
    events,
    project,
    workbench,
    preview,
    debug,
    settings,
    registry,
    notify,
    registerPanel: (p) => registry.addPanel(p),
    registerEditor: (e) => registry.addEditor(e),
    registerCommand: (c) => registry.addCommand(c),
    registerLanguageService: (s) => registry.addLanguageService(s),
    registerBuildTarget: (f, t) => registry.addBuildTarget(f, t),
    registerTemplate: (f, t) => registry.addTemplate(f, t),
    registerDocs: (f, d) => registry.addDocs(f, d),
  };
}
