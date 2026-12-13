# Brief de arte, rodada 3: o mundo dos jogos

A rodada 2 entregou a protagonista, os retratos, a interface da fazenda, os efeitos e as telas de título. Ficou excelente. Agora falta **o mundo jogável**. Mantenha as mesmas regras: CC0, PNG sem suavização, grade regular, contorno `#3F2631`, paleta `games/vale-do-orvalho/assets/paleta.hex` (os outros jogos podem ter paleta própria), um `.atlas.json` + `.anim.json` por spritesheet no formato que o IDE já usa (como `cartografa.*`) e o gerador em `scripts/game-art/`. **Gere tudo pelo script, para podermos regerar e ajustar.**

Prioridade: **1. Vale do Orvalho** (é o primeiro a ser construído), depois **2. Ecos de Sumirê** e **3. Coroa de Ferrugem**.

---

## 1. Vale do Orvalho (top-down 16×16, LÖVE)

### Tilesets (para o editor de tilemap com autotiling)
Para cada terreno, entregue o conjunto de **47 peças (blob)**, ou no mínimo as 16 bordas e cantos internos, além de variações de preenchimento. Inclua também um `tileset.json` com os IDs dos terrenos e as regras de autotile (formato de `src/tools/tilemap/terrain-rules.ts`).
- **Exterior:** grama (3 variações e flores), terra batida, **terra arada seca e terra arada molhada** (a molhada fica mais escura), caminho de pedra, areia de praia, água (rasa e funda, borda animada em 4 quadros), penhasco ou desnível com escada, ponte de madeira.
- **Vila:** paralelepípedo, calçada, canteiros.
- **Interior:** piso de madeira, piso de pedra, tapete, paredes com rodapé (frente e laterais), portas, janelas.
- **Mina:** chão de caverna, paredes, escada para baixo, escada para cima, trilhos.

### Objetos e construções
- **Árvores:** macieira, pinheiro e carvalho em 4 estações cada, mais o toco. Ponto de colisão só no tronco.
- **Natureza:** arbustos, pedras pequenas e grandes, troncos caídos, tufos de mato, flores.
- **Construções da vila:** casa da protagonista, mercearia, ferreiro, casa de 3 NPCs, cais do porto, praça com fonte, quadro de avisos e poço. Telhado separado da parede, para poder sumir quando a personagem entra atrás.
- **Fazenda:** cerca (com autotile), portão, caixa de envio, baú, espantalho, aspersor, galinheiro pequeno.
- **Interior:** cama, mesa, cadeiras, fogão, estante, baús, plantas, quadros, balcão de loja, bigorna.

### Plantações (10, em 4–5 estágios)
Nabo, cenoura, batata, morango (com colheita recorrente), tomate (recorrente, com estaca), milho, abóbora, girassol, melancia e uva. Inclua ainda: semente plantada, planta murcha e planta morta, além do ícone de cada semente e de cada colheita.

### Personagens no mapa
- **Os 6 NPCs dos retratos em versão de mapa** (16×16 ou 16×24), em 4 direções: parado, andando e falando.
- **Animais:** galinha, vaca e gato, com parado, andando e comendo.
- **Mina:** 3 inimigos simples (gosma, morcego e pedra-viva), com andar, atacar e morrer.

### Itens (ícones 16×16 para o inventário)
- **Ferramentas:** enxada, regador, machado, picareta, foice e vara, em 2 níveis cada.
- **Recursos:** madeira, pedra, fibra, carvão, minério de cobre e de ferro, barras, cristal.
- **Peixes:** 8 tipos, entre rio, mar e mina.
- **Comida e presentes:** 6 itens.
- **Itens fabricáveis:** cerca, espantalho, aspersor e baú.

### Pesca e clima
- **Minigame de pesca:** a barra de tensão, o peixe na barra e o flutuador na água.
- **Clima e luz:** gotas de chuva e respingo, folhas de outono e flocos de neve (para as partículas). Inclua um overlay de luz para a noite: o brilho das janelas e da lanterna.

---

## 2. Ecos de Sumirê (top-down 16×16, Solar2D)
Premissa: um arquipélago de vilarejos de papel, e cada ilha perdeu uma cor.
- **Tilesets:** 2 ilhas, a do Papel (tons quentes) e a do Bambu (verdes), além de um interior de templo.
- **Mensageira:** a protagonista em 4 direções, com parado, andar, golpe, esquiva, dano e morte.
- **Personagens:** 10 NPCs de mapa e 4 retratos.
- **Inimigos:** 12 tipos, com andar, atacar e morrer.
- **Chefes:** 2, com fases de ataque e telegrafia (o aviso antes do golpe).
- **Efeitos:** golpe, impacto e restaurar cor.
- **Interface:** HUD com corações, itens, minimapa e diálogo com retrato.

## 3. Coroa de Ferrugem (plataforma lateral, MonoGame)
Premissa: um rei deposto retoma o próprio castelo; as bombas dos inimigos viram ferramenta de puzzle.
- **Tileset:** castelo com pedra, madeira, plataformas atravessáveis, escadas, portas e espinhos, mais o fundo com parallax em 3 camadas.
- **Rei:** parado, correr, pular, cair, aterrissar, ataque com martelo, dano, morte, pegar e arremessar bomba.
- **Inimigos e chefe:** 4 inimigos e 1 chefe.
- **Objetos:** bomba com pavio e explosão, canhão, caixa, alavanca, porta trancada, chave, moeda, coração e checkpoint (bandeira).
- **Interface:** HUD e telas de pausa e de fim de fase.
