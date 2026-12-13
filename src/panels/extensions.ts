import { loadExternalExtension } from '../core/loader';
import { registry } from '../core/registry';
import type { PanelContribution } from '../core/types';
import { frameworkMark, installed, language } from '../ui/frameworks';
import { h, icon } from '../ui/dom';

/** Installed extensions (frameworks + tools) and loading third-party ones by URL. */
export const extensionsPanel: PanelContribution = {
  id: 'extensions', title: 'Extensões', icon: 'puzzle', location: 'more', order: 80,
  mount(el, ctx) {
    el.classList.add('scroll', 'pad');
    const render = () => {
      const names: Record<string,string> = { hotReload:'recarga ao vivo',breakpoints:'breakpoints',stepping:'execução passo a passo',variables:'variáveis',evaluate:'avaliação de expressões',touch:'toque',audio:'áudio',shaders:'shaders' };
      const caps = (c: object) => Object.entries(c).filter(([,v]) => v === true).map(([k]) => names[k] ?? k).join(', ');
      el.replaceChildren(
        h('div', { class: 'row gap' },
          h('button', { class: 'btn', onclick: async () => {
            const url = await ctx.notify.prompt('URL do módulo ES da extensão (.js):', 'https://');
            if (!url) return;
            try { const ext = await loadExternalExtension(url); ctx.notify.info(`Extensão ${ext.name} instalada`); render(); } catch (e: any) { ctx.notify.error(e.message); }
          } }, icon('plus'), 'Instalar por URL'),
          registry.panels.some((p) => p.id === 'marketplace') && h('button', { class: 'btn primary', onclick: () => ctx.workbench.showPanel('marketplace') }, 'Explorar comunidade')),
        h('h3', null, 'Frameworks'),
        ...installed().map((f) => h('div', { class: 'card' },
          h('b', {class:'row gap'}, frameworkMark(f.id), f.name, ' ', h('small', null, 'v' + f.version)), h('p', null, f.description),
          h('small', { class: 'muted' }, `Linguagem: ${language(f)} • Templates: ${f.templates.length} • Builds: ${registry.targetsFor(f.id).length} • Runtime: ${caps(f.runtime.capabilities)}`),
          registry.external.has(f.id) && h('button', { class: 'btn small', onclick: () => { removeExternal(f.id); ctx.notify.info('Removida. Reinicie o app.'); } }, 'Remover'))),
        h('h3', null, 'Ferramentas'),
        ...[...registry.tools.values()].map((t) => h('div', { class: 'card' }, h('b', {class:'row gap'},icon(t.icon ?? 'puzzle'), t.name, ' ', h('small', null, 'v' + t.version)), h('p', null, t.description),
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
