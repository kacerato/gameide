# Atritos com a IDE: Correio de Balão

Tudo abaixo apareceu ao construir e testar o jogo dentro da GameIDE (preview Solar2D web na porta 5192, editores de cena, pixel art, animação, partículas e efeitos, depurador e profiler). Nenhum arquivo fora de `games/correio-de-balao/` foi alterado. O único arquivo de fora é o script novo `C:\Android\rebuild-correio.ps1`.

## Preview e runtime Solar2D (web)

1. **Não há como salvar um quadro do jogo.** Para as 10 capturas, o canvas do iframe foi lido com `toBlob` e gravado por `PUT /_gameide/games/<id>/file`. *Sugestão:* um botão "Capturar quadro" no painel Jogo, que grave `docs/captura-<n>.png` na resolução lógica ou ampliada sem suavização.
2. **`system.vibrate()` enche o console de erros** ("Blocked call to navigator.vibrate because user hasn't tapped on the frame") quando o jogo vibra antes de um toque real no iframe, por exemplo com o piloto automático ou com teclado. *Sugestão:* o runtime engolir a vibração até o primeiro gesto.
3. **Com o painel do navegador oculto, o preview fica lento** (cerca de 37 fps e `rAF` irregular), e scripts de teste que esperam estados demoram muito. É o mesmo efeito relatado no Ecos (item 21). A IDE poderia avisar "preview em segundo plano".
4. **Mudanças em `tools/` não recarregam o jogo, o que está certo, mas o REPL continua com o módulo antigo em cache.** Foi preciso `package.loaded["tools.piloto"] = nil`. *Sugestão:* um "Recarregar módulo" no REPL, ou limpar `package.loaded` dos arquivos alterados mesmo quando o reinício é ignorado.
5. **A página da IDE recarregou uma vez** por HMR de outra sessão e os auxiliares do console (`window.__*`) se perderam. É o mesmo item 9/20 do Ecos.
6. **Partículas são sempre quadradas.** Uma gota de 3×10 px virou um "+" na chuva. O Solar2D real faz o mesmo, mas o editor de partículas poderia avisar quando a textura não é quadrada. A solução foi uma textura quadrada de 10×10 com o risco desenhado dentro.

## Editor de cena
7. **Rota longa (2.660 px) fica minúscula** ao abrir. Funciona com a roda do mouse e com "Enquadrar", mas falta "enquadrar seleção" para pular direto ao objeto escolhido na hierarquia.
8. **Os campos numéricos do inspetor só aplicam com Tab ou Enter.** Digitar e clicar em outro objeto às vezes perde o valor. O "Não salvo" ajuda a notar.
9. **Não há "objetos ligados".** A ilha e a caixa de correio são dois objetos e precisam ser movidos juntos à mão. *Sugestão:* mover os filhos com o pai já existe, mas a hierarquia não deixa aninhar sprites de camadas diferentes; um "agrupar" rápido resolveria.
10. **O que funcionou muito bem:** cenas "só dados" (`generateCode: false`) preservadas, sprites do atlas desenhados no editor, retângulos de vento com cor e props, e o botão **Ler no jogo**, que instala e atualiza `lib/gameide_scene.lua`. O jogo lê as 20 rotas com esse loader.

## Pixel art, animação, partículas e efeitos
11. **Pixel art:** o contorno escuro (`#2b1d34`) some sobre o xadrez escuro do fundo do editor, e os ícones da UI ficam difíceis de ver. *Sugestão:* alternar fundo claro/escuro/cor sólida. O conta-gotas pegou o pixel vizinho na primeira tentativa (zoom de 708%). Um indicador do pixel sob o cursor ajudaria.
12. **Animação:** o FPS digitado demorou a ir para o arquivo; só foi gravado depois de sair do campo. O editor também reformatou o `.anim.json` (indentação diferente da do gerador), o que gera diffs grandes.
13. **Partículas:** a prévia é em 1×. Texturas de 8–16 px (fumaça) quase não aparecem. Falta zoom na prévia.
14. **Efeitos sonoros:** "Exportar entrega.wav" grava ao lado do `.sfx.json` (`assets/sons/sfx/`) a 44,1 kHz, sem opção de pasta ou taxa. O jogo carrega de `assets/sons/`, então o `tools/gerar-sfx.mjs` renderiza de novo a partir do `.sfx.json` editado. Continua faltando sequência de notas para jingles (mesmo pedido do Ecos). A vitória e a derrota usam arpejo de duas notas.

## Depurador e profiler
15. **Clicar na margem do editor para criar breakpoint não funcionou** com o clique de automação no número da linha. **F9 funcionou.** Depois, o breakpoint parou na linha certa (`cenas/voo.lua:182`, dentro de `entrega`), com pilha de 5 quadros e locais (`caixa`, `p`, `direto`, `B`). Excelente.
16. **Profiler:** FPS, tempo de quadro e memória do script funcionaram durante uma rota de tempestade. O jogo ficou em cerca de 10 ms por quadro, com 130 a 280 draws.

## Lua 5.1 x 5.4 e build Android
17. **O preview é Lua 5.4 e o Solar2D real é 5.1.** Não houve problema porque todos os arquivos passam por `luac -p` do Solar2D (5.1.5) e o teste de layout roda no Corona Shell. *Sugestão:* a IDE rodar esse `luac -p` como lint ao salvar em projetos Solar2D.
18. **`string.format("%d", 3.0)`** funciona nas duas versões, mas `tostring(4.0)` vira "4.0" no preview. O jogo formata tudo com `math.floor` e uma função de milhar própria.
19. **CoronaBuilder:** a cópia da pasta `CLtmp` feita no modelo do Ecos (espera curta e `Copy-Item`) pegou o template pela metade. Faltava `gradle-wrapper.properties`. O script do Correio copia com `robocopy` em laço enquanto a pasta existir e só olha pastas criadas depois do início do build, para não pegar o build de outra sessão.
20. **Captura de 21:9 no Solar2D de desktop:** `display.save(..., captureOffscreenArea=true)` grava o retângulo do grupo inteiro (com as faixas de parallax fora da tela), não a tela. Para revisar, as imagens foram recortadas na área visível.
