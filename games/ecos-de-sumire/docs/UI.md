# Ecos de Sumirê no celular

O Solar2D mantém um palco central de 480×270. A câmera e a ilustração do título cobrem a área visível. Só o fundo recebe o recorte de preenchimento. A interface central mantém a escala do palco.

| Proporção | Área lógica aproximada | Origem da tela | Centro da pausa | Centro do joystick |
|---|---|---|---|---|
| 16∶9 | 480×270 | 0, 0 | R − 20, T + 20 | L + 52, B − 52 |
| 19,5∶9 | 585×270 | −52,5, 0 | R − 20, T + 20 | L + 52, B − 52 |
| 21∶9 | 630×270 | −75, 0 | R − 20, T + 20 | L + 52, B − 52 |
| 4∶3 | 480×360 | 0, −45 | R − 20, T + 20 | L + 52, B − 52 |

L, T, R e B indicam os limites seguros após mais 6 px laterais, 4 no topo e 10 no rodapé. Em 2772×1280, 34 unidades equivalem a cerca de 161 px físicos. Golpe e conversa usam (R − 42, B − 44), esquiva usa (R − 98, B − 34) e item usa (R − 34, B − 102). Os três alvos são de 44×44. A pausa tem 40×40 e fundo opaco o suficiente para destacar as barras em cenários claros. A placa do HUD acompanha o número de corações e a largura do saldo. Com fragmentos, ela ocupa 146×40. Os comandos e o HUD saem de cena enquanto há um menu ou diálogo.

## Composição

- Títulos de 12 a 14 unidades, ações de 10 a 11, texto auxiliar de 9 a 10. A paleta combina papel, ouro e tinta escura. O cursor e o fundo lilás mostram a seleção. Texto dessaturado indica indisponibilidade.
- O menu inicial reserva 6 px em torno da lista de 110 px. A derrota reserva 148×68 para duas ações em um painel de 160×80, 12 px abaixo do quadro da personagem. A pausa usa um painel de 420×238 com 10 px de margem lateral interna. O bloco de estatísticas fica acima das duas últimas opções à direita.
- Mochila e missões usam listas de 200 px com até cinco entradas por página. A navegação ocupa uma linha própria. Voltar fica disponível à direita. As duas lojas usam a mesma paginação com coluna de descrição de 176 px. O preço é medido antes do nome. Só rótulos de uma linha usam reticências.
- Opções tem 336 px úteis e seis linhas. Os últimos 72 px de cada ajuste numérico são dois alvos de 36×34. As páginas do mapa e de controles reservam uma linha inferior para voltar.
- Diálogo de 92 px de altura com largura de até 504 px. O texto usa fonte nativa de 11 unidades. O motor mede a frase, quebra palavras extensas por caracteres inteiros e cria páginas de até 56 px de altura, mantendo o retrato e o nome. A última página dispara a conclusão do diálogo.

## Revisão

No Windows com Solar2D instalado, execute `pwsh -File tools/teste-ui.ps1 -Capturas` na pasta do jogo. O script usa uma cópia temporária e uma sessão Lua 5.1, informa a pasta das imagens e falha em caso de estouro de texto, alvo inadequado ou falha nas interações simuladas. As quatro áreas lógicas são injetadas no layout. As métricas da fonte são do runtime de desktop.

Os [comparativos](android/) com prefixo `local-` são do Corona Shell. Compare [mochila original](android/local-antes-mochila.png) e [mochila atual](android/local-depois-mochila.png), [fala extensa original](android/local-antes-longo.png) e [primeira página atual](android/local-depois-longo.png).

Na rodada 4, o Xiaomi de 2772×1280 rodou 21 estados com dados temporários no Solar2D e Lua 5.1. A quantidade de páginas de texto varia com a fonte nativa. As capturas das lojas [Kami](android/xiaomi-qa-kami.png) e [Brasa](android/xiaomi-qa-brasa.png) e da [fala extensa](android/xiaomi-qa-longo.png) usam esses dados. A partida normal foi aberta e navegada por toque.

| Tela no aparelho | Antes | Depois |
|---|---|---|
| Título | [Faixas bege](android/xiaomi-antes-titulo.png) | [Tela inteira](android/xiaomi-depois-titulo.png) |
| Vila | [Falha ao carregar o mapa](android/xiaomi-antes-falha.png) | [Vila Dobradura](android/xiaomi-depois-hud.png) |
| Diálogo | [Controles sob a fala](android/xiaomi-antes-dialogo.png) | [Retrato e fala](android/xiaomi-depois-dialogo.png) |
| Pausa | [HUD ao fundo](android/xiaomi-antes-pausa.png) | [Menu isolado](android/xiaomi-depois-pausa.png) |
| Derrota | [Personagem encoberta](android/xiaomi-qa-derrota.png) | [Personagem visível](android/xiaomi-ajuste-derrota.png) |

No Android, um caminho retornado pelo Solar2D pode apontar para uma imagem que não existe no APK. A seleção de tilesets confirma que o motor carregou a folha antes de aceitar a variante. A vila usa a variante disponível em `assets/tmp`.
