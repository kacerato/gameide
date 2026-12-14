# Tutorial: Criando um jogo do zero na GameIDE

> Formato: cada `## id` é uma fala da narração; o id liga a fala a um trecho da edição (tools/videos/tutorial.mjs).
> Voz: pt-BR-ThalitaMultilingualNeural, ritmo +4%. Texto escrito para ser falado, sem jargão desnecessário.

## t-abre
Hoje a gente vai criar um jogo inteiro, do zero, sem sair do celular. Nada de computador: só a GameIDE e um pouco de imaginação. E no final, o jogo vira um aplicativo de verdade, pronto para instalar.

## t-ideia
O jogo se chama Chuva de Estrelas. O Broto, nosso robozinho, fica lá embaixo, e as estrelas caem do céu. Você arrasta o dedo para levar o Broto até elas, e cada estrela pega vale um ponto. É simples, mas tem tudo o que um jogo precisa: arte, código, efeitos, som e um placar.

## t-cap1
Primeiro passo: criar o projeto.

## t-novo-1
Na primeira vez que você abre o app, a GameIDE pergunta qual motor você quer usar. Eu vou de LÖVE, que é leve, usa a linguagem Lua e recarrega o jogo ao vivo enquanto você edita.

## t-novo-2
Em seguida ela mostra rapidinho onde ficam as coisas e já me leva para os modelos. Existem modelos prontos de plataforma, de física e até de shader, mas hoje eu quero começar do zero, então escolho o projeto vazio, que traz só o essencial.

## t-novo-3
Dou um nome: Chuva de Estrelas. Como é um jogo para jogar com o celular em pé, mudo a orientação para retrato e coloco a resolução em trezentos e sessenta por seiscentos e quarenta. Toco em Criar, e pronto: o editor abre com o arquivo principal do jogo, o main.lua.

## t-cap2
Agora, a arte.

## t-pixel-1
Antes do código, eu gosto de desenhar os personagens. Na aba Assets, toco em Novo e escolho pixel art de dezesseis por dezesseis. Dou o nome de broto, dentro da pasta assets.

## t-pixel-2
Escolho o verde-água na paleta e vou pintando linha por linha, arrastando o dedo, como num caderno quadriculado. Depois vem o visor escuro do rosto, as folhinhas âmbar no alto da cabeça e um verde mais escuro para as sombras dos pés. Errou um pixel? É só desfazer, ou passar a borracha.

## t-pixel-3
Ficou a cara dele! Agora, em Mais ações, exporto como PNG. O arquivo ponto pixel guarda as camadas e os quadros para eu continuar editando; o PNG é a imagem que o jogo vai carregar.

## t-pixel-4
Agora a estrela. Mesmo caminho: um novo pixel art de dezesseis por dezesseis. Pinto o miolo em amarelo, faço o contorno em laranja e coloco um brilho clarinho no centro, que dá aquele ar de cintilar.

## t-pixel-5
Exporto também. Os dois desenhos já estão na pasta assets, prontos para entrar no código.

## t-cap3
Hora do código.

## t-cod-1
Volto para o main.lua e apago o exemplo. Vamos escrever do nosso jeito, linha por linha.

## t-cod-2
Começo declarando as variáveis: as duas imagens e a posição do Broto, no meio da tela e perto do chão. Repare que, enquanto eu digito, o autocompletar já sugere as funções do LÖVE com o nome certinho, os parâmetros e uma explicação curta. Um toque, e a sugestão entra no código.

## t-cod-3
Um jogo em LÖVE gira em torno de três funções. O love.load roda uma vez, no começo: é onde eu carrego os dois PNGs, com o filtro nearest para o pixel art continuar nítido quando for ampliado. O love.update roda a cada quadro: se o dedo estiver na tela, o Broto desliza suavemente até ele. Esse dt é o tempo desde o último quadro, e é ele que deixa o movimento igual em qualquer celular. E o love.draw desenha tudo: limpo a tela com um azul de noite e desenho o Broto quatro vezes maior.

## t-cod-4
E se eu esquecer o que uma função faz? É só segurar o dedo em cima dela. A documentação aparece ali mesmo, em português, com a assinatura completa e a descrição de cada parâmetro.

## t-cap4
Vamos jogar!

## t-jogo-1
Toco em Executar. O jogo roda aqui dentro da própria IDE, e o Broto já segue o meu dedo de um lado para o outro. Funciona! Paro o jogo e volto para o código.

