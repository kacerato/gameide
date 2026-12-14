/**
 * Alvos de build do Solar2D.
 *
 * O Solar2D compila com o CoronaBuilder (vem com o Solar2D Simulator no
 * Windows/macOS): `CoronaBuilder build --lua params.lua`. A extensão monta o
 * zip do projeto e os parâmetros; a execução fica com:
 *   - o servidor de build configurado (ctx.server) — recebe zip + options
 *     (inclui `builderParams`, o conteúdo do params.lua), ou
 *   - a ponte de toolchain local (`globalThis.__GAMEIDE_TOOLCHAIN__`, shell
 *     Tauri no desktop) quando o CoronaBuilder está instalado.
 * Sem nenhum dos dois o build falha com uma mensagem clara e os passos manuais.
 */
import JSZip from 'jszip';
import type { BuildArtifact, BuildContext, BuildOption, BuildTarget, ProjectContext } from '../../core/types';
import { carName, makeCar } from './car';

interface ToolchainBridge {
  has(tool: string): Promise<boolean>;
  materialize(files: Map<string, Uint8Array>, key: string): Promise<string>;
  exec(cmd: string, args: string[], opts: { cwd: string; env?: Record<string, string>; onLine(line: string, stream: 'stdout' | 'stderr'): void; signal: AbortSignal }): Promise<number>;
  collect(cwd: string, globs: string[]): Promise<{ name: string; data: Uint8Array }[]>;
}
const bridge = (): ToolchainBridge | null => (globalThis as any).__GAMEIDE_TOOLCHAIN__ ?? null;

