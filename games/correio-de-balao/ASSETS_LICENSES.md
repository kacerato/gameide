# Licenças dos recursos: Correio de Balão

Todos os recursos deste jogo são originais, feitos para ele, e estão em domínio público pela **CC0 1.0** (https://creativecommons.org/publicdomain/zero/1.0/). Nada foi baixado de terceiros e não há fontes, sons ou imagens de outras obras.

| Recurso | Arquivos | Como foi feito | Licença |
|---|---|---|---|
| Pixel art: balão em 7 padrões, chama, carteiro, cartas, selos, caixa de correio, ilhas, vilas, pássaros, nuvem de tempestade, raio, astros | `assets/balao.*`, `assets/objetos.*` | Gerada por `tools/gerar-arte.mjs` (formas e paleta próprias, sem referências externas) | CC0 1.0 |
| Ícones de interface | `assets/ui.*` | Gerados por `tools/gerar-arte.mjs` e retocados à mão no editor de pixel art da IDE | CC0 1.0 |
| Fundos das 4 regiões (céu, serra, nuvens médias, mar de nuvens, fiapos) | `assets/fundo/*.png` | Gerados por `tools/gerar-arte.mjs` | CC0 1.0 |
| Texturas de partículas | `assets/fx/*.png` | Geradas por `tools/gerar-arte.mjs` | CC0 1.0 |
| Partículas (fumaça, chuva, faíscas, penas, confete) | `fx/*.particles.json`, `fx/*_emitter.json` | Editor de partículas da IDE (exportação para `display.newEmitter`) | CC0 1.0 |
| Fonte bitmap "Carimbo 7" (com acentos do português) | `assets/fonte.png`, `assets/fonte_contorno.png`, `assets/fonte.lua` | Desenhada glifo a glifo em `tools/fonte.mjs` | CC0 1.0 |
| Efeitos sonoros (25) | `assets/sons/*.wav` (fontes em `assets/sons/sfx/*.sfx.json`) | Gerador de efeitos da IDE (`src/tools/audio/dsp.ts`), parâmetros em `tools/gerar-sfx.mjs` e ajustes no editor | CC0 1.0 |
| Músicas (tema, voo, tempestade) | `assets/sons/musica_*.wav` | Compostas e sintetizadas em `tools/gerar-musica.mjs` (melodias e harmonias originais) | CC0 1.0 |
| Rotas da campanha (20) | `rotas/*.scene.json` | Rascunho em `tools/gerar-rotas.mjs`, ajustes no editor de cena da IDE | CC0 1.0 |
| Ícones do app | `Icon-*.png` | `tools/gerar-icones.mjs` a partir do balão | CC0 1.0 |
| Capturas | `docs/*.png`, `docs/*.jpg` | Preview da IDE e telas da própria IDE | CC0 1.0 |

O loader `lib/gameide_scene.lua` foi instalado pelo editor de cena da GameIDE ("Ler no jogo").
