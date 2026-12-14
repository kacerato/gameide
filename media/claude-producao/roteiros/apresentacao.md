# Apresentação: GameIDE, um estúdio de jogos 2D no seu celular

> Cada `## id` é uma fala; os capítulos ficam na EDL (tools/videos/apresentacao.mjs) e viram timestamps na descrição.
> Voz: pt-BR-ThalitaMultilingualNeural, +4%.

## a-abre
Imagine ter um estúdio de jogos inteiro no bolso. Código, arte, fases, som e o jogo rodando, tudo na tela do celular. Essa é a GameIDE.

## a-intro
A GameIDE é um ambiente de desenvolvimento de jogos 2D feito para o celular, em pé, com o polegar. Ela trabalha com três motores de verdade: LÖVE e Solar2D, em Lua, e MonoGame, em C#. Nos próximos minutos eu vou passar por cada ferramenta, mostrando o que ela faz e por que ela existe.

## a-inicio
Tudo começa na tela inicial. Aqui ficam os seus projetos, os modelos prontos e os três motores. Na primeira visita, um guia curto pergunta qual motor você quer usar e explica o básico.

## a-novo
Criar um projeto leva três toques: o motor, o modelo e a configuração. Os modelos já vêm com plataforma, visão de cima, física e até shader, para você aprender mexendo num jogo que funciona.

## a-editor-1
O coração da IDE é o editor de código. Ele foi desenhado para o toque: abas grandes, uma fileira de símbolos que faltam no teclado do celular, e outra fileira com as ações mais usadas.

## a-editor-2
O autocompletar conhece a API do motor do projeto: sugere funções, parâmetros e tipos enquanto você digita.

## a-editor-3
Segurar o dedo numa palavra abre a documentação ali mesmo, em português, com a assinatura e a descrição.

## a-editor-4
Errou alguma coisa? O diagnóstico sublinha o problema na hora, e o painel Problemas reúne tudo num lugar só.

## a-editor-5
Precisa trocar o nome de uma variável no arquivo todo? Renomear faz isso com segurança, e o menu Refatorar tem outras transformações, como extrair uma função.

## a-explorador
O explorador de arquivos fica numa gaveta lateral. Um toque abre o arquivo; segurar mostra as ações: renomear, duplicar, mover ou apagar. Dá para importar imagens e sons direto do aparelho.

## a-preview-1
E para ver o jogo, é só tocar em Executar. O jogo roda dentro da própria IDE, com o motor certo para o projeto.

## a-preview-2
A barra do preview tem tudo para testar: escolher a resolução de vários aparelhos, girar a tela, ver em tela cheia e ligar um gamepad virtual na própria tela.

## a-preview-3
As métricas mostram quadros por segundo e uso de memória em tempo real. E a recarga ao vivo aplica cada mudança do código no jogo rodando, sem reiniciar a fase.

## a-cena
O editor de cena monta fases visualmente: você adiciona objetos, arrasta, gira e muda a escala com alças feitas para o dedo. O inspetor mostra as propriedades, e a IDE gera o código para carregar a cena no motor.

## a-pixel
Para a arte, tem um editor de pixel art completo: lápis, balde, formas, simetria, camadas e quadros de animação. A cor escolhida fica sempre à vista, mesmo rolando as ferramentas.

## a-atlas
O editor de atlas fatia uma folha de sprites em quadros, ou empacota várias imagens numa só. Com os quadros prontos, o editor de animação monta os clipes, como parado, andando ou pulando, com velocidade e repetição.

## a-tilemap
O editor de tilemap pinta fases inteiras com o dedo. Com o autotile, você só pinta o terreno e a IDE escolhe as bordas e cantos certos sozinha. Tem camadas, colisão e objetos, e o mapa é exportado pronto para o motor.

## a-particulas
O editor de partículas cria fogo, fumaça, chuva e faíscas. Arraste o emissor, ajuste a curva de tamanho e as cores ao longo da vida da partícula, e veja tudo ao vivo.

## a-fontes
Com o editor de fontes, você testa a fonte do jogo antes de usar, e gera fontes bitmap para aquele visual retrô bem definido.

## a-audio
O gerador de efeitos sonoros cria sons retrô do zero: pulo, moeda, explosão, laser. Ajuste a onda, o envelope e o tom, e exporte em WAV.

## a-shaders
Os shaders têm código em cima e a prévia embaixo. Cada tecla muda o efeito na hora, e os uniforms aparecem como controles para você experimentar.

## a-depurador
O depurador é de verdade: toque na margem para criar um breakpoint, e quando o jogo passa por ali, tudo pausa. Você vê as variáveis, avança linha por linha e continua quando quiser.

## a-profiler
O profiler grava o desempenho do jogo e mostra onde o tempo de cada quadro está indo, para você achar aquele trecho que derruba os quadros por segundo.

## a-git
O Git vem embutido: veja o que mudou, compare as diferenças, faça commits e sincronize com o seu repositório, sem sair do app.

## a-comunidade
Na Comunidade e nas Extensões, você encontra bibliotecas, modelos e ferramentas novas para instalar com um toque. E a própria IDE é feita de extensões: cada motor e cada ferramenta é uma delas.

## a-build
Quando o jogo estiver pronto, o Build gera o arquivo final: APK para Android, ponto love, zip, e outros formatos de cada motor. Antes de empacotar, ele confere o projeto e avisa o que falta.

## a-nativo
No app instalado, os jogos também podem rodar nos motores nativos de verdade: o LÖVE e o Solar2D originais, e o MonoGame em .NET. Assim, o que você testa é exatamente o que o jogador vai ter.

## a-temas
E dá para deixar a IDE do seu jeito: tema escuro ou claro, tamanho da fonte do código, quebra de linha e outras preferências.

## a-motores
Três motores, uma IDE. LÖVE, para jogos em Lua com liberdade total. Solar2D, com cenas, física e eventos pensados para celular. E MonoGame, para quem prefere C#. Cada um tem a sua documentação, os seus modelos e o seu autocompletar.

## a-jogos
E a melhor prova: estes jogos foram feitos com a GameIDE.

## a-jogo-vale
Vale do Orvalho, em LÖVE: uma fazendinha com plantio, pesca, mina e festival.

## a-jogo-ecos
Ecos de Sumirê, em Solar2D: um RPG de ação para devolver as cores a um mundo apagado.

## a-jogo-coroa
Coroa de Ferrugem, em MonoGame: plataforma com bombas, canhões e salas cheias de segredos.

## a-jogo-faroleiro
Faroleiro, em LÖVE: um quebra-cabeça de luz e espelhos para acender os faróis das ilhas.

## a-jogo-correio
Correio de Balão, em Solar2D: entregue cartas pilotando um balão no vento.

## a-jogo-moinho
Guardiões do Moinho, em MonoGame: defesa de torres para proteger o moinho da vila.

## a-fim
A GameIDE transforma o celular num estúdio de jogos completo. Se você gostou, se inscreva no canal, deixe nos comentários que jogo você quer criar, e assista ao tutorial, onde eu faço um jogo do zero. Até já!
