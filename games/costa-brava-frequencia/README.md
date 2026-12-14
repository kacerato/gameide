# Costa Brava • Frequência Pirata

A Vértice quer derrubar o Cine Coral. Iara e Davi precisam fotografar três provas e colocar a denúncia no ar pela rádio de Porto Coral. Há quatro vinis opcionais nos telhados.

Abra o projeto na GameIDE, selecione **Executar** e toque em **Jogar**. O projeto usa MonoGame DesktopGL e uma tela vertical de 540 × 960 pixels.

## Como jogar

- **Iara** alcança as marquises com um segundo salto. Corra na direção da seta, pule e aperte de novo perto do ponto mais alto. A queda devolve a dupla à última superfície segura.
- **Davi** lança o drone na estação do cabo. Arraste o direcional para alinhar o centro da câmera com o documento. Quando a mira ficar verde, bata a foto.
- Na volta, troque para Iara e use o cabo motorizado. Ele leva ao próximo bairro.
- No alto da torre, use a rádio. Sintonize 97.3 e mantenha o sinal por um segundo. Aperte **No ar** para transmitir.

| Ação | Teclado | Tela |
| --- | --- | --- |
| Correr ou sintonizar | A/D ou setas | Setas inferiores |
| Saltar | Espaço ou seta para cima | Pulo |
| Trocar ou recolher o drone | Q | Troca ou Voltar |
| Usar, fotografar ou transmitir | E ou Enter | Botão de ação |
| Pilotar o drone | WASD ou setas | Direcional de arrasto |
| Pausar | P ou Esc | Pausa no alto |
| Música e efeitos | M | Onda sonora no alto |

## Editar

Em `Rota.cs`, experimente mudar `VelocidadeDrone` de 97 para 132 ou `SegundoSalto` de 215 para 231. O primeiro ajuste altera a sensibilidade da mira. O outro muda o alcance vertical de Iara. Os centros e as alturas das plataformas também ficam nesse arquivo.

Em **Assets**, abra `Content/iara.anim.json`, escolha o clipe **correr** e compare 8 com 14 quadros por segundo. Os três personagens animados usam as regiões dos atlas produzidos pelo mesmo projeto. Ouça a música em `Content/sintonia.wav`.

## Desktop

Com .NET 8 instalado, execute na pasta do jogo.

```sh
dotnet run -c Release
dotnet run -c Release -- --testar
```

O teste percorre o circuito por comandos, recolhe os quatro discos e confere vitória, reinício, pausa e retorno depois da queda. Para gravar a mesma partida pelo DesktopGL, use `dotnet run -c Release -- --capturar pasta-de-captura` em um computador com FFmpeg e H.264 NVENC disponíveis. Essa opção grava o vídeo sem som e uma lista de eventos de áudio a 60 passos por segundo. Não é necessária para jogar.

Os ativos são regeneráveis conforme [arte e áudio](ASSETS_LICENSES.md).