const EXCLUDE = [/^gameide\.json$/, /^builds?\//, /\.scene\.json$/, /^\.git\//, /^\.gameide\//, /^out\//, /(^|\/)\.DS_Store$/];

const common: BuildOption[] = [
  { key: 'appName', label: 'Nome do app', type: 'string', help: 'Padrão: nome do projeto' },
  { key: 'appVersion', label: 'Versão', type: 'string', help: 'Padrão: versão do gameide.json' },
  { key: 'useBuildSettings', label: 'Usar build.settings do projeto', type: 'boolean', default: true, help: 'Orientação, permissões, plugins e ícones vêm do build.settings' },
];

const androidOpts: BuildOption[] = [
  ...common,
  { key: 'packageId', label: 'Package (applicationId)', type: 'string', help: 'Padrão: packageId do projeto (com.exemplo.jogo)' },
  { key: 'versionCode', label: 'Version code', type: 'number', default: 1 },
  { key: 'targetStore', label: 'Loja', type: 'select', options: ['google', 'amazon', 'none'], default: 'google' },
  { key: 'minSdkVersion', label: 'minSdkVersion', type: 'number', default: 21 },
  { key: 'keystore', label: 'Keystore (.keystore/.jks)', type: 'file', help: 'Vazio = debug.keystore do Solar2D (somente testes)' },
  { key: 'keystoreAlias', label: 'Alias da chave', type: 'string', default: 'androiddebugkey' },
];

const iosOpts: BuildOption[] = [
  ...common,
  { key: 'packageId', label: 'Bundle ID', type: 'string' },
  { key: 'signingIdentity', label: 'Identidade de assinatura', type: 'string', help: 'Ex.: "Apple Distribution: Empresa (TEAMID)"' },
  { key: 'provisionProfile', label: 'Provisioning profile', type: 'file' },
  { key: 'iosTarget', label: 'Destino', type: 'select', options: ['device', 'simulator', 'appstore'], default: 'device' },
];

const desktopOpts: BuildOption[] = [
  ...common,
  { key: 'company', label: 'Empresa', type: 'string' },
  { key: 'copyright', label: 'Copyright', type: 'string' },
];

const webOpts: BuildOption[] = [
  ...common,
  { key: 'useStandardResources', label: 'Incluir recursos padrão (fontes/ícones)', type: 'boolean', default: true },
  { key: 'createFBInstantArchive', label: 'Gerar arquivo para Facebook Instant Games', type: 'boolean', default: false },
];

async function projectFiles(project: ProjectContext): Promise<Map<string, Uint8Array>> {
  const out = new Map<string, Uint8Array>();
  for (const p of await project.listFiles()) {
    if (EXCLUDE.some((re) => re.test(p))) continue;
    out.set(p, await project.readBinary(p));
  }
  return out;
}

async function validate(ctx: BuildContext, files: Map<string, Uint8Array>) {
  if (!files.has('main.lua')) throw new Error('main.lua não encontrado na raiz do projeto: o Solar2D sempre começa por main.lua.');
  if (!files.has('build.settings')) ctx.log('build.settings ausente: serão usadas as configurações padrão do Solar2D.', 'warn');
  if (!files.has('config.lua')) ctx.log('config.lua ausente: o conteúdo usará a resolução nativa do dispositivo.', 'warn');
  const big = [...files].filter(([, b]) => b.length > 50 * 1024 * 1024);
  if (big.length) ctx.log(`Arquivos muito grandes (>50 MB): ${big.map(([p]) => p).join(', ')}`, 'warn');
}

const luaStr = (s: unknown) => JSON.stringify(String(s ?? ''));

/** conteúdo do params.lua do CoronaBuilder */
export function builderParams(platform: string, ctx: BuildContext, projectPath: string, dstPath: string): string {
  const m = ctx.project.manifest;
  const o = ctx.options;
  const appName = String(o.appName || m.name);
  const lines = [
    `-- Gerado pelo GameIDE para: CoronaBuilder build --lua params.lua`,
    `local params = {`,
    `\tplatform = ${luaStr(platform)},`,
    `\tappName = ${luaStr(appName)},`,
    `\tappVersion = ${luaStr(o.appVersion || m.version)},`,
    `\tprojectPath = ${luaStr(projectPath)},`,
    `\tdstPath = ${luaStr(dstPath)},`,
  ];
  const pkg = String(o.packageId || m.packageId || 'com.gameide.game');
  if (platform === 'android') {
    lines.push(
      `\tandroidAppPackage = ${luaStr(pkg)},`,
      `\tandroidVersionCode = ${luaStr(o.versionCode ?? 1)},`,
      `\ttargetAppStore = ${luaStr(o.targetStore ?? 'google')},`,
      `\tandroidMinSdkVersion = ${luaStr(o.minSdkVersion ?? 21)},`,
      `\tcertificatePath = ${luaStr(o.keystore || 'debug.keystore')},`,
      `\tkeystoreAlias = ${luaStr(o.keystoreAlias || 'androiddebugkey')},`,
      `\t-- senhas vêm de variáveis de ambiente (nunca gravadas no projeto)`,
      `\tkeystorePassword = os.getenv( "GAMEIDE_STORE_PASS" ) or "android",`,
      `\tkeystoreAliasPassword = os.getenv( "GAMEIDE_KEY_PASS" ) or "android",`,
      `\tandroidBuildFormat = ${luaStr(o.format === 'aab' ? 'aab' : 'apk')},`,
    );
  } else if (platform === 'ios') {
    lines.push(
      `\tappBundleId = ${luaStr(pkg)},`,
      `\tcertificatePath = ${luaStr(o.provisionProfile ?? '')},`,
      `\tsigningIdentity = ${luaStr(o.signingIdentity ?? '')},`,
      `\tplatformVersion = "iOS",`,
      `\ttargetDevice = ${luaStr(o.iosTarget ?? 'device')},`,
    );
  } else if (platform === 'win32' || platform === 'osx') {
    lines.push(`\tcompanyName = ${luaStr(o.company ?? '')},`, `\tcopyright = ${luaStr(o.copyright ?? '')},`, `\tappBundleId = ${luaStr(pkg)},`);
  } else if (platform === 'html5') {
    lines.push(`\tuseStandardResources = ${o.useStandardResources === false ? 'false' : 'true'},`, `\tcreateFBInstantArchive = ${o.createFBInstantArchive ? 'true' : 'false'},`);
  }
  lines.push(`\tuseBuildSettings = ${o.useBuildSettings === false ? 'false' : 'true'},`, `}`, `return params`, ``);
  return lines.join('\n');
}

function manualSteps(platform: string, label: string): string {
  return [
    `Não há servidor de build configurado nem ponte local com o CoronaBuilder para gerar ${label}.`,
    `Opções:`,
    `  • Configure um servidor de build em Configurações → Build (recebe o zip do projeto + params.lua).`,
    `  • No app desktop (Windows/macOS) instale o Solar2D (solar2d.com) — o CoronaBuilder vem junto — e tente de novo.`,
    `  • Ou abra a pasta do projeto no Solar2D Simulator → File → Build → ${platform === 'html5' ? 'HTML5' : platform === 'win32' ? 'Win32 Desktop' : platform === 'osx' ? 'macOS Desktop' : platform === 'ios' ? 'iOS' : 'Android'}.`,
  ].join('\n');
}

async function runBuild(ctx: BuildContext, target: { id: string; platform: string; label: string; outGlobs: string[]; mime: string }, extra: Record<string, unknown> = {}): Promise<BuildArtifact[]> {
  const files = await projectFiles(ctx.project);
  await validate(ctx, files);
  ctx.progress(0.1, 'Empacotando projeto');
  const options = { ...ctx.options, ...extra };
  const opt = { ...ctx, options };

  if (ctx.server) {
    const zip = new JSZip();
    for (const [p, b] of files) zip.file(p, b);
    const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
    ctx.log(`Enviando ${(blob.size / 1024).toFixed(0)} KB para ${ctx.server.url} (alvo ${target.id})`);
    ctx.progress(0.2, 'Enviando ao servidor');
    return ctx.server.submit(
      { target: target.id, framework: 'solar2d', zip: blob, options: { ...options, builderPlatform: target.platform, builderParams: builderParams(target.platform, opt, '$PROJECT', '$OUT') } },
      { log: (l) => ctx.log(l), progress: (f) => ctx.progress(0.2 + f * 0.8), signal: ctx.signal },
    );
  }

  const b = bridge();
  if (b && (await b.has('CoronaBuilder'))) {
    ctx.log('CoronaBuilder encontrado: build local');
    const key = `solar2d-${ctx.project.manifest.name}-${target.id}`;
    const cwd = await b.materialize(files, key);
    const sep = cwd.includes('\\') ? '\\' : '/';
    const out = `${cwd}${sep}out`;
    const params = builderParams(target.platform, opt, cwd, out);
    files.set('.gameide-build/params.lua', new TextEncoder().encode(params));
    await b.materialize(files, key);
    ctx.progress(0.3, 'Compilando com CoronaBuilder');
    const code = await b.exec('CoronaBuilder', ['build', '--lua', `${cwd}${sep}.gameide-build${sep}params.lua`], {
      cwd, signal: ctx.signal,
      onLine: (line, stream) => ctx.log(line, stream === 'stderr' ? 'warn' : 'log'),
    });
    if (code !== 0) throw new Error(`CoronaBuilder terminou com código ${code} (veja o log acima)`);
    ctx.progress(0.9, 'Coletando artefatos');
    const got = await b.collect(cwd, target.outGlobs.map((g) => `out/${g}`));
    if (!got.length) throw new Error('Build concluído mas nenhum artefato foi encontrado em out/');
    return got.map((f) => ({ name: f.name.split('/').pop()!, data: new Blob([f.data as BlobPart], { type: target.mime }), mime: target.mime }));
  }

  throw new Error(manualSteps(target.platform, target.label));
}

const requirements = (extra: string[]) => ['Servidor de build OU Solar2D (CoronaBuilder) instalado no desktop', ...extra];


/* ------------------------------------------------ modo Rápido (runner pronto) */

/** orientação Android a partir do build.settings (settings.orientation.default/supported) */
export function settingsOrientation(src: string): string | undefined {
  const block = /orientation\s*=\s*\{([\s\S]*?)\}\s*,?\s*(?:\w+\s*=|\})/.exec(src)?.[1] ?? '';
  const def = /default\s*=\s*["'](\w+)["']/.exec(block)?.[1];
  if (!def) return undefined;
  return /portrait/i.test(def) ? 'sensorPortrait' : 'sensorLandscape';
}

const ABI_OPTION: BuildOption = { key: 'abi', label: 'APK menor (só um tipo de processador)', type: 'select', options: ['universal', 'arm64-v8a', 'armeabi-v7a', 'x86_64', 'x86'], default: 'universal', help: 'universal = roda em qualquer celular, inclusive 32 bits. arm64-v8a: celulares 64 bits; armeabi-v7a: celulares 32 bits. O AAB sempre leva todos.' };

const runnerSignOpts: BuildOption[] = [
  { key: 'keystore', label: 'Keystore (.jks/.p12)', type: 'file', help: 'Sem keystore o pacote sai assinado com a chave de depuração desta instalação' },
  { key: 'keyAlias', label: 'Alias da chave', type: 'string', default: 'key' },
  { key: 'keystorePassword', label: 'Senha do keystore', type: 'string', default: '' },
  { key: 'keyPassword', label: 'Senha da chave', type: 'string', default: '' },
];

/** scripts → resource.car; o resto → arquivos soltos. Desktop leva também o build.settings no .car */
async function splitProject(ctx: BuildContext, desktop: boolean) {
  const files = await projectFiles(ctx.project);
  await validate(ctx, files);
  const lua: { name: string; data: Uint8Array }[] = [];
  const other: Record<string, Uint8Array> = {};
  for (const [path, data] of files) {
    if (path === 'build.settings') { if (desktop) lua.push({ name: 'build.settings', data }); continue; }
    if (/\.lua$/i.test(path)) lua.push({ name: carName(path), data });
    else other[path] = data;
  }
  const last = (n: string) => n === 'main.lu' ? 1 : n === 'config.lu' ? 2 : 0;
  lua.sort((a, b) => last(a.name) - last(b.name) || a.name.localeCompare(b.name));
  return { files, car: makeCar(lua), scripts: lua.length, other };
}

const runnerWindows: BuildTarget = {
  id: 'solar2d-runner-windows', tier: 'fast', mode: 'in-app', platform: 'windows', format: 'zip', label: 'Windows (.exe)',
  requirements: ['Nenhum: usa o runner Win32 do Solar2D 2026.3739 pronto (baixado uma vez)'],
  async build(ctx) {
    if (!ctx.runners) throw new Error('Esta versão do painel Build não oferece runners prontos.');
    ctx.progress(0.02, 'Lendo o projeto');
    const { car, scripts, other } = await splitProject(ctx, true);
    const base = (ctx.project.manifest.name || 'Jogo').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '') || 'Jogo';
    const icon = await ctx.runners.icon();
    const art = await ctx.runners.desktop({
      runner: 'solar2d-windows', output: 'zip', root: base,
      map: (p) => p === 'GameIdeRunner.exe' ? `${base}.exe` : p,
      edit: icon ? { [`${base}.exe`]: (exe) => ctx.runners!.exeIcon(exe, icon) } : undefined,
      add: [{ path: 'Resources/resource.car', data: car }, ...Object.entries(other).map(([p, data]) => ({ path: 'Resources/' + p, data }))],
    });
    ctx.log(`${art.name}: ${base}.exe, ${scripts} scripts no resource.car. Descompacte e rode ${base}.exe.`);
    return [art];
  },
};

