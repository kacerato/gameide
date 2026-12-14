# GameIDE Android: teste de ponta a ponta no aparelho

- **Aparelho:** POCO F7 (Xiaomi), Android 17, 1280×2772 em retrato, WebView 159.
- **Período:** 13 e 14/12/2026.
- **Como foi testado:** com um APK de teste arm64 com o inspetor do WebView ligado. A mesma chave mantém os dados entre as versões. Toques e teclas reais foram enviados via `adb`. As capturas estão nesta pasta; foram excluídas as que mostravam dados pessoais (notificações, contatos, tela inicial).
- **Versão final no aparelho:** `games/_builds-android/gameide-0.1.0.apk`, sem o inspetor.

## Entregas
| Arquivo | Tamanho | SHA-256 |
|---|---|---|
| `games/_builds-android/gameide-0.1.0.apk` | 38,9 MB (arm64, armv7, x86, x86_64) | `1293e648…16351397` |
| `games/_builds-android/gameide-0.1.0.aab` | 19,9 MB | `7cc18ecd…10ddc1e2` |

- Pacote `dev.gameide.app`, targetSdk 35, compileSdk 36, minSdk 24.
- O APK tem assinatura v2 (verificada com `apksigner verify`); o AAB passou no `jarsigner -verify`.
- Assinado com a chave de exemplo `gameide-exemplos.jks`. Para publicar, use uma chave de upload própria.

