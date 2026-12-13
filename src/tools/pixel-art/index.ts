import type { ToolExtension } from '../../core/types';
import { openPixelEditor } from './editor';
import { newFileContent } from './model';

/** Pixel art editor for .png and layered .pixel.json files. */
const ext: ToolExtension = {
  kind: 'tool',
  id: 'gameide.pixel-art',
  name: 'Pixel Art',
  version: '1.0.0',
  description: 'Editor de pixel art: lápis, balde, formas, seleção, simetria, paletas .hex/.gpl, camadas, frames com onion skin e exportação PNG.',
  icon: 'palette',
  activate(ctx) {
    return ctx.registerEditor({
      id: 'gameide.pixel-art.editor',
      title: 'Pixel Art',
      icon: 'palette',
      extensions: ['.pixel.json', '.png'],
      priority: 10,
      open: (el, file, c) => openPixelEditor(el, file, c),
      newFile: [
        { label: 'Pixel art (.pixel.json, 32×32)', defaultName: 'sprite.pixel.json', create: () => newFileContent(32, 32) },
        { label: 'Pixel art (.pixel.json, 16×16)', defaultName: 'icone.pixel.json', create: () => newFileContent(16, 16) },
      ],
    });
  },
};

export default ext;
