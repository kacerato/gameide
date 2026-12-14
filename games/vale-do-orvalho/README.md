# Vale do Orvalho

Fazenda e vida numa vila de ilha (LÖVE 11.5, Lua). A cartógrafa Lia herda o pomar da avó Rosa.
O diferencial é o **orvalho**: plantas regadas antes das 8h crescem 50% mais naquele dia.

Conteúdo: fazenda com 10 culturas e 4 estações (sol, chuva, tempestade, neve, vento), 6 moradores com rotina,
amizade e eventos, loja, caixa de envio, 17 receitas, pesca com minigame de tensão (8 peixes por local, estação e hora),
mina de 10 andares gerados por dia (gosmas, morcegos e pedras-vivas, minérios, escada escondida, tesouro no fundo),
Festival das Lanternas (dia 24 do verão) e saves em 3 espaços.

## Rodar
- Na GameIDE: `gameide.shell.runCommand('repo.open', 'vale-do-orvalho')` e **Executar** (preview web).
- Nativo: `love games/vale-do-orvalho` (`--novo` começa direto num jogo novo).
- Teste automático dos sistemas: `lovec games/vale-do-orvalho --teste` (115 verificações).
- Capturas: `lovec games/vale-do-orvalho --prints` → diretório de save do LÖVE em `prints/` (copiadas para `docs/prints/`).

## Controles
| Ação | Teclado | Gamepad | Toque |
|---|---|---|---|
| Andar | WASD / setas (Shift corre) | analógico / D-pad | joystick (metade esquerda) |
| Usar ferramenta/item (segure para puxar na pesca) | Espaço, J, C | A | botão grande (ícone do item) |
| Falar / pegar / abrir / dar presente | E, K, Enter, botão direito | X | botão contextual (só aparece quando há algo à frente) |
| Barra rápida | 1–0, roda do mouse, [ ] | LB / RB | tocar no espaço |
| Mochila (itens, fabricar, amigos) | I, Tab | Y | botão do mapa |
| Pausa (salvar, carregar, opções) | Esc, P | Start | botão de pausa |
| Depuração (FPS, posição, hora) | F3 | — | — |

Tocar perto da Lia também a vira para aquele lado e usa/interage.

## Arquitetura
```
main.lua, conf.lua          callbacks do LÖVE -> src/app.lua
src/app.lua                 cenas, eventos globais, opções, modos --teste/--prints
assets/manifest.lua         ÚNICO mapa nome lógico -> arte (sprites, terrenos blob, plantas, moradores, ícones)
src/core/                   screen (320x180 virtual), input (ações), assets, manifest (resolvedor), audio, events
src/world/                  map (.tilemap.json), world (mapa atual, portas, y-sort, luz), camera
src/entities/               actor (.anim.json), player
src/game/                   state (save v3), clock, farm, resources, placed, inventory, npcs, economy, actions, save, fishing, mine, festival
src/ui/                     ui (HUD, diálogo, menus), gui (IMGUI + navegação espacial), text, panel (9-slice)
src/fx/                     partículas (.particles.json), clima, números flutuantes, efeitos do atlas
src/data/                   items, crops, npcs, dialogues, recipes, shops, fish, mine, festival  <- conteúdo
src/scenes/                 title, play
maps/                       fazenda, vila, praia, casa, loja, caverna (.tilemap.json)
tools/                      arte-temporaria.mjs, gera-mapas.mjs (rascunho dos mapas)
```
- Conteúdo é dado: novo item, planta, morador, fala ou receita = editar `src/data/*.lua`.
- Mapas: camadas `Chão`, `Terreno` (autotile), `Decoração`, `Colisão`, `Objetos`, `Acima`. Objetos com tipo `porta` (destino/entrada), `spawn`, `ponto` (rotinas dos moradores), `construcao`/`decor` (sprite), `cultivavel`, `recursos` (tipos/densidade), e interativos (`cama`, `caixa_envio`, `bancada`, `fogao`, `balcao`, `placa`, `quadro_avisos`, `mina`).
- Save: JSON versionado (`versao`), 3 espaços em `saves/slotN.json`, migração em `State.migrate`, autosave ao dormir.
- Arte: tudo passa por `assets/manifest.lua` (ver `docs/ARTE.md`). Arte nova em `assets/` = editar só o manifesto; a temporária fica em `assets/tmp/`.
