# Correio de Balão: momentos para os vídeos

Os momentos abaixo são reproduzíveis no preview da IDE (porta 5192, `gameide.shell.runCommand('repo.open','correio-de-balao')`) ou no APK. Para gravar sem as mãos, abra o REPL do depurador e rode `require("tools.piloto").ligar()`. O piloto mira cartas, sobrevoa caixas, solta o pacote calculando a queda e desvia de pássaros e raios. Para tirar o piloto, rode `.desligar()`. Num corte que não pode ter dano, rode `require("cenas.voo").estado().balao.ferir = function() return false, false end`.

| # | Momento | Como reproduzir | Captura |
|---|---|---|---|
| 1 | **Abertura no amanhecer**: o logotipo em fonte própria, o balão respirando com uma aquecida da chama a cada 4 s e cartas cruzando o céu em parallax | Abrir o jogo e deixar o título parado por 8 s | `01-titulo.png` |
| 2 | **A primeira decolagem**: a faixa "Rota 1-1 · Primeira Carta", depois "Segure para decolar". O dedo encosta, a chama acende, a fumaça sai do queimador e o balão sobe da vila | Campanha → Amanhecer → rota 1 e segurar a tela | `03-voo.png` |
| 3 | **"Na caixa!"**: o pacote cai com física, entra na fenda, a bandeira da caixa sobe e explodem confete e o texto dourado. Na terceira seguida aparece "Na caixa! x3" | Rota 1-1 ou 1-3, com o pacote solto pouco antes da caixa e o balão 50–70 px acima dela | `04-entrega.png`, `07-tempestade.png` |
| 4 | **Trocar de corrente**: o balão entra numa faixa de vento a favor (riscos e setas) e acelera, ou sobe numa corrente quente sem gastar combustível | Rota 2-3 (Feira no Céu), entre 600 e 1.400 px | `05-tarde.png` |
| 5 | **Raio no crepúsculo**: a nuvem pisca com brilho amarelo, ouve-se o estalo e cai o raio com clarão e tremor. O balão passa por baixo dele | Rota 3-5 (Farol Rosa) ou 3-4 (Primeiro Trovão), a partir de 900 px | `06-crepusculo.png` |
| 6 | **Tempestade noturna**: chuva na tela inteira, lua, estrelas piscando, corvos em ondas e uma entrega em combo debaixo d'água | Rota 4-2 (Corvos à Espreita), com o piloto e sem dano | `07-tempestade.png` |
| 7 | **Três estrelas**: o painel de resultado com as estrelas acendendo uma a uma ao som de sininhos e o balão pairando sobre a agência de chegada | Terminar a rota 1-3 entregando nas 3 caixas sem rasgos | `08-resultado.png` |
| 8 | **Infinito e troca de região**: o contador de metros grande, o céu atravessando do amanhecer para a tarde, o crepúsculo e a noite, com a música mudando junto | Infinito. Para ir direto, rode no REPL `require("cenas.voo").estado().balao.x = 4700` (crepúsculo) ou `7100` (tempestade) | `10-infinito.png` |

Planos de apoio: o mapa das regiões com estrelas (`02-mapa.png`), a loja de balões com o balão de retalhos em uso (`09-loja.png`), as ferramentas da IDE (`ide-*.jpg`) e a física em modo *hybrid* (tecla F2 no preview), que mostra o chão das ilhas e o sensor da fenda.

Para o vídeo, ajuste antes o perfil do jogador no REPL: `local P = require("lib.perfil").dados; P.selos = 1240; P.recorde = 2315`.
