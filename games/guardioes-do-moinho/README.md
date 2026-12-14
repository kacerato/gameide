# Guardiões do Moinho

Tower defense em pixel art feito **dentro da GameIDE** com **MonoGame 3.8** (DesktopGL e Android, C#). Pragas mecânicas invadem os campos de trigo de uma vila de moinhos; o jogador planta espantalhos-torres nos lotes de palha cortada, melhora com farinha e protege o celeiro.

![Primavera em plena onda](docs/04-primavera-onda.png)

## Como jogar

- **Construir:** toque num lote de palha (marcado nos cantos) e escolha a torre no menu que abre acima dele, ou **arraste** a torre do painel da direita até o lote. Enquanto arrasta, o alcance aparece em verde (pode) ou vermelho (não pode); no toque o fantasma fica um pouco acima do dedo.
- **Melhorar / vender:** toque numa torre. O alcance aparece e o menu mostra o custo da melhoria (até o nível 3) e quanto a venda devolve (70% do investido).
- **Ondas:** INICIAR chama a primeira. Entre ondas há 16 s; tocar no botão dourado com a contagem chama a próxima antes e paga 2 de farinha por segundo adiantado. A caixa ONDA mostra a prévia (tipos e quantidades). Limpar uma onda dá bônus.
- **Velocidade 1×/2×** e **pausa** no alto à direita. Perder o foco (ou o botão voltar do Android) pausa.
- **Estrelas:** 3 sem perder vidas, 2 com 60% ou mais, 1 se o celeiro sobreviver. Vencer um campo libera o próximo; o progresso fica salvo.

| Teclado / mouse | Ação |
|---|---|
| clique / arrastar | o mesmo que o toque |
| 1–4 | escolher torre (depois clique no lote; com um lote selecionado, constrói na hora) |
| Espaço ou N | chamar a próxima onda |
| F ou Tab | 1× / 2× |
| U / V ou Delete | melhorar / vender a torre selecionada |
| Esc / P | fechar menus / pausar |
| R / Enter (fim de partida) | repetir / próximo campo |

### Torres

| Torre | Papel | Detalhe |
|---|---|---|
| Arqueiro de Palha | dano rápido em alvo único | acerta voadores |
| Catapulta de Abóbora | dano em área ao cair | mira à frente do alvo; não alcança voadores |
| Sino Atordoante | atordoa tudo no raio | chefes ficam tontos por 35% do tempo |
| Moinho Soprador | rajada que empurra de volta e deixa lento | empurra voadores 40% mais longe |

### Pragas

Besouro de Lata (comum), Grilo-Mola (rápido), Tatu de Ferro (blindado: a armadura desconta de cada golpe), Libélula-Hélice (voa em linha reta até o celeiro), Lagarta de Engrenagens (ao cair, solta 2 Engrenagens Soltas) e um chefe por campo: **Gorgulho a Vapor** (primavera), **Colheitadeira Sem Dono** (outono) e **Arado de Gelo** (inverno).

### Campos

| Campo | Entradas | Rotas |
|---|---|---|
| Campos da Primavera | 1 (oeste) | bifurca em norte/sul e volta a se juntar antes do celeiro |
| Colheita de Outono | 2 (oeste e norte) | a rota oeste bifurca; a norte se junta às duas no caminho final |
| Geada do Inverno | 2 (oeste alto e oeste baixo) | três rotas que se cruzam em dois pontos |

## Como foi feito na IDE

O projeto é aberto por `gameide.shell.runCommand('repo.open','guardioes-do-moinho')`; IDE e disco ficam sincronizados.

- **Mapas** (`maps/*.tilemap.json`) no editor de tilemap. Cada tile do tileset tem propriedades **caminho**, **construivel** ou **bloqueado**, que o jogo lê (`Jogo/Mapa.cs`). Os três lotes novos ao sul da bifurcação da primavera foram pintados no editor.
- **Spawns, rotas e decoração** na camada de objetos do mapa, editável no **editor de cena** (`maps/x.tilemap.json#objetos`): `spawn` (`rotas = "A,B"`), `ponto` (`rota`, `ordem`), `celeiro` e `decor` (`sprite = decor#moinho`...). As abóboras da primavera foram reposicionadas no inspetor da cena.
- **Sprites** gerados por `tools/gerar-arte.mjs` e retocados no **editor de pixel art** (`assets/torres.png`).
- **Partículas** no formato do **editor de partículas** (`assets/fx/*.particles.json`); o jogo implementa o mesmo modelo de emissor (`Motor/Particulas.cs`).
- **Efeitos sonoros** no **gerador de efeitos** (`assets/sfx/*.sfx.json`).
- **Depurador** (pausa, expressões observadas e REPL em C# no contexto do jogo) e **profiler** (gravação de sessão; o custo do desenho foi medido ligando/desligando partes pelo REPL).
- Roda no **preview web** (C# interpretado) e no **MonoGame nativo** (`native/monogame-host` e `dotnet run`). O código evita o que o interpretador não cobre (ver `FRICTION.md`).

## Estrutura

| Pasta | Conteúdo |
|---|---|
| `Game1.cs`, `Interface/Telas.cs` | telas: título, seleção de campos, partida, pausa, vitória/derrota |
| `Jogo/` | `Partida` (ondas, construção, combate, desenho do mundo), `Mapa` (tilemap + rotas), `Torre`, `Inimigo`, `Projetil`, `Dados` |
| `Interface/` | `Hud` (placar, painel de torres com cache em render target, menus), `Ui` (botões 9 fatias), `TesteUI` (teste de layout) |
| `Motor/` | `Arte` (manifesto), `Texto` (fonte), `Entrada` (toque/mouse/teclado unificados), `Som`, `Particulas`, `Fx` (tremor, números, sacos de farinha), `Save`, `Layout`, `Json`, `Roteiro` (testes automáticos e piloto automático) |
| `data/` | `torres.json`, `inimigos.json`, `ondas.json` (gerado por `tools/gerar-ondas.mjs`) |
| `maps/` | os três campos |
| `assets/` | arte, partículas, sons e música (ver `ASSETS_LICENSES.md`) |
| `Android/` | projeto `net8.0-android` (tela cheia imersiva, paisagem, recorte de câmera) |
| `tools/` | geradores, roteiros de teste e `build-android.ps1` |

## Tela e toque

Tela lógica com altura mínima de 270 e largura mínima de 484 px, ampliada com vizinho mais próximo. Telas largas (19,5:9, 21:9) mostram mais campo dos lados e telas 4:3 mostram mais céu; HUD e painel se ancoram na área segura (recortes de câmera e faixa de gestos no Android). Alvos de toque têm 28 px lógicos ou mais (≈48 dp num celular de 1080–1280 px de altura).

## Validação

```
cd games/guardioes-do-moinho
dotnet run -- --teste-ui bin/ui                     # layout: 8 resoluções, 352 telas, alvos ≥28 px, textos dentro das caixas
dotnet run -- --simular                              # balanço: piloto automático joga os 3 campos e mostra vidas por onda
dotnet run -- --teste tools/roteiro-tour.txt --prints bin/prints
dotnet run -- --janela 1920x1080 --teste tools/roteiro-capturas.txt --prints docs   # capturas 01–09
dotnet run -- --janela 1920x1080 --teste tools/roteiro-vitoria.txt --prints docs    # 09 com 3 estrelas
dotnet native/monogame-host/bin/Release/net8.0/gameide-monogame-host.dll --project games/guardioes-do-moinho   # (da raiz do repositório)
```

O piloto automático (constrói em ordem fixa, sem estratégia) vence a primavera com 3 estrelas e outono e inverno com 1 estrela; um jogador que escolhe as torres pelo tipo de praga faz bem melhor.

## Capturas (`docs/`)

| Jogo (MonoGame nativo, 1920×1080) | IDE |
|---|---|
| [01 título](docs/01-titulo.png) · [02 campos](docs/02-campos.png) · [03 menu de construir](docs/03-primavera-construir.png) · [04 onda na primavera](docs/04-primavera-onda.png) · [05 torre selecionada](docs/05-primavera-torre.png) · [06 chefe do outono](docs/06-outono-chefe.png) · [07 batalha](docs/07-outono-batalha.png) · [08 inverno](docs/08-inverno-neve.png) · [09 vitória](docs/09-vitoria.png) | [10 código + jogo](docs/10-ide-codigo-e-jogo.jpg) · [11 tilemap com propriedades](docs/11-ide-tilemap-propriedades.jpg) · [12 objetos no editor de cena](docs/12-ide-cena-objetos.jpg) · [13 pixel art](docs/13-ide-pixel-art.jpg) · [14 depurador/REPL](docs/14-ide-depurador.jpg) · [15 profiler](docs/15-ide-profiler.jpg) |

Momentos para vídeo e como reproduzi-los: [docs/MOMENTOS_VIDEO.md](docs/MOMENTOS_VIDEO.md).

## Android

```
powershell -File games/guardioes-do-moinho/tools/build-android.ps1            # APK assinado em builds/android-apk/
powershell -File games/guardioes-do-moinho/tools/build-android.ps1 -Formato aab
```

Usa a chave de exemplo da máquina (`C:\Android\keys\gameide-exemplos.jks`) com a senha passada por variável de ambiente. Para publicar, gere uma chave própria do jogo.
