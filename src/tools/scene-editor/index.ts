import { VFS } from '../../core/fs';
import type { Disposable, ExtensionContext, SceneDocument, ToolExtension } from '../../core/types';
import { fill, h, icon } from '../../ui/dom';
import { runCodegen, showUsage } from './codegen';
import { SceneEditor } from './editor';
import { allObjects, newScene, normalizeScene } from './model';
import { registerSceneIcons } from './icons';
import { injectStyles } from './ui';
import { OBJECTS_SUFFIX } from './tilemap-mode';
import { loaderLang, showLoaderSheet } from './loaders';

const SCENE_RE = /\.scene\.json$/i;

function defaultScene(ctx: ExtensionContext, name = 'cena'): string {
  const res = ctx.project.manifest?.resolution;
  return JSON.stringify(newScene(name, res?.width ?? 800, res?.height ?? 600), null, 2);
}

async function listScenes(ctx: ExtensionContext): Promise<string[]> {
  const pc = ctx.project.context();
  if (!pc) return [];
  return (await pc.listFiles()).filter((f) => SCENE_RE.test(f));
}

async function listTilemaps(ctx: ExtensionContext): Promise<string[]> {
  const pc = ctx.project.context();
  if (!pc) return [];
  return (await pc.listFiles()).filter((f) => /\.tilemap\.json$/i.test(f));
}

/** open the object layers of a tilemap in the scene editor */
async function editTilemapObjects(ctx: ExtensionContext, path?: string): Promise<void> {
  const p = path ?? await ctx.notify.pick('Editar objetos de qual mapa?', (await listTilemaps(ctx)).map((f) => ({ label: VFS.basename(f), detail: f, value: f })));
  if (p) await ctx.workbench.openFile(p + OBJECTS_SUFFIX);
}

async function createScene(ctx: ExtensionContext): Promise<void> {
  if (!ctx.project.isOpen) { ctx.notify.warn('Abra um projeto primeiro'); return; }
  const name = await ctx.notify.prompt('Nome da cena:', 'fase1');
  if (!name) return;
  const safe = name.trim().replace(/\.scene\.json$/i, '').replace(/[^\w\-/ ]+/g, '').replace(/\s+/g, '_') || 'cena';
  let rel = safe.includes('/') ? `${safe}.scene.json` : `scenes/${safe}.scene.json`;
  for (let i = 2; await ctx.fs.exists(ctx.project.abs(rel)); i++) rel = rel.replace(/(-\d+)?\.scene\.json$/i, `-${i}.scene.json`);
  await ctx.fs.write(ctx.project.abs(rel), defaultScene(ctx, VFS.basename(safe)));
  await ctx.workbench.openFile(rel);
}

/** "Cena" navigation panel: lists the project's scenes. */
function mountScenesPanel(el: HTMLElement, ctx: ExtensionContext): Disposable {
  injectStyles();
  const list = h('div', { class: 'scroll', style: { flex: '1' } });
  el.append(
    h('div', { class: 'se-head' },
      h('b', null, icon('scene'), 'Cenas'),
      h('button', { class: 'btn small', title: 'Ler cenas e mapas no jogo (loader de runtime)', onclick: () => showLoaderSheet(ctx, 'rooms/sala01.scene.json') }, icon('download'), 'Loader'),
      h('button', { class: 'btn small', onclick: () => void generateAll() }, icon('code'), 'Gerar todas'),
      h('button', { class: 'btn small primary pixel', onclick: () => void createScene(ctx) }, icon('plus'), 'Nova cena')),
    list);
  let seq = 0;
  const render = async () => {
    const my = ++seq;
    if (!ctx.project.isOpen) { list.replaceChildren(h('div', { class: 'se-empty' }, 'Nenhum projeto aberto.')); return; }
    const scenes = await listScenes(ctx);
    const items = await Promise.all(scenes.map(async (p) => {
      let info = '';
      try {
        const text = await ctx.project.context()!.readText(p);
        const d: SceneDocument = normalizeScene(text.trim() ? JSON.parse(text) : null, p);
        info = `${d.width}×${d.height} · ${d.layers.length} camada(s) · ${allObjects(d).length} objeto(s)`;
      } catch { info = 'JSON inválido'; }
      return h('div', { class: 'se-list-item', onclick: () => void ctx.workbench.openFile(p) },
        icon('scene'),
        h('span', { class: 'nm' }, VFS.basename(p).replace(SCENE_RE, ''), h('small', null, p), h('small', { class: 'num' }, info)),
        h('button', { class: 'btn small se-ic', title: 'Gerar código', 'aria-label': 'Gerar código', onclick: (e: Event) => { e.stopPropagation(); void generateOne(p, true); } }, icon('code')));
    }));
    const maps = await listTilemaps(ctx);
    const mapItems = maps.map((p) => h('div', { class: 'se-list-item', onclick: () => void editTilemapObjects(ctx, p) },
      icon('tilemap'),
      h('span', { class: 'nm' }, VFS.basename(p).replace(/\.tilemap\.json$/i, ''), h('small', null, p), h('small', null, 'Editar objetos do mapa no editor de cena')),
      h('span', { class: 'muted' }, icon('right'))));
    if (my !== seq) return;
    const fw = ctx.project.framework;
    fill(list,
      ...(items.length ? items : [h('div', {class:'se-empty start-hint'},
        h('img', {class:'template-art', src:'./brand/platformer.png',alt:''}),
        h('b',null,'Nenhuma cena ainda'),
        h('span',null,'Use “Nova cena” para posicionar sprites, colisores e a câmera.'))]),
      mapItems.length ? h('div', { class: 'se-sub' }, h('b', null, 'Objetos de mapas'), h('small', { class: 'muted' }, ' portas, NPCs, spawns… na camada de objetos do tilemap')) : null,
      ...mapItems,
      fw && !fw.sceneCodegen ? h('div', { class: 'card', style: { margin: '10px' } }, h('span', { style: { color: 'var(--warn)', display: 'inline-flex', verticalAlign: 'middle', marginRight: '6px' } }, icon('warn')), `${fw.name} ainda não tem gerador de código de cena; as cenas ficam salvas em JSON.`) : null,
    );
  };
  const generateOne = async (p: string, show: boolean) => {
    try {
      const text = await ctx.project.context()!.readText(p);
      const d = normalizeScene(text.trim() ? JSON.parse(text) : null, p);
      const r = await runCodegen(ctx, d, p);
      if (r && show) showUsage(ctx, r);
      return !!r;
    } catch (e: any) { ctx.notify.error(`${p}: ${e.message}`); return false; }
  };
  const generateAll = async () => {
    const scenes = await listScenes(ctx);
    if (!scenes.length) return ctx.notify.warn('Nenhuma cena no projeto');
    let ok = 0;
    for (const p of scenes) if (await generateOne(p, false)) ok++;
    if (ok) ctx.notify.info(`Código gerado para ${ok}/${scenes.length} cena(s)`);
  };
  const refresh = (() => { let t = 0; return () => { clearTimeout(t); t = window.setTimeout(() => void render(), 250); }; })();
  const subs = [
    ctx.events.on('fs:changed', refresh), ctx.events.on('project:opened', refresh), ctx.events.on('project:closed', refresh),
    ctx.events.on('registry:changed', refresh),
  ];
  void render();
  return { dispose: () => subs.forEach((d) => d.dispose()) };
}

