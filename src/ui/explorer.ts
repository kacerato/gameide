import { VFS, vfs } from '../core/fs';
import { project } from '../core/project';
import { registry } from '../core/registry';
import type { Notifier } from '../core/types';
import { debounce, h, icon, onLongPress } from './dom';
import type { Shell } from './shell';

const FILE_ICONS: [RegExp, string][] = [
  [/\.lua$/, 'moon'], [/\.cs$/, 'hash'], [/\.(png|jpe?g|gif|bmp|webp)$/i, 'image'], [/\.(wav|ogg|mp3|flac|m4a|sfx\.json)$/i, 'sound'], [/\.(ttf|otf|fnt|woff2?)$/i, 'font'],
  [/\.(glsl|frag|vert|fx|shader)$/i, 'prism'], [/\.scene\.json$/, 'scene'], [/\.(tmx|tilemap\.json)$/, 'tilemap'], [/\.particles\.json$/, 'particles'],
  [/\.atlas\.json$/, 'atlas'], [/\.pixel\.json$/, 'palette'], [/\.anim\.json$/, 'anim'], [/\.json$/, 'braces'],
];

export const fileIcon = (path:string) => FILE_ICONS.find(([re]) => re.test(path.toLowerCase()))?.[1] ?? 'file';

/** File explorer drawer: tree, create/rename/delete/move, import from device. */
export class Explorer {
  el = h('div', { class: 'explorer' });
  private heading = h('b', null, 'Arquivos');
  private tree = h('div', { class: 'tree' });
  private open = new Set<string>(['']);
  private selected: string | null = null;
  scheduleRefresh = debounce(() => void this.refresh(), 250);

  constructor(private shell: Shell, private notify: Notifier) {
    const fileInput = h('input', { type: 'file', multiple: true, hidden: true, onchange: (e: Event) => void this.importFiles((e.target as HTMLInputElement).files!) }) as HTMLInputElement;
    this.shell.ctx.events.on('project:opened', () => { this.selected = null; this.open = new Set(['']); });
    this.shell.ctx.events.on('editor:opened', ({path}: {path:string}) => { this.selected = path; });
    this.el.append(
      h('div', { class: 'explorer-head' },
        this.heading,
        h('button', { class: 'tb-btn', title: 'Novo arquivo', 'aria-label': 'Novo arquivo', onclick: () => void this.newFile(this.targetDir()) }, icon('file')),
        h('button', { class: 'tb-btn', title: 'Nova pasta', 'aria-label': 'Nova pasta', onclick: () => void this.newFolder(this.targetDir()) }, icon('folder')),
        h('button', { class: 'tb-btn', title: 'Importar do dispositivo', 'aria-label': 'Importar do dispositivo', onclick: () => fileInput.click() }, icon('download')),
        fileInput),
      this.tree,
      h('div', { class: 'explorer-foot' }, h('button', { class: 'btn small ghost', onclick: () => { this.shell.toggleDrawer(false); (window as any).gameide?.showProjects(); } }, icon('back'), 'Todos os projetos')));
  }

  private targetDir(): string {
    if (!this.selected) return '';
    return this.selected.endsWith('/') ? this.selected.slice(0, -1) : this.selected.includes('/') ? this.selected.slice(0, this.selected.lastIndexOf('/')) : '';
  }

  async refresh() {
    if (!project.isOpen) { this.tree.replaceChildren(h('p', { class: 'muted pad' }, 'Nenhum projeto')); return; }
    this.heading.textContent = project.manifest?.name ?? 'Arquivos';
    const root = project.root!;
    const build = async (dir: string, depth: number): Promise<HTMLElement[]> => {
      const out: HTMLElement[] = [];
      for (const e of await vfs.list(dir)) {
        if (e.name === '.git') continue;
        const rel = VFS.relative(root, e.path);
        const row = h('button', { title: e.name, class: 'tree-row' + (this.selected === (e.dir ? rel + '/' : rel) ? ' sel' : ''), style: { paddingLeft: 'min(' + (10 + depth * 14) + 'px, 45%)' }, 'aria-expanded': e.dir ? String(this.open.has(rel)) : undefined },
          h('span', { class: 'tw' }, e.dir ? icon(this.open.has(rel) ? 'down' : 'right') : ''),
          icon(e.dir ? (this.open.has(rel) ? 'folderopen' : 'folder') : fileIcon(e.name), 'fi ' + (e.dir ? 'directory' : fileIcon(e.name))),
          h('span', { class: 'fn' }, e.name));
        row.addEventListener('click', () => {
          this.selected = e.dir ? rel + '/' : rel;
          if (e.dir) { this.open.has(rel) ? this.open.delete(rel) : this.open.add(rel); void this.refresh(); }
          else void this.shell.openFile(rel);
        });
        onLongPress(row, () => void this.menu(rel, e.dir));
        out.push(row);
        if (e.dir && this.open.has(rel)) out.push(...await build(e.path, depth + 1));
      }
      return out;
    };
    const entries = await build(root, 0);
    if (project.root === root) this.tree.replaceChildren(...(entries.length ? entries : [h('p', {class:'muted pad'},'Crie um arquivo ou importe do dispositivo.')]));
  }

