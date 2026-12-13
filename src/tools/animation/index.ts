import type { ToolExtension } from '../../core/types';
import { openAnimEditor } from './editor';
import { newAnim } from './model';

/** 2D frame animations built from atlas frames (.anim.json). */
const ext: ToolExtension = {
  kind: 'tool',
  id: 'gameide.animation',
  name: 'Animações 2D',
  version: '1.0.0',
  description: 'Clipes de animação por frames de um atlas: fps, loop/uma vez/pingue-pongue, preview ao vivo e exportação para LÖVE, Solar2D (sequenceData) e MonoGame.',
  icon: 'anim',
  activate(ctx) {
    return ctx.registerEditor({
      id: 'gameide.animation.editor',
      title: 'Animação',
      icon: 'anim',
      extensions: ['.anim.json'],
      priority: 10,
      open: (el, file, c) => openAnimEditor(el, file, c),
      newFile: [{ label: 'Animação 2D (.anim.json)', defaultName: 'personagem.anim.json', create: () => JSON.stringify(newAnim(), null, 2) }],
    });
  },
};

export default ext;
