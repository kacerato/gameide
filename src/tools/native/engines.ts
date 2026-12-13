/**
 * Native engines the IDE can drive and how to find them. Paths can be set in
 * settings (native.<engine>.path); otherwise the Rust side searches PATH,
 * the default install folders and engines bundled with the app.
 */
import { settings } from '../../core/settings';
import { native, type HostInfo } from './bridge';

export type EngineKind = 'love' | 'solar2d' | 'dotnet' | 'corona-builder';

export interface EngineSpec {
  kind: EngineKind;
  name: string;
  /** framework ids handled (aliases included: other sessions own the ids) */
  frameworks: string[];
  settingKey: string;
  install: Record<'windows' | 'macos' | 'linux' | 'mobile', string>;
}

export const LOVE_FRAMEWORKS = ['love2d', 'love'];
export const SOLAR_FRAMEWORKS = ['solar2d', 'corona'];
export const MONOGAME_FRAMEWORKS = ['monogame'];

export const ENGINES: Record<EngineKind, EngineSpec> = {
  love: {
    kind: 'love', name: 'LÖVE', frameworks: LOVE_FRAMEWORKS, settingKey: 'native.love.path',
    install: {
      windows: 'Instale o LÖVE 11.5 (love2d.org, opção "64-bit installer") ou extraia o zip e informe o caminho do love.exe em Configurações → native.love.path. Procurado em: PATH, C:\\Program Files\\LOVE\\love.exe, %LOCALAPPDATA%\\Programs\\LOVE, scoop.',
      macos: 'Baixe o LÖVE para macOS (love2d.org), mova love.app para /Applications ou informe .../love.app/Contents/MacOS/love em native.love.path.',
      linux: 'Instale pelo gerenciador de pacotes (apt install love / flatpak / AppImage) ou informe o executável em native.love.path.',
      mobile: 'Para testar LÖVE neste aparelho, use o preview web.',
    },
  },
  solar2d: {
    kind: 'solar2d', name: 'Solar2D Simulator', frameworks: SOLAR_FRAMEWORKS, settingKey: 'native.solar2d.path',
    install: {
      windows: 'Instale o Solar2D (solar2d.com → Download → Windows). Procurado em C:\\Program Files (x86)\\Corona Labs\\Corona\\Corona Simulator.exe; outro local: native.solar2d.path.',
      macos: 'Instale o Solar2D (solar2d.com) em /Applications (pasta Corona-XXXX ou Solar2D-XXXX) ou informe o executável do "Corona Simulator" em native.solar2d.path.',
      linux: 'O Solar2D Simulator não tem build oficial para Linux; use o preview web ou o Solar2D Simulator via Wine e informe o caminho em native.solar2d.path.',
      mobile: 'Para testar Solar2D neste aparelho, use o preview web.',
    },
  },
  dotnet: {
    kind: 'dotnet', name: '.NET SDK (MonoGame)', frameworks: MONOGAME_FRAMEWORKS, settingKey: 'native.dotnet.path',
    install: {
      windows: 'Instale o .NET 8 SDK (dotnet.microsoft.com) e os templates MonoGame (dotnet new install MonoGame.Templates.CSharp). Outro local: native.dotnet.path.',
      macos: 'Instale o .NET 8 SDK (dotnet.microsoft.com) e os templates MonoGame.',
      linux: 'Instale o .NET 8 SDK (dotnet-sdk-8.0) e os templates MonoGame.',
      mobile: 'Gere a versão para Android ou iOS pelo servidor de build.',
    },
  },
  'corona-builder': {
    kind: 'corona-builder', name: 'Solar2D CoronaBuilder', frameworks: SOLAR_FRAMEWORKS, settingKey: 'native.coronaBuilder.path',
    install: {
      windows: 'O CoronaBuilder.exe vem junto com o Solar2D (mesma pasta do Corona Simulator).',
      macos: 'O CoronaBuilder fica em /Applications/Corona-XXXX/Native/Corona/mac/bin/CoronaBuilder.app.',
      linux: 'Sem CoronaBuilder para Linux: use o servidor de build.',
      mobile: 'Builds Solar2D no celular: use o servidor de build.',
    },
  },
};

let hostInfo: Promise<HostInfo> | null = null;
export function host(): Promise<HostInfo> { return (hostInfo ??= native.hostInfo()); }

const cache = new Map<string, { at: number; path: string | null }>();

/** absolute path of the engine executable, or null (cached for a few seconds) */
export async function locate(kind: EngineKind | string, fresh = false): Promise<string | null> {
  const spec = ENGINES[kind as EngineKind];
  const configured = spec ? settings.get<string>(spec.settingKey, '') : '';
  const key = `${kind}|${configured}`;
  const hit = cache.get(key);
  if (!fresh && hit && Date.now() - hit.at < 5000) return hit.path;
  let path: string | null = null;
  try { path = await native.locate(kind, configured || undefined); } catch { path = null; }
  cache.set(key, { at: Date.now(), path });
  return path;
}

export async function installHint(kind: EngineKind): Promise<string> {
  const h = await host();
  const spec = ENGINES[kind];
  if (h.mobile) return spec.install.mobile;
  return h.os === 'windows' ? spec.install.windows : h.os === 'macos' ? spec.install.macos : spec.install.linux;
}
