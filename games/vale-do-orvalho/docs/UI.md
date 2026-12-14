# Vale do Orvalho no celular

O cenário acompanha a janela. A câmera mantém o centro da área jogável e revela mais mundo nos lados ou na vertical. Nos interiores menores que a janela, o padrão escuro marca o fim da sala. O jogo preserva os pixels da arte por vizinho mais próximo.

| Proporção | Janela virtual | Origem dos menus | Centro da barra rápida | Centro de uso |
|---|---|---|---|---|
| 16∶9 | 320×180 | 0, 0 | 160, 164 − B | R − 24, 122 |
| 19,5∶9 | 390×180 | 35, 0 | 195, 164 − B | R − 24, 122 |
| 21∶9 | 420×180 | 50, 0 | 210, 164 − B | R − 24, 122 |
| 4∶3 | 320×240 | 0, 30 | 160, 224 − B | R − 24, 182 |

2772×1280 corresponde a aproximadamente 19,5∶9. O layout de 21∶9 também é testado. L e R são os limites úteis, incluindo a área segura do sistema e 4 px laterais no celular. B é a margem inferior, no mínimo 6 px no celular. A origem horizontal do menu se ajusta ao recorte.

## Medidas

- Fonte pixel de 10 px. Uma célula de 22 px corresponde a 156,4 px físicos na tela de referência. O retângulo desenhado é também o alvo de toque. O joystick começa em L + 36, H − 67. A mochila e a pausa ficam em R − 17 com centros verticais 64 e 90. O contexto usa a largura medida da ação com 16 px de folga. A barra tem dez células sem interseções.
- Painel principal de 308×172 na posição local (6,4). Abas e X têm 22 px de altura em y = 9. O X ocupa (286,9) com 6 px até a borda direita. A grade de 36 itens ocupa 132×132 em (14,35). Cada ícone tem 16×16 com 3 px de margem. O contador tem fundo escuro próprio.
- Mochila e envio usam ficha de 157×134 em (151,34). Na mochila há 140 px para a instrução em duas linhas a partir de (159,142). A venda separa o nome do item, o retrato e o valor. A compra tem quatro linhas por página e uma coluna de 94 px. A bancada reserva 140 px para a lista e 148 para a receita. Os controles de página medem 28×22.
- Amigos usa duas colunas de 146 px. A ficha de 260×134 mantém o retorno no topo, acima dos presentes. O mapa tem 296×132. A confirmação reserva 180 px de texto em uma caixa de 200 px. A pausa tem cinco botões de 96×22. Opções tem cinco linhas com setas de 22×22. Os três espaços de save usam linhas de 200×26 e uma segunda linha para o saldo.
- O diálogo comporta três linhas de 210 px com retrato ou quatro de 262 px sem retrato. Palavras longas quebram em caracteres UTF-8 inteiros. Identificadores curtos e nomes em linhas únicas usam reticências. O resumo do dia reserva a coluna do preço antes de medir o item. A pesca fica acima da barra rápida. Os avisos de espera e fisgada têm 22 px de altura e ficam 46 px abaixo do topo seguro, longe da linha da vara.

## Revisão

Execute `lovec . --teste-ui` na pasta do jogo. `lovec . --capturas-ui` também grava os canvases em `ui/` na pasta de dados do LÖVE. O teste usa dados em memória, valores grandes, nomes extensos, a fonte do jogo e toque sintético no X. As medidas de recorte no teste são simuladas.

Em [android](android/), arquivos numerados são da sessão de teste do Xiaomi. [Antes de Dormir](android/00-antes-titulo.png), [depois de Dormir](android/14-botao-dormir.png) e [mochila no aparelho](android/18-mochila.png) correspondem a builds da sessão. Os pares com prefixo `local-` são reproduções no LÖVE do PC. Compare [a mochila original](android/local-antes-mochila.png) com [a corrigida](android/local-depois-mochila.png) e [a venda original](android/local-antes-vender.png) com [a corrigida](android/local-depois-vender.png). As capturas numeradas podem anteceder as alterações mais recentes.

Recortes em 4× por vizinho mais próximo mostram [o contexto cortado](android/xiaomi-antes-dormir-4x.png) e [o texto completo](android/xiaomi-depois-dormir-4x.png). Na [venda da última unidade no aparelho](android/48-loja-vendeu.png) havia duas ações iguais. A [venda corrigida](android/xiaomi-depois-venda.png) deixa apenas uma.

Na rodada 4, o Xiaomi de 2772×1280 passou por 125 estados com o layout real do LÖVE e dados temporários, incluindo [diálogo](android/xiaomi-dialogo.png), [fim do dia](android/xiaomi-fim.png) e [contexto Dormir](android/xiaomi-dormir.png). O teste não grava os espaços mostrados. A [mochila da partida](android/xiaomi-depois-mochila.png) foi aberta e fechada por toque no APK normal. Veja o [X ampliado](android/xiaomi-fechar-4x.png).

A fisgada mudou de [uma exclamação sobre a linha](android/xiaomi-antes-pesca.png) para [um aviso de toque](android/xiaomi-depois-pesca.png). Compare os materiais em falta [antes](android/xiaomi-antes-fabricar.png) e [depois do ajuste de contraste](android/xiaomi-depois-fabricar.png), e o contador de envio [antes](android/xiaomi-antes-envio.png) e [depois](android/xiaomi-depois-envio.png).
