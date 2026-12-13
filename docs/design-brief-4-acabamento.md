# Pedido ao agente de design, rodada 4: acabamento das interfaces dos jogos no celular

O usuário instalou os três jogos no celular dele e achou defeitos de acabamento que **não podem passar**:
- **Vale do Orvalho:** o X de fechar da mochila está desalinhado; a letra "P" de "para" sai para fora da caixa; o botão de contexto corta o texto ("Dormir" aparece como "ormir").
- **Ecos de Sumirê:** o toque não funcionava por um erro de Lua 5.1 (`table.unpack`), já corrigido. A interface ainda não foi revisada no aparelho.
- **Coroa de Ferrugem:** não foi revisado no aparelho.

Sua tarefa é uma **auditoria visual rigorosa, tela por tela, no aparelho real**, seguida das correções.

## Aparelho e acesso
- **Celular:** Xiaomi (onyx), Android 17, tela de **2772 × 1280** em paisagem (proporção ~21:9), **520 dpi** (3,25 px por dp), com câmera no centro superior em retrato (nas laterais em paisagem) e barra de gestos.
- **Conectado por adb Wi-Fi:** `C:\Android\Sdk\platform-tools\adb.exe -s 192.168.30.69:33611`.
  - Captura: `adb exec-out screencap -p > tela.png` (pelo bash; o PowerShell corrompe o PNG).
  - Toque: `adb shell input tap X Y`; arrasto: `adb shell input swipe X1 Y1 X2 Y2 ms`; voltar: `adb shell input keyevent 4`.
  - Abrir: `adb shell monkey -p <pacote> -c android.intent.category.LAUNCHER 1`. Pacotes: `com.gameide.valedoorvalho`, `com.gameide.ecosdesumire`, `com.gameide.coroadeferrugem`.
  - **Um processo por vez no celular.** A sessão do Vale do Orvalho também está usando o aparelho; combine com ela (ou com o usuário) antes de assumir.
- **Para gerar e instalar APKs novos** (scripts prontos, sem precisar entender a toolchain):
  - Vale: copie o jogo extraído para `C:\Android\work\love-android\app\src\embed\assets\` (sem `game.love`; `main.lua` na raiz, mantendo `.gitkeep`) e rode `powershell -ExecutionPolicy Bypass -File C:\Android\rebuild-vale.ps1`.
  - Ecos: copie os arquivos alterados para `C:\Android\stage\ecos\` e rode `C:\Android\rebuild-ecos.ps1`.
  - Coroa: rode `C:\Android\rebuild-coroa.ps1` (ele lê direto de `games/coroa-de-ferrugem`).

## O que auditar (em cada jogo)
Abra **todas** as telas e estados:
- título e menus;
- HUD em jogo;
- inventário, mochila e todas as suas abas;
- loja (comprar e vender), fabricar, amigos e detalhe;
- mapa, diálogos curtos e longos (com retrato);
- pesca, mina, fim do dia, opções, pausa;
- game over e tela final, carregar e salvar;
- controles de toque (joystick, botões, contexto) e os avisos.

Para cada tela, capture, recorte cada painel e amplie (vizinho mais próximo, 4×). Confira:
1. **Nenhum texto fora da caixa ou cortado.** O texto cabe na área útil do painel com margem interna consistente. Quando não cabe, quebre a linha, abrevie com critério ou ajuste o tamanho. Isso vale também para valores grandes (dinheiro em milhares, nomes longos, traduções).
2. **Alinhamento no grid de pixel.** Botões de fechar com a mesma margem do canto em todos os painéis; ícones centralizados nos slots; colunas alinhadas.
3. **Espaçamento consistente** entre itens irmãos e o mesmo padding em painéis do mesmo tipo.
4. **Área de toque** de pelo menos 48 dp (cerca de 156 px neste aparelho) nos controles e botões, sem sobreposição entre eles nem com a área de gesto do sistema.
5. **Uso da tela larga.** Hoje sobram faixas pretas ou bege nas laterais em 21:9. Proponha e aplique: estender o cenário ou a largura virtual e posicionar os controles nas margens, respeitando o recorte da câmera.
6. **Legibilidade:** contraste, tamanho mínimo do texto no celular e estados pressionado e desativado visíveis.
7. **Consistência entre jogos:** cada jogo tem a própria identidade, mas a mesma qualidade de acabamento.

## O que entregar
- **Correções aplicadas.** Código de UI dos jogos e, quando for o caso, a arte (molduras 9-slice com área de texto segura, botões, ícones), gerada pelo seu script em `scripts/game-art/`. As sessões de cada jogo (Vale, Ecos, Coroa) estão disponíveis para implementar o que você especificar, se preferir só desenhar e especificar.
- **Guia de layout por jogo** (`games/<jogo>/docs/UI.md`): margens, paddings, tamanhos de fonte, área útil de cada painel, regras de quebra de texto e posições dos controles por proporção de tela (16:9, 19.5:9, 21:9 e tablet 4:3).
- **Antes e depois** de cada defeito em `games/<jogo>/docs/android/`.
- **Uma checagem automática** no modo de teste de cada jogo, que percorra as telas em várias resoluções e falhe se algum texto ultrapassar o retângulo do seu painel.

## Restrições
- Arte e licenças: CC0 e gerada pelo seu script, como nas rodadas anteriores.
- Lua dos jogos: **Solar2D = Lua 5.1, LÖVE = LuaJIT**. Não use `//`, `table.unpack` sem fallback, operadores bit a bit nativos nem `goto` no Solar2D. O preview da IDE é Lua 5.4 e aceita coisas que o aparelho rejeita, então **valide sempre no aparelho**.
- Nada de commit; o commit é feito pela sessão principal.
