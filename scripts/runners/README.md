# Runners (motores pré-compilados)

Scripts que geram os arquivos da Release `runners-vN` usada pelo modo **Rápido** do painel Build.
Desenho, limites e licenças: `docs/PRE_RUNTIMES.md`. Nada daqui gera arquivos dentro do repositório.

| Arquivo da Release | Como gerar |
|---|---|
| `love-11.5-android-r2.apk`, `love-11.5-android-r2.aab` (universal: 4 ABIs) | `love-android.ps1` (checkout do love-android 11.5, JDK 17, Android SDK) |
| `solar2d-2026.3739-android.apk`, `.aab` | `solar2d-android.ps1` (Solar2D instalado, JDK 17, Android SDK) |
| `love-11.5-win64.zip`, `love-11.5-macos.zip`, `love-11.5-x86_64.AppImage` | cópia dos arquivos oficiais: `gh release download 11.5 -R love2d/love -p <arquivo>` |
| `solar2d-2026.3739-win32.zip` | `CoronaBuilder build` com `platform = "win32"` e um `main.lua` de exemplo; a pasta `.win32` gerada vira `GameIdeRunner/` |
| `solar2d-2024.3711-linux-x64.zip` | `linuxtemplate_x64.tgz` de dentro do snap `Solar2D-Linux-2024.3711_amd64.snap` (o de 2026.3739 vem vazio) + `lib/` com SDL2, OpenSSL 1.1, libjpeg8, OpenAL e sndio do mesmo snap (dependências resolvidas com `ldd` no Ubuntu 24.04) |
| `solar2d-2026.3739-macos.zip` | `OSXAppTemplate.zip` de dentro do `Solar2D-macOS-2026.3739.dmg` (7-Zip abre o .dmg), com a raiz `GameIdeRunner.app/` |
| `monogame-compiler-8.0-roslyn-4.14.zip` | `dotnet publish -c Release` em `native/monogame-runner/compiler`; o zip é a pasta `wwwroot/_framework` |
| `monogame-3.8.2-windows-x64-r2.zip`, `-linux-x64.zip`, `-macos-x64.zip` | `dotnet publish -c Release -r <rid>` em `native/monogame-runner/desktop` (macOS: dentro de `GameIdeRunner.app/Contents/MacOS/` com um `Info.plist`) |
| `monogame-3.8.2-android-r2.apk`, `.aab` | `dotnet publish -c Release` em `native/monogame-runner/android` (JDK 17 e Android SDK) |

Depois de gerar:

1. confira os PNGs do ícone dentro do APK (`aapt2 dump resources <apk> | grep -A6 "drawable/love"`),
   porque o AGP encurta os nomes dos recursos; atualize `icons` em `src/tools/build/runners/catalog.ts`;
2. publique numa tag nova: `gh release create runners-v2 -R kacerato/gameide --latest=false <arquivos>`;
3. atualize `RUNNER_TAG`, `size` e `sha256` em `catalog.ts` (`sha256sum <arquivo>`).

O pacote dos runners Android precisa continuar único (`org.gameide.runner.*`): a IDE troca toda
string que começa com ele pelo ID do jogo.
