import JSZip from 'jszip';
import { VFS, vfs } from '../core/fs';
import { PROJECTS_ROOT, project } from '../core/project';
import { registry } from '../core/registry';
import { MANIFEST_FILE, type Notifier } from '../core/types';
import { fill, h, icon } from './dom';

/** Start screen: recent projects, new project wizard, import/export zip. */
export class ProjectsScreen {
  el = h('div', { class: 'projects' });

  constructor(private notify: Notifier, private onOpen: () => void) {}

  async render() {
    const list = await project.list();
    const fws = [...registry.frameworks.values()];
    const fileInput = h('input', { type: 'file', accept: '.zip,.love', hidden: true, onchange: (e: Event) => void this.importZip((e.target as HTMLInputElement).files![0]) }) as HTMLInputElement;
    const canClone = registry.commands.some((c) => c.id === 'git.clone');
    fill(this.el,
      h('header', { class: 'home-head' },
        h('div', { class: 'logo', html: LOGO }),
        h('div', null, h('h1', null, 'GameIDE'), h('p', { class: 'muted' }, fws.length ? fws.map((f) => f.name).join(', ') : 'Nenhum framework instalado'))),
      h('div', { class: 'home-actions' },
        h('button', { class: 'btn primary pixel big', onclick: () => void this.wizard() }, icon('plus'), 'Novo projeto'),
        h('div', { class: 'row gap' },
          h('button', { class: 'btn', onclick: () => fileInput.click() }, icon('download'), 'Importar'),
          canClone && h('button', { class: 'btn', onclick: () => void this.clone() }, icon('branch'), 'Clonar Git')),
        fileInput),
      h('h2', null, list.length ? `Seus projetos (${list.length})` : 'Seus projetos'),
      list.length ? h('div', { class: 'carts' }, ...list.map((p) => {
        const fw = registry.frameworks.get(p.framework);
        return h('div', { class: 'cart', style: { '--fw': fw?.color ?? '#7c8597' } as any },
          h('button', { class: 'cart-open', onclick: () => void this.open(p.root) },
            h('span', { class: 'cart-label' }, fw?.language === 'csharp' ? icon('hash') : icon('moon')),
            h('span', { class: 'cart-text' }, h('b', null, p.name), h('small', null, fw?.name ?? `${p.framework} (não instalado)`, p.modified ? ` · ${ago(p.modified)}` : ''))),
          h('button', { class: 'tb-btn', onclick: () => void this.projectMenu(p.root, p.name), 'aria-label': 'Opções do projeto' }, icon('more')));
      })) : h('div', { class: 'empty-shelf' }, h('p', null, 'Nenhum projeto ainda.'), h('p', { class: 'muted' }, 'Comece com um template: cada um já roda no preview.')),
      fws.length ? h('h2', null, 'Frameworks') : null,
      h('div', { class: 'fw-rows' }, ...fws.map((f) => h('div', { class: 'fw-row', style: { '--fw': f.color ?? '#7c8597' } as any },
        h('span', { class: 'fw-swatch' }),
        h('div', null, h('b', null, f.name, h('small', null, ` ${f.version}`)), h('p', null, f.description)),
        h('small', { class: 'muted' }, f.language === 'csharp' ? 'C#' : 'Lua')))),
    );
  }

  async open(root: string) {
    try { await project.open(root); this.onOpen(); } catch (e: any) { this.notify.error(`Não foi possível abrir: ${e.message}`); }
  }

  private async wizard() {
    const fws = [...registry.frameworks.values()];
    if (!fws.length) { this.notify.error('Nenhum framework instalado'); return; }
    const fwId = await this.notify.pick('Framework', fws.map((f) => ({ label: f.name, detail: f.description, value: f.id })));
    if (!fwId) return;
    const templates = registry.templates.filter((t) => t.framework === fwId).map((t) => t.template);
    const tpl = templates.length === 1 ? templates[0] : await this.notify.pick('Template', templates.map((t) => ({ label: t.name, detail: t.description, value: t })));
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

function ago(t: number): string {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'agora';
  if (m < 60) return `há ${m} min`;
  const hh = Math.round(m / 60);
  if (hh < 24) return `há ${hh} h`;
  const d = Math.round(hh / 24);
  return d < 30 ? `há ${d} d` : new Date(t).toLocaleDateString();
}

/** 12×12 pixel mark: a cartridge with a play notch */
const LOGO = `<svg viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M2 0h8v1h1v11H1V1h1zM3 2v4h6V2z"/><path fill="var(--bg)" d="M4 3h1v2H4zM5 3.5h1v1H5zM3 8h2v1H3zM7 8h2v1H7zM3 10h6v1H3z"/></svg>`;
