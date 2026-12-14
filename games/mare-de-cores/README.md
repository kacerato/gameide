# Maré de Cores

Abra o projeto Solar2D na GameIDE e toque em **Executar**. A mergulhadora Lia precisa reunir 42 pares de peixes em nove recifes.

Arraste de um peixe a outro da mesma espécie. Passe por casas vizinhas na horizontal ou vertical e contorne os corais. Para corrigir a rota, volte pelo próprio caminho antes de soltar. Toque em um peixe já ligado para apagar sua trilha. Cada recife completo libera o próximo. Cobrir todas as casas livres também rende uma pérola.

**Ver dica** desenha uma rota possível com bolhas. A seta curva desfaz a última jogada. A seta circular reinicia o recife. No teclado, use Enter para jogar, P para pausar, R para reiniciar e Z para desfazer.

## Como editar

- Em `fases.lua`, cada número indica coluna e linha a partir de 1. O primeiro e o último número de uma rota são os peixes. Casas sem rota viram corais. O jogo aceita outros caminhos válidos.
- Em `assets/`, abra `lia.anim.json` e `cardume.anim.json` para editar os clipes. Os atlas de mesmo nome definem os recortes das imagens PNG. O jogo lê os dois formatos ao iniciar.
- Abra `espuma.particles.json` para ajustar as partículas de vitória. A textura é `brilho.png`.
- Em `assets/sons/`, edite os efeitos `.sfx.json` e exporte os arquivos WAV com o mesmo nome para ouvi-los no jogo. A música é `correnteza.wav`.

## Como reproduzir

Dentro da pasta do jogo, execute `lua tools/teste.lua` para verificar as 42 rotas, as dicas, o cancelamento, os bloqueios e o histórico. Funciona com Lua 5.1 e 5.4.

Para reconstruir os sprites, o cenário e o áudio, use Python 3.10 ou superior com Pillow e NumPy. Os comandos abaixo sobrescrevem as imagens, os atlas, os clipes e os sons gerados. Guarde cópias de eventuais edições manuais.

```sh
python -B tools/arte.py
python -B tools/recife.py
python -B tools/sons.py
```
