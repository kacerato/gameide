import type { ToolExtension } from '../../core/types';
import { openAtlasEditor } from './editor';
import { newAtlas } from './model';

/** Spritesheet slicing / texture atlas packing with LÖVE, Solar2D and MonoGame exporters. */
const ext: ToolExtension = {
  kind: 'tool',
  id: 'gameide.atlas',
  name: 'Spritesheet / Atlas',
  version: '1.0.0',
  description: 'Fatia spritesheets por grade ou detecção automática e empacota várias imagens (MaxRects) em PNG + JSON, exportando quads (LÖVE), imageSheet (Solar2D) e JSON (MonoGame).',
  icon: 'atlas',
  activate(ctx) {
    return ctx.registerEditor({
      id: 'gameide.atlas.editor',
      title: 'Atlas',
      icon: 'atlas',
      extensions: ['.atlas.json'],
      priority: 10,
      open: (el, file, c) => openAtlasEditor(el, file, c),
      newFile: [{ label: 'Spritesheet / atlas (.atlas.json)', defaultName: 'sprites.atlas.json', create: () => JSON.stringify(newAtlas(), null, 2) }],
    });
  },
};

export default ext;
