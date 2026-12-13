/**
 * Build targets executed with local toolchains through the native shell:
 *   LÖVE    → .love and Windows .exe "fundido" (love.exe + .love + DLLs)
 *   Solar2D → CoronaBuilder (Win32 / Android APK), experimental
 * When the toolchain is missing they fall back to the build server
 * (src/tools/build/SERVER_PROTOCOL.md) if one is configured.
 * MonoGame targets live in its own extension and use the toolchain bridge.
 */
import type { BuildArtifact, BuildContext, BuildTarget, Disposable, ExtensionContext } from '../../core/types';
import { joinPath, native, runToEnd } from './bridge';
import { host, installHint, locate, LOVE_FRAMEWORKS, SOLAR_FRAMEWORKS } from './engines';
import { buildDir, safeName } from './toolchain';
import { syncTo } from './workspace';

const MIME: Record<string, string> = {
  zip: 'application/zip', love: 'application/x-love-game', apk: 'application/vnd.android.package-archive', exe: 'application/vnd.microsoft.portable-executable',
};

async function artifact(path: string): Promise<BuildArtifact> {
  const name = path.replace(/\\/g, '/').split('/').pop()!;
  const ext = name.split('.').pop()!.toLowerCase();
  const mime = MIME[ext] ?? 'application/octet-stream';
  return { name, data: new Blob([(await native.readFile(path)) as BlobPart], { type: mime }), mime };
}

async function projectFiles(ctx: BuildContext): Promise<Map<string, Uint8Array>> {
  const out = new Map<string, Uint8Array>();
  for (const f of await ctx.project.listFiles()) out.set(f, await ctx.project.readBinary(f));
  return out;
}

/** write the project into <base>/.build/<name>/src and return [root, src] */
async function stage(ctx: BuildContext): Promise<{ root: string; src: string }> {
  const root = await buildDir(ctx.project.manifest.name);
  const src = joinPath(root, 'src');
  ctx.progress(0.05, 'Copiando projeto para o disco');
  await syncTo(src, await projectFiles(ctx), true);
  return { root, src };
}

async function viaServer(ctx: BuildContext, target: string, framework: string, why: string): Promise<BuildArtifact[]> {
  if (!ctx.server) throw new Error(why + '\nOu configure um servidor de build (Build → Configurar servidor).');
  ctx.log(`${why} Enviando para o servidor de build…`, 'warn');
  const { src, root } = await stage(ctx);
  const zipPath = joinPath(root, 'project.zip');
  await native.zipDir(src, zipPath, ['.git']);
  const zip = new Blob([(await native.readFile(zipPath)) as BlobPart], { type: 'application/zip' });
  return ctx.server.submit({ target, framework, zip, options: ctx.options }, { log: (l) => ctx.log(l), progress: (f) => ctx.progress(0.1 + f * 0.9), signal: ctx.signal });
}

/* ------------------------------------------------------------------ LÖVE */

function loveTargets(framework: string): BuildTarget[] {
  const dotLove: BuildTarget = {
    id: 'native-love-file', label: '.love (via disco)', platform: 'any', format: 'love', mode: 'local-toolchain',
    requirements: ['app desktop (Tauri)'],
    async build(ctx) {
      const { root, src } = await stage(ctx);
      const out = joinPath(root, `${safeName(ctx.project.manifest.name)}.love`);
      ctx.progress(0.5, 'Compactando .love');
      const n = await native.zipDir(src, out, ['.git', '.gameide', '*.love']);
      ctx.log(`${n} arquivo(s) em ${out}`);
      return [await artifact(out)];
    },
  };
  const windowsExe: BuildTarget = {
    id: 'native-love-windows', label: 'Windows .exe (LÖVE fundido)', platform: 'windows', format: 'zip', mode: 'local-toolchain',
    requirements: ['Windows', 'LÖVE 11.x instalado (love.exe + DLLs)'],
    async build(ctx) {
      const love = await locate('love', true);
      const h = await host();
      if (!love || h.os !== 'windows') return viaServer(ctx, 'windows-exe', framework, love ? 'O .exe fundido precisa ser gerado no Windows.' : `love.exe não encontrado. ${await installHint('love')}`);
      const { root, src } = await stage(ctx);
      const name = safeName(ctx.project.manifest.name);
      const loveFile = joinPath(root, `${name}.love`);
      ctx.progress(0.3, 'Compactando .love');
      await native.zipDir(src, loveFile, ['.git', '.gameide', '*.love']);
      ctx.progress(0.6, 'Fundindo com love.exe');
      const outDir = joinPath(root, 'win64', name);
      await native.remove(joinPath(root, 'win64'));
      const exe = await native.loveFuse(love, loveFile, outDir, name);
      ctx.log(`Executável: ${exe}`);
      ctx.progress(0.85, 'Compactando pasta do jogo');
      const zip = joinPath(root, `${name}-win64.zip`);
      await native.zipDir(joinPath(root, 'win64'), zip);
      return [await artifact(zip), await artifact(loveFile)];
    },
  };
  return [dotLove, windowsExe];
}

/* --------------------------------------------------------------- Solar2D */

function luaString(s: string): string { return JSON.stringify(s); }

