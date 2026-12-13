# GameIDE

## Direção visual

**Vale do Broto · adotada.** Uma fase de plataforma ao anoitecer apresenta o robô Broto, cujo visor e duas folhas também formam a marca de 16 px. O cenário aparece na abertura e nas miniaturas, deixando o código, os painéis e o jogo com o máximo de área útil.

Azul-tinta `#101320`, azul de painel `#191E2E`, verde-água `#5EF2BE`, âmbar `#FFBB62` e branco `#F3F6FF`. Atkinson Hyperlegible na interface e JetBrains Mono no código. A assinatura são os mesmos degraus dos sprites nos botões principais e nas etiquetas dos projetos.

**Cartucho.** Cada projeto teria uma capa de cartucho com o recorte do seu framework. Uma faixa de contatos dourados marcaria as abas abertas. Azul-petróleo `#11262B`, branco `#F0F5F8` e ouro `#FFBE48`, com IBM Plex Sans e IBM Plex Mono.

**Mesa de cena.** Molduras de câmera delimitariam a área de trabalho e as miniaturas de cada fase. Uma alça quadriculada identificaria todos os elementos arrastáveis. Marinho `#121C35`, ciano `#75D6F5`, coral `#FF8278` e branco `#F3F7FC`, com Source Sans 3 e Source Code Pro.

A primeira proposta permite reconhecer o produto pelo personagem no ícone, nos templates e na execução. O nome GameIDE mantém a identificação do aplicativo instalado. As alternativas de nome são **Piko** e **Tileo**.

## Marca e recursos

- `public/brand/` contém o logotipo vetorial em cor, claro e monocromático, o símbolo, o favicon de 32 px e as marcas simplificadas dos frameworks. Preservar as proporções. Usar o símbolo sozinho em larguras menores que 130 px.
- `app.svg` é opaco e mede 1024 × 1024. As camadas adaptativas ficam em `android-background.svg`, `android-foreground.svg` e `android-mono.svg`. Para regenerar os ícones nativos, usar `node node_modules/@tauri-apps/cli/tauri.js icon public/brand/icons.json -o src-tauri/icons`. Depois, exportar `ios/AppIcon-512@2x.png` em RGB de 24 bits, sem canal alfa.
- Os panoramas medem 224 × 86 e 440 × 86 pixels, as miniaturas 80 × 48. O navegador amplia com amostragem de vizinho mais próximo.
- Os ícones de ferramentas e arquivos compartilham uma grade de 12 × 12. Use `icon(nome)` de `src/ui/dom.ts`. As extensões podem usar `registerPixelIcon` com 12 linhas de 12 caracteres ou reutilizar os nomes existentes. A árvore usa 16 px e a navegação usa 24 px. Ícones sem rótulo precisam de um nome acessível em português.

## Tokens

`src/ui/tokens.json` define os temas, a função das cores, tipografia, espaçamentos, tempos e dimensões. `src/ui/theme.ts` aplica os valores na inicialização e ao mudar de tema ou projeto. As duas famílias são distribuídas com o app via Fontsource. O texto usa 15 px e entrelinha 1,4. O código começa em 14 px com entrelinha 1,55 e permite mudar tamanho, quebra de linha e ligaduras.

`--fw` recebe o acento da extensão em hexadecimal. O algoritmo mistura a cor com branco no tema escuro ou preto no claro em passos de 1% até obter contraste de 4,5 para 1 sobre `--raised`. `--on-fw` usa tinta ou branco conforme o contraste. Para seleção suave, use 8% a 14% do acento sobre a superfície. Sob o ponteiro, o botão mantém 92% do acento. O estado pressionado mantém 86%. Reservar `--run`, `--err`, `--warn` e `--info` para estados funcionais. Fundos são sólidos. Grades e xadrez usam tiles SVG.

## Telas e toque

Referência vertical de 390 × 844 px. O conteúdo respeita as áreas seguras e rola dentro dos painéis. A abertura tem margem lateral de 18 px e divide projetos e frameworks em colunas a partir de 820 px.

