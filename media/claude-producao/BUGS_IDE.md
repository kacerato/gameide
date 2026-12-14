# Defeitos da IDE encontrados durante a produção dos vídeos

Registrados ao revisar as capturas quadro a quadro. **Nenhum foi corrigido aqui** (o core não é desta linha de produção).
Ambiente: servidor de desenvolvimento (porta 5194), Microsoft Edge 159 sem interface, viewport 412×915 (retrato) e 915×412 (paisagem), toque emulado.

## 1. Erro de argumento nulo aponta para o runtime em vez do código do usuário (LÖVE, preview web)
**Gravidade:** média (experiência de depuração).
**Passos:**
1. Projeto LÖVE vazio. Em `love.draw`, escreva `love.graphics.setFont(fonte)` com `fonte` ainda `nil` (por exemplo, declarada só em `love.load` e o jogo rodando com recarga ao vivo).
2. Execute.

**Resultado:** o aviso e o console mostram `gide:love:652: attempt to index a nil value (local 'f')`, isto é, uma linha interna da API emulada.
**Esperado:** como no LÖVE real, algo como `main.lua:NN: bad argument #1 to 'setFont' (Font expected, got nil)`, apontando a linha do `main.lua` e com o botão "Ir para" levando a ela.

## 2. Git: a mensagem de commit digitada some ao preparar arquivos
**Gravidade:** média (perda de texto do usuário).
**Passos:**
1. Projeto qualquer → Mais → Git → Inicializar repositório.
2. Na aba Mudanças, digite uma mensagem em "Mensagem do commit" (ex.: "Primeira versão do Saltitante").
3. Toque em **Todos** (preparar todas as alterações).

**Resultado:** a lista vai para "Preparados (6)", mas o campo de mensagem volta vazio. Ao tocar em Commit aparece "Escreva uma mensagem para o commit".
**Esperado:** o rascunho da mensagem sobrevive ao re-render do painel (preparar/despreparar arquivos não deve apagá-lo).
Evidência: `evidencias/bug-git-mensagem.mp4`.

