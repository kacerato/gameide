# Licenças dos assets do Faroleiro

Todos os assets são originais, feitos para este jogo, e estão em domínio público:
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/deed.pt-br). O jogo não usa material de terceiros.

| Asset | Arquivos | Como foi feito | Licença |
|---|---|---|---|
| Pixel art: tiles, peças, faroleira, ícones, ilhas do mapa, farol do título, lua | `assets/img/*.png`, `*.atlas.json`, `*.anim.json` | Gerada por `tools/gera-arte.mjs`. A faroleira (`faroleira.png`) foi retocada à mão no editor de pixel art da GameIDE | CC0 |
| Fonte pixel "Farol 5×7" | `assets/fonte.png`, `assets/fonte.txt` | Desenhada glifo a glifo em `tools/gera-fonte.mjs` | CC0 |
| Efeitos sonoros (18) | `assets/sons/*.sfx.json` → `*.wav` | Parâmetros do gerador de efeitos da GameIDE. WAV renderizado pelo sintetizador da IDE, pelo botão "Exportar" ou por `tools/gera-sons.mjs` | CC0 |
| Música "Mar Noturno" (45 s em loop) | `assets/musica/mar_noturno.wav` | Composta e sintetizada por `tools/gera-musica.mjs`: harpa, pad, baixo, flauta, sinos e mar | CC0 |
| Partículas | `assets/particulas/*.particles.json`, `assets/img/part_*.png` | Editor de partículas da GameIDE | CC0 |
| Shader de brilho | `assets/shaders/brilho.glsl` | Escrito no editor de shaders da GameIDE | CC0 |
| Níveis (30) | `niveis/*.tilemap.json` | Rascunho em `tools/niveis-dados.mjs`, ajustados no editor de tilemap da GameIDE | CC0 |
| Código | `main.lua`, `conf.lua`, `src/**` | Escrito para este jogo | CC0 |

O motor é o [LÖVE 11.5](https://love2d.org) (licença zlib). Ele não vai junto no `.love`.
