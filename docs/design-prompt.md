# Prompt de design: GameIDE (IDE mobile para jogos 2D)

> Cole este documento inteiro no modelo de design. Ele descreve o produto, as restrições, a identidade e **cada tela e ícone** que precisam ser desenhados. Toda a interface é em **português do Brasil**.

---

## 1. Seu papel e o que entregar

Você é um designer de produto sênior, especializado em ferramentas para desenvolvedores e interfaces mobile densas (IDEs, editores, DAWs, ferramentas de pixel art). Desenhe a identidade visual e todas as telas do **GameIDE**.

Entregue, nesta ordem:
1. **Direção visual**: 3 propostas curtas e distintas (nome, conceito em 2 frases, paleta, fontes, um detalhe-assinatura). Depois escolha uma e justifique pela natureza do produto, não pela moda.
2. **Logo**: símbolo + logotipo, versões em cor, monocromática, ícone de app (1024×1024, adaptativo Android com camada de primeiro plano e de fundo, iOS sem transparência) e favicon 32 px. Em SVG.
3. **Design tokens** em JSON: cores (com papel de cada uma), tipografia (famílias, tamanhos, pesos, entrelinhas), espaçamentos, raios, sombras, durações de animação, alturas de barras e alvos de toque.
4. **Conjunto de ícones** (lista na seção 6) em SVG, na grade escolhida, com nome de arquivo = nome do ícone.
5. **Telas** (seção 7) em 390×844 (retrato), cada uma com os estados pedidos. Indique medidas, tokens usados e comportamento de toque.
6. **Componentes** (seção 8) com todos os estados: normal, pressionado, foco, desativado, carregando, erro.

Não use texto de exemplo em inglês nem lorem ipsum: use os textos reais em português dados aqui.

---

## 2. O produto

**GameIDE** é uma IDE completa para criar jogos 2D **no celular**, na vertical e em tela cheia. O editor de código é a tela principal. Roda em Android, iOS, Windows, macOS e Linux (Tauri 2).

Frameworks suportados, cada um como **extensão independente** (dá para instalar outros no futuro sem mudar o app):

| Framework | Linguagem | Cor oficial (referência) | Caráter |
|---|---|---|---|
| LÖVE (LÖVE2D) | Lua | rosa `#E74A99` e azul `#27AAE1` | artesanal, indie, comunidade de game jam |
| Solar2D (ex-Corona) | Lua | laranja `#F36F21` | mobile-first, eventos, cenas Composer |
| MonoGame | C# | laranja-avermelhado `#E73C00` | clássico XNA, desktop e consoles |

Funções que a interface precisa comportar:
- **Editor de código:** várias abas, autocomplete contextual (IntelliSense) com documentação, dicas de parâmetros, diagnósticos (erros, avisos, dicas com correção rápida), formatação, renomear e refatorar, ir para a definição, estrutura do arquivo (outline), busca, breakpoints na margem, barra de teclas extras acima do teclado virtual.
- **Preview do jogo:** executar, pausar, reiniciar, hot reload, tela cheia, simulação de resoluções e orientação, modos de escala (ajustar, pixel perfeito, 1:1), gamepad virtual por toque, métricas sobrepostas (FPS, ms, memória, draw calls), console resumido. Escolha entre "preview web (emulado)" e "motor nativo (real)".
- **Editor visual de cenas 2D:** sprites, camadas, câmera, colisores, hierarquia, inspetor de propriedades, gera código para o framework.
- **Editores de assets:** pixel art, spritesheet e texture atlas, animação 2D, tilemap, partículas, fontes (bitmap), áudio (forma de onda e gerador de efeitos retrô) e shaders com preview ao vivo.
- **Depurador:** breakpoints (com condição e logpoint), passo a passo (por cima, entrar, sair), pilha de chamadas, variáveis em árvore, watches, console com filtros e REPL.
- **Problemas:** lista de erros e avisos do projeto.
- **Profiler:** gráficos de FPS, tempo de quadro, memória, draw calls e tabela de tempo por função.
- **Git:** status, diff, commit, histórico, branches, pull/push com GitHub, conflitos.
- **Comunidade:** extensões, templates, bibliotecas e plugins.
- **Build e publicação:** APK, AAB, desktop, web e .love/.zip, com log ao vivo, assinatura e histórico.
- **Extensões**, **Configurações**, **Documentação** offline da API e **Paleta de comandos**.

**Quem usa:** desenvolvedores indie e estudantes que programam jogos no celular, muitas vezes no ônibus ou longe do computador, em sessões longas, com uma mão e teclado virtual ocupando metade da tela. Também usam em tablet e desktop.

