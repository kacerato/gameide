import { events } from '../core/events';
import { project } from '../core/project';
import { registry } from '../core/registry';
import type { ApiDoc, PanelContribution } from '../core/types';
import { renderDoc } from '../editor/code-editor';
import { debounce, h } from '../ui/dom';

/** Integrated documentation browser for the active framework (offline, from extension docs). */
export const docsPanel: PanelContribution = {
  id: 'docs', title: 'Docs', icon: 'book', location: 'more', order: 60,
  mount(el, ctx) {
    el.classList.add('docs-panel');
    const input = h('input', { class: 'input', 'aria-label':'Pesquisar documentação', placeholder: 'Buscar na API… (ex: graphics.draw)', autocapitalize: 'off', autocorrect: 'off' }) as HTMLInputElement;
    const fwSel = h('select', { class: 'input small', 'aria-label':'Framework' }) as HTMLSelectElement;
    const list = h('div', { class: 'docs-list' });
    const detail = h('div', { class: 'docs-detail' });
    el.append(h('div', { class: 'row gap pad' }, fwSel, input), list, detail);
    let docs: ApiDoc[] = [];

    const loadFw = async (selected = project.manifest?.framework) => {
      fwSel.replaceChildren(...[...registry.frameworks.values()].map((f) => h('option', { value: f.id, selected: f.id === selected }, f.name)));
      docs = await registry.getDocs(fwSel.value);
      render();
    };
    const render = () => {
      const q = input.value.trim().toLowerCase();
      const hits = docs.filter((d) => !q || d.name.toLowerCase().includes(q) || d.description.toLowerCase().includes(q))
        .sort((a, b) => (a.name.toLowerCase().startsWith(q) ? -1 : 0) - (b.name.toLowerCase().startsWith(q) ? -1 : 0) || a.name.localeCompare(b.name))
        .slice(0, 300);
      detail.hidden = true; list.hidden = false;
      list.replaceChildren(...hits.map((d) => h('button', { class: 'doc-item', onclick: () => show(d) },
        h('code', null, d.name), h('small', null, d.kind, d.isCallback ? ' • callback' : ''), h('span', null, d.description.slice(0, 90)))),
        hits.length ? '' : h('p', { class: 'muted pad' }, docs.length ? 'Nada encontrado' : 'Este framework não tem documentação instalada.'));
    };
    const insert = (text:string) => {
      const editor = ctx.workbench.activeEditor();
      if (!editor) return ctx.notify.warn('Abra um arquivo de código para inserir o trecho.');
      ctx.workbench.showPanel('code');
      editor.insert(text);
    };
    const show = (d: ApiDoc) => {
      list.hidden = true; detail.hidden = false;
      detail.replaceChildren(
        h('button', { class: 'btn small ghost', onclick: () => render() }, 'Voltar à lista'),
        renderDoc(d),
        h('div', { class: 'row gap' },
          d.example && h('button', { class: 'btn small', onclick: () => insert(d.example!) }, 'Inserir exemplo'),
          h('button', { class: 'btn small', onclick: () => insert(d.isCallback ? `function ${d.name}(${(d.params ?? []).map((p) => p.name).join(', ')})\n\nend\n` : d.name) }, 'Inserir no código'),
          d.url && h('a', { class: 'btn small', href: d.url, target: '_blank', rel: 'noopener' }, 'Abrir doc oficial')));
    };
    input.addEventListener('input', debounce(render, 120));
    fwSel.addEventListener('change', () => void loadFw(fwSel.value));
    const subs = [
      events.on('docs:search', ({ query }: { query: string }) => { input.value = query; void loadFw(); }),
      events.on('project:opened', () => void loadFw()),
    ];
    void loadFw();
    return { dispose: () => subs.forEach((s) => s.dispose()) };
  },
};
