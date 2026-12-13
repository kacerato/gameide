# Vale do Orvalho

As ilustrações, letras, animações e seus metadados desta coleção foram criados para o GameIDE e são distribuídos sob [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/).

- `assets/cartografa.*` e `assets/regar.pixel.json` contêm a cartógrafa Lia e suas poses em 16 × 16 px.
- `assets/retratos.*`, `assets/elenco.json`, `assets/efeitos.*` e `assets/ui/` contêm o elenco, efeitos e componentes de interface.
- `assets/titulo.*`, `assets/fundo.png`, `assets/logo.png` e `assets/jogar.png` compõem a tela de título. Use `assets/pomar.png` como cenário sem a protagonista ao animá-la separadamente.

A paleta de 32 cores em `assets/paleta.hex` reúne tons das prévias públicas de [Tiny Farm](https://opengameart.org/content/tiny-farm), [Tiny Town](https://opengameart.org/content/tiny-town) e [Tiny Dungeon](https://opengameart.org/content/tiny-dungeon), publicadas por Kenney sob CC0. Ela inclui o contorno `#3F2631` e cobre a cartógrafa, os retratos, os efeitos e os ícones. Os painéis e títulos acrescentam cores próprias para contraste. A seleção considera as amostras públicas e pode diferir da paleta completa dos pacotes. Nenhum pacote ou sprite de terceiros foi incorporado.

O gerador está em `scripts/game-art/build.mjs` na raiz do repositório. Para reconstruir a arte e conferir as grades, execute `node scripts/game-art/build.mjs` e `node scripts/game-art/verify.mjs`.

## Arte de mundo

A coleção original gerada por `scripts/game-art/worlds/`, incluindo imagens, animações, mapas, recortes e perfis de compatibilidade, também é disponibilizada sob [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/). O índice está em `assets/mundo/catalogo.json` e as regras em `assets/tileset.json`. Veja o [guia de geração e integração](../../scripts/game-art/README.md).

## Arte temporária, fonte e mapas do jogo

- `assets/tmp/` (terreno, objetos, solo, plantas, itens, `npc_*`) é arte **temporária** gerada por `tools/arte-temporaria.mjs` para o jogo funcionar antes da arte final. CC0 1.0. Usa a paleta de `assets/paleta.hex`. Quando existe um atlas de mesmo nome em `assets/`, o jogo usa o final (ver `docs/ARTE.md`).
- `assets/tmp/fonte.png` + `fonte.txt`: fonte pixel "Orvalho 5×7" desenhada para este jogo (maiúsculas, minúsculas e acentos do português). CC0 1.0.
- `maps/*.tilemap.json`: mapas do jogo, rascunho gerado por `tools/gera-mapas.mjs` e editados no editor de tilemap da GameIDE. CC0 1.0.
- Capturas em `docs/prints/`: CC0 1.0.
- `assets/audio/*.sfx.json` e `*.wav`: 34 efeitos sonoros criados para este jogo no gerador de efeitos retrô da GameIDE (parâmetros nos `.sfx.json`, WAV exportados pelo editor). CC0 1.0.
- `assets/particulas/*.particles.json`: efeitos de clima e festival no formato do editor de partículas da GameIDE. CC0 1.0.
- Música: nenhuma ainda. O sistema toca `assets/audio/musica_<area>_<estacao>.ogg` (ou `musica_<area>.ogg`; `musica_titulo.ogg` na tela inicial) quando os arquivos existirem.
