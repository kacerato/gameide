import type { PanelContribution } from '../core/types';
import { h, icon } from '../ui/dom';
import { sheet } from '../ui/sheets';
import { decode, file, gamepad, gestures, keyLabel, starter, type Action, type Bindings } from './inputs/map';
import { editAction, testInputs } from './inputs/dialogs';
import { generate } from './inputs/generate';
import './inputs/panel.css';

function describe(action: Action) {
  const item = (glyph: string, values: string[]) => values.length
    ? h('span', null, icon(glyph), values.join(', ')) : null;
  return h('small', null, item('key-capture', action.keys.map(keyLabel)),
    item('gamepad-key', action.buttons.map(i => gamepad[i])),
    item('gesture-tap', action.gestures.map(k => gestures[k])));
}

export const inputMapPanel: PanelContribution = {
  id: 'input-map', title: 'Mapa de controles', location: 'more', icon: 'input-map', order: 28,
  mount(el, ctx) {
    const host = h('div', { class: 'panel-scroll im-main' });
    el.append(host);
    let generation = 0;
    let saving = false;
    const load = async () => {
      const root = ctx.project.root;
      if (!root) return;
      const id = ++generation;
      const path = ctx.project.abs(file);
      const read = async () => await ctx.fs.exists(path) ? ctx.fs.readText(path) : null;
      host.replaceChildren(h('p', { role: 'status' }, 'Abrindo controles…'));
      try {
        let text = await read();
        if (id !== generation || ctx.project.root !== root) return;
        let data = text === null ? starter() : decode(text);

        const commit = async (next: Bindings): Promise<boolean> => {
          if (id !== generation || saving || ctx.project.root !== root) return false;
          saving = true;
          try {
            if (await read() !== text) {
              ctx.notify.warn('O arquivo foi editado fora do painel. Carregue a versão atual para continuar.', { label: 'Recarregar', run: () => void load() });
              return false;
            }
            const content = JSON.stringify(next, null, 2);
            await ctx.fs.write(path, content);
            data = next;
            text = content;
            if (id === generation) render();
            return true;
          } catch {
            ctx.notify.error('Falha ao gravar ' + file + '. Confira o armazenamento do projeto.');
            return false;
          } finally { saving = false; }
        };

        const exportCode = () => {
          const result = generate(data, ctx.project.manifest?.framework ?? '');
          if (!result) { ctx.notify.warn('Este framework ainda não gera controles. O mapa pode ser lido como JSON.'); return; }
          const { body, close } = sheet('Gerar controles');
          const target = ctx.project.abs(result.file);
          const write = h('button', { class: 'btn primary', onclick: async () => {
            if (id !== generation) return;
            write.disabled = true;
            try {
              if (await ctx.fs.exists(target) && !await ctx.notify.confirm('Substituir ' + result.file + ' pela nova versão?', 'Substituir')) return;
              if (id !== generation || !await commit(data)) return;
              await ctx.fs.write(target, result.source);
              body.replaceChildren(h('div', { class: 'im-wait', role: 'status' }, icon('check'), h('b', null, result.file + ' gerado')),
                h('pre', null, result.example),
                h('div', { class: 'im-controls' }, h('button', { class: 'btn', onclick: close }, 'Concluir'),
                  h('button', { class: 'btn primary', onclick: () => { close(); void ctx.workbench.openFile(result.file); } }, icon('code'), 'Abrir código')));
            } catch { ctx.notify.error('Falha ao gravar ' + result.file + '.'); }
            finally { write.disabled = false; }
          } }, icon('code'), 'Gerar ' + result.file);
          body.classList.add('im-sheet');
          body.append(h('p', null, 'Use no jogo com ' + ctx.project.framework?.name),
            h('pre', null, result.example),
            h('p', null, 'Para reconhecer gestos, passe o identificador detectado pelo jogo no último argumento.'),
            h('details', null, h('summary', null, 'Identificadores de gesto'),
              ...Object.entries(gestures).map(([key, text]) => h('p', null, h('code', null, key), '  ', text))),
            h('details', null, h('summary', null, 'Ver código gerado'), h('pre', null, result.source)), write);
        };

        const render = () => {
          const stored = text !== null;
          const list = h('div', { class: 'im-actions' });
          const open = (a: Action | null) => editAction(data, a, ctx.notify, commit);
          for (const a of data.actions) {
            list.append(h('button', { class: 'im-action', 'aria-label': 'Editar ' + a.id, onclick: () => open(a) },
              h('span', null, h('b', null, a.id), describe(a)), icon('right')));
          }
          if (!data.actions.length) list.append(h('div', { class: 'empty-illustrated' },
            h('img', { src: '/brand/touch.png', alt: '', width: 160, height: 96 }),
            h('h3', null, 'Nenhuma ação definida'), h('p', null, 'Associe uma ação do jogo ao teclado, gamepad ou toque.'),
            h('button', { class: 'btn primary', onclick: () => void commit(starter()) }, 'Usar cinco ações iniciais')));
          const footer = h('div', { class: 'im-bottom' },
            h('button', { class: 'btn', onclick: () => testInputs(data) }, icon('gamepad'), 'Testar'),
            stored ? h('button', { class: 'btn primary', onclick: exportCode }, icon('code'), 'Gerar código')
              : h('button', { class: 'btn primary', onclick: () => void commit(data) }, icon('save'), 'Salvar mapa'));
          footer.hidden = data.actions.length === 0;
          host.replaceChildren(
            h('div', { class: 'im-head' }, h('h2', null, 'Ações do jogo'),
              h('button', { class: 'btn small', onclick: () => open(null) }, icon('plus'), 'Nova ação')),
            h('p', { class: 'im-status' }, icon(stored ? 'check' : 'info'),
              stored ? 'Salvo em ' + file : 'Modelo inicial. Ao salvar, o mapa fica no projeto.'),
            list, footer);
        };
        render();
      } catch (err) {
        if (id !== generation) return;
        host.replaceChildren(h('div', { class:'empty-illustrated' },
          h('img', { src: '/brand/empty-problems.svg', alt: '', width: 160, height: 96 }),
          h('h3', { class: 'err' }, 'Falha ao abrir o mapa'),
          h('p', null, err instanceof SyntaxError ? 'O JSON está incompleto ou inválido.' :
            err instanceof Error ? err.message : 'Confira o arquivo e tente novamente.'),
          h('button', { class: 'btn primary', onclick: () => void ctx.workbench.openFile(file) }, icon('code'), 'Revisar arquivo'),
          h('button', { class: 'btn', onclick: () => void load() }, 'Tentar novamente')));
      }
    };
    const changed = ctx.events.on('panel:shown', ({ id }) => { if (id === 'input-map') void load(); });
    const closed = ctx.events.on('project:closed', () => { ++generation; host.replaceChildren(); });
    const edited = ctx.events.on('fs:changed', ({ path, to }) => {
      if (saving || el.hidden || !ctx.project.root || document.querySelector('.modal-back')) return;
      if ([path, to].includes(ctx.project.abs(file))) void load();
    });
    return { dispose() { ++generation; changed.dispose(); closed.dispose(); edited.dispose(); } };
  },
};
