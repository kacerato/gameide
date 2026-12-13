/**
 * Camada fina sobre o isomorphic-git, operando no VFS (lightning-fs) do core.
 * Toda a UI do painel Git passa por aqui; quando o shell Tauri tiver git
 * nativo, basta oferecer outra implementação com a mesma superfície.
 */
import { Buffer } from 'buffer';
import git from 'isomorphic-git';
import http from 'isomorphic-git/http/web';
import type { VFS } from '../../core/fs';
import { secrets } from './secrets';

// isomorphic-git espera Buffer global no navegador
(globalThis as any).Buffer ??= Buffer;

export { git };

export type FileState = 'untracked' | 'added' | 'modified' | 'deleted' | 'conflict' | 'unchanged';

export interface StatusEntry {
  path: string;
  head: number; workdir: number; stage: number;
  staged: boolean;
  unstaged: boolean;
  /** como o arquivo aparece na lista de mudanças */
  state: FileState;
}

export interface Author { name: string; email: string }

export interface RemoteOpts {
  corsProxy?: string;
  onProgress?: (phase: string, loaded: number, total?: number) => void;
  onMessage?: (msg: string) => void;
  /** chamado quando o servidor pede credenciais e não há token salvo */
  askToken?: (host: string) => Promise<string | null>;
}

export interface MergeState { theirs: string; theirsName: string; message: string }

const MERGE_STATE = 'GAMEIDE_MERGE';

export function hostOf(url: string): string {
  try { return new URL(url).host.toLowerCase(); } catch { return 'desconhecido'; }
}
export const tokenKey = (host: string) => `git.token.${host}`;

/**
 * Remove credenciais embutidas na URL (https://TOKEN@github.com/... ou
 * https://user:TOKEN@...). O token vai para o cofre de segredos e a URL limpa
 * é a única que chega ao .git/config, a logs e a mensagens.
 */
export async function stripUrlCredentials(url: string): Promise<string> {
  let u: URL;
  try { u = new URL(url); } catch { return url; }
  if (!u.username && !u.password) return url;
  const token = decodeURIComponent(u.password || u.username);
  if (token) await (await secrets()).set(tokenKey(u.host.toLowerCase()), token);
  u.username = ''; u.password = '';
  return u.toString();
}

export class GitRepo {
  readonly fs: any;
  constructor(private vfs: VFS, readonly dir: string) { this.fs = vfs.lfs; }

  private get base() { return { fs: this.fs, dir: this.dir }; }
  private gitPath(name: string) { return `${this.dir}/.git/${name}`; }

  async isRepo(): Promise<boolean> { return this.vfs.exists(`${this.dir}/.git/HEAD`); }

  async init(defaultBranch = 'main'): Promise<void> { await git.init({ ...this.base, defaultBranch }); }

  /* ------------------------------------------------------------ identity */

  async ensureIdentity(a: Author): Promise<void> {
    if (!a.name) return;
    await git.setConfig({ ...this.base, path: 'user.name', value: a.name });
    await git.setConfig({ ...this.base, path: 'user.email', value: a.email || `${a.name.replace(/\s+/g, '.').toLowerCase()}@users.noreply.github.com` });
  }

  /* -------------------------------------------------------------- status */

  async status(): Promise<StatusEntry[]> {
    const matrix = await git.statusMatrix({ ...this.base });
    const conflicts = new Set(await this.conflictedFiles(matrix.filter(([, h, w, s]) => !(h === 1 && w === 1 && s === 1)).map((r) => r[0] as string)));
    const out: StatusEntry[] = [];
    for (const [path, head, workdir, stage] of matrix as [string, number, number, number][]) {
      const staged = head === 1 ? (stage === 0 || stage === 3 || (stage === 2 && workdir === 2)) : stage !== 0;
      const unstaged = !(stage === 2 || (stage === workdir && stage !== 3));
      if (!staged && !unstaged) continue;
      let state: FileState;
      if (conflicts.has(path)) state = 'conflict';
      else if (head === 0 && stage === 0) state = 'untracked';
      else if (head === 0) state = 'added';
      else if (workdir === 0 || stage === 0) state = 'deleted';
      else state = 'modified';
      out.push({ path, head, workdir, stage, staged, unstaged, state });
    }
    return out;
  }

