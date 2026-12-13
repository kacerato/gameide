import { events } from './events';
import { VFS, vfs } from './fs';
import { registry } from './registry';
import { MANIFEST_FILE, type ProjectContext, type ProjectManifest, type ProjectTemplate } from './types';

export const PROJECTS_ROOT = '/projects';

export interface ProjectInfo { name: string; root: string; framework: string; modified?: number }

export class ProjectService {
  root: string | null = null;
  manifest: ProjectManifest | null = null;

  get isOpen() { return !!this.root; }
  get framework() { return this.manifest ? registry.frameworks.get(this.manifest.framework) ?? null : null; }

  abs(rel: string): string { return VFS.join(this.root!, rel); }
  rel(abs: string): string { return VFS.relative(this.root!, abs); }

  async list(): Promise<ProjectInfo[]> {
    await vfs.mkdirp(PROJECTS_ROOT);
    const out: ProjectInfo[] = [];
    for (const e of await vfs.list(PROJECTS_ROOT)) {
      if (!e.dir) continue;
      try {
        const m = JSON.parse(await vfs.readText(VFS.join(e.path, MANIFEST_FILE))) as ProjectManifest;
        const st = await vfs.p.stat(VFS.join(e.path, MANIFEST_FILE));
        out.push({ name: m.name, root: e.path, framework: m.framework, modified: st.mtimeMs });
      } catch { /* not a project */ }
    }
    return out.sort((a, b) => (b.modified ?? 0) - (a.modified ?? 0));
  }

  async create(name: string, framework: string, template: ProjectTemplate): Promise<string> {
    const ext = registry.frameworks.get(framework);
    if (!ext) throw new Error(`Framework ${framework} não instalado`);
    const safe = name.trim().replace(/[^\w\- ]+/g, '').replace(/\s+/g, '-') || 'projeto';
    let root = VFS.join(PROJECTS_ROOT, safe);
    for (let i = 2; await vfs.exists(root); i++) root = VFS.join(PROJECTS_ROOT, `${safe}-${i}`);
    const files = typeof template.files === 'function' ? await template.files() : template.files;
    for (const f of files) await vfs.write(VFS.join(root, f.path), f.content, { silent: true });
    const manifest: ProjectManifest = {
      name,
      framework,
      version: '0.1.0',
      entry: ext.defaultEntry,
      resolution: { ...ext.defaultResolution },
      orientation: ext.defaultResolution.width > ext.defaultResolution.height ? 'landscape' : 'portrait',
      settings: {},
      packageId: `com.gameide.${safe.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
      dependencies: {},
      ...template.manifest,
    };
    await vfs.write(VFS.join(root, MANIFEST_FILE), JSON.stringify(manifest, null, 2), { silent: true });
    return root;
  }

  async open(root: string): Promise<void> {
    const manifest = JSON.parse(await vfs.readText(VFS.join(root, MANIFEST_FILE))) as ProjectManifest;
    if (this.root) this.close();
    this.root = root;
    this.manifest = manifest;
    localStorage.setItem('gameide.lastProject', root);
    events.emit('project:opened', { root, manifest });
  }

  close(): void {
    this.root = null;
    this.manifest = null;
    localStorage.removeItem('gameide.lastProject');
    events.emit('project:closed', {});
  }

  async saveManifest(patch: Partial<ProjectManifest>): Promise<void> {
    if (!this.root || !this.manifest) return;
    this.manifest = { ...this.manifest, ...patch };
    await vfs.write(this.abs(MANIFEST_FILE), JSON.stringify(this.manifest, null, 2));
    events.emit('project:manifest', this.manifest);
  }

  /** all project files as relative path -> bytes (for preview / builds) */
  async snapshot(): Promise<Map<string, Uint8Array>> {
    const out = new Map<string, Uint8Array>();
    for (const abs of await vfs.walk(this.root!)) out.set(this.rel(abs), await vfs.readBinary(abs));
    return out;
  }

  context(): ProjectContext | null {
    if (!this.root || !this.manifest) return null;
    const root = this.root;
    return {
      root,
      manifest: this.manifest,
      listFiles: async () => (await vfs.walk(root)).map((p) => VFS.relative(root, p)),
      readText: (p) => vfs.readText(VFS.join(root, p)),
      readBinary: (p) => vfs.readBinary(VFS.join(root, p)),
    };
  }
}

export const project = new ProjectService();
