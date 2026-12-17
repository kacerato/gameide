import type { SceneObject } from '../../core/types';
import { VFS } from '../../core/fs';
import { h, icon } from '../../ui/dom';
import { sheet } from '../../ui/sheets';
import type { SceneEditor } from './editor';
import { allObjects, locate, uniqueName } from './model';
import { btn, type Fields, row } from './ui';
import { mergePrefab, newPrefabInstance, prefabTemplate, type PrefabInstance as Instance } from './prefab-merge';

type Template = { format: 'gameide-prefab'; version: 1; name: string; object: SceneObject };
export const isPrefab = (o: Instance) => !!o.prefab;

function replace(o: Instance, result: Instance) {
  for (const key of Object.keys(o)) if (!Object.hasOwn(result, key)) Reflect.deleteProperty(o, key);
  Object.assign(o, result);
}

async function read(ed: SceneEditor, path: string): Promise<Template> {
  const data = JSON.parse(await ed.ctx.fs.readText(ed.ctx.project.abs(path)));
  if (data?.format !== 'gameide-prefab' || data.version !== 1 || !data.object?.id ||
    !data.object.type || !data.name || !data.object.props || !Array.isArray(data.object.tags)) throw new Error('Arquivo de prefab inválido');
  return data;
}

export async function refreshPrefabs(ed: SceneEditor, path?: string) {
  const { store } = ed;
  let ok = true;
  const paths = new Set(allObjects(store.doc).map((o: Instance) => o.prefab?.path));
  for (const p of paths) {
    if (!p || (path && p !== path)) continue;
    try {
      const source = await read(ed, p);
      const instances = allObjects(store.doc).filter((o: Instance) => o.prefab?.path === p &&
        (!o.prefab.ids || JSON.stringify(o.prefab.base) !== JSON.stringify(source.object)));
      if (!instances.length) continue;
      const updates = instances.map(o => [o, mergePrefab(o, source.object).instance] as const);
      // Merge snapshots before applying any updates. When a prefab contains another instance
      // of this same model, the parent snapshot owns its subtree.
      store.edit(() => {
        for (const [o, result] of updates) {
          const live = locate(store.doc, o.id)?.obj;
          if (live) replace(live, result);
        }
      }, 'structure');
    } catch (e) {
      ok = false;
      const reason = e instanceof Error ? e.message : String(e);
      ed.ctx.notify.warn('A cópia da cena foi mantida (' + p + '): ' + reason);
    }
  }
  return ok;
}

async function create(ed: SceneEditor, o: Instance) {
  const name = (await ed.ctx.notify.prompt('Nome do prefab', o.name))?.trim();
  if (!name) return;
  const slug = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
  if (!slug) { ed.ctx.notify.warn('Inclua letras ou números no nome.'); return; }
  const path = 'prefabs/' + slug + '.prefab.json';
  const abs = ed.ctx.project.abs(path);
  try {
    if (await ed.ctx.fs.exists(abs)) { ed.ctx.notify.warn('Já existe um prefab com esse nome.'); return; }
    if (locate(ed.store.doc, o.id)?.obj !== o) return;
    const { object, ids } = prefabTemplate(o, name);
    const data: Template = { format: 'gameide-prefab', version: 1, name, object };
    await ed.ctx.fs.write(abs, JSON.stringify(data, null, 2));
    if (locate(ed.store.doc, o.id)?.obj === o) {
      ed.store.edit(() => { o.prefab = { path, base: object, ids }; }, 'structure');
    }
    ed.showTab('insp');
  } catch { ed.ctx.notify.error('Não foi possível gravar o prefab.'); }
}

function instantiate(ed: SceneEditor, data: Template, path: string) {
  const s = ed.store;
  const layer = s.layer();
  if (layer.locked || !layer.visible) { ed.ctx.notify.warn('Selecione uma camada visível e destravada.'); return; }
  const o = newPrefabInstance(path, data.object);
  const [x, y] = ed.viewport.center();
  const grid = s.opts.snap ? s.opts.grid : 1;
  o.x = Math.round(x / grid) * grid;
  o.y = Math.round(y / grid) * grid;
  while (layer.objects.some(q => q.x === o.x && q.y === o.y)) {
    o.x += Math.max(grid, 24); o.y += Math.max(grid, 24);
  }
  o.name = uniqueName(s.doc, data.name);
  s.edit(() => layer.objects.push(o), 'structure');
  s.select([o.id]);
  ed.showTab('insp');
}

