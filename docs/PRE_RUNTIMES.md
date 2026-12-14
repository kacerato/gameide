# Pré-runtimes (runners): exportar jogos sem servidor e sem toolchain

O modo **Rápido** do painel Build gera o pacote final do jogo dentro da própria IDE,
no navegador, no app desktop ou no APK da IDE no celular. Não precisa de Gradle,
CoronaBuilder, .NET nem de servidor de build. O servidor e as ferramentas locais
continuam disponíveis no grupo **Avançado** do mesmo painel.

Um **runner** é o motor já compilado para uma plataforma, com um jogo de exemplo no
lugar do jogo real. Para exportar, a IDE:

1. baixa o runner uma vez (Release [`runners-v1`](https://github.com/kacerato/gameide/releases/tag/runners-v1)),
   confere tamanho e SHA-256 e guarda no IndexedDB;
2. empacota o jogo (`.love` no LÖVE, `resource.car` + `assets/` no Solar2D);
3. injeta o jogo no APK/AAB/ZIP do runner sem recomprimir o resto;
4. ajusta o manifesto: pacote, nome, versão, versionCode, minSdk, orientação e ícone;
5. realinha o APK e assina (v1 + v2) em TypeScript, sem `apksigner`.

## Situação por motor e plataforma

| Motor | Plataforma | Formato | Situação |
|---|---|---|---|
| LÖVE 11.5 | Android | APK | pronto, verificado com `apksigner` (v1+v2) |
| LÖVE 11.5 | Android | AAB | pronto, validado com `bundletool validate` e `jarsigner` |
| LÖVE 11.5 | Windows | .exe fundido (zip com DLLs) | pronto, o .exe abre o jogo no Windows |
| LÖVE 11.5 | Linux x86_64 | tar.gz (AppImage + .love + lançador) | pronto, não testado em Linux real |
| LÖVE 11.5 | macOS | .app (zip) | pronto, não testado em Mac; sem assinatura Apple |
| Solar2D 2026.3739 | Android | APK | pronto, verificado com `apksigner` (v1+v2) |
| Solar2D 2026.3739 | Android | AAB | pronto, validado com `bundletool validate` e `jarsigner` |
| Solar2D | Windows/macOS/Linux/HTML5 | | sem runner (ver limites) |
| MonoGame | todas | | sem runner (ver a seção MonoGame) |

## Processadores (ABIs)

O APK é **universal** por padrão: leva as bibliotecas nativas de todas as ABIs do runner e
roda em celulares de 64 e de 32 bits. A opção **APK menor (só um tipo de processador)** do alvo
APK remove as outras pastas `lib/<abi>/` antes de assinar. O AAB sempre leva todas, e a Play
Store entrega a cada aparelho só a sua.

| Runner | ABIs |
|---|---|
| LÖVE 11.5 (`love-11.5-android-r2`) | arm64-v8a, armeabi-v7a, x86, x86_64 |
| Solar2D 2026.3739 | arm64-v8a, armeabi-v7a, x86, x86_64 |

O love-android publica só ARM no release; o runner `-r2` liga x86 e x86_64 no `abiFilters`
(o LuaJIT dele já traz essas ABIs). Os arquivos sem `-r2` na Release são a primeira versão,
só ARM, mantidos para builds antigos da IDE.

## Desenho

Código em `src/tools/build/runners/`:

| Arquivo | Papel |
|---|---|
| `catalog.ts` | lista dos runners: arquivo, tamanho, SHA-256, pacote do runner, PNGs do ícone, licença |
| `cache.ts` | download, conferência do checksum, cache no IndexedDB e importação manual |
| `zip.ts` | leitura/escrita de zip copiando os dados comprimidos como estão; alinha entradas STORE (4 bytes, `.so` em 16 KiB); preserva atributos Unix e links simbólicos |
| `axml.ts` | edição do `AndroidManifest.xml` binário (AXML) do APK |
| `protoxml.ts` | edição do manifesto em protobuf do AAB (`base/manifest/AndroidManifest.xml`) |
| `sign.ts` | assinatura v1 (JAR: MANIFEST.MF, .SF, PKCS#7) e v2 (APK Signing Block), RSA PKCS#1 v1.5 + SHA-256 com WebCrypto |
| `keys.ts` | keystore PKCS#12 (inclui o `.jks` moderno do keytool), JKS antigo, ou chave de depuração gerada uma vez e guardada no cofre de segredos |
| `package.ts` | monta APK/AAB e pacotes desktop (zip/tar.gz), redimensiona o ícone, gera `.icns` |
| `index.ts` | `RunnerService` entregue aos alvos em `BuildContext.runners` |

Contrato no core (`src/core/types.ts`, retrocompatível): `BuildContext.runners?: RunnerService`
e `BuildTarget.tier?: 'fast' | 'advanced'`. As extensões só descrevem o que vai no pacote:

```ts
await ctx.runners.android({ runner: 'love-android-apk', files: { 'assets/game.love': love } });
```

O serviço lê das opções do build o nome, o ID do pacote, a versão, o versionCode, o ícone e a keystore.

### Manifesto
- **Pacote**: toda string que começa com o ID do runner (`org.gameide.runner.love`,
  `org.gameide.runner.solar2d`) é trocada, inclusive `authorities` de providers e permissões
  dinâmicas. As strings novas entram no fim do pool, então nenhum índice existente muda.
- **Nome**: `android:label` do `<application>` e da activity principal vira texto literal.
- **Versão**: `versionCode`, `versionName` e `minSdkVersion` (padrão 21; mínimo 18, ver limites).
- **Orientação**: `screenOrientation` da activity; no Solar2D também o meta-data `requestedDefaultOrientation`.
- **Ícone**: os PNGs do ícone listados no catálogo são substituídos pelo ícone do jogo
  redimensionado (vizinho mais próximo ao ampliar, para pixel art).

### Assinatura
- APK: v1 + v2. Sem keystore, a IDE usa uma chave de depuração própria da instalação
  (RSA 2048, 30 anos), guardada no cofre de segredos para que as atualizações instalem por cima.
- AAB: assinatura JAR (como o `jarsigner`), que é o que a Play Console pede para a chave de upload.
- Keystores aceitas: PKCS#12 (`.p12`, `.pfx` e `.jks` criados pelo keytool moderno) e JKS antigo.
  JCEKS não é aceito.

### Download dos runners
Os downloads de Release do GitHub não mandam cabeçalhos CORS, então o navegador não consegue
baixá-los direto. A IDE tenta, nesta ordem:
1. app nativo (Tauri): comando Rust `http_download` (`src-tauri/src/http.rs`, só HTTPS em hosts do GitHub);
2. espelho em `build.runnersMirror` (qualquer URL que sirva os mesmos arquivos com CORS);
3. proxy do servidor de desenvolvimento: `/_gameide/runners/<tag>/<arquivo>` (`scripts/runner-proxy.ts`);
4. a URL da Release, caso o GitHub passe a mandar CORS.

Se nada funcionar, **Build > Runners > Importar arquivo** aceita o arquivo baixado à mão; ele é
identificado pelo SHA-256. Cada versão do runner tem sua própria chave no cache.

## LÖVE

- **Android**: love-android 11.5 (4 ABIs), sabor `embedNoRecord`, compilado com `assets/game.love`
  de exemplo e pacote `org.gameide.runner.love`. O love-android lê `assets/game.love` direto do
  APK (o arquivo vai sem compressão). Recursos com nomes encurtados pelo AGP; o catálogo
  guarda onde fica o ícone (`drawable/love`).
- **Windows**: o zip oficial `love-11.5-win64.zip`. O executável é `love.exe` com o `.love`
  concatenado no fim (o LÖVE procura o jogo no próprio executável), ao lado das DLLs.
- **Linux**: o AppImage oficial, com `game.love` ao lado e um script lançador. Fundir o jogo
  dentro do AppImage exigiria regravar o squashfs; não vale o custo.
- **macOS**: o `love.app` oficial renomeado, com `game.love` em `Contents/Resources`,
  `Info.plist` ajustado (ID, nome, versão; sem associação com arquivos `.love`, como manda a
  wiki do LÖVE) e, com ícone, um `.icns` novo.

## Solar2D

- **Android**: template oficial do Solar2D 2026.3739 gerado pelo CoronaBuilder com um
  `main.lua` de exemplo e pacote `org.gameide.runner.solar2d`.
- O `resource.car` é gerado pela IDE (`src/extensions/solar2d/car.ts`); o formato foi
  conferido byte a byte contra um `.car` do CoronaBuilder. Os scripts vão como
  **código-fonte Lua**, não como bytecode: o `liblua.so` do runner inclui o parser, e
  `luaL_loadbuffer` aceita texto. Os outros arquivos do projeto vão em `assets/`.

## MonoGame: o que é viável

Um jogo MonoGame é C# compilado. Um runner precisa receber esse código de algum jeito:

1. **Host pré-compilado + assembly do jogo** (o caminho com desempenho real). Um host
   DesktopGL ou Android com MonoGame carregaria `game.dll` com `Assembly.Load`. Funciona em
   Windows, Linux, macOS e Android em modo JIT (o iOS proíbe JIT). O problema é produzir o
   `game.dll` sem toolchain: seria preciso o Roslyn rodando em WebAssembly dentro da IDE
   (dezenas de MB de runtime .NET + compilador) e trocar o pipeline de conteúdo (`.mgcb` → `.xnb`,
   que depende de ferramentas nativas) por carregamento direto de PNG/WAV. Possível, mas é um
   projeto à parte.
2. **Interpretador C# da IDE** (`src/extensions/monogame/runtime/csharp/`) dentro de um runner
   WebView (APK com WebView, ou shell desktop). Não precisa compilar nada: o runner seria o
   próprio preview web empacotado. Porém roda o subconjunto de C# e da API MonoGame que o
   interpretador cobre, com desempenho de interpretador. Serve para protótipos e game jams,
   não para um jogo MonoGame completo.

Nesta versão não há runner MonoGame. Os alvos MonoGame continuam no modo Avançado
(`dotnet publish` local ou servidor). Recomendação: fazer primeiro a opção 2 como "player"
de protótipos, e avaliar a opção 1 quando houver Roslyn/wasm estável no app.

## Limites conhecidos

- **minSdk 18 ou mais**: a assinatura v1 usa SHA-256, que o Android só aceita a partir da API 18.
  O padrão é 21.
- **Plugins do Solar2D** declarados no `build.settings` não entram no runner. Use o modo Avançado.
- **Permissões** são as do runner: LÖVE (INTERNET, VIBRATE, BLUETOOTH, WRITE_EXTERNAL_STORAGE até a API 18)
  e Solar2D (INTERNET, VIBRATE). Não há como acrescentar permissões sem refazer o runner.
- **Ícone do .exe** continua o do LÖVE (trocar exige editar recursos PE).
- **macOS**: sem assinatura nem notarização Apple. No Mac: Ctrl+clique > Abrir, ou `xattr -cr`.
- **Linux**: o AppImage precisa de FUSE, ou `APPIMAGE_EXTRACT_AND_RUN=1`.
- **Solar2D desktop/HTML5**: o template Linux desta instalação veio vazio, e o Win32/macOS dependem do
  fluxo de build do Simulator. O HTML5 tem template (`webtemplate.zip`) e é o próximo candidato.
- **Código Lua visível**: no Solar2D os scripts vão como texto no `resource.car` (no LÖVE o `.love`
  sempre foi texto).
- **APK da IDE no celular**: o comando `http_download` precisa de um novo build do APK da IDE.
  Até lá, no celular, use **Build > Runners > Importar arquivo** com o arquivo baixado da Release.

## Licenças dos runners

| Runner | Licença | Componentes |
|---|---|---|
| LÖVE 11.5 (todos) | zlib/libpng | LuaJIT (MIT), SDL2 (zlib), OpenAL Soft (LGPL 2.1, biblioteca dinâmica separada), mpg123 (LGPL 2.1, dinâmica), FreeType (FTL), libmodplug (domínio público), Box2D (zlib), PhysFS (zlib) |
| love-android 11.5 | zlib | + AndroidX (Apache 2.0) |
| Solar2D 2026.3739 | MIT | Lua 5.1 (MIT), OpenAL Soft (LGPL 2.1, `libopenal.so` separada), mpg123 (LGPL 2.1, `libmpg123.so`), AndroidX (Apache 2.0) |

As bibliotecas LGPL ficam como `.so`/`.dll` separadas dentro do pacote, o que permite trocá-las,
como a LGPL pede. Os textos de licença do LÖVE vão no pacote Windows (`license.txt`) e no `.app`.

## Como regenerar os runners

Ver `scripts/runners/README.md`. Ao publicar uma versão nova: nova tag (`runners-v2`),
`RUNNER_TAG` e os SHA-256/tamanhos em `catalog.ts`.