const baseName = (ctx: BuildContext) => (ctx.project.manifest.name || 'Jogo').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '') || 'Jogo';

const runnerLinux: BuildTarget = {
  id: 'solar2d-runner-linux', tier: 'fast', mode: 'in-app', platform: 'linux', format: 'tar.gz', label: 'Linux x86_64',
  requirements: ['Nenhum: usa o runner Linux oficial do Solar2D (2024.3711) pronto', 'No Linux: libcurl4 e OpenGL (presentes nas distros desktop)'],
  async build(ctx) {
    if (!ctx.runners) throw new Error('Esta versão do painel Build não oferece runners prontos.');
    const { car, scripts, other } = await splitProject(ctx, true);
    const base = baseName(ctx);
    const script = `#!/bin/sh\n# ${ctx.project.manifest.name}: Solar2D com as bibliotecas em lib/\nDIR="$(dirname "$(readlink -f "$0")")"\nexport LD_LIBRARY_PATH="$DIR/lib\${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"\nexec "$DIR/${base}" "$@"\n`;
    const art = await ctx.runners.desktop({
      runner: 'solar2d-linux', output: 'tar.gz', root: base,
      map: (p) => p === 'Solar2D' ? base : p,
      add: [{ path: 'Resources/resource.car', data: car }, { path: `${base}.sh`, data: new TextEncoder().encode(script), mode: 0o755 },
        ...Object.entries(other).map(([p, data]) => ({ path: 'Resources/' + p, data }))],
    });
    ctx.log(`${art.name}: ${scripts} scripts. Extraia com "tar xzf" e rode ./${base}/${base}.sh`);
    return [art];
  },
};

