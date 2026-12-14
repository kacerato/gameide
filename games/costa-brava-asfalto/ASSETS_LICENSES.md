# Costa Brava • Asfalto Quente

A dupla precisa impedir que a Vértice derrube o Cine Coral. Leve Iara e Davi do centro de Porto Coral ao arquivo da marina, recupere o rolo de filme, despiste os carros que seguem a dupla e volte para a última sessão. Depois dos créditos do cinema, procure os cinco postais pela cidade.

## Como jogar

| Ação | Toque | Teclado |
| --- | --- | --- |
| Caminhar ou dirigir | Arraste no direcional ou no cenário | WASD ou setas |
| Entrar, sair, abrir ou exibir | Botão amarelo de contexto | E |
| Trocar entre Iara e Davi | Retrato no alto | Q |
| Correr, usar o turbo de Iara ou ativar a isca de Davi | Botão ao lado da ação principal | Espaço |
| Mapa da cidade | Radar | M |
| Pausa | Botão de pausa | P ou Esc |

Iara consegue acelerar qualquer carro. Davi conhece o arquivo e pode enganar os perseguidores com uma isca. Quando a barra turquesa de distância estiver cheia, o alvo volta para o cinema. A ação de abrir o arquivo e a de exibir o filme exigem sair do carro.

Ajuste `ajuste.lua` para testar outras velocidades, a duração do turbo, as condições de fuga e o volume da trilha. Na aba Assets, abra `dupla.anim.json` para inspecionar os oito clipes de movimento. A folha `frota.png` reúne oito modelos, incluindo os carros da Vértice.

## Arte e som

Os desenhos, os retratos, o alfabeto, a cidade, os mapas, a música e os efeitos sonoros são originais desta produção e estão disponíveis sob [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/deed.pt-br). Atribuição opcional a Estúdio Aurora.

O comando `python -B tools/gerar.py` usa Python 3, Pillow e NumPy para reescrever `assets/` e `muros.lua`. Salve suas edições manuais antes de rodar o gerador.

Para reproduzir o teste da missão com comandos reais, execute `love . --teste` com LÖVE 11.5 na pasta do projeto. O teste usa passo fixo, captura imagens na pasta de dados de LÖVE e encerra quando a dupla termina o passeio na orla.