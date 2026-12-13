import type { Notifier } from '../../core/types';
import { h, icon } from '../../ui/dom';
import { sheet } from '../../ui/sheets';
import { detect, gamepad, gestures, keyCodes, keyLabel, validId, type Action, type Bindings } from './map';

type Entry = { kind: 'keys'; value: string } | { kind: 'buttons'; value: number } | { kind: 'gestures'; value: string };
function label(e: Entry) {
  if (e.kind === 'keys') return keyLabel(e.value);
  if (e.kind === 'buttons') return gamepad[e.value];
  return gestures[e.value];
}

function listen(target: HTMLElement, receive: (value: Entry) => void) {
  const onKey = (e: KeyboardEvent) => {
    if (e.isComposing || e.repeat || e.key === 'Escape' || e.key === 'Tab' || e.metaKey || (e.ctrlKey && e.key !== 'Control')) return;
    if (e.target instanceof HTMLSelectElement || e.target instanceof HTMLButtonElement) return;
    if (!keyCodes.includes(e.code)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    receive({ kind: 'keys', value: e.code });
  };
  let id = 0;
  let held = new Set<number>();
  const poll = () => {
    if (!target.isConnected) return;
    let controllers: (Gamepad | null)[];
    try { controllers = navigator.getGamepads?.() ?? []; } catch { return; }
    const next = new Set<number>();
    for (const pad of controllers) {
      if (!pad) continue;
      pad.buttons.slice(0, gamepad.length).forEach((b, i) => { if (b.pressed || b.value >= .5) next.add(i); });
    }
    for (const i of next) if (!held.has(i)) receive({ kind: 'buttons', value: i });
    held = next;
    id = requestAnimationFrame(poll);
  };
  target.addEventListener('keydown', onKey, true);
  id = requestAnimationFrame(poll);
  return () => { target.removeEventListener('keydown', onKey, true); cancelAnimationFrame(id); };
}

function touchPad(receive: (value: Entry) => void) {
  const pad = h('div', { class: 'im-touch' }, icon('gesture-tap'), h('b', null, 'Toque, segure ou deslize'));
  let down: { id: number; x: number; y: number; time: number } | null = null;
  pad.onpointerdown = event => {
    if (down) return;
    pad.setPointerCapture(event.pointerId);
    pad.classList.add('pressed');
    down = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp };
  };
  pad.onpointerup = event => {
    if (event.pointerId !== down?.id) return;
    const gesture = detect(event.clientX - down.x, event.clientY - down.y, event.timeStamp - down.time);
    down = null;
    pad.classList.remove('pressed');
    receive({ kind: 'gestures', value: gesture });
  };
  pad.onpointercancel = () => { down = null; pad.classList.remove('pressed'); };
  return pad;
}

function capture(kind: Entry['kind'], onPick: (value: Entry) => void) {
  const title = kind === 'keys' ? 'Capturar tecla' : kind === 'buttons' ? 'Capturar botão' : 'Capturar gesto';
  const { body, box, close } = sheet(title, () => stop());
  const pick = (e: Entry) => { if (e.kind === kind) { stop(); close(); onPick(e); } };
  const stop = kind === 'gestures' ? () => {} : listen(box, pick);
  body.classList.add('im-sheet');
  if (kind === 'gestures') {
    body.append(touchPad(pick));
    body.append(h('div', { class: 'im-choices' }, ...Object.entries(gestures).map(([value, name]) =>
      h('button', { class: 'btn small', onclick: () => pick({ kind, value }) }, name))));
    return;
  }
  const keys = kind === 'keys';
  body.append(h('div', { class: 'im-wait' }, icon(keys ? 'key-capture' : 'gamepad-key'),
    h('b', null, keys ? 'Pressione uma tecla…' : 'Pressione um botão do gamepad…')),
    h('p', null, 'Ou selecione na lista.'));
  if (keys) {
    const select = h('select', { class: 'input', 'aria-label': 'Tecla' },
      ...keyCodes.map(k => h('option', { value: k }, keyLabel(k))));
    body.append(h('div', { class: 'im-add' }, select, h('button', { class: 'btn primary', onclick: () => pick({ kind, value: select.value }) }, 'Adicionar')));
  } else {
    body.append(h('div', { class: 'im-choices pad' }, ...gamepad.map((name, value) =>
      h('button', { class: 'btn small', onclick: () => pick({ kind, value }) }, name))));
  }
}