  /** arquivos com marcadores de conflito (durante mesclagem) */
  private async conflictedFiles(paths: string[]): Promise<string[]> {
    if (!(await this.mergeState())) return [];
    const out: string[] = [];
    for (const p of paths) {
      try {
        const t = await this.vfs.readText(`${this.dir}/${p}`);
        if (/^<{7} /m.test(t) && /^>{7} /m.test(t)) out.push(p);
      } catch { /* apagado */ }
    }
    return out;
  }

  async isClean(ignoreUntracked = true): Promise<boolean> {
    const st = await this.status();
    return st.every((e) => ignoreUntracked && e.state === 'untracked');
  }

  async stage(path: string): Promise<void> {
    if (await this.vfs.exists(`${this.dir}/${path}`)) await git.add({ ...this.base, filepath: path });
    else await git.remove({ ...this.base, filepath: path });
  }
  async unstage(path: string): Promise<void> {
    const head = await this.headOid();
    if (head) await git.resetIndex({ ...this.base, filepath: path });
    else await git.remove({ ...this.base, filepath: path });
  }
  async stageAll(entries: StatusEntry[]): Promise<void> { for (const e of entries) if (e.unstaged) await this.stage(e.path); }
  async unstageAll(entries: StatusEntry[]): Promise<void> { for (const e of entries) if (e.staged) await this.unstage(e.path); }

  /** descarta alterações não preparadas (volta ao conteúdo do índice/HEAD) */
  async discard(e: StatusEntry): Promise<void> {
    if (e.state === 'untracked') { await this.vfs.p.unlink(`${this.dir}/${e.path}`); return; }
    const data = (await this.readIndex(e.path)) ?? (await this.readHead(e.path));
    if (data) await this.vfs.write(`${this.dir}/${e.path}`, data, { silent: true });
  }

  /* --------------------------------------------------------- file content */

  async headOid(): Promise<string | null> {
    try { return await git.resolveRef({ ...this.base, ref: 'HEAD' }); } catch { return null; }
  }

  async readAt(ref: string, path: string): Promise<Uint8Array | null> {
    try {
      const oid = await git.resolveRef({ ...this.base, ref }).catch(() => ref);
      return (await git.readBlob({ ...this.base, oid, filepath: path })).blob;
    } catch { return null; }
  }
  readHead(path: string) { return this.readAt('HEAD', path); }

  async readIndex(path: string): Promise<Uint8Array | null> {
    let found: string | null = null;
    await git.walk({
      ...this.base, trees: [git.STAGE()],
      map: async (fp, [e]) => {
        if (fp === '.') return true;
        if (fp === path) { found = (await e?.oid()) ?? null; return null; }
        return path.startsWith(fp + '/') ? true : null;
      },
    });
    if (!found) return null;
    try { return (await git.readBlob({ ...this.base, oid: found })).blob; } catch { return null; }
  }

  async readWorkdir(path: string): Promise<Uint8Array | null> {
    try { return await this.vfs.readBinary(`${this.dir}/${path}`); } catch { return null; }
  }

  /** versões a comparar para um item da lista de mudanças */
  async diffSides(e: StatusEntry, staged: boolean): Promise<[Uint8Array | null, Uint8Array | null]> {
    if (staged) return [await this.readHead(e.path), await this.readIndex(e.path)];
    const base = e.stage === 0 && e.head === 0 ? null : (await this.readIndex(e.path)) ?? (await this.readHead(e.path));
    return [base, await this.readWorkdir(e.path)];
  }

  /* -------------------------------------------------------------- commits */

  async commit(message: string, author: Author): Promise<string> {
    await this.ensureIdentity(author);
    const ms = await this.mergeState();
    const parent = ms ? [await this.headOid(), ms.theirs].filter(Boolean) as string[] : undefined;
    const oid = await git.commit({ ...this.base, message, author: { name: author.name, email: author.email }, parent });
    if (ms) await this.clearMergeState();
    return oid;
  }

  async log(depth = 80, ref?: string) {
    try { return await git.log({ ...this.base, depth, ref }); } catch { return []; }
  }

