import JSZip from 'jszip';
import type { BuildArtifact, BuildContext, BuildTarget, ProjectContext } from '../../core/types';

/**
 * LÖVE build targets.
 *  - .love: zip made inside the app (JSZip) — runs on any LÖVE 11.5 install / love-android.
 *  - web (love.js), Android APK/AAB (love-android) and desktop packages need
 *    external toolchains: they are sent to the build server (ctx.server). The
 *    native session also registers local-toolchain targets (`native-love-*`)
 *    when running inside the desktop app.
 */

const EXCLUDE = [/^\.git\//, /(^|\/)\.git(ignore|attributes|keep)$/, /^\.gameide\//, /^builds?\//, /\.love$/i, /^gameide\.json$/, /(^|\/)\.DS_Store$/, /(^|\/)Thumbs\.db$/];

export function safeName(name: string): string {
  return (name || 'jogo').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '') || 'jogo';
}

/** files that go into the .love archive */
export async function loveFiles(project: ProjectContext, extraExclude: RegExp[] = []): Promise<string[]> {
  const all = await project.listFiles();
  return all.filter((f) => ![...EXCLUDE, ...extraExclude].some((re) => re.test(f)));
}

export async function makeLoveZip(ctx: BuildContext): Promise<Blob> {
  const { project } = ctx;
  const extra = String(ctx.options.exclude ?? '').split(',').map((s) => s.trim()).filter(Boolean).map((g) => globToRe(g));
  const files = await loveFiles(project, extra);
  if (!files.includes('main.lua')) throw new Error('main.lua precisa estar na raiz do projeto para gerar um .love');
  const zip = new JSZip();
  let i = 0;
  for (const f of files) {
    if (ctx.signal.aborted) throw new Error('Build cancelado');
    zip.file(f, await project.readBinary(f));
    ctx.progress(0.1 + 0.6 * (++i / files.length), f);
  }
  ctx.log(`${files.length} arquivos adicionados`);
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: ctx.options.compress === false ? 0 : 6 }, mimeType: 'application/x-love-game' },
    (m) => ctx.progress(0.7 + 0.3 * (m.percent / 100)));
}

function globToRe(g: string): RegExp {
  const re = g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '§').replace(/\*/g, '[^/]*').replace(/§/g, '.*').replace(/\?/g, '.');
  return new RegExp('^' + re + '$');
}