const ext: ToolExtension = {
  kind: 'tool',
  id: 'scene-editor',
  name: 'Editor de cenas',
  version: '0.1.0',
  description: 'Editor visual de cenas 2D (.scene.json): sprites, camadas, colisores, câmera e geração de código pelo framework.',
  icon: 'scene',
  activate(ctx) {
    registerSceneIcons();
    const subs: Disposable[] = [];
    subs.push(ctx.registerEditor({
      id: 'scene-editor',
      title: 'Editor de cenas',
      icon: 'scene',
      extensions: ['.scene.json'],
      priority: 10,
      open: (el, file, c) => new SceneEditor(el, file, c),
      newFile: [{ label: 'Nova cena', defaultName: 'cena.scene.json', create: () => defaultScene(ctx) }],
    }));
    // "<mapa>.tilemap.json#objetos": the tilemap's object layers in the scene editor
    subs.push(ctx.registerEditor({
      id: 'scene-editor.tilemap-objects',
      title: 'Objetos do mapa (editor de cena)',
      icon: 'tilemap',
      extensions: [OBJECTS_SUFFIX],
      priority: 10,
      open: (el, file, c) => new SceneEditor(el, file, c),
    }));
    subs.push(ctx.registerCommand({ id: 'scene.editTilemapObjects', title: 'Editar objetos de um tilemap no editor de cena', category: 'Cena', run: (_c, p) => editTilemapObjects(ctx, typeof p === 'string' ? p : undefined) }));
    subs.push(ctx.registerCommand({
      id: 'scene.runtimeLoader', title: 'Loader de runtime (ler .scene.json no jogo)', category: 'Cena',
      run: () => { if (!loaderLang(ctx)) return ctx.notify.warn('Loader disponível para projetos Lua e C#'); showLoaderSheet(ctx, 'rooms/sala01.scene.json'); },
    }));
    subs.push(ctx.registerPanel({
      id: 'scenes', title: 'Cena', icon: 'scene', location: 'nav', order: 20,
      mount: (el, c) => mountScenesPanel(el, c),
    }));
    subs.push(ctx.registerCommand({ id: 'scene.new', title: 'Nova cena', category: 'Cena', run: () => createScene(ctx) }));
    subs.push(ctx.registerCommand({
      id: 'scene.open', title: 'Abrir cena…', category: 'Cena',
      run: async () => {
        const scenes = await listScenes(ctx);
        const p = await ctx.notify.pick('Abrir cena', scenes.map((s) => ({ label: VFS.basename(s), detail: s, value: s })));
        if (p) await ctx.workbench.openFile(p);
      },
    }));
    return { dispose: () => subs.forEach((d) => d.dispose()) };
  },
};

export default ext;