export async function prefabLibrary(ed: SceneEditor) {
  const { body, close } = sheet('Biblioteca de prefabs');
  const obj = ed.store.selection.length === 1 ? ed.store.primary() : null;
  if (obj && !isPrefab(obj)) body.append(btn('Criar prefab da seleção', () => { close(); void create(ed, obj); }, undefined, 'primary se-fill', 'prefab'));
  const list = h('div', { class: 'se-prefabs' }, h('p', { class: 'se-note' }, 'Procurando no projeto…'));
  body.append(list);
  try {
    const files = (await ed.files()).filter(f => /\.prefab\.json$/i.test(f));
    const entries = await Promise.all(files.map(async path => {
      try {
        const data = await read(ed, path);
        const count = allObjects(ed.store.doc).filter((o: Instance) => o.prefab?.path === path).length;
        return h('button', { class: 'se-prefab', onclick: () => { try { instantiate(ed, data, path); close(); } catch (e) { ed.ctx.notify.error(String(e)); } } },
          icon('prefab-instance'), h('span', null, h('b', null, data.name), h('small', null, path)),
          h('small', null, count === 1 ? '1 na cena' : count + ' na cena'), icon('plus'));
      } catch {
        return h('p', { class: 'err' }, 'Não foi possível ler ' + path);
      }
    }));
    if (entries.length) list.replaceChildren(h('p', { class: 'se-note' }, 'Toque para adicionar uma instância à cena.'), ...entries);
    else list.replaceChildren(h('div', { class: 'se-library-empty' }, icon('prefab'), h('b', null, 'Sem prefabs neste projeto'),
      h('p', { class: 'se-note' }, obj ? 'Crie um prefab para reutilizar este objeto em outras cenas.' : 'Selecione um objeto e use Criar prefab no inspetor.'),
      !obj && btn('Adicionar objeto', () => { close(); void ed.addObjectMenu(); }, undefined, 'primary', 'plus')));
  } catch { list.replaceChildren(h('p', { class: 'err' }, 'Não foi possível abrir a biblioteca.')); }
}

export function prefabFields(ed: SceneEditor, o: Instance, f: Fields) {
  const link = o.prefab;
  if (!link) return row(
    btn('Criar prefab', () => void create(ed, o), undefined, '', 'prefab'),
    btn('Biblioteca', () => void prefabLibrary(ed), undefined, '', 'prefab-instance'));
  const changes = h('div', { class: 'se-overrides' });
  const save = btn('Aplicar ao prefab', async () => {
    save.disabled = true;
    try {
      const data = await read(ed, link.path);
      if (JSON.stringify(data.object) !== JSON.stringify(link.base)) {
        await refreshPrefabs(ed, link.path);
        ed.ctx.notify.warn('O original mudou. Confira as alterações antes de aplicar.');
        return;
      }
      if (locate(ed.store.doc, o.id)?.obj !== o) return;
      const { object, ids } = prefabTemplate(o, data.name);
      const next: Template = { ...data, object };
      // Install the correspondence before fs:changed; the newly promoted children
      // already exist in the origin instance, they must not get duplicated.
      const previous = o.prefab;
      o.prefab = { path: link.path, base: object, ids };
      try { await ed.ctx.fs.write(ed.ctx.project.abs(link.path), JSON.stringify(next, null, 2)); }
      catch (e) { o.prefab = previous; throw e; }
      const updated = o.prefab;
      o.prefab = previous;
      ed.store.edit(() => { o.prefab = updated; }, 'structure');
      if (await refreshPrefabs(ed, link.path)) ed.ctx.notify.info('Prefab atualizado. Mudanças locais das outras instâncias foram mantidas.');
      else ed.ctx.notify.warn('Modelo salvo, mas nem todas as instâncias foram atualizadas.');
    } catch { ed.ctx.notify.error('Não foi possível atualizar o prefab. Verifique o arquivo original.'); }
    finally { save.disabled = false; }
  }, undefined, 'primary', 'apply-to-prefab');
  const revert = btn('Reverter', () => {
    try {
      const result = mergePrefab(o, o.prefab!.base, false).instance;
      ed.store.edit(() => replace(o, result), 'structure');
    } catch (e) { ed.ctx.notify.error(String(e)); }
  }, undefined, '', 'revert');
  const detach = btn('Desvincular', () => ed.store.edit(() => { delete o.prefab; }, 'structure'), undefined, '', 'prefab');

  let previous = '';
  const sync = () => {
    if (!o.prefab) return;
    let overrides: string[];
    try { overrides = mergePrefab(o, o.prefab.base).overrides; }
    catch (e) {
      save.disabled = revert.disabled = true;
      changes.replaceChildren(h('small', { class: 'err' }, String(e)));
      return;
    }
    const key = JSON.stringify(overrides);
    if (key === previous) return;
    previous = key;
    save.disabled = revert.disabled = !overrides.length;
    changes.replaceChildren(...(overrides.length ? [h('small', null, 'Sobrescritas'), ...overrides.map(label => h('b', null, label))]
      : [h('small', null, 'Igual ao original')]));
  };
  sync();
  const el = h('section', { class: 'se-prefab-state' },
    h('div', { class: 'se-row' }, icon('prefab-instance'), h('b', null, link.base.name || VFS.basename(link.path)),
      btn('Biblioteca', () => void prefabLibrary(ed), undefined, '', 'prefab')),
    changes, row(save, revert, detach));
  return f.add({ el, sync });
}