async function projectZip(ctx: BuildContext): Promise<Blob> {
  const zip = new JSZip();
  for (const f of await ctx.project.listFiles()) {
    if (/^\.git\//.test(f) || /^builds?\//.test(f)) continue;
    zip.file(f, await ctx.project.readBinary(f));
  }
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}

/** remote build: zip + (for convenience) the .love itself in options */
async function viaServer(ctx: BuildContext, target: string, need: string): Promise<BuildArtifact[]> {
  if (!ctx.server) {
    throw new Error(`${need}\nEste alvo precisa de um servidor de build: configure em Build > Servidor. ` +
      'No app desktop, use também os alvos nativos "(via disco)" quando o LÖVE estiver instalado.');
  }
  ctx.progress(0.05, 'Gerando .love');
  const love = await makeLoveZip({ ...ctx, progress: (f, l) => ctx.progress(0.05 + f * 0.25, l) });
  ctx.progress(0.3, 'Compactando projeto');
  const zip = await projectZip(ctx);
  ctx.log(`Enviando ${(zip.size / 1024).toFixed(0)} KB para ${ctx.server.url}`);
  return ctx.server.submit(
    { target, framework: 'love2d', zip, options: { ...ctx.options, loveVersion: '11.5', loveSize: love.size } },
    { log: (l) => ctx.log(l), progress: (f) => ctx.progress(0.35 + f * 0.65), signal: ctx.signal },
  );
}

/* ------------------------------------------------ modo Rápido (runners prontos) */

const ORIENT: Record<string, string | undefined> = { auto: undefined, landscape: 'sensorLandscape', portrait: 'sensorPortrait', sensor: 'fullSensor' };
const SIGN_OPTIONS: BuildTarget['options'] = [
  { key: 'keystore', label: 'Keystore (.jks/.p12)', type: 'file', help: 'Sem keystore o pacote sai assinado com a chave de depuração desta instalação' },
  { key: 'keyAlias', label: 'Alias da chave', type: 'string', default: 'key' },
  { key: 'keystorePassword', label: 'Senha do keystore', type: 'string', default: '' },
  { key: 'keyPassword', label: 'Senha da chave', type: 'string', default: '' },
];
const ABI_OPTION = { key: 'abi', label: 'APK menor (só um tipo de processador)', type: 'select' as const, options: ['universal', 'arm64-v8a', 'armeabi-v7a', 'x86_64', 'x86'], default: 'universal', help: 'universal = roda em qualquer celular, inclusive 32 bits. arm64-v8a: celulares 64 bits; armeabi-v7a: celulares 32 bits. O AAB sempre leva todos.' };
const ORIENT_OPTION = { key: 'orientation', label: 'Orientação', type: 'select' as const, options: ['auto', 'landscape', 'portrait', 'sensor'], default: 'auto', help: 'auto = a orientação do projeto (gameide.json)' };

function runners(ctx: BuildContext) {
  if (!ctx.runners) throw new Error('Esta versão do painel Build não oferece runners prontos.');
  return ctx.runners;
}
async function loveBytes(ctx: BuildContext, from: number, to: number): Promise<Uint8Array> {
  ctx.progress(from, 'Gerando .love');
  const love = await makeLoveZip({ ...ctx, progress: (f, l) => ctx.progress(from + f * (to - from), l) });
  ctx.log(`.love: ${(love.size / 1024).toFixed(0)} KB`);
  return new Uint8Array(await love.arrayBuffer());
}
const androidRunner = (format: 'apk' | 'aab'): BuildTarget => ({
  id: `love-runner-${format}`, tier: 'fast', mode: 'in-app', platform: 'android', format,
  label: format === 'apk' ? 'Android APK' : 'Android App Bundle (AAB)',
  requirements: ['Nenhum: usa o runner love-android 11.5 pronto (baixado uma vez)', format === 'aab' ? 'Keystore de upload para a Play Store' : 'Ícone opcional (PNG quadrado)'],
  options: [ORIENT_OPTION, ...(format === 'apk' ? [ABI_OPTION] : []), { key: 'exclude', label: 'Excluir (globs separados por vírgula)', type: 'string', default: '' }, ...SIGN_OPTIONS!],
  async build(ctx) {
    // O love-android 11.5 (sabor embed) só lê assets/game.love quando o jogo chega por intent;
    // no lançamento normal ele monta a pasta assets/ do APK. Então o jogo vai solto em assets/.
    ctx.progress(0.02, 'Lendo o projeto');
    const extra = String(ctx.options.exclude ?? '').split(',').map((x) => x.trim()).filter(Boolean).map(globToRe);
    const list = await loveFiles(ctx.project, extra);
    if (!list.includes('main.lua')) throw new Error('main.lua precisa estar na raiz do projeto');
    const files: Record<string, Uint8Array> = {};
    for (const f of list) files['assets/' + f] = await ctx.project.readBinary(f);
    ctx.log(`${list.length} arquivos do jogo em assets/`);
    const art = await runners(ctx).android({
      runner: `love-android-${format}`, files, orientation: ORIENT[String(ctx.options.orientation ?? 'auto')],
      remove: (p) => p === 'assets/game.love',
    });
    ctx.log(`${art.name}: ${(art.data.size / 1048576).toFixed(1)} MB${format === 'apk' ? ', assinado (v1+v2)' : ', assinado (JAR)'}`);
    return [art];
  },
});

const desktopRunner: BuildTarget[] = [
  {
    id: 'love-runner-windows', tier: 'fast', mode: 'in-app', platform: 'windows', format: 'zip', label: 'Windows (.exe fundido)',
    requirements: ['Nenhum: usa o LÖVE 11.5 win64 oficial (baixado uma vez)'],
    async build(ctx) {
      const love = await loveBytes(ctx, 0.02, 0.3);
      const base = safeName(ctx.project.manifest.name);
      const r = runners(ctx);
      const icon = await r.icon();
      const art = await r.desktop({
        runner: 'love-windows', output: 'zip', root: base,
        map: (p) => /^(lovec\.exe|changes\.txt|readme\.txt|love\.ico|game\.ico)$/i.test(p) ? null : p === 'love.exe' ? `${base}.exe` : p,
        edit: { [`${base}.exe`]: async (raw) => {
          const exe = icon ? await r.exeIcon(raw, icon) : raw;
          if (icon) ctx.log('Ícone do jogo aplicado ao .exe');
          const out = new Uint8Array(exe.length + love.length); out.set(exe); out.set(love, exe.length); return out;
        } },
      });
      ctx.log(`${art.name}: ${base}.exe (love.exe + .love) com as DLLs do LÖVE. Descompacte e rode ${base}.exe.`);
      return [art];
    },
  },
  {
    id: 'love-runner-linux', tier: 'fast', mode: 'in-app', platform: 'linux', format: 'tar.gz', label: 'Linux x86_64 (AppImage + .love)',
    requirements: ['Nenhum: usa o AppImage oficial do LÖVE 11.5 (baixado uma vez)', 'No Linux: FUSE, ou APPIMAGE_EXTRACT_AND_RUN=1'],
    async build(ctx) {
      const love = await loveBytes(ctx, 0.02, 0.3);
      const base = safeName(ctx.project.manifest.name);
      const script = `#!/bin/sh\n# ${ctx.project.manifest.name}: LÖVE 11.5 (AppImage) com o jogo ao lado\nDIR="$(dirname "$(readlink -f "$0")")"\nexec "$DIR/love.AppImage" "$DIR/game.love" "$@"\n`;
      const art = await runners(ctx).desktop({
        runner: 'love-linux', output: 'tar.gz', root: base, map: () => 'love.AppImage',
        add: [{ path: 'game.love', data: love }, { path: base, data: new TextEncoder().encode(script), mode: 0o755 }],
      });
      ctx.log(`${art.name}: extraia com "tar xzf" e rode ./${base}/${base}`);
      return [art];
    },
  },
  {
    id: 'love-runner-macos', tier: 'fast', mode: 'in-app', platform: 'macos', format: 'zip', label: 'macOS (.app)',
    requirements: ['Nenhum: usa o love.app 11.5 oficial (baixado uma vez)', 'Sem assinatura Apple: no Mac, abra com Ctrl+clique > Abrir'],
    async build(ctx) {
      const love = await loveBytes(ctx, 0.02, 0.3);
      const m = ctx.project.manifest;
      const name = m.name || 'Jogo';
      const id = String(ctx.options.packageId || m.packageId || `com.gameide.${safeName(name).toLowerCase().replace(/[^a-z0-9]/g, '')}`);
      const version = String(ctx.options.version || m.version || '1.0.0');
      const r = runners(ctx);
      const icon = await r.icon();
      const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
      const plist = (data: Uint8Array) => {
        let x = new TextDecoder().decode(data);
        // como na wiki do LÖVE (Game Distribution): o app deixa de se registrar para abrir arquivos .love
        x = x.replace(/\t<key>CFBundleDocumentTypes<\/key>\n\t<array>[\s\S]*?\n\t<\/array>\n/, '');
        x = x.replace(/\t<key>UTExportedTypeDeclarations<\/key>\n\t<array>[\s\S]*?\n\t<\/array>\n/, '');
        const set = (k: string, v: string) => { x = x.replace(new RegExp(`(<key>${k}</key>\\s*<string>)[^<]*(</string>)`), `$1${esc(v)}$2`); };
        set('CFBundleIdentifier', id); set('CFBundleName', name); set('CFBundleShortVersionString', version);
        if (icon) x = x.replace(/\t<key>CFBundleIconName<\/key>\n\t<string>[^<]*<\/string>\n/, ''); // usa o .icns, não o Assets.car
        return new TextEncoder().encode(x);
      };
      const add = [{ path: 'Contents/Resources/game.love', data: love }];
      if (icon) add.push({ path: 'Contents/Resources/OS X AppIcon.icns', data: await r.icns(icon) });
      const art = await r.desktop({ runner: 'love-macos', output: 'zip', root: `${name}.app`, edit: { 'Contents/Info.plist': plist }, add });
      ctx.log(`${art.name}: ${name}.app (sem assinatura Apple; no Mac: Ctrl+clique > Abrir, ou xattr -cr "${name}.app")`);
      return [art];
    },
  },
];

const runnerTargets: BuildTarget[] = [androidRunner('apk'), androidRunner('aab'), ...desktopRunner];

export const buildTargets: BuildTarget[] = [
  ...runnerTargets,
  {
    id: 'love-file', label: 'Arquivo .love', platform: 'any', format: 'love', mode: 'in-app',
    requirements: ['Nenhum — gerado no próprio app'],
    options: [
      { key: 'compress', label: 'Comprimir (DEFLATE)', type: 'boolean', default: true },
      { key: 'exclude', label: 'Excluir (globs separados por vírgula)', type: 'string', default: '', help: 'ex.: docs/**, *.psd' },
    ],
    async build(ctx) {
      ctx.progress(0.02, 'Listando arquivos');
      const blob = await makeLoveZip(ctx);
      const name = `${safeName(ctx.project.manifest.name)}.love`;
      ctx.log(`${name}: ${(blob.size / 1024).toFixed(1)} KB. Rode com "love ${name}" ou abra no LÖVE para Android.`);
      return [{ name, data: blob, mime: 'application/x-love-game' }];
    },
  },
  {
    id: 'love-web', tier: 'advanced', label: 'Web (love.js)', platform: 'web', format: 'zip', mode: 'server',
    requirements: ['Servidor de build com Node.js e love.js (npx love.js)'],
    options: [
      { key: 'mode', label: 'Modo love.js', type: 'select', options: ['compat', 'release'], default: 'compat', help: 'compat roda sem SharedArrayBuffer (hospedagem comum)' },
      { key: 'memory', label: 'Memória (MB)', type: 'number', default: 64 },
      { key: 'title', label: 'Título da página', type: 'string', default: '' },
    ],
    build: (ctx) => viaServer(ctx, 'love-web', 'O pacote web usa o love.js (Emscripten), que roda fora do app.'),
  },
  {
    id: 'love-android-apk', tier: 'advanced', label: 'Android APK (servidor)', platform: 'android', format: 'apk', mode: 'server',
    requirements: ['Servidor de build com love-android 11.5 + Android SDK/Gradle', 'packageId no projeto'],
    options: [
      { key: 'orientation', label: 'Orientação', type: 'select', options: ['landscape', 'portrait', 'sensor'], default: 'landscape' },
      { key: 'debuggable', label: 'Debuggable', type: 'boolean', default: false },
      { key: 'keystore', label: 'Keystore (.jks)', type: 'file', help: 'Sem keystore o APK sai assinado com chave de debug' },
      { key: 'keyAlias', label: 'Alias da chave', type: 'string', default: 'key' },
      { key: 'keystorePassword', label: 'Senha do keystore', type: 'string', default: '' },
      { key: 'keyPassword', label: 'Senha da chave', type: 'string', default: '' },
    ],
    build: (ctx) => viaServer(ctx, 'love-android-apk', 'O APK é montado com o love-android (Gradle/Android SDK).'),
  },
  {
    id: 'love-android-aab', tier: 'advanced', label: 'Android AAB (servidor)', platform: 'android', format: 'aab', mode: 'server',
    requirements: ['Servidor de build com love-android 11.5 + Android SDK/Gradle', 'Keystore de release'],
    options: [
      { key: 'orientation', label: 'Orientação', type: 'select', options: ['landscape', 'portrait', 'sensor'], default: 'landscape' },
      { key: 'keystore', label: 'Keystore (.jks)', type: 'file' },
      { key: 'keyAlias', label: 'Alias da chave', type: 'string', default: 'key' },
      { key: 'keystorePassword', label: 'Senha do keystore', type: 'string', default: '' },
      { key: 'keyPassword', label: 'Senha da chave', type: 'string', default: '' },
    ],
    build: (ctx) => viaServer(ctx, 'love-android-aab', 'O AAB é montado com o love-android (Gradle/Android SDK).'),
  },
  {
    id: 'love-windows', tier: 'advanced', label: 'Windows .exe (servidor)', platform: 'windows', format: 'zip', mode: 'server',
    requirements: ['Servidor de build com LÖVE 11.5 win64', 'ou o alvo nativo "Windows .exe (LÖVE fundido)" no app desktop'],
    options: [{ key: 'arch', label: 'Arquitetura', type: 'select', options: ['win64', 'win32'], default: 'win64' }],
    build: (ctx) => viaServer(ctx, 'love-windows', 'O executável é o love.exe concatenado com o .love, mais as DLLs do LÖVE.'),
  },
  {
    id: 'love-macos', tier: 'advanced', label: 'macOS .app (servidor)', platform: 'macos', format: 'zip', mode: 'server',
    requirements: ['Servidor de build com love.app 11.5'],
    build: (ctx) => viaServer(ctx, 'love-macos', 'O .app é o love.app com o .love em Contents/Resources e Info.plist ajustado.'),
  },
  {
    id: 'love-linux', tier: 'advanced', label: 'Linux AppImage (servidor)', platform: 'linux', format: 'appimage', mode: 'server',
    requirements: ['Servidor de build com o AppImage do LÖVE 11.5 + appimagetool'],
    build: (ctx) => viaServer(ctx, 'love-linux', 'O AppImage é o do LÖVE 11.5 com o .love fundido ao binário.'),
  },
];