const runnerMac: BuildTarget = {
  id: 'solar2d-runner-macos', tier: 'fast', mode: 'in-app', platform: 'macos', format: 'zip', label: 'macOS (.app)',
  requirements: ['Nenhum: usa o template OS X do Solar2D 2026.3739', 'Sem assinatura Apple: no Mac, Ctrl+clique > Abrir'],
  async build(ctx) {
    if (!ctx.runners) throw new Error('Esta versão do painel Build não oferece runners prontos.');
    const { car, scripts, other } = await splitProject(ctx, true);
    const m = ctx.project.manifest;
    const name = m.name || 'Jogo';
    const id = String(ctx.options.packageId || m.packageId || `com.gameide.${baseName(ctx).toLowerCase().replace(/[^a-z0-9]/g, '')}`);
    const version = String(ctx.options.version || m.version || '1.0.0');
    const icon = await ctx.runners.icon();
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const plist = (data: Uint8Array) => {
      let x = new TextDecoder().decode(data);
      const set = (k: string, v: string) => { x = x.replace(new RegExp(`(<key>${k}</key>\\s*<string>)[^<]*(</string>)`), `$1${esc(v)}$2`); };
      set('CFBundleIdentifier', id); set('CFBundleName', name);
      if (!x.includes('CFBundleShortVersionString')) x = x.replace('<key>CFBundleSignature</key>', `<key>CFBundleShortVersionString</key>\n\t<string>${esc(version)}</string>\n\t<key>CFBundleSignature</key>`);
      return new TextEncoder().encode(x);
    };
    const add = [{ path: 'Contents/Resources/Corona/resource.car', data: car }, ...Object.entries(other).map(([p, data]) => ({ path: 'Contents/Resources/Corona/' + p, data }))];
    if (icon) add.push({ path: 'Contents/Resources/Icon-osx.icns', data: await ctx.runners.icns(icon) });
    const art = await ctx.runners.desktop({ runner: 'solar2d-macos', output: 'zip', root: `${name}.app`, edit: { 'Contents/Info.plist': plist }, add });
    ctx.log(`${art.name}: ${name}.app com ${scripts} scripts (sem assinatura Apple; no Mac: Ctrl+clique > Abrir, ou xattr -cr)`);
    return [art];
  },
};

