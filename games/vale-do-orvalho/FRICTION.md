# Atritos da IDE — Vale do Orvalho

Registro de cada atrito ou bug da GameIDE encontrado ao construir o jogo **dentro** da IDE
(preview web na porta 5183, LÖVE nativo 11.5). Nenhum foi corrigido nesta rodada: nenhum era
trivial dentro de `src/extensions/love2d` ou `src/runtime/lua`.

Gravidade: **A** bloqueia ou engana · **M** atrasa · **B** incômodo.

## Situação após a rodada 2 da IDE (13/12)
| # | Atrito | Situação |
|---|---|---|
| 1 | `repo.open` não saía da tela inicial | **resolvido** (abre direto no editor) |
| 2 | Ponte 500 em arquivos temporários | **resolvido** (404 e temporários ignorados) |
| 3 | Toasts de hot reload empilhados | **resolvido** (reload em lote; docs/builds/tools/.md não reiniciam) |
| 4 | Autotile só 3 terrenos/16 máscaras | **resolvido**: terrenos vêm do tileset, blob de 47. Mapas do jogo convertidos para os terrenos finais (`tools/converte-mapas.mjs`) e editados no editor (lago da fazenda ampliado com o pincel de terreno; a colisão da água foi atualizada sozinha pela propriedade "sólido") |
| 5 | Objetos sem sprite no tilemap | **resolvido** (casas, árvores e objetos aparecem pelo `properties.sprite`) |
| 6 | JSON compactado ao salvar | **resolvido** (2 espaços, uma linha do mapa por linha) |
| 7 | `.love` incluía `builds/` | **resolvido** (exclusões padrão por projeto; acrescentei `src/dev/**`, `assets/mundo/mapas/**`, `*.sfx.json`) |
| 8–11 | breakpoint, tour, console Lua, hot reload de objetos | abertos (ver abaixo) |

---

### 1. `repo.open` na tela de projetos abre o projeto, mas a tela não muda (A)
1. Abra a IDE limpa (`localStorage` sem `gameide.lastProject`), na tela "Seus projetos".
2. No console: `await gameide.shell.runCommand('repo.open','vale-do-orvalho')`.
3. A notificação diz "N arquivo(s) sincronizado(s)" e `gameide.project.root` aponta para o jogo, mas a tela inicial continua lá.
4. Só aparece o workspace depois de recarregar a página (aí `lastProject` abre direto).

Causa provável: `repo-games` chama `ctx.project.open()`, mas quem troca a tela inicial pelo workspace é o callback do `ProjectsScreen` em `main.ts`. O comando deveria emitir o mesmo evento (ou `main.ts` deveria ouvir `project:opened`).

### 2. Ponte de jogos responde 500 para arquivos temporários de outros programas (M)
1. Com o jogo aberto na IDE, edite um arquivo de `games/vale-do-orvalho/src/` com `sed -i` (ou outro editor que grava via arquivo temporário).
2. O watcher avisa a IDE sobre `src/ui/sedXXXXXX`, a IDE faz `GET /_gameide/games/<id>/file?path=src/ui/sedXXXXXX` e recebe **500** (o arquivo já sumiu).
3. O console do navegador acumula `Failed to load resource: 500`.

Sugestão: a ponte deve responder 404 para arquivo inexistente e a ferramenta ignorar 404 em silêncio; o watcher pode ignorar nomes temporários conhecidos (`sed*`, `*.tmp`, `*~`, `.#*`).

### 3. Toasts "Hot reload aplicado" empilham às dezenas (B)
1. Abra o jogo pelo `repo.open` (ou altere vários arquivos no disco de uma vez).
2. Cada arquivo sincronizado gera um toast "Hot reload aplicado"; com ~300 arquivos, a coluna de toasts cobre o editor por vários segundos.

Sugestão: agrupar ("Hot reload: 37 arquivos") ou suprimir durante a sincronização inicial.

### 4. Autotile do editor de tilemap: só 3 terrenos fixos e 16 máscaras (A)
- `src/tools/tilemap/autotile.ts` só conhece `grass`, `dirt` e `water`. O jogo precisa de areia, caminho de pedra, terra arada seca/molhada, paralelepípedo… Hoje esses viram tiles "soltos" pintados à mão.
- Só há máscaras de 4 vizinhos (16 peças). A arte final do agente de design já entrega conjuntos **blob de 47 peças** (`assets/tileset.json`, campo `blob`) que o editor ignora.
- A borda do mapa conta como "não conectado": água encostada na borda ganha margem de areia que não existe. O gerador de rascunho (`tools/gera-mapas.mjs`) trata borda como conectada; ao repintar perto da borda no editor, o editor desfaz isso.

