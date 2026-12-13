import type { Disposable, ToolExtension } from '../../core/types';
import { openFntViewer, openFontEditor } from './editor';

/** Font preview (TTF/OTF/WOFF) and BMFont generator/viewer. */
const ext: ToolExtension = {
  kind: 'tool',
  id: 'gameide.fonts',
  name: 'Fontes',
  version: '1.0.0',
  description: 'Pré-visualização de fontes TTF/OTF/WOFF e gerador de bitmap fonts (.fnt BMFont + PNG) com contorno e modo pixel art; visualizador de .fnt.',
  icon: 'font',
  activate(ctx) {
    const ds: Disposable[] = [
      ctx.registerEditor({ id: 'gameide.fonts.editor', title: 'Fonte', icon: 'font', extensions: ['.ttf', '.otf', '.woff', '.woff2'], priority: 10, open: (el, f, c) => openFontEditor(el, f, c) }),
      ctx.registerEditor({ id: 'gameide.fonts.fnt', title: 'Bitmap font', icon: 'font', extensions: ['.fnt'], priority: 10, open: (el, f, c) => openFntViewer(el, f, c) }),
    ];
    return { dispose: () => ds.forEach((d) => d.dispose()) };
  },
};

export default ext;
