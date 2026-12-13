import { VFS } from '../../core/fs';
import { PROJECTS_ROOT } from '../../core/project';
import { MANIFEST_FILE, type ExtensionContext, type ProjectManifest, type ToolExtension } from '../../core/types';
import './git.css';
import { registerGitIcons } from './icons';
import { askToken, manageToken, mountGitPanel } from './panel';
import { explainGitError, GitRepo, hostOf, stripUrlCredentials } from './repo';
import { defaultGitignore, detectFramework } from './templates';

/**
 * Clona `url` em /projects/<nome>, cria gameide.json se faltar (detectando o
 * framework) e devolve a raiz do projeto. Usado pela tela de projetos.
 */
export async function cloneProject(ctx: ExtensionContext, url: string, opts: { name?: string; depth?: number } = {}): Promise<string> {
  url = await stripUrlCredentials(url.trim().replace(/\/+$/, ''));
  if (!/^https?:\/\//i.test(url)) {
    // aceita "usuario/repo" como atalho do GitHub
    if (/^[\w.-]+\/[\w.-]+$/.test(url)) url = `https://github.com/${url}`;
    else throw new Error('Use uma URL https (ex.: https://github.com/usuario/repo)');
  }
  const base = (opts.name ?? url.split('/').pop()!.replace(/\.git$/i, '')).replace(/[^\w\- ]+/g, '').replace(/\s+/g, '-') || 'repo';
  let root = VFS.join(PROJECTS_ROOT, base);
  for (let i = 2; await ctx.fs.exists(root); i++) root = VFS.join(PROJECTS_ROOT, `${base}-${i}`);

  const p = ctx.notify.progress(`Clonando ${base}`);
  try {
    await GitRepo.clone(ctx.fs, root, url, {
      corsProxy: ctx.settings.get<string>('git.corsProxy', ''),
      depth: opts.depth ?? 50,
      onProgress: (phase, loaded, total) => p.update(total ? loaded / total : 0, `Clonando: ${phase}`),
      askToken: (host) => askToken(ctx, host),
    });
  } catch (e) {
    p.done();
    await ctx.fs.remove(root).catch(() => {});
    throw new Error(explainGitError(e));
  }
  p.update(1, 'Preparando projeto');

  const manifestPath = VFS.join(root, MANIFEST_FILE);
  if (!(await ctx.fs.exists(manifestPath))) {
    const files = (await ctx.fs.walk(root)).map((f) => VFS.relative(root, f));
    const texts = new Map<string, string>();
    for (const f of files) if (/(\.csproj|main\.lua)$/.test(f) && f.split('/').length <= 2) texts.set(f, await ctx.fs.readText(VFS.join(root, f)).catch(() => ''));
    const { framework, entry } = detectFramework(files, (f) => texts.get(f) ?? null, [...ctx.registry.frameworks.keys()]);
    const ext = ctx.registry.frameworks.get(framework);
    const res = ext?.defaultResolution ?? { width: 800, height: 600 };
    const manifest: ProjectManifest = {
      name: base, framework, version: '0.1.0', entry,
      resolution: { ...res }, orientation: res.width > res.height ? 'landscape' : 'portrait',
      settings: {}, packageId: `com.gameide.${base.toLowerCase().replace(/[^a-z0-9]/g, '')}`, dependencies: {},
    };
    await ctx.fs.write(manifestPath, JSON.stringify(manifest, null, 2));
    ctx.notify.info(`Detectado: ${ext?.name ?? framework}. gameide.json criado (não commitado).`);
  }
  if (!(await ctx.fs.exists(VFS.join(root, '.gitignore')))) {
    const m = JSON.parse(await ctx.fs.readText(manifestPath)) as ProjectManifest;
    await ctx.fs.write(VFS.join(root, '.gitignore'), defaultGitignore(m.framework));
  }
  p.done(`Clonado em ${root}`);
  return root;
}

const tool: ToolExtension = {
  kind: 'tool',
  id: 'git',
  name: 'Git',
  version: '1.0.0',
  description: 'Controle de versão com isomorphic-git: status, diff, commits, branches, stash, conflitos e GitHub (clone/pull/push).',
  icon: 'branch',
  activate(ctx) {
    registerGitIcons();
    ctx.settings.defaults({ 'git.diffView': 'unified', 'git.cloneDepth': 50 });
    let panel: ReturnType<typeof mountGitPanel> | null = null;
    const ds = [
      ctx.registerPanel({
        id: 'git', title: 'Git', icon: 'branch', location: 'nav', order: 50,
        mount: (el, c) => (panel = mountGitPanel(el, c)),
        onShow: () => panel?.refresh(),
      }),
      ctx.registerCommand({
        id: 'git.clone', title: 'Clonar repositório', category: 'Git',
        run: async (c, url?: unknown, name?: unknown) => {
          const u = typeof url === 'string' ? url : await c.notify.prompt('URL do repositório (https):', 'https://github.com/');
          if (!u) return null;
          return cloneProject(c, u, { name: typeof name === 'string' ? name : undefined, depth: c.settings.get<number>('git.cloneDepth', 50) || undefined });
        },
      }),
      ctx.registerCommand({
        id: 'git.token', title: 'Gerenciar token do GitHub', category: 'Git',
        run: async (c, host?: unknown) => manageToken(c, typeof host === 'string' ? host : hostOf('https://github.com')),
      }),
      ctx.registerCommand({ id: 'git.open', title: 'Abrir painel Git', category: 'Git', run: (c) => c.workbench.showPanel('git') }),
    ];
    return { dispose: () => ds.forEach((d) => d.dispose()) };
  },
};

export default tool;
