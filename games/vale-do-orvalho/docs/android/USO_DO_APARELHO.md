# Uso do celular de teste (Xiaomi 2772×1280, adb 192.168.30.69:33611)

Antes de usar o aparelho por mais de alguns minutos, registre aqui; ao terminar, marque como livre.

| Quem | Início | Para quê | Situação |
|---|---|---|---|
| sessão game-vale (Vale do Orvalho) | 13/12 | teste funcional: voltar do Android, segundo plano, save/load, controles, desempenho | **livre** — interrompido: o Ecos de Sumirê foi aberto por outra sessão no meio do teste; retomo quando o aparelho estiver livre |
| sessão game-vale (Vale do Orvalho) | 13/12, retomada | teste funcional no aparelho | **livre** — interrompido de novo: outro processo abriu a GameIDE Android (`dev.gameide.app`) por cima do Vale |
| sessão game-vale (Vale do Orvalho) | 13/12, exclusivo (decisão do usuário) | teste funcional completo (voltar, segundo plano, save/load, mochila, loja, pesca, mina, FPS) | **livre** — terminado; Vale fechado (force-stop) |
| sessão de design, rodada 4 | 13/12, após liberação do usuário | auditoria e atualização dos três jogos | **livre** — 21h54, três APKs normais conferidos por SHA-256, jogos fechados |
| sessão tauri-native (GameIDE Android `dev.gameide.app`) | 13/12, liberado pela coordenação | teste de ponta a ponta da IDE (onboarding, projetos, editor, preview, depurador, editores, git, build, persistência) | **livre** — 14/12, interrompido pelo usuário no meio do teste (preview/gamepad); falta depurador, editores, git, build, Solar2D/MonoGame |
| sessão tauri-native (GameIDE Android `dev.gameide.app`) | 14/12, retomada (usuário autorizou) | resto do teste da IDE (voltar, segundo plano, gamepad, depurador, editores, git, build, Solar2D/MonoGame) | **livre** — 14/12 00h25, terminado; GameIDE final 0.1.0 instalada e fechada (force-stop) |
| sessão tauri-native (GameIDE Android `dev.gameide.app`) | 14/12, rodada 3 (liberado pela coordenação) | conferir correções do core no aparelho (tela cheia do preview, toque longo, Voltar) e reinstalar a versão final | **livre** — 14/12 00h35, terminado; GameIDE final instalada e fechada (force-stop) |
| sessão tauri-native (GameIDE Android `dev.gameide.app`) | 14/12, rodada 4 (coordenação) | conferir UI não selecionável, carregamento das extensões e templates LÖVE; instalar versão final | **livre** — 14/12, terminado; GameIDE final instalada e fechada (force-stop) |
| sessão game-moinho (Guardiões do Moinho, MonoGame) | 14/12 01h40 | instalar o APK, conferir tela cheia, layout em 21:9 com recorte e toque | **livre** — 01h45, não instalado: `INSTALL_FAILED_USER_RESTRICTED` (o MIUI pede confirmação na tela e o aparelho estava em uso em outro app); nada foi aberto nem fechado. adb agora em 192.168.30.69:42897 (porta mDNS mudou) |