---

## 3. Restrições fixas

- **Vertical, tela cheia**, 360–430 px de largura. Respeite as áreas seguras (notch, barra de gestos).
- **O teclado virtual** pode ocupar cerca de 45% da altura: o editor e a barra de teclas extras têm que continuar usáveis com ele aberto.
- **Alvos de toque** de no mínimo 44×44 px. Nada que dependa de hover. Pressionar e segurar abre o menu de contexto.
- **Densidade de informação** alta, mas legível: é uma ferramenta de trabalho, não uma landing page.
- **Contraste** WCAG AA no mínimo (texto 4.5:1), foco visível para teclado físico, respeito a "reduzir movimento".
- **Tema escuro** é o principal (sessões longas, contraste com o jogo no preview). Proponha também o tema claro.
- **Cor do framework:** a interface tem um acento que **muda conforme o framework do projeto aberto**. O sistema tem que funcionar com rosa, laranja ou qualquer cor de extensão futura. Defina como derivar a cor de texto sobre o acento e as variações de hover e fundo.
- **Fontes** precisam funcionar offline (empacotadas) e ter licença aberta (SIL OFL ou similar). Código numa monoespaçada com ligaduras opcionais.
- **Ícones** desenhados especialmente para o produto, num grid único, sem emoji.

---

## 4. Evite (o visual atual foi rejeitado por isso)

- Emoji ou caracteres soltos como ícones (▶ ⚙ 📁 🐞).
- O "tema escuro genérico": cinza sobre cinza, cards arredondados com sombra em tudo.
- Gradiente roxo-azul, texto com gradiente, glassmorphism/blur.
- Os clichês de "design de IA" mais recentes: fundo creme com terracota; preto com um único verde-limão; rótulos todos em MAIÚSCULAS com espaçamento largo; fonte monoespaçada em rótulos de interface; numeração decorativa 01/02/03; uma palavra colorida no título.
- Ilustrações 3D genéricas, mascotes sem relação com o produto.
- Barras laterais coloridas em cards como decoração.

## 5. Onde buscar a identidade

O mundo do produto: **jogos 2D, pixel art, tiles, spritesheets, cartuchos, devkits de console, ferramentas de game jam, cadernos de design de fase, grades de tile e hitboxes**. A identidade deve parecer feita por alguém desse mundo, sem virar fantasia retrô e sem perder a seriedade de uma IDE.

Um detalhe-assinatura que só este produto teria vale mais do que muitos efeitos. Ideias para avaliar (não obrigatórias): cantos em degrau de pixel só nos controles principais; o palco do preview como mesa de corte com grade de tiles; a cor do framework aplicada como "etiqueta de cartucho" no projeto; hitboxes e marcas de colisão como linguagem gráfica de seleção.

**Logo:** o nome é provisório ("GameIDE"). Proponha 2 nomes alternativos curtos e fáceis de dizer em português e inglês, e desenhe a logo para o nome escolhido. O símbolo tem que funcionar em 16 px (favicon, ícone de app pequeno) e em 1024 px, e ser reconhecível em monocromático.

---

## 6. Ícones

Grade sugerida: 24×24 com área útil de 20 px, traço consistente, cantos coerentes com a identidade. Se a direção for pixel art, use uma grade de pixels real (por exemplo 12×12 ou 16×16 ampliada) e mantenha todos no mesmo grid. Entregue também em 16 px para a árvore de arquivos.

**Navegação e shell:** `menu` (abrir gaveta de arquivos), `more` (mais), `back`, `close`, `plus`, `search`, `gear` (configurações), `command` (paleta de comandos), `check`, `down`, `right` (chevrons).

**Execução:** `play`, `pause`, `stop`, `restart`, `bolt` (hot reload), `fullscreen`, `rotate` (girar orientação), `phone` (resolução), `scale` (modo de escala), `gamepad`, `hand` (toque), `chart` (métricas).

**Depuração:** `bug`, `continue`, `stepover`, `stepinto`, `stepout`, `breakpoint`, `breakpoint-conditional`, `logpoint`, `watch` (olho), `terminal` (console), `warn`, `error`, `info`, `target` (ir para definição).

**Editor:** `code`, `undo`, `redo`, `format`, `outline`, `pencil` (renomear), `refactor`, `comment`, `autocomplete`, `save`, `copy`, `paste`, `find-replace`.

**Arquivos e tipos:** `folder`, `folder-open`, `file`, `file-lua`, `file-cs`, `file-json`, `file-image`, `file-audio`, `file-font`, `file-shader`, `file-scene`, `file-tilemap`, `file-particles`, `file-anim`, `file-atlas`, `download` (importar), `upload` (exportar), `trash`.

