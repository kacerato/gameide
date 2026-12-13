# GameIDE — IDE mobile de jogos 2D (LÖVE2D, Solar2D, MonoGame)

App vertical, tela cheia, editor em primeiro lugar. Interface e textos em **português**.

## Arquitetura
- **UI**: TypeScript + Vite, sem framework (helpers em `src/ui/dom.ts`: `h()`, `fill()`, `icon()`). Editor: CodeMirror 6.
- **Shell nativo**: Tauri 2 (Rust) para Android, iOS, Windows, macOS, Linux (`src-tauri/`).
- **Runtimes**: motores reais (LÖVE/Solar2D em C++, MonoGame em .NET) via transporte nativo; runtime web emulado (wasmoon/Lua 5.4) como alternativa rápida.
- **Tudo é extensão.** O core nunca importa um framework específico.

## Contrato (leia antes de tudo): `src/core/types.ts`
- Framework: `src/extensions/<id>/index.ts` → `export default` um `FrameworkExtension`.
- Runtime web do framework: `src/extensions/<id>/runtime/index.ts` → `export default` um `RuntimeFactory` (roda dentro do iframe `preview.html`).
- Ferramenta: `src/tools/<id>/index.ts` → `export default` um `ToolExtension`; em `activate(ctx)` registra painéis, editores de arquivo, comandos, transportes de preview e alvos de build.
- Descoberta automática via `import.meta.glob`: **não edite** `main.ts`/`registry.ts` para registrar algo.

## Serviços do core
`src/core/`: `fs.ts` (VFS IndexedDB / lightning-fs, também usado pelo isomorphic-git), `project.ts`, `registry.ts`, `preview-controller.ts` + `preview-protocol.ts` (transportes), `debug.ts` (breakpoints, logs, métricas, estado de pausa), `workbench.ts` (abrir arquivos/painéis), `settings.ts`, `events.ts`.
- Caminhos passados ao workbench/editor/debugger são **relativos ao projeto** (`main.lua`, `assets/hero.png`).
- Manifesto do projeto: `gameide.json` (`ProjectManifest`).
- Linguagem: `src/editor/services.ts` tem serviços genéricos Lua/C#/GLSL/JSON e gera IntelliSense a partir de `ApiDoc[]` do framework.

## Visual
Siga `DESIGN.md`: só pixel icons via `icon()`, tokens de cor, acento `--fw`, sem emoji/gradiente/blur.

## Comandos
- `npm run dev` (porta 5173), `npm run typecheck`, `npm run build`.
- Cada sessão paralela tem uma porta própria em `.claude/launch.json` (`gameide-<nome>`).

## Regras para trabalho paralelo
- Cada sessão mexe só nas suas pastas. Mudança necessária no core → pequena, retrocompatível, e descrita no relatório final.
- Não rodar `npm install` (dependências já instaladas); se precisar de pacote novo, informe no relatório.
- Não commitar, não trocar de branch.
- `npm run typecheck` precisa passar para os seus arquivos.
