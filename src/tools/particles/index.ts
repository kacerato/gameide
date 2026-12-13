import type { ToolExtension } from '../../core/types';
import { openParticlesEditor } from './editor';
import { newParticles } from './model';

/** Particle emitter editor with live preview and LÖVE/Solar2D exporters. */
const ext: ToolExtension = {
  kind: 'tool',
  id: 'gameide.particles',
  name: 'Partículas',
  version: '1.0.0',
  description: 'Emissor de partículas com taxa, vida, velocidade, ângulo, gravidade, cores e tamanhos ao longo do tempo e mistura; preview animado e exportação para love.graphics.newParticleSystem e display.newEmitter.',
  icon: 'particles',
  activate(ctx) {
    return ctx.registerEditor({
      id: 'gameide.particles.editor',
      title: 'Partículas',
      icon: 'particles',
      extensions: ['.particles.json'],
      priority: 10,
      open: (el, file, c) => openParticlesEditor(el, file, c),
      newFile: [{ label: 'Efeito de partículas (.particles.json)', defaultName: 'fogo.particles.json', create: () => JSON.stringify(newParticles(), null, 2) }],
    });
  },
};

export default ext;
