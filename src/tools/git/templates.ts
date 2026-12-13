/** .gitignore padrão por framework e detecção de framework de um repositório clonado. */

const COMMON = ['# Sistema', '.DS_Store', 'Thumbs.db', 'desktop.ini', '', '# Editores', '.vscode/', '.idea/', '*.swp', ''];

const BY_FRAMEWORK: Record<string, string[]> = {
  love2d: ['# LÖVE', '*.love', 'build/', 'dist/', 'releases/', ''],
  solar2d: ['# Solar2D', 'build/', '*.apk', '*.aab', '*.ipa', '*.keystore', '*.jks', 'Sandbox/', ''],
  monogame: ['# MonoGame / .NET', 'bin/', 'obj/', '*.user', '*.suo', '.vs/', 'packages/', 'Content/bin/', 'Content/obj/', '*.keystore', '*.jks', ''],
};

export function defaultGitignore(framework: string | null | undefined): string {
  const fw = (framework && BY_FRAMEWORK[framework]) ?? ['# Builds', 'build/', 'dist/', ''];
  return [...COMMON, ...fw, '# Segredos', '*.keystore', '*.jks', '*.p12', '.env', ''].filter((l, i, a) => l === '' || a.indexOf(l) === i).join('\n');
}

/**
 * Descobre o framework pelos arquivos do repositório. `available` são os ids
 * de frameworks instalados (o core nunca depende de um framework específico).
 */
export function detectFramework(files: string[], readText: (p: string) => string | null, available: string[]): { framework: string; entry: string } {
  const set = new Set(files);
  const has = (id: string) => available.includes(id);
  const top = (name: string) => set.has(name) ? name : files.find((f) => f.endsWith('/' + name) && f.split('/').length === 2);
  const csproj = files.find((f) => f.endsWith('.csproj'));
  if (csproj && has('monogame')) {
    const src = readText(csproj) ?? '';
    const dir = csproj.includes('/') ? csproj.slice(0, csproj.lastIndexOf('/') + 1) : '';
    const entry = files.find((f) => f.startsWith(dir) && /Game1\.cs$/.test(f)) ?? files.find((f) => f.startsWith(dir) && f.endsWith('Program.cs')) ?? files.find((f) => f.endsWith('.cs')) ?? csproj;
    if (/MonoGame|FNA|KNI/i.test(src) || !has('love2d')) return { framework: 'monogame', entry };
  }
  const main = top('main.lua');
  if (main) {
    const solarMarkers = set.has('config.lua') || set.has('build.settings') || files.some((f) => f.endsWith('/build.settings'));
    const text = readText(main) ?? '';
    if (has('solar2d') && (solarMarkers || /\bdisplay\.new|\bcomposer\b|\bRuntime:addEventListener/.test(text))) return { framework: 'solar2d', entry: main };
    if (has('love2d')) return { framework: 'love2d', entry: main };
  }
  const fw = available[0] ?? 'love2d';
  return { framework: fw, entry: main ?? 'main.lua' };
}
