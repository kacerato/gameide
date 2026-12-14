# Costa Brava • Maré Oculta

Em Porto Coral, a Vértice quer demolir um cinema de rua. Davi conhece os canais e Iara mergulha. A dupla precisa voltar com o rolo de filme que prova a fraude.

Abra o projeto na GameIDE e toque em **Executar**. O jogo foi criado para Solar2D em retrato, a 540 × 960.

| Ação | Celular | Teclado |
|---|---|---|
| Andar, pilotar e nadar | Arraste o direcional esquerdo | Setas ou WASD |
| Executar a ação destacada | Botão amarelo | E ou Espaço |
| Trocar de personagem ou voltar à tona | Botão central | Q |
| Consultar o mapa em terra e na lancha | Toque no minimapa | M |
| Pausar | Toque nas duas barras | P ou Esc |

## A missão

1. Embarque na Marina Sul e siga para o norte com Davi. A lancha tem inércia. Solte o direcional um pouco antes do destino.
2. Use o sonar no recife. Se não receber sinal, aproxime-se do círculo amarelo e tente de novo.
3. Perto da boia, troque para Iara. Desça até o navio, desvie das águas-vivas, pegue a lata e volte à superfície antes de acabar o ar. Cada contato com uma água-viva custa dois segundos.
4. Atraque no Cais do Cine e siga a pé até o tapete vermelho para projetar o filme.
5. Depois da sessão, escolha **Explorar a baía** para buscar as seis pérolas espalhadas pelo porto. A partida fica em memória enquanto o jogo está aberto.

## Oficina

Edite a velocidade da lancha, o alcance do sonar e a duração do mergulho em `ajustes.lua`. Os arquivos `assets/dupla.anim.json` e `assets/mergulho.anim.json` são lidos pelo próprio jogo. Os recortes e os tempos dos clipes podem ser alterados nos editores da IDE.

Os geradores em `tools/` usam Python 3, Pillow e NumPy. A partir da pasta do jogo, rode cada arquivo em um processo separado. Guarde uma cópia antes de substituir arte modificada à mão.

```sh
python -B tools/pixel.py
python -B tools/elenco.py
python -B tools/porto.py
python -B tools/mergulho.py
python -B tools/radio.py
```

O gerador do porto também reescreve `cidade.lua`, que define limites de terra, obstáculos e píeres.
