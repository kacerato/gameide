# Lacunas em relação a engines e editores 2D (pesquisa dez/2026)

Itens que o GameIDE já tem ficaram de fora. Dificuldade: P/M/G. Algumas URLs de documentação foram citadas de conhecimento e não reabertas: instancing, signals, AnimationTree, input, containers, navegação e áudio do Godot, entities do LDtk, templates e terrenos do Tiled, Feather do GameMaker, Confiner do Cinemachine, PICO-8 e Yarn.

## 1. Iteração no aparelho
| Feature | Quem tem | Dif. | Prior. |
|---|---|---|---|
| Preview remoto via QR/URL | Construct 3 ([manual](https://www.construct.net/en/animation-software/manual/overview/testing-projects), [blog](https://www.construct.net/blogs/construct-official-blog-1/introducing-remote-preview-877)) | M | Alta |
| Hot reload no aparelho com dev app | Defold ([hot-reload](https://defold.com/manuals/hot-reload), [dev-app](https://defold.com/manuals/dev-app)) | M/G | Alta |
| Debug remoto pela rede | Godot ([docs](https://docs.godotengine.org/en/4.4/tutorials/scripting/debug/overview_of_debugging_tools.html)), Codea Air Code ([App Store](https://apps.apple.com/app/439571171)) | M/G | Alta |
| Árvore de cena remota / inspetor ao vivo | Godot Remote tab (mesma doc) | M | Alta |
| Monitores com séries temporais | Godot ([debugger panel](https://docs.godotengine.org/en/4.0/tutorials/scripting/debug/debugger_panel.html)), Defold ([profiling](https://defold.com/manuals/profiling/)) | P/M | Média |

## 2. Cenas e lógica
| Feature | Quem tem | Dif. | Prior. |
|---|---|---|---|
| Prefabs com overrides | Godot ([instancing](https://docs.godotengine.org/en/stable/getting_started/step_by_step/instancing.html)), Tiled ([templates](https://doc.mapeditor.org/en/stable/manual/using-templates/)) | M | Alta |
| Propriedades exportadas no inspetor | Godot `@export`, LDtk ([docs](https://ldtk.io/docs/)) | M | Alta |
| Eventos/sinais visuais, event sheets | Godot ([signals](https://docs.godotengine.org/en/stable/getting_started/step_by_step/signals.html)), Construct ([events](https://www.construct.net/en/make-games/manuals/construct-3/project-primitives/events)) | G | Média |
| Máquina de estados | Godot ([AnimationTree](https://docs.godotengine.org/en/stable/tutorials/animation/animation_tree.html)) | M | Média |
| Editor de diálogos | [Yarn Spinner](https://www.yarnspinner.dev/) | M | Baixa |

## 3. Animação
| Feature | Quem tem | Dif. | Prior. |
|---|---|---|---|
| Timeline de keyframes por propriedade | Godot AnimationPlayer, GameMaker Sequences ([manual](https://manual.yoyogames.com/The_Asset_Editors/Sequences.htm)) | G | Alta |
| Editor de paths | GameMaker ([Paths](https://manual.yoyogames.com/The_Asset_Editors/Paths.htm)), Godot Path2D | P | Média |
| Tags, slices, 9-slice | Aseprite ([slices](https://www.aseprite.org/docs/slices/), [tags](https://www.aseprite.org/docs/tags/)) | P/M | Alta |
| Import `.aseprite` nativo | Unity ([docs](https://docs.unity3d.com/Packages/com.unity.2d.aseprite@1.2/manual/AsepriteFeatures)) | P/M | Alta |

## 4. Tilemaps
| Feature | Quem tem | Dif. | Prior. |
|---|---|---|---|
| Autotiling por terrenos/regras | Godot ([tilesets](https://docs.godotengine.org/en/4.2/tutorials/2d/using_tilesets.html)), Unity ([Rule Tile](https://docs.unity3d.com/Packages/com.unity.2d.tilemap.extras@1.6/manual/RuleTile.html)), Tiled ([terrain](https://doc.mapeditor.org/en/stable/manual/terrain/)) | M | Alta |
| IntGrid + auto-layers | LDtk ([auto-layers](https://ldtk.io/docs/general/auto-layers), [rules](https://ldtk.io/docs/general/auto-layers/auto-layer-rules)) | M | Média |
| Entidades tipadas, mundo multi-nível, import LDtk | LDtk ([docs](https://ldtk.io/docs/)) | M | Média |
| Pathfinding 2D | Godot ([navigation](https://docs.godotengine.org/en/stable/tutorials/navigation/navigation_introduction_2d.html)) | P/M | Média |

## 5. UI, input, áudio
| Feature | Quem tem | Dif. | Prior. |
|---|---|---|---|
| Editor de layout de UI | Godot ([containers](https://docs.godotengine.org/en/stable/tutorials/ui/gui_containers.html), [theme](https://docs.godotengine.org/en/stable/tutorials/ui/gui_using_theme_editor.html)), Defold ([GUI](https://defold.com/manuals/gui/)), Unity ([9-slice](https://docs.unity3d.com/Manual/sprite/9-slice/set-sprite-9slicing.html)) | G | Alta |
| Input map / rebinding | Godot ([input](https://docs.godotengine.org/en/stable/tutorials/inputs/input_examples.html)) | P/M | Alta |
| Localização | Godot ([gettext](https://docs.godotengine.org/en/4.5/tutorials/i18n/localization_using_gettext.html)) | P/M | Média |
| Mixer / buses | Godot ([audio buses](https://docs.godotengine.org/en/stable/tutorials/audio/audio_buses.html)) | M | Baixa |
| Câmera avançada | Unity ([Confiner2D](https://docs.unity3d.com/Packages/com.unity.cinemachine@3.1/manual/CinemachineConfiner2D.html)), Godot Camera2D | P | Média |

## 6. Código, IA, colaboração
| Feature | Quem tem | Dif. | Prior. |
|---|---|---|---|
| Assistente de IA / MCP | Codea ([App Store](https://apps.apple.com/app/439571171)) | M | Alta |
| Lint específico da engine | GameMaker Feather ([manual](https://manual.yoyogames.com)) | P/M | Média |
| Modo fantasy console + tracker de música | PICO-8 ([manual](https://www.lexaloffle.com/dl/docs/pico-8_manual.html)), TIC-80 ([wiki](https://github.com/nesbox/TIC-80/wiki)) | M | Média |
| Colaboração em tempo real | Nenhuma das engines estudadas oferece nativamente | G | Baixa/Média |
| Publicação web com 1 clique | GameMaker GX.games ([tutorial](https://gamemaker.io/tutorials/publish-to-gxc-tutorial)) | M | Média |
