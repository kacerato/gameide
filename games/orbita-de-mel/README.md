# Órbita de Mel

A astronauta Lua precisa acordar doze flores em três jardins. A gota de mel aponta o próximo destino e a coroa marca o último pouso de cada jardim.

## Pilotagem

- Segure a tela, o mouse, Espaço, Enter, Z ou A do controle para desacelerar a órbita.
- Solte quando a linha ficar verde. Também vale um toque rápido no momento certo.
- Cada pouso rende 100 pontos. Uma passagem pelo centro rende 150. O máximo é 1.800.
- Errar custa um coração. Ao perder os três, tente de novo o jardim atual. Os pontos dos jardins anteriores ficam guardados.
- Pause com P, Esc, Start ou o botão de pausa. Use M ou o alto-falante para controlar o som.

## Abrir e editar

Na GameIDE em modo de desenvolvimento, use **Abrir jogo do repositório**, escolha `orbita-de-mel` e execute. Na pasta `Content`, abra `abelha.atlas.json` para mudar os recortes ou `flores.anim.json` para ajustar a sequência, os quadros por segundo e o modo de reprodução. Salve e execute outra vez. O jogo lê os dois pares de arquivos de atlas e animação ao iniciar.

Para jogar no computador com .NET 8 e MonoGame DesktopGL, execute `dotnet run -c Release` nesta pasta. `dotnet run -c Release -- --testar` verifica as animações, pausa, perda de vidas, retomada, vitória e nova partida.

## Arte e som

`python ferramentas/arte.py` usa Pillow para redesenhar os PNGs e os atlas com suas animações. `python ferramentas/som.py` usa NumPy para sintetizar os WAVs. Guarde antes as edições feitas à mão nos arquivos gerados. Consulte [as licenças dos ativos](ASSETS_LICENSES.md).

## Gravar uma partida

A partir desta pasta, com uma pasta de saída nova, execute os dois comandos abaixo.

```sh
dotnet run -c Release -- --capturar builds/partida
python ferramentas/som.py builds/partida
```

O piloto usa os controles do próprio jogo com dois passos de 1/60 s por quadro. A saída tem 1.036 PNGs numerados a partir de `0000.png` em 1280 × 720 a 30 fps. O registro `sons.tsv` sincroniza os efeitos com os pousos. A segunda etapa escreve `mix.wav`, `trilha.wav` e `efeitos.wav` na mesma pasta. A pasta de captura não deve conter PNGs de tomadas anteriores.
