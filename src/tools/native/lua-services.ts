/**
 * StyLua (format) and selene (lint) running natively in Rust, exposed as a
 * LanguageService for every Lua framework. Registered per framework so the
 * formatter wins over the core one (framework services are tried first).
 */
import type { Diagnostic, Disposable, ExtensionContext, LanguageService } from '../../core/types';
import { native } from './bridge';
import { LOVE_FRAMEWORKS, SOLAR_FRAMEWORKS } from './engines';

/** framework id -> selene std */
function stdFor(framework: string): string {
  if (LOVE_FRAMEWORKS.includes(framework)) return 'luajit';
  if (SOLAR_FRAMEWORKS.includes(framework)) return 'lua51';
  return 'lua51';
}

/** engine globals not always present in the docs */
const EXTRA_GLOBALS: Record<string, string[]> = {
  love2d: ['love'],
  love: ['love'],
  solar2d: ['display', 'native', 'Runtime', 'system', 'timer', 'transition', 'audio', 'media', 'physics', 'network', 'graphics', 'easing', 'composer', 'widget', 'store', 'ads', 'lfs', 'crypto', 'json', 'socket', 'sqlite3', 'zip'],
  corona: ['display', 'native', 'Runtime', 'system', 'timer', 'transition', 'audio', 'media', 'physics', 'network', 'graphics', 'easing'],
};

/** selene rules that are only style noise for game code (one-line `if … then … end` is idiomatic) */
const DEFAULT_RULES: Record<string, string> = { multiple_statements: 'allow' };

export function registerLuaServices(ctx: ExtensionContext): Disposable {
  const done = new Map<string, Disposable>();
  const globalsCache = new Map<string, Promise<string[]>>();

  const globalsFor = (fw: string) => {
    let p = globalsCache.get(fw);
    if (!p) {
      p = ctx.registry.getDocs(fw).then((docs) => {
        const set = new Set(EXTRA_GLOBALS[fw] ?? []);
        for (const d of docs) {
          const top = d.name.split(/[.:]/)[0];
          // only lowercase-dotted module roots and PascalCase singletons (Runtime)
          if (top && /^[A-Za-z_]\w*$/.test(top) && (d.name.includes('.') || d.kind === 'module')) set.add(top);
        }
        return [...set];
      }).catch(() => EXTRA_GLOBALS[fw] ?? []);
      globalsCache.set(fw, p);
    }
    return p;
  };

  const make = (fw: string): LanguageService => ({
    id: `native.stylua-selene.${fw}`,
    language: 'lua',
    framework: fw,
    // getter: when disabled the core formatter is used instead
    get format() {
      if (!ctx.settings.get('native.format.enabled', true)) return undefined;
      return (text: string, opts: { tabSize: number; useTabs: boolean }) =>
        native.luaFormat(text, { tabSize: opts.tabSize, useTabs: opts.useTabs, columnWidth: ctx.settings.get<number>('native.format.columnWidth', 120) });
    },
    async diagnose(file, text): Promise<Diagnostic[]> {
      if (!ctx.settings.get('native.lint.enabled', true) || file.endsWith('__gameide_debug.lua')) return [];
      const lints = { ...DEFAULT_RULES, ...(ctx.settings.get<Record<string, string>>('native.lint.rules', {}) ?? {}) };
      const items = await native.luaLint(text, { std: stdFor(fw), globals: await globalsFor(fw), lints });
      // syntax errors are already reported by the core Lua service
      return items.filter((d) => d.code !== 'syntax').map((d) => ({
        file, from: d.from, to: d.to, severity: d.severity, message: d.message, source: `selene(${d.code})`,
      }));
    },
  });

  const scan = () => {
    for (const fw of ctx.registry.frameworks.values()) {
      if (fw.language !== 'lua' || done.has(fw.id)) continue;
      done.set(fw.id, ctx.registerLanguageService(make(fw.id)));
    }
  };
  scan();
  const sub = ctx.events.on('registry:changed', scan);
  return { dispose() { sub.dispose(); for (const d of done.values()) d.dispose(); done.clear(); } };
}
