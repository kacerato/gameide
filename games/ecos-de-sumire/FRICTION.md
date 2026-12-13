# Atritos e bugs da IDE: Ecos de Sumirê (rodada 1)

Tudo foi encontrado ao construir e testar o jogo dentro da IDE (preview Solar2D web, depurador, profiler, editor de tilemap), porta 5184. **Corrigido** indica correção feita em `src/extensions/solar2d`. **Contornado** indica que o jogo desvia do problema.

## Runtime Solar2D (preview web)

1. **Cada tile vira um objeto e uma chamada Lua→JS.** Com o mapa da vila desenhado tile a tile, o preview fazia cerca de 950 draws e gastava 17 ms de Lua por quadro, a 25 fps. `display.newSnapshot` não guarda o desenho em textura, ao contrário do Solar2D real, então o jogo não tem como agrupar tiles. **Contornado:** `tools/assar-mapas.mjs` grava cada camada do mapa como uma imagem inteira, e o jogo confere um hash das camadas e o tileset usado. Com isso, o jogo faz cerca de 40 draws em 1,5 a 2 ms. Se o mapa for editado na IDE e não for reassado, o jogo volta a desenhar tile a tile e avisa no console. *Sugestão:* implementar o cache de `newSnapshot` (canvas offscreen + `invalidate()`) ou um `display.newTilemap` nativo do runtime.
2. **`audio.stop()` reentrava na VM.** O callback de fim de canal era chamado de forma síncrona dentro da chamada Lua e a VM parava com `cannot resume non-suspended coroutine`. Para reproduzir, basta trocar de música com `audio.stop(canal)`. **Corrigido** em `runtime/index.ts`: o callback agora é adiado com `queueMicrotask`.
3. **`isVisible = false` com `isHitTestable = true` não recebia toque.** O teste de toque usa a transformação do último quadro, e objetos invisíveis não passavam pelo render. No Solar2D real esse objeto recebe toques, e esse é o jeito usual de criar zonas de toque invisíveis. **Corrigido** em `runtime/lua/core.lua`: o objeto calcula a transformação sem desenhar.
4. **O runtime decodifica todas as imagens do projeto no boot.** São 29,8 MB de textura no profiler, inclusive a arte de `assets/mundo/` que o jogo ainda não usa. Com a arte final completa, isso tende a crescer. *Sugestão:* decodificar sob demanda no primeiro `newImage`/`newImageSheet`.
5. **O preview fica em 30 fps mesmo com `fps = 60` no `config.lua`.** O gráfico do profiler mostra 30 constantes com 2 ms de quadro. Pode ser o painel do navegador em segundo plano, usando o `setInterval` de fallback. Não consegui confirmar a causa.
6. **Linhas finas entre tiles ("seams")** aparecem no modo tile a tile, quando a câmera fica em posição fracionária, mesmo com `nearest`. O mapa assado não tem esse problema.

## Fluxo da IDE

7. **`repo.open` na tela inicial com o assistente aberto:** o projeto abriu "por trás", mas a tela continuou na lista de projetos. Foi preciso recarregar a página.
8. **Qualquer gravação no projeto reinicia o preview,** inclusive arquivos gravados por outra sessão, como o agente de arte em `assets/`. Desligar o hot reload não resolve, porque `preview.autoRestart` também reinicia. Para testar enquanto a arte era gerada, desliguei `preview.autoRestart` nas configurações (já restaurado). *Sugestão:* ignorar mudanças em arquivos não carregados pelo jogo, ou agrupar várias gravações num único reinício.
9. **A página da IDE recarrega inteira quando outra sessão edita `src/`** (Vite). Isso perde o estado do preview e do depurador no meio do teste.
10. **O console não limpa ao reiniciar o jogo.** Erros antigos continuam no rodapé do painel Jogo, junto do marcador "Projeto reiniciado", e parecem erros atuais.
11. **O preview roda direto, sem tela de "toque para começar",** então teclas só chegam depois de um clique no jogo. Os testes automatizados precisaram despachar eventos no iframe.

## Editor de tilemap

12. **O pincel de terreno não atualiza a camada de colisão.** Pintar água deixa a água atravessável. **Contornado:** o jogo trata como sólido todo tile do terreno "água" (`terrainRules.water`). *Sugestão:* propriedade "sólido" por tile no tileset, aplicada pelo pincel de terreno.
13. **Só existem os terrenos grama, terra e água, com 16 máscaras de 4 vizinhos.** O tileset da arte final (`assets/tileset.json`, do agente de design) traz "blob" de 47 peças e terrenos com nomes próprios (papel dourado, jardim rubro...), que o editor ainda não entende.
14. **Não há como marcar uma camada de tiles como "acima das entidades".** O jogo usa o nome da camada (`Acima`) como convenção.
15. **O mapa ocupa pouco espaço na tela de 800×600 (49%)** e pintar com precisão exige zoom. Os rótulos dos objetos se sobrepõem quando há vários juntos (ex.: "porta", "bloqueio", "norte", "guarda").

## Editor de cena

16. **Não usei o editor de cena para as entidades nesta rodada.** Portas, NPCs, inimigos, baús e o chefe estão na camada de objetos "Entidades" do próprio tilemap, editável no editor de tilemap, com propriedades. O `.scene.json` gera uma cena Composer pelo codegen, mas não se encaixa num mundo com várias salas carregadas pela mesma cena. Também não há um formato comum para o jogo ler as entidades de um `.scene.json` em tempo de execução junto com o tilemap. *Sugestão:* permitir que o editor de cena edite a camada de objetos de um `.tilemap.json`, ou um loader Lua de `.scene.json` para o runtime.

## Lua / API (pegadinhas que a IDE poderia avisar)

17. **`grupo.fill = x` num grupo** chama o setter de `fill`, e a tabela guardada some sem aviso. Isso gerou `attempt to call a nil value (method 'setFillColor')` no chefe. O lint do Solar2D poderia avisar sobre atribuir propriedades reservadas (`fill`, `stroke`, `path`, `text`...) a objetos de display.
18. **`stage:setFocus(obj, nil)` foca o objeto em vez de soltar o foco** (o correto é `setFocus(nil, e.id)`). Isso prendia todos os toques no botão de golpe. É um erro comum, que um lint de `setFocus` com segundo argumento `nil` pegaria.
19. **Lua 5.4: `8 / 2` vira `4.0` no texto da UI.** É fácil errar em jogos que vêm do Solar2D real (Lua 5.1), onde isso não acontece. Foi corrigido no jogo com `//`.

## O que funcionou bem
- O depurador avalia Lua com o jogo rodando (`debug.evaluate`). Usei para teleportar, conferir estado e montar testes rápidos.
- Os breakpoints param na linha certa, com pilha e locais (`docs/ide-depurador-breakpoint.jpg`).
- O profiler mostrou na hora o custo do desenho tile a tile e o pico de draws da onda de cor.
- O editor de tilemap leu os `terrainRules` do tileset temporário sem configuração.
- A troca de arte por nome de atlas funcionou de verdade: o agente de design entregou `sumire`, `npcs`, `retratos` e `ui` em `assets/` com os mesmos nomes de quadros, e o jogo passou a usá-los sem mudar código.
