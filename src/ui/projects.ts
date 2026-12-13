import { firstVisit, startTour } from './learn';
import JSZip from 'jszip';
import { VFS, vfs } from '../core/fs';
import { PROJECTS_ROOT, project } from '../core/project';
import { registry } from '../core/registry';
import { MANIFEST_FILE, type Notifier, type FrameworkExtension, type ProjectTemplate } from '../core/types';
import { fill, h, icon, onLongPress } from './dom';
import { frameworkMark, frameworkRow, installed, tagged, thumbnail } from './frameworks';
import { newProject } from './new-project';
import { preferenceGroups } from '../panels/settings';
import { themeToggle } from './theme';
import { sheet } from './sheets';

/** Start screen: recent projects, new project wizard, import/export zip. */
export class ProjectsScreen {
  el = h('div', { class: 'projects' });

  constructor(private notify: Notifier, private onOpen: () => void) {}

  async render() {
    const list = await project.list();
    const fws = installed();
    const fileInput = h('input', { type: 'file', accept: '.zip,.love', hidden: true, onchange: async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      const progress = this.notify.progress('Importando ' + file.name);
      try {
        await this.importZip(file, f => progress.update(f));
      } catch (e) { this.notify.error('Falha ao importar. ' + String(e)); }
      finally { progress.done(); fileInput.value = ''; }
    }});
    const canClone = registry.commands.some(c => c.id === 'git.clone');
    const create = (fw?: FrameworkExtension, t?: ProjectTemplate, all?: boolean) => newProject(this.notify, root => this.open(root), fw, t, all);
    const templates = ['monogame-platformer','love-topdown','solar2d-physics'].map(id => registry.templates.find(x => x.template.id === id));
    const prefs = () => {
      const { body } = sheet('Configurações');
      body.append(...preferenceGroups(['ui','editor','preview']));
    };
    const gallery = () => create(undefined,undefined,true);
    const shelf = h('section', {class:'shelf'},
      h('div', {class:'home-title'}, h('h2', null, 'Seus projetos', h('span', {class:'count'}, list.length)),
        list.length ? h('button', {class:'text-action',onclick:gallery}, icon('layers'), 'Templates') : null));
    if (list.length) {
      shelf.append(h('div', { class: 'carts' }, ...list.map(p => {
        const fw = registry.frameworks.get(p.framework);
        const menu = () => void this.projectMenu(p.root, p.name);
        const open = h('button', {class: 'cart-open', onclick: () => void this.open(p.root)},
          h('span', {class:'cart-label'}, frameworkMark(p.framework)),
          h('span', {class:'cart-text'}, h('b', null, p.name),
            h('small', null, h('span',{class:fw ? 'fw-tag' : 'err'},fw?.name ?? p.framework + ' (não instalado)'),
            p.modified ? h('span',null,ago(p.modified)) : null)));
        onLongPress(open, menu);
        return tagged(h('div', {class:'cart'}, open,
          h('button', {class:'tb-btn',onclick:menu,'aria-label':'Opções de ' + p.name}, icon('more'))), fw);
      })));
    } else {
      shelf.append(h('div', {class:'intro-row'}, h('span',null,'Comece com um template'),
        h('button',{class:'text-action',onclick:gallery},'Ver todos',icon('right'))),
        h('div', {class:'starter-list'}, ...templates.map(x => {
          const f = x && registry.frameworks.get(x.framework);
          if (!x || !f) return null;
          const t = x.template;
          return tagged(h('button',{class:'starter',onclick:()=>create(f,t), title:t.description},
            thumbnail(t),h('b',null,t.name.replace(' com touch','').replace(' com toque','')),
            h('small',null,frameworkMark(f.id), f.name)),f);
        })));
    }
    fill(this.el, h('div',{class:'home-shell'},
      h('header',{class:'home-head'},
        h('h1', null, h('img',{src:'./brand/logo.svg',alt:'GameIDE'})),
        h('button',{class:'tb-btn',title:'Conheça o GameIDE',onclick:()=>startTour(f => create(f))},icon('tutorial')),
        themeToggle(), h('button',{class:'tb-btn',title:'Configurações',onclick:prefs},icon('gear'))),
      h('div',{class:'launchpad'},
        h('picture', {class:'landscape'}, h('source',{media:'(min-width: 700px)',srcset:'./brand/valley-wide.png'}), h('img',{src:'./brand/valley.png',alt:''})),
        h('div', {class:'home-actions'},
          h('button',{class:'btn primary pixel big',onclick:()=>create()},icon('plus'),'Novo projeto'),
          h('button',{class:'btn',onclick:()=>fileInput.click()},icon('download'),'Importar'),
          canClone && h('button',{class:'btn',onclick:()=>void this.clone()},icon('branch'),'Clonar Git'), fileInput)),
      h('main',{class:'home-main'}, shelf,
        fws.length ? h('section',{class:'fw-rows'},
          h('div',{class:'home-title'}, h('h2',null,'Frameworks')),
          ...fws.map(f => frameworkRow(f,()=>create(f)))) : h('p', {class:'muted'},'Nenhum framework instalado.'))));
    if (!list.length && firstVisit() && fws.length) startTour(f => create(f));
  }

  async open(root: string) {
    try { await project.open(root); this.onOpen(); } catch (e: any) { this.notify.error(`Não foi possível abrir: ${e.message}`); }
  }

  private async clone() {
    const url = await this.notify.prompt('URL do repositório (https):', 'https://github.com/');
    if (url) await (window as any).gameide.shell.runCommand('git.clone', url).then(() => this.render()).catch((e: Error) => this.notify.error(e.message));
  }

  private async projectMenu(root: string, name: string) {
    const c = await this.notify.pick(name, [
      { label: 'Abrir', value: 'open' }, { label: 'Exportar .zip', value: 'zip' }, { label: 'Duplicar', value: 'dup' }, { label: 'Excluir', value: 'del' },
    ]);
    if (c === 'open') return this.open(root);
    if (c === 'zip') return exportZip(root);
    if (c === 'dup') {
      let copy = root + '-copia';
      for (let i = 2; await vfs.exists(copy); i++) copy = root + '-copia-' + i;
      await vfs.copy(root, copy);
      const path = VFS.join(copy, MANIFEST_FILE);
      const m = JSON.parse(await vfs.readText(path));
      m.name += ' (cópia)';
      await vfs.write(path, JSON.stringify(m, null, 2));
      return this.render();
    }
    if (c === 'del' && await this.notify.confirm(`Excluir o projeto "${name}" e todos os arquivos? Não pode ser desfeito.`, 'Excluir')) { await vfs.remove(root); return this.render(); }
  }

  private async importZip(file: File, progress: (f:number) => void) {
    if (!file) return;
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const names = Object.keys(zip.files).filter((n) => !zip.files[n].dir);
    if (!names.length) throw new Error('O arquivo está vazio.');
    // strip a common top folder
    const top = names.every((n) => n.includes('/')) && new Set(names.map((n) => n.split('/')[0])).size === 1 ? names[0].split('/')[0] + '/' : '';
    const base = file.name.replace(/\.(zip|love)$/i, '');
    let root = VFS.join(PROJECTS_ROOT, base.replace(/[^\w-]+/g, '-'));
    for (let i = 2; await vfs.exists(root); i++) root = VFS.join(PROJECTS_ROOT, `${base}-${i}`);
    for (const [i,n] of names.entries()) {
      await vfs.write(VFS.join(root, n.slice(top.length)), await zip.files[n].async('uint8array'), { silent: true });
      progress((i + 1) / names.length);
    }
    if (!(await vfs.exists(VFS.join(root, MANIFEST_FILE)))) {
      const rel = names.map((n) => n.slice(top.length));
      const fw = rel.includes('main.lua') && (rel.includes('config.lua') || rel.includes('build.settings')) ? 'solar2d'
        : rel.includes('main.lua') ? 'love2d' : rel.some((n) => n.endsWith('.csproj')) ? 'monogame' : [...registry.frameworks.keys()][0];
      const ext = registry.frameworks.get(fw);
      await vfs.write(VFS.join(root, MANIFEST_FILE), JSON.stringify({
        name: base, framework: fw, version: '0.1.0', entry: rel.find((n) => n === ext?.defaultEntry) ?? ext?.defaultEntry ?? 'main.lua',
        resolution: ext?.defaultResolution ?? { width: 800, height: 600 }, orientation: 'landscape', settings: {}, dependencies: {},
      }, null, 2));
      this.notify.info(`Projeto importado como ${ext?.name ?? fw}`);
    }
    await this.render();
  }
}

export async function exportZip(root: string, opts: { download?: boolean } = { download: true }): Promise<Blob> {
  const zip = new JSZip();
  for (const f of await vfs.walk(root)) zip.file(VFS.relative(root, f), await vfs.readBinary(f));
  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  if (opts.download) {
    const a = h('a', { href: URL.createObjectURL(blob), download: VFS.basename(root) + '.zip' });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  return blob;
}

function ago(t: number): string {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'agora';
  if (m < 60) return `há ${m} min`;
  const hh = Math.round(m / 60);
  if (hh < 24) return `há ${hh} h`;
  const d = Math.round(hh / 24);
  return d < 30 ? `há ${d} d` : new Date(t).toLocaleDateString();
}
