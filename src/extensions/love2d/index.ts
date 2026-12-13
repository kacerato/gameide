import type { FrameworkExtension } from '../../core/types';
import { templates } from './templates';
import { snippets } from './snippets';
import { loveLanguageService } from './lint';
import { sceneCodegen } from './scene';
import { buildTargets } from './build';
import { registerFormatterCommands } from './format';

/**
 * LÖVE 11.5 framework extension.
 *  - docs: ApiDoc[] lazily loaded from ./docs (completion, hover, signature help, docs browser)
 *  - runtime: ./runtime (web emulation over the shared Lua VM in src/runtime/lua)
 *  - templates, snippets, LÖVE-aware lint, scene codegen, build targets (.love, web, desktop/mobile)
 */
const love2d: FrameworkExtension = {
  kind: 'framework',
  id: 'love2d',
  name: 'LÖVE',
  version: '11.5.0',
  description: 'Framework 2D em Lua. Preview web emulado com depurador, hot reload e build .love.',
  author: 'GameIDE',
  icon: 'heart',
  color: '#e74a99',
  language: 'lua',
  sourceExtensions: ['.lua'],
  defaultEntry: 'main.lua',
  defaultResolution: { width: 800, height: 600 },
  templates,
  snippets,
  docs: async () => (await import('./docs')).loadDocs(),
  languageServices: [loveLanguageService],
  sceneCodegen,
  buildTargets,
  runtime: {
    capabilities: {
      hotReload: true,
      breakpoints: true,
      stepping: true,
      variables: true,
      evaluate: true,
      touch: true,
      audio: true,
      shaders: true,
      profiler: { fps: true, frameTime: true, memory: true, drawCalls: true, functionTimings: true },
    },
    notes: [
      'Preview web: LÖVE 11.5 reimplementado sobre Lua 5.4 (wasmoon) + Canvas2D/WebGL/WebAudio.',
      '- Lua 5.4 em vez de LuaJIT: shims para unpack, setfenv/getfenv, loadstring, table.getn, math.pow/atan2/mod e a biblioteca bit; tostring/print/string.format mostram 3 em vez de 3.0. Diferenças restantes: "x"..3.0 vira "x3.0", sem FFI nem module().',
      '- Gráficos em Canvas2D: transformações, canvas, quads, spritebatch, malhas (textura afim), partículas, stencil (máscara por recorte), scissor, fontes TTF e de imagem. Modos de mistura aproximados.',
      '- Shaders: pixel shaders GLSL (effect) traduzidos para WebGL e aplicados ao desenhar imagens/canvas; vertex shaders e shaders em formas primitivas não são suportados.',
      '- Física: subconjunto próprio (não é Box2D): círculo, polígono, retângulo, aresta, corrente; juntas distance/revolute/weld/rope/mouse; callbacks begin/end/preSolve/postSolve. Resultados numéricos diferem do Box2D.',
      '- love.thread é cooperativo (corrotinas); Channel:demand cede em vez de bloquear.',
      '- Sem vídeo, love.data.compress, Source em fila, CompressedImageData. Arquivos salvos ficam no armazenamento do navegador.',
      '- Depurador: breakpoints (condicionais e logpoints), passo a passo e variáveis. Código chamado por funções nativas (table.sort, gsub) não pausa.',
      'Para compatibilidade total use o runtime nativo (LÖVE real).',
    ].join('\n'),
  },
  activate(ctx) {
    return registerFormatterCommands(ctx);
  },
};

export default love2d;
