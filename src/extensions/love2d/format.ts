import type { ApiDoc, Disposable, ExtensionContext } from '../../core/types';

/**
 * Formatting / linting with real tools.
 *
 * StyLua (format) and selene (lint) are Rust programs. They run natively
 * through the Tauri backend (src/tools/native/lua-services.ts registers a
 * LanguageService with `format` = StyLua and `diagnose` = selene for every
 * Lua framework). In the browser build there is no WASM build of either tool
 * installed, so the core Lua formatter + the LÖVE lint in ./lint.ts are used.
 *
 * Plan for the web build (needs new dependencies, see report):
 *   - StyLua: `@johnnymorganz/stylua` (official wasm-bindgen build, ~1 MB):
 *       import init, { formatCode, Config } from '@johnnymorganz/stylua/web';
 *     -> register a LanguageService { language: 'lua', framework: 'love2d', format }.
 *   - selene: no official WASM package; compile `selene-lib` with wasm-bindgen
 *     (crate features: no default, `roblox` off) and expose lint(code, std yml).
 *
 * This module already provides what selene needs for LÖVE: a std library
 * definition generated from our ApiDoc list (`love.yml`) and a `selene.toml`.
 * Command: "LÖVE: gerar configuração do selene".
 */

export function seleneStdYaml(docs: ApiDoc[]): string {
  const lines = ['---', 'base: luajit', 'name: love', 'globals:'];
  const seen = new Set<string>();
  for (const d of docs) {
    if (d.kind === 'method' || d.name.includes(':')) continue;
    if (!d.name.startsWith('love.') || seen.has(d.name)) continue;
    seen.add(d.name);
    if (d.isCallback) {
      lines.push(`  ${d.name}:`, '    property: override-fields');
      continue;
    }
    if (d.kind === 'function') {
      lines.push(`  ${d.name}:`, '    args:');
      const params = d.params ?? [];
      if (!params.length) lines.splice(lines.length - 1, 1, '    args: []');
      for (const p of params) {
        lines.push('      - type: any');
        if (p.optional || p.default !== undefined || p.name === '...') lines.push('        required: false');
        if (p.name === '...') lines[lines.length - 2] = '      - type: "..."';
      }
    } else if (d.kind === 'constant' || d.kind === 'variable' || d.kind === 'field') {
      lines.push(`  ${d.name}:`, '    property: read-only');
    }
  }
  lines.push('  love:', '    property: new-fields');
  return lines.join('\n') + '\n';
}

export const SELENE_TOML = `# Configuração do selene (linter Lua) para LÖVE
std = "love"

[rules]
unused_variable = "warn"
shadowing = "allow"
global_usage = "allow"
`;

export function registerFormatterCommands(ctx: ExtensionContext): Disposable {
  return ctx.registerCommand({
    id: 'love2d.seleneConfig',
    title: 'LÖVE: gerar configuração do selene (love.yml + selene.toml)',
    category: 'LÖVE',
    async run(c) {
      if (!c.project.isOpen || c.project.manifest?.framework !== 'love2d') { c.notify.warn('Abra um projeto LÖVE primeiro.'); return; }
      const docs = await c.registry.getDocs('love2d');
      const root = c.project.root!;
      await c.fs.write(`${root}/love.yml`, seleneStdYaml(docs));
      await c.fs.write(`${root}/selene.toml`, SELENE_TOML);
      c.notify.info('love.yml e selene.toml criados. O lint nativo (selene) passa a reconhecer a API do LÖVE.');
    },
  });
}
