import { loadExternalExtension } from '../core/loader';
import { registry } from '../core/registry';
import type { PanelContribution } from '../core/types';
import { h } from '../ui/dom';

/** Installed extensions (frameworks + tools) and loading third-party ones by URL. */
export const extensionsPanel: PanelContribution = {
  id: 'extensions', title: 'Extensões', icon: '🧩', location: 'more', order: 80,
  mount(el, ctx) {
    el.classList.add('scroll', 'pad');
    const render = () => {
      const caps = (c: any) => Object.entries(c).filter(([, v]) => v === true).map(([k]) => k).join(', ');
      el.replaceChildren(
        h('div', { class: 'row gap' },
          h('button', { class: 'btn', onclick: async () => {
            const url = await ctx.notify.prompt('URL do módulo ES da extensão (.js):', 'https://');
            if (!url) return;
            try { const ext = await loadExternalExtension(url); ctx.notify.info(`Extensão ${ext.name} instalada`); render(); } catch (e: any) { ctx.notify.error(e.message); }
          } }, '+ Instalar por URL'),
          registry.panels.some((p) => p.id === 'marketplace') && h('button', { class: 'btn primary', onclick: () => ctx.workbench.showPanel('marketplace') }, 'Explorar comunidade')),
        h('h3', null, 'Frameworks'),
        ...[...registry.frameworks.values()].map((f) => h('div', { class: 'card', style: { borderLeft: `4px solid ${f.color ?? '#666'}` } },
          h('b', null, f.icon ?? '', ' ', f.name, ' ', h('small', null, 'v' + f.version)), h('p', null, f.description),
          h('small', { class: 'muted' }, `Linguagem: ${f.language} • Templates: ${f.templates.length} • Builds: ${registry.targetsFor(f.id).length} • Runtime: ${caps(f.runtime.capabilities)}`),
          registry.external.has(f.id) && h('button', { class: 'btn small', onclick: () => { removeExternal(f.id); ctx.notify.info('Removida. Reinicie o app.'); } }, 'Remover'))),
        h('h3', null, 'Ferramentas'),
        ...[...registry.tools.values()].map((t) => h('div', { class: 'card' }, h('b', null, t.icon ?? '', ' ', t.name, ' ', h('small', null, 'v' + t.version)), h('p', null, t.description),
          registry.external.has(t.id) && h('button', { class: 'btn small', onclick: () => { removeExternal(t.id); ctx.notify.info('Removida. Reinicie o app.'); } }, 'Remover'))),
      );
    };
    render();
    return ctx.events.on('registry:changed', render);
  },
};

function removeExternal(id: string) {
  const list = JSON.parse(localStorage.getItem('gameide.externalExtensions') || '[]') as { id: string; url: string }[];
  localStorage.setItem('gameide.externalExtensions', JSON.stringify(list.filter((x) => x.id !== id)));
}
