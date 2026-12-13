import type { ToolExtension } from '../../core/types';
import './marketplace.css';
import { registerMarketplaceIcons } from './icons';
import { mountMarketplace, restoreInstalled } from './panel';

const tool: ToolExtension = {
  kind: 'tool',
  id: 'marketplace',
  name: 'Comunidade',
  version: '1.0.0',
  description: 'Catálogo de extensões, templates, bibliotecas Lua/NuGet e plugins; gerencia as dependências do projeto.',
  icon: 'store',
  activate(ctx) {
    registerMarketplaceIcons();
    // vazio = índice de exemplo embutido (src/tools/marketplace/sample-index.json)
    ctx.settings.defaults({ 'marketplace.indexUrl': '' });
    restoreInstalled(ctx);
    let panel: ReturnType<typeof mountMarketplace> | null = null;
    const ds = [
      ctx.registerPanel({
        id: 'marketplace', title: 'Comunidade', icon: 'store', location: 'more', order: 70,
        mount: (el, c) => (panel = mountMarketplace(el, c)),
        onShow: () => panel?.refresh(),
      }),
      ctx.registerCommand({ id: 'marketplace.open', title: 'Abrir Comunidade', category: 'Comunidade', run: (c) => c.workbench.showPanel('marketplace') }),
    ];
    return { dispose: () => ds.forEach((d) => d.dispose()) };
  },
};

export default tool;