export function editAction(data: Bindings, original: Action | null, notify: Notifier, commit: (next: Bindings) => Promise<boolean>) {
  const { body, close } = sheet(original ? 'Editar ação' : 'Nova ação');
  body.classList.add('im-sheet');
  const draft: Action = original ? structuredClone(original) : { id: '', keys: [], buttons: [], gestures: [] };
  const name = h('input', { class: 'input', placeholder: 'Ex. correr', value: draft.id, maxLength: 48, autocapitalize: 'off',
    spellcheck: false, 'aria-label': 'Nome da ação' });
  const status = h('small', { class: 'err', role: 'status' });
  const entries = h('div');
  const render = () => {
    entries.replaceChildren();
    const group = (kind: Entry['kind'], title: string, symbol: string) => {
      const add = h('button', { class: 'im-more', 'aria-label': 'Adicionar ' + title.toLowerCase(), onclick: () => capture(kind, entry => {
        if (entry.kind === 'buttons') {
          if (!draft.buttons.includes(entry.value)) draft.buttons.push(entry.value);
        } else if (!draft[entry.kind].includes(entry.value)) draft[entry.kind].push(entry.value);
        status.textContent = '';
        render();
      }) }, icon('plus'), 'Adicionar');
      entries.append(h('div', { class: 'im-section' }, h('b', null, icon(symbol), title), add),
        h('div', { class: 'im-chips' }, draft[kind].length ? draft[kind].map((value, i) => {
          const text = label({ kind, value } as Entry);
          return h('button', { 'aria-label': 'Remover ' + text, onclick: () => { draft[kind].splice(i, 1); render(); } },
            text, icon('close'));
        }) : h('small', null, 'Sem vínculo')));
    };
    group('keys', 'Teclado', 'key-capture');
    group('buttons', 'Gamepad', 'gamepad-key');
    group('gestures', 'Toque', 'gesture-tap');
  };
  const save = h('button', { class: 'btn primary', onclick: async () => {
    draft.id = name.value.trim();
    if (!validId(draft.id)) { status.textContent = 'Use um nome sem espaços, começando com uma letra.'; name.focus(); return; }
    if (data.actions.some(a => a !== original && a.id === draft.id)) { status.textContent = 'Essa ação já existe.'; return; }
    if (!draft.keys.length && !draft.buttons.length && !draft.gestures.length) {
      status.textContent = 'Vincule ao menos uma tecla, um botão ou um gesto.'; return;
    }
    save.disabled = true;
    const actions = original ? data.actions.map(a => a === original ? draft : a) : [...data.actions, draft];
    if (await commit({ ...data, actions })) close(); else status.textContent = 'Não foi possível salvar a ação.';
    save.disabled = false;
  } }, icon('check'), 'Salvar ação');
  const discard = original && h('button', { class: 'tb-btn err', 'aria-label': 'Excluir ação', onclick: async () => {
    if (!await notify.confirm('Excluir a ação ' + original.id + '?', 'Excluir')) return;
    if (await commit({ ...data, actions: data.actions.filter(a => a !== original) })) close();
  } }, icon('trash'));
  body.append(h('label', { class: 'im-name' }, 'Nome da ação', name), entries, status,
    h('div', { class: 'im-controls' }, discard, h('button', { class: 'btn', onclick: close }, 'Cancelar'), save));
  render();
}

export function testInputs(data: Bindings) {
  const { body, box } = sheet('Testar controles', () => stop());
  body.classList.add('im-sheet');
  const result = h('div', { class: 'im-result', role: 'status' }, 'Aguardando uma entrada…');
  const rows = data.actions.map(a => h('span', null, a.id));
  const receive = (entry: Entry) => {
    const hits = data.actions.filter((action, index) => {
      const hit = entry.kind === 'buttons' ? action.buttons.includes(entry.value) : action[entry.kind].includes(entry.value);
      rows[index].classList.toggle('on', hit);
      return hit;
    });
    result.replaceChildren(icon(entry.kind === 'keys' ? 'key-capture' : entry.kind === 'buttons' ? 'gamepad-key' : 'gesture-tap'),
      label(entry), h('b', null, hits.map(a => a.id).join(', ') || 'Sem vínculo'));
  };
  const stop = listen(box, receive);
  body.append(h('p', null, 'Use o teclado, um gamepad ou a área de toque para ver quais ações respondem.'),
    h('div', { class: 'im-chips' }, ...rows), touchPad(receive), result);
}
