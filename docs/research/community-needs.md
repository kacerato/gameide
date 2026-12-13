# Necessidades recorrentes das comunidades (pesquisa dez/2026)

**Limites:** os fóruns do LÖVE (love2d.org, 403), o Reddit e as avaliações do Google Play não puderam ser lidos. As evidências abaixo são só de páginas que foram abertas. **Antes de fechar prioridades, revisar manualmente:** Reddit (r/love2d, r/monogame), fóruns do LÖVE, avaliações de 1–2 estrelas do LÖVE for Android, Acode e Dcoder.

Legenda: ✅ já coberto · 🟡 parcial · ❌ não coberto

| # | Dor | Comunidade | Evidência | Ideia | Status |
|---|---|---|---|---|---|
| 1 | Play Store: AAB, target API, páginas de 16 KB, toolchain exato | LÖVE, Solar2D | [Solar2D](https://forums.solar2d.com/t/android-build-keystore-not-valid/355187), [guia LÖVE](https://use-l-ve2d.pages.dev/) | Play Store preflight | 🟡 |
| 2 | Keystore inválida, perda de keystore | Solar2D, LÖVE | mesmas | Assistente de keystore + cofre + lembrete de backup | ❌ |
| 3 | Erros de build opacos (código 256, MSB3073) | Solar2D, MonoGame | [MonoGame #7905](https://www.github.com/MonoGame/MonoGame/issues/7905), [iOS forum](https://community.monogame.net/c/ios/7) | Explicador de erros | ❌ |
| 4 | iOS exige Mac; export Xcode incompleto | LÖVE, MonoGame, Codea | [guia](https://use-l-ve2d.pages.dev/), [Codea](https://apps.apple.com/us/app/codea/id439571171) | Projeto Xcode completo + build na nuvem + checklist TestFlight | 🟡 |
| 5 | Debugger Lua (só ZeroBrane, interface datada) | Solar2D | [IDEs](https://forums.solar2d.com/t/best-ides-and-or-editors-for-solar2d/357092) | Já existe | ✅ |
| 6 | Autocomplete da API difícil de configurar | Solar2D | [autocomplete](https://forums.solar2d.com/t/recommended-free-ide-with-autocomplete/345753) | Já vem configurado | ✅ |
| 7 | Erro só no aparelho, stack sem símbolos | Solar2D | [device](https://forums.solar2d.com/t/how-to-debug-runtime-error-that-doesnt-occur-on-simulator-just-on-device/317473?page=2) | Console remoto + handler que manda o trace | 🟡 |
| 8 | Live build falha por rede | Solar2D | [NOX](https://forums.solar2d.com/t/can-live-builds-be-used-with-the-android-simulator-nox/350347) | QR + `adb reverse` + diagnóstico | 🟡 |
| 9 | MGCB Editor não abre | MonoGame | [MGCB](https://community.monogame.net/t/vs-2022-monogame-3-8-0-content-pipeline-mgcb-wont-load/18670) | Content Pipeline visual integrado | ❌ |
| 10 | Shader `.fx` fora do Windows | MonoGame | [#7905](https://www.github.com/MonoGame/MonoGame/issues/7905) | Compilação remota/pré-compilada com erros no editor | 🟡 |
| 11 | Hot reload de conteúdo e shader | MonoGame | [wishlist](https://community.monogame.net/t/monogame-feature-wishlist/6850?page=13), [shaders](https://community.monogame.net/t/hot-reloading-of-shader-files/17621) | Recompilar XNB e trocar em execução | 🟡 |
| 12 | Conteúdo não encontrado no iOS | MonoGame | [iOS content](https://community.monogame.net/t/ios-monogame-3-8-1-303-unable-to-load-content/) | Verificador de bundle | ❌ |
| 13 | Escala de resolução, 22:9, notch | MonoGame, Solar2D | [MonoGame](https://community.monogame.net/t/implementing-correct-resolution-on-android/9923), [Solar2D](https://forums.solar2d.com/t/how-to-handle-higher-aspect-ratios/356838) | Resolução virtual + molduras + safe area | ❌ |
| 14 | Controles touch exigem reescrever o jogo | LÖVE, MonoGame | [itch.io](https://itch.io/post/15610035), [UI MonoGame](https://community.monogame.net/t/what-are-you-guys-using-for-ui-looking-for-a-simple-ui-for-monogame/8313) | Joystick e botões virtuais no editor de cena | ❌ |
| 15 | Teclado virtual e botão Voltar no Android | LÖVE | [love-android wiki](https://github.com/love2d/love-android/wiki/Keyboard-and-physical-Keys) | Lint + snippets | ❌ |
| 16 | Falta de biblioteca de UI | MonoGame | [UI](https://community.monogame.net/t/what-are-you-guys-using-for-ui-looking-for-a-simple-ui-for-monogame/8313), [editor](https://community.monogame.net/t/monogame-editor/8658) | Editor de layout de UI com codegen | 🟡 |
| 17 | Ferramentas visuais em frameworks code-first | MonoGame, Solar2D | [editor](https://community.monogame.net/t/monogame-editor/8658) | Já existe (cena, partículas, tilemap) | ✅ |
| 18 | Digitar no celular; perder trabalho quando o SO mata o app | coders mobile | [freeCodeCamp](https://forum.freecodecamp.org/t/what-is-best-way-to-practice-coding-on-mobile/55707.md) | Barra de símbolos (já existe) + autosave com journal | 🟡 |
| 19 | Acesso a arquivos no Android (SAF) | mobile, LÖVE | [Acode #932](https://www.github.com/deadlyjack/Acode/issues/932) | Import/export SAF, git como sync, onboarding | 🟡 |
| 20 | Curva de aprendizado, documentação, IA | Codea, Solar2D | [Codea](https://apps.apple.com/us/app/codea/id439571171), [Solar2D](https://forums.solar2d.com/t/best-ides-and-or-editors-for-solar2d/357092) | Docs inline (já existe), tutoriais interativos, templates completos, IA | 🟡 |

**Prioridades:** export e assinatura (1–4), kit mobile (13–15), ergonomia no celular (18–19), MonoGame Content Pipeline (9–12).
