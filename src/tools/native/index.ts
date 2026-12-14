/**
 * Native tool: everything that only exists inside the Tauri shell
 * (src-tauri). In the browser build this extension activates as a no-op.
 *
 *  - PreviewTransport per engine (LÖVE, Solar2D Simulator, MonoGame/dotnet)
 *    with the Lua debug agent (lua/gameide_debug.lua) over TCP
 *  - StyLua / selene LanguageService for Lua frameworks
 *  - local-toolchain build targets + `__GAMEIDE_TOOLCHAIN__` bridge
 *  - "Motores nativos" panel and commands (sync workspace, keystore, APK signing)
 */
import type { Disposable, ToolExtension } from '../../core/types';
import { handleAndroidBack } from './android-back';
import { handleAndroidDownloads } from './android-share';
import { isNative, native } from './bridge';
import { registerBuildTargets } from './builds';
import { registerCommands } from './commands';
import { ENGINES, host, installHint, locate, type EngineKind } from './engines';
import { registerLuaServices } from './lua-services';
import { enginesPanel } from './panel';
import { toolchain } from './toolchain';
import { LOVE_ADAPTER, MONOGAME_ADAPTER, NativeTransport, SOLAR2D_ADAPTER } from './transport';

const extension: ToolExtension = {
  kind: 'tool',
  id: 'native',
  name: 'Runtime nativo',
  version: '0.1.0',
  description: 'Executa jogos nos motores reais (LÖVE, Solar2D, MonoGame) com depuração, builds com toolchains locais e StyLua/selene embutidos. Só no app instalado.',
  icon: 'bolt',
  activate(ctx) {
    if (!isNative()) return;
    ctx.settings.defaults({
      'native.workspaceDir': '',
      'native.love.path': '',
      'native.solar2d.path': '',
      'native.solar2d.args': '-no-console YES -project {main}',
      'native.coronaBuilder.path': '',
      'native.dotnet.path': '',
      'native.breakOnError': true,
      'native.format.enabled': true,
      'native.format.columnWidth': 120,
      'native.lint.enabled': true,
    });
    // a reloaded page has no handles to processes started before: stop them
    void native.killAll().then((n) => { if (n) console.info(`[native] ${n} processo(s) órfão(s) encerrado(s)`); }).catch(() => {});
    (globalThis as any).__GAMEIDE_TOOLCHAIN__ = toolchain;
    const warned = new Set<EngineKind>();
    const transports =[LOVE_ADAPTER, SOLAR2D_ADAPTER, MONOGAME_ADAPTER].map((a) => new NativeTransport(a));
    const subs: Disposable[] = [];
    // Android only: back button (desktop has no back-button event)
    void host().then((h) => { if (h.os === 'android') subs.push(handleAndroidBack(), handleAndroidDownloads((m) => ctx.notify.error(m))); });
    subs.push(
      ...transports.map((t) => ctx.preview.registerTransport(t)),
      registerLuaServices(ctx),
      registerBuildTargets(ctx),
      ctx.registerPanel(enginesPanel(ctx)),
      ...registerCommands(ctx),
      // once per session and engine: say why the native runtime is missing
      ctx.events.on('project:opened', ({ manifest }: { manifest: { framework: string } }) => void (async () => {
        const kind = (Object.keys(ENGINES) as EngineKind[]).find((k) => k !== 'corona-builder' && ENGINES[k].frameworks.includes(manifest.framework));
        if (!kind || warned.has(kind) || (await host()).mobile || (await locate(kind, true))) return;
        warned.add(kind);
        ctx.notify.info(`${ENGINES[kind].name} não encontrado: o preview usa o runtime web. ${await installHint(kind)}`,
          { label: 'Motores nativos', run: () => ctx.workbench.showPanel('native-engines') });
      })()),
    );
    return {
      dispose() {
        for (const t of transports) t.dispose();
        for (const s of subs) s.dispose();
        if ((globalThis as any).__GAMEIDE_TOOLCHAIN__ === toolchain) delete (globalThis as any).__GAMEIDE_TOOLCHAIN__;
      },
    };
  },
};

export default extension;
