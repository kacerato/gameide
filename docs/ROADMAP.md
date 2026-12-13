# GameIDE: roadmap de ampliação

Baseado em três pesquisas (dez/2026), que estão em `docs/research/`:
- **`engines-gap.md`**: o que Godot, GameMaker, Defold, Construct, Unity 2D, Aseprite, LDtk, PICO-8 e Codea oferecem e o GameIDE ainda não tem.
- **`community-needs.md`**: as 20 dores mais repetidas nas comunidades de LÖVE, Solar2D e MonoGame e entre quem programa no celular, com links.
- **`assets-and-games.md`**: pacotes de assets com licença verificada e conceitos de jogos originais.

Legenda de tamanho: **P** pequeno (dias), **M** médio (1–2 semanas), **G** grande (mais de 2 semanas).

---

## Fase 1: fechar a base (antes de qualquer função nova)
Resultado da validação das 8 sessões: corrigir tudo o que estiver quebrado ou pendente nos relatórios e commitar a integração.

## Fase 2: o que mais dói na comunidade

| # | Função | Por quê | Tam. |
|---|---|---|---|
| 1 | **Play Store preflight + assistente de keystore**: confere target API, alinhamento de 16 KB, AAB vs APK, versionCode e permissões; gera e valida a keystore, guarda no cofre do sistema e lembra de fazer backup | A queixa nº 1 em LÖVE e Solar2D: builds rejeitadas e keystore "inválida" depois de atualizar | M |
| 2 | **Explicador de erros de build**: reconhece padrões conhecidos no log (Solar2D código 256, MSB3073, JDK/NDK errado) e sugere a correção | Os logs de build são opacos nas três engines | P |
| 3 | **Kit mobile**: resolução virtual por engine, preview com molduras de aparelhos (até 22:9), overlay de notch/safe area, joystick e botões virtuais arrastáveis no editor de cena, emulação de multitouch | Ninguém resolve isso de forma integrada; é o motivo de devs desistirem do Android | M |
| 4 | **Lint de entrada mobile**: botão Voltar do Android, teclado virtual (`love.keyboard.setTextInput`), `event.phase` em Solar2D | São bugs conhecidos que só aparecem no aparelho | P |
| 5 | **Autosave com journal**: nada se perde se o sistema matar o app; recuperação ao reabrir | Principal medo de quem programa no celular | P |
| 6 | **Importar/exportar arquivos (SAF Android / Arquivos iOS)**, abrir uma pasta externa e onboarding de onde ficam os projetos | Scoped storage confunde todo mundo | M |
| 7 | **MonoGame Content Pipeline visual** integrado (`dotnet tool restore` automático, editor de `.mgcb`, hot reload de XNB e shaders, verificador de bundle iOS) | MGCB não abre, conteúdo some no iOS, shader não compila fora do Windows | G |

## Fase 3: iteração no aparelho real

| # | Função | Referência | Tam. |
|---|---|---|---|
| 8 | **Preview remoto por QR/URL**: o jogo roda em outro aparelho e atualiza a cada salvamento | Construct Remote Preview | M |
| 9 | **Dev app + debug remoto pela rede**: breakpoints e variáveis no aparelho físico, console remoto, fallback `adb reverse` por USB | Defold dev app, Godot remote debug, Codea Air Code | M/G |
| 10 | **Árvore do jogo ao vivo**: ver e editar objetos e propriedades do jogo rodando; "sincronizar mudanças da cena" | Godot Remote scene tree | M |
| 11 | **Monitores com séries temporais** (objetos, texturas, áudio) gravados no aparelho | Godot Monitors, Defold profiler | P |

## Fase 4: produtividade de editor (nível engine)

| # | Função | Referência | Tam. |
|---|---|---|---|
| 12 | **Autotiling por terrenos/regras** no tilemap (pintar "grama" e ganhar as bordas) + IntGrid/auto-layers + import LDtk | Godot terrains, Unity Rule Tile, Tiled Wang, LDtk | M |
| 13 | **Prefabs / instâncias de cena com overrides** | Godot instancing, Tiled templates | M |
| 14 | **Propriedades exportadas do script no inspetor** (anotações `---@export` em Lua, `[Export]` em C#) ligadas ao codegen | Godot `@export`, campos de entidade do LDtk | M |
| 15 | **Import nativo `.aseprite`** + tags, slices e 9-slice no editor de pixel art | Aseprite, importador da Unity | P/M |
| 16 | **Input map** com ações abstratas, rebinding, gamepad e toque, gerando código por framework | Godot InputMap | P/M |
| 17 | **Editor de layout de UI** responsivo (âncoras, containers, 9-slice, safe area) com codegen para Lua e MonoGame (Myra/GeonBit) | Godot Containers, Defold GUI | G |
| 18 | **Timeline de keyframes por propriedade** (cutscenes, tweens, chamadas de função) com curvas de easing | Godot AnimationPlayer, GameMaker Sequences | G |
| 19 | **Editor de paths** + **presets de câmera** (dead zone, limites, shake, follow suave) | GameMaker Paths, Cinemachine Confiner | P |
| 20 | **Máquina de estados visual** (player e IA) com codegen | Godot AnimationTree | M |
| 21 | **Localização**: extração de strings, CSV/PO, preview por idioma | Godot gettext | P/M |
| 22 | **Pathfinding** (A* em grid) como biblioteca + overlay no editor | Godot NavigationServer2D | P/M |

## Fase 5: criação assistida e comunidade

| # | Função | Referência | Tam. |
|---|---|---|---|
| 23 | **Assistente de IA no IDE + servidor MCP do projeto**: gerar e explicar código, corrigir erros do runtime, criar cenas e assets por comando. Compensa a digitação lenta no celular | Codea (MCP embutido), pedidos de Copilot no Solar2D | M |
| 24 | **Tracker de música** (padrões, instrumentos chiptune) ao lado do gerador de sfx | PICO-8, TIC-80 | M |
| 25 | **Publicação web com 1 clique** e página do jogo com link para compartilhar | GameMaker GX.games | M |
| 26 | **Tutoriais interativos** dentro do IDE e templates de jogo completos (ver `GAMES_PLAN.md`) | Queixa de curva de aprendizado no Codea e no Solar2D | M |
| 27 | Editor de diálogos (estilo Yarn), mixer de áudio, colaboração em tempo real | Yarn Spinner, Godot buses | M/G |

---

## Top 10 em ordem de execução
1. Corrigir os pendentes da validação (Fase 1).
2. Play Store preflight + keystore (1, 2).
3. Kit mobile + lint de entrada (3, 4).
4. Autosave com journal + arquivos externos (5, 6).
5. Autotiling + import LDtk (12).
6. Prefabs + propriedades exportadas (13, 14).
7. Preview remoto por QR (8).
8. Assistente de IA / MCP (23).
9. Import `.aseprite` + input map (15, 16).
10. Debug remoto e árvore ao vivo (9, 10).

Os jogos de `GAMES_PLAN.md` vão forçar vários desses itens: o Vale do Orvalho precisa de autotiling, prefabs, diálogo, save, input map e câmera. Por isso o plano usa os jogos como teste de aceitação das funções.
