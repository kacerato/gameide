# asset-kit

Biblioteca compartilhada pelas ferramentas de assets (`pixel-art`, `atlas`, `animation`,
`tilemap`, `particles`, `fonts`, `audio`, `shaders`, `assets-panel`).

Não é uma extensão (não tem `index.ts`), então o registry não a descobre; cada ferramenta
importa daqui o que precisa:

- `ui.ts` – estilos injetados (`.ak-*`), botões, campos numéricos, toolbars touch-first.
- `io.ts` – leitura/escrita no VFS, autosave com debounce, PNG <-> canvas, seletor de arquivos.
- `view.ts` – `CanvasView`: zoom/pan com pinça, roda do mouse, ferramenta com 1 dedo.
- `history.ts` – pilha genérica de desfazer/refazer.
- `codegen.ts` – trechos de código de carregamento por framework (LÖVE, Solar2D, MonoGame).