  reveal(rel: string) {
    const parts = rel.split('/');
    for (let i = 1; i < parts.length; i++) this.open.add(parts.slice(0, i).join('/'));
    this.selected = rel;
    void this.refresh();
  }

  private async menu(rel: string, dir: boolean) {
    const editorsNew = registry.editors.flatMap((e) => (e.newFile ?? []).map((n) => ({ ...n, editor: e.id })));
    const choice = await this.notify.pick(rel, [
      ...(dir ? [{ label: 'Novo arquivo aqui', value: 'new' }, { label: 'Nova pasta aqui', value: 'folder' }, ...editorsNew.map((n) => ({ label: n.label, value: 'new:' + n.editor + ':' + n.label }))] : [{ label: 'Abrir como texto', value: 'text' }]),
      { label: 'Renomear / mover', value: 'rename' }, { label: 'Duplicar', value: 'dup' }, { label: 'Copiar caminho', value: 'copy' },
      ...(!dir ? [{ label: 'Exportar (baixar)', value: 'download' }] : []),
      ...(!dir && /\.lua$|\.cs$/.test(rel) ? [{ label: 'Definir como arquivo de entrada', value: 'entry' }] : []),
      { label: 'Excluir', value: 'delete' },
    ]);
    const abs = project.abs(rel);
    switch (choice) {
      case 'new': return this.newFile(rel);
      case 'folder': return this.newFolder(rel);
      case 'text': return this.shell.openFile(rel, { asText: true });
      case 'copy': await navigator.clipboard?.writeText(rel); return this.notify.info('Caminho copiado');
      case 'entry': await project.saveManifest({ entry: rel }); return this.notify.info(`Entrada: ${rel}`);
      case 'download': {
        const data = await vfs.readBinary(abs);
        const a = h('a', { href: URL.createObjectURL(new Blob([data as BlobPart])), download: VFS.basename(rel) });
        a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return;
      }
      case 'rename': {
        const to = await this.notify.prompt('Novo caminho:', rel);
        if (to && to !== rel) await vfs.rename(abs, project.abs(to));
        return this.refresh();
      }
      case 'dup': {
        const ext = VFS.extname(rel);
        const to = rel.slice(0, rel.length - ext.length) + '-copia' + ext;
        await vfs.copy(abs, project.abs(to));
        return this.refresh();
      }
      case 'delete':
        if (await this.notify.confirm(`Excluir ${rel}?${dir ? ' (pasta inteira)' : ''}`, 'Excluir')) await vfs.remove(abs);
        return this.refresh();
    }
    if (choice?.startsWith('new:')) {
      const [, editorId, label] = choice.split(':');
      const n = editorsNew.find((x) => x.editor === editorId && x.label === label)!;
      const name = await this.notify.prompt(n.label, n.defaultName);
      if (!name) return;
      const path = (rel ? rel + '/' : '') + name;
      await vfs.write(project.abs(path), n.create());
      await this.refresh();
      await this.shell.openFile(path);
    }
  }

  async newFile(dir: string) {
    const fw = project.framework;
    const editorsNew = registry.editors.flatMap((e) => e.newFile ?? []);
    let name: string | null;
    let content: string | Uint8Array = '';
    if (editorsNew.length) {
      const kind = await this.notify.pick('Novo', [
        { label: `Arquivo de código (${fw?.sourceExtensions.join(', ') ?? '.txt'})`, value: -1 },
        { label: 'Arquivo vazio', value: -2 },
        ...editorsNew.map((n, i) => ({ label: n.label, value: i })),
      ]);
      if (kind == null) return;
      if (kind >= 0) { name = await this.notify.prompt('Nome:', editorsNew[kind].defaultName); content = editorsNew[kind].create(); }
      else name = await this.notify.prompt('Nome do arquivo:', kind === -1 ? 'novo' + (fw?.sourceExtensions[0] ?? '.txt') : 'arquivo.txt');
    } else name = await this.notify.prompt('Nome do arquivo:', 'novo' + (fw?.sourceExtensions[0] ?? '.txt'));
    if (!name) return;
    const rel = (dir ? dir + '/' : '') + name;
    if (await vfs.exists(project.abs(rel))) { this.notify.warn('Já existe'); return; }
    await vfs.write(project.abs(rel), content);
    this.reveal(rel);
    await this.shell.openFile(rel);
  }

  async newFolder(dir: string) {
    const name = await this.notify.prompt('Nome da pasta:', 'assets');
    if (!name) return;
    await vfs.mkdirp(project.abs((dir ? dir + '/' : '') + name));
    this.open.add((dir ? dir + '/' : '') + name);
    await this.refresh();
  }

  private async importFiles(files: FileList) {
    const dir = this.targetDir();
    for (const f of Array.from(files)) {
      await vfs.write(project.abs((dir ? dir + '/' : '') + f.name), new Uint8Array(await f.arrayBuffer()));
    }
    this.notify.info(`${files.length} arquivo(s) importado(s)`);
    await this.refresh();
  }
}