**Painéis:** `scene`, `palette` (assets), `branch` (git), `box` (build), `book` (docs), `puzzle` (extensões), `community`, `problems`, `profiler`.

**Cena:** `select`, `move`, `rotate-obj`, `scale-obj`, `camera`, `collider-rect`, `collider-circle`, `collider-polygon`, `layers`, `lock`, `unlock`, `eye`, `eye-off`, `snap`, `grid`, `align-left`, `align-center-h`, `align-right`, `align-top`, `align-middle-v`, `align-bottom`, `distribute-h`, `distribute-v`, `object-rect`, `object-circle`, `object-text`, `object-empty`, `object-sound`.

**Pixel art e assets:** `pencil-px`, `eraser`, `bucket`, `eyedropper`, `line`, `rect-tool`, `ellipse-tool`, `selection`, `mirror-x`, `mirror-y`, `onion-skin`, `zoom-in`, `zoom-out`, `frame-add`, `frame-duplicate`, `loop`, `pingpong`, `slice-grid`, `pack-atlas`, `waveform`, `trim`, `fade`, `normalize`, `sfx-jump`, `sfx-coin`, `sfx-explosion`.

**Git:** `commit`, `merge`, `pull`, `push`, `fetch`, `stash`, `history`, `diff`, `conflict`, `cloud`, `key` (token).

**Build:** `android`, `apple`, `windows`, `linux`, `web`, `zip`, `sign` (assinatura), `server` (servidor de build), `artifact`.

