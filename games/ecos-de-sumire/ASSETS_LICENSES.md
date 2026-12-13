# Ecos de Sumirê

As imagens e as letras em `assets/titulo.png`, `assets/fundo.png`, `assets/logo.png`, `assets/jogar.png` e os metadados de `assets/titulo.json` são criações originais do projeto GameIDE, distribuídas sob [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/).

O gerador de arte fica em `scripts/game-art/build.mjs` na raiz do repositório.

## Arte de mundo

A coleção original gerada por `scripts/game-art/worlds/`, incluindo imagens, animações, mapas, recortes e perfis de compatibilidade, também é disponibilizada sob [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/). O índice está em `assets/mundo/catalogo.json` e as regras em `assets/tileset.json`. Veja o [guia de geração e integração](../../scripts/game-art/README.md).

## Arte, sons e mapas temporários do jogo

Tudo em `assets/tmp/` (spritesheets, tilesets `ilha-papel` e `ilha-bambu` com e sem cor, retratos, ícones de itens, controles de toque e os efeitos e músicas em `assets/tmp/sons/`), os efeitos em `assets/sons/` (feitos no gerador de SFX da IDE, arquivos `.sfx.json` + `.wav`) e os mapas em `maps/*.tilemap.json` são criações originais deste projeto, distribuídas sob [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/). Nada foi baixado de terceiros.

Geradores (Node, sem dependências), executados a partir da raiz do repositório:
- `node games/ecos-de-sumire/tools/gerar-arte.mjs` gera a arte temporária. O jogo resolve cada nome lógico em `assets/manifest.lua`, que aponta para a arte final quando ela existir.
- `node games/ecos-de-sumire/tools/gerar-sons.mjs` gera efeitos e músicas sintetizados. As pastas de sons ficam no manifesto (`assets/sons/` antes de `assets/tmp/sons/`).
- `node games/ecos-de-sumire/tools/gerar-mapas.mjs` gera o rascunho dos mapas. Ele não sobrescreve mapas editados na IDE, a menos que receba `--forcar`.
- `node games/ecos-de-sumire/tools/atualizar-mapas.mjs` atualiza o tileset e os objetos novos em mapas já editados na IDE, sem redesenhá-los.
