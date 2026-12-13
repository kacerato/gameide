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

export const buildTargets: BuildTarget[] = [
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
    id: 'love-web', label: 'Web (love.js)', platform: 'web', format: 'zip', mode: 'server',
    requirements: ['Servidor de build com Node.js e love.js (npx love.js)'],
    options: [
      { key: 'mode', label: 'Modo love.js', type: 'select', options: ['compat', 'release'], default: 'compat', help: 'compat roda sem SharedArrayBuffer (hospedagem comum)' },
      { key: 'memory', label: 'Memória (MB)', type: 'number', default: 64 },
      { key: 'title', label: 'Título da página', type: 'string', default: '' },
    ],
    build: (ctx) => viaServer(ctx, 'love-web', 'O pacote web usa o love.js (Emscripten), que roda fora do app.'),
  },
  {
    id: 'love-android-apk', label: 'Android APK', platform: 'android', format: 'apk', mode: 'server',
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
    id: 'love-android-aab', label: 'Android App Bundle (AAB)', platform: 'android', format: 'aab', mode: 'server',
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
    id: 'love-windows', label: 'Windows (.exe fundido)', platform: 'windows', format: 'zip', mode: 'server',
    requirements: ['Servidor de build com LÖVE 11.5 win64', 'ou o alvo nativo "Windows .exe (LÖVE fundido)" no app desktop'],
    options: [{ key: 'arch', label: 'Arquitetura', type: 'select', options: ['win64', 'win32'], default: 'win64' }],
    build: (ctx) => viaServer(ctx, 'love-windows', 'O executável é o love.exe concatenado com o .love, mais as DLLs do LÖVE.'),
  },
  {
    id: 'love-macos', label: 'macOS (.app)', platform: 'macos', format: 'zip', mode: 'server',
    requirements: ['Servidor de build com love.app 11.5'],
    build: (ctx) => viaServer(ctx, 'love-macos', 'O .app é o love.app com o .love em Contents/Resources e Info.plist ajustado.'),
  },
  {
    id: 'love-linux', label: 'Linux (AppImage)', platform: 'linux', format: 'appimage', mode: 'server',
    requirements: ['Servidor de build com o AppImage do LÖVE 11.5 + appimagetool'],
    build: (ctx) => viaServer(ctx, 'love-linux', 'O AppImage é o do LÖVE 11.5 com o .love fundido ao binário.'),
  },
];