**Frameworks:** uma marca simplificada para LÖVE, Solar2D e MonoGame que respeite as marcas originais (ou um símbolo neutro por linguagem: lua e c#, caso usar a marca não seja permitido).

---

## 7. Telas

Para cada tela: layout em 390×844, estados listados, anotações de interação. Os textos entre aspas são os rótulos reais.

### 7.1 Início (projetos)
Logo e nome. Ação principal "Novo projeto"; secundárias "Importar" (.zip/.love) e "Clonar Git". Lista "Seus projetos (N)": cada projeto mostra nome, framework (com a cor dele), data relativa ("há 2 h") e menu ⋯ (Abrir, Exportar .zip, Duplicar, Excluir). Seção "Frameworks" com os instalados.
Estados: primeiro uso (nenhum projeto: convide a começar por um template), lista com 1 e com 12 projetos, framework de um projeto não instalado, importando (progresso).

### 7.2 Novo projeto (assistente em bottom sheet)
Passo 1: escolher framework (cartões com cor, linguagem e descrição). Passo 2: escolher template, com miniatura do jogo (Vazio, Plataforma, Top-down com toque, Física, Shader; Composer multi-cena no Solar2D; Mobile touch no MonoGame). Passo 3: nome do projeto e resolução/orientação. Botão "Criar".

### 7.3 Workspace: editor de código (tela principal)
- **Barra superior:** abrir arquivos, nome do projeto + framework, busca/comandos, botão "Executar" (vira "Parar" quando rodando).
- **Faixa de abas:** rolagem horizontal, aba ativa, ponto de "não salvo", fechar; pressionar e segurar abre "Fechar outras, Fechar todas, Mostrar no explorador, Abrir como texto".
- **Editor:** números de linha, margem de breakpoints (vermelho = ativo, amarelo = condicional, vazado = desativado), sublinhados de erro, aviso e dica, linha atual do depurador destacada.
- **Barra de teclas extras** em duas linhas roláveis: linha 1 `tab ← → ( ) { } [ ] = . , : " ' + - * / < > # _ ~ ; ! & |`; linha 2: desfazer, refazer, autocompletar, buscar, comentar, formatar, outline, ir para definição, renomear, refatorar, salvar.
- **Navegação inferior** com 5 itens: "Código", "Jogo", "Cena", "Assets", "Depurar", e "Mais".

Estados: nenhum arquivo aberto; com teclado virtual aberto (mostre o que fica visível); popup de autocomplete (com ícone de tipo, detalhe e painel de documentação); tooltip de documentação ao segurar uma palavra (assinatura, descrição, parâmetros, retorno, exemplo); dica de parâmetros com o parâmetro atual destacado; diagnóstico com "Corrigir"; busca e substituição aberta; outline em bottom sheet; diálogo "Renomear 'player' para:" com contagem de ocorrências.

### 7.4 Gaveta de arquivos
Lado esquerdo, 86% da largura. Cabeçalho com nome do projeto e ações "Novo arquivo", "Nova pasta", "Importar do dispositivo". Árvore com ícones por tipo, pastas expansíveis, seleção. Pressionar e segurar: "Novo arquivo aqui, Nova pasta aqui, Nova cena, Novo sprite (pixel art), Novo tilemap, Novas partículas, Renomear / mover, Duplicar, Copiar caminho, Exportar, Definir como arquivo de entrada, Excluir". Rodapé "Todos os projetos".
Estados: projeto vazio, árvore profunda, nome longo, confirmação de exclusão.

### 7.5 Jogo (preview)
- **Barra de ferramentas:** pausar/continuar, reiniciar, parar, hot reload (ligado/desligado), resolução, girar, escala, gamepad virtual, métricas, tela cheia, informações do runtime.
- **Palco:** o jogo dentro de uma moldura de dispositivo proporcional à resolução, centralizada sobre um fundo que identifica o produto.
- **Métricas sobrepostas:** "60 FPS · 16.7 ms · 12.4 MB · 38 draws", com cor por faixa de FPS.
- **Console resumido** com as 3 últimas linhas; tocar abre o Depurar.

Estados: parado ("Executar", "Depurar desde o início"); carregando o runtime; rodando; pausado em breakpoint (barra "Pausado em main.lua:42" com continuar e passos); erro fatal (mensagem e "Ir para" a linha); gamepad virtual visível (direcional + A/B/X/Enter, translúcido); tela cheia em paisagem; seletor de resolução (grupos Projeto, Celular, Tablet, Desktop, Retro, "Personalizada…"); folha "Runtime" com tabela de recursos (hot reload, breakpoints, passos, variáveis, toque, áudio, shaders, FPS, memória, draw calls, tempo por função) e escolha "Preview web (emulado)" ou "Motor nativo"; rodando externamente ("Executando em: LÖVE nativo").

### 7.6 Cena (editor visual)
- **Topo:** nome da cena, desfazer/refazer, "Gerar código", "Testar".
- **Canvas:** grade, régua opcional, moldura da câmera na resolução do projeto, objetos selecionáveis com gizmos (mover, escalar pelos cantos e lados, girar por uma alça), colisores desenhados sobre o objeto (retângulo, círculo, polígono com pontos arrastáveis).
- **Barra de ferramentas:** selecionar, colisor, câmera, mover a vista, adicionar objeto, snap.
- **Painel inferior** com abas "Hierarquia" (árvore com arrastar para reordenar e aninhar), "Camadas" (ordem, visível, travada, opacidade, parallax), "Inspetor" (transformação, origem, cor, opacidade, sprite/frame/animação, texto, tags, propriedades personalizadas, script, colisor: tipo de corpo estático/dinâmico/cinemático, sensor, atrito, restituição, densidade) e "Cena" (tamanho, fundo, gravidade, câmera seguir/limites).

Estados: cena vazia, objeto selecionado, vários selecionados com alinhar/distribuir, editando polígono, folha "Gerar código" com o trecho de uso e "Copiar", framework sem gerador.

### 7.7 Assets (navegador)
Grade de miniaturas com filtros por tipo (Imagens, Atlas, Animações, Tilemaps, Partículas, Fontes, Áudio, Shaders), busca, "Importar", ação "Copiar código de carregamento" para o framework ativo. Estados: vazio, muitos itens, item selecionado com detalhes.

### 7.8 Editor de pixel art
Canvas com zoom por pinça e grade de pixel, ferramentas (lápis, borracha, balde, conta-gotas, linha, retângulo, elipse, seleção/mover, espelho X/Y), paleta (cor primária e secundária, importar .hex/.gpl), camadas, linha do tempo de frames com onion skin, "Exportar PNG". Pense no uso com o polegar: ferramentas ao alcance na parte inferior e cor atual sempre visível.

### 7.9 Spritesheet e atlas
Fatiar por grade (largura, altura, margem, espaçamento) ou detecção automática; empacotar várias imagens com prévia do atlas e eficiência (%); exportar para LÖVE (quads), Solar2D (imageSheet) e MonoGame.

### 7.10 Animação 2D
Lista de clipes, frames em linha do tempo, fps, loop/pingpong, prévia tocando em loop.

### 7.11 Tilemap
Canvas do mapa, seletor de tileset, camadas (incluindo colisão e objetos), pincel, balde, borracha, importar/exportar Tiled.

### 7.12 Partículas
Prévia animada no topo; parâmetros agrupados abaixo (emissão, vida, velocidade, ângulo, gravidade, tamanho ao longo do tempo, cores ao longo do tempo como gradiente de paradas, blend). Mostre como editar curvas e gradientes no toque.

### 7.13 Fontes
Prévia do TTF/OTF com texto editável; gerador de bitmap font (caracteres, tamanho, contorno, sombra) com prévia do atlas.

### 7.14 Áudio
Forma de onda com seleção para recortar, fade in/out, normalizar, tocar; gerador de efeitos retrô com predefinições (Pulo, Moeda, Explosão, Tiro, Power-up) e controles.

### 7.15 Shaders
Código acima e prévia ao vivo abaixo (com divisor arrastável); uniforms editáveis (tempo, textura de exemplo, cores, números); erro de compilação na linha.

### 7.16 Depurar
Controles no topo (continuar, pausar, passos, reiniciar, parar). Seções recolhíveis: "Pilha de chamadas", "Variáveis" (árvore com tipos e valores), "Observar" (watches), "Breakpoints" (por arquivo, com condição e logpoint), "Console" (filtros por nível com contagem, busca, repetições ×N, links arquivo:linha, campo de REPL com histórico).
Estados: sem jogo rodando; rodando; pausado em breakpoint; exceção com pilha expandida.

### 7.17 Problemas
Lista agrupada por arquivo com severidade, mensagem e linha; filtros; "Analisar projeto"; ação "Corrigir" quando houver. Estado vazio positivo, sem exageros.

### 7.18 Profiler
Gráficos em tempo real (FPS, tempo de quadro com update/draw, memória, draw calls, memória de textura), botão "Gravar" com resumo (FPS médio, 1% mínimo, p99), tabela de funções ordenável (chamadas, total ms, próprio ms), exportar. Mostre o caso em que o runtime não fornece uma métrica.

### 7.19 Git
Status com arquivos modificados, adicionados e excluídos; diff (unificado no celular, lado a lado no tablet); campo de commit; histórico; branches (criar, trocar, mesclar); pull/push com progresso; conflito com escolha "nosso / deles"; configurar token do GitHub.

### 7.20 Comunidade
Abas "Extensões", "Templates", "Bibliotecas"; card com nome, autor, descrição, framework, versão, "Instalar" / "Instalado"; detalhes; erro de rede.

### 7.21 Build
Lista de alvos do framework (Android APK, Android AAB, Windows, macOS, Linux, Web, .love/.zip) com indicação "no app", "toolchain local" ou "servidor"; formulário de opções (versão, versionCode, ícone, keystore e senha guardada com segurança); execução com progresso e log ao vivo; artefatos para baixar ou compartilhar; histórico; erro "servidor de build não configurado".

### 7.22 Extensões, Configurações, Documentação, Paleta de comandos
- **Extensões:** instaladas (frameworks e ferramentas), "Instalar por URL", "Explorar comunidade".
- **Configurações:** "Projeto" (nome, arquivo de entrada, resolução, orientação, package id, versão), "Editor", "Preview", "Build", "Git", "Aparência".
- **Docs:** busca na API, lista com nome qualificado (ex. `love.graphics.draw`) e descrição; detalhe com assinatura, parâmetros, retorno, exemplo, "Inserir no código", "Abrir doc oficial".
- **Paleta de comandos:** busca única por comandos, painéis e arquivos.
- **Menu "Mais":** grade com os painéis que não cabem na barra inferior.

### 7.23 Feedback do sistema
Toasts (info, aviso, erro com ação "Ir para"), barra de progresso, diálogo de confirmação ("Excluir o projeto 'Meu Jogo' e todos os arquivos? Não pode ser desfeito."), prompt de texto, bottom sheet de escolha com filtro.

---

## 8. Componentes

Botões (primário, secundário, discreto, perigo, só ícone), barra superior, navegação inferior com item ativo, abas, item de árvore, campo de texto, select, interruptor, controle deslizante numérico, seletor de cor, chips de filtro, cartão de projeto, linha de lista com ação, bottom sheet, diálogo, toast, popup de autocomplete, tooltip de documentação, barra de teclas extras, gizmos da cena, régua de linha do tempo, gráfico pequeno (sparkline) e gráfico de linha do profiler.

---

## 9. Movimento

Durações curtas (120–200 ms), easing sem quique. Transições de painel sem deslocamento exagerado. A gaveta desliza da esquerda e o bottom sheet sobe de baixo. Feedback tátil sugerido para executar, parar e breakpoint. Com "reduzir movimento" ligado, tudo vira corte seco.

## 10. Critério de sucesso

Alguém que faz jogos 2D olha a tela inicial e o editor e reconhece uma ferramenta feita para o mundo dele. A interface não parece um template de dashboard. Um print sem logo ainda seria reconhecível como GameIDE. Tudo continua legível e tocável com uma mão num celular de 6 polegadas.
