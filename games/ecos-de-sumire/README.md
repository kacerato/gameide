# Ecos de Sumirê

RPG de ação top-down (Solar2D, Lua, 480×270 em paisagem). Sumirê, uma mensageira, atravessa um arquipélago de vilarejos de papel. Cada ilha esqueceu uma cor; derrotar o chefe local devolve a cor e dá uma habilidade de travessia.

**Fatia vertical (rodada 2):** duas ilhas, 8 mapas, 10 NPCs, 12 inimigos (6 bases e 6 variações por parâmetro), 2 chefes com 3 fases cada, 31 itens, 9 missões, 2 lojas.
- **Ilha do Papel** (esqueceu o carmim): Vila Dobradura, Trilha dos Varais, Bosque de Origami e Santuário do Carmim. A chefe é a Pipa Carmim; vencê-la dá o **Passo de Vento**, que atravessa fendas e desfaz barreiras de vento.
- **Ilha do Bambu** (esqueceu o verde), alcançada pelo barco do Seu Nori: Porto do Bambu, Bambuzal Sussurrante (a fenda só abre com o Passo de Vento), Lago de Jade (parede rachada que só cai com bomba de tinta) e Templo do Bambu. O chefe é o Guardião de Jade, blindado, que só leva dano com o núcleo exposto; vencê-lo dá o **Corte de Jade**, que derruba touceiras de bambu.
- Menus: título (Continuar, Novo jogo com confirmação, Opções, Créditos), pausa (Mochila, Missões, Mapa das ilhas, Opções, Controles, Salvar e sair), game over. As Opções guardam volumes, opacidade e visibilidade dos botões de toque e vibração.

## Controles
- Teclado: setas ou WASD para mover; J, Z, espaço ou Enter para golpear, falar e abrir; K, X ou Shift para esquivar; L ou C para usar o item; Q ou Tab para trocar de item; Esc ou P para pausar.
- Toque: joystick que aparece onde o dedo encosta no lado esquerdo, botões de golpe/falar, esquiva e item à direita, e pausa no canto.
- Atalhos de teste (só no simulador): F1–F4 vão aos mapas da ilha 1 e Shift+F1–F4 aos da ilha 2; F5 dá fragmentos carmim e moedas e Shift+F5 dá fragmentos verdes; F6 ativa a invencibilidade; F7 dá as duas habilidades; F8 restaura a cor da ilha atual.

## Arte: manifesto único
Todo asset é pedido por **nome lógico** (`mensageira`, `moradores`, `retratos`, `ilha-papel`, `inimigos.amassado`, `chefes.pipa`...) e resolvido em `assets/manifest.lua`. Lá ficam as fontes candidatas (a primeira que existir vence) e os apelidos de clipes e quadros, quando a arte final usa outros nomes. Para trocar a arte temporária (`assets/tmp/`) pela final, edite só o manifesto. O mapa é desenhado em snapshots, então trocar o tileset ou editar um mapa vale no próximo carregamento.

## Estrutura
`main.lua`, `config.lua`, `cenas/` (Composer: título, mundo, pausa, game over), `lib/` (atlas, mapa, mundo, input, ui, loja, estado/save, som, dev), `ent/` (jogador, inimigo, chefe_pipa, fábrica de entidades), `dados/` (itens, inimigos, diálogos, missões, lojas), `maps/` (tilemaps da IDE), `tools/` (geradores), `docs/` (prints).

Veja `FRICTION.md` para os atritos com a IDE e `ASSETS_LICENSES.md` para licenças e geradores.

## Sons
Os efeitos curtos foram feitos no **gerador de SFX da IDE** (`assets/sons/*.sfx.json`, exportados para `.wav` pelo editor). Jingles e músicas temporárias vêm de `tools/gerar-sons.mjs` (`assets/tmp/sons/`). A música troca por área com crossfade.

## Build
O painel Build → "Exportar projeto (.zip)" gera `builds/Ecos-de-Sumire-<versão>.zip`. O HTML5 do Solar2D precisa do app desktop.
