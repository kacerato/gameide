/**
 * Dependências do projeto (`manifest.dependencies`, nome -> versão/url):
 *  - Lua:     "hump": "https://github.com/vrld/hump#HEAD"   arquivos em lib/
 *  - NuGet:   "MonoGame.Extended": "6.1.1"                   PackageReference no .csproj
 *  - Solar2D: "plugin.utf8": "solar2d-plugin:com.coronalabs" entrada em build.settings
 */
import type { ExtensionContext } from '../../core/types';
import { fetchChecked, type CatalogEntry, type CatalogIndex, type LuaLibrary, type NugetLibrary } from './catalog';

export type DepKind = 'lua' | 'nuget' | 'plugin';

export interface DepRow { name: string; value: string; kind: DepKind; entry?: CatalogEntry; files: string[]; missing: string[] }

export function depKind(value: string, framework: string | undefined): DepKind {
  if (value.startsWith('solar2d-plugin:')) return 'plugin';
  if (/^https?:\/\//.test(value)) return 'lua';
  return framework === 'monogame' ? 'nuget' : 'lua';
}

/** entrada de catálogo que corresponde a uma dependência instalada */
export function entryFor(index: CatalogIndex | null, name: string): CatalogEntry | undefined {
  return index?.entries.find((e) => (e.type === 'library' && (e.name === name || (e.library?.kind === 'nuget' && e.library.package === name)))
    || (e.type === 'plugin' && e.plugin?.name === name));
}

export function luaFilesFor(name: string, value: string, entry?: CatalogEntry): { url: string; path: string }[] {
  if (entry?.library?.kind === 'lua') return entry.library.files;
  if (/^https?:\/\/.+\.lua$/i.test(value)) return [{ url: value, path: `lib/${name}.lua` }];
  return [];
}

export async function listDeps(ctx: ExtensionContext, index: CatalogIndex | null): Promise<DepRow[]> {
  const m = ctx.project.manifest;
  if (!m) return [];
  const out: DepRow[] = [];
  for (const [name, value] of Object.entries(m.dependencies ?? {})) {
    const kind = depKind(value, m.framework);
    const entry = entryFor(index, name);
    const files = kind === 'lua' ? luaFilesFor(name, value, entry).map((f) => f.path) : [];
    const missing: string[] = [];
    for (const f of files) if (!(await ctx.fs.exists(ctx.project.abs(f)))) missing.push(f);
    out.push({ name, value, kind, entry, files, missing });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

async function setDep(ctx: ExtensionContext, name: string, value: string | null) {
  const deps = { ...(ctx.project.manifest?.dependencies ?? {}) };
  if (value == null) delete deps[name]; else deps[name] = value;
  await ctx.project.saveManifest({ dependencies: deps });
}

/* ------------------------------------------------------------------ Lua */

export async function downloadFiles(files: { url: string; path: string }[], onProgress?: (f: number, label: string) => void): Promise<{ path: string; data: Uint8Array }[]> {
  const out: { path: string; data: Uint8Array }[] = [];
  for (let i = 0; i < files.length; i++) {
    onProgress?.(i / files.length, files[i].path);
    const r = await fetchChecked(files[i].url);
    out.push({ path: files[i].path, data: new Uint8Array(await r.arrayBuffer()) });
  }
  onProgress?.(1, 'ok');
  return out;
}

export async function installLua(ctx: ExtensionContext, name: string, value: string, files: { url: string; path: string }[]): Promise<void> {
  if (!files.length) throw new Error('A biblioteca não lista arquivos para baixar.');
  const p = ctx.notify.progress(`Baixando ${name}`);
  try {
    // baixa tudo antes de escrever: falha de rede não deixa a lib pela metade
    const data = await downloadFiles(files, (f, l) => p.update(f, `${name}: ${l}`));
    for (const d of data) await ctx.fs.write(ctx.project.abs(d.path), d.data);
    await setDep(ctx, name, value);
    p.done(`${name} instalado em ${commonDir(files.map((f) => f.path))}`);
  } catch (e) { p.done(); throw e; }
}

export async function removeLua(ctx: ExtensionContext, row: DepRow): Promise<void> {
  for (const f of row.files) { try { await ctx.fs.remove(ctx.project.abs(f)); } catch { /* já não existe */ } }
  // remove pastas que ficaram vazias (lib/hump)
  const dirs = [...new Set(row.files.map((f) => f.split('/').slice(0, -1).join('/')).filter((d) => d && d !== 'lib'))];
  for (const d of dirs) { try { const abs = ctx.project.abs(d); if (!(await ctx.fs.p.readdir(abs)).length) await ctx.fs.remove(abs); } catch { /* ok */ } }
  await setDep(ctx, row.name, null);
}

function commonDir(paths: string[]): string {
  if (paths.length === 1) return paths[0];
  const parts = paths[0].split('/');
  let i = 0;
  while (i < parts.length - 1 && paths.every((p) => p.split('/')[i] === parts[i])) i++;
  return parts.slice(0, i).join('/') + '/';
}

/* ---------------------------------------------------------------- NuGet */

export async function findCsproj(ctx: ExtensionContext): Promise<string | null> {
  const files = (await ctx.project.context()?.listFiles()) ?? [];
  const list = files.filter((f) => f.endsWith('.csproj')).sort((a, b) => a.split('/').length - b.split('/').length);
  return list[0] ?? null;
}

export function addPackageReference(xml: string, pkg: string, version: string): string {
  const esc = pkg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const existing = new RegExp(`<PackageReference\\s+Include="${esc}"[^>]*?(/>|>[\\s\\S]*?</PackageReference>)`, 'i');
  const line = `<PackageReference Include="${pkg}" Version="${version}" />`;
  if (existing.test(xml)) return xml.replace(existing, line);
  const first = /^([ \t]*)<PackageReference/im.exec(xml);
  if (first) return xml.slice(0, first.index) + first[1] + line + '\n' + xml.slice(first.index);
  const end = xml.lastIndexOf('</Project>');
  if (end < 0) throw new Error('.csproj inválido: falta </Project>');
  return xml.slice(0, end) + `  <ItemGroup>\n    ${line}\n  </ItemGroup>\n` + xml.slice(end);
}

export function removePackageReference(xml: string, pkg: string): string {
  const esc = pkg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let out = xml.replace(new RegExp(`[ \\t]*<PackageReference\\s+Include="${esc}"[^>]*?(/>|>[\\s\\S]*?</PackageReference>)[ \\t]*\\r?\\n?`, 'i'), '');
  out = out.replace(/[ \t]*<ItemGroup>\s*<\/ItemGroup>[ \t]*\r?\n?/g, '');
  return out;
}

/** versões publicadas no nuget.org (API flat container, com CORS) */
export async function nugetVersions(pkg: string): Promise<string[]> {
  const r = await fetchChecked(`https://api.nuget.org/v3-flatcontainer/${pkg.toLowerCase()}/index.json`, 10000);
  const j = await r.json() as { versions: string[] };
  return j.versions ?? [];
}

export async function installNuget(ctx: ExtensionContext, lib: NugetLibrary | { package: string; version: string }): Promise<void> {
  const csproj = await findCsproj(ctx);
  if (!csproj) throw new Error('Nenhum .csproj encontrado no projeto.');
  const abs = ctx.project.abs(csproj);
  await ctx.fs.write(abs, addPackageReference(await ctx.fs.readText(abs), lib.package, lib.version));
  await setDep(ctx, lib.package, lib.version);
  ctx.notify.info(`${lib.package} ${lib.version} adicionado a ${csproj}. Será restaurado no próximo build (dotnet restore).`);
}

export async function removeNuget(ctx: ExtensionContext, pkg: string): Promise<void> {
  const csproj = await findCsproj(ctx);
  if (csproj) { const abs = ctx.project.abs(csproj); await ctx.fs.write(abs, removePackageReference(await ctx.fs.readText(abs), pkg)); }
  await setDep(ctx, pkg, null);
}

/* -------------------------------------------------------- Solar2D plugin */

export async function installPlugin(ctx: ExtensionContext, name: string, publisherId = 'com.coronalabs'): Promise<{ edited: boolean; snippet: string }> {
  const snippet = `["${name}"] = { publisherId = "${publisherId}" },`;
  const path = ctx.project.abs('build.settings');
  let edited = false;
  if (await ctx.fs.exists(path)) {
    let src = await ctx.fs.readText(path);
    if (!src.includes(`"${name}"`)) {
      const m = /plugins\s*=\s*\{/.exec(src);
      if (m) src = src.slice(0, m.index + m[0].length) + `\n    ${snippet}` + src.slice(m.index + m[0].length);
      else {
        const s = /settings\s*=\s*\{/.exec(src);
        if (s) src = src.slice(0, s.index + s[0].length) + `\n  plugins = {\n    ${snippet}\n  },` + src.slice(s.index + s[0].length);
      }
      if (m || /settings\s*=\s*\{/.test(src)) { await ctx.fs.write(path, src); edited = true; }
    } else edited = true;
  } else {
    await ctx.fs.write(path, `settings = {\n  plugins = {\n    ${snippet}\n  },\n}\n`);
    edited = true;
  }
  await setDep(ctx, name, `solar2d-plugin:${publisherId}`);
  return { edited, snippet };
}

export async function removePlugin(ctx: ExtensionContext, name: string): Promise<void> {
  const path = ctx.project.abs('build.settings');
  if (await ctx.fs.exists(path)) {
    const esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const src = await ctx.fs.readText(path);
    const out = src.replace(new RegExp(`[ \\t]*\\[\\s*"${esc}"\\s*\\]\\s*=\\s*\\{[^}]*\\}\\s*,?[ \\t]*\\r?\\n?`), '');
    if (out !== src) await ctx.fs.write(path, out);
  }
  await setDep(ctx, name, null);
}

/** Instala uma entrada de biblioteca/plugin do catálogo no projeto aberto. */
export async function installEntry(ctx: ExtensionContext, e: CatalogEntry): Promise<void> {
  if (!ctx.project.isOpen) throw new Error('Abra um projeto para instalar dependências.');
  if (e.type === 'plugin' && e.plugin) {
    const r = await installPlugin(ctx, e.plugin.name, e.plugin.publisherId);
    if (r.edited) ctx.notify.info(`${e.plugin.name} adicionado ao build.settings`);
    else ctx.notify.warn(`Não achei a tabela "settings" no build.settings. Adicione em plugins: ${r.snippet}`);
    return;
  }
  const lib = e.library;
  if (!lib) throw new Error('Entrada sem dados de biblioteca.');
  if (lib.kind === 'nuget') {
    let version = lib.version;
    try { const v = (await nugetVersions(lib.package)).filter((x) => !x.includes('-')); if (v.length) version = v[v.length - 1]; } catch { /* offline: usa a versão do índice */ }
    await installNuget(ctx, { package: lib.package, version });
  } else {
    await installLua(ctx, e.name, `${e.homepage ?? (lib as LuaLibrary).files[0].url}#${lib.version ?? 'HEAD'}`, (lib as LuaLibrary).files);
  }
}

/** baixa de novo arquivos Lua que faltam (ex.: depois de clonar um repo com lib/ no .gitignore) */
export async function restoreDeps(ctx: ExtensionContext, index: CatalogIndex | null): Promise<number> {
  let n = 0;
  for (const row of await listDeps(ctx, index)) {
    if (row.kind !== 'lua' || !row.missing.length) continue;
    const files = luaFilesFor(row.name, row.value, row.entry).filter((f) => row.missing.includes(f.path));
    for (const d of await downloadFiles(files)) { await ctx.fs.write(ctx.project.abs(d.path), d.data); n++; }
  }
  return n;
}