  /** arquivos alterados num commit em relação ao primeiro pai */
  async commitChanges(oid: string): Promise<{ path: string; kind: 'add' | 'del' | 'mod'; a: string | null; b: string | null }[]> {
    const { commit } = await git.readCommit({ ...this.base, oid });
    const parent = commit.parent[0];
    const trees = parent ? [git.TREE({ ref: parent }), git.TREE({ ref: oid })] : [git.TREE({ ref: oid })];
    const out: { path: string; kind: 'add' | 'del' | 'mod'; a: string | null; b: string | null }[] = [];
    await git.walk({
      ...this.base, trees,
      map: async (fp, entries) => {
        if (fp === '.') return true;
        const [A, B] = parent ? entries : [null, entries[0]];
        const ta = A ? await A.type() : null, tb = B ? await B.type() : null;
        if (ta === 'tree' || tb === 'tree') {
          if (A && B && (await A.oid()) === (await B.oid())) return null; // subárvore igual
          return true;
        }
        const oa = A ? await A.oid() : null, ob = B ? await B.oid() : null;
        if (oa === ob) return null;
        out.push({ path: fp, kind: !oa ? 'add' : !ob ? 'del' : 'mod', a: oa, b: ob });
        return true;
      },
    });
    return out;
  }

  async readBlobOid(oid: string | null): Promise<Uint8Array | null> {
    if (!oid) return null;
    try { return (await git.readBlob({ ...this.base, oid })).blob; } catch { return null; }
  }

  /* ------------------------------------------------------------- branches */

  async currentBranch(): Promise<string | null> {
    return (await git.currentBranch({ ...this.base, fullname: false }).catch(() => null)) ?? null;
  }
  listBranches() { return git.listBranches({ ...this.base }); }
  async listRemoteBranches(remote = 'origin'): Promise<string[]> {
    try { return (await git.listBranches({ ...this.base, remote })).filter((b) => b !== 'HEAD'); } catch { return []; }
  }
  async createBranch(name: string, checkout = true) { await git.branch({ ...this.base, ref: name, checkout }); }
  async checkout(ref: string, opts: { force?: boolean; remote?: string } = {}) {
    await git.checkout({ ...this.base, ref, force: opts.force, remote: opts.remote });
  }
  async deleteBranch(name: string) { await git.deleteBranch({ ...this.base, ref: name }); }

  /**
   * Mescla `theirs` no branch atual. Conflitos ficam marcados no working tree
   * e o estado é salvo para "Concluir mesclagem" criar o commit com 2 pais.
   */
  async merge(theirs: string, author: Author, theirsName = theirs): Promise<{ result: 'up-to-date' | 'fast-forward' | 'merged' | 'conflict'; conflicts?: string[] }> {
    await this.ensureIdentity(author);
    const ours = (await this.currentBranch()) ?? 'HEAD';
    const theirsOid = await git.resolveRef({ ...this.base, ref: theirs });
    const message = `Merge ${theirsName} into ${ours}`;
    try {
      const r = await git.merge({ ...this.base, ours, theirs, author, message, abortOnConflict: false });
      if (r.alreadyMerged) return { result: 'up-to-date' };
      await git.checkout({ ...this.base, ref: ours, force: true });
      return { result: r.fastForward ? 'fast-forward' : 'merged' };
    } catch (e: any) {
      if (e?.code === 'MergeConflictError' || e?.name === 'MergeConflictError') {
        await this.setMergeState({ theirs: theirsOid, theirsName, message });
        const conflicts: string[] = e.data?.filepaths ?? e.data?.bothModified ?? [];
        return { result: 'conflict', conflicts };
      }
      throw e;
    }
  }

  async mergeState(): Promise<MergeState | null> {
    try { return JSON.parse(await this.vfs.readText(this.gitPath(MERGE_STATE))); } catch { return null; }
  }
  private async setMergeState(s: MergeState) { await this.vfs.write(this.gitPath(MERGE_STATE), JSON.stringify(s), { silent: true }); }
  private async clearMergeState() { try { await this.vfs.p.unlink(this.gitPath(MERGE_STATE)); } catch { /* ok */ } }

  async abortMerge(): Promise<void> {
    try { await git.abortMerge({ ...this.base }); }
    catch { const b = await this.currentBranch(); if (b) await git.checkout({ ...this.base, ref: b, force: true }); }
    await this.clearMergeState();
  }

  /* ---------------------------------------------------------------- stash */

  async stashList(): Promise<string[]> {
    try { return ((await git.stash({ ...this.base, op: 'list' })) as unknown as string[]) ?? []; } catch { return []; }
  }
  async stash(op: 'push' | 'pop' | 'apply' | 'drop', message?: string, refIdx = 0) {
    return git.stash({ ...this.base, op, message, refIdx } as any);
  }

  /* -------------------------------------------------------------- remotes */

