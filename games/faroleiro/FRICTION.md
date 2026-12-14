# Atritos da IDE: Faroleiro

Registro dos atritos e bugs da GameIDE encontrados ao fazer o Faroleiro **dentro** da IDE: preview web na porta 5191, editores de tilemap, pixel art, partículas, shaders e efeitos, depurador, profiler, painel Problemas e Build. Nada foi corrigido no core nesta rodada.

Gravidade: **A** bloqueia ou engana · **M** atrasa · **B** incômodo.

### 1. A ferramenta de objetos do tilemap cria objetos 0×0 com um toque (A)
1. No `niveis/1-05.tilemap.json`, escolha a camada **Peças** e a ferramenta "Objetos (criar/mover)".
2. Toque (sem arrastar) num ponto vazio do mapa.
3. Um objeto sem nome, de 0×0, é criado e salvo. Uma sequência de toques criou 26 objetos fantasma, como `{"name":"","width":0,"height":0}`.

O jogo leu cada um como uma peça sem tipo. Removi os objetos à mão. **Sugestão:** um toque sem arrasto deve só selecionar; objetos de 0×0 não deveriam ser criados ou deveriam ganhar o tamanho de 1 tile.

### 2. Eventos de ponteiro chegam ao editor de uma aba escondida (A)
Com duas abas de editor abertas (tilemap atrás, pixel art na frente), `document.querySelector('canvas.ak-view')` devolve o canvas do tilemap escondido. Os toques foram aplicados a ele **sem nenhum aviso visível** e criaram os objetos do item 1. Uma automação ou um leitor de tela pode editar o arquivo errado. **Sugestão:** os editores de abas inativas devem ignorar ponteiro, ou o canvas deve sair do DOM ou ficar `inert`.

### 3. O editor de tilemap não edita as propriedades do mapa (M)
A aba **Mapa** oferece tamanho, cor de fundo e tilesets, mas não as `properties` do mapa. Cada nível guarda nelas `nome`, `par`, `dica`, `mare` e `ciclo`. Para marcar `editado: true` foi preciso editar o JSON à mão. As propriedades de **objeto** e de **tile** já são editáveis; as do mapa são as únicas que faltam.

### 4. Editor de shaders: uniform de tempo só em inglês, padrões fixos em 0,5 (M)
- Só uniforms com "time" no nome recebem o tempo automaticamente (`autoBinding` em `glsl.ts`). `extern number tempo;` fica parado em 0,5.
- Todo `float`/`vec2` começa em 0,5. No brilho, `texel` = (0,5; 0,5) amostra meio canvas de distância e o preview fica irreconhecível até se digitar 0,004.

**Sugestão:** aceitar nomes em português (`tempo`) e ler valores padrão de um comentário, por exemplo `extern vec2 texel; // = 0.004, 0.007`.

### 5. Gerador de efeitos: exporta um por vez, a 44,1 kHz (M)
O atrito 13 do Vale continua: ainda não existe exportação em lote. Exportei 6 dos 18 efeitos pelo botão **Exportar**. O resto saiu de `tools/gera-sons.mjs`, que importa o sintetizador da própria IDE (`src/tools/audio/dsp.ts`) com o *type stripping* do Node 24. O botão grava a 44,1 kHz mono, o dobro do necessário para efeitos 8-bit (`sino.wav`: 143 KB contra 72 KB a 22 kHz). **Sugestão:** "Exportar todos" e uma opção de taxa de amostragem.

### 6. Editor de partículas: o controle deslizante arredonda o valor do campo (B)
A Gravidade Y de `vagalumes.particles.json` é -1,5. O campo numérico mostra -1,5, mas o controle deslizante ao lado fica em -1, porque o passo é inteiro. Mexer no controle deslizante perde a fração sem aviso. **Sugestão:** passo derivado da faixa (0,1 abaixo de 10).

### 7. O dev server recarrega a IDE quando outra sessão grava um `.html` no repositório (A)
Durante o trabalho, o log do Vite mostrou `page reload media/estudio-aurora/producao/sessao.html`. Era um arquivo de outra linha de produção, sem relação com o jogo. Qualquer `.html` novo na raiz do Vite recarrega a página da IDE e perde abas e o jogo em execução. Com várias sessões em paralelo, o servidor também ficou lento: o `index.html` levou 18 s e a primeira carga levou cerca de 90 s. **Sugestão:** `server.watch.ignored` para `media/**`, `games/_builds-android/**` e `src-tauri/gen/**`.

### 8. Com o painel do navegador escondido, preview e editores param (M)
Com o app sem mostrar a sessão, o `requestAnimationFrame` do preview não roda (0 quadros) e os editores não redimensionam o canvas. Para testar o jogo no runtime web chamei `__gideLove.loop()` à mão e gravei o canvas com o `vfs` da própria IDE. **Sugestão:** um modo "sem tela" no preview (`preview.step(n)` + `preview.capture()`) para automação e para gravar vídeo quadro a quadro.

### 9. O REPL do runtime ignora breakpoints (B)
Uma chamada como `J.acionarPeca(2)` pelo REPL não parou no breakpoint de `luz.lua:144`. O mesmo lance disparado por um toque no canvas parou, com pilha completa até `jogo.lua:242`. Faz sentido técnico, porque o REPL roda fora do *job* de quadro, mas não está documentado. Esperei a pausa à toa até entender.

## O que funcionou bem
- **Tilemap:** abriu os 30 níveis gerados por script, com camadas e tileset. O pincel **Pintar terreno** ("Ilha", 16 peças) ajustou as ilhas do 1-05 e salvou no disco sozinho. As propriedades por tile do tileset (`encaixe`, `terreno`) aparecem como caixas de seleção ao lado de Sólido/Água. Os objetos da camada **Peças** mostram o sprite da peça (`properties.sprite`) e as propriedades `orientacao`/`gira` no inspetor.
- **Pixel art:** o retoque da faroleira (cinto e aba do chapéu, nos 4 quadros) foi gravado direto no PNG.
- **Partículas:** os vaga-lumes ganharam mais emissão, velocidade e área, salvos no `.particles.json` que o jogo lê.
- **Shaders:** o editor reconheceu os uniforms (`texel`, `forca`, `tempo`), compilou o `effect()` do LÖVE e a edição do halo (2.2 → 2.4) foi salva. O mesmo arquivo roda no LÖVE nativo e no runtime web (Canvas2D + WebGL).
- **Depurador:** um breakpoint em `src/game/luz.lua:144` pausou com a pilha `luz.tracar ← tabuleiro:recalcular ← tabuleiro:jogar ← jogo.jogar ← acionarPeca ← soltar`. Os locais (`segs`, `recebido`, `pilha`…) apareceram, e o avaliador respondeu `"4 segmentos, passos=13"`.
- **Profiler:** no 3-10, o runtime web teve quadro mediano de 10,4 ms (p95 de 12,8 ms). A função Lua mais cara foi `vista:atualizar`.
- **Problemas (lint):** 0 erros e 0 avisos em 25 arquivos Lua. A checagem LuaJIT também não achou nada.
- **Build:** o `.love` saiu em 0,4 s (2,5 MB, 116 arquivos) com as exclusões do `gameide.json`, e roda no `love.exe` 11.5.
- **Runtime web:** os 30 níveis foram resolvidos pelo REPL no preview, todos chegaram à vitória e não houve erro no console. Image font UTF-8, canvas, `add`/`premultiplied`, shader em canvas, partículas e WAV funcionam como no nativo.
