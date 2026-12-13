# Mundos do GameIDE

Abra `index.html` do kit ou `scripts/game-art/pranchas/mundos.html` no projeto. A galeria roda sem servidor. Em **Terrenos**, arraste a partir de uma célula livre para pintar. Arraste a partir de uma célula ocupada para apagar. Use **Folha** para ver o PNG original ou **Clipe** para inspecionar cada quadro.

## Regerar

Use Node.js 24 na raiz. O rasterizador trabalha com coordenadas inteiras, transparência binária e ampliação por vizinho mais próximo.

```sh
node scripts/game-art/build.mjs
node scripts/game-art/verify.mjs
node scripts/game-art/worlds/export.mjs
```

O primeiro comando reconstrói a arte das rodadas 2 e 3. Para gerar só a rodada 3, use `node scripts/game-art/worlds/build.mjs`. Os geradores e a verificação usam a biblioteca padrão do Node. A exportação de HTML e ZIP também usa `jszip`, incluído nas dependências do GameIDE. Se estiver usando o ZIP isoladamente, instale essa dependência com `npm install --no-save jszip`.

## Abrir no editor

Cada pasta em `games/` contém uma árvore `assets/` relativa à raiz do projeto. Preserve essa estrutura ao importar. As imagens, atlas e animações do kit são CC0. Os mapas são cenas de referência em formato GameIDE. O kit não contém projetos executáveis completos.

- Abra `assets/mundo/mapas/*.tilemap.json` no editor de tilemap. Escolha a camada e o tileset em **Terreno**. Os objetos maiores usam recortes de 16 × 16 das folhas originais. A camada oculta **Atores e colisões** registra posições e nomes de clipes. As pranchas mostram esses atores e, no castelo, o parallax.
- Abra `*.atlas.json` para editar recortes e `*.anim.json` para ajustar clipes. O JSON de mesmo nome guarda quadros a partir de zero, FPS, repetição e os dados específicos de cada conjunto. `assets/mundo/catalogo.json` lista os arquivos.
- `assets/tileset.json` contém IDs de terreno, caminhos, dimensões e índices locais. O GID é a soma do índice local com `firstGid`. A lista de 16 entradas em `terrainRules` usa norte 1, leste 2, sul 4 e oeste 8. O campo opcional `blob` usa também nordeste 16, sudeste 32, sudoeste 64 e noroeste 128. Uma diagonal só vale com ambos os lados conectados. `indices` resolve as 47 máscaras. `fills` oferece nove alternativas de miolo. A água tem quatro quadros contíguos a 5 fps. Some a fase ao índice base. O editor de mapa mostra a primeira fase e a galeria demonstra o movimento.
- Em projetos anteriores, as regras de quatro vizinhos continuam disponíveis. Em uma família expandida, **Regras** permite trocar a posição de duas peças entre as 47 conexões. Os quadros de água permanecem juntos. Use **Ordem original** para recuperar a sequência gerada.

## Ajustar a arte

| Arquivo em `worlds/` | Conteúdo |
|---|---|
| `kit.mjs`, `terrain.mjs` | Paletas, folhas e regras de terreno. A paleta do Vale está em `pixels.mjs` e é conferida contra `assets/paleta.hex`. |
| `orchards.mjs`, `village.mjs`, `inventory.mjs` | Árvores, lavoura, construções, mobiliário, itens, pesca e tempo. |
| `people.mjs`, `bestiary.mjs` | Moradores, animais, mensageira, retratos e inimigos. |
| `islands.mjs`, `citadel.mjs`, `interface.mjs` | Chefes, efeitos, rei, mecanismos, fundos e interface. |
| `maps.mjs`, `proofs.mjs` | Composição dos oito mapas e das pranchas. |
| `profiles.mjs` | Folhas adicionais na raiz de assets, com nomes esperados pelos exemplos em desenvolvimento. |

No Vale, `paredes` e `telhados` têm a mesma origem. Oculte o telhado da construção ao cruzar a zona `occlusion`. As árvores têm colisão apenas no tronco. O cultivo usa semente, cinco estágios, murcha e morte. Consulte `regrowStage` para a colheita recorrente. Para o efeito noturno, repita `noite.png` com opacidade parcial e desenhe os clipes de `luzes` por cima em modo aditivo. Os PNGs usam cores sólidas.

Em Sumirê, os avisos de chefe precedem cada ataque. Os clipes indicam fase e quadros de contato. No castelo, `parallax.json` informa a ordem e a velocidade das três camadas. O rei informa o quadro de soltura no arremesso. A plataforma atravessável usa `oneWay`.

Os exemplos locais reconhecem parte da coleção por nome. O Vale procura `npc_*`, `plantas`, `solo` e `itens`. Sumirê procura `sumire`, `npcs`, `retratos` e `ui`. Coroa usa `assets/sprites.json` para o rei, bomba, explosão e bandeira. Ao integrar a outro jogo, preserve os mapeamentos próprios do projeto. Nenhum arquivo de `assets/tmp/` é necessário para gerar a arte.
