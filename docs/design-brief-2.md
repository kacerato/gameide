# Brief de design, rodada 2: GameIDE

Contexto: a direção "Vale do Broto" (DESIGN.md, tokens em `src/ui/tokens.json`, marca em `public/brand/`) já está aplicada na tela inicial, no editor, no preview e no painel Assets, e ficou boa. Esta rodada é para **deixar o resto do app no mesmo nível**, desenhar as **telas das funções novas** e produzir **assets para os jogos de exemplo**. Mesmas regras: português do Brasil, 390×844, alvos de 44 px, pixel icons 12×12, sem emoji, gradiente ou blur.

---

## 1. Ajustes de consistência (prioridade alta)

Problemas encontrados ao percorrer o app no celular:

1. **Os painéis abertos pelo "Mais" não têm cabeçalho.** Git, Build, Profiler, Problemas, Comunidade, Extensões, Docs e Configurações começam direto no conteúdo, e a barra inferior só destaca "Mais". O usuário não sabe em que tela está. Desenhe um **cabeçalho de painel padrão**: título, ícone, botão voltar para o último painel e até 2 ações à direita.
2. **Estados vazios desiguais.** O painel Assets tem ilustração do Broto e texto bom. Git ("Este projeto ainda não é um repositório Git"), Depurar (pilha e variáveis vazias), Problemas, Profiler e Build sem servidor são só texto. Faça **uma ilustração pequena por estado vazio** no mesmo estilo (cena 80×48 ou Broto em ação) e defina o padrão: ilustração + título + 1 frase + ação primária.
3. **Lista de alvos do Build.**
   - A etiqueta "servidor" parece riscada.
   - As linhas usam "•" e "—" como separadores.
   - O texto "Requer: …" é longo e denso.

   Redesenhe o **cartão de alvo** com: plataforma (ícone), formato, onde roda (no app / ferramenta local / servidor) como chip legível, status de disponibilidade e "Requer" recolhível.
4. **Painéis feitos por extensões** (Depurar, Profiler, Problemas, Git, Comunidade, Build, Cena, os 8 editores de assets e o painel de motores nativos): faça uma **revisão de consistência** de espaçamentos, cabeçalhos de seção, abas internas, chips de filtro, listas e campos. Aponte o que diverge dos componentes compartilhados.
5. **Editor de código:** revise as cores de sintaxe contra a paleta nova em Lua, C# e GLSL, e o popup de autocomplete e de documentação no celular com o teclado aberto.
6. **Tema claro:** confira se todas as telas acima funcionam no tema claro.

## 2. Telas novas (funções do roadmap)

Para cada uma: layout 390×844, estados (vazio, carregando, sucesso, erro) e o fluxo de toque.

1. **Publicar na Play Store:** uma verificação antes do build (versão mínima do Android, AAB ou APK, versionCode, permissões) com checklist de itens ok, aviso e erro, e um **assistente de keystore** em 3 passos: criar ou importar, guardar no cofre, lembrete de backup.
2. **Explicador de erro de build:** o log com um trecho destacado e um cartão "Provável causa / Como resolver".
3. **Preview com moldura de aparelho:** escolher o modelo de aparelho, sobrepor a área segura e o notch (até 22:9), e trocar entre retrato e paisagem.
4. **Kit de controles virtuais no editor de cena:** joystick, botões A/B, área de toque e botão de pausa, arrastáveis e redimensionáveis, com visualização das zonas de toque.
5. **Mapa de controles (input map):** a lista de ações ("pular", "atacar") e, para cada uma, as teclas, botões do gamepad e gestos de toque, com captura de tecla ("pressione uma tecla…").
6. **Pintura de terreno (autotiling) no editor de tilemap:** escolher o terreno (grama, terra, água) e pintar com o dedo, com as bordas se ajustando sozinhas. Inclui a tela de configurar as regras de um tileset.
7. **Prefabs:** criar prefab a partir de um objeto, a biblioteca de prefabs, a instância com propriedades sobrescritas (marcadas) e as ações "Aplicar ao prefab" e "Reverter".
8. **Propriedades do script no inspetor:** campos vindos do código (número com limites, cor, asset, enum, booleano) agrupados por script.
9. **Preview remoto por QR:** um QR grande, o status de conexão de cada aparelho, a lista de aparelhos conectados e "atualizar ao salvar".
10. **Assistente de IA:** painel de conversa ligado ao arquivo e à seleção atuais. A resposta traz código com "Aplicar" e "Ver diferença", e a IA pode explicar um erro do runtime a partir do console. O visual deve deixar claro o que é sugestão e o que já foi aplicado.
11. **Onboarding e tutoriais:** primeira execução (escolher framework, tour de 3 a 4 telas) e um tutorial interativo com passos sobrepostos ao editor ("toque aqui", "digite isto").
12. **Recuperação de trabalho:** "Encontramos alterações não salvas de ontem às 21:14", com a escolha entre restaurar e descartar.
13. **Tablet e desktop:** o layout a partir de 820 px, com editor e preview lado a lado, árvore de arquivos fixa e painéis laterais.

## 3. Ícones novos (grid 12×12, mesmo traço)

keystore, shield-check (preflight), device-frame, notch, safe-area, joystick, button-a, button-b, touch-zone, input-map, key-capture, terrain-brush, autotile-rules, prefab, prefab-instance, apply-to-prefab, revert, export-field, qr, remote-device, wifi, ai-assistant, apply-diff, explain-error, tutorial, recover, tablet-layout, split-view, plus os que já existem e precisem de ajuste depois da revisão do item 1.

## 4. Assets dos jogos de exemplo

Os jogos de exemplo usam pacotes CC0 (`docs/research/assets-and-games.md`, `docs/GAMES_PLAN.md`). O principal é o **Vale do Orvalho**, uma fazenda/life sim em LÖVE com os pacotes **Kenney Tiny Farm, Tiny Town e Tiny Dungeon** (16×16). O que você criar precisa **combinar com esse estilo**: 16×16, a mesma paleta e contornos dos pacotes Tiny da Kenney. Todo o material criado será distribuído como CC0 junto com a IDE.

Faltam nos pacotes:
1. **Personagem jogável** (a cartógrafa) em 4 direções, com andar, regar, carpir, colher, golpe de machado e picareta, lançar e recolher a vara de pesca, e dormir. 3 a 6 quadros por ação.
2. **Retratos dos 6 NPCs** (48×48 ou 64×64), com 3 expressões cada (neutro, feliz, triste), e o retrato da protagonista.
3. **Kit de interface do jogo:** hotbar, inventário de 36 espaços, caixa de diálogo com nome, barra de energia, relógio, ícone de estação e clima, moeda, corações de amizade, menu de pausa e tela de loja. Em 9-slice quando fizer sentido.
4. **Efeitos:** orvalho brilhando, poeira de terra, gotas d'água, folhas caindo e sparkle da colheita, como spritesheets para os editores de partículas.
5. **Logo e tela de título** dos 3 jogos: Vale do Orvalho, Ecos de Sumirê e Coroa de Ferrugem.
6. **Capturas de loja:** 5 capturas (1080×1920) para a página da GameIDE nas lojas, mostrando editor, preview, cena, pixel art e depurador.

Entregue as imagens como PNG sem suavização (escala por vizinho mais próximo) e spritesheets com grade regular. Junto, um `.json` simples por spritesheet com nome da animação, quadros e fps.
