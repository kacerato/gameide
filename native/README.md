# GameIDE — motores nativos

A IDE roda jogos de dois jeitos (ambos são `PreviewTransport`, `src/core/preview-protocol.ts`):

| transporte | onde | compatibilidade |
|---|---|---|
| `web` | iframe, APIs emuladas (wasmoon/JS) | rápida, parcial |
| `native-love` / `native-solar2d` / `native-dotnet` | motor real, janela própria (`presentation: 'external'`) | total |

O shell é **Tauri 2** (`src-tauri/`). A UI só fala com o nativo por `src/tools/native/` (extensão `native`,
que não faz nada fora do Tauri).

## O que está pronto (desktop: Windows, macOS, Linux)

### Comandos Rust (`src-tauri/src/`)
| módulo | comandos | |
|---|---|---|
| `workspace.rs` | `workspace_root`, `workspace_sync`, `fs_read`, `fs_list`, `fs_remove`, `reveal_path` | espelha o VFS (IndexedDB) numa pasta real. `workspace_sync` recebe corpo binário (sem base64/JSON) e só regrava arquivos alterados; `mirror` apaga o que sumiu, preservando `bin/ obj/ build/ dist/ .gameide/` |
| `process.rs` | `run_spawn`, `run_send`, `run_kill` | processos com streaming de stdout/stderr por `Channel`, cancelamento da árvore inteira (`taskkill /T` / grupo de processos) e **socket de depuração TCP** opcional (`GAMEIDE_DEBUG_PORT`). Linhas enviadas antes do motor conectar ficam em fila. Todos os processos morrem quando a IDE fecha |
| `archive.rs` | `zip_dir`, `love_fuse` | zip (deflate, zlib-rs puro Rust) e `.exe` LÖVE "fundido" (love.exe + .love + DLLs) |
| `android.rs` | `apk_sign`, `keystore_create` | zipalign + apksigner (v2/v3) com fallback para jarsigner (v1). Senhas via variável de ambiente, nunca na linha de comando |
| `lua_tools.rs` | `lua_format`, `lua_lint` | **StyLua** e **selene** como crates (offsets convertidos para UTF-16, o que o CodeMirror usa) |
| `locate.rs` | `engine_locate`, `host_info` | procura `love`, Solar2D Simulator, CoronaBuilder, `dotnet`, apksigner/zipalign/adb (ANDROID_HOME), jarsigner/keytool (JAVA_HOME), e motores embutidos em `resources/engines/<motor>/` |

### Protocolo de depuração (motor ↔ IDE)
Uma linha JSON por mensagem, pelo socket `127.0.0.1:$GAMEIDE_DEBUG_PORT`:
* IDE → motor: `PreviewCommand` (o mesmo do runtime web) + `{"type":"init","debug","stopOnEntry","breakpoints","breakOnError"}` enviado primeiro e lido de forma bloqueante pelo agente antes do `main.lua` rodar. `hotReload` chega como `{"type":"hotReload","paths":[...]}` (os bytes já foram gravados no disco).
* motor → IDE: `PreviewMessage` (`{"type":"runtime","event":RuntimeEvent}` ou `{"type":"response","id",...}`).
* Alternativa sem socket (só eventos): linhas de stdout com prefixo `\x1eGAMEIDE `.
* Outros hosts (ex. MonoGame) podem falar o mesmo protocolo: basta ler `GAMEIDE_DEBUG_PORT`.

### Agente Lua (`src/tools/native/lua/gameide_debug.lua`)
Injetado como `__gameide_debug.lua` e chamado na **mesma linha 1** do arquivo de entrada
(`require("__gameide_debug");local x = ...`), então números de linha não mudam. Funciona em LÖVE (LuaJIT) e Solar2D (Lua 5.1):
* `print` → `log` com arquivo/linha; erros com arquivo/linha e pilha (LÖVE: no `errorhandler`, no ponto do erro; Solar2D: `unhandledError`).
* **breakpoints reais** com `debug.sethook` (linha), condição, logpoint (`{expr}`), passo over/into/out, pausa, variáveis (locais, upvalues, globais, tabelas expansíveis), `evaluate` e REPL no frame pausado. Durante a pausa o laço bloqueia o jogo de verdade e chama `love.event.pump()` para a janela não "travar". Em modo debug o JIT do LuaJIT é desligado (senão os hooks de linha não disparam). Corrotinas criadas depois recebem o hook.
* "Pausar no erro": no LÖVE a execução para no erro com as variáveis visíveis; ao continuar aparece a tela de erro normal (`native.breakOnError`).
* métricas a cada 0,5 s: FPS, frame/update/draw time, memória Lua, draw calls e memória de textura.
* hot reload: módulos já carregados são recarregados mantendo a identidade da tabela; `main.lua` é reexecutado (redefine callbacks); chama `love.hotreload(paths)` se existir.

