# Correio de Balão

Arcade de toque para celular, feito na GameIDE com **Solar2D** (Lua 5.1), em paisagem e tela cheia. Um carteiro-balonista leva cartas entre vilas nas nuvens. **Segurar o dedo aquece o balão e ele sobe; soltar esfria e ele desce.** O vento muda conforme a altura, então escolher a altitude é escolher a corrente. Pássaros bicam o balão e tempestades soltam raios. O jogador coleta cartas e selos e solta pacotes, com física, nas caixas de correio flutuantes para ganhar pontos e combustível.

![Título](docs/01-titulo.png)

## Como jogar

| Ação | Toque | Teclado |
|---|---|---|
| Aquecer (subir) | segurar em qualquer ponto da tela | Espaço, ↑ ou W |
| Esfriar (descer) | soltar | soltar a tecla |
| Soltar pacote | botão **SOLTAR** (à direita; nas Opções pode ir para a esquerda) | ↓, S, X ou Enter |
| Pausa | botão de pausa no canto ou Voltar do Android | Esc ou P |

- **Cartas** vão para a bolsa (3 de início). **Selos** são a moeda da loja. A **lata vermelha** devolve combustível.
- O pacote cai com a velocidade do balão e é empurrado pelo vento. **Na caixa** conta entrega direta e soma combo (×2, ×3…). **Na porta** é quando o pacote para na ilha perto da caixa: a entrega vale, com menos pontos. Cada entrega rende combustível e 3 selos.
- **Ventos**: as faixas com riscos e setas empurram para a frente, para trás, para cima (correntes quentes) ou para baixo (correntes frias).
- **Pássaros** rasgam um remendo. Encostar o cesto no **mar de nuvens** também rasga um remendo, e o balão quica. Uma nuvem que pisca avisa que vai cair um **raio**, e ele alcança 100 px abaixo dela. Para escapar, desça e passe por baixo.
- Sem remendos, o balão cai e o voo acaba. Sem combustível, não dá para aquecer.

## Modos

- **Campanha**: 4 regiões com 5 rotas cada. *Amanhecer Rosado*, *Tarde Azul*, *Crepúsculo de Mel* (as tempestades começam) e *Tempestade Noturna* (chuva, corvos, raios). Cada rota tem um objetivo de entregas. As estrelas são ★ concluir, ★ atender todas as caixas e ★ terminar sem rasgos. A região seguinte libera quando as 5 rotas da anterior estão concluídas.
- **Infinito**: trechos gerados sem fim, com dificuldade crescente e região diferente a cada 2.400 px, em cruzamento suave de céu e música. A pontuação conta em metros, com recorde salvo e bônus de selos pela distância.
- **Loja**: melhorias de queimador, tanque, cesto reforçado (+remendo), bolsa grande e ímã de selos, e 7 balões cosméticos.
- **Conquistas**: 12 metas simples. **Opções**: música, efeitos, vibração, SOLTAR do lado esquerdo, apagar progresso e créditos.

O progresso fica salvo em `correio-de-balao.json`, em `system.DocumentsDirectory`.

## Estrutura

```
main.lua, config.lua, build.settings     480×270 lógicos, letterbox, paisagem; imersivo no Android
cenas/   titulo, mapa, voo, pausa, resultado, loja, conquistas, opcoes, ponte   (Composer)
lib/     tela (área segura), fonte (bitmap), ui, som, perfil (save), parallax, atlas,
         teclado (pilha de tratadores + Voltar), vibra, conquistas, gameide_scene (loader da IDE)
ent/     balao (calor/subida), objetos (cartas, selos, caixas com física, pássaros, tempestades,
         ventos, dicas), gerador (modo infinito)
dados/   regioes, loja, conquistas
rotas/   r1-1 … r4-5 .scene.json (editor de cena da IDE, "só dados")
fx/      *.particles.json (editor de partículas) + *_emitter.json (display.newEmitter)
assets/  balao/objetos/ui (.png + .atlas.json + .anim.json), fundo/<região>_<camada>.png,
         fonte*.png + fonte.lua, sons/*.wav (+ sons/sfx/*.sfx.json), fx/*.png
tools/   geradores (arte, fonte, música, SFX, partículas, rotas, ícones), teste de layout, piloto
```

### Parallax e regiões
`lib/parallax.lua` monta as camadas de cada região. O céu fica fixo. A serra distante corre a 0,08 da câmera e as nuvens médias a 0,3. O mar de nuvens acompanha o mundo (1,0) e passa na frente dele. Os fiapos translúcidos correm a 1,5. Nas larguras de 16:9 a 21:9 as faixas se repetem até cobrir a tela. Em 4:3, cores sólidas completam o céu e as nuvens. Cada região tem paleta própria. No modo infinito a troca de região é um cruzamento de 1,8 s.

### Física
O balão usa integração própria para responder ao toque de forma previsível: o calor vai de 0 a 1, a aceleração depende dele e há amortecimento. Os pacotes são corpos dinâmicos do `physics`. Cada ilha tem um chão estático e cada caixa tem um sensor na fenda. A colisão só marca o pacote, e a entrega é resolvida no quadro seguinte, porque o Box2D não aceita mudar corpos dentro do callback.