function solarTarget(framework: string, platform: 'win32' | 'android'): BuildTarget {
  const android = platform === 'android';
  return {
    id: android ? 'native-solar2d-android' : 'native-solar2d-win32',
    label: android ? 'Android APK (CoronaBuilder local)' : 'Windows (CoronaBuilder local)',
    platform: android ? 'android' : 'windows',
    format: android ? 'apk' : 'zip',
    mode: 'local-toolchain',
    requirements: ['Solar2D instalado (CoronaBuilder)', ...(android ? ['keystore (opcional: usa debug.keystore do Solar2D)'] : [])],
    options: android ? [
      { key: 'versionCode', label: 'Version code', type: 'number', default: 1 },
      { key: 'keystore', label: 'Keystore', type: 'file', help: 'Vazio = chave debug do Solar2D (só para testes)' },
      { key: 'keyAlias', label: 'Alias', type: 'string', default: 'androiddebugkey' },
      { key: 'keystorePassword', label: 'Senha do keystore', type: 'string' },
      { key: 'keyPassword', label: 'Senha da chave', type: 'string' },
    ] : [],
    async build(ctx) {
      const builder = await locate('corona-builder', true);
      if (!builder) return viaServer(ctx, android ? 'android-apk' : 'windows-exe', framework, `CoronaBuilder não encontrado. ${await installHint('corona-builder')}`);
      const { root, src } = await stage(ctx);
      const m = ctx.project.manifest;
      const dst = joinPath(root, platform);
      await native.remove(dst);
      const o = ctx.options;
      const params: Record<string, string> = {
        platform, appName: m.name, appVersion: m.version || '1.0', dstPath: dst, projectPath: src,
      };
      if (android) {
        params.androidAppPackage = m.packageId || `com.gameide.${safeName(m.name).toLowerCase().replace(/[^a-z0-9]/g, '')}`;
        params.androidVersionCode = String(o.versionCode ?? 1);
        if (o.keystore instanceof Blob) {
          const ks = new Uint8Array(await o.keystore.arrayBuffer());
          await syncTo(joinPath(root, 'keys'), new Map([['release.keystore', ks]]), true);
          params.certificatePath = joinPath(root, 'keys', 'release.keystore');
          params.keystorePassword = String(o.keystorePassword ?? '');
          params.keystoreAlias = String(o.keyAlias ?? '');
          params.keystoreAliasPassword = String(o.keyPassword || o.keystorePassword || '');
        } else {
          // Solar2D ships a debug keystore next to the simulator
          params.certificatePath = joinPath(builder.replace(/[\\/][^\\/]+$/, ''), 'Resources', 'debug.keystore');
          params.keystorePassword = 'android';
          params.keystoreAlias = 'androiddebugkey';
          params.keystoreAliasPassword = 'android';
          ctx.log('Usando debug.keystore do Solar2D (não publique esse APK).', 'warn');
        }
      }
      const paramsLua = 'return {\n' + Object.entries(params).map(([k, v]) => `  ${k} = ${luaString(v)},`).join('\n') + '\n}\n';
      const paramsDir = joinPath(root, 'params');
      await syncTo(paramsDir, new Map([['build.lua', new TextEncoder().encode(paramsLua)]]), true);
      ctx.progress(0.2, 'CoronaBuilder build');
      try {
        const code = await runToEnd({ program: builder, args: ['build', '--lua', joinPath(paramsDir, 'build.lua')], cwd: root },
          (l, lvl) => ctx.log(l, lvl === 'warn' ? 'warn' : lvl), ctx.signal);
        if (code !== 0) throw new Error(`CoronaBuilder terminou com código ${code}`);
      } finally {
        await native.remove(paramsDir).catch(() => {}); // the params file holds passwords
      }
      ctx.progress(0.9, 'Coletando artefatos');
      const files = await native.listFiles(dst);
      const apk = files.find((f) => f.path.endsWith('.apk'));
      if (android) {
        if (!apk) throw new Error('CoronaBuilder terminou mas nenhum .apk foi gerado em ' + dst);
        return [await artifact(joinPath(dst, apk.path))];
      }
      const zip = joinPath(root, `${safeName(m.name)}-win32.zip`);
      await native.zipDir(dst, zip);
      return [await artifact(zip)];
    },
  };
}

/* ---------------------------------------------------------------- wiring */

/** register targets for whichever framework ids are installed (aliases differ per session) */
export function registerBuildTargets(ctx: ExtensionContext): Disposable {
  const done = new Map<string, Disposable[]>();
  const scan = () => {
    for (const fw of ctx.registry.frameworks.keys()) {
      if (done.has(fw)) continue;
      let targets: BuildTarget[] = [];
      if (LOVE_FRAMEWORKS.includes(fw)) targets = loveTargets(fw);
      // Solar2D: the solar2d extension runs CoronaBuilder itself through __GAMEIDE_TOOLCHAIN__;
      // solarTarget() stays available for frameworks that ship no build of their own.
      else if (SOLAR_FRAMEWORKS.includes(fw) && !ctx.registry.targetsFor(fw).some((t) => t.mode === 'local-toolchain')) targets = [solarTarget(fw, 'android'), solarTarget(fw, 'win32')];
      else continue;
      done.set(fw, targets.map((t) => ctx.registerBuildTarget(fw, t)));
    }
  };
  scan();
  const sub = ctx.events.on('registry:changed', scan);
  return { dispose() { sub.dispose(); for (const l of done.values()) l.forEach((d) => d.dispose()); done.clear(); } };
}
