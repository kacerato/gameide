import type { ToolExtension } from '../../core/types';
import { mountAssetsPanel } from './panel';

let current: { refreshIfStale(): void } | null = null;

/** "Assets" navigation panel: visual browser of every asset in the project. */
const ext: ToolExtension = {
  kind: 'tool',
  id: 'gameide.assets-panel',
  name: 'Painel de Assets',
  version: '1.0.0',
  description: 'Navegador visual de assets com miniaturas, filtros por tipo, importação do dispositivo e "copiar código de carregamento" para o framework do projeto.',
  icon: 'palette',
  activate(ctx) {
    return ctx.registerPanel({
      id: 'assets',
      title: 'Assets',
      icon: 'palette',
      location: 'nav',
      order: 30,
      mount: (el, c) => { const d = mountAssetsPanel(el, c); current = d as unknown as { refreshIfStale(): void }; return d; },
      onShow: () => current?.refreshIfStale(),
    });
  },
};

export default ext;
