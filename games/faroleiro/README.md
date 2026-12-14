# Faroleiro

Puzzle de luz para LÖVE 11.5 (LuaJIT), feito dentro da GameIDE.

Uma faroleira devolve a luz a um arquipélago apagado. O jogador gira espelhos, leva jangadas até as argolas, divide a luz com prismas, tinge feixes com vitrais e acende cristais que só aceitam a cor certa. Na terceira ilha, a maré passa a mudar o tabuleiro.

![Título](docs/capturas/01-titulo.png)

| | |
|---|---|
| ![Prisma](docs/capturas/06-prisma-aceso.png) | ![Mistura](docs/capturas/07-mistura-amarelo.png) |
| ![Maré alta](docs/capturas/08-mare-alta-boias.png) | ![Mapa](docs/capturas/02-mapa-ilha1.png) |

## Como jogar

- **Toque** (ou clique) numa peça com base de pedra para girá-la 90°.
- **Arraste** uma jangada até uma argola dourada livre.
- **Toque o sino** para trocar a maré.
- Acenda todas as lanternas e cristais ao mesmo tempo. Uma lanterna aceita luz de qualquer cor. Um cristal só acende com a cor exata dele. Os pontinhos sob cada cristal mostram as cores pedidas.
- As estrelas dependem dos movimentos: até a meta são 3 estrelas, com uma pequena folga são 2, e acima disso 1. Desfazer não conta como movimento.

| Ação | Toque / mouse | Teclado |
|---|---|---|
| Girar / tocar o sino | toque na peça | setas movem o cursor, Espaço ou Enter |
| Mover jangada | arrastar | X ou Shift pega, setas, Espaço solta |
| Desfazer | botão ↶ | Z ou Backspace |
| Reiniciar | botão ⟳ | R |
| Dica (1º toque: texto, 2º: próximo passo) | botão lâmpada | H |
| Pausa / voltar | botão ‖ ou voltar do Android | Esc ou P |
| Tela cheia | Opções | F11 ou Alt+Enter |

## As 3 ilhas (30 níveis)

Cada nível apresenta no máximo uma ideia nova. A lista completa, com as metas e as mecânicas, está em [docs/NIVEIS.md](docs/NIVEIS.md).

1. **Ilha do Farol Velho** (1-01 a 1-10): espelhos, rochas, jangadas, vidro partido (divisor) e farol giratório.
2. **Recife de Cristal** (2-01 a 2-10): vitrais coloridos, prisma (o vermelho dobra à esquerda, o verde segue reto e o azul dobra à direita), mistura aditiva e luz branca recomposta.
3. **Ilha das Marés** (3-01 a 3-10): sino, recifes que barram a luz na maré baixa, espelhos de pedra que só aparecem na maré baixa, boias da maré alta e maré automática a cada N movimentos.

O solucionador (`src/game/solucionador.lua`, busca em largura) confere a meta de cada nível nos testes. O jogo também usa esse solucionador na dica de "próximo passo".

## Rodar

- **Na IDE**: `gameide.shell.runCommand('repo.open','faroleiro')` (porta `gameide-game-faroleiro`, 5191) e depois **Executar**.
- **LÖVE nativo**: `C:\Users\donod\tools\love-11.5-win64\love.exe games/faroleiro`
- Atalhos de gravação: `love . --nivel=2-05` começa direto num nível e `love . --liberar` abre todos os níveis no mapa sem alterar o save.
- **Build**: painel Build → Arquivo .love → Gerar build → No projeto (`builds/Faroleiro.love`). As exclusões ficam em `gameide.json`.

## Testes (`lovec.exe .` na pasta do jogo)

| Comando | O que confere |
|---|---|
| `--teste` | 20 regras da luz e do tabuleiro, além dos 30 níveis: cada um tem solução, a meta é o mínimo e nenhum começa resolvido. A última execução teve 50 ok e 0 falhas |
| `--teste-ui` | Todas as telas em 11 resoluções (16:9 a 21:9, 4:3 e celular com recorte e barra de gestos). Confere texto dentro das caixas, botões dentro da área segura, tabuleiro sem invadir os painéis e se a vitória aparece. Foram 869 telas e 0 falhas |
| `--capturas` | Grava as capturas de `docs/capturas/` (1920×1080, pixels ampliados sem suavizar) |

## Estrutura

```
main.lua, conf.lua          entrada e janela (paisagem, tela cheia no celular)
src/app.lua                 cenas, toque/mouse/teclado, transição "maré", modais
src/core/                   tela virtual (320–420 × 180), assets, áudio, save
src/game/                   luz.lua (regras), tabuleiro.lua (lances, desfazer, estrelas),
                            solucionador.lua (busca em largura), niveis.lua (lê os .tilemap.json)
src/gfx/                    vista do tabuleiro, feixes + shader de brilho, partículas, cenário noturno
src/cenas/                  título, mapa das ilhas, jogo, final
src/ui/                     painéis 9-slice, botões, textos medidos, pausa/opções/confirmação
src/dev/                    testes e capturas (fora do .love)
niveis/                     30 níveis no formato do editor de tilemap da IDE
assets/                     img (atlas), sons (.sfx.json + .wav), música, partículas, shader, fonte
tools/                      geradores de arte, fonte, níveis, sons e música (Node)
```

Arte, música, sons, fonte e código são originais e estão em domínio público (CC0). Veja [ASSETS_LICENSES.md](ASSETS_LICENSES.md). Os atritos da IDE encontrados durante o desenvolvimento estão em [FRICTION.md](FRICTION.md). O roteiro para o vídeo está em [docs/MOMENTOS_VIDEO.md](docs/MOMENTOS_VIDEO.md).