const runnerAndroid = (format: 'apk' | 'aab'): BuildTarget => ({
  id: `solar2d-runner-${format}`, tier: 'fast', mode: 'in-app', platform: 'android', format,
  label: format === 'apk' ? 'Android APK' : 'Android App Bundle (AAB)',
  requirements: ['Nenhum: usa o runner Solar2D 2026.3739 pronto (baixado uma vez)', 'Plugins nativos e Lua do build.settings entram; plugins Java/AAR exigem o modo Avançado'],
  options: format === 'apk' ? [ABI_OPTION, ...runnerSignOpts] : runnerSignOpts,
  async build(ctx) {
    if (!ctx.runners) throw new Error('Esta versão do painel Build não oferece runners prontos.');
    ctx.progress(0.02, 'Lendo o projeto');
    const { files, other } = await splitProject(ctx, false);
    const settings = files.get('build.settings');
    const src = settings ? new TextDecoder().decode(settings) : '';
    // plugins do build.settings: nativos e Lua entram; Java/AAR precisam do Gradle (modo Avançado)
    const { pluginFiles } = await import('./plugins');
    const plugins = await pluginFiles(ctx, src);
    for (const s of plugins.skipped) ctx.log(`Plugin não incluído: ${s}. O require dele vai falhar no aparelho; use o alvo Android do modo Avançado (CoronaBuilder).`, 'warn');
    const lua: { name: string; data: Uint8Array }[] = [...plugins.lua];
    for (const [path, data] of files) if (path !== 'build.settings' && /\.lua$/i.test(path)) lua.push({ name: carName(path), data });
    const last = (n: string) => n === 'main.lu' ? 1 : n === 'config.lu' ? 2 : 0;
    lua.sort((a, b) => last(a.name) - last(b.name) || a.name.localeCompare(b.name));
    const assets: Record<string, Uint8Array> = { ...plugins.libs };
    for (const [p, d] of Object.entries(other)) assets['assets/' + p] = d;
    assets['assets/resource.car'] = makeCar(lua);
    ctx.log(`resource.car: ${lua.length} scripts Lua; ${Object.keys(other).length} arquivos em assets/`);
    const orientation = settingsOrientation(src);
    const art = await ctx.runners.android({
      runner: `solar2d-android-${format}`, files: assets, orientation,
      remove: (p) => p.startsWith('assets/') && p !== 'assets/resource.car' ? true : false,
      metaData: orientation ? { requestedDefaultOrientation: orientation } : undefined,
    });
    ctx.log(`${art.name}: ${(art.data.size / 1048576).toFixed(1)} MB, assinado${format === 'apk' ? ' (v1+v2)' : ' (JAR)'}`);
    return [art];
  },
});

