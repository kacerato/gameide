import { emptyState } from '../../ui/empty';
import type { Disposable, ExtensionContext } from '../../core/types';
import { debounce, fill, h, icon } from '../../ui/dom';
import { conflictResolver } from './conflicts';
import { diffStats, diffLines, isBinary, renderDiff } from './diff';
import { explainGitError, GitRepo, hostOf, tokenKey, type Author, type RemoteOpts, type StatusEntry } from './repo';
import { maskSecret, secrets, WEB_SECRET_WARNING } from './secrets';
import { defaultGitignore } from './templates';

type Tab = 'changes' | 'history' | 'branches';

const STATE_LABEL: Record<string, [string, string]> = {
  untracked: ['U', 'Novo (não rastreado)'], added: ['A', 'Adicionado'], modified: ['M', 'Modificado'],
  deleted: ['D', 'Excluído'], conflict: ['!', 'Conflito'], unchanged: [' ', ''],
};

/** Monta o painel Git. Um GitRepo por projeto aberto. */
export function mountGitPanel(el: HTMLElement, ctx: ExtensionContext): Disposable & { refresh(): void } {
  el.classList.add('git-panel');
  let tab: Tab = 'changes';
  let busy = false;
  let repo: GitRepo | null = null;
  let message = '';
  const header = h('div', { class: 'git-head' });
  const tabs = h('div', { class: 'git-tabs' });
  const body = h('div', { class: 'git-body scroll' });
  el.append(header, tabs, body);

  const author = async (): Promise<Author | null> => {
    let name = ctx.settings.get<string>('git.authorName', '');
    let email = ctx.settings.get<string>('git.authorEmail', '');
    if (!name) {
      name = (await ctx.notify.prompt('Seu nome para os commits (Configurações → Git):', '')) ?? '';
      if (!name) return null;
      ctx.settings.set('git.authorName', name);
    }
    if (!email) {
      email = (await ctx.notify.prompt('Seu e-mail para os commits:', '')) ?? '';
      if (email) ctx.settings.set('git.authorEmail', email);
    }
    return { name, email: email || `${name.replace(/\s+/g, '.').toLowerCase()}@users.noreply.github.com` };
  };

  const remoteOpts = (label: string): RemoteOpts & { done(msg?: string): void } => {
    const p = ctx.notify.progress(label);
    return {
      corsProxy: ctx.settings.get<string>('git.corsProxy', ''),
      onProgress: (phase, loaded, total) => p.update(total ? loaded / total : 0, `${label}: ${phase}`),
      askToken: (host) => askToken(ctx, host),
      done: (m) => p.done(m),
    };
  };

  /** recarrega editores abertos e o explorador depois que o git mexeu nos arquivos */
  const touchWorkspace = async () => {
    const root = ctx.project.root;
    if (!root) return;
    for (const f of ctx.workbench.openFiles()) {
      const abs = `${root}/${f}`;
      ctx.events.emit('fs:changed', { path: abs, kind: (await ctx.fs.exists(abs)) ? 'write' : 'delete' });
    }
    ctx.events.emit('fs:changed', { path: `${root}/.git`, kind: 'mkdir' });
    if (await ctx.fs.exists(`${root}/gameide.json`)) ctx.events.emit('fs:changed', { path: `${root}/gameide.json`, kind: 'write' });
  };

  const run = async (label: string, fn: () => Promise<unknown>, opts: { touch?: boolean } = {}) => {
    if (busy) return;
    busy = true;
    el.classList.add('busy');
    try { await fn(); } catch (e: any) { console.error(`[git] ${label}:`, e?.code ?? '', e?.data?.statusCode ?? '', e?.message ?? ''); ctx.notify.error(`${label}: ${explainGitError(e)}`); }
    finally {
      busy = false;
      el.classList.remove('busy');
      if (opts.touch) await touchWorkspace();
      void refresh();
    }
  };

  /* ------------------------------------------------------------ header */

  const renderHeader = async () => {
    if (!repo) { fill(header); return; }
    const branch = await repo.currentBranch();
    const remote = await repo.remoteUrl();
    fill(header,
      h('button', { class: 'btn small git-branch', onclick: () => { tab = 'branches'; void refresh(); } }, icon('branch'), ' ', branch ?? '(HEAD destacado)'),
      h('span', { class: 'spacer' }),
      remote && h('button', { class: 'tb-btn', title: 'Buscar (fetch)', onclick: () => doFetch() }, icon('restart')),
      remote && h('button', { class: 'tb-btn', title: 'Puxar (pull)', onclick: () => doPull() }, icon('download')),
      remote && h('button', { class: 'tb-btn', title: 'Enviar (push)', onclick: () => doPush() }, icon('upload')),
      h('button', { class: 'tb-btn', title: 'Mais ações', onclick: () => moreMenu() }, icon('more')),
    );
  };

  const renderTabs = () => {
    const t = (id: Tab, label: string) => h('button', { class: 'git-tab' + (tab === id ? ' on' : ''), onclick: () => { tab = id; void refresh(); } }, label);
    fill(tabs, t('changes', 'Mudanças'), t('history', 'Histórico'), t('branches', 'Branches'));
  };

  /* ------------------------------------------------------------- views */

  const refresh = async () => {
    const root = ctx.project.root;
    if (!root) { repo = null; fill(header); fill(tabs); fill(body, h('p', { class: 'muted pad' }, 'Abra um projeto para usar o Git.')); return; }
    if (!repo || repo.dir !== root) repo = new GitRepo(ctx.fs, root);
    if (!(await repo.isRepo())) { fill(header); fill(tabs); renderInit(); return; }
    await renderHeader();
    renderTabs();
    try {
      if (tab === 'changes') await renderChanges();
      else if (tab === 'history') await renderHistory();
      else await renderBranches();
    } catch (e) { fill(body, h('p', { class: 'err pad' }, explainGitError(e))); }
  };

  const renderInit = () => {
    fill(body, emptyState('git', 'Comece o histórico do projeto', 'Crie um repositório local para comparar versões e recuperar mudanças.', 'Inicializar repositório', () => run('Inicializar', async () => {
        await repo!.init();
        const gi = `${repo!.dir}/.gitignore`;
        if (!(await ctx.fs.exists(gi))) await ctx.fs.write(gi, defaultGitignore(ctx.project.manifest?.framework));
        ctx.notify.info('Repositório criado (branch main) com .gitignore padrão');
      }, { touch: true })), h('button', { class:'btn ghost empty-secondary', onclick: () => ctx.workbench.runCommand('git.clone') }, 'Clonar Git'));
  };

  const renderChanges = async () => {
    const r = repo!;
    const st = await r.status();
    const merge = await r.mergeState();
    const staged = st.filter((e) => e.staged && e.state !== 'conflict');
    const unstaged = st.filter((e) => e.unstaged || e.state === 'conflict');
    const conflicts = st.filter((e) => e.state === 'conflict');
    const msg = h('textarea', { class: 'input git-msg', rows: 2, placeholder: merge ? merge.message : 'Mensagem do commit', value: message,
      oninput: (e: Event) => { message = (e.target as HTMLTextAreaElement).value; } }) as HTMLTextAreaElement;
    const commit = () => run('Commit', async () => {
      const m = msg.value.trim() || merge?.message || '';
      if (!m) { ctx.notify.warn('Escreva uma mensagem para o commit'); return; }
      if (conflicts.length) { ctx.notify.warn('Resolva os conflitos antes de concluir'); return; }
      const a = await author(); if (!a) return;
      await ctx.workbench.saveAll().catch(() => {});
      if (!staged.length && !merge) {
        if (!unstaged.length) { ctx.notify.info('Nada para commitar'); return; }
        if (!(await ctx.notify.confirm(`Nenhum arquivo preparado. Preparar todos (${unstaged.length}) e commitar?`, 'Commitar tudo'))) return;
        await r.stageAll(unstaged);
      }
      const oid = await r.commit(m, a);
      message = '';
      ctx.notify.info(`Commit ${oid.slice(0, 7)} criado`);
    });
    const list = (title: string, items: StatusEntry[], isStaged: boolean) => items.length ? h('div', { class: 'git-group' },
      h('div', { class: 'git-group-head' }, h('b', null, `${title} (${items.length})`),
        h('button', { class: 'btn small', onclick: () => run(isStaged ? 'Remover da preparação' : 'Preparar', () => isStaged ? r.unstageAll(items) : r.stageAll(items.filter((e) => e.state !== 'conflict'))) },
          isStaged ? [icon('minus'), ' Todos'] : [icon('plus'), ' Todos'])),
      ...items.map((e) => fileRow(e, isStaged))) : null;
    fill(body,
      merge && h('div', { class: 'card git-merge' },
        h('b', null, `Mesclagem em andamento: ${merge.theirsName}`),
        h('p', null, conflicts.length ? `${conflicts.length} arquivo(s) com conflito. Toque para resolver.` : 'Conflitos resolvidos. Faça o commit para concluir.'),
        h('div', { class: 'row gap' },
          h('button', { class: 'btn small', onclick: async () => { if (await ctx.notify.confirm('Abortar a mesclagem e descartar as resoluções?', 'Abortar')) void run('Abortar mesclagem', () => r.abortMerge(), { touch: true }); } }, 'Abortar'))),
      h('div', { class: 'git-commit' }, msg,
        h('button', { class: 'btn primary', onclick: commit }, merge ? [icon('merge'), ' Concluir mesclagem'] : [icon('commit'), ` Commit${staged.length ? ` (${staged.length})` : ''}`])),
      list('Preparados', staged, true),
      list(conflicts.length ? 'Alterações e conflitos' : 'Alterações', unstaged, false),
      !staged.length && !unstaged.length && h('p', { class: 'muted pad' }, 'Nenhuma alteração. Tudo commitado.'),
    );
  };

  const fileRow = (e: StatusEntry, isStaged: boolean) => {
    const [badge, label] = STATE_LABEL[e.state];
    const action = isStaged
      ? h('button', { class: 'tb-btn', title: 'Remover da preparação', onclick: (ev: Event) => { ev.stopPropagation(); void run('Remover da preparação', () => repo!.unstage(e.path)); } }, icon('minus'))
      : e.state === 'conflict' ? null
        : h('button', { class: 'tb-btn', title: 'Preparar', onclick: (ev: Event) => { ev.stopPropagation(); void run('Preparar', () => repo!.stage(e.path)); } }, icon('plus'));
    const slash = e.path.lastIndexOf('/');
    return h('div', { class: 'git-file', onclick: () => e.state === 'conflict' ? openConflict(e) : openDiff(e, isStaged) },
      h('span', { class: `git-badge ${e.state}`, title: label }, badge),
      h('span', { class: 'git-path' }, h('b', null, e.path.slice(slash + 1)), slash > 0 && h('small', null, ' ', e.path.slice(0, slash))),
      action);
  };

  const diffMode = () => ctx.settings.get<'unified' | 'split'>('git.diffView', innerWidth >= 700 ? 'split' : 'unified');

  const openDiff = (e: StatusEntry, isStaged: boolean) => {
    ctx.workbench.sheet(e.path, (el2, close) => {
      const content = h('div', { class: 'gd-host' });
      const draw = async () => {
        const [a, b] = await repo!.diffSides(e, isStaged);
        const stats = !isBinary(a) && !isBinary(b) ? diffStats(diffLines(a ? new TextDecoder().decode(a) : '', b ? new TextDecoder().decode(b) : '')) : null;
        fill(content,
          h('div', { class: 'row gap git-diff-bar' },
            h('span', { class: 'muted' }, isStaged ? 'HEAD → preparado' : 'preparado → working tree', stats ? `, +${stats.add} -${stats.del}` : ''),
            h('span', { class: 'spacer' }),
            h('button', { class: 'btn small', onclick: () => { ctx.settings.set('git.diffView', diffMode() === 'split' ? 'unified' : 'split'); void draw(); } },
              diffMode() === 'split' ? [icon('menu'), ' Unificado'] : [icon('columns'), ' Lado a lado'])),
          renderDiff(e.path, a, b, diffMode()),
          h('div', { class: 'row gap git-diff-actions' },
            e.state !== 'deleted' && h('button', { class: 'btn', onclick: () => { close(); void ctx.workbench.openFile(e.path); } }, icon('file'), ' Abrir arquivo'),
            isStaged
              ? h('button', { class: 'btn', onclick: () => { close(); void run('Remover da preparação', () => repo!.unstage(e.path)); } }, icon('minus'), ' Remover da preparação')
              : h('button', { class: 'btn primary', onclick: () => { close(); void run('Preparar', () => repo!.stage(e.path)); } }, icon('plus'), ' Preparar'),
            !isStaged && h('button', { class: 'btn', onclick: async () => {
              const what = e.state === 'untracked' ? `Excluir o arquivo novo ${e.path}?` : `Descartar as alterações em ${e.path}? Não pode ser desfeito.`;
              if (await ctx.notify.confirm(what, 'Descartar')) { close(); void run('Descartar', () => repo!.discard(e), { touch: true }); }
            } }, icon('undo'), ' Descartar')));
      };
      el2.append(content);
      void draw();
    });
  };

  const openConflict = (e: StatusEntry) => {
    ctx.workbench.sheet(`Conflito: ${e.path}`, async (el2, close) => {
      const text = await ctx.fs.readText(`${repo!.dir}/${e.path}`);
      el2.append(conflictResolver(text, (out) => {
        close();
        void run('Resolver conflito', async () => {
          await ctx.fs.write(`${repo!.dir}/${e.path}`, out);
          await repo!.stage(e.path);
          ctx.notify.info(`${e.path} resolvido`);
        });
      }, () => { close(); void ctx.workbench.openFile(e.path); }));
    });
  };

  const renderHistory = async () => {
    const commits = await repo!.log(100);
    if (!commits.length) { fill(body, h('p', { class: 'muted pad' }, 'Nenhum commit ainda.')); return; }
    fill(body, h('div', { class: 'git-log' }, ...commits.map((c) => {
      const d = new Date(c.commit.author.timestamp * 1000);
      const [title, ...rest] = c.commit.message.trim().split('\n');
      return h('div', { class: 'git-commit-row', onclick: () => openCommit(c.oid, c.commit.message) },
        h('span', { class: 'git-dot' + (c.commit.parent.length > 1 ? ' merge' : '') }),
        h('div', { class: 'git-commit-info' },
          h('b', null, title), rest.join('').trim() && h('small', { class: 'muted' }, ' …'),
          h('small', null, h('span', { class: 'git-hash' }, c.oid.slice(0, 7)), ` • ${c.commit.author.name} • ${d.toLocaleString()}`)));
    })));
  };

  const openCommit = (oid: string, msg: string) => {
    ctx.workbench.sheet(`Commit ${oid.slice(0, 7)}`, async (el2) => {
      el2.append(h('pre', { class: 'git-msg-full' }, msg.trim()));
      const files = await repo!.commitChanges(oid);
      const host = h('div');
      el2.append(h('div', { class: 'git-group' }, ...files.map((f) => h('div', { class: 'git-file', onclick: async () => {
        fill(host, h('h4', null, f.path), renderDiff(f.path, await repo!.readBlobOid(f.a), await repo!.readBlobOid(f.b), diffMode()));
        host.scrollIntoView({ behavior: 'smooth' });
      } }, h('span', { class: `git-badge ${f.kind === 'add' ? 'added' : f.kind === 'del' ? 'deleted' : 'modified'}` }, f.kind === 'add' ? 'A' : f.kind === 'del' ? 'D' : 'M'),
        h('span', { class: 'git-path' }, f.path)))), host);
      if (!files.length) el2.append(h('p', { class: 'muted' }, 'Sem alterações de arquivos.'));
    });
  };

  const renderBranches = async () => {
    const r = repo!;
    const cur = await r.currentBranch();
    const local = await r.listBranches();
    const remote = (await r.listRemoteBranches()).filter((b) => !local.includes(b));
    const stashes = await r.stashList();
    fill(body,
      h('div', { class: 'row gap pad' },
        h('button', { class: 'btn primary', onclick: async () => {
          const name = (await ctx.notify.prompt('Nome do novo branch (criado a partir do atual):', ''))?.trim();
          if (name) void run('Criar branch', async () => { await r.createBranch(name.replace(/\s+/g, '-'), true); ctx.notify.info(`Agora em ${name}`); }, { touch: true });
        } }, icon('plus'), ' Novo branch')),
      h('div', { class: 'git-group' }, h('div', { class: 'git-group-head' }, h('b', null, 'Locais')),
        ...local.map((b) => h('div', { class: 'git-file' + (b === cur ? ' current' : ''), onclick: () => branchMenu(b, b === cur) },
          h('span', { class: 'git-badge' + (b === cur ? ' on' : '') }, icon(b === cur ? 'check' : 'branch')), h('span', { class: 'git-path' }, b), b === cur && h('small', { class: 'muted' }, 'atual')))),
      remote.length ? h('div', { class: 'git-group' }, h('div', { class: 'git-group-head' }, h('b', null, 'Remotos (origin)')),
        ...remote.map((b) => h('div', { class: 'git-file', onclick: () => run('Trocar de branch', async () => {
          if (!(await r.isClean())) { ctx.notify.warn('Faça commit ou stash das alterações antes de trocar de branch'); return; }
          await r.checkout(b, { remote: 'origin' }); ctx.notify.info(`Branch ${b} criado a partir de origin/${b}`);
        }, { touch: true }) }, h('span', { class: 'git-badge' }, icon('cloud')), h('span', { class: 'git-path' }, `origin/${b}`)))) : null,
      h('div', { class: 'git-group' }, h('div', { class: 'git-group-head' }, h('b', null, `Stash (${stashes.length})`),
        h('button', { class: 'btn small', onclick: () => doStash() }, icon('stash'), ' Guardar alterações')),
        ...stashes.map((s, i) => h('div', { class: 'git-file', onclick: () => stashMenu(i, s) }, h('span', { class: 'git-badge' }, icon('stash')), h('span', { class: 'git-path' }, s)))),
    );
  };

  const branchMenu = async (b: string, isCurrent: boolean) => {
    const r = repo!;
    const choice = await ctx.notify.pick(b, [
      !isCurrent && { label: 'Trocar para este branch', value: 'checkout' },
      !isCurrent && { label: `Mesclar em ${(await r.currentBranch()) ?? 'HEAD'}`, value: 'merge' },
      !isCurrent && { label: 'Excluir branch', value: 'delete' },
      isCurrent && { label: 'Este é o branch atual', value: 'none' },
    ].filter(Boolean) as { label: string; value: string }[]);
    if (choice === 'checkout') void run('Trocar de branch', async () => {
      if (!(await r.isClean())) { ctx.notify.warn('Faça commit ou stash das alterações antes de trocar de branch'); return; }
      await r.checkout(b); ctx.notify.info(`Agora em ${b}`);
    }, { touch: true });
    if (choice === 'merge') void doMerge(b);
    if (choice === 'delete' && await ctx.notify.confirm(`Excluir o branch ${b}? Commits que só existem nele podem se perder.`, 'Excluir')) void run('Excluir branch', () => r.deleteBranch(b));
  };

  const doMerge = (ref: string, name = ref) => run('Mesclar', async () => {
    const r = repo!;
    if (!(await r.isClean())) { ctx.notify.warn('Faça commit ou stash das alterações antes de mesclar'); return; }
    const a = await author(); if (!a) return;
    const res = await r.merge(ref, a, name);
    if (res.result === 'conflict') { tab = 'changes'; ctx.notify.warn(`Conflitos na mesclagem de ${name}. Resolva e conclua na aba Mudanças.`); }
    else ctx.notify.info(({ 'up-to-date': 'Já atualizado', 'fast-forward': `Avançado até ${name}`, merged: `${name} mesclado` })[res.result]);
  }, { touch: true });

  const doStash = () => run('Stash', async () => {
    const r = repo!;
    if (await r.isClean(true)) { ctx.notify.info('Nada para guardar (arquivos não rastreados não entram no stash)'); return; }
    const a = await author(); if (!a) return;
    await r.ensureIdentity(a);
    const m = await ctx.notify.prompt('Descrição (opcional):', '');
    if (m === null) return;
    await r.stash('push', m || undefined);
    ctx.notify.info('Alterações guardadas no stash');
  }, { touch: true });

  const stashMenu = async (i: number, label: string) => {
    const c = await ctx.notify.pick(label, [
      { label: 'Aplicar e remover (pop)', value: 'pop' as const }, { label: 'Aplicar (manter no stash)', value: 'apply' as const }, { label: 'Descartar', value: 'drop' as const },
    ]);
    if (!c) return;
    if (c === 'drop' && !(await ctx.notify.confirm('Descartar este stash? Não pode ser desfeito.', 'Descartar'))) return;
    void run('Stash', async () => { await repo!.stash(c, undefined, i); }, { touch: c !== 'drop' });
  };

  /* ------------------------------------------------------------ remote */

  const doFetch = () => run('Buscar', async () => {
    const o = remoteOpts('Buscando');
    try { await repo!.fetch(o); o.done('Remoto atualizado'); } catch (e) { o.done(); throw e; }
  });

  const doPull = () => run('Puxar', async () => {
    const r = repo!;
    if (!(await r.isClean())) { ctx.notify.warn('Faça commit ou stash das alterações antes de puxar'); return; }
    const a = await author(); if (!a) return;
    const o = remoteOpts('Puxando');
    try {
      const res = await r.pull(a, o);
      o.done();
      if (res.result === 'conflict') { tab = 'changes'; ctx.notify.warn('O pull gerou conflitos. Resolva na aba Mudanças e conclua a mesclagem.'); }
      else if (res.result === 'no-remote-branch') ctx.notify.info('O branch ainda não existe no remoto. Use "Enviar".');
      else ctx.notify.info(({ 'up-to-date': 'Já atualizado', 'fast-forward': 'Atualizado (avanço rápido)', merged: 'Remoto mesclado' })[res.result]);
    } catch (e) { o.done(); throw e; }
  }, { touch: true });

  const doPush = (force = false) => run('Enviar', async () => {
    const o = remoteOpts('Enviando');
    try { await repo!.push(o, 'origin', force); o.done('Enviado'); } catch (e) { o.done(); throw e; }
  });

  const moreMenu = async () => {
    const r = repo!;
    const remote = await r.remoteUrl();
    const c = await ctx.notify.pick('Git', [
      { label: remote ? 'Alterar remoto (origin)' : 'Configurar remoto (origin)', detail: remote ?? 'nenhum', value: 'remote' },
      { label: 'Token do GitHub…', detail: 'guardado no cofre de segredos', value: 'token' },
      { label: 'Guardar alterações (stash)', value: 'stash' },
      remote ? { label: 'Enviar forçado (force push)', detail: 'sobrescreve o remoto', value: 'force' } : null,
      { label: 'Criar/recriar .gitignore padrão', value: 'gitignore' },
      { label: 'Proxy CORS…', detail: ctx.settings.get<string>('git.corsProxy', '') || 'nenhum', value: 'proxy' },
    ].filter(Boolean) as { label: string; detail?: string; value: string }[]);
    if (c === 'remote') {
      const url = (await ctx.notify.prompt('URL https do remoto origin:', remote ?? 'https://github.com/'))?.trim();
      if (url) void run('Remoto', async () => { await r.setRemote('origin', url); ctx.notify.info('Remoto configurado'); });
    }
    if (c === 'token') await manageToken(ctx, hostOf(remote ?? 'https://github.com'));
    if (c === 'stash') void doStash();
    if (c === 'force' && await ctx.notify.confirm('Force push sobrescreve o histórico do remoto. Continuar?', 'Forçar')) void doPush(true);
    if (c === 'gitignore') {
      const p = `${r.dir}/.gitignore`;
      if (await ctx.fs.exists(p) && !(await ctx.notify.confirm('Substituir o .gitignore existente?', 'Substituir'))) return;
      await ctx.fs.write(p, defaultGitignore(ctx.project.manifest?.framework));
      void refresh();
    }
    if (c === 'proxy') {
      const v = await ctx.notify.prompt('Proxy CORS (vazio = sem proxy; necessário no navegador para GitHub):', ctx.settings.get<string>('git.corsProxy', ''));
      if (v !== null) ctx.settings.set('git.corsProxy', v.trim());
    }
  };

  /* ------------------------------------------------------------ wiring */

  const refreshSoon = debounce(() => { if (!el.hidden && !busy) void refresh(); }, 600);
  const subs = [
    ctx.events.on('fs:changed', refreshSoon),
    ctx.events.on('editor:saved', refreshSoon),
    ctx.events.on('project:opened', () => { repo = null; message = ''; void refresh(); }),
    ctx.events.on('project:closed', () => { repo = null; void refresh(); }),
  ];
  void refresh();
  return { dispose: () => subs.forEach((s) => s.dispose()), refresh: () => void refresh() };
}

