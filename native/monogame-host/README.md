# gameide-monogame-host

Host nativo de preview MonoGame para a GameIDE no **desktop** (Windows/Linux/macOS).
Compila o projeto do usuário com `dotnet build`, executa o jogo DesktopGL real e
reporta tudo como **JSON por linha no stdout**, para a sessão Tauri plugar como
`PreviewTransport` (`presentation: 'external'`: o jogo abre em janela própria).

É a rota de **compatibilidade total**: o preview web (`src/extensions/monogame/runtime`)
é só uma emulação parcial de C# e da API do MonoGame.

## Compilar

Requer .NET SDK 8+ (testado com 8.0.423).

```powershell
dotnet publish native/monogame-host -c Release -o native/monogame-host/out
```

Gera `gameide-monogame-host.dll` (framework-dependent, ~100 KB). Para embarcar sem
depender do runtime instalado: `-r win-x64 --self-contained -p:PublishSingleFile=true`
(o `dotnet build` do projeto do usuário continua exigindo o SDK).

## Uso

```powershell
dotnet gameide-monogame-host.dll --project C:\caminho\MeuJogo [--config Debug] [--watch] [--no-run]
```

| opção | efeito |
| --- | --- |
| `--project` | pasta com o `.csproj` DesktopGL (o primeiro da raiz que não seja Android/iOS) |
| `--config` | `Debug` (padrão) ou `Release` |
| `--watch` | recompila e reinicia o jogo quando `.cs`, `.mgcb` ou `Content/**` mudam (debounce 400 ms) |
| `--no-run` | só compila (útil para validar/obter diagnósticos) |

O que o host executa:

1. `dotnet build <proj>.csproj -c Debug -nologo -v q -clp:NoSummary`
   (o `.csproj` dos templates roda `dotnet tool restore` e o MGCB via `MonoGame.Content.Builder.Task`;
   na primeira vez baixa os pacotes NuGet do MonoGame).
2. `dotnet msbuild <proj>.csproj -getProperty:TargetPath -p:Configuration=Debug` para achar a DLL.
3. `dotnet <TargetPath>` com `GAMEIDE_HOST=1` no ambiente, capturando stdout/stderr.

## Protocolo

**stdout** (host → IDE), uma linha JSON por evento. Os tipos `log`, `error`, `started`
e `stopped` têm exatamente o formato de `RuntimeEvent` (`src/core/types.ts`) e podem ser
repassados direto em `PreviewMessage { type: 'runtime', event }`.

```jsonc
{"type":"build","phase":"start"}
{"type":"diagnostic","severity":"error","code":"CS1002","message":"; esperado","file":"Game1.cs","line":12,"col":40}
{"type":"build","phase":"failed","ms":5956}
{"type":"error","message":"Build falhou (1 erro(s)). Veja os diagnósticos.","fatal":true}

{"type":"build","phase":"done","ms":1782}
{"type":"started"}
{"type":"log","level":"log","message":"saída de Console.WriteLine do jogo"}
{"type":"error","message":"System.IndexOutOfRangeException: Index was outside the bounds of the array.","file":"Game1.cs","line":42,
 "stack":[{"id":0,"name":"MeuJogo.Game1.Update(GameTime gameTime)","file":"Game1.cs","line":42}],"fatal":true}
{"type":"stopped","reason":"processo terminou (código -532462766)"}
```

- Caminhos em `file` são **relativos ao projeto** (como o core espera).
- `diagnostic` não existe em `RuntimeEvent`: o transporte deve convertê-lo em `log`
  (ou, melhor, alimentar o painel de problemas) e, opcionalmente, emitir um `error`
  não-fatal com `file`/`line` para o editor marcar a linha.
- Exceção não tratada: o host lê o stderr do .NET (`Unhandled exception. ...` + `at ... in arquivo:line N`).

**stdin** (IDE → host), uma linha JSON por comando:

| comando | efeito |
| --- | --- |
| `{"type":"stop"}` | mata o jogo e encerra o host |
| `{"type":"restart"}` / `{"type":"rebuild"}` | recompila e reinicia o jogo |
| stdin fechado | mata o jogo e encerra (a IDE morreu) |

Comandos de depuração (`pause`, `step`, `evaluate`…) não são suportados nesta versão: o
host responde com um `log` de aviso. `pause`/`resume` nativos exigiriam um bridge dentro do
processo do jogo (ver "Próximos passos").

## Integração com o Tauri (para a sessão Tauri/build)

Esboço do `PreviewTransport` no lado TS:

```ts
const transport: PreviewTransport = {
  id: 'monogame-native', label: 'MonoGame nativo (.NET)', presentation: 'external', frameworks: ['monogame'],
  notes: 'Compila com dotnet build e roda DesktopGL real. Hot reload = recompilar e reiniciar.',
  async available() { return isDesktop && await invoke<boolean>('toolchain_has', { tool: 'dotnet' }); },
  async boot(req, host) {
    const dir = await invoke<string>('materialize_project', { files: [...req.files] }); // grava a snapshot
    child = await Command.create('dotnet', [HOST_DLL, '--project', dir, '--watch']).spawn();
    child.stdout.on('data', (line) => { const ev = JSON.parse(line); if (ev.type === 'build' || ev.type === 'diagnostic') host.onMessage({ type: 'runtime', event: toLog(ev) }); else host.onMessage({ type: 'runtime', event: ev }); });
  },
  send(cmd) { if (cmd.type === 'stop') child.write('{"type":"stop"}\n'); else if (cmd.type === 'hotReload') /* grava arquivos; --watch recompila */; },
  dispose() { child?.kill(); },
};
```

A interface `ToolchainBridge` em `src/extensions/monogame/build.ts` (exposta em
`globalThis.__GAMEIDE_TOOLCHAIN__`) cobre `has`/`materialize`/`exec`/`collect`; o transporte pode
reutilizar `materialize` e precisa só de um `spawn` com stdin/stdout em streaming.

## Plataformas

- **Windows / Linux / macOS**: funciona (DesktopGL usa SDL2 + OpenGL, distribuídos pelo pacote NuGet).
- **Android**: não há `dotnet build` no aparelho. O caminho é compilar o APK (`dotnet publish -f net8.0-android`)
  no desktop ou no servidor de build e instalar via `adb install -r` (ver `buildTargets` da extensão).
- **iOS**: a Apple proíbe JIT e geração de código em runtime; .NET no iPhone só com AOT completo, feito em
  um Mac com Xcode. No app iOS da IDE o preview é sempre o runtime web emulado (ou build remoto + TestFlight).

## Próximos passos

- Bridge in-process opcional (arquivo `GameIdeBridge.cs` injetado via `Directory.Build.props` quando
  `GAMEIDE_HOST=1`) para enviar FPS/draw calls (`metrics`) e aceitar `pause`/`resume`/`evaluate` por pipe.
- Hot reload real com `dotnet watch` (Hot Reload do .NET) em vez de reiniciar o processo.
- Cache de `obj/` entre execuções para builds incrementais mais rápidos.
