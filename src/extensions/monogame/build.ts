/**
 * Alvos de build do MonoGame. Todos usam `dotnet publish`; a extensão só monta
 * os comandos e entrega a execução a:
 *   - uma ponte de toolchain local (shell Tauri no desktop), exposta em
 *     `globalThis.__GAMEIDE_TOOLCHAIN__` (interface `ToolchainBridge` abaixo), ou
 *   - um servidor de build (`ctx.server`), que recebe o zip do projeto e a lista
 *     de comandos em `options.commands`.
 * Sem nenhum dos dois, o build falha com a lista exata de comandos para rodar à mão.
 */
import JSZip from 'jszip';
import type { BuildArtifact, BuildContext, BuildOption, BuildTarget, LogLevel, ProjectContext } from '../../core/types';

/** contrato esperado da ponte nativa (implementado pela sessão Tauri/build) */
export interface ToolchainBridge {
  /** true se a ferramenta (ex.: "dotnet") está no PATH */
  has(tool: string): Promise<boolean>;
  /** grava os arquivos do projeto num diretório de trabalho nativo e devolve o caminho absoluto */
  materialize(files: Map<string, Uint8Array>, key: string): Promise<string>;
  /** executa e transmite stdout/stderr linha a linha; resolve com o exit code */
  exec(cmd: string, args: string[], opts: { cwd: string; env?: Record<string, string>; onLine(line: string, stream: 'stdout' | 'stderr'): void; signal: AbortSignal }): Promise<number>;
  /** lê arquivos gerados (globs relativos a cwd) */
  collect(cwd: string, globs: string[]): Promise<{ name: string; data: Uint8Array }[]>;
}

export interface DotnetStep { cmd: 'dotnet'; args: string[]; cwd?: string; description: string }

const bridge = (): ToolchainBridge | null => (globalThis as any).__GAMEIDE_TOOLCHAIN__ ?? null;

async function findCsproj(project: ProjectContext, android = false): Promise<string> {
  const files = (await project.listFiles()).filter((f) => f.endsWith('.csproj') && !f.startsWith('bin/') && !f.startsWith('obj/'));
  const hit = android ? files.find((f) => /android/i.test(f)) : files.find((f) => !/android|ios/i.test(f));
  if (!hit) throw new Error(android ? 'Projeto Android não encontrado (crie a partir do template "Mobile touch" ou adicione Android/<Nome>.Android.csproj).' : 'Nenhum .csproj encontrado na raiz do projeto.');
  return hit;
}

/** comandos exatos usados por cada alvo (também exibidos ao usuário) */
export async function dotnetSteps(targetId: string, project: ProjectContext, o: Record<string, unknown>): Promise<DotnetStep[]> {
  const config = String(o.configuration ?? 'Release');
  const restore: DotnetStep = { cmd: 'dotnet', args: ['tool', 'restore'], description: 'Restaura o MGCB (pipeline de conteúdo) definido em .config/dotnet-tools.json' };
  if (targetId.startsWith('desktopgl-')) {
    const rid = targetId === 'desktopgl-windows' ? 'win-x64' : targetId === 'desktopgl-linux' ? 'linux-x64' : String(o.macArch ?? 'osx-arm64');
    const proj = await findCsproj(project);
    return [restore, {
      cmd: 'dotnet',
      args: ['publish', proj, '-c', config, '-r', rid, '--self-contained', 'true', '-p:PublishSingleFile=' + (o.singleFile !== false), '-p:IncludeNativeLibrariesForSelfExtract=true', '-p:PublishTrimmed=false', '-o', `out/${rid}`],
      description: `Compila conteúdo + código e publica executável self-contained para ${rid}`,
    }];
  }
  if (targetId === 'android-apk' || targetId === 'android-aab') {
    const proj = await findCsproj(project, true);
    const args = ['publish', proj, '-c', config, '-f', 'net8.0-android', `-p:AndroidPackageFormat=${targetId === 'android-aab' ? 'aab' : 'apk'}`, `-p:ApplicationId=${project.manifest.packageId ?? 'com.gameide.game'}`, `-p:ApplicationDisplayVersion=${project.manifest.version}`, '-o', 'out/android'];
    if (o.keystore) args.push('-p:AndroidKeyStore=true', `-p:AndroidSigningKeyStore=${o.keystore}`, `-p:AndroidSigningKeyAlias=${o.keyAlias ?? 'key'}`, '-p:AndroidSigningKeyPass=env:GAMEIDE_KEY_PASS', '-p:AndroidSigningStorePass=env:GAMEIDE_STORE_PASS');
    return [
      { cmd: 'dotnet', args: ['workload', 'install', 'android', '--skip-manifest-update'], description: 'Garante o workload Android (no-op se já instalado; requer Android SDK + JDK 17)' },
      restore,
      { cmd: 'dotnet', args, description: `Gera ${targetId === 'android-aab' ? 'AAB (Play Store)' : 'APK'} assinado` },
    ];
  }
  if (targetId === 'ios-ipa') {
    return [
      { cmd: 'dotnet', args: ['workload', 'install', 'ios', '--skip-manifest-update'], description: 'Workload iOS (somente macOS com Xcode)' },
      restore,
      { cmd: 'dotnet', args: ['publish', 'iOS/<Nome>.iOS.csproj', '-c', config, '-f', 'net8.0-ios', '-r', 'ios-arm64', '-p:ArchiveOnBuild=true', `-p:CodesignKey=${o.codesignKey ?? 'Apple Distribution'}`, `-p:CodesignProvision=${o.provisioningProfile ?? ''}`, '-o', 'out/ios'], description: 'Gera .ipa (AOT completo; iOS não permite JIT). O servidor cria o projeto iOS a partir de Game1.cs se não existir.' },
    ];
  }
  throw new Error('alvo desconhecido: ' + targetId);
}