## t-jogo-2
Agora as estrelas. Crio uma lista vazia para guardar as estrelas, um contador de pontos e um relógio. No update, o relógio soma o tempo e, a cada sete décimos de segundo, nasce uma estrela numa posição aleatória no alto da tela, com a sua própria velocidade. Depois eu percorro a lista de trás para frente, que é o jeito seguro de remover itens dela: cada estrela desce um pouco; se encostar no Broto, sai da lista e vale um ponto; e se passar do chão, também sai.

## t-jogo-3
No love.load crio uma fonte maior para o placar, e no draw desenho cada estrela da lista e o texto com os pontos no canto da tela.

## t-jogo-4
Executo de novo, e olha só: as estrelas caindo, e o placar subindo a cada uma que o Broto pega. Já é um jogo!

## t-jogo-5
E aqui está o meu truque favorito. Com o jogo rodando, troco o intervalo de sete décimos para três décimos. Não precisei reiniciar nada: a recarga ao vivo aplicou a mudança na hora, e o jogo continua de onde estava. Agora sim, é uma chuva de estrelas de verdade!

## t-cap5
Um brilho para cada estrela.

## t-part-1
Quero que cada estrela pega solte faíscas. Na aba Assets, crio um efeito de partículas, que eu chamo de brilho, e começo pela predefinição Faíscas.

## t-part-2
Aqui dá para ajustar tudo: as cores ao longo da vida da partícula, o tamanho, a velocidade e a gravidade, sempre vendo o resultado ao vivo. Como as faíscas só devem aparecer quando o Broto pega uma estrela, eu zero a taxa de emissão. Assim o efeito fica esperando a gente pedir.

## t-part-3
Exporto para LÖVE, e a GameIDE gera um módulo Lua prontinho com todas essas configurações. No código são quatro linhas: carrego o módulo; quando o Broto pega uma estrela, movo o emissor até ela e solto vinte e quatro faíscas; no update, atualizo as partículas; e no draw, desenho o efeito.

## t-part-4
Testando: agora cada estrela explode num brilho dourado. Ficou muito mais gostoso de pegar!

## t-cap6
E um som de recompensa.

## t-som-1
Falta som! Crio um efeito sonoro novo e experimento as predefinições: pulo, moeda. A moeda é quase o que eu quero. Subo o tom, encurto o decaimento e toco de novo, até ficar com cara de estrela.

## t-som-2
Exporto em WAV, e no código são só duas linhas: carregar o som no love.load e tocar quando o Broto pegar uma estrela.

## t-cap7
Uma fonte com cara de jogo.

## t-fonte-1
O placar está com a fonte padrão. Vamos dar personalidade a ele. Importo uma fonte do aparelho, e a GameIDE já mostra uma prévia em vários tamanhos com o texto que eu quiser.

## t-fonte-2
Embaixo fica o gerador de fonte bitmap: escolho o tamanho e as cores, e ele cria um arquivo ponto fnt com a imagem dos caracteres. Isso deixa o texto bem nítido e rápido de desenhar. No código, troco a fonte do placar pelo arquivo gerado.

## t-cap8
Encontrando problemas com o depurador.

## t-dep-1
Será que os pontos estão sendo contados direitinho? Em vez de encher o código de prints, toco na margem, ao lado da linha que soma o ponto. Pronto: um breakpoint, aquele marcador na margem.

## t-dep-2
Executo o jogo e, quando o Broto pega a próxima estrela, tudo pausa exatamente naquela linha. Na aba Depurar aparecem a pilha de chamadas e as variáveis daquele instante: a estrela que foi pega, a posição do Broto e o valor de pontos. Dá até para avançar linha por linha.

## t-dep-3
Está tudo certo. Toco na margem de novo para remover o breakpoint, toco em continuar, e o jogo segue exatamente de onde parou.

## t-cap9
Do celular para o mundo.

## t-build-1
O jogo está pronto. Em Mais, abro o Build. Cada motor tem os seus alvos: o arquivo ponto love, que roda em qualquer LÖVE, a versão web, o APK e o pacote para a Play Store, e até executáveis para computador.

## t-build-2
O APK é montado por um servidor de build. Aqui eu uso um que está rodando no meu computador, com o love-android. Escolho o alvo Android APK, deixo a orientação em retrato e toco em gerar.

## t-build-3
A GameIDE confere o projeto, envia, e acompanha o log em tempo real: compilação, empacotamento e assinatura. Alguns instantes depois, o APK está pronto para baixar, instalar e compartilhar com quem você quiser.

## t-fim
E foi isso: um jogo completo, com arte própria, partículas, som, fonte personalizada e depuração, feito do começo ao fim no celular. Agora é a sua vez: abra a GameIDE, crie a sua própria chuva de qualquer coisa e me conta nos comentários o que saiu. Até a próxima!
