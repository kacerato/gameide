# GameIDE

Estúdio de jogos 2D no celular, para **LÖVE**, **Solar2D** e **MonoGame**. O app é vertical, em tela cheia e começa no editor.

**[Baixar o APK](https://github.com/kacerato/gameide/releases/tag/v0.1.0)** · **[Vídeos](#vídeos)** · **[Jogos feitos na IDE](#jogos-feitos-na-ide)**

<p align="center"><img src="media/claude-producao/saida/thumb_apresentacao.png" width="720" alt="GameIDE"></p>

## O que tem

- **Editor:** CodeMirror 6 com IntelliSense de cada motor, abas, formatação, renomear, ir para a definição, estrutura do arquivo, diagnósticos e documentação ao segurar o dedo sobre uma palavra.
- **Preview ao vivo:** tela cheia, simulação de resolução e orientação, gamepad virtual, pausa e recarga ao vivo. Roda no runtime web (Lua 5.4 em WASM e um interpretador C#) ou no motor real.
- **Editores visuais:** cena 2D (sprites, camadas, câmera, colisores, geração de código), pixel art, spritesheet e atlas, animação, tilemap com autotile, partículas, fontes bitmap, efeitos sonoros e shaders.
- **Depurador e profiler:** breakpoints, pilha, variáveis, expressões observadas, REPL, passo a passo; FPS, tempo de quadro, memória e draw calls.
- **Git e comunidade:** commits, branches, GitHub, bibliotecas, templates e extensões.
- **Build:** `.love`, APK e AAB assinados para Android, além de builds desktop.

## Arquitetura

| Parte | Tecnologia | Pasta |
|---|---|---|
| Interface | TypeScript + Vite, sem framework | `src/` |
| Shell nativo | Tauri 2 (Rust): Android, iOS, Windows, macOS, Linux | `src-tauri/` |
| Runtimes nativos | LÖVE e Solar2D (C++), host MonoGame (.NET) | `native/` |
| Extensões de motor | um `FrameworkExtension` por motor | `src/extensions/<id>/` |
| Ferramentas | um `ToolExtension` por ferramenta | `src/tools/<id>/` |

Tudo é extensão e o core nunca importa um motor específico. O contrato fica em [`src/core/types.ts`](src/core/types.ts). Regras de visual em [`DESIGN.md`](DESIGN.md), roteiro de evolução em [`docs/ROADMAP.md`](docs/ROADMAP.md) e build Android em [`docs/ANDROID_BUILD.md`](docs/ANDROID_BUILD.md).

```powershell
npm install
npm run dev        # http://localhost:5173
npm run typecheck
npm run build
```

## Jogos feitos na IDE

Cada jogo é um projeto completo em [`games/`](games/), com arte, música e efeitos originais, testes e um `README.md`. Os APKs estão na [Release v0.1.0](https://github.com/kacerato/gameide/releases/tag/v0.1.0).

| Jogo | Motor | Gênero |
|---|---|---|
| [Vale do Orvalho](games/vale-do-orvalho/) | LÖVE | fazenda e vida no campo |
| [Ecos de Sumirê](games/ecos-de-sumire/) | Solar2D | aventura com diálogos |
| [Coroa de Ferrugem](games/coroa-de-ferrugem/) | MonoGame | ação em salas |
| [Faroleiro](games/faroleiro/) | LÖVE | puzzle de luz, 30 níveis |
| [Correio de Balão](games/correio-de-balao/) | Solar2D | arcade de toque |
| [Guardiões do Moinho](games/guardioes-do-moinho/) | MonoGame | tower defense |
| [Telhas e Tambores](games/telhas-e-tambores/) | LÖVE | ritmo |
| [Maré de Cores](games/mare-de-cores/) | Solar2D | puzzle de ligar pares |
| [Órbita de Mel](games/orbita-de-mel/) | MonoGame | arcade |
| [Costa Brava • Asfalto Quente](games/costa-brava-asfalto/) | LÖVE | corrida |
| [Costa Brava • Maré Oculta](games/costa-brava-mare/) | Solar2D | exploração |
| [Costa Brava • Frequência Pirata](games/costa-brava-frequencia/) | MonoGame | ação |

## Vídeos

Os arquivos ficam nas Releases, porque o git não aceita arquivos acima de 100 MB.

- **[Release v0.1.0](https://github.com/kacerato/gameide/releases/tag/v0.1.0):** trailer, Short, apresentação (12:40), tutorial "Criando um jogo do zero" (9:10), os vídeos dos estúdios Aurora e Costa Brava, e os APKs e AABs.
- **[Release producao](https://github.com/kacerato/gameide/releases/tag/producao):** material bruto (laboratórios, capturas, pacotes de design), compactado.

Roteiros, legendas `.srt`, miniaturas e textos para o YouTube ficam em [`media/`](media/).

## Organização do repositório

```
src/            interface, core, editor, extensões e ferramentas
src-tauri/      shell nativo Tauri 2 (e projeto Android gerado)
native/         runtimes e hosts nativos dos motores
games/          jogos feitos na IDE
media/          produção de vídeo: roteiros, scripts, legendas, miniaturas
docs/           design, pesquisa, roteiro, build Android, relatórios de teste
scripts/        ponte de jogos e geradores de arte
public/         marca, ícones e assets da interface
```