Sugestão: terrenos definidos pelo tileset (lista livre de ids), máscara de 8 vizinhos (blob 47) e opção "borda conecta".

### 5. Objetos do tilemap não mostram sprite (M)
1. Abra `maps/fazenda.tilemap.json`.
2. Objetos com `properties.sprite` (casa, árvores, caixa de envio, cama…) aparecem só como retângulos com o nome. Não dá para ver o mapa como o jogo vê nem posicionar uma árvore pelo desenho.

Sugestão: se o objeto tiver `sprite`/`atlas`+`frame`, desenhar o frame (o editor de cena já sabe desenhar atlas). Isso é o "prefab" do roadmap.

### 6. Editor de tilemap regrava o arquivo inteiro compactado (B)
O rascunho gerado é JSON indentado; ao salvar uma única pintura pelo editor, o arquivo vira uma linha só. O `git diff` fica ilegível. Sugestão: manter a indentação original, ou pelo menos uma linha por linha de tiles.

### 7. Build `.love`: a saída vai para `builds/` e entra no build seguinte (M)
1. Painel Build → Arquivo .love → Gerar build → **No projeto** (salva em `builds/Vale-do-Orvalho.love`).
2. Gere de novo: `builds/` não está excluída por padrão, então o `.love` anterior entra no novo pacote (cresce a cada build).
3. Também não há exclusões padrão para `docs/`, `tools/`, `*.md` de desenvolvimento.

Sugestão: excluir `builds/**` sempre; sugerir `docs/**, tools/**` no campo "Excluir".
Usei: `builds/**, docs/**, tools/**, FRICTION.md, README.md, src/dev/**, assets/mundo/mapas/**`.

### 8. Margem de breakpoint difícil de acertar no editor (B)
Tocar no número da linha não cria breakpoint; é preciso acertar a faixa estreita à esquerda. `F9` funciona bem (cursor na linha + F9). Em tela de toque, sem teclado, a área é pequena demais.

### 9. Primeira abertura mostra o tour "Conheça o GameIDE" por cima de tudo (B)
Ao automatizar a IDE (testes de aceitação), o modal de boas-vindas intercepta cliques até ser fechado. Sugestão: não mostrar quando a IDE é aberta por comando/URL de projeto.

### 10. Sem caminho visível para o console Lua a partir do jogo em execução (B)
Para acelerar testes (mudar a hora, teletransportar a jogadora) usei o REPL do runtime (`window.__gideLove.vm.repl` no iframe do preview). A aba **Console** do painel Depurar existe, mas não ficou claro como avaliar uma expressão Lua com o jogo rodando sem pausar. Um campo "executar Lua" sempre ativo no console resolveria.

### 11. Hot reload "estado preservado" mantém objetos antigos sem os campos novos (B)
1. Com o jogo rodando, adicione um campo inicializado no construtor de uma classe (ex.: `self.clipes` em `Actor:init`) e use-o em outro método.
2. O hot reload troca os métodos, mas os objetos já criados não passam pelo construtor novo: `actor.lua:17: attempt to index a nil value (field 'clipes')` no console.
Contornei no jogo (`self.clipes = self.clipes or {}`). Sugestão: quando o erro vier logo após um hot reload, o console poderia sugerir "Reiniciar" com um botão.

### 12. Vite recarrega a página da IDE no meio do trabalho ("Outdated Optimize Dep") (M)
1. Com a IDE aberta, deixe outra sessão alterar dependências/código da IDE (ou rode pela primeira vez uma ferramenta que importa um módulo ainda não otimizado).
2. O console mostra `504 (Outdated Optimize Dep)` e `Failed to fetch dynamically imported module .../tools/native/index.ts`, e a página recarrega sozinha.
3. Aconteceu duas vezes enquanto eu exportava os efeitos sonoros um a um; o que estava aberto (abas, editor de efeito) se perde.
Sugestão: pré-otimizar as dependências das ferramentas (`optimizeDeps.include`) para o dev server não precisar recarregar.

