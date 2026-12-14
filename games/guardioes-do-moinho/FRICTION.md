# FRICTION: Guardiões do Moinho dentro da GameIDE

Atritos e bugs encontrados construindo o jogo na IDE (MonoGame, preview web + host nativo). Cada item diz o que aconteceu, o contorno e, quando houve, a correção feita no core.

## Corrigido nesta sessão (mudanças pequenas e retrocompatíveis)

1. **`partial class` não funcionava no preview web.** O interpretador de C# (`src/extensions/monogame/runtime/csharp/interp.ts`) guardava uma declaração por nome: a última parte de `Game1` (em `Interface/Telas.cs`, sem `: Game`) substituía a primeira e o jogo parava com *"Nenhuma classe que herda de Game foi encontrada"*. Agora `load()` junta as partes do mesmo tipo e namespace (campos, propriedades, métodos, construtores, indexadores, tipos aninhados e a base). Vale também no hot reload, que reenvia todos os tipos.
2. **Editor de tilemap sem as propriedades do jogo.** Os chips por tile eram só os fixos (Sólido, Plataforma, Escada, Espinho, Água); `caminho`, `construivel` e `bloqueado` gravadas no JSON não apareciam nem podiam ser ligadas. Agora o editor (`src/tools/tilemap/editor.ts`) mostra também um chip para cada propriedade booleana que o mapa já usa e tem **+ Propriedade** para criar outra. Nada muda para mapas sem propriedades próprias.

## Abertos

3. **Breakpoint no MonoGame web é aceito pela margem do editor.** O runtime web declara `breakpoints: false`; a aba Depurar › Breakpoints avisa que eles serão ignorados, mas a margem do código marca o breakpoint normalmente e nada acontece quando a linha roda. Sugestão: desenhar o marcador em cinza com a mesma dica. O depurador foi usado por pausa + expressões observadas + REPL.
4. **REPL mostra só o tipo de listas.** `P.Torres.Select(...).ToList()` devolve `System.Collections.Generic.List\`1`. Contorno: `string.Join(" | ", ...)`. Expandir `List`/arrays como faz com objetos ajudaria muito.
5. **Profiler: sessão gravada com "Amostras 0".** Gravando 12 s com o jogo rodando em 2×, o resumo mostrou duração 12 s e 0 amostras; com o painel do jogo escondido, os números do profiler congelam. As métricas ao vivo (update/draw/draw calls) funcionaram e guiaram a otimização.
6. **Sem tempo por função no MonoGame web.** O profiler avisa que o runtime não instrumenta funções. Para achar o que pesava no desenho, criei chaves estáticas (`Partida.SemTrigo`, `SemMarcas`, `SemObjetos`, `Hud.Sem`) e liguei/desliguei pelo REPL comparando o tempo de draw: a brisa do trigal custava ~4 ms (reescrita só com células candidatas), as setas das rotas ~4 ms (amostras pré-calculadas) e o HUD ~5,5 ms (fonte com contorno pré-desenhado e painel de torres em render target). O quadro (campo em preparação) caiu de ~16 ms para ~10 ms.
7. **Custo de `SpriteBatch.Draw` com cor no preview web.** Cada cor diferente gera uma cópia tingida da textura (cache de 64 por textura, limpo de uma vez). Números que somem com alfa e partículas com cor interpolada criavam tingimentos novos a cada quadro. Contorno no jogo: alfa do texto em passos de 1/8 e cor das partículas em 8 passos da vida. Um tingimento por `globalAlpha` + composição em vez de cópia ajudaria todo jogo.
8. **Texto com contorno = 6 desenhos por letra.** Sem `SpriteFont` no preview (pipeline), a fonte é de pixel e o contorno era desenhado 5 vezes. Contorno: `assets/fonte-contorno.png` pré-desenhado (2 desenhos por letra).
9. **Editor de cena não desenha os sprites de objetos de mapa.** No editor de tilemap, `properties.sprite = "decor#moinho"` aparece como o moinho; no editor de cena (`maps/x.tilemap.json#objetos`) o mesmo objeto vira só um retângulo com rótulo. Ao salvar, objetos de ponto (`width/height` 0) ganharam 16×16.
10. **Editor de cena: o `type` do objeto do mapa aparece como tag** e o campo "Tipo" fica vazio, o que confunde (o jogo lê `type`).
11. **Editor de partículas: partículas de pixel ficam invisíveis.** Texturas de 4–6 px (palha, folha, floco) aparecem em escala 1 numa área grande e escura; sem zoom na prévia, é difícil ajustar. Emissores de rajada (`emitterLifetime` 0,1) mostram 1–2 partículas; o botão **Rajada** ajuda, mas um "repetir rajada a cada 1 s" deixaria a prévia útil.
12. **Gerador de efeitos: exporta em 44,1 kHz e o ruído usa `Math.random`.** O script do jogo renderiza em 22,05 kHz com semente fixa; o mesmo `.sfx.json` dá WAVs diferentes a cada exportação (o mesmo atrito do Coroa, #23).
13. **Pixel art: a roda dá zoom, não rola.** Numa folha de 216×128 com 36 quadros, chegar ao quadro certo exige zoom + "mover a vista"; não há "ir para o quadro N" nem grade de quadros sobreposta para folhas que não são `.pixel.json`.
14. **Clique perigoso no tilemap.** Na aba Camadas, o botão "Tiles" (nova camada de tiles) tem o mesmo rótulo da aba "Tiles" logo abaixo; criei uma "Camada 4" sem querer e precisei excluí-la.
15. **`builds/` sincronizado para a IDE.** O APK de 18 MB em `games/guardioes-do-moinho/builds/` (ignorado pelo git) aparece na árvore do projeto e vai para o armazenamento do navegador.
16. **Recargas da IDE por outras sessões.** O Vite recarregou a página quando outra sessão gravou em `media/...`; o jogo em teste volta ao título (mesmo atrito do Coroa, #5/#21). O REPL (`Jogar("primavera")`, `P.PularPara(5)`) devolve ao ponto em segundos.
17. **Host nativo não repassa argumentos ao jogo.** `gameide-monogame-host` compila e executa, mas não há como passar `--teste`/`--teste-ui`; a validação automática usa `dotnet run -- ...` direto.
18. **Celular:** `adb install` recusado com `INSTALL_FAILED_USER_RESTRICTED` (o MIUI pede confirmação na tela). A porta do adb também mudou (mDNS anuncia 42897, a documentação dizia 33611). O APK foi gerado e verificado com `apksigner`, mas não rodou no aparelho nesta sessão.

## Observações do preview web do MonoGame

- O subconjunto de C# cobriu o jogo inteiro (LINQ, lambdas, `switch`, `#if ANDROID`, indexadores, inicializadores de objeto, `StringBuilder`), depois da correção do `partial`.
- O jogo evita o que é arriscado no interpretador: `char` como número, `a[2..]`, mutar campo de struct dentro de outra (`n.Pos.Y += ...` vira `n.Pos = new Vector2(...)`), funções locais.
- Desempenho no preview: título ~14 ms, partida em preparação ~10 ms, onda em 2× com ~300 draw calls 12–19 ms por quadro. O MonoGame nativo roda a 60 fps sem esforço.
