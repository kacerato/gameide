# Ecos de Sumirê

RPG de ação top-down (Solar2D, Lua, 480×270 em paisagem). Sumirê, uma mensageira, atravessa um arquipélago de vilarejos de papel. Cada ilha esqueceu uma cor; derrotar o chefe local devolve a cor e dá uma habilidade de travessia.

**Rodada 1 (jogável):** a Ilha do Papel, que esqueceu o carmim. Ela tem 4 mapas: Vila Dobradura, Trilha dos Varais, Bosque de Origami e Santuário do Carmim. O chefe é a Pipa Carmim, que tem 3 fases.

## Controles
- Teclado: setas ou WASD para mover; J, Z, espaço ou Enter para golpear, falar e abrir; K, X ou Shift para esquivar; L ou C para usar o item; Q ou Tab para trocar de item; Esc ou P para pausar.
- Toque: joystick que aparece onde o dedo encosta no lado esquerdo, botões de golpe/falar, esquiva e item à direita, e pausa no canto.
- Atalhos de teste (só no simulador): F1–F4 vão aos mapas; F5 dá 3 fragmentos e 200 moedas; F6 ativa a invencibilidade; F7 dá o Passo de Vento; F8 restaura a cor.

## Arte: manifesto único
Todo asset é pedido por **nome lógico** (`mensageira`, `moradores`, `retratos`, `ilha-papel`, `inimigos.amassado`, `chefes.pipa`...) e resolvido em `assets/manifest.lua`. Lá ficam as fontes candidatas (a primeira que existir vence) e os apelidos de clipes e quadros, quando a arte final usa outros nomes. Para trocar a arte temporária (`assets/tmp/`) pela final, edite só o manifesto e rode `tools/assar-mapas.mjs` se o tileset mudar.

## Estrutura
`main.lua`, `config.lua`, `cenas/` (Composer: título, mundo, pausa, game over), `lib/` (atlas, mapa, mundo, input, ui, loja, estado/save, som, dev), `ent/` (jogador, inimigo, chefe_pipa, fábrica de entidades), `dados/` (itens, inimigos, diálogos, missões, lojas), `maps/` (tilemaps da IDE + `assado/`), `tools/` (geradores), `docs/` (prints).

Veja `FRICTION.md` para os atritos com a IDE e `ASSETS_LICENSES.md` para licenças e geradores.
