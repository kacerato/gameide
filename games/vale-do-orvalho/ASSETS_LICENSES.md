# Vale do Orvalho

As ilustrações, letras, animações e seus metadados desta coleção foram criados para o GameIDE e são distribuídos sob [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/).

- `assets/cartografa.*` e `assets/regar.pixel.json` contêm a cartógrafa Lia e suas poses em 16 × 16 px.
- `assets/retratos.*`, `assets/elenco.json`, `assets/efeitos.*` e `assets/ui/` contêm o elenco, efeitos e componentes de interface.
- `assets/titulo.*`, `assets/fundo.png`, `assets/logo.png` e `assets/jogar.png` compõem a tela de título. Use `assets/pomar.png` como cenário sem a protagonista ao animá-la separadamente.

A paleta de 32 cores em `assets/paleta.hex` reúne tons das prévias públicas de [Tiny Farm](https://opengameart.org/content/tiny-farm), [Tiny Town](https://opengameart.org/content/tiny-town) e [Tiny Dungeon](https://opengameart.org/content/tiny-dungeon), publicadas por Kenney sob CC0. Ela inclui o contorno `#3F2631` e cobre a cartógrafa, os retratos, os efeitos e os ícones. Os painéis e títulos acrescentam cores próprias para contraste. A seleção considera as amostras públicas e pode diferir da paleta completa dos pacotes. Nenhum pacote ou sprite de terceiros foi incorporado.

O gerador está em `scripts/game-art/build.mjs` na raiz do repositório. Para reconstruir a arte e conferir as grades, execute `node scripts/game-art/build.mjs` e `node scripts/game-art/verify.mjs`.