export function formatSteps(steps: DotnetStep[]): string {
  return steps.map((s) => `# ${s.description}\n${s.cmd} ${s.args.map((a) => (/\s/.test(a) ? JSON.stringify(a) : a)).join(' ')}`).join('\n');
}

async function zipProject(project: ProjectContext): Promise<Blob> {
  const zip = new JSZip();
  for (const f of await project.listFiles()) if (!/^(bin|obj|out)\//.test(f)) zip.file(f, await project.readBinary(f));
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}

function mimeOf(name: string): string {
  if (name.endsWith('.apk')) return 'application/vnd.android.package-archive';
  if (name.endsWith('.aab') || name.endsWith('.ipa') || name.endsWith('.zip')) return 'application/zip';
  return 'application/octet-stream';
}

function makeTarget(t: Omit<BuildTarget, 'build'> & { globs: string[] }): BuildTarget {
  const { globs, ...rest } = t;
  return {
    ...rest,
    async build(ctx: BuildContext): Promise<BuildArtifact[]> {
      const steps = await dotnetSteps(t.id, ctx.project, ctx.options);
      ctx.log('Comandos:\n' + formatSteps(steps), 'info');
      const b = t.mode === 'local-toolchain' ? bridge() : null;
      if (b) {
        if (!(await b.has('dotnet'))) throw new Error('.NET SDK 8 não encontrado no PATH. Instale em https://dot.net e tente de novo.');
        ctx.progress(0.05, 'Preparando projeto');
        const files = new Map<string, Uint8Array>();
        for (const f of await ctx.project.listFiles()) if (!/^(bin|obj|out)\//.test(f)) files.set(f, await ctx.project.readBinary(f));
        const cwd = await b.materialize(files, ctx.project.manifest.name);
        for (let i = 0; i < steps.length; i++) {
          const s = steps[i];
          ctx.progress(0.1 + (0.8 * i) / steps.length, s.description);
          ctx.log(`$ dotnet ${s.args.join(' ')}`, 'info');
          const code = await b.exec(s.cmd, s.args, { cwd: s.cwd ?? cwd, signal: ctx.signal, onLine: (l, st) => ctx.log(l, st === 'stderr' || /\berror\b/i.test(l) ? 'error' : /\bwarning\b/i.test(l) ? 'warn' : 'log') });
          if (code !== 0) throw new Error(`"dotnet ${s.args[0]}" terminou com código ${code}`);
        }
        ctx.progress(0.95, 'Coletando artefatos');
        const out = await b.collect(cwd, globs);
        if (!out.length) throw new Error('Build terminou mas nenhum artefato foi encontrado em ' + globs.join(', '));
        return out.map((a) => ({ name: a.name, data: new Blob([a.data as BlobPart], { type: mimeOf(a.name) }), mime: mimeOf(a.name) }));
      }
      if (ctx.server) {
        ctx.progress(0.05, 'Compactando projeto');
        const zip = await zipProject(ctx.project);
        return ctx.server.submit({ target: t.id, framework: 'monogame', zip, options: { ...ctx.options, commands: steps, artifacts: globs } }, { log: (l) => ctx.log(l), progress: (f) => ctx.progress(0.1 + f * 0.9), signal: ctx.signal });
      }
      throw new Error(
        t.mode === 'server'
          ? `${t.label} precisa de um servidor de build (Configurações → Build). Comandos que o servidor executa:\n${formatSteps(steps)}`
          : `${t.label} precisa do toolchain .NET local (app desktop) ou de um servidor de build. Para compilar à mão na pasta do projeto:\n${formatSteps(steps)}`,
      );
    },
  };
}

const common: BuildOption[] = [{ key: 'configuration', label: 'Configuração', type: 'select', options: ['Release', 'Debug'], default: 'Release' }];
const androidOpts: BuildOption[] = [
  ...common,
  { key: 'keystore', label: 'Keystore (.jks/.keystore)', type: 'file', help: 'Opcional para APK de teste (usa a chave debug). Senhas via variáveis GAMEIDE_KEY_PASS / GAMEIDE_STORE_PASS.' },
  { key: 'keyAlias', label: 'Alias da chave', type: 'string', default: 'key' },
];


/* ------------------------------------------------ modo Rápido (runner pronto) */

/** arquivos de dados do jogo (o que o TitleContainer lê): tudo que não é código nem ferramenta */
const DATA_SKIP = /^(Android|iOS|tools|builds?|bin|obj|docs|\.git|\.gameide|\.config|Content)\/|\.(cs|csproj|sln|mgcb|md|ps1|sh)$|^gameide\.json$|(^|\/)\.DS_Store$/i;

async function compileForRunner(ctx: BuildContext) {
  if (!ctx.runners) throw new Error('Esta versão do painel Build não oferece runners prontos.');
  const { compileProject } = await import('./compiler');
  const out = await compileProject(ctx.project, ctx.runners, { log: (l, lv) => ctx.log(l, lv as LogLevel), progress: (f, l) => ctx.progress(f * 0.5, l) });
  const errors = out.diagnostics.filter((d) => d.severity === 'error').length;
  if (!out.ok || !out.dll) throw new Error(`A compilação falhou com ${errors} erro(s). Veja o painel Problemas.`);
  ctx.log(`game.dll: ${(out.dll.length / 1024).toFixed(0)} KB${out.gameType ? `, classe ${out.gameType}` : ''}`);
  const data: Record<string, Uint8Array> = {};
  for (const f of await ctx.project.listFiles()) if (!DATA_SKIP.test(f)) data[f] = await ctx.project.readBinary(f);
  // Content.mgcb: originais (PNG/WAV/OGG) e fontes convertidas; o RawContentManager do runner carrega sem .xnb
  const { prepareContent } = await import('./content');
  Object.assign(data, await prepareContent(ctx.project, (l, lv) => ctx.log(l, lv ?? 'log')));
  const json = new TextEncoder().encode(JSON.stringify({ assembly: 'game.dll', type: out.gameType }));
  return { dll: out.dll, json, data };
}

const RUNNER_SIGN: BuildOption[] = [
  { key: 'keystore', label: 'Keystore (.jks/.p12)', type: 'file', help: 'Sem keystore o pacote sai assinado com a chave de depuração desta instalação' },
  { key: 'keyAlias', label: 'Alias da chave', type: 'string', default: 'key' },
  { key: 'keystorePassword', label: 'Senha do keystore', type: 'string', default: '' },
  { key: 'keyPassword', label: 'Senha da chave', type: 'string', default: '' },
];
const RUNNER_ABI: BuildOption = { key: 'abi', label: 'APK menor (só um tipo de processador)', type: 'select', options: ['universal', 'arm64-v8a', 'armeabi-v7a', 'x86_64', 'x86'], default: 'universal', help: 'universal = roda em qualquer celular, inclusive 32 bits. O AAB sempre leva todos.' };
const RUNNER_REQ = ['Nenhum: compila o C# na IDE (Roslyn em WebAssembly, baixado uma vez) e usa o runner MonoGame 3.8.2 pronto', 'Content.mgcb sem o MGCB: PNG/JPG, WAV, OGG/MP3 e .spritefont; efeitos .fx e modelos exigem o modo Avançado'];

const runnerAndroid = (format: 'apk' | 'aab'): BuildTarget => ({
  id: `monogame-runner-${format}`, tier: 'fast', mode: 'in-app', platform: 'android', format,
  label: format === 'apk' ? 'Android APK' : 'Android App Bundle (AAB)', requirements: RUNNER_REQ,
  options: format === 'apk' ? [RUNNER_ABI, ...RUNNER_SIGN] : RUNNER_SIGN,
  async build(ctx) {
    const { dll, json, data } = await compileForRunner(ctx);
    const files: Record<string, Uint8Array> = { 'assets/game.dll': dll, 'assets/game.json': json };
    for (const [p, d] of Object.entries(data)) files['assets/' + p] = d;
    ctx.log(`${Object.keys(data).length} arquivos de dados em assets/`);
    const art = await ctx.runners!.android({ runner: `monogame-android-${format}`, files });
    ctx.log(`${art.name}: ${(art.data.size / 1048576).toFixed(1)} MB, assinado${format === 'apk' ? ' (v1+v2)' : ' (JAR)'}`);
    return [art];
  },
});

const baseOf = (ctx: BuildContext) => (ctx.project.manifest.name || 'Jogo').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '') || 'Jogo';

const runnerLinux: BuildTarget = {
  id: 'monogame-runner-linux', tier: 'fast', mode: 'in-app', platform: 'linux', format: 'tar.gz', label: 'Linux x64', requirements: RUNNER_REQ,
  async build(ctx) {
    const { dll, json, data } = await compileForRunner(ctx);
    const base = baseOf(ctx);
    const art = await ctx.runners!.desktop({
      runner: 'monogame-linux', output: 'tar.gz', root: base,
      map: (p) => p === 'GameIdeRunner' ? base : p,
      add: [{ path: 'game.dll', data: dll }, { path: 'game.json', data: json }, ...Object.entries(data).map(([path, d]) => ({ path, data: d }))],
    });
    ctx.log(`${art.name}: extraia com "tar xzf" e rode ./${base}/${base}`);
    return [art];
  },
};

const runnerMac: BuildTarget = {
  id: 'monogame-runner-macos', tier: 'fast', mode: 'in-app', platform: 'macos', format: 'zip', label: 'macOS (.app, Intel e Apple Silicon via Rosetta)', requirements: [...RUNNER_REQ, 'Sem assinatura Apple: no Mac, Ctrl+clique > Abrir'],
  async build(ctx) {
    const { dll, json, data } = await compileForRunner(ctx);
    const m = ctx.project.manifest;
    const name = m.name || 'Jogo';
    const id = String(ctx.options.packageId || m.packageId || `com.gameide.${baseOf(ctx).toLowerCase().replace(/[^a-z0-9]/g, '')}`);
    const icon = await ctx.runners!.icon();
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const plist = (raw: Uint8Array) => {
      let x = new TextDecoder().decode(raw);
      const set = (k: string, v: string) => { x = x.replace(new RegExp(`(<key>${k}</key>\\s*<string>)[^<]*(</string>)`), `$1${esc(v)}$2`); };
      set('CFBundleIdentifier', id); set('CFBundleName', name); set('CFBundleShortVersionString', String(ctx.options.version || m.version || '1.0.0'));
      return new TextEncoder().encode(x);
    };
    // o TitleContainer do DesktopGL no macOS lê de Contents/Resources; o game.dll fica ao lado do executável
    const add = [{ path: 'Contents/MacOS/game.dll', data: dll }, { path: 'Contents/MacOS/game.json', data: json }, ...Object.entries(data).map(([p, d]) => ({ path: 'Contents/Resources/' + p, data: d }))];
    if (icon) add.push({ path: 'Contents/Resources/Icon.icns', data: await ctx.runners!.icns(icon) });
    const art = await ctx.runners!.desktop({ runner: 'monogame-macos', output: 'zip', root: `${name}.app`, edit: { 'Contents/Info.plist': plist }, add });
    ctx.log(`${art.name}: ${name}.app (sem assinatura Apple; no Mac: Ctrl+clique > Abrir, ou xattr -cr)`);
    return [art];
  },
};

const runnerWindows: BuildTarget = {
  id: 'monogame-runner-windows', tier: 'fast', mode: 'in-app', platform: 'windows', format: 'zip', label: 'Windows x64 (.exe)', requirements: RUNNER_REQ,
  async build(ctx) {
    const { dll, json, data } = await compileForRunner(ctx);
    const base = (ctx.project.manifest.name || 'Jogo').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '') || 'Jogo';
    const icon = await ctx.runners!.icon();
    const art = await ctx.runners!.desktop({
      runner: 'monogame-windows', output: 'zip', root: base,
      map: (p) => p === 'GameIdeRunner.exe' ? `${base}.exe` : p,
      edit: icon ? { [`${base}.exe`]: (exe) => ctx.runners!.exeIcon(exe, icon) } : undefined,
      add: [{ path: 'game.dll', data: dll }, { path: 'game.json', data: json }, ...Object.entries(data).map(([path, d]) => ({ path, data: d }))],
    });
    ctx.log(`${art.name}: ${base}.exe (.NET 8 self-contained + MonoGame DesktopGL). Descompacte e rode ${base}.exe.`);
    return [art];
  },
};