export const buildTargets: BuildTarget[] = [
  runnerAndroid('apk'), runnerAndroid('aab'), runnerWindows, runnerLinux, runnerMac,
  {
    id: 'solar2d-android-apk', tier: 'advanced', label: 'Android APK (CoronaBuilder)', platform: 'android', format: 'apk', mode: 'server',
    requirements: requirements(['Keystore para publicar (debug.keystore só para testes)']), options: androidOpts,
    build: (ctx) => runBuild(ctx, { id: 'solar2d-android-apk', platform: 'android', label: 'APK Android', outGlobs: ['**/*.apk'], mime: 'application/vnd.android.package-archive' }, { format: 'apk' }),
  },
  {
    id: 'solar2d-android-aab', tier: 'advanced', label: 'Android AAB (CoronaBuilder)', platform: 'android', format: 'aab', mode: 'server',
    requirements: requirements(['Keystore de upload da Play Store']), options: androidOpts,
    build: (ctx) => runBuild(ctx, { id: 'solar2d-android-aab', platform: 'android', label: 'AAB Android', outGlobs: ['**/*.aab'], mime: 'application/octet-stream' }, { format: 'aab' }),
  },
  {
    id: 'solar2d-ios', tier: 'advanced', label: 'iOS (IPA)', platform: 'ios', format: 'ipa', mode: 'server',
    requirements: requirements(['macOS com Xcode', 'Conta Apple Developer, certificado e provisioning profile']), options: iosOpts,
    build: (ctx) => runBuild(ctx, { id: 'solar2d-ios', platform: 'ios', label: 'app iOS', outGlobs: ['**/*.ipa', '**/*.app/**'], mime: 'application/octet-stream' }),
  },
  {
    id: 'solar2d-windows', tier: 'advanced', label: 'Windows (Win32)', platform: 'windows', format: 'zip', mode: 'local-toolchain',
    requirements: ['Windows com Solar2D instalado (ou servidor de build Windows)'], options: desktopOpts,
    build: (ctx) => runBuild(ctx, { id: 'solar2d-windows', platform: 'win32', label: 'app Windows', outGlobs: ['**/*'], mime: 'application/octet-stream' }),
  },
  {
    id: 'solar2d-macos', tier: 'advanced', label: 'macOS (.app)', platform: 'macos', format: 'zip', mode: 'local-toolchain',
    requirements: ['macOS com Solar2D instalado (ou servidor de build macOS)'], options: desktopOpts,
    build: (ctx) => runBuild(ctx, { id: 'solar2d-macos', platform: 'osx', label: 'app macOS', outGlobs: ['**/*'], mime: 'application/octet-stream' }),
  },
  {
    id: 'solar2d-html5', tier: 'advanced', label: 'HTML5 (web)', platform: 'web', format: 'zip', mode: 'local-toolchain',
    requirements: ['Solar2D instalado (build HTML5 do CoronaBuilder) ou servidor de build'], options: webOpts,
    build: (ctx) => runBuild(ctx, { id: 'solar2d-html5', platform: 'html5', label: 'pacote HTML5', outGlobs: ['**/*'], mime: 'application/zip' }),
  },
];
