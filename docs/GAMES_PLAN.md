# Jogos feitos dentro do GameIDE

O objetivo é criar jogos completos e com cara profissional **usando a própria IDE**: projeto criado por template, assets importados pelo painel Assets, mapas no editor de tilemap, cenas no editor de cena, código no editor, testes no preview e no depurador, desempenho no profiler e o pacote final no painel Build. Os jogos servem de vitrine e também de **teste de aceitação**: cada limitação encontrada vira item do `ROADMAP.md`.

Regras:
- Jogos **originais** no gênero. Nada de nome, personagem, arte, música ou mapa de jogos existentes.
- Assets **reais e licenciados** (CC0 por padrão; ver `docs/research/assets-and-games.md`), com `ASSETS_LICENSES.md` em cada projeto.
- **Baixar os pacotes exige sua autorização a cada download**: vou listar arquivo, origem e tamanho antes. Pacotes do itch.io podem exigir clicar em "Download"/"No thanks" no navegador; nesse caso você baixa e eu importo.
- O código-fonte de cada jogo fica versionado em `games/<id>/` e é importado na IDE (hoje por `.zip`; depois por "abrir pasta" no app Tauri, item 6 do roadmap).

---

## Seleção

| # | Jogo | Gênero | Framework | Assets | Tamanho estimado |
|---|---|---|---|---|---|
| 1 | **Vale do Orvalho** | fazenda / life sim | LÖVE | Kenney Tiny Farm + Tiny Town + Tiny Dungeon, áudio Kenney + músicas Ninja Adventure, fonte m5x7 | 7–9 mil linhas Lua, 45–60 arquivos |
| 2 | **Ecos de Sumirê** | RPG de ação top-down | Solar2D | Ninja Adventure completo | 5–6 mil linhas Lua, 35–45 arquivos |
| 3 | **Coroa de Ferrugem** | platformer de ação com puzzles | MonoGame | Pixel Frog Kings and Pigs + áudio Kenney | 4–5 mil linhas C#, 30–40 arquivos |
| 4 (opcional) | **Cripta dos Cem Degraus** | roguelike de masmorra | MonoGame | Kenney Tiny Dungeon + RPG Audio | ~5 mil linhas C# |
| 5 (opcional) | **Vila Lanterna** | construtor de vila aconchegante | Solar2D | Kenney Tiny Town + Tiny Farm | ~4 mil linhas Lua |

Os três primeiros cobrem os três frameworks. O nº 1 é o carro-chefe pedido: um simulador de fazenda com profundidade de gênero.

---

## 1. Vale do Orvalho (LÖVE): plano detalhado

**Premissa original:** uma jovem cartógrafa herda um pomar numa vila de ilha onde a maré muda conforme a estação. O orvalho das manhãs acelera as plantações regadas antes das 8h; a mecânica "orvalho" é o diferencial do jogo.

**Loop:** acordar, regar e colher, vender, conversar e presentear NPCs, explorar a caverna ou pescar, dormir (salva).

### Sistemas
- Mundo em tiles com camadas (chão, decoração, objetos, colisão), transição entre mapas por portas, câmera com limites e follow suave.
- Relógio (1 dia ≈ 14 min reais), dia e noite com shader de iluminação, energia do personagem, cama que salva.
- 4 estações de 28 dias, clima (sol, chuva, tempestade) e plantações que morrem fora da estação.
- Plantações com 4–5 estágios, estado regado/seco, adubo, colheita única ou recorrente e qualidade (normal/prata/ouro).
- Ferramentas (enxada, regador, machado, picareta, vara, foice) com 2 níveis de melhoria.
- Inventário de 36 espaços com hotbar, pilhas, arrastar no toque e baú de armazenamento.
- 6 NPCs com rotina por horário e dia, diálogo ramificado, presentes (amado/gosta/neutro/odeia), corações de amizade e eventos por coração.
- Loja com preços por estação, caixa de envio que vende durante a noite, dinheiro.
- Crafting por receitas desbloqueáveis (cerca, espantalho, aspersor, baú, adubo).
- Minigame de pesca (barra de tensão), com peixes diferentes por estação, local e horário.
- Mina com 10 andares procedurais (pedras, minérios, inimigos simples, escada).
- 1 festival de calendário.
- Save/load em JSON versionado com 3 slots e autosave ao dormir.
- Menus (título, pausa, opções, inventário, mapa, relacionamentos), controles touch (joystick virtual + botões de ação contextuais) e teclado/gamepad.
- Áudio com música por área e estação, SFX de ações e passos por terreno.
- Juice: partículas (orvalho, poeira da enxada, folhas), squash ao colher, tremor de tela leve, números flutuantes.

