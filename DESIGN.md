# GameIDE: contrato visual

Uma bancada de devkit para jogos 2D, usada na vertical, no celular. A interface vem do mundo dos próprios jogos 2D: grade de tiles, pixels e cartuchos. Não é um "tema escuro moderno" genérico.

## Cores (tokens em `src/ui/styles.css`)
| Token | Valor | Papel |
|---|---|---|
| `--ink` | `#141822` | fundo do app e do editor (azul-tinta, não cinza) |
| `--panel` | `#1b202c` | barras, gavetas, cartões |
| `--raised` | `#242a38` | botões e itens tocáveis |
| `--line` / `--line-strong` | `#2f3647` / `#3d4559` | divisórias e bordas |
| `--text` / `--dim` / `--faint` | `#e3e6ec` / `#9aa1b1` / `#6b7385` | texto principal, secundário e terciário |
| `--fw` | cor do framework aberto (padrão âmbar `#e8a93b`) | **único acento**: aba ativa, item ativo da navegação, foco, botão primário |
| `--run` / `--err` / `--warn` / `--info` | verde / vermelho / laranja / azul | só para estados (executar, erro, aviso, info), nunca decoração |

Regra: um acento por tela, e ele vem do framework (`FrameworkExtension.color`). Não usar gradientes nem desfoque (blur).

## Tipografia
- Interface: **Atkinson Hyperlegible** (400/700), feita para legibilidade em tela pequena.
- Código, métricas e logs: **JetBrains Mono**. Não usar mono em rótulos de interface.
- Títulos em caixa normal (sentence case), sem texto todo em maiúsculas e sem "eyebrow".

## Ícones
- **Somente** o conjunto de pixel icons 12×12 (`src/ui/pixel-icons.ts`), via `icon('nome')` de `src/ui/dom.ts`. Nada de emoji nem de caracteres soltos (▶ ⚙ 📁).
- `PanelContribution.icon` e `EditorContribution.icon` recebem o **nome** de um pixel icon (`'play'`, `'bug'`, `'palette'`...).
- Ícone que falta: desenhe com `registerPixelIcon('nome', [12 linhas de 12 caracteres '#'/'.'])` na própria extensão. Mantenha traço de 1 a 2 px e silhueta legível a 12 px.
- Lista atual: `pixelIconNames()`.

## Forma
- Raio padrão `--r: 6px`.
- Assinatura: cantos em degrau de pixel (`.pixel`, `clip-path: var(--step)`) **apenas** no botão primário, no botão de executar e nos rótulos de cartucho dos projetos. Não espalhar.
- Alvos de toque com no mínimo 44 px. Sem efeitos que dependam de hover.
- O palco do preview usa a grade de 16 px. É o único lugar com padrão de fundo.

## Componentes compartilhados
`.btn`, `.btn.primary`, `.btn.ghost`, `.btn.small`, `.tb-btn`, `.input`, `.card`, `.row.gap`, `notify.pick/prompt/confirm`, `workbench.sheet()`. Use estes em vez de criar estilos próprios. Se faltar um token, adicione-o aqui e em `styles.css`.