## Ferramentas da IDE usadas
- **Editor de cena**: as 20 rotas são `.scene.json` com camadas Cenário, Ventos, Rota e Dicas. Os sprites vêm do atlas e os ventos são retângulos com `props.vx/vy`. A rota `r1-2` foi ajustada à mão no editor: a ilha e a caixa 2 subiram 30 px. O botão **Ler no jogo** instalou `lib/gameide_scene.lua`. Captura: [docs/ide-editor-cena.jpg](docs/ide-editor-cena.jpg).
- **Pixel art**: ícones de `assets/ui.png` retocados com brilho no remendo ([docs/ide-pixel-art.jpg](docs/ide-pixel-art.jpg)). O gerador não sobrescreve a `ui.png` sem `--force`.
- **Animação**: os clipes dos `.anim.json` viram sequências do Solar2D. A carga da tempestade foi para 14 fps no editor ([docs/ide-animacao.jpg](docs/ide-animacao.jpg)).
- **Partículas**: fumaça do queimador, chuva, faíscas de selo, penas e confete. A fumaça foi ajustada e exportada pelo editor ([docs/ide-particulas.jpg](docs/ide-particulas.jpg)).
- **Gerador de efeitos**: 25 SFX em `.sfx.json`. O som de entrega foi ajustado no editor ([docs/ide-efeitos-sonoros.jpg](docs/ide-efeitos-sonoros.jpg)).
- **Depurador**: breakpoint na entrega com pilha e locais ([docs/ide-depurador-breakpoint.jpg](docs/ide-depurador-breakpoint.jpg)). O REPL serviu para testes: `require("tools.piloto").ligar()` liga o piloto automático.
- **Profiler**: FPS, tempo de quadro e memória numa rota de tempestade ([docs/ide-profiler.jpg](docs/ide-profiler.jpg)).

## Geradores (arte e áudio originais, CC0)
```
node games/correio-de-balao/tools/gerar-arte.mjs        # sprites, fundos, ícones de UI (ui.png só com --force)
node games/correio-de-balao/tools/fonte.mjs             # fonte bitmap "Carimbo 7"
node games/correio-de-balao/tools/gerar-musica.mjs      # 3 músicas em loop
node games/correio-de-balao/tools/gerar-sfx.mjs         # renderiza os .sfx.json com o synth da IDE
node games/correio-de-balao/tools/gerar-particulas.mjs  # exporta fx/*_emitter.json
node games/correio-de-balao/tools/gerar-rotas.mjs       # rascunho das rotas (não reescreve as existentes)
node games/correio-de-balao/tools/gerar-icones.mjs      # Icon-*dpi.png
node games/correio-de-balao/tools/ampliar-capturas.mjs  # docs/bruto → docs/*.png ×3
```

## Testes
- **Layout automático** no Solar2D de desktop, com Lua 5.1 de verdade: `pwsh -File games/correio-de-balao/tools/teste-ui.ps1 [-Capturas]`. Ele monta 140 telas em 16:9, 19,5:9, 21:9 (com recorte de câmera) e 4:3. Confere se o texto fica dentro do painel e sem sobreposição. Confere se os botões têm ≥ 36×36, ficam dentro da área segura e não se sobrepõem. Também testa as interações: segurar aquece, o toque no SOLTAR larga o pacote, a dica do rodapé não cobre o SOLTAR, além de pausa e resultado nos dois modos e com a mão canhota.
- **Partida no motor real**: `pwsh -File games/correio-de-balao/tools/teste-motor.ps1` joga no Solar2D de desktop com o piloto automático. Passa por título, mapa, loja, rotas 1-1, 3-5 e 4-3 e 20 s do infinito, e falha se aparecer qualquer erro de Lua. Nesse teste a física Box2D real entregou pacote na fenda.
- **Sintaxe Lua 5.1**: `luac -p` do Solar2D em todos os `.lua`. O CoronaBuilder compila de novo no build.
- **Teclas de teste** (só no simulador ou preview): F2 mostra a física (hybrid), F3 deixa o balão invencível, F4 leva para perto da chegada e F5 enche a bolsa e o combustível.

## Android
`pwsh -File C:\Android\rebuild-correio.ps1 [-Instalar]` monta o stage sem `tools/` e `docs/`, roda o CoronaBuilder e o gradle (receita de `docs/ANDROID_BUILD.md`) e copia o APK e o AAB para `games/_builds-android/correio-de-balao-1.0.0.*`. O pacote é `com.gameide.correiodebalao`, assinado com a chave de exemplo. A tela é imersiva (`immersiveSticky`), reaplicada ao voltar do segundo plano. O app pausa sozinho ao perder o foco e o Voltar abre a pausa. O APK 1.0.0 foi gerado e conferido (ícones, `resource.car`), mas **ainda não foi instalado no Xiaomi**: no momento do build o aparelho estava em uso pessoal, com outro app em primeiro plano, e o MIUI pede confirmação na tela para instalar.

Veja também `FRICTION.md` (atritos com a IDE), `ASSETS_LICENSES.md` e `docs/MOMENTOS_VIDEO.md`.
