import type { ToolExtension } from '../../core/types';
import './build.css';
import { registerBuildIcons } from './icons';
import { mountBuildPanel } from './panel';
import { zipTarget } from './zip-target';

const tool: ToolExtension = {
  kind: 'tool',
  id: 'build',
  name: 'Build',
  version: '1.0.0',
  description: 'Gera builds dos alvos declarados pelos frameworks (no app, toolchain local ou servidor remoto), com histórico e artefatos.',
  icon: 'box',
  activate(ctx) {
    registerBuildIcons();
    let panel: ReturnType<typeof mountBuildPanel> | null = null;
    const ds = [
      ctx.registerBuildTarget('*', zipTarget),
      ctx.registerPanel({
        id: 'build', title: 'Build', icon: 'box', location: 'more', order: 60,
        mount: (el, c) => (panel = mountBuildPanel(el, c)),
        onShow: () => panel?.refresh(),
      }),
      ctx.registerCommand({ id: 'build.open', title: 'Abrir painel de build', category: 'Build', run: (c) => c.workbench.showPanel('build') }),
    ];
    return { dispose: () => ds.forEach((d) => d.dispose()) };
  },
};

export default tool;
