# Faroleiro: momentos para o vídeo

Oito cenas curtas, de 4 a 12 s cada, na ordem do jogo. As coordenadas são **(coluna, linha)** do tabuleiro, contadas a partir de 1 no canto superior esquerdo.

Para gravar:

- `love . --nivel=<id>` abre direto no nível; `love . --liberar` abre todos os níveis no mapa sem alterar o save.
- Na IDE, para pular para um nível com o jogo rodando no preview, use `App.trocar('jogo', {id='2-05'}, true)` no console Lua.
- Grave em 1920×1080 (16:9) ou 2560×1080 (21:9). O jogo amplia sem suavizar.
- Esconda o FPS: Opções → Mostrar FPS: Não.

## 1. O farol acorda (título), cerca de 8 s

- **Onde:** tela de título.
- **O que fazer:** nada, por 6 s. Depois toque em **Jogar**.
- **Por que funciona:** o feixe do farol gira no céu e cresce num clarão quando aponta para a câmera. Há reflexo da lua, estrelas cintilando, vaga-lumes e a transição de "maré" (uma onda escura com espuma cobre a tela).

## 2. Primeira luz, cerca de 6 s

- **Nível:** 1-01 "Primeira Luz".
- **O que fazer:** espere a mão do tutorial tocar duas vezes e toque no espelho em (6,3).
- **Por que funciona:** o espelho gira, o feixe se redesenha da curva até a lanterna e ela acende com faíscas e som de lampião. O painel de vitória entra com três estrelas.

## 3. Arrastar a jangada, cerca de 8 s

- **Nível:** 1-10 "O Farol Velho".
- **O que fazer:** toque no farol em (2,2) (gira para o sul) e no espelho em (6,2). Arraste devagar o vidro partido da jangada em (10,2) até a argola (6,6). Por fim, toque no vidro partido de pedra em (2,6).
- **Por que funciona:** durante o arrasto, as argolas livres pulsam e a jangada flutua com sombra. Ao soltar, a água respinga e o feixe se divide em três caminhos. As três lanternas acendem uma depois da outra, cada uma num tom mais agudo.

## 4. O prisma abre a luz, cerca de 6 s

- **Nível:** 2-03 "O Prisma".
- **O que fazer:** toque nos espelhos em (6,2) e (6,6).
- **Por que funciona:** um feixe branco entra no prisma e sai em vermelho, verde e azul, cada cor para o cristal dela. O brilho do shader fica forte no escuro. Vale um *close* nos cristais acendendo.

## 5. Vermelho + verde = amarelo, cerca de 8 s

- **Nível:** 2-05 "Mistura".
- **O que fazer:** toque em (5,2) e mostre o cristal amarelo em (9,2) recebendo só vermelho: ele ganha um reflexo rosado, mas continua apagado. Depois toque em (9,4) para o verde chegar por baixo e o cristal acender. Termine com (5,6).
- **Por que funciona:** mostra a regra da mistura aditiva sem precisar de texto.

## 6. A maré sobe, cerca de 10 s

- **Nível:** 3-03 "Boias".
- **O que fazer:** toque o sino em (3,7). A maré sobe com respingos, o recife (10,6) afunda e a boia (5,4) emerge. Depois gire a boia (5,4) e o espelho (7,6).
- **Por que funciona:** o tabuleiro muda de estado diante da câmera. O ícone da maré passa para "Alta" e as peças submersas ficam translúcidas, com ondulação.

## 7. Luz branca outra vez, cerca de 12 s

- **Nível:** 2-08 "Branco Outra Vez".
- **O que fazer:** toque, nesta ordem, em (5,2), (9,2), (5,6) e (9,6).
- **Por que funciona:** os três feixes coloridos formam um quadrado e voltam a se juntar no cristal branco em (9,4). Depois vêm o amanhecer (a cena clareia), as faíscas de festa, o painel "Luz devolvida!" e as estrelas surgindo com som.

## 8. A grande maré e o fim, cerca de 12 s

- **Nível:** 3-10 "A Grande Maré". Para cortar direto ao clímax, use `--nivel=3-10`.
- **O que fazer:** toque no farol em (2,5) até ele apontar para o leste, na direção do prisma. Gire (4,2), (9,5) e (4,8). Arraste o vitral vermelho da jangada (2,9) até a argola (11,8). Toque o sino em (6,9) por último: a maré baixa, o prisma emerge e tudo acende de uma vez.
- **Depois:** Seguir → **Fim**. Os créditos sobem sobre o mar com fogos de luz.
- **Extra (mapa):** ao concluir 1-10 ou 2-10, o mapa desliza até a ilha seguinte com o aviso "Nova ilha: …".

## Sugestões de corte

- Para os *shorts*, use os momentos 2, 5 e 6. São gestos simples com resultado imediato.
- Para o trailer, use 1 → 3 → 4 → 6 → 7 → 8, com a música "Mar Noturno" (45 s, em loop).
