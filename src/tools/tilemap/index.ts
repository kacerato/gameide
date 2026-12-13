import type { Disposable, ToolExtension } from '../../core/types';
import { openTiledImport, openTilemapEditor } from './editor';
import { newTilemap } from './model';

/** Tilemap editor (.tilemap.json) with Tiled .tmx/.tmj import and export. */
const ext: ToolExtension = {
  kind: 'tool',
  id: 'gameide.tilemap',
  name: 'Tilemap',
  version: '1.0.0',
  description: 'Mapas de tiles com vários tilesets e camadas, pincel/balde/borracha/retângulo, camada de colisão e objetos; importa e exporta Tiled (.tmx, .tmj e Lua para STI).',
  icon: 'tilemap',
  activate(ctx) {
    const ds: Disposable[] = [
      ctx.registerEditor({
        id: 'gameide.tilemap.editor',
        title: 'Tilemap',
        icon: 'tilemap',
        extensions: ['.tilemap.json'],
        priority: 10,
        open: (el, file, c) => openTilemapEditor(el, file, c),
        newFile: [{ label: 'Tilemap (.tilemap.json)', defaultName: 'fase1.tilemap.json', create: () => JSON.stringify(newTilemap()) }],
      }),
      ctx.registerEditor({
        id: 'gameide.tilemap.tiled',
        title: 'Mapa do Tiled',
        icon: 'tilemap',
        extensions: ['.tmx', '.tmj'],
        priority: 1,
        open: (el, file, c) => openTiledImport(el, file, c),
      }),
    ];
    return { dispose: () => ds.forEach((d) => d.dispose()) };
  },
};

export default ext;
