import type { Notifier } from '../core/types';
import { fill, h, icon } from './dom';
import { modal, sheet } from './sheets';

/** Toasts, dialogs and pickers sized for touch. */
export function createNotifier(root: HTMLElement): Notifier {
  const toasts = h('div', { class: 'toasts', 'aria-live': 'polite' });
  root.append(toasts);

  const toast = (kind: string, msg: string, action?: { label: string; run(): void }, ms = 3500) => {
    const el = h('div', { class: `toast ${kind}` }, icon(kind), h('span', null, msg),
      action && h('button', { onclick: () => { action.run(); el.remove(); } }, action.label));
    el.addEventListener('click', (e) => { if (e.target === el) el.remove(); });
    toasts.append(el);
    setTimeout(() => el.remove(), action ? ms * 2 : ms);
  };

  return {
    info: (m, a) => toast('info', m, a),
    warn: (m, a) => toast('warn', m, a),
    error: (m, a) => toast('error', m, a, 6000),
    progress(label) {
      const bar = h('div', { class: 'bar' });
      const txt = h('span', null, label);
      const track = h('div', { class: 'track', role: 'progressbar', 'aria-label': label }, bar);
      const el = h('div', { class: 'toast progress' }, txt, track);
      toasts.append(el);
      return {
        update(f, l) {
          const percent = Math.max(0, Math.min(100, Math.round(f * 100)));
          bar.style.width = percent + '%';
          track.setAttribute('aria-valuenow', String(percent));
          if (l) { txt.textContent = l; track.setAttribute('aria-label', l); }
        },
        done(m) { el.remove(); if (m) toast('info', m); },
      };
    },
    confirm: (msg, ok = 'OK') => new Promise((res) => {
      const {box,close} = modal({title:'Confirmar',cancel:()=>res(false)});
      box.append(h('p', null, msg), h('div', { class: 'row end' },
        h('button', { class: 'btn', onclick: () => { close(); res(false); } }, 'Cancelar'),
        h('button', { class: /excluir|remover|descartar/i.test(ok) ? 'btn danger' : 'btn primary', onclick: () => { close(); res(true); } }, ok)));
    }),
    prompt: (msg, initial = '') => new Promise((res) => {
      const {box,close} = modal({title:msg,cancel:()=>res(null)});
      const input = h('input', { class: 'input', 'aria-label':msg, value: initial, autocapitalize: 'off', autocorrect: 'off', spellcheck: false }) as HTMLInputElement;
      const ok = () => { close(); res(input.value); };
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
      box.append(h('label', null, msg), input, h('div', { class: 'row end' },
        h('button', { class: 'btn', onclick: () => { close(); res(null); } }, 'Cancelar'),
        h('button', { class: 'btn primary', onclick: ok }, 'OK')));
      input.focus(); input.select();
    }),
    pick: <T,>(title: string, items: { label: string; detail?: string; value: T }[]) => new Promise<T | null>((res) => {
      const {body,close} = sheet(title,()=>res(null));
      const filter = h('input', { class: 'input', placeholder: title === 'Comandos e arquivos' ? 'Buscar comandos, painéis e arquivos…' : 'Filtrar…', 'aria-label':'Filtrar', autocapitalize: 'off' }) as HTMLInputElement;
      const list = h('div', { class: 'pick-list' });
      const render = () => {
        const q = filter.value.toLowerCase();
        list.replaceChildren(...items.filter((i) => !q || i.label.toLowerCase().includes(q) || i.detail?.toLowerCase().includes(q)).slice(0, 200).map((i) =>
          h('button', { class: 'pick-item' + (i.label === 'Excluir' ? ' err' : ''), onclick: () => { close(); res(i.value); } }, h('span', null, i.label), i.detail && h('small', null, i.detail))));
        if (!list.childElementCount) list.append(h('p',{class:'muted'}, 'Nada encontrado.'));
      };
      filter.addEventListener('input', render);
      body.classList.add('picker');
      fill(body, items.length > 7 ? filter : null, list);
      render();
    }),
  };
}