### Transportes (`src/tools/native/transport.ts`)
* **LÖVE**: `love <pasta>` com o projeto sincronizado em `<workspaces>/.runs/<projeto>`. `available()` só é true se o `love` for achado (`native.love.path` ou locais padrão). Sem ele, o transporte não aparece e o painel **Mais → Motores nativos** mostra o que instalar.
* **Solar2D**: `Corona Simulator -no-console YES -project <main.lua>` (argumentos em `native.solar2d.args`; `{main}`/`{dir}` são substituídos). Mesmo agente Lua (LuaSocket do Solar2D).
* **MonoGame**: `dotnet run --project <workspace>`; stdout/stderr viram logs, exceções e erros do compilador viram erros com arquivo/linha.

### Builds locais (`src/tools/native/builds.ts`, `toolchain.ts`)
* LÖVE: `.love` e **Windows .exe fundido** (zip com exe + DLLs).
* Solar2D: **CoronaBuilder** (`build --lua params.lua`) para Android APK e Win32 — experimental; o arquivo de parâmetros (tem senhas) é apagado depois.
* MonoGame: a extensão `monogame` executa `dotnet publish` pela ponte `globalThis.__GAMEIDE_TOOLCHAIN__` (has/materialize/exec/collect) implementada aqui.
* Sem toolchain local → servidor de build (`src/tools/build/SERVER_PROTOCOL.md`), se configurado.

## Rodar no Windows

Pré-requisitos: Node 20+, Rust stable, WebView2 (já vem no Windows 11) e **um** destes linkers:

1. **MSVC (recomendado, padrão do Tauri)** — instale o *Visual Studio 2022 Build Tools* com a carga
   "Desenvolvimento para desktop com C++" (MSVC v143 + Windows 11 SDK):
   ```powershell
   winget install Microsoft.VisualStudio.2022.BuildTools --override "--quiet --wait --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
   ```
   Depois: `npx tauri dev`.
2. **GNU (MinGW)** — sem Visual Studio. Precisa do toolchain Rust GNU e de um GCC MinGW-w64 no PATH (ex.: WinLibs):
   ```powershell
   rustup toolchain install stable-x86_64-pc-windows-gnu --profile minimal
   $env:RUSTUP_TOOLCHAIN = "stable-x86_64-pc-windows-gnu"; npx tauri dev
   ```
   (ou `src-tauri/scripts/dev-gnu.ps1`). O `Cargo.toml` compila as dependências com `opt-level = 2` em dev,
   o que evita o erro "export ordinal too large" do `cdylib` no GNU.

O `beforeDevCommand` (`src-tauri/scripts/dev-server.mjs`) reaproveita um Vite que já esteja servindo este projeto
em `:5173` (o Vite 8 recusa uma segunda instância na mesma pasta) e, se não houver, sobe um.
Para inspecionar a UI dentro do app: `$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS="--remote-debugging-port=9333"` antes do `tauri dev`.

Executáveis: `npx tauri build` gera MSI/NSIS em `src-tauri/target/release/bundle/`.
Para distribuir o LÖVE junto do app, copie a pasta do LÖVE para `src-tauri/engines/love/` e adicione
`"resources": { "engines/": "engines/" }` em `tauri.conf.json` (licença zlib permite).

## APK/AAB da própria IDE (Android)

Validado em 13/12/2026 (toolchain em `docs/ANDROID_BUILD.md`):
```bash
export RUSTUP_TOOLCHAIN=stable-x86_64-pc-windows-gnu   # sem MSVC: build scripts do host via GNU
export ANDROID_HOME='C:\Android\Sdk' NDK_HOME='C:\Android\Sdk\ndk\27.3.13750724' JAVA_HOME='<JDK 17>'
rustup target add aarch64-linux-android armv7-linux-androideabi x86_64-linux-android i686-linux-android
npx tauri android init --ci            # só na primeira vez (gera src-tauri/gen/android)
export GAMEIDE_KEYSTORE=<.jks> GAMEIDE_KEY_ALIAS=<alias> GAMEIDE_KEYSTORE_PASSWORD=<senha>   # assinatura release
npx tauri android build --apk --aab --ci
```
Ajustes feitos no projeto gerado (`src-tauri/gen/android`):
- `compileSdk = 36` (o módulo `tauri-android` exige) e `targetSdk = 35`.
- `signingConfigs.release` lido de variáveis de ambiente (APK sai assinado v2; AAB assinado).
- `buildSrc/.../BuildTask.kt` chama `npx tauri` (o `package.json` não tem script `tauri`).
- Manifesto: retrato, `adjustResize`, sem launcher de TV; só a permissão `INTERNET`.
- `MainActivity`: tela cheia imersiva e insets (barras, recorte e **teclado**) aplicados como padding do conteúdo:
  com edge-to-edge (obrigatório no Android 15) o `adjustResize` sozinho não encolhe o WebView.
- Tema escuro com fundo `#141822` (sem flash branco); ícones adaptativos da marca de `src-tauri/icons/android`.

Integração Android em `src/tools/native/` + `MainActivity` (ponte JS `GameIDEAndroid`):
- **Voltar**: evento oficial `back-button` do Tauri → `gameide:back` (cancelável; a gaveta fecha) → histórico do
  WebView → `moveToBack()` (segundo plano em vez de destruir o app). Painéis do core podem escutar `gameide:back`.
