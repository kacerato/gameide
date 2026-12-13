# scene-editor

Editor visual de cenas 2D. Abre arquivos `*.scene.json` (tipo `SceneDocument` em `src/core/types.ts`),
registra "Nova cena" no explorador e o painel **Cena** na barra inferior (lista as cenas do projeto).

O editor é genérico: o código do jogo é gerado pelo `sceneCodegen` do framework do projeto
(`registry.frameworks.get(fw).sceneCodegen.generate(scene, path, project)`), chamado ao salvar, em "Gerar" e em "Testar" (que depois roda `preview.start()`). O trecho de `usage()` aparece numa
folha com botão de copiar. Sem codegen, o editor avisa e a cena fica só em JSON.

## Formato

```jsonc
{
  "format": "gameide-scene", "version": 1, "name": "fase1",
  "width": 800, "height": 600,            // área da cena (px)
  "background": "#1e2a38ff",
  "gravity": { "x": 0, "y": 980 },         // px/s²
  "camera": { "x": 400, "y": 300, "zoom": 1, "rotation": 0, "follow": "<id>", "bounds": true },
  "layers": [ { "id": "l…", "name": "Fundo", "visible": true, "locked": false, "opacity": 1,
                "parallaxX": 1, "parallaxY": 1, "objects": [ /* SceneObject */ ] } ]
}
```

Convenções (as mesmas esperadas pelos geradores):

- Pixels, Y para baixo, rotação em graus no sentido horário.
- `x, y` é o **pivô**. `originX/originY` (0..1) dizem onde o pivô fica na caixa `width × height`
  (0.5, 0.5 = centro). Ordem: escala → rotação → translação.
- `children` usam coordenadas relativas ao pai.
- `layers[0]` é o fundo; dentro da camada, ordem do array = ordem de desenho.
- Parallax: a camada se desloca `camera * (1 - parallax)` (1 = acompanha a câmera, 0 = fixa na tela).
- Câmera: `(x, y)` é o ponto do mundo no **centro da tela**; a área visível é a resolução do projeto
  dividida por `zoom` (o quadro tracejado na vista). `follow` = id de objeto; `bounds` = limitar à cena.
- `width/height`: tamanho da forma em `rect`/`circle` (círculo: diâmetro); em `sprite` é o tamanho
  do frame, preenchido pelo editor (para redimensionar use escala); em `text` é calculado.
- `color` é `#rrggbbaa`; `opacity` multiplica a cor e a opacidade da camada.
- `sprite.asset` = imagem (`assets/heroi.png`) ou atlas (`*.atlas.json`); `frame` = nome/índice do frame;
  `animation` = nome de clipe (do atlas ou de um `*.anim.json` que aponta para esse atlas).
- `tilemap.asset` → `*.tilemap.json`; `emitter.asset` → `*.particles.json`.
- Som (`type: "sound"`): `props.asset`, `props.volume` (0..1), `props.loop`, `props.autoplay`.
- Colisor: geometria no espaço **local do objeto antes da escala**, centrada no pivô + `offsetX/offsetY`.
  `rect` usa `width/height`, `circle` usa `radius`, `polygon`/`edge` usam `points` (x,y planos).
  `body`: `static | dynamic | kinematic`; `sensor`, `friction`, `restitution`, `density`, `fixedRotation`,
  `category`, `mask`.
- `script`: caminho de um arquivo-fonte do projeto associado ao objeto (comportamento).
- `tags` e `props` (string/número/booleano) são livres para o jogo.

## Uso no toque

- Vista: 1 dedo no vazio = navegar; pinça = zoom; toque = selecionar; arrastar objeto = mover.
- Gizmo (cor `--fw`): cantos = escala proporcional, laterais = escala X/Y, alça redonda acima = girar.
  Colisores e suas alças usam `--info`.
- Ferramenta colisor: arraste pontos/alças; o + entre pontos insere; toque duplo remove ponto.
- Ferramenta câmera: arrastar move a câmera. Ímã = snap na grade (rotação em passos de 15°).
- Hierarquia: arraste pela alça (acima/abaixo = reordenar, meio = aninhar, camada = mover para ela);
  pressione e segure para o menu.
- Desfazer/refazer, copiar/colar (entre cenas), duplicar, alinhar/distribuir na barra.
  Atalhos de teclado: Ctrl+Z/Y/C/V/D/S, Delete, setas.

## Mundos com várias salas

- **Só dados** (aba Cena → "Gerar código ao salvar" desligado): grava `"generateCode": false` na cena; salvar não
  roda o gerador do framework. Ao desligar, o editor oferece apagar os arquivos gerados antes por essa cena
  (nunca os que outra cena ainda gera, como um helper compartilhado).
- **Loader de runtime** (botão "Ler no jogo" / painel Cena → "Loader" / comando `scene.runtimeLoader`): instala
  `lib/gameide_scene.lua` (LÖVE, Solar2D, Lua puro) ou `GameIDE/SceneData.cs` (MonoGame, `namespace GameIDE`,
  sem System.Text.Json/Convert/CultureInfo para rodar também no preview web). Lê `.scene.json` e a camada de
  objetos de `.tilemap.json`, com entidades já em coordenadas do mundo (filhos compostos com o pai):
  `Cena.load(p)` / `SceneData.Load(p)`, `fromTilemap(p, camada)`, `find`, `byId`, `withTag`, `ofType`, `withProp`.
- **Objetos de um tilemap** (painel Cena → "Objetos de mapas", ou comando `scene.editTilemapObjects`): abre
  `<mapa>.tilemap.json#objetos` no editor de cena, com os tiles ao fundo (camada travada). Cada objeto do Tiled
  vira um objeto com origem (0,0); `type` aparece como "Tipo" no inspetor. Salvar relê o arquivo e troca só
  `layers[type=object].objects` (+ `nextObjectId`/`nextLayerId`), mantendo o resto e a indentação.
  Sprite do objeto (mesmas regras do editor de tilemap): `properties.atlas` + `frame` (prioridade), ou
  `properties.sprite` = `"arquivo.atlas.json#frame"`, caminho de imagem, ou nome de frame (exato, depois
  `<nome>_0`) nos `*.atlas.json` do projeto, preferindo atlas fora de `/tmp/`. Desenhado no tamanho do frame,
  com a base ao centro do retângulo do objeto. A escrita usa `stringifyMap` do editor de tilemap.
  Não edite o mesmo mapa nos dois editores ao mesmo tempo: cada um recarrega quando o outro grava.

## Arquivos

`index.ts` (registro), `editor.ts` (orquestra), `viewport.ts` (canvas, gizmos, entrada),
`store.ts` (estado + desfazer), `model.ts` (fábricas, árvore, matrizes), `assets.ts` (imagens/atlas/tilemap),
`hierarchy.ts`, `inspector.ts` (inspetor, camadas, cena), `codegen.ts`, `ui.ts` (widgets + CSS de layout),
`loaders.ts` (loaders de runtime Lua/C#), `tilemap-mode.ts` (objetos de tilemap ⇄ cena),
`icons.ts` (pixel icons extras via `registerPixelIcon`: rect, circle, collider, empty, move, unlock, eyeoff,
paste, duplicate, magnet, align, up, multi; e desenho deles no canvas).

Visual segue `DESIGN.md`: só pixel icons, cores pelos tokens, classes `.btn`, `.tb-btn`, `.input`, `.card`.
