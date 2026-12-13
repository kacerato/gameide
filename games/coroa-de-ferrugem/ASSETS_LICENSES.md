# Coroa de Ferrugem

As imagens e as letras em `assets/titulo.png`, `assets/fundo.png`, `assets/logo.png`, `assets/jogar.png` e os metadados de `assets/titulo.json` são criações originais do projeto GameIDE, distribuídas sob [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/).

O gerador de arte fica em `scripts/game-art/build.mjs` na raiz do repositório.

## Arte de mundo

A coleção original gerada por `scripts/game-art/worlds/`, incluindo imagens, animações, mapas, recortes e perfis de compatibilidade, também é disponibilizada sob [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/). O índice está em `assets/mundo/catalogo.json` e as regras em `assets/tileset.json`. Veja o [guia de geração e integração](../../scripts/game-art/README.md).

## Arte temporária, salas e código do jogo

- `assets/tmp/*` (folhas de sprite, tiles, fundos de parallax, interface de toque, fonte pixel 5x7, `manifest.json` e os `*.atlas.json`) é arte **temporária** gerada por código em `tools/gerar-arte-tmp.mjs` e `tools/png.mjs`. Criação original do projeto, sob [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/). O jogo resolve cada nome lógico pelo manifesto (`assets/manifest.json` vence `assets/tmp/manifest.json`) e só usa a arte temporária quando falta a final.
- `rooms/*.tilemap.json` e `rooms/*.scene.json` (as salas) foram semeados por `tools/gerar-salas.mjs` e são editados nos editores de tilemap e de cena da IDE. Originais, CC0.
- Nenhum asset de terceiros é usado nesta rodada: não há sons ainda (o jogo procura `assets/sfx/*.wav` e `assets/tmp/sfx/*.wav` e segue em silêncio se não achar).