| Área | Medidas e interação |
|---|---|
| Início | Cabeçalho de 76 px. Novo projeto inicia três etapas. A miniatura pula para a configuração e uma linha de framework abre seus templates. Segurar o projeto ou tocar no menu abre as ações. |
| Criação | A folha apresenta framework, template e configuração. A orientação troca os eixos da resolução no manifesto. A resolução interna definida em código pelo jogo continua independente. |
| Código | Barra de 56 px, abas de 44 px, duas fileiras roláveis de 44 px e navegação de 64 px. Segurar uma aba abre ações. Segurar uma palavra consulta a API. Tocar na margem alterna o breakpoint. |
| Teclado | O app acompanha a altura visual do navegador. Até 540 px de altura em retrato compacto, a navegação cede espaço ao editor em foco. As duas fileiras permanecem acessíveis. |
| Arquivos | Gaveta de 86% até 360 px. Toque abre ou expande. Pressão de 450 ms abre ações e deslocamento maior que 10 px cancela a pressão. |
| Jogo | O palco usa uma grade de 24 px e mantém a proporção do dispositivo. A barra rola horizontalmente. O console leva à depuração. A folha Runtime reúne recursos, opções disponíveis e notas recolhíveis. |
| Cena | Seleção no palco, alças de transformação, botão de adição e painel inferior com hierarquia, inspetor, camadas e cena. |
| Assets | Busca, tipos filtráveis e miniaturas. Segurar um arquivo mostra ações e código de carregamento. |
| Pixel art | Ferramentas e paleta abaixo do canvas. A cor selecionada permanece visível durante a rolagem horizontal. |
| Atlas, animação e tilemap | A prévia divide espaço com ferramentas, controles de grade, quadros e camadas. Ações secundárias ficam nas barras roláveis. |
| Partículas | Arraste o emissor e os pontos da curva de tamanho. As setas ajustam cada ponto em 0,05. Cada amostra de cor e opacidade ocupa uma posição da vida da partícula. |
| Fontes e áudio | Prévia de caracteres ou forma de onda sobre os parâmetros. Os controles numéricos ligam a barra deslizante ao valor digitável. |
| Shaders | Código acima, prévia abaixo. Arraste o divisor de 44 px ou use as setas para ajustar a prévia entre 16% e 74%. |
| Depurar, problemas e profiler | Controles de execução, filtros, console, gráficos e gravação dependem dos recursos do motor ativo. |
| Git, comunidade, build e extensões | Acesso em Mais. Abas, ações de instalação, lista de alvos, progresso e histórico usam as superfícies e os estados compartilhados. |
| Preferências, documentação e comandos | Acesso em Mais. A busca superior reúne comandos, painéis e caminhos. O tema também pode ser trocado no início. |

## Componentes e estados

As folhas e diálogos de `src/ui/sheets.ts` prendem a navegação por Tab, aceitam Escape e restauram o foco. A gaveta desliza em 200 ms e a folha sobe 16 px em 180 ms. O sistema corta as animações com movimento reduzido. O toque em execução, parada ou breakpoint usa vibração curta quando o dispositivo permite.

| Componente | Normal e pressionado | Foco, indisponibilidade e retorno |
|---|---|---|
| Botão, aba e item da árvore | Alvo de referência de 44 px. Primário usa o acento, secundário usa a superfície elevada. Seleção por cor e sublinhado ou fundo. | Contorno de 2 px. Botão desativado com opacidade reduzida. Ação de exclusão usa a cor de erro e confirmação. |
| Texto, seleção, interruptor, número e cor | Rótulo adjacente. Campos sobre a tinta. Interruptor com posição e cor. | Foco no contorno, limites numéricos no controle e mensagem de validação no formulário. |
| Criação, importação e execução | A ação de criar é bloqueada enquanto grava. A importação informa o avanço. | Erro textual, aviso ou progresso. Erros de execução podem levar à linha de origem. |
| Sugestões, documentação e busca | Lista rolável, seleção pelo acento e documentação abaixo das sugestões em telas estreitas. | Teclado físico e toque. A busca sem resultados mostra um estado vazio. |
| Canvas, linha do tempo e gráficos | Alças e quadros selecionados usam o acento. Métricas usam números monoespaçados. | As ferramentas refletem a seleção, o histórico e os dados disponíveis no runtime. |

## Painéis e fluxos da segunda rodada

No celular, abra **Mais** e escolha um painel. A barra superior usa o ícone da função, o título em 19 px, uma seta para o último painel e até duas ações. Os painéis da navegação principal conservam o nome do projeto. A partir de 820 px, a árvore fica fixa e o editor pode dividir a área com o preview ou uma ferramenta. **Dividir a tela** grava a preferência em `ui.split`.

### Revisão das extensões