## Passou no aparelho
| Área | Resultado | Captura |
|---|---|---|
| Abertura | Retrato, tela cheia imersiva, fundo escuro; nada fica sob a câmera ou a barra de gestos | 01 |
| Novo projeto (LÖVE, Solar2D, MonoGame) | Template → nome/resolução → Criar | 02 |
| Editor | Barra de teclas extras e de ações; autocomplete com documentação | 03, 04 |
| Teclado virtual | O WebView encolhe (806 → 475 px); o editor continua visível acima do teclado | 04 |
| Documentação ao segurar | Abre a folha "Documentação" | 05 |
| Gaveta de arquivos | Abre; fecha com Voltar | 06 |
| Preview web LÖVE | WebAssembly a 60 FPS; toque move o jogador | 07, 08 |
| Girar / opções / gamepad | Paisagem; gamepad virtual move o jogador (→ por 1,5 s) | 09–11, 13 |
| Segundo plano | Home e volta: mesmo processo, jogo ainda rodando | 14 |
| Depurador | Breakpoint pela margem, pausa real em `main.lua:33`, pilha, variáveis, passo, continuar | 15, 16 |
| Editor de cena | Nova cena, adicionar retângulo, arrastar com o dedo | 17, 18 |
| Pixel art | Desenho com o dedo | 19 |
| Tilemap | Abre, grade 30×20 | 20 |
| Git | Inicializar, preparar, commit, histórico | 22 |
| Build | `.love` e "Exportar projeto (.zip)" gerados no app | 23, 24 |
| Solar2D | Preview com física por toque | 26 |
| MonoGame | Preview web (emulação C#) a 60 FPS | 27 |
| Persistência | Depois de o app ser encerrado, reabre no projeto com os arquivos | — |
| Backend Rust | `host_info` (android/aarch64), lint selene, `workspace_sync` | — |
| Transportes nativos | Indisponíveis sem erro; o preview usa o runtime web | — |

## Rodada 3 (14/12): correções do core conferidas no aparelho
| Item | Resultado | Captura |
|---|---|---|
| Tela cheia do preview | Tela cheia por CSS com botão X; o X sai e a barra do preview volta | 12, 12b |
| Toque longo no editor | Só a folha "Documentação"; sem balão duplicado e sem alças de seleção | 05b |
| Voltar | Fecha, nesta ordem, folha → tela cheia → gaveta; sem nada aberto, o app vai para segundo plano (mesmo processo; o jogo continua rodando ao voltar) | — |
| Template Top-down em paisagem | Jogador visível; as gemas ainda ficam só na parte esquerda do mundo | 09b |

## Rodada 4 (14/12): interface não selecionável, extensões lentas, templates LÖVE
| Item | Resultado | Captura |
|---|---|---|
| Partida a frio | 3 frameworks, 16 ferramentas e 18 painéis já na primeira leitura (cerca de 1 s após abrir) | — |
| Toque longo na interface | Título do projeto, aba do editor, botão da navegação e item da gaveta: nenhuma seleção nem menu | 28 |
| Editor ainda seleciona | Toque longo em `score` seleciona a palavra, **mas não aparece a barra Copiar/Colar do Android** e a barra de ações não tem Copiar/Colar: hoje não dá para copiar código no celular | 30 |
| Templates LÖVE retrato/paisagem | "Plataforma" se reorganiza em retrato; em paisagem, a plataforma da direita fica cortada na borda | 31, 32 |

## Corrigido nesta sessão (`src-tauri`, `src/tools/native`)
1. **Voltar encerrava o app.** Agora é tratado pelo evento oficial `back-button` do Tauri (`onBackButtonPress`), na ordem:
   - evento cancelável `gameide:back` (a gaveta fecha);
   - histórico do WebView (as folhas fecham);
   - app vai para segundo plano (`GameIDEAndroid.moveToBack()`) em vez de ser destruído.

   Na rodada 3, as folhas do core deixaram de usar o histórico. Por isso o Voltar passou a enviar
   **Escape à camada de cima**, seguindo o contrato de teclado do core: `.modal-back` (folhas e diálogos) →
   tela cheia por CSS do preview → gaveta. Verificado no aparelho.
2. **"Baixar" não fazia nada.** O WebView ignora download de blob. Agora o arquivo é gravado no cache do app e entregue à folha de compartilhamento do Android (`FileProvider`), de onde o usuário salva ou envia. Verificado no aparelho.
3. **`workspace_sync` falhava no Android** ("esperado corpo binário"): a IPC móvel entrega o `Uint8Array` como JSON. O comando agora aceita os dois formatos, com teste unitário.
4. **Lint selene ruidoso**: a regra `multiple_statements` agora vem desligada por padrão.

## Pendente: core/UI (fora das pastas desta sessão)
- **Copiar/colar no editor (prioridade):** a seleção funciona, mas sem a barra nativa do Android e sem botões na barra de ações. Provável efeito do toque longo que agora bloqueia o `contextmenu`. Sugestão: botões Copiar/Recortar/Colar na barra de ações quando houver seleção, ou liberar o `contextmenu` dentro do editor.
- **Gamepad virtual da IDE:** quando ligado, sobrepõe-se aos botões de toque do próprio jogo (capturas 31 e 32).
- **Tela cheia por CSS:** a navegação inferior continua por cima do preview (captura 12).
- **Textos da interface selecionáveis:** um toque longo seleciona rótulos como "Todos os projetos" na gaveta, com as alças nativas (captura 05c). Sugestão: `user-select: none` fora do editor e dos campos.
- **Voltar nos painéis:** os painéis (Mais, Build, Git…) poderiam escutar `gameide:back` e voltar ao painel anterior. Hoje, o Voltar nesses painéis manda o app para segundo plano.
- **Navegação inferior com teclado aberto:** continua visível acima do teclado e ocupa espaço (captura 17).
- **Jogo em paisagem no celular em retrato:** o gamepad virtual fica por cima do jogo, mesmo com espaço livre abaixo (captura 27).
- **Isolamento cross-origin:** não há `crossOriginIsolated`/`SharedArrayBuffer` no WebView do Android. O runtime já trata isso como opcional.
- **Funções da biblioteca padrão Lua:** `table.insert` e outras não têm documentação ao segurar.

## Pendente: extensões
- **MonoGame:** o aviso "use o runtime nativo .NET" aparece no Android, onde ele não existe.
- **LÖVE, template "Plataforma":** em paisagem, a plataforma da direita fica cortada (captura 32).
- **LÖVE, template "Top-down com toque":** em paisagem o jogador já aparece, mas as gemas surgem só na parte esquerda do mundo (captura 09b).
- **Tilemap:** pintar exige um tileset. Adicionar um abre o seletor de arquivos do sistema, que não foi testado.

## Dados de teste deixados no aparelho
Três projetos ("Top-down com toque", "Física", "Plataforma") e o autor git "Teste GameIDE / teste@exemplo.invalid" nas configurações do app. Dá para apagá-los pela tela de projetos.
