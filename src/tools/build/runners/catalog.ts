/**
 * Catálogo dos runners publicados na Release `runners-v1` (kacerato/gameide).
 * Um runner é o motor já compilado para uma plataforma, com um jogo de exemplo
 * no lugar do jogo real. A IDE troca o jogo, o nome, o ícone, o pacote e a versão,
 * e assina. Como gerar cada arquivo: scripts/runners/README.md. Desenho e licenças:
 * docs/PRE_RUNTIMES.md.
 */

export const RUNNER_REPO = 'kacerato/gameide';
export const RUNNER_TAG = 'runners-v1';

export interface RunnerIcon { path: string; size: number }

export interface RunnerInfo {
  id: string;
  file: string;
  size: number;
  sha256: string;
  engine: 'love2d' | 'solar2d' | 'monogame';
  /** 'any' = ferramenta usada pela IDE (ex.: compilador C#), não um pacote de saída */
  platform: 'android' | 'windows' | 'macos' | 'linux' | 'any';
  format: 'apk' | 'aab' | 'zip' | 'appimage';
  engineVersion: string;
  /** Android: ID do pacote do runner (trocado pelo do jogo) */
  package?: string;
  /** Android: PNGs do ícone do app dentro do pacote (substituídos pelo ícone do jogo) */
  icons?: RunnerIcon[];
  license: string;
}

const dens = (prefix: string, name: string, list: [string, number][]) => list.map(([d, size]) => ({ path: `${prefix}res/${d}/${name}`, size }));
const LOVE_AAB_ICONS = dens('base/', 'love.png', [['drawable-mdpi-v4', 48], ['drawable-hdpi-v4', 72], ['drawable-xhdpi-v4', 96], ['drawable-xxhdpi-v4', 144], ['drawable-xxxhdpi-v4', 192]]);
const S2D_DENS: [string, number][] = [['mipmap-ldpi-v4', 36], ['mipmap-mdpi-v4', 48], ['mipmap-hdpi-v4', 72], ['mipmap-xhdpi-v4', 96], ['mipmap-xxhdpi-v4', 144], ['mipmap-xxxhdpi-v4', 192]];

const LOVE_LICENSE = 'LÖVE 11.5: zlib/libpng. Bibliotecas: LuaJIT (MIT), SDL2 (zlib), OpenAL Soft (LGPL 2.1, ligada dinamicamente), FreeType (FTL), libmodplug (domínio público), mpg123 (LGPL 2.1), Box2D (zlib).';
const MG_LICENSE = 'MonoGame 3.8.2: Ms-PL. .NET 8 (runtime e BCL): MIT. SDL2 (zlib), OpenAL Soft (LGPL 2.1, biblioteca dinâmica separada) no desktop.';
const S2D_LICENSE = 'Solar2D: MIT. Bibliotecas: Lua 5.1 (MIT), OpenAL Soft (LGPL 2.1, ligada dinamicamente), mpg123 (LGPL 2.1), libpng/zlib.';