/* ---------------------------------------------------------------- tokens */

export async function askToken(ctx: ExtensionContext, host: string): Promise<string | null> {
  const store = await secrets();
  const warn = store.secure ? '' : '\n\nAtenção: ' + WEB_SECRET_WARNING;
  const ok = await ctx.notify.confirm(`${host} pediu autenticação. Informe um token de acesso pessoal (GitHub → Settings → Developer settings → Fine-grained tokens, permissão "Contents").${warn}`, 'Informar token');
  if (!ok) return null;
  const t = (await ctx.notify.prompt(`Token para ${host}:`, ''))?.trim();
  return t || null;
}

export async function manageToken(ctx: ExtensionContext, host: string): Promise<void> {
  const store = await secrets();
  const cur = await store.get(tokenKey(host));
  const c = await ctx.notify.pick(`Token para ${host}`, [
    { label: cur ? 'Substituir token' : 'Definir token', detail: cur ? `atual: ${maskSecret(cur)}` : 'nenhum salvo', value: 'set' },
    cur ? { label: 'Remover token', value: 'del' } : null,
    { label: store.secure ? 'Guardado no cofre do sistema' : 'Sobre o armazenamento no modo web', detail: store.secure ? undefined : 'IndexedDB local', value: 'info' },
  ].filter(Boolean) as { label: string; detail?: string; value: string }[]);
  if (c === 'set') {
    const t = await askToken(ctx, host);
    if (t) { await store.set(tokenKey(host), t); ctx.notify.info(`Token salvo (${maskSecret(t)})`); }
  }
  if (c === 'del') { await store.delete(tokenKey(host)); ctx.notify.info('Token removido'); }
  if (c === 'info') ctx.notify.warn(store.secure ? 'O token fica no keychain/stronghold do sistema.' : WEB_SECRET_WARNING);
}