export const buildTargets: BuildTarget[] = [
  runnerAndroid('apk'), runnerAndroid('aab'), runnerWindows, runnerLinux, runnerMac,
  makeTarget({ id: 'desktopgl-windows', tier: 'advanced', label: 'Windows (DesktopGL)', platform: 'windows', format: 'exe', mode: 'local-toolchain', requirements: ['.NET SDK 8'], options: [...common, { key: 'singleFile', label: 'Arquivo único', type: 'boolean', default: true }], globs: ['out/win-x64/**'] }),
  makeTarget({ id: 'desktopgl-linux', tier: 'advanced', label: 'Linux (DesktopGL)', platform: 'linux', format: 'zip', mode: 'local-toolchain', requirements: ['.NET SDK 8'], options: [...common, { key: 'singleFile', label: 'Arquivo único', type: 'boolean', default: true }], globs: ['out/linux-x64/**'] }),
  makeTarget({ id: 'desktopgl-macos', tier: 'advanced', label: 'macOS (DesktopGL)', platform: 'macos', format: 'zip', mode: 'local-toolchain', requirements: ['.NET SDK 8'], options: [...common, { key: 'macArch', label: 'Arquitetura', type: 'select', options: ['osx-arm64', 'osx-x64'], default: 'osx-arm64' }], globs: ['out/osx-*/**'] }),
  makeTarget({ id: 'android-apk', tier: 'advanced', label: 'Android APK', platform: 'android', format: 'apk', mode: 'local-toolchain', requirements: ['.NET SDK 8', 'workload android', 'Android SDK', 'JDK 17'], options: androidOpts, globs: ['out/android/*-Signed.apk', 'out/android/*.apk'] }),
  makeTarget({ id: 'android-aab', tier: 'advanced', label: 'Android AAB (Play Store)', platform: 'android', format: 'aab', mode: 'server', requirements: ['.NET SDK 8', 'workload android', 'Android SDK', 'JDK 17', 'keystore'], options: androidOpts, globs: ['out/android/*-Signed.aab', 'out/android/*.aab'] }),
  makeTarget({ id: 'ios-ipa', tier: 'advanced', label: 'iOS (IPA)', platform: 'ios', format: 'ipa', mode: 'server', requirements: ['macOS + Xcode', '.NET SDK 8', 'workload ios', 'certificado Apple'], options: [...common, { key: 'codesignKey', label: 'Certificado', type: 'string', default: 'Apple Distribution' }, { key: 'provisioningProfile', label: 'Provisioning profile', type: 'string' }], globs: ['out/ios/*.ipa'] }),
];
