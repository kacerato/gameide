# FRICTION: Coroa de Ferrugem dentro da GameIDE

Atritos e bugs da IDE encontrados construindo o jogo (rodada 1). Cada item diz o que aconteceu, o
contorno usado e, quando houve, a correção feita no runtime web do MonoGame.

## Corrigido nesta rodada (src/extensions/monogame/runtime/xna.ts)

1. **Sem como carregar imagem igual no desktop, Android e web.** `Texture2D.FromStream` lançava
   NotSupported e não existia `TitleContainer`. `Content.Load` exigiria passar cada PNG pelo MGCB e
   recompilar o conteúdo a cada arte nova. Adicionados `TitleContainer.OpenStream`,
   `Texture2D.FromStream`, `SoundEffect.FromStream` (streams de arquivos do projeto) e `StreamReader`.
   O jogo lê `assets/`, `rooms/` e `sprites.json` em tempo de execução, sem pipeline.
2. **Sem `System.IO` para o save.** Adicionados `File` (Exists/ReadAllText/WriteAllText/Delete, gravando
   no localStorage do navegador), `Directory`, `Path` e `Environment.GetFolderPath/SpecialFolder`.

## Bugs e lacunas da IDE (abertos)

3. **`repo.open` chamado na tela de projetos não troca para o workbench.** O projeto abre (estado
   interno), mas a tela "Seus projetos" continua; foi preciso recarregar a página (`gameide.lastProject`).
   `src/main.ts` só troca de tela pelo callback do ProjectsScreen.
4. **Arquivo que não é código, gravado no disco, reinicia o preview.** Qualquer arquivo novo em
   `games/<id>/` (por exemplo um print em `docs/`) volta pela ponte e o `hotReload` do MonoGame devolve
   `false` para tudo que não é `.cs`, então o jogo reinicia do título. Contorno: gravar em `bin/`
   (ignorado pela ponte). Sugestão: ignorar arquivos que o jogo não lê (`docs/`, `*.md`) ou só recarregar
   assets.
5. **Edições de outras sessões recarregam a página inteira da IDE.** O Vite observa o repositório todo;
   quando outra sessão mexe em `src/tools/...` ou `scripts/game-art/...` a IDE recarrega e o jogo em
   teste volta ao título, perdendo o estado. Para testes longos é preciso refazer o setup.
6. **Preview web não roda com o painel oculto.** O laço usa só `requestAnimationFrame`; com a aba em
   segundo plano o jogo congela (0–1 FPS). Para validar foi preciso injetar um laço por `setTimeout`.
   Sugestão: fallback por timer quando `document.hidden`, ou ao menos avisar na barra de métricas.
7. **`OperatingSystem.IsAndroid()` e outros tipos desconhecidos viram `NamespaceRef`** no interpretador e
   só falham na chamada; ficou dentro de `try/catch`. Seria melhor um erro claro "tipo não suportado
   no preview" (ou suportar `OperatingSystem.*` retornando false).
8. **`string.TrimEnd(char)` ignora o argumento** no preview (apara só espaços). O JSON do jogo usa um
   laço próprio para tirar zeros.
9. **`List.ConvertAll` não existe** no preview (apareceu no REPL de depuração).
10. **`char` vira `string` de 1 letra** no preview: `c - '0'`, `char.IsDigit` e afins não funcionam. O parser
    JSON do jogo usa `"0123456789".IndexOf(c)` para rodar igual nos dois.
11. **Diretivas `#if`/`#else` são apagadas (as duas ramificações ficam ativas)** no preview. Código
    específico de plataforma teve de ser feito em tempo de execução.
12. **Sintaxe de intervalo `a[2..]` quebra o parse do arquivo inteiro** no preview (o jogo deixa de abrir,
    mesmo que a linha só rode no nativo). Trocado por laço.
13. **Sem `requestAnimationFrame`/tela, a REPL é a única janela para o estado.** Funcionou muito bem
    (`mundo.Entidades.Where(...)` etc.), mas não há como ler `Console.WriteLine` pela API (`gameide`
    não expõe `events`); os logs só aparecem no painel.
14. **Editor de tilemap: não há propriedades por tile.** O tipo do tile (sólido, plataforma, escada,
    espinho, rachado, caixa) ficou numa tabela no código (`Sala.TIPOS`) indexada pela posição no
    tileset. Um campo `tileProperties` no tileset deixaria o level designer marcar isso no editor.
15. **Desenhar 15 salas tocando célula a célula é lento.** A primeira versão de cada sala saiu de um
    desenho ASCII (`tools/gerar-salas.mjs`) e daí em diante é editada nos editores da IDE. Faltam:
    importar texto/ASCII como camada e "pintar com objeto" (prefab) no editor de cena.
16. **Editor de cena salva gerando `Scenes/*.g.cs`** (codegen do MonoGame). As cenas do jogo são lidas
    em tempo de execução pelas props (`props.tipo`), então o código gerado não é usado; falta um modo
    "cena só como dados" para não poluir o build.
17. **Toque no preview web:** os toques de mouse não aparecem no `TouchPanel` (só ponteiros `touch`),
    então o menu usa `Mouse` como alternativa no desktop.
18. **Não há como pré-visualizar o MonoGame nativo dentro da IDE no navegador** (é o host .NET à parte).
    A validação nativa foi feita com `dotnet run -- --teste tools/roteiro-teste.txt --prints docs/nativo`,
    um roteiro de entradas que tira prints com `GetBackBufferData`.

## Observações de desempenho

- O interpretador aguentou o jogo a 60 FPS (≈2–3 ms por quadro) com ~20 entidades, partículas e HUD:
  os tiles da sala são desenhados uma vez num `RenderTarget2D` e só redesenhados quando um bloco quebra.
- Ler o `.tilemap.json` com o parser JSON escrito em C# (interpretado) leva uma fração de segundo por
  sala; aceitável na troca de sala.
19. **Arquivos editados no disco com o servidor parado não chegam à IDE.** A ponte só propaga mudanças
    enquanto a página está aberta; ao reabrir, o projeto da IDE continua com a versão antiga (o jogo rodou
    com `Arte.cs` velho). É preciso lembrar de rodar "Recarregar jogo do repositório" (`repo.resync`).
    Sugestão: comparar com o disco ao abrir um projeto que veio de `games/`.
