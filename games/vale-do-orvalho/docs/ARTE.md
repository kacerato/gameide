# Contrato de arte do Vale do Orvalho

Toda ligação entre o jogo e os arquivos de arte está em **um só lugar: `assets/manifest.lua`**.
O código pede nomes lógicos ("arvore_macieira", terreno "terra-arada-seca", planta "nabo" no estágio 3,
morador "iara" do `elenco.json`, ícone do item "enxada") e o resolvedor (`src/core/manifest.lua`)
escolhe a primeira opção do manifesto cujo atlas e frame existem.
**Chegou arte nova em `assets/`? Edite só o manifesto.** A arte temporária fica em `assets/tmp/` como última opção.

## O que o manifesto descreve
| Seção | Nome lógico | Hoje aponta para |
|---|---|---|
| `sprites` | objetos de mapa e colocáveis: `casa_lia`, `mercearia`, `ferraria`, `arvore_<tipo>`, `pedra`, `toco`, `mato`, `cama`, `caixa_envio`, `fonte`, `espantalho`, `bau`… | `mundo/paredes` + `mundo/telhados` (telhado translúcido quando a Lia passa atrás), `mundo/arvores` por estação (`{estacao}`), `mundo/natureza`, `mundo/objetos`, `mundo/vila` (fonte animada), `mundo/irrigacao`; reserva `tmp/objetos` |
| `terrenos` | `grama`, `terra-batida`, `agua` (animada), `agua-funda`, `areia`, `caminho-de-pedra`, `paralelepipedo`, `calcada`, `canteiro`, `piso-de-madeira`, `piso-de-pedra`, `tapete`, `chao-de-caverna`, `trilhos`, `ponte`, `penhasco`, `terra-arada-seca`, `terra-arada-molhada`, `cerca`, `caminho-colocado` | `mundo/terrenos/*` (blob de 47 peças, máscara de 8 vizinhos, variantes de preenchimento) |
| `plantas` | estágios lógicos `semente, broto, muda, flor, madura` + `murcha`, `morta` | `mundo/cultivos` (`{id}_{estagio}_0`); reserva `plantas` |
| `moradores` | id do `elenco.json` (iara, bento, tome, bia, lume, nilo) com clipes `parada/andar/falar_<dir>` | `mundo/moradores/{id}` (traduz `parada`→`parado`); reserva `npc_{id}`, `tmp/npc_{id}` |
| `itens` | id do item (`src/data/items.lua`) | `itens:{id}`; ferramentas por nível em `mundo/itens:{id}_{nivel}_0` |
| `fonte`, `retratos`, `efeitos`, `icones` | interface | `assets/tmp/fonte.png`, `retratos`, `efeitos`, `ui/icones` |

## Mapas e terrenos
Os mapas usam os tilesets finais de `assets/tileset.json` (blob de 47 peças, água animada) e são editados no
editor de tilemap da IDE. A conversão inicial a partir do rascunho provisório foi feita por `tools/converte-mapas.mjs`.
A mina é gerada pelo jogo com os mesmos tilesets (chão de caverna, parede de mina, água funda).
O manifesto não redesenha mais nada nos mapas: a seção `terrenos` serve para saber o terreno lógico
(passos, água) e para os terrenos que o próprio jogo desenha (solo arado, cerca, caminho colocado).
Continuam no tileset provisório: paredes internas, capacho, porta interna, teto da gruta e a decoração miúda.

## Pendências de arte (para o agente de design)
- Casa do Nilo e oficina da Bia ainda usam as casas da Iara e da Lume; farol, bancada, barril, barco, tocha, galho e concha seguem temporários.
- Inverno: não há grama/árvores com neve nos terrenos; o inverno hoje é só luz fria + partículas de neve.
- Itens novos sem ícone final: `espada`, `gel`, `lanterna_papel` (usam `assets/tmp/itens`).
- Paredes internas e teto da gruta: falta um tileset final usado pelos interiores (`parede_com_rodape` existe, mas os mapas usam 3 linhas de parede).
- `assets/ui/loja.png` é um mock com texto embutido; a loja do jogo é montada com os painéis 9-slice.