### 13. Gerador de efeitos: sem exportação em lote (M)
O jogo usa 34 efeitos `.sfx.json` em `assets/audio/`. Cada WAV exige abrir o arquivo no editor e clicar em "Exportar <nome>.wav". Sugestões: botão "Exportar todos os .sfx.json da pasta" no painel Assets, ou o runtime LÖVE tocar `.sfx.json` direto (sintetizando como o editor faz), sem WAV intermediário.

### 14. Build Web (love.js) e nativos dependem de um servidor que não existe localmente (A)
1. Painel Build → LÖVE → "Web (love.js)": "Configure o servidor" (requer "Servidor de build com Node.js e love.js").
2. Não há servidor de referência no repositório nem instrução de como subir um; o mesmo vale para Android, Windows, macOS e Linux.
Resultado: só o `.love` foi gerado nesta rodada. Sugestão: o alvo web pode ser montado no próprio app (o player love.js é estático: empacotar o `.love` + `index.html` + runtime pré-compilado), como o `.love` já é.

### 15. Editor de partículas não usa quadros de atlas como textura (B)
Chuva, neve e folhas usam quadros da arte de clima (`mundo/clima_pesca`). O editor só aceita uma imagem inteira ou o pixel; usei o campo extra `"quadros": "atlas#clipe"`, que o editor preserva mas não desenha no preview (mostra pixels). Sugestão: textura = frame/clipe de `.atlas.json`/`.anim.json` (como o editor de cena já resolve).

### 16. Terrenos antigos continuam listados no editor (B)
Depois de converter os mapas, o tileset provisório segue no mapa (paredes internas, capacho e decoração ainda não têm arte final), então o painel Terreno lista "Grama/Terra/Água (16)" ao lado de "Grama/Terra batida/Água rasa (47)". Sugestão: esconder terrenos de tilesets sem `terrainRules` usadas ou marcar "provisório".

### 17. Celular de teste compartilhado sem trava (A)
O aparelho por adb é usado por várias sessões (os 3 jogos e o agente de design). Duas vezes outra sessão abriu o próprio jogo por cima do Vale no meio do teste: os toques foram para o app errado, e as capturas saíram de outro jogo. O registro manual (`docs/android/USO_DO_APARELHO.md`) não impede isso. Sugestão: uma trava de verdade na ferramenta de dispositivo da IDE (quem está usando, até quando) e um aviso antes de `am start`/`install` quando outro processo detém a trava.

### 18. Unidades de tela do LÖVE no Android confundem cálculos de dp (M)
No Android, `love.graphics.getDimensions()` vem em unidades já escaladas pela densidade, e não em pixels físicos. O tamanho mínimo de toque (48 dp) calculado com `getDimensions` saiu ~3× maior (botões enormes). O certo é `getPixelHeight()` com `getDPIScale()`. Sugestão: o kit mobile da IDE oferecer `dp()`/`safeArea()` prontos e um preview com densidade de celular (o preview web sempre usa DPI 1 e não mostra isso).

### 19. Lint não avisa sobre retorno múltiplo cortado no meio dos argumentos (M)
`FX.fly(icone, wx, wy, UI.hotbarPoint(id), Cam)` passou duas rodadas sem erro: como `hotbarPoint` não é o último argumento, o Lua guarda só o `x` e o `sy` vira a tabela da câmera. O jogo travava ao coletar qualquer item, e só apareceu no aparelho (o `--teste` não desenhava os ícones voando). Sugestão: o lint Lua da IDE marcar chamadas de função de vários retornos fora da última posição quando a função declara `return a, b`.

---

## O que funcionou bem
- Preview web roda o jogo inteiro: image font UTF‑8 (`newImageFont` com acentos), canvas virtual 320×180 ampliado, `SpriteBatch`, quads, blend `multiply`/`add`, `love.filesystem` (saves), toque via PointerEvent (joystick + botões).
- Depurador: breakpoint em `src/game/clock.lua:32` pausou com pilha correta (`clock.lua:32 ← play.lua:79 ← app.lua:81 ← main.lua:6`) e variáveis locais.
- Hot reload de módulos (`src/ui/ui.lua recarregado (estado preservado)`).
- Editor de tilemap abre o `.tilemap.json` gerado por script (camadas, colisão, objetos, regras de terreno) e o que se pinta nele sincroniza para o disco.
- Painel Build gerou `Vale-do-Orvalho.love` (449 KB, 351 arquivos) em 0,3 s; o pacote roda no `love.exe` 11.5 nativo.
