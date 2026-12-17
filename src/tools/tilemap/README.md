# Tilemap: interoperabilidade com Tiled

O formato completo de edição é `.tilemap.json`. O GameIDE importa mapas ortogonais finitos TMJ/TMX e folhas de tiles externas TSJ/TSX. A exportação TMJ/TMX inclui propriedades padrão do Tiled por conjunto e por tile, dados e posição dos objetos, opacidade, IDs, e as flags `collision` e `above`. Atributos lidos por Tiled e pelos seus carregadores seguem os formatos [TMX](https://doc.mapeditor.org/en/stable/reference/tmx-map-format/) e [JSON](https://doc.mapeditor.org/en/stable/reference/json-map-format/).

As propriedades reservadas `gameide:terrain:v1` do tileset e `gameide:autotile:v1` do mapa preservam regras, variações, quadros e configuração de borda do GameIDE. São dados particulares, não um conjunto Wang do Tiled. Outros leitores recebem as propriedades efetivas padrão dos tiles. Removendo os metadados, o mapa continua legível, mas essas regras de edição não voltam ao GameIDE. As animações de terreno não viram animações nativas de Tiled. Este fluxo não representa mapas infinitos, rotações/espelhamento de peças, coleções de imagens individuais ou a hierarquia de grupos do Tiled.

Para rodar os testes no navegador, abrir `/src/tools/tilemap/regression.test.html` com `npm run dev`.

## Mover bloco

No editor de tilemaps, selecione uma região e toque em **Mover bloco**. Marque as camadas que deseja mover (inclua a camada Colisão para transportar os sólidos manuais). Toque no destino do canto superior esquerdo, confira o contorno e a prévia e confirme. Para alterar o destino, toque de novo; **Cancelar** volta à seleção sem editar o mapa. Se o destino sobrescreve tiles, o botão informa a quantidade. Espaços vazios não sobrescrevem; objetos selecionados pela âncora se movem sem perder propriedades, posições relativas ou identificadores. O movimento usa um único desfazer/refazer.

A página `/src/tools/tilemap/block-move.test.html` abre a fazenda original de Vale do Orvalho no editor real com armazenamento de teste em memória. O movimento e os demais testes do modelo estão na página de regressão.