export const RUNNERS: RunnerInfo[] = [
  {
    // r2: universal (arm64-v8a, armeabi-v7a, x86, x86_64)
    id: 'love-android-apk', file: 'love-11.5-android-r2.apk', size: 15716657,
    sha256: '4f97fe895798f9dc324021cf7ba2967ed2cf8c9edc44fd8a5433df2240c57649',
    engine: 'love2d', platform: 'android', format: 'apk', engineVersion: '11.5', package: 'org.gameide.runner.love',
    // recursos com nomes encurtados pelo AGP (drawable/love)
    icons: [{ path: 'res/D0.png', size: 48 }, { path: 'res/x3.png', size: 72 }, { path: 'res/d6.png', size: 96 }, { path: 'res/IP.png', size: 144 }, { path: 'res/Wf.png', size: 192 }],
    license: LOVE_LICENSE,
  },
  {
    id: 'love-android-aab', file: 'love-11.5-android-r2.aab', size: 32629086,
    sha256: '2f5c851f9d1f60d1ba93e1a71183d43d255c918ca1feb733fa72e4d01276c073',
    engine: 'love2d', platform: 'android', format: 'aab', engineVersion: '11.5', package: 'org.gameide.runner.love', icons: LOVE_AAB_ICONS,
    license: LOVE_LICENSE,
  },
  {
    id: 'love-windows', file: 'love-11.5-win64.zip', size: 4512260,
    sha256: 'ba6e56be2685e53c817749c4a5007f51137136fe5a3ab64920508babc2e74369',
    engine: 'love2d', platform: 'windows', format: 'zip', engineVersion: '11.5', license: LOVE_LICENSE,
  },
  {
    id: 'love-macos', file: 'love-11.5-macos.zip', size: 10431117,
    sha256: '6795bb3a1656af6a2fdfe741e150787b481886d3a280327a261a3fdded586913',
    engine: 'love2d', platform: 'macos', format: 'zip', engineVersion: '11.5', license: LOVE_LICENSE,
  },
  {
    id: 'love-linux', file: 'love-11.5-x86_64.AppImage', size: 5072064,
    sha256: '65a673406431eff7167a15a032bf7a2e4ba50108e091eb7b176465831f9b5e00',
    engine: 'love2d', platform: 'linux', format: 'appimage', engineVersion: '11.5', license: LOVE_LICENSE,
  },
  {
    id: 'solar2d-android-apk', file: 'solar2d-2026.3739-android.apk', size: 12292269,
    sha256: '5358b649bf665eccb66e81fb8da0e979bf266c01e2a8dee3f1a46d40d316fd25',
    engine: 'solar2d', platform: 'android', format: 'apk', engineVersion: '2026.3739', package: 'org.gameide.runner.solar2d',
    icons: dens('', 'ic_launcher.png', S2D_DENS), license: S2D_LICENSE,
  },
  {
    id: 'solar2d-android-aab', file: 'solar2d-2026.3739-android.aab', size: 12254864,
    sha256: 'cecea7c044171ed7b2f52592943240e1545a156f04a5a9e9ddbd2d7149574b4d',
    engine: 'solar2d', platform: 'android', format: 'aab', engineVersion: '2026.3739', package: 'org.gameide.runner.solar2d',
    icons: dens('base/', 'ic_launcher.png', S2D_DENS), license: S2D_LICENSE,
  },
  {
    id: 'solar2d-windows', file: 'solar2d-2026.3739-win32.zip', size: 4245966,
    sha256: 'b76f0cf293660e1bf0f24516119a3e92cc392b52c5adb7fe98138eeb3a1ba72d',
    engine: 'solar2d', platform: 'windows', format: 'zip', engineVersion: '2026.3739', license: S2D_LICENSE,
  },
  {
    // template Linux oficial (o 2026.3739 sai vazio no .msi e no .dmg; o último publicado é o do snap 2024.3711)
    // + SDL2, OpenSSL 1.1, libjpeg8, OpenAL e sndio do mesmo snap, para rodar em distros atuais
    id: 'solar2d-linux', file: 'solar2d-2024.3711-linux-x64.zip', size: 5872501,
    sha256: '851a7bdc3e233eaad19ec0f961e2a5d0ae51973d85efe7b4ba165d264d4096ff',
    engine: 'solar2d', platform: 'linux', format: 'zip', engineVersion: '2024.3711', license: S2D_LICENSE + ' SDL2 (zlib), OpenSSL 1.1 (licença OpenSSL/SSLeay), libjpeg-turbo (IJG/BSD).',
  },
  {
    id: 'solar2d-macos', file: 'solar2d-2026.3739-macos.zip', size: 3393336,
    sha256: '0a5a5d3c10d6645fcc2670e6c85655f83c4edc4565dac6deff30aee57bb9fb3a',
    engine: 'solar2d', platform: 'macos', format: 'zip', engineVersion: '2026.3739', license: S2D_LICENSE,
  },
  {
    id: 'monogame-compiler', file: 'monogame-compiler-8.0-roslyn-4.14.zip', size: 8842647,
    sha256: 'f5de6cdf6565d8cad740f53712ad809c0a5ae8b97badca674e8fb8053a5a59a3',
    engine: 'monogame', platform: 'any', format: 'zip', engineVersion: 'Roslyn 4.14 / .NET 8 wasm',
    license: 'Roslyn (Microsoft.CodeAnalysis): MIT. Runtime .NET 8 browser-wasm: MIT. Assemblies de referência: MIT; MonoGame.Framework: Ms-PL.',
  },
  {
    id: 'monogame-windows', file: 'monogame-3.8.2-windows-x64-r2.zip', size: 34557054,
    sha256: 'fa428330dfef0eb678eea1041643192e7cb46b82ae1f968b3170d948d50765d2',
    engine: 'monogame', platform: 'windows', format: 'zip', engineVersion: '3.8.2.1105', license: MG_LICENSE,
  },
  {
    id: 'monogame-linux', file: 'monogame-3.8.2-linux-x64.zip', size: 34113443,
    sha256: '5ef3790d0c75dbe5e00925e003308aa79c00522d4d2d07f7ebc21dc870235803',
    engine: 'monogame', platform: 'linux', format: 'zip', engineVersion: '3.8.2.1105', license: MG_LICENSE,
  },
  {
    // x64: roda nativo nos Macs Intel e pelo Rosetta 2 nos Apple Silicon (o apphost arm64 gerado fora do Mac não vem assinado)
    id: 'monogame-macos', file: 'monogame-3.8.2-macos-x64.zip', size: 34744284,
    sha256: 'dc58afb0b5d29b077160d51d8269119038ab49a114134b815a7c098f6d72638d',
    engine: 'monogame', platform: 'macos', format: 'zip', engineVersion: '3.8.2.1105', license: MG_LICENSE,
  },
  {
    id: 'monogame-android-apk', file: 'monogame-3.8.2-android-r2.apk', size: 36206646,
    sha256: '883fe7b7298870a1390b008853d6c11485948a9bbf5012e091e6e722f619358f',
    engine: 'monogame', platform: 'android', format: 'apk', engineVersion: '3.8.2.1105', package: 'org.gameide.runner.monogame',
    icons: [{ path: 'res/drawable/icon.png', size: 192 }], license: MG_LICENSE,
  },
  {
    id: 'monogame-android-aab', file: 'monogame-3.8.2-android-r2.aab', size: 30717476,
    sha256: '7c38e9b0563fdf5977ae88623ad4eb78819d36568ab7d300b5eaa355eeeca732',
    engine: 'monogame', platform: 'android', format: 'aab', engineVersion: '3.8.2.1105', package: 'org.gameide.runner.monogame',
    icons: [{ path: 'base/res/drawable/icon.png', size: 192 }], license: MG_LICENSE,
  },
];

export const runnerUrl = (r: RunnerInfo) => `https://github.com/${RUNNER_REPO}/releases/download/${RUNNER_TAG}/${r.file}`;
export const runnerById = (id: string) => RUNNERS.find((r) => r.id === id);
