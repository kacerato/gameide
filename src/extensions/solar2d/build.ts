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

interface ToolchainBridge {
  has(tool: string): Promise<boolean>;
  materialize(files: Map<string, Uint8Array>, key: string): Promise<string>;
  exec(cmd: string, args: string[], opts: { cwd: string; env?: Record<string, string>; onLine(line: string, stream: 'stdout' | 'stderr'): void; signal: AbortSignal }): Promise<number>;
  collect(cwd: string, globs: string[]): Promise<{ name: string; data: Uint8Array }[]>;
}
const bridge = (): ToolchainBridge | null => (globalThis as any).__GAMEIDE_TOOLCHAIN__ ?? null;

const EXCLUDE = [/^gameide\.json$/, /\.scene\.json$/, /^\.git\//, /^\.gameide\//, /^out\//, /(^|\/)\.DS_Store$/];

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

export const buildTargets: BuildTarget[] = [
  {
    id: 'solar2d-android-apk', label: 'Android APK', platform: 'android', format: 'apk', mode: 'server',
    requirements: requirements(['Keystore para publicar (debug.keystore só para testes)']), options: androidOpts,
    build: (ctx) => runBuild(ctx, { id: 'solar2d-android-apk', platform: 'android', label: 'APK Android', outGlobs: ['**/*.apk'], mime: 'application/vnd.android.package-archive' }, { format: 'apk' }),
  },
  {
    id: 'solar2d-android-aab', label: 'Android App Bundle (Play Store)', platform: 'android', format: 'aab', mode: 'server',
    requirements: requirements(['Keystore de upload da Play Store']), options: androidOpts,
    build: (ctx) => runBuild(ctx, { id: 'solar2d-android-aab', platform: 'android', label: 'AAB Android', outGlobs: ['**/*.aab'], mime: 'application/octet-stream' }, { format: 'aab' }),
  },
  {
    id: 'solar2d-ios', label: 'iOS (IPA)', platform: 'ios', format: 'ipa', mode: 'server',
    requirements: requirements(['macOS com Xcode', 'Conta Apple Developer, certificado e provisioning profile']), options: iosOpts,
    build: (ctx) => runBuild(ctx, { id: 'solar2d-ios', platform: 'ios', label: 'app iOS', outGlobs: ['**/*.ipa', '**/*.app/**'], mime: 'application/octet-stream' }),
  },
  {
    id: 'solar2d-windows', label: 'Windows (Win32)', platform: 'windows', format: 'zip', mode: 'local-toolchain',
    requirements: ['Windows com Solar2D instalado (ou servidor de build Windows)'], options: desktopOpts,
    build: (ctx) => runBuild(ctx, { id: 'solar2d-windows', platform: 'win32', label: 'app Windows', outGlobs: ['**/*'], mime: 'application/octet-stream' }),
  },
  {
    id: 'solar2d-macos', label: 'macOS (.app)', platform: 'macos', format: 'zip', mode: 'local-toolchain',
    requirements: ['macOS com Solar2D instalado (ou servidor de build macOS)'], options: desktopOpts,
    build: (ctx) => runBuild(ctx, { id: 'solar2d-macos', platform: 'osx', label: 'app macOS', outGlobs: ['**/*'], mime: 'application/octet-stream' }),
  },
  {
    id: 'solar2d-html5', label: 'HTML5 (web)', platform: 'web', format: 'zip', mode: 'local-toolchain',
    requirements: ['Solar2D instalado (build HTML5 do CoronaBuilder) ou servidor de build'], options: webOpts,
    build: (ctx) => runBuild(ctx, { id: 'solar2d-html5', platform: 'html5', label: 'pacote HTML5', outGlobs: ['**/*'], mime: 'application/zip' }),
  },
];
