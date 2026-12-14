/**
 * Plugins do build.settings no modo Rápido (Android). A IDE consulta o diretório
 * oficial (plugins.solar2d.com/plugins.json), baixa o pacote Android de cada plugin
 * (release do GitHub, com cache) e:
 *  - bibliotecas nativas (jniLibs/<abi>/lib*.so) vão para lib/<abi>/ do APK;
 *  - scripts Lua do plugin entram no resource.car;
 *  - plugins Java/Android (.aar/.jar + corona.gradle) precisam ser compilados para dex
 *    com o Gradle: não entram, e a IDE avisa pelo nome (modo Avançado resolve).
 */
import type { BuildContext } from '../../core/types';

export interface PluginFiles { libs: Record<string, Uint8Array>; lua: { name: string; data: Uint8Array }[]; skipped: string[] }

const DIRECTORY = 'https://plugins.solar2d.com/plugins.json';
const ENGINE_BUILD = '2026.3739';

/** plugins = { ["plugin.utf8"] = { publisherId = "com.coronalabs" }, ... } */
export function settingsPlugins(src: string): { name: string; publisher: string }[] {
  const block = /plugins\s*=\s*\{([\s\S]*?)\n\s*\}\s*,?/.exec(src)?.[1] ?? '';
  const out: { name: string; publisher: string }[] = [];
  for (const m of block.matchAll(/\[\s*["']([\w.-]+)["']\s*\]\s*=\s*\{([^}]*)\}/g)) {
    const publisher = /publisherId\s*=\s*["']([\w.-]+)["']/.exec(m[2])?.[1] ?? '';
    if (/supportedPlatforms\s*=\s*\{[^}]*android\s*=\s*false/.test(m[2])) continue;
    out.push({ name: m[1], publisher });
  }
  return out;
}

async function gunzip(d: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await new Response(new Blob([d as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

function untar(t: Uint8Array): Map<string, Uint8Array> {
  const out = new Map<string, Uint8Array>();
  const td = new TextDecoder();
  let p = 0;
  while (p + 512 <= t.length) {
    const h = t.subarray(p, p + 512);
    if (h.every((b) => b === 0)) break;
    const str = (a: number, n: number) => td.decode(h.subarray(a, a + n)).replace(/\0.*$/s, '');
    const name = (str(345, 155) ? str(345, 155) + '/' : '') + str(0, 100);
    const size = parseInt(str(124, 12).trim() || '0', 8);
    const type = String.fromCharCode(h[156]);
    if (type === '0' || type === '\0') out.set(name.replace(/^\.\//, ''), t.slice(p + 512, p + 512 + size));
    p += 512 + Math.ceil(size / 512) * 512;
  }
  return out;
}

let directory: Promise<Record<string, Record<string, Record<string, { r?: string; v?: Record<string, string[]>; e?: string }>>>> | null = null;

export async function pluginFiles(ctx: BuildContext, settingsSrc: string): Promise<PluginFiles> {
  const wanted = settingsPlugins(settingsSrc);
  const result: PluginFiles = { libs: {}, lua: [], skipped: [] };
  if (!wanted.length) return result;
  directory ??= fetch(DIRECTORY).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }).catch((e) => { directory = null; throw e; });
  const dir = await directory;
  for (const { name, publisher } of wanted) {
    let owner = '', entry: { r?: string; v?: Record<string, string[]>; e?: string } | undefined;
    for (const [o, pubs] of Object.entries(dir)) { const e = pubs[publisher]?.[name]; if (e) { owner = o; entry = e; break; } }
    if (!entry) { result.skipped.push(`${name}: não está no diretório de plugins do Solar2D`); continue; }
    if (entry.e || !entry.r || !entry.v) { result.skipped.push(`${name}: ${(entry.e ?? 'sem download público').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')}`); continue; }
    const versions = Object.keys(entry.v).filter((v) => entry!.v![v].includes('android') && v <= ENGINE_BUILD).sort();
    const ver = versions.at(-1);
    if (!ver) { result.skipped.push(`${name}: sem versão para Android`); continue; }
    const url = `https://github.com/${owner}/${publisher}-${name}/releases/download/${entry.r}/${ver}-android.tgz`;
    const files = untar(await gunzip(await ctx.runners!.download(url)));
    const names = [...files.keys()];
    if (names.some((f) => /\.(aar|jar)$/i.test(f) || f === 'corona.gradle')) {
      result.skipped.push(`${name}: plugin Java/Android (${names.filter((f) => /\.(aar|jar)$/i.test(f)).join(', ') || 'corona.gradle'}), precisa do Gradle`);
      continue;
    }
    let libs = 0, lua = 0;
    for (const [f, data] of files) {
      const so = /^jniLibs\/([\w-]+)\/(lib[\w.-]+\.so)$/.exec(f);
      if (so) { result.libs[`lib/${so[1]}/${so[2]}`] = data; libs++; continue; }
      if (/\.lua$/i.test(f) && f !== 'metadata.lua') {
        const mod = f.replace(/^(lua\/)?/, '').replace(/\.lua$/i, '').split('/').join('.');
        result.lua.push({ name: mod + '.lu', data }); lua++;
      }
    }
    ctx.log(`Plugin ${name} (${publisher}, ${ver}): ${libs} biblioteca(s) nativa(s), ${lua} script(s) Lua`);
  }
  return result;
}