- **Downloads** (`<a download href="blob:…">`, ignorado pelo WebView): o arquivo vai para o cache do app e é
  entregue à folha de compartilhamento (`shareFile`, restrita ao cache via `FileProvider`).
- **IPC binária**: no Android o `Uint8Array` chega como JSON; `workspace_sync` aceita os dois formatos.
- Teste no aparelho: `docs/android-ide/RELATORIO.md`.

No Android a extensão `native` fica ativa (StyLua/selene funcionam), mas nenhum motor é encontrado: os transportes
nativos não aparecem e o preview usa o runtime web.

## Mobile: embutir os motores (plano)

Tauri 2 compila a UI para Android (Kotlin + WebView) e iOS (Swift + WKWebView). Comandos Rust funcionam lá também,
mas **não existe "rodar um executável" no celular**: o motor precisa ser uma biblioteca dentro do APK/IPA e o jogo
roda numa Activity/ViewController própria. O protocolo continua o mesmo (socket TCP em `127.0.0.1`), então o agente Lua,
o depurador e a UI não mudam — muda só *quem* inicia o motor.

### Android — LÖVE (próximo passo, precisa de Android SDK + NDK r26+)
1. `npx tauri android init` (gera `src-tauri/gen/android`; exige `ANDROID_HOME`, `NDK_HOME`, JDK 17).
2. Adicionar o [love-android](https://github.com/love2d/love-android) como módulo Gradle `love` (biblioteca, não app):
   ele já traz SDL2 + LÖVE + LuaJIT compilados via CMake/NDK e a `GameActivity` (SDLActivity).
3. Plugin Tauri **`engine`** (esqueleto em `native/android-engine-plugin/`): comando `launch({ engine, dir, port, env })`
   que abre `org.love2d.android.GameActivity` com `intent.data = file://<dir>` em **outro processo**
   (`android:process=":game"` no manifest, porque o SDL não suporta ser reiniciado no mesmo processo),
   e `stop()` que encerra esse processo. O `GAMEIDE_DEBUG_PORT` vai como extra do intent; o agente lê
   `love.system`/`arg` em vez de `os.getenv` (ajuste de 3 linhas no agente, marcado como TODO no plugin).
4. `process.rs` ganha um ramo `#[cfg(mobile)]`: em vez de `Command::spawn`, chama o plugin; o socket TCP é o mesmo.
5. `locate.rs` responde `love` = "embutido" no Android.

### Android — Solar2D
Solar2D Native (`com.ansca.corona.CoronaActivity` + `libcorona.so`) é distribuído como AAR no
[repositório do Solar2D](https://github.com/coronalabs/corona) (`platform/android`). Mesmo padrão: Activity em
processo `:game`, projeto descompactado em `files/runs/<projeto>`, compilado em tempo de execução
(o Simulator compila `.lua`→`.lu`; no Native usamos `resource.car` ou os `.lua` crus com `CoronaLuaLoader`).
Próximo passo: gerar o AAR a partir do código-fonte (precisa de NDK) e validar o carregamento de `.lua` sem `.car`.

### Android — MonoGame
MonoGame Android não carrega código C# arbitrário em tempo de execução sem compilar: o caminho realista é
**compilar o APK no servidor de build** (`dotnet publish -f net8.0-android`, já descrito pela extensão monogame)
e instalar com `adb` (desktop) ou com o instalador de pacotes do Android (intent `ACTION_VIEW` do APK baixado).
Alternativa futura: host MonoGame Android pré-compilado que carrega o assembly do jogo (`Assembly.Load`) — só funciona
com JIT (Android sim, iOS não).

### iOS (precisa de macOS + Xcode)
* LÖVE: o projeto Xcode do LÖVE (`platform/xcode`) gera `liblove.a` + SDL2.framework; um plugin Tauri Swift
  apresenta um `SDLUIKitDelegate`/`UIViewController` modal com o jogo em `Documents/runs/<projeto>`. iOS não
  permite vários processos: o motor roda no mesmo processo e é finalizado com `love.event.quit` (SDL no iOS aceita
  um ciclo de vida por processo — encerrar o jogo exige reiniciar o app, limitação conhecida).
* LuaJIT no iOS roda só como interpretador (sem JIT) — o agente já desliga o JIT no debug.
* Solar2D iOS: `CoronaCards`/Solar2D Native template iOS, mesmo esquema.
* MonoGame iOS: AOT obrigatório → só via servidor de build com macOS.

### O que cada passo exige
| passo | requer |
|---|---|
| shell Tauri desktop, transportes, builds desktop | pronto (MSVC ou MinGW) |
| `tauri android init/dev/build` | Android SDK, NDK, JDK 17, alvos `rustup target add aarch64-linux-android armv7-linux-androideabi x86_64-linux-android` |
| LÖVE/Solar2D embutidos no Android | o acima + compilar love-android / Solar2D Android (CMake + NDK) |
| tudo de iOS | macOS + Xcode, `rustup target add aarch64-apple-ios aarch64-apple-ios-sim` |