| Área | Divergência encontrada | Padrão aplicado |
|---|---|---|
| Git, Depurar, Problemas, Profiler e Build | Os textos vazios não indicavam como começar. | Ilustração do Broto em pixel art, título, uma frase e uma ação. Ações secundárias aparecem depois da principal. |
| Git, Comunidade e Build | Abas com alturas, tipografia e seleção diferentes. Os requisitos de build competiam com o formato. | Alvos de 44 px, rótulos de 14 px, seleção na cor do framework e rolagem horizontal. O destino de build fica em etiqueta própria e os requisitos abrem por toque. |
| Depurar, Profiler e motores nativos | Controles compactos, títulos e colunas de métricas variavam conforme a ferramenta. | Cabeçalhos de seção com altura para toque, ações agrupadas e colunas adaptáveis. O painel nativo depende do host. |
| Cena, pixel art, atlas, animação, tilemap, partículas, fontes, áudio e shaders | Campos pequenos e barras de ferramentas competiam pelo espaço do canvas. | Inspetor rolável, controles de toque e seleção com o acento do projeto. Grades, alças, amostras e linhas do tempo mantêm a escala do conteúdo. |
| Lua, C# e GLSL | O tema do editor tinha cores próprias. Sugestões e documentação cobriam as teclas auxiliares. | Os dois temas usam `keyword`, `literal`, `string`, `symbol`, `call` e `variable` de `tokens.json`. A lista e a documentação se ajustam à altura disponível acima das teclas. |

### Como usar os novos fluxos

- **Build e Play Store.** Abra **Build**, selecione **Play Store** e verifique o alvo Android, o formato, a versão e as permissões. Em **Keystore**, crie ou importe um arquivo PKCS#12, guarde a chave e baixe uma cópia antes de confirmar o backup. Mantenha a senha em outro local. A análise local orienta o preparo do pacote. O envio ao Play Console é manual. Em caso de falha, abra o trecho destacado do log e confira a causa provável e a correção. O servidor usa o [protocolo de build](src/tools/build/SERVER_PROTOCOL.md).
- **Preview.** Em **Jogo**, escolha uma moldura, ative a área segura e gire o aparelho. O perfil 22∶9 permite revisar botões próximos ao recorte. A moldura simula a geometria da tela. Quando a barra encolhe, abra **Mais opções do jogo** para encontrar as ações que passaram para o menu.
- **Cena e controles.** Insira um joystick, botões A e B, pausa ou uma zona de toque. Arraste o objeto e suas alças e confira a área de resposta. Abra **Mapa de controles** em **Mais** para associar ações a teclas, gamepad e toque. Teste os vínculos e gere o módulo para integrar ao jogo.
- **Terrenos.** No tilemap, escolha o terreno e configure os recortes do tileset para as combinações de vizinhos. Ao pintar ou apagar, confira as bordas recalculadas.
- **Prefabs e scripts.** Salve o objeto selecionado como prefab e toque nele na biblioteca para inserir uma instância. O inspetor marca propriedades alteradas. Use **Aplicar ao prefab** para atualizar a origem ou **Reverter** para retomar os valores dela. Os atributos exportados pelo script ficam agrupados no inspetor.
- **Preview remoto.** Em rede local de confiança, execute `npm run build` e depois `npm run preview -- --host 0.0.0.0`. Abra o app nesse servidor, escolha **Mais › Preview remoto** e gere o QR. Quem possuir o link poderá baixar o jogo durante a sessão. A conexão HTTP não é criptografada. O servidor Vite mantém o pacote em memória, com limite de 32 MiB. Pare a sessão ao terminar. Ela expira após dez minutos sem comunicação da IDE. Hospedagem estática isolada não inclui esse serviço.
- **Assistente de IA.** Selecione um trecho antes de abrir o assistente ou peça uma explicação no console. Os atalhos offline usam regras locais. Para conversar com um modelo, habilite o Ollama no dispositivo e permita a origem do app. Revise a diferença antes de aplicar a sugestão ao arquivo.
- **Aprendizado e recuperação.** Escolha o framework na primeira visita. Em **Mais › Tutoriais**, siga as instruções sobre o editor. Ao reabrir o projeto, revise rascunhos locais de arquivos de texto antes de restaurar ou descartar. Se o original tiver mudado, a recuperação cria uma cópia numerada.

### Arquivos para reutilização

Os ícones adicionais ficam em `src/ui/roadmap-icons.ts`. O [kit visual](docs/GameIDE-rodada-2.zip) contém os SVGs em 16 e 24 px e uma galeria offline em `index.html`. As [cinco capturas de loja](docs/loja/) têm 1080 × 1920 px e usam uma amostra jogável do Vale do Orvalho. Importe `amostra/Vale-do-Orvalho-demo.love` do kit, execute e toque no pomar para regar. Cada pasta em `games/` inclui arte e licença. O [guia da cartógrafa](games/vale-do-orvalho/ASSETS_LICENSES.md) descreve a paleta e a reconstrução da arte. Para conferir as grades e os quadros, execute `node scripts/game-art/verify.mjs`.