### Fatia vertical (meta de conteúdo)
6 mapas (fazenda, vila, praia, casa, loja, caverna) · 6 NPCs · cerca de 60 itens · 10 plantações · 12 receitas · 1 estação completa jogável · 10 andares de mina.

### Marcos
| Marco | Entrega | Funções da IDE usadas |
|---|---|---|
| M0 | Projeto criado pelo template LÖVE, assets importados, `ASSETS_LICENSES.md`, atlas montados | Assets, atlas, explorador |
| M1 | 6 mapas desenhados | **Tilemap** (requer autotiling, roadmap 12), camada de colisão |
| M2 | Movimento, colisão, câmera, portas | Editor de cena (portas, spawn), preview com gamepad virtual |
| M3 | Agricultura + relógio + dia/noite | Shader (iluminação), partículas, hot reload |
| M4 | Inventário, hotbar, ferramentas, itens | Debugger (inspecionar tabelas do inventário) |
| M5 | NPCs, rotinas, diálogo, amizade | Depurador com breakpoints na máquina de estados |
| M6 | Loja, caixa de envio, crafting | Problemas, refatoração/renomear |
| M7 | Pesca e mina procedural | Profiler (geração e muitos objetos) |
| M8 | Estações, clima, festival | Partículas (chuva), áudio |
| M9 | Save/load, menus, opções, touch completo | Kit mobile (roadmap 3), autosave |
| M10 | Polimento, desempenho e builds `.love`, Android e web | Profiler, painel Build (preflight, roadmap 1) |

## 2. Ecos de Sumirê (Solar2D), resumo
Uma mensageira atravessa um arquipélago de vilarejos de papel. Cada ilha "esqueceu" uma cor, e derrotar o chefe local a restaura (efeito de paleta por shader).
- **Sistemas:** combate com hitbox e hurtbox, esquiva, IA de patrulha e perseguição, 2 chefes com fases, diálogo com retrato (facesets do Ninja Adventure), missões, loja, portões que exigem habilidades, joystick virtual, cenas Composer.
- **Fatia vertical:** 2 ilhas, 8 mapas, 10 NPCs, 12 inimigos, 2 chefes, 30 itens.

## 3. Coroa de Ferrugem (MonoGame), resumo
Um rei deposto retoma o próprio castelo, sala por sala. As bombas e os canhões dos inimigos podem ser redirecionados para resolver puzzles.
- **Sistemas:** física de plataforma com coyote time e jump buffer, IA de inimigos, bombas com física, balões de diálogo, mapa de salas, checkpoints.
- **Fatia vertical:** 15 salas, 4 inimigos, 1 chefe.
- Exige o host nativo `.NET` para rodar 100% (o preview web do C# é parcial) e o Content Pipeline visual (roadmap 7).

---

## Ordem de execução proposta
1. Fechar a validação e o commit da IDE.
2. Implementar o que os jogos exigem do roadmap: autotiling, prefabs, propriedades exportadas, kit mobile, input map e autosave.
3. Baixar os assets (com sua autorização arquivo a arquivo).
4. Construir os 3 jogos em paralelo, uma sessão por jogo, cada uma usando só a IDE e anotando cada atrito num `FRICTION.md` (que alimenta o roadmap).
5. Builds finais: `.love`, Android (com SDK instalado ou servidor de build), web.
