import type { FrameworkExtension, ProjectTemplate } from '../core/types';
import { registry } from '../core/registry';
import { h, icon } from './dom';
import { accent } from './theme';

const builtins = ['love2d','solar2d','monogame'];
export const language = (fw: FrameworkExtension) => fw.language === 'csharp' ? 'C#' : fw.language === 'lua' ? 'Lua' : fw.language;
export const installed = () => [...registry.frameworks.values()].sort((a,b) => {
  const order = (id: string) => builtins.includes(id) ? builtins.indexOf(id) : builtins.length;
  return order(a.id) - order(b.id) || a.name.localeCompare(b.name);
});
export function frameworkMark(id: string) {
  return builtins.includes(id) ? h('img', { class: 'fw-mark', src: './brand/' + id + '.svg', alt: '' }) : icon('puzzle','fw-mark');
}
export function tagged<T extends HTMLElement>(el: T, fw?: FrameworkExtension) {
  el.dataset.accent = fw?.color ?? '';
  accent(el, fw?.color);
  return el;
}
export function thumbnail(template: ProjectTemplate) {
  const kind = template.id.match(/-(platformer|runner|touch|physics|composer|shader|topdown)$/)?.[1] ?? 'empty';
  return h('img', { class: 'template-art', src: './brand/' + kind + '.png', alt: '' });
}
export function frameworkRow(fw: FrameworkExtension, open: () => void, detail = false) {
  const info: Record<string,string> = {
    love2d: 'Jogos 2D em Lua, com recarga ao vivo.',
    solar2d: 'Cenas, eventos e física para jogos mobile.',
    monogame: 'Jogos em C# para desktop e celular.'
  };
  return tagged(h('button', { class: 'fw-row', onclick: open, title: 'Templates de ' + fw.name },
    frameworkMark(fw.id),
    h('span', { class: 'fw-name' }, h('b', null, fw.name), h('small', null, 'v' + fw.version),
      detail && h('span', null, info[fw.id] ?? fw.description)),
    h('span', {class: 'language'}, language(fw)), icon('right')), fw);
}
