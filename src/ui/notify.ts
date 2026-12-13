import type { Notifier } from '../core/types';
import { fill, h } from './dom';

/** Toasts, dialogs and pickers sized for touch. */
export function createNotifier(root: HTMLElement): Notifier {
  const toasts = h('div', { class: 'toasts' });
  root.append(toasts);

  const toast = (kind: string, msg: string, action?: { label: string; run(): void }, ms = 3500) => {
    const el = h('div', { class: `toast ${kind}` }, h('span', null, msg),
      action && h('button', { onclick: () => { action.run(); el.remove(); } }, action.label));
    el.addEventListener('click', (e) => { if (e.target === el) el.remove(); });
    toasts.append(el);
    setTimeout(() => el.remove(), action ? ms * 2 : ms);
  };

  const modal = (build: (box: HTMLElement, close: () => void) => void, cls = '') => {
    const back = h('div', { class: 'modal-back' });
    const box = h('div', { class: 'modal ' + cls });
    back.append(box);
    const close = () => back.remove();
    back.addEventListener('pointerdown', (e) => { if (e.target === back) { close(); (back as any).__cancel?.(); } });
    build(box, close);
    root.append(back);
    return back;
  };

  return {
    info: (m, a) => toast('info', m, a),
    warn: (m, a) => toast('warn', m, a),
    error: (m, a) => toast('error', m, a, 6000),
    progress(label) {
      const bar = h('div', { class: 'bar' });
      const txt = h('span', null, label);
      const el = h('div', { class: 'toast progress' }, txt, h('div', { class: 'track' }, bar));
      toasts.append(el);
      return {
        update(f, l) { bar.style.width = Math.round(f * 100) + '%'; if (l) txt.textContent = l; },
        done(m) { el.remove(); if (m) toast('info', m); },
      };
    },
    confirm: (msg, ok = 'OK') => new Promise((res) => {
      const back = modal((box, close) => {
        box.append(h('p', null, msg), h('div', { class: 'row end' },
          h('button', { class: 'btn', onclick: () => { close(); res(false); } }, 'Cancelar'),
          h('button', { class: 'btn primary', onclick: () => { close(); res(true); } }, ok)));
      });
      (back as any).__cancel = () => res(false);
    }),
    prompt: (msg, initial = '') => new Promise((res) => {
      const back = modal((box, close) => {
        const input = h('input', { class: 'input', value: initial, autocapitalize: 'off', autocorrect: 'off', spellcheck: false }) as HTMLInputElement;
        const ok = () => { close(); res(input.value); };
        input.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); if (e.key === 'Escape') { close(); res(null); } });
        box.append(h('label', null, msg), input, h('div', { class: 'row end' },
          h('button', { class: 'btn', onclick: () => { close(); res(null); } }, 'Cancelar'),
          h('button', { class: 'btn primary', onclick: ok }, 'OK')));
        setTimeout(() => { input.focus(); input.select(); }, 30);
      });
      (back as any).__cancel = () => res(null);
    }),
    pick: <T,>(title: string, items: { label: string; detail?: string; value: T }[]) => new Promise<T | null>((res) => {
      const back = modal((box, close) => {
        const filter = h('input', { class: 'input', placeholder: 'Filtrar…', autocapitalize: 'off' }) as HTMLInputElement;
        const list = h('div', { class: 'pick-list' });
        const render = () => {
          const q = filter.value.toLowerCase();
          list.replaceChildren(...items.filter((i) => !q || i.label.toLowerCase().includes(q) || i.detail?.toLowerCase().includes(q)).slice(0, 200).map((i) =>
            h('button', { class: 'pick-item', onclick: () => { close(); res(i.value); } }, h('span', null, i.label), i.detail && h('small', null, i.detail))));
        };
        filter.addEventListener('input', render);
        fill(box, h('h3', null, title), items.length > 7 ? filter : null, list);
        render();
      }, 'sheet');
      (back as any).__cancel = () => res(null);
    }),
  };
}