  listRemotes() { return git.listRemotes({ ...this.base }); }
  async setRemote(name: string, url: string) { await git.addRemote({ ...this.base, remote: name, url: await stripUrlCredentials(url), force: true }); }
  async remoteUrl(name = 'origin'): Promise<string | null> {
    return (await this.listRemotes()).find((r) => r.remote === name)?.url ?? null;
  }

  private async remoteBase(url: string, o: RemoteOpts) {
    const host = hostOf(url);
    const store = await secrets();
    return {
      http,
      corsProxy: o.corsProxy || undefined,
      onProgress: o.onProgress ? (p: { phase: string; loaded: number; total?: number }) => o.onProgress!(p.phase, p.loaded, p.total) : undefined,
      onMessage: o.onMessage,
      onAuth: async () => {
        let token = await store.get(tokenKey(host));
        if (!token && o.askToken) { token = await o.askToken(host); if (token) await store.set(tokenKey(host), token); }
        // GitHub aceita o token como usuário; nunca registre esse valor em logs
        return token ? { username: token, password: 'x-oauth-basic' } : { cancel: true };
      },
      onAuthFailure: async () => {
        await store.delete(tokenKey(host));
        return { cancel: true };
      },
    };
  }

  async fetch(o: RemoteOpts = {}, remote = 'origin') {
    const url = await this.remoteUrl(remote);
    if (!url) throw new Error(`Remoto "${remote}" não configurado`);
    return git.fetch({ ...this.base, ...(await this.remoteBase(url, o)), remote, tags: false, prune: true } as any);
  }

  async pull(author: Author, o: RemoteOpts = {}, remote = 'origin') {
    const branch = await this.currentBranch();
    if (!branch) throw new Error('HEAD destacado: troque para um branch antes de puxar');
    await this.fetch(o, remote);
    const remoteRef = `${remote}/${branch}`;
    try { await git.resolveRef({ ...this.base, ref: `refs/remotes/${remoteRef}` }); }
    catch { return { result: 'no-remote-branch' as const }; }
    return this.merge(`refs/remotes/${remoteRef}`, author, remoteRef);
  }

  async push(o: RemoteOpts = {}, remote = 'origin', force = false) {
    const url = await this.remoteUrl(remote);
    if (!url) throw new Error(`Remoto "${remote}" não configurado`);
    const branch = await this.currentBranch();
    if (!branch) throw new Error('HEAD destacado: nada para enviar');
    const r = await git.push({ ...this.base, ...(await this.remoteBase(url, o)), remote, ref: branch, force } as any);
    if (!r.ok) throw new Error(r.error ?? 'push recusado pelo servidor');
    return r;
  }

  static async clone(vfs: VFS, dir: string, url: string, o: RemoteOpts & { depth?: number; ref?: string } = {}) {
    const repo = new GitRepo(vfs, dir);
    url = await stripUrlCredentials(url);
    await vfs.mkdirp(dir);
    await git.clone({ fs: vfs.lfs, dir, url, singleBranch: true, depth: o.depth, ref: o.ref, ...(await repo.remoteBase(url, o)) } as any);
    return repo;
  }
}

/** mensagens amigáveis para erros comuns */
export function explainGitError(e: any): string {
  const code = e?.code ?? e?.name;
  const msg = String(e?.message ?? e);
  if (code === 'HttpError' || /HTTP Error/i.test(msg)) {
    const status = e?.data?.statusCode;
    if (status === 401 || status === 403) return 'Acesso negado pelo servidor: confira o token pessoal (escopo "repo" / Contents: read & write).';
    if (status === 404) return 'Repositório não encontrado (URL errada ou privado sem token).';
    return `Erro HTTP ${status ?? ''}: ${e?.data?.statusMessage ?? msg}`;
  }
  if (/Failed to fetch|NetworkError|Load failed|TypeError: fetch/i.test(msg)) return 'Falha de rede. No modo web é preciso um proxy CORS (Configurações → Git: proxy CORS) e conexão com a internet.';
  if (code === 'UserCanceledError') return 'Operação cancelada: nenhum token informado.';
  if (code === 'CheckoutConflictError') return 'Alterações locais seriam sobrescritas. Faça commit ou stash antes.';
  if (code === 'PushRejectedError') return 'Envio recusado: o remoto tem commits que você não tem. Faça "Puxar" primeiro.';
  if (code === 'NotFoundError') return `Não encontrado: ${msg}`;
  if (code === 'AlreadyExistsError') return `Já existe: ${msg}`;
  if (code === 'FastForwardError') return 'Não foi possível avançar rápido; é preciso mesclar.';
  return msg;
}
