import { events } from './events';
import type {
  ApiDoc, BuildTarget, CommandContribution, Disposable, EditorContribution, Extension,
  FrameworkExtension, LanguageService, PanelContribution, ProjectTemplate, ToolExtension, RuntimeFactory,
} from './types';

function removable<T>(arr: T[], item: T): Disposable {
  arr.push(item);
  events.emit('registry:changed', {});
  return { dispose() { const i = arr.indexOf(item); if (i >= 0) arr.splice(i, 1); events.emit('registry:changed', {}); } };
}

/**
 * Central registry of everything extensions contribute. The core only talks
 * to frameworks through this object, never through direct imports.
 */
export class Registry {
  readonly frameworks = new Map<string, FrameworkExtension>();
  readonly tools = new Map<string, ToolExtension>();
  readonly panels: PanelContribution[] = [];
  readonly editors: EditorContribution[] = [];
  readonly commands: CommandContribution[] = [];
  readonly languageServices: LanguageService[] = [];
  readonly buildTargets: { framework: string; target: BuildTarget }[] = [];
  readonly templates: { framework: string; template: ProjectTemplate }[] = [];
  private docs = new Map<string, ApiDoc[]>();
  private docsLoading = new Map<string, Promise<ApiDoc[]>>();
  /** external (runtime-loaded) extensions: id -> source url */
  readonly external = new Map<string, string>();

  addExtension(ext: Extension): void {
    if (ext.kind === 'framework') {
      this.frameworks.set(ext.id, ext);
      for (const s of ext.languageServices ?? []) this.languageServices.push({ ...s, framework: s.framework ?? ext.id });
      for (const t of ext.buildTargets ?? []) this.buildTargets.push({ framework: ext.id, target: t });
      for (const t of ext.templates) this.templates.push({ framework: ext.id, template: t });
    } else {
      this.tools.set(ext.id, ext);
    }
    events.emit('registry:changed', {});
  }

  addPanel(p: PanelContribution) { return removable(this.panels, p); }
  addEditor(e: EditorContribution) { return removable(this.editors, e); }
  addCommand(c: CommandContribution) { return removable(this.commands, c); }
  addLanguageService(s: LanguageService) { return removable(this.languageServices, s); }
  addBuildTarget(framework: string, target: BuildTarget) { return removable(this.buildTargets, { framework, target }); }
  addTemplate(framework: string, template: ProjectTemplate) { return removable(this.templates, { framework, template }); }
  addDocs(framework: string, docs: ApiDoc[]): Disposable {
    const list = this.docs.get(framework) ?? [];
    list.push(...docs);
    this.docs.set(framework, list);
    this.index.delete(framework);
    return { dispose: () => { for (const d of docs) { const i = list.indexOf(d); if (i >= 0) list.splice(i, 1); } this.index.delete(framework); } };
  }

  /** all docs for a framework (lazy-loads the extension's docs once) */
  async getDocs(framework: string): Promise<ApiDoc[]> {
    const ext = this.frameworks.get(framework);
    if (ext?.docs && !this.docsLoading.has(framework)) {
      const p = (async () => {
        const d = typeof ext.docs === 'function' ? await ext.docs() : ext.docs!;
        this.addDocs(framework, d);
        return d;
      })();
      this.docsLoading.set(framework, p);
    }
    await this.docsLoading.get(framework);
    return this.docs.get(framework) ?? [];
  }

  private index = new Map<string, Map<string, ApiDoc>>();
  async findDoc(framework: string, name: string): Promise<ApiDoc | undefined> {
    if (!this.index.has(framework)) {
      const m = new Map<string, ApiDoc>();
      for (const d of await this.getDocs(framework)) m.set(d.name, d);
      this.index.set(framework, m);
    }
    return this.index.get(framework)!.get(name);
  }

  servicesFor(language: string, framework: string | null): LanguageService[] {
    return this.languageServices.filter((s) => s.language === language && (!s.framework || s.framework === framework));
  }

  editorFor(path: string): EditorContribution | undefined {
    const lower = path.toLowerCase();
    return this.editors
      .filter((e) => e.extensions.some((x) => lower.endsWith(x)))
      .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))[0];
  }

  targetsFor(framework: string): BuildTarget[] {
    return this.buildTargets.filter((b) => b.framework === framework || b.framework === '*').map((b) => b.target);
  }
}

export const registry = new Registry();

/* ---- built-in discovery: every folder is an independent extension ---- */
const frameworkModules = import.meta.glob<{ default: FrameworkExtension }>('../extensions/*/index.ts');
const toolModules = import.meta.glob<{ default: ToolExtension }>('../tools/*/index.ts');

let lateHandler: ((ext: Extension) => void) | null = null;
/** called for extensions whose module finished loading after startup */
export function onLateExtension(fn: (ext: Extension) => void) { lateHandler = fn; }

export async function discoverBuiltins(): Promise<Extension[]> {
  const out: Extension[] = [];
  const load = async (mods: Record<string, () => Promise<{ default: Extension }>>) => {
    await Promise.all(Object.entries(mods).map(async ([path, imp]) => {
      // A slow import (cold dev server, slow phone) must not block startup NOR be
      // dropped: after 10 s the IDE starts without it and it is activated as soon
      // as it arrives (see onLateExtension).
      const pending = imp();
      const SLOW = Symbol('slow');
      try {
        const m = await Promise.race([pending, new Promise<typeof SLOW>((r) => setTimeout(() => r(SLOW), 10000))]);
        if (m === SLOW) {
          console.warn(`Extensão ${path} lenta para carregar; será ativada quando terminar`);
          pending.then((late) => { if (late?.default) lateHandler?.(late.default); }, (e) => console.error(`Failed to load extension ${path}`, e));
        } else if (m?.default) out.push(m.default);
      } catch (e) {
        console.error(`Failed to load extension ${path}`, e);
      }
    }));
  };
  await load(frameworkModules as any);
  await load(toolModules as any);
  return out;
}

/** Runtime factories, imported only inside the preview iframe. */
export const runtimeModules = import.meta.glob<{ default: RuntimeFactory }>('../extensions/*/runtime/index.ts');

export function runtimeLoaderFor(framework: string): (() => Promise<{ default: RuntimeFactory }>) | undefined {
  const key = Object.keys(runtimeModules).find((k) => k.split('/')[2] === framework);
  return key ? runtimeModules[key] : undefined;
}
