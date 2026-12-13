import type { ToolExtension } from '../../core/types';
import { openShaderEditor } from './editor';
import { TEMPLATES } from './glsl';

/** Fragment shader editor with live WebGL preview (LÖVE effect(), Solar2D kernels and plain GLSL). */
const ext: ToolExtension = {
  kind: 'tool',
  id: 'gameide.shaders',
  name: 'Shaders',
  version: '1.0.0',
  description: 'Editor de shaders com preview WebGL ao vivo e uniforms editáveis (tempo, toque, texturas); converte shaders LÖVE (effect/extern) e kernels Solar2D para GLSL.',
  icon: 'prism',
  activate(ctx) {
    return ctx.registerEditor({
      id: 'gameide.shaders.editor',
      title: 'Shader',
      icon: 'prism',
      extensions: ['.glsl', '.frag', '.fs'],
      priority: 10,
      open: (el, file, c) => openShaderEditor(el, file, c),
      newFile: [
        { label: 'Shader LÖVE (.glsl)', defaultName: 'efeito.glsl', create: () => TEMPLATES.love },
        { label: 'Shader Solar2D (kernel .glsl)', defaultName: 'kernel.glsl', create: () => TEMPLATES.solar },
        { label: 'Shader GLSL (.frag)', defaultName: 'shader.frag', create: () => TEMPLATES.glsl },
      ],
    });
  },
};

export default ext;
