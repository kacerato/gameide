import type { SceneObject } from '../../core/types';
import { VFS } from '../../core/fs';
import { h, icon } from '../../ui/dom';
import { sheet } from '../../ui/sheets';
import type { SceneEditor } from './editor';
import { allObjects, cloneFresh, locate, uniqueName, walk } from './model';
import { btn, type Fields, row } from './ui';

type Template = { format: 'gameide-prefab'; version: 1; name: string; object: SceneObject };
type Link = { path: string; base: SceneObject };
type Instance = SceneObject & { prefab?: Link };
export const isPrefab = (o: Instance) => !!o.prefab;
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const local = new Set(['id', 'name', 'x', 'y', 'prefab']);
const labels: Record<string, string> = {
  rotation: 'Rotação', scaleX: 'Escala X', scaleY: 'Escala Y', originX: 'Origem X', originY: 'Origem Y',
  width: 'Largura', height: 'Altura', opacity: 'Opacidade', visible: 'Visibilidade', color: 'Cor',
  sprite: 'Sprite', text: 'Texto', tilemap: 'Mapa', emitter: 'Emissor', collider: 'Colisor', script: 'Script',
  tags: 'Tags', children: 'Filhos', props: 'Propriedades', type: 'Tipo',
};

function template(name: string, source: Instance): Template {
  const object = clone(source);
  walk([object], (child: Instance) => { delete child.prefab; });
  object.name = name;
  object.x = object.y = 0;
  return { format: 'gameide-prefab', version: 1, name, object };
}

async function read(ed: SceneEditor, path: string): Promise<Template> {
  const data = JSON.parse(await ed.ctx.fs.readText(ed.ctx.project.abs(path)));
  if (data?.format !== 'gameide-prefab' || data.version !== 1 || !data.object?.id ||
    !data.object.type || !data.name || !data.object.props || !Array.isArray(data.object.tags)) throw new Error('Arquivo de prefab inválido');
  return data;
}

// IDs, instance name and position belong to the scene. Arrays are edited as one value.
function comparable(value: unknown, key: string) {
  return JSON.stringify(value, key === 'children' ? (k, v) => k === 'id' ? undefined : v : undefined);
}
function merge(base: SceneObject, current: SceneObject, next: SceneObject) {
  const merged = clone(next);
  const overrides: string[] = [];
  const visit = (a: Record<string, unknown>, b: Record<string, unknown>, out: Record<string, unknown>, prefix = '') => {
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (!prefix && local.has(key)) continue;
      const prev = a[key], cur = b[key], target = out[key];
      if (comparable(prev, key) === comparable(cur, key)) continue;
      const label = prefix ? prefix + ' / ' + key : labels[key] ?? key;
      if (prev && cur && target && typeof prev === 'object' && typeof cur === 'object' &&
        typeof target === 'object' && !Array.isArray(cur)) {
        visit(prev as Record<string,unknown>, cur as Record<string,unknown>, target as Record<string,unknown>, label);
      } else {
        overrides.push(label);
        if (cur === undefined) delete out[key];
        else Object.defineProperty(out, key, { value: clone(cur), enumerable: true, configurable: true, writable: true });
      }
    }
  };
  visit({ ...base }, { ...current }, merged as unknown as Record<string, unknown>);
  return { merged, overrides };
}

function update(o: Instance, next: SceneObject, keepOverrides: boolean) {
  const link = o.prefab!;
  const merged = keepOverrides ? merge(link.base, o, next).merged : clone(next);
  const fresh = cloneFresh(merged);
  function restoreIds(children: SceneObject[] = [], existing: SceneObject[] = []) {
    children.forEach((child, i) => {
      if (existing[i]) {
        child.id = existing[i].id;
        restoreIds(child.children, existing[i].children);
      }
    });
  }
  restoreIds(fresh.children, o.children);
  Object.assign(fresh, { id: o.id, name: o.name, x: o.x, y: o.y, prefab: { path: link.path, base: clone(next) } });
  for (const key of Object.keys(o)) if (!Object.hasOwn(fresh, key)) Reflect.deleteProperty(o, key);
  Object.assign(o, fresh);
}

export async function refreshPrefabs(ed: SceneEditor, path?: string) {
  const { store } = ed;
  const paths = new Set(allObjects(store.doc).map((o: Instance) => o.prefab?.path));
  for (const p of paths) {
    if (!p || (path && p !== path)) continue;
    try {
      const source = await read(ed, p);
      const instances = allObjects(store.doc).filter((o: Instance) => o.prefab?.path === p &&
        JSON.stringify(o.prefab.base) !== JSON.stringify(source.object));
      if (instances.length) store.edit(() => {
        for (const o of instances) update(o, source.object, true);
      }, 'structure');
    } catch {
      ed.ctx.notify.warn('Não foi possível atualizar ' + p + '. A cópia da cena foi mantida.');
    }
  }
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
    const data = template(name, o);
    await ed.ctx.fs.write(abs, JSON.stringify(data, null, 2));
    ed.store.edit(() => { o.prefab = { path, base: clone(data.object) }; }, 'structure');
    ed.showTab('insp');
  } catch { ed.ctx.notify.error('Não foi possível gravar o prefab.'); }
}

function instantiate(ed: SceneEditor, data: Template, path: string) {
  const s = ed.store;
  const layer = s.layer();
  if (layer.locked || !layer.visible) { ed.ctx.notify.warn('Selecione uma camada visível e destravada.'); return; }
  const o: Instance = cloneFresh(data.object);
  const [x, y] = ed.viewport.center();
  const grid = s.opts.snap ? s.opts.grid : 1;
  o.x = Math.round(x / grid) * grid;
  o.y = Math.round(y / grid) * grid;
  while (layer.objects.some(q => q.x === o.x && q.y === o.y)) {
    o.x += Math.max(grid, 24); o.y += Math.max(grid, 24);
  }
  o.name = uniqueName(s.doc, data.name);
  o.prefab = { path, base: clone(data.object) };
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
        return h('button', { class: 'se-prefab', onclick: () => { close(); instantiate(ed, data, path); } },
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
      const next = template(data.name, o);
      await ed.ctx.fs.write(ed.ctx.project.abs(link.path), JSON.stringify(next, null, 2));
      await refreshPrefabs(ed, link.path);
      ed.ctx.notify.info('Prefab atualizado. Mudanças locais das outras instâncias foram mantidas.');
    } catch { ed.ctx.notify.error('Não foi possível atualizar o prefab. Verifique o arquivo original.'); }
    finally { save.disabled = false; }
  }, undefined, 'primary', 'apply-to-prefab');
  const revert = btn('Reverter', () => ed.store.edit(() => update(o, link.base, false), 'structure'), undefined, '', 'revert');
  let previous = '';
  const sync = () => {
    const { overrides } = merge(link.base, o, link.base);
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
    changes, row(save, revert));
  return f.add({ el, sync });
}
