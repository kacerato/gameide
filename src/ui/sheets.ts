import { h, icon } from './dom';

/** A single modal stack for project flows, pickers and extension panels. */
export function modal(opts: { title: string; sheet?: boolean; cancel?: () => void; parent?: HTMLElement }) {
  const previous = document.activeElement;
  const back = h('div', { class: 'modal-back' });
  const box = h('div', { class: 'modal' + (opts.sheet ? ' sheet' : ''), role: 'dialog', 'aria-label': opts.title, 'aria-modal': 'true', tabindex: -1 });
  const parent = opts.parent ?? document.body;
  const close = () => {
    back.remove();
    if (previous instanceof HTMLElement && previous.isConnected) previous.focus({preventScroll:true});
  };
  const cancel = () => { close(); opts.cancel?.(); };
  back.append(box);
  back.addEventListener('click', e => { if (e.target === back) cancel(); });
  back.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.stopPropagation(); cancel(); }
    if (e.key !== 'Tab') return;
    const controls = [...box.querySelectorAll<HTMLElement>('button, input, select, a[href], textarea, [tabindex="0"]')].filter(el => el.offsetWidth && !el.matches(':disabled'));
    const first = controls[0], last = controls.at(-1);
    if (e.shiftKey && (document.activeElement === first || document.activeElement === box)) { last?.focus(); e.preventDefault(); }
    else if (!e.shiftKey && document.activeElement === last) { first?.focus(); e.preventDefault(); }
  });
  parent.append(back);
  box.focus({ preventScroll: true });
  return { back, box, close, cancel };
}

export function sheet(title: string, onCancel?: () => void) {
  const { box, close, cancel } = modal({ title, sheet: true, cancel: onCancel });
  const heading = h('h2', null, title);
  const header = h('div', { class: 'sheet-head' }, heading, h('button', { class: 'tb-btn', onclick: cancel, 'aria-label': 'Fechar' }, icon('close')));
  const body = h('div', { class: 'sheet-body' });
  box.append(header, body);
  return { box, header, heading, body, close };
}
