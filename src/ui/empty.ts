import { h } from './dom';

export function emptyState(kind: string, title: string, message: string, label: string, action: () => void) {
  return h('div', { class: 'empty-illustrated' },
    h('img', { src: './brand/empty-' + kind + '.svg', alt: '', width: 160, height: 96 }),
    h('h3', null, title), h('p', null, message),
    h('button', { class: 'btn primary', onclick: action }, label));
}
