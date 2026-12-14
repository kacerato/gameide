# Pré-runtimes (runners): exportar jogos sem servidor e sem toolchain

O modo **Rápido** do painel Build gera o pacote final do jogo dentro da própria IDE,
no navegador, no app desktop ou no APK da IDE no celular. Não precisa de Gradle,
CoronaBuilder, .NET SDK nem de servidor de build. O servidor e as ferramentas locais
continuam no grupo **Avançado** do mesmo painel.

Um **runner** é o motor já compilado para uma plataforma, com um jogo de exemplo no
lugar do jogo real. Para exportar, a IDE:

1. baixa o runner uma vez (Release [`runners-v1`](https://github.com/kacerato/gameide/releases/tag/runners-v1)),
   confere tamanho e SHA-256 e guarda no IndexedDB;
2. empacota o jogo (LÖVE: arquivos do jogo; Solar2D: `resource.car` + assets; MonoGame: `game.dll`
   compilado na própria IDE + assets);
3. injeta o jogo no APK/AAB/ZIP do runner sem recomprimir o resto;
4. ajusta o manifesto (pacote, nome, versão, versionCode, minSdk, orientação) e o ícone (Android, `.exe`, `.icns`);
5. realinha o APK e assina (v1 + v2) em TypeScript, sem `apksigner`.

## Situação por motor e plataforma

"Testado" quer dizer: exportado pela IDE no navegador e aberto de verdade (tela do jogo capturada).

| Motor | Android APK | Android AAB | Windows | Linux x86_64 | macOS |
|---|---|---|---|---|---|
| LÖVE 11.5 | testado: `apksigner` v1+v2 e aberto no Android 14 (x86_64) | testado: `bundletool` valida, gera o APK universal e ele abre no Android 14 | testado: `.exe` fundido abre, ícone do jogo | testado: AppImage + `.love` no Ubuntu 24.04 (WSLg) | gerado, sem teste (ver "Impossível aqui") |
| Solar2D 2026.3739 | testado: `apksigner` e aberto no Android 14; plugins nativos testados | testado: `bundletool` valida, gera o APK universal e ele abre | testado: `.exe` Win32 abre, ícone do jogo | testado: template oficial 2024.3711 no Ubuntu 24.04 (WSLg) | gerado, sem teste (ver "Impossível aqui") |
| MonoGame 3.8.2 | testado: Guardiões do Moinho e Coroa de Ferrugem abertos no Android 14 | testado: `bundletool` valida, gera o APK universal e ele abre | testado: os dois jogos abrem | testado: Guardiões no Ubuntu 24.04 (WSLg) | gerado, sem teste (ver "Impossível aqui") |

O celular de teste (Xiaomi, ARM) ficou fora do adb durante este trabalho; os APKs foram abertos
num emulador Android 14 x86_64. Os APKs são universais (ABIs abaixo), então o mesmo arquivo roda em ARM.

## Processadores (ABIs)

O APK é **universal** por padrão e roda em celulares de 64 e de 32 bits. A opção
**APK menor (só um tipo de processador)** remove as outras pastas `lib/<abi>/` antes de assinar
(inclusive as de plugins). O AAB sempre leva todas.

| Runner | ABIs |
|---|---|
| LÖVE 11.5 (`love-11.5-android-r2`) | arm64-v8a, armeabi-v7a, x86, x86_64 |
| Solar2D 2026.3739 | arm64-v8a, armeabi-v7a, x86, x86_64 |
| MonoGame 3.8.2 (`monogame-3.8.2-android-r2`) | arm64-v8a, armeabi-v7a, x86, x86_64 |

O love-android publica só ARM no release; o runner `-r2` liga x86 e x86_64 no `abiFilters`.
Arquivos sem `-r2` na Release são versões anteriores, mantidos para builds antigos da IDE.

## Desenho

Código em `src/tools/build/runners/`:

| Arquivo | Papel |
|---|---|
| `catalog.ts` | runners: arquivo, tamanho, SHA-256, pacote do runner, PNGs do ícone, licença |
| `cache.ts` | download, checksum, cache no IndexedDB, importação manual; `downloadAsset` para plugins |
| `zip.ts` | zip copiando os dados comprimidos como estão; alinha entradas STORE (4 bytes, `.so` em 16 KiB); preserva atributos Unix e links simbólicos |
| `axml.ts` / `protoxml.ts` | manifesto binário do APK (AXML) e em protobuf do AAB |
| `sign.ts` | assinatura v1 (JAR, PKCS#7) e v2 (APK Signing Block), RSA PKCS#1 v1.5 + SHA-256 com WebCrypto |
| `keys.ts` | PKCS#12 (inclui `.jks` moderno), JKS antigo ou chave de depuração da instalação |
| `pe-icon.ts` | troca o ícone de um `.exe`: reconstrói `RT_ICON`/`RT_GROUP_ICON` numa seção nova |
| `package.ts` | monta APK/AAB e pacotes desktop (zip/tar.gz), ícones e `.icns` |
| `index.ts` | `RunnerService` entregue aos alvos em `BuildContext.runners` |

Contrato no core (`src/core/types.ts`, retrocompatível): `BuildContext.runners?: RunnerService`
e `BuildTarget.tier?: 'fast' | 'advanced'`. As extensões só descrevem o que vai no pacote.

### Manifesto e assinatura
- **Pacote**: toda string que começa com o ID do runner (`org.gameide.runner.*`) é trocada, inclusive
  `authorities` de providers. Strings novas entram no fim do pool; nenhum índice existente muda.
- **Nome**: `android:label` do app e da activity principal vira texto literal.
- **Versão**: `versionCode`, `versionName`; `minSdkVersion` só sobe (padrão 21; o host .NET já pede 23).
- **APK**: v1 + v2. Sem keystore, chave de depuração da instalação (guardada no cofre, para atualizar por cima).
- **AAB**: assinatura JAR, a que a Play Console pede para a chave de upload.

### Download
O GitHub não manda CORS nos downloads de Release. A IDE tenta: comando Rust `http_download` (app
nativo), espelho em `build.runnersMirror`, proxy do servidor de desenvolvimento
(`/_gameide/runners/...` e `/_gameide/gh/...`, em `scripts/runner-proxy.ts`), e a URL direta.
Sem rede: **Build > Runners > Importar arquivo**, identificado pelo SHA-256.

## LÖVE
- **Android**: love-android 11.5 (`embedNoRecord`). O jogo vai **solto em `assets/`**: o sabor embed
  do love-android 11.5 só copia `assets/game.love` quando o jogo chega por intent, então no
  lançamento normal ele monta a pasta `assets/` (é o formato que funciona).
- **Windows**: `love.exe` + `.love` concatenados, com o ícone do jogo no recurso PE.
- **Linux**: AppImage oficial + `game.love` + lançador.
- **macOS**: `love.app` oficial com `game.love`, `Info.plist` ajustado e `.icns` do jogo.

## Solar2D
- `resource.car` gerado pela IDE (`src/extensions/solar2d/car.ts`, idêntico byte a byte ao do
  CoronaBuilder para os mesmos dados). Os scripts vão como **código-fonte Lua** (o Lua do Solar2D
  inclui o parser); no desktop o `build.settings` também entra no `.car`, como o Simulator faz.
- **Android**: template 2026.3739. **Windows**: template Win32 do Simulator 2026.3739.
- **Linux**: o template 2026.3739 vem **vazio** (`linuxtemplate_x64.tgz` com 0 byte no `.msi` e no `.dmg`
  oficiais); o último publicado é o do snap 2024.3711, usado aqui com SDL2, OpenSSL 1.1, libjpeg8,
  OpenAL e sndio do mesmo snap em `lib/` (o binário foi feito para Ubuntu 20.04). Usa o `libcurl.so.4`
  do sistema.
- **macOS**: `OSXAppTemplate.zip` de dentro do `.dmg` 2026.3739; o jogo vai em `Contents/Resources/Corona/`.
- **Plugins** (`build.settings`): a IDE consulta `plugins.solar2d.com/plugins.json`, baixa o pacote
  Android de cada plugin (com cache) e põe as bibliotecas nativas em `lib/<abi>/` e os scripts Lua no
  `.car`. Testado com `plugin.utf8` e `plugin.zip`.

## MonoGame
- **Compilador na IDE**: Roslyn 4.14 em WebAssembly (runtime .NET 8 browser-wasm), runner
  `monogame-compiler` (8,4 MB, baixado na primeira exportação e guardado em cache; nunca entra no
  bundle principal). Roda num Web Worker e compila os `.cs` contra os assemblies de referência do
  net8.0 e o `MonoGame.Framework` 3.8.2. Os erros vão para o painel **Problemas** com arquivo e linha.
  Fonte: `native/monogame-runner/compiler/`.
- **Hosts**: `native/monogame-runner/` (DesktopGL win-x64, linux-x64 e osx-x64 self-contained; Android
  net8.0-android sem AOT e sem corte da BCL). Carregam `game.dll`, acham a classe que herda de `Game`
  e a executam.
- **Conteúdo sem MGCB**: o host troca o `ContentManager` por um que, sem `.xnb`, carrega o original:
  PNG/JPG/BMP/GIF (`Texture2D`, com color key e alfa pré-multiplicado como o TextureProcessor), WAV
  (`SoundEffect`), OGG/MP3/WAV (`Song`). Os `.spritefont` são rasterizados pela IDE na exportação
  (Canvas, 96 dpi) num atlas PNG + JSON que o host transforma em `SpriteFont`. Testado com textura,
  fonte com acentos e som, no Windows e no Android.
- Tempo de compilação medido: 21 arquivos (Guardiões do Moinho) em 7,3 s na primeira compilação e
  3 s nas seguintes, no navegador desktop. `game.dll` de ~95 KB.

## Limites que continuam (com o motivo)

| Limite | Por quê |
|---|---|
| Plugins **Java/AAR** do Solar2D (ex.: `plugin.notifications.v2`) | O pacote traz `.aar` + `corona.gradle`: precisa compilar bytecode JVM para dex (`d8`) e mesclar recursos e manifesto (`aapt2`). Essas ferramentas só existem para JVM/nativo. A IDE avisa o nome do plugin e indica o modo Avançado. |
| Efeitos `.fx` e modelos 3D do MGCB | Compilar shaders exige o MGFX (ferramenta nativa do MonoGame com compilador HLSL); modelos exigem o importador Assimp. A IDE lista os itens e avisa. |
| Reflexão em tipos do jogo por nome de assembly | O jogo vira `game.dll` (nome do assembly vem do `.csproj`); `Type.GetType("X, OutroNome")` com nome fixo falha. |
| APK MonoGame ~36 MB | O host leva a BCL inteira (o jogo pode usar qualquer API) e 4 ABIs. A opção "APK menor" reduz. |
| Permissões Android fixas | Vêm do runner (LÖVE: INTERNET, VIBRATE, BLUETOOTH; Solar2D: INTERNET, VIBRATE; MonoGame: VIBRATE). Mudar exige refazer o runner. |
| Código Lua visível no Solar2D | Os scripts vão como texto no `.car` (o LÖVE sempre foi assim). |

### Impossível aqui
- **Testar os pacotes macOS**: não há Mac nesta máquina, e a licença do macOS só permite rodá-lo
  (inclusive em máquina virtual) em hardware Apple. Os `.app` são montados com os templates oficiais
  (LÖVE e Solar2D, que já vêm assinados) e com o host .NET osx-x64 (MonoGame).
- **Assinatura e notarização Apple**: exigem conta Apple Developer paga e as ferramentas da Apple
  (`codesign`, `notarytool`). Sem isso o usuário abre com Ctrl+clique > Abrir. No MonoGame o host é
  x64 de propósito: código x86_64 roda sem assinatura (nativo nos Macs Intel e pelo Rosetta 2 nos
  Apple Silicon), enquanto um executável arm64 sem assinatura é bloqueado pelo sistema.

## Licenças dos runners

| Runner | Licença | Componentes |
|---|---|---|
| LÖVE 11.5 | zlib/libpng | LuaJIT (MIT), SDL2 (zlib), OpenAL Soft e mpg123 (LGPL 2.1, bibliotecas dinâmicas separadas), FreeType (FTL), Box2D, PhysFS (zlib) |
| love-android 11.5 | zlib | + AndroidX (Apache 2.0) |
| Solar2D | MIT | Lua 5.1 (MIT), OpenAL Soft e mpg123 (LGPL 2.1, separadas); Linux: SDL2 (zlib), OpenSSL 1.1 (OpenSSL/SSLeay), libjpeg-turbo (IJG/BSD), sndio (ISC) |
| MonoGame 3.8.2 | Ms-PL | .NET 8 (MIT), SDL2 (zlib), OpenAL Soft (LGPL 2.1, separada) |
| Compilador C# | MIT | Roslyn (Microsoft.CodeAnalysis, MIT), runtime .NET 8 browser-wasm (MIT) |

As bibliotecas LGPL ficam como `.so`/`.dll`/`.dylib` separadas, o que permite trocá-las, como a LGPL pede.

## Como regenerar os runners

Ver `scripts/runners/README.md`. Ao trocar um arquivo, publique com nome novo (sufixo `-rN`) e
atualize `size`/`sha256` em `catalog.ts`: builds antigos da IDE continuam apontando para os antigos.
