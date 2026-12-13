import JSZip from 'jszip';
import { VFS, vfs } from '../core/fs';
import { PROJECTS_ROOT, project } from '../core/project';
import { registry } from '../core/registry';
import { MANIFEST_FILE, type Notifier } from '../core/types';
import { h } from './dom';

/** Start screen: recent projects, new project wizard, import/export zip. */
export class ProjectsScreen {
  el = h('div', { class: 'projects' });

  constructor(private notify: Notifier, private onOpen: () => void) {}

  async render() {
    const list = await project.list();
    const fileInput = h('input', { type: 'file', accept: '.zip,.love', hidden: true, onchange: (e: Event) => void this.importZip((e.target as HTMLInputElement).files![0]) }) as HTMLInputElement;
    this.el.replaceChildren(
      h('header', { class: 'projects-head' }, h('h1', null, 'GameIDE'), h('p', { class: 'muted' }, `${registry.frameworks.size} framework(s) • ${registry.tools.size} ferramenta(s)`)),
      h('div', { class: 'row gap' },
        h('button', { class: 'btn primary big', onclick: () => void this.wizard() }, '+ Novo projeto'),
        h('button', { class: 'btn big', onclick: () => fileInput.click() }, '⤓ Importar .zip/.love'),
        registry.commands.some((c) => c.id === 'git.clone') && h('button', { class: 'btn big', onclick: () => void this.clone() }, '⑂ Clonar repositório'),
        fileInput),
      h('h2', null, 'Projetos'),
      list.length ? h('div', { class: 'proj-list' }, ...list.map((p) => {
        const fw = registry.frameworks.get(p.framework);
        return h('div', { class: 'proj-card' },
          h('button', { class: 'proj-open', onclick: () => void this.open(p.root) },
            h('span', { class: 'fw-dot', style: { background: fw?.color ?? '#666' } }, fw?.icon ?? '?'),
            h('span', { class: 'proj-name' }, p.name, h('small', null, fw?.name ?? `${p.framework} (não instalado)`, p.modified ? ' • ' + new Date(p.modified).toLocaleString() : ''))),
          h('button', { class: 'tb-btn', onclick: () => void this.projectMenu(p.root, p.name) }, '⋯'));
      })) : h('p', { class: 'muted' }, 'Nenhum projeto ainda. Crie um a partir de um template.'),
      h('h2', null, 'Frameworks instalados'),
      h('div', { class: 'fw-list' }, ...[...registry.frameworks.values()].map((f) => h('div', { class: 'fw-card', style: { borderColor: f.color ?? '#444' } },
        h('b', null, f.icon ?? '', ' ', f.name, h('small', null, ' v', f.version)), h('p', null, f.description),
        h('small', { class: 'muted' }, `${f.language} • ${f.templates.length} template(s)`)))),
    );
  }

  async open(root: string) {
    try { await project.open(root); this.onOpen(); } catch (e: any) { this.notify.error(`Não foi possível abrir: ${e.message}`); }
  }

  private async wizard() {
    const fws = [...registry.frameworks.values()];
    if (!fws.length) { this.notify.error('Nenhum framework instalado'); return; }
    const fwId = await this.notify.pick('Framework', fws.map((f) => ({ label: `${f.icon ?? ''} ${f.name}`, detail: f.description, value: f.id })));
    if (!fwId) return;
    const templates = registry.templates.filter((t) => t.framework === fwId).map((t) => t.template);
    const tpl = templates.length === 1 ? templates[0] : await this.notify.pick('Template', templates.map((t) => ({ label: `${t.icon ?? ''} ${t.name}`, detail: t.description, value: t })));
    if (!tpl) return;
    const name = await this.notify.prompt('Nome do projeto:', tpl.name === 'Vazio' ? 'Meu Jogo' : tpl.name);
    if (!name) return;
    const root = await project.create(name, fwId, tpl);
    await this.open(root);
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
    if (c === 'dup') { await vfs.copy(root, root + '-copia'); const m = JSON.parse(await vfs.readText(VFS.join(root + '-copia', MANIFEST_FILE))); m.name += ' (cópia)'; await vfs.write(VFS.join(root + '-copia', MANIFEST_FILE), JSON.stringify(m, null, 2)); return this.render(); }
    if (c === 'del' && await this.notify.confirm(`Excluir o projeto "${name}" e todos os arquivos? Não pode ser desfeito.`, 'Excluir')) { await vfs.remove(root); return this.render(); }
  }

  private async importZip(file: File) {
    if (!file) return;
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const names = Object.keys(zip.files).filter((n) => !zip.files[n].dir);
    // strip a common top folder
    const top = names.every((n) => n.includes('/')) && new Set(names.map((n) => n.split('/')[0])).size === 1 ? names[0].split('/')[0] + '/' : '';
    const base = file.name.replace(/\.(zip|love)$/i, '');
    let root = VFS.join(PROJECTS_ROOT, base.replace(/[^\w-]+/g, '-'));
    for (let i = 2; await vfs.exists(root); i++) root = VFS.join(PROJECTS_ROOT, `${base}-${i}`);
    for (const n of names) await vfs.write(VFS.join(root, n.slice(top.length)), await zip.files[n].async('uint8array'), { silent: true });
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
