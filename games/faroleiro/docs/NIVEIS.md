# Níveis

Os 30 níveis estão em `niveis/<id>.tilemap.json`, no formato do editor de tilemap da GameIDE. Cada um tem estas camadas:

- **Terreno**: mar e ilha, com autotile de 16 peças do terreno "Ilha";
- **Rochas e recifes**: `terreno = rocha` bloqueia a luz e `terreno = recife` bloqueia só na maré baixa;
- **Encaixes**: `encaixe = true` marca as argolas onde as jangadas podem ficar;
- **Decoração**;
- **Peças**, a camada de objetos: `type` = farol, espelho, divisor, prisma, filtro, lanterna, cristal ou sino. As propriedades são `orientacao` (/ ou \), `dir` (E/S/W/N), `cor` (w r g b y m c), `gira`, `move` e `mare` (baixa/alta). `sprite` faz o editor desenhar a peça.

O significado de cada tile vem das **propriedades por tile** do tileset (`tileProperties` / `terrainProperties`). O jogo lê essas propriedades, não números mágicos. Propriedades do mapa: `nome`, `par` (meta de movimentos), `dica`, `mare` (maré inicial) e `ciclo` (a maré muda a cada N movimentos).

O rascunho lógico de cada nível fica em `tools/niveis-dados.mjs`, e `node tools/gera-niveis.mjs` gera o tilemap com as ilhas em volta das peças. Os níveis ajustados no editor recebem `editado: true` e o gerador não os sobrescreve. Até agora isso vale para o 1-05: as ilhas foram pintadas com o pincel de terreno do editor.

O teste `lovec . --teste` confere, nível por nível, se a meta é o menor número de movimentos encontrado pelo solucionador.

## 1. Ilha do Farol Velho

| Nível | Nome | Meta | Novidade | Maré |
|---|---|---|---|---|
| 1-01 | Primeira Luz | 1 | girar espelho |  |
| 1-02 | Dois Espelhos | 2 |  |  |
| 1-03 | Pedras no Caminho | 2 |  |  |
| 1-04 | A Jangada | 1 | arrastar jangada |  |
| 1-05 | Dois Faróis | 3 |  |  |
| 1-06 | Remo e Giro | 2 |  |  |
| 1-07 | Vidro Partido | 2 | vidro partido (divisor) |  |
| 1-08 | Três Lanternas | 3 |  |  |
| 1-09 | O Farol Gira | 3 | farol giratório |  |
| 1-10 | O Farol Velho | 4 |  |  |

## 2. Recife de Cristal

| Nível | Nome | Meta | Novidade | Maré |
|---|---|---|---|---|
| 2-01 | Vidro Colorido | 1 | vitral colorido |  |
| 2-02 | Duas Cores | 2 |  |  |
| 2-03 | O Prisma | 2 | prisma |  |
| 2-04 | Prisma à Deriva | 2 |  |  |
| 2-05 | Mistura | 3 | mistura de cores |  |
| 2-06 | Faróis Coloridos | 3 |  |  |
| 2-07 | Vitral Âmbar | 2 |  |  |
| 2-08 | Branco Outra Vez | 4 |  |  |
| 2-09 | Caminhos de Cor | 3 |  |  |
| 2-10 | Coração do Recife | 5 |  |  |

## 3. Ilha das Marés

| Nível | Nome | Meta | Novidade | Maré |
|---|---|---|---|---|
| 3-01 | O Sino da Maré | 2 | sino e recife |  |
| 3-02 | Maré Baixa | 3 | peça da maré baixa |  |
| 3-03 | Boias | 3 | boia da maré alta |  |
| 3-04 | Maré Viva | 4 | maré automática | muda a cada 2 |
| 3-05 | Correnteza | 3 |  | muda a cada 3 |
| 3-06 | Vitrais da Maré | 4 |  | começa alta |
| 3-07 | Prisma Submerso | 4 |  | começa alta |
| 3-08 | Esperar a Maré | 3 |  | muda a cada 3 |
| 3-09 | Recifes | 4 |  |  |
| 3-10 | A Grande Maré | 6 |  | começa alta |
