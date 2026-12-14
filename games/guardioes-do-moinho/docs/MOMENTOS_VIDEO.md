# Guardiões do Moinho: momentos para os vídeos

Oito cenas curtas, prontas para o trailer e para a apresentação da IDE. Cada uma diz o que mostrar, quanto dura e como chegar lá rápido.

**Atalhos.** No preview web da IDE, use o REPL (**Depurar › Console**), que roda no contexto do `Game1`: `Jogar("outono")`, `P.Farinha = 900`, `P.Construir(tipo, coluna, linha)` (tipos 0 arqueiro, 1 catapulta, 2 sino, 3 moinho), `P.PularPara(10)`, `P.Velocidade = 2`. No MonoGame nativo, `dotnet run -- --janela 1920x1080 --teste tools/roteiro-capturas.txt --prints docs` passa por todas as cenas e grava as capturas de `docs/`.

Para gravar sem interface de teste, esconda a barra de métricas do preview e não deixe o console aberto.

## 1. Título: o moinho gira e as pragas desfilam (5 s)
Abra o jogo. As pás do moinho grande giram, as pétalas caem e as pragas mecânicas atravessam o trigal no rodapé. O logo balança devagar. Bom para abrir o vídeo ou como fundo de narração.
Captura: `01-titulo.png`.

## 2. Arrastar um espantalho até o lote (6 s)
Na primavera, **arraste** o Arqueiro de Palha do painel da direita até um lote. Os lotes livres piscam em verde, o alcance aparece em volta do dedo e, ao soltar, a torre cai com um "pop" de palha e poeira.
REPL: `Jogar("primavera")`. Arraste do botão 1 até o lote ao sul da bifurcação, um dos três pintados no editor de tilemap.

## 3. O menu de construir sobre o lote (4 s)
Toque num lote: quatro botões aparecem acima dele com as torres e o preço em farinha. O lote fica marcado com cantoneiras. As setas mostram as duas rotas da onda seguinte.
Captura: `03-primavera-construir.png`.

## 4. Catapulta de abóbora no meio do grupo (5 s)
A abóbora sobe em arco, a sombra cresce no chão e, ao cair, explode em polpa laranja, faz a tela tremer e solta números de dano. Os tatus blindados levam pouco dano das flechas (números cinza) e muito da abóbora.
REPL: `Jogar("primavera")`, `P.Farinha = 900`, `P.Construir(1, 10, 5)`, `P.Construir(1, 12, 10)`, `P.PularPara(5)`.

## 5. Sino e moinho trabalhando juntos (6 s)
O sino badala, um anel dourado se espalha e as pragas ficam tontas, com estrelinhas girando. Logo depois, a rajada do Moinho Soprador empurra a fila de volta pelo caminho e deixa todos azulados e lentos.
REPL: `P.Construir(2, 12, 10)`, `P.Construir(3, 15, 5)` e uma onda com grilos (`P.PularPara(3)`).

## 6. A Colheitadeira Sem Dono chega (6 s)
Na última onda do outono, a faixa "ÚLTIMA ONDA! / UM CHEFE SE APROXIMA" cruza o campo. Quando a colheitadeira entra pela estrada do norte, aparecem o nome e a barra de vida no alto e a tela treme. Ao cair, ela explode em abóboras e faíscas, a tela pisca e aparece "CHEFE DERROTADO!".
Capturas: `06-outono-chefe.png`, `07-outono-batalha.png`. REPL: `Jogar("outono")`, `P.Farinha = 1400`, monte a defesa, `P.Velocidade = 2`, `P.PularPara(10)`.

## 7. Inverno: neve, libélulas e lagartas que se dividem (6 s)
A neve cai em todo o campo. As libélulas cortam o mapa em linha reta, com a sombra no chão, e só arqueiros, sinos e moinhos as alcançam. Cada lagarta de engrenagens derrotada solta duas engrenagens menores que continuam correndo.
Captura: `08-inverno-neve.png`. REPL: `Jogar("inverno")`, `P.Farinha = 1500`, monte a defesa, `P.PularPara(6)`.

## 8. Vitória com três estrelas (5 s)
"CELEIRO SALVO!": as estrelas entram uma a uma, com som e brilho, e aparece "NENHUM GRÃO PERDIDO!". O botão PRÓXIMO leva ao campo seguinte, que agora está liberado no mapa.
Captura: `09-vitoria.png`. No nativo, `dotnet run -- --janela 1920x1080 --teste tools/roteiro-vitoria.txt --prints docs` monta uma defesa no nível 3 e joga a última onda da primavera até a vitória. No REPL: `Jogar("primavera")`, `P.Farinha = 9000`, construa e melhore, `P.PularPara(10)`.

## Bônus: a IDE em ação
- **Tilemap com as propriedades do jogo** (`11-ide-tilemap-propriedades.jpg`): selecione um tile de lote e mostre os chips **Construível**, **Caminho** e **Bloqueado**. Depois pinte um lote e veja-o no jogo após recarregar.
- **Objetos do mapa no editor de cena** (`12-ide-cena-objetos.jpg`): spawns, pontos de rota A/B e decoração. Mova a pilha de abóboras pelo inspetor.
- **Código e jogo lado a lado** (`10-ide-codigo-e-jogo.jpg`): `Torre.cs` à esquerda e a onda do outono rodando no preview à direita.
- **Depurador** (`14-ide-depurador.jpg`): pause, observe `P.Farinha`, rode `string.Join(" | ", P.Torres.Select(...))` no REPL e mude a farinha ao vivo.
- **Pixel art e profiler** (`13-ide-pixel-art.jpg`, `15-ide-profiler.jpg`): a folha das torres retocada no editor e o profiler com FPS, tempo de update/draw e draw calls de uma onda do inverno.
