# Assets de Guardiões do Moinho

Todos os assets são **originais**, feitos para este jogo e gerados por scripts em `tools/` (nenhum arquivo de terceiros, nenhum pacote baixado). Arte, efeitos sonoros, música, fonte e mapas estão sob **CC0 1.0** (domínio público): use, altere e redistribua sem pedir licença.

| Asset | Arquivos | Como foi feito |
|---|---|---|
| Sprites das torres (4 tipos × 3 níveis × 3 quadros) | `assets/torres.png` + `.atlas.json` + `.anim.json` | `tools/gerar-arte.mjs` (primitivas + contorno automático). Retocado depois no **editor de pixel art da IDE** (brilho nos sinos do nível 2); por isso o gerador não sobrescreve mais esse PNG (lista `RETOCADAS`; `--tudo` força). |
| Pragas mecânicas (6 tipos) e chefes (3) | `assets/inimigos.png`, `assets/chefes.png` | `tools/gerar-arte.mjs`; cada linha tem 4 quadros de andar e 1 silhueta branca para o piscar de dano |
| Projéteis e efeitos | `assets/projeteis.png`, `assets/efeitos.png`, `assets/efeitos-p.png` | `tools/gerar-arte.mjs` |
| Tilesets por estação (caminho com 16 máscaras, lotes, trigal, decoração) | `assets/tiles-primavera.png`, `tiles-outono.png`, `tiles-inverno.png` | `tools/gerar-arte.mjs` |
| Céus panorâmicos (repetem na horizontal) | `assets/ceu-*.png` | `tools/gerar-arte.mjs`, faixas pontilhadas sem gradiente |
| Decoração (moinho com pás em 8 rotações, celeiro, casa, árvores, fardo, poço) | `assets/decor.png` + `.atlas.json` | `tools/gerar-arte.mjs` (as pás são desenhadas em 2× e reduzidas) |
| Interface (painéis 9 fatias, botões, ícones 12×12, estrelas) | `assets/ui.png` | `tools/gerar-arte.mjs` |
| Fonte de pixel 5×7 com acentos do português | `assets/fonte.png`, `assets/fonte-contorno.png` | glifos desenhados à mão como dados em `tools/gerar-arte.mjs`; o contorno vem pré-desenhado |
| Logo | `assets/logo.png` | mesma fonte, em escala 4 e 3, com sombra e ramos de trigo |
| Texturas de partículas | `assets/fx/*.png` | `tools/gerar-arte.mjs` |
| Emissores de partículas (palha, faíscas, engrenagens, abóbora, brilho, vento, pétalas, folhas, neve) | `assets/fx/*.particles.json` | semeados por `tools/gerar-particulas.mjs` e ajustados no **editor de partículas da IDE** |
| 24 efeitos sonoros | `assets/sfx/*.sfx.json` + `.wav` | parâmetros do **gerador de efeitos da IDE** (`src/tools/audio/dsp.ts`), renderizados por `tools/gerar-sfx.mjs` com ruído de semente fixa; o sino foi ajustado e exportado no próprio editor |
| Música (2 faixas em laço) | `assets/musica/titulo.wav` (valsa 3/4, Sol maior, 28,8 s), `assets/musica/campo.wav` (marcha 4/4, Ré maior, 30 s) | composições originais escritas como dados e sintetizadas em chiptune por `tools/gerar-musica.mjs` |
| Mapas | `maps/*.tilemap.json` | semeados por `tools/gerar-mapas.mjs` e editados no **editor de tilemap** e no **editor de cena** da IDE |
| Ícone Android | `Android/Resources/Drawable/Icon.png`, `docs/icone-192.png` | `tools/gerar-arte.mjs` |

## Paleta

Contorno marrom-escuro `#2B1D14` (nunca preto puro), palha `#F4D58D`/`#D9A84E`, madeira `#9A6634`/`#6E4422`, trigo `#F0BF4C`/`#D39A30`, céu `#8FD0F8`→`#E8F7F6`, aço das pragas `#C3CED8`/`#8494A3`, ferrugem `#C8683A`, olho `#FF5040`, ouro `#FFD75E`. Outono e inverno trocam relva, trigo, terra e água por variações da mesma família (ver `EST` em `tools/gerar-arte.mjs`).

## Regenerar

```
node games/guardioes-do-moinho/tools/gerar-arte.mjs          # arte (preserva torres.png retocado)
node games/guardioes-do-moinho/tools/gerar-sfx.mjs           # re-renderiza os .wav a partir dos .sfx.json
node games/guardioes-do-moinho/tools/gerar-musica.mjs        # música
node games/guardioes-do-moinho/tools/gerar-particulas.mjs    # só cria emissores que não existem
node games/guardioes-do-moinho/tools/gerar-mapas.mjs         # só cria mapas que não existem (--force sobrescreve as edições da IDE)
```
