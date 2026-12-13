# Ferramentas de Coroa de Ferrugem

| Script | O que faz |
| --- | --- |
| `node tools/gerar-arte-tmp.mjs` | Gera a arte **temporária** em `assets/tmp/` (PNG + `sprites.json` + atlas da IDE). |
| `node tools/gerar-salas.mjs [--force] [sala03 ...]` | Semeia as salas em `rooms/` a partir de desenhos ASCII. Sem `--force` não sobrescreve: depois de gerada, a sala é editada na IDE. |
| `node tools/gerar-sfx.mjs` | Cria `assets/sfx/<nome>.sfx.json` (editor de efeito sonoro da IDE) e renderiza os `.wav` com o synth da própria IDE. |
| `dotnet run -- --teste tools/roteiro-teste.txt --prints docs/nativo` | Teste automático do MonoGame nativo: segue o roteiro de entradas, escreve o estado no console e tira prints. Também: `roteiro-salas.txt` (tour pelas 15 salas) e `roteiro-chefe.txt` (fases do chefe e final). |

## Contrato da arte: um manifesto único

Todo asset é pedido no código por **nome lógico** e resolvido pelo manifesto (`Motor/Arte.cs`):

1. `assets/tmp/manifest.json` — arte temporária (gerada por `gerar-arte-tmp.mjs`, não editar à mão);
2. `assets/sprites.json` — formato anterior, ainda lido por compatibilidade;
3. `assets/manifest.json` — **arte final: quando a arte nova chegar, adapte só este arquivo.**

Cada entrada vence a anterior com o mesmo nome. Opcional: `"caixa": [w, h]` define a caixa de colisão da entidade. Formato:
`{ "<nome>": { "image": "rei" | "mundo/inimigos/porco.png", "w": 32, "h": 32, "ox": 16, "oy": 30, "anims": { "<anim>": { "frames": [0,1], "fps": 8, "loop": true } } } }`.
`image` sem extensão procura `assets/<image>.png` e depois `assets/tmp/<image>.png`; com `.png` é caminho relativo a `assets/`.
Quadros podem estar numa linha ou numa grade (colunas = largura da imagem / `w`). `ox, oy` = pés (ou centro, para bomba/bala/explosão/corvo).

Nomes lógicos usados pelo código:
- imagens: `castelo` (tileset 16x16; a ordem dos tiles define o comportamento, ver abaixo), `parallax-1` (longe), `parallax-2` (meio), `parallax-3` (perto, opcional: só é desenhado se existir no manifesto);
- folhas: `rei` (idle, run, jump, fall, land, attack, hurt, dead, carry_idle, carry_run, throw, climb),
  inimigos por id `porco` e `porco_bomba` (idle, walk, alert, attack, hurt, dead), `canhao` (idle, fire, hurt, dead), `corvo` (fly, hurt, dead),
  `bomba` (idle, lit, fast), `bala` (idle, reflected), `explosao` (boom), `itens` (moeda, coracao, chave), `bandeira` (baixa, alta),
  `porta` (fechada, aberta, trancada, saida), `objetos` (placa), `javali` e `chefe` (idle, walk, alert, attack, hurt, dead),
  `servo` (idle, talk), `joia`, `vida`, `coroa` (idle);
- `ui` usa `regions` (corações, moeda, chave, botões de toque) e `fonte` usa `chars` + `widths`.
- A tela de título segue `assets/titulo.json` (camadas `fundo`, `logo`, `jogar`).

## Tiles (índice no `tiles.png` → comportamento, ver `Mundo/Sala.cs`)

1–3 pedra/tijolo sólidos · 4, 19, 20, 24 plataforma atravessável · 5 escada · 18 topo de escada (também plataforma) ·
6 espinhos · 17 espinhos no teto · 7 pedra rachada (só explosão ou bala rebatida) · 8 caixa (martelo, explosão, bala) ·
16, 22, 25 sólidos · demais = decoração (camada "Fundo").

## Entidades na cena (`props.tipo`)

`inicio`, `entrada` (nome = alvo de portas/passagens), `porco`, `bombardeiro`, `canhao` (`dir`, `intervalo`, `sempre`),
`corvo` (`raio`), `moeda`, `coracao`, `chave`, `bandeira` (checkpoint), `porta` (`destino`, `alvo`, `porta`: normal/trancada/saida),
`placa` (`texto`), `barril` (repõe bombas), `bomba`, `passagem` (retângulo: `destino`, `alvo`),
`javali` (investida; só apanha tonto ou pelas costas), `joia` (5 no jogo), `vida` (coração extra), `npc` (`nome`, `falas` separadas por `|`),
`chefe` (Regente da Fornalha), `grade` (célula que fecha a arena enquanto o chefe vive).

`rooms/mapa.json` (gerado) diz onde cada sala fica no mapa da pausa e os totais de moedas e joias.
Propriedades por tile: o tileset de cada sala leva `tileProperties` (`solid`, `platform`, `ladder`, `spike` do editor + `breakable` e `ceiling` do jogo).
