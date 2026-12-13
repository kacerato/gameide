# Atritos da IDE — Vale do Orvalho

Registro de cada atrito ou bug da GameIDE encontrado ao construir o jogo **dentro** da IDE
(preview web na porta 5183, LÖVE nativo 11.5). Nenhum foi corrigido nesta rodada: nenhum era
trivial dentro de `src/extensions/love2d` ou `src/runtime/lua`.

Gravidade: **A** bloqueia ou engana · **M** atrasa · **B** incômodo.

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

---

## O que funcionou bem
- Preview web roda o jogo inteiro: image font UTF‑8 (`newImageFont` com acentos), canvas virtual 320×180 ampliado, `SpriteBatch`, quads, blend `multiply`/`add`, `love.filesystem` (saves), toque via PointerEvent (joystick + botões).
- Depurador: breakpoint em `src/game/clock.lua:32` pausou com pilha correta (`clock.lua:32 ← play.lua:79 ← app.lua:81 ← main.lua:6`) e variáveis locais.
- Hot reload de módulos (`src/ui/ui.lua recarregado (estado preservado)`).
- Editor de tilemap abre o `.tilemap.json` gerado por script (camadas, colisão, objetos, regras de terreno) e o que se pinta nele sincroniza para o disco.
- Painel Build gerou `Vale-do-Orvalho.love` (449 KB, 351 arquivos) em 0,3 s; o pacote roda no `love.exe` 11.5 nativo.
