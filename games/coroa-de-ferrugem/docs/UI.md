# Coroa de Ferrugem no celular

A área central é 320×180, com origem lógica fixa e centro (160,90). A escala é o menor dos fatores largura/320 e altura/180. O cenário, as camadas de parallax e os véus se estendem até os limites da janela. A amostragem usa PointClamp. A conversão de toques aplica a inversa da transformação de desenho.

| Proporção | Área lógica | Origem da tela | Centro de pausa | Altura do eixo horizontal |
|---|---|---|---|---|
| 16∶9 | 320×180 | 0, 0 | R − 18, T + 17 | B − 19 |
| 19,5∶9 | 390×180 | −35, 0 | R − 18, T + 17 | B − 19 |
| 21∶9 | 420×180 | −50, 0 | R − 18, T + 17 | B − 19 |
| 4∶3 | 320×240 | 0, −30 | R − 18, T + 17 | B − 19 |

L, T, R e B são os limites úteis. A base da margem inferior é 8 px. O Android consulta a faixa de gestos obrigatórios e os recortes de tela. Sem dados de recorte, as laterais recebem 16 px nas telas largas e 4 px nas demais. Em 2772×1280, 22 px virtuais equivalem a cerca de 156,4 px físicos.

## Medidas

- Direções horizontais em L + 19 e L + 57. Descer fica em L + 95. Pular e usar o martelo ficam em R − 20 e R − 59. Subir e interagir ficam 37 px acima em L + 38 e R − 38. O raio é 17 px, ou 14 px na pausa. Só a partida recebe as ações desses botões.
- Fonte de 5×7 com espaço para acentos, sombra e entrelinha de 11 px. O HUD mede os números antes de posicionar o próximo ícone. Os balões reservam 5 px em cada lado, quebram palavras compridas e paginam em blocos de três linhas acima dos controles.
- Título com save usa uma caixa de 138×52 com linhas de 126×22. A pausa usa caixa de 166×150, cinco linhas de 148×22 e intervalo de 2 px. Texto e toque usam o mesmo retângulo.
- O mapa de 288×156 reserva uma faixa para totais e a sala atual. Fim de fase usa 200×124. O encerramento usa 244×148 com nomes e valores em colunas separadas. As caixas reservam no mínimo 4 px internos. O jogo usa checkpoint e retorno à bandeira, sem tela independente de inventário ou de game over.

## Revisão

Execute `dotnet run -- --teste-ui` na pasta do jogo. Para gravar os quadros, passe uma pasta depois de `--teste-ui`. O teste usa render targets nas quatro resoluções, sem iniciar Novo jogo nem apagar o save. Valida as linhas da fonte contra os retângulos e verifica as áreas de toque.

Os [comparativos](android/) com prefixo `local-` vêm do MonoGame DesktopGL. Compare [a pausa original](android/local-antes-pausa.png) com [a atual](android/local-depois-pausa.png) e [o título original](android/local-antes-continuar.png) com [o atual](android/local-depois-continuar.png).

No Xiaomi de 2772×1280, a primeira versão desenhava a pausa em x ≈ 2148, mas o toque só funcionava em torno de x = 2390. No APK corrigido o toque em (2615,135), sobre o ícone, abriu a pausa. A fala e o HUD ficam ocultos enquanto o menu está em primeiro plano. Os ícones de ação têm borda dourada e o salto tem fundo vermelho. Para gerar os controles use `node games/coroa-de-ferrugem/tools/gerar-arte-tmp.mjs` na raiz do projeto.

| Tela no aparelho | Antes | Depois |
|---|---|---|
| Título | [Faixas](android/xiaomi-antes-titulo.png) | [Cenário ampliado](android/xiaomi-depois-titulo.png) |
| Partida | [Fala e direção sobrepostas](android/xiaomi-antes-hud.png) | [Fala separada](android/xiaomi-depois-dialogo.png) e [controles](android/xiaomi-depois-hud.png) |
| Pausa | [Deslocamento](android/xiaomi-antes-pausa.png) e [texto atrás do painel](android/xiaomi-antes-fala.png) | [Menu central](android/xiaomi-depois-pausa.png) |
| Mapa | [Painel deslocado](android/xiaomi-antes-mapa.png) | [Painel central](android/xiaomi-depois-mapa.png) |

O [balão longo](android/xiaomi-qa-longo.png), a [barra do chefe](android/xiaomi-qa-chefe.png) e o [encerramento](android/xiaomi-qa-final.png) foram renderizados no aparelho com dados temporários na primeira passagem da revisão, antes do último ajuste de contraste dos controles.
