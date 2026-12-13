import { loadExternalExtension } from '../../core/loader';
import type { Disposable, ExtensionContext, FileTemplate } from '../../core/types';
import { debounce, fill, h, icon } from '../../ui/dom';
import { hasPixelIcon } from '../../ui/pixel-icons';
import { appliesTo, fetchChecked, loadIndex, SAMPLE_INDEX, TYPE_ICON, TYPE_LABEL, type CatalogEntry, type CatalogIndex, type EntryType } from './catalog';
import { installEntry, installLua, installNuget, listDeps, nugetVersions, removeLua, removeNuget, removePlugin, restoreDeps, type DepRow } from './deps';

/* ------------------------------------------------- persistência local */

const STORE = 'gameide.marketplace.installed';
interface Installed {
  templates: { entry: CatalogEntry; deps: CatalogEntry[] }[];
  inline: { id: string; entryId: string; source: string }[];
}
function loadInstalled(): Installed {
  try { const v = JSON.parse(localStorage.getItem(STORE) || '{}'); return { templates: v.templates ?? [], inline: v.inline ?? [] }; }
  catch { return { templates: [], inline: [] }; }
}
function saveInstalled(i: Installed) { localStorage.setItem(STORE, JSON.stringify(i)); }

const templateDisposers = new Map<string, Disposable>();

/** registra um template do catálogo no registry (arquivos baixados só ao criar o projeto) */
export function registerCatalogTemplate(ctx: ExtensionContext, entry: CatalogEntry, deps: CatalogEntry[]): void {
  const t = entry.template;
  if (!t) return;
  templateDisposers.get(entry.id)?.dispose();
  const dependencies: Record<string, string> = {};
  for (const d of deps) if (d.library?.kind === 'lua') dependencies[d.name] = `${d.homepage ?? d.library.files[0].url}#${d.library.version ?? 'HEAD'}`;
  templateDisposers.set(entry.id, ctx.registerTemplate(t.framework, {
    id: `marketplace.${entry.id}`,
    name: entry.name,
    description: `${entry.description}${entry.author ? `, por ${entry.author}` : ''}`,
    icon: [t.icon, entry.icon].find((x) => x && hasPixelIcon(x)) ?? 'file',
    manifest: { ...(t.manifest ?? {}), dependencies } as any,
    files: async () => {
      const out: FileTemplate[] = [];
      for (const f of t.files) {
        if (f.content != null) out.push({ path: f.path, content: f.content });
        else if (f.url) out.push({ path: f.path, content: new Uint8Array(await (await fetchChecked(f.url)).arrayBuffer()) });
      }
      for (const d of deps) if (d.library?.kind === 'lua') {
        for (const f of d.library.files) out.push({ path: f.path, content: new Uint8Array(await (await fetchChecked(f.url)).arrayBuffer()) });
      }
      return out;
    },
  }));
}

async function loadInlineExtension(source: string) {
  const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
  return loadExternalExtension(url, false);
}

/** reativa o que foi instalado pela comunidade em sessões anteriores */
export function restoreInstalled(ctx: ExtensionContext): void {
  const inst = loadInstalled();
  for (const t of inst.templates) registerCatalogTemplate(ctx, t.entry, t.deps);
  for (const x of inst.inline) void loadInlineExtension(x.source).catch((e) => console.warn('[marketplace] extensão inline falhou', x.id, e));
}

function isExtensionInstalled(ctx: ExtensionContext, e: CatalogEntry) {
  const id = e.extension?.id;
  return !!id && (ctx.registry.tools.has(id) || ctx.registry.frameworks.has(id));
}

/* ----------------------------------------------------------------- UI */

type Filter = 'all' | EntryType;

export function mountMarketplace(el: HTMLElement, ctx: ExtensionContext): Disposable & { refresh(): void } {
  el.classList.add('mkt-panel');
  let view: 'browse' | 'deps' = 'browse';
  let filter: Filter = 'all';
  let query = '';
  let onlyFramework = true;
  let index: CatalogIndex | null = null;
  let error: string | null = null;
  let loading = false;
  let usingFallback = false;

  const top = h('div', { class: 'mkt-top' });
  const body = h('div', { class: 'mkt-body scroll' });
  el.append(top, body);

  const indexUrl = () => ctx.settings.get<string>('marketplace.indexUrl', '').trim();

  const load = async (fallback = false) => {
    loading = true; error = null; render();
    try {
      index = fallback ? SAMPLE_INDEX : await loadIndex(indexUrl());
      usingFallback = fallback && !!indexUrl();
    } catch (e: any) {
      error = e?.message ?? String(e);
      index = null;
    } finally { loading = false; render(); }
  };

  const renderTop = () => {
    const search = h('input', { class: 'input', type: 'search', placeholder: 'Buscar extensões, templates, bibliotecas…', value: query,
      oninput: debounce((e: Event) => { query = (e.target as HTMLInputElement).value; renderBody(); }, 150) }) as HTMLInputElement;
    const chip = (f: Filter, label: string, ico?: string) => h('button', { class: 'btn small mkt-chip' + (filter === f ? ' on' : ''), onclick: () => { filter = f; render(); } }, ico && icon(ico), ico ? ' ' : '', label);
    fill(top,
      h('div', { class: 'mkt-tabs' },
        h('button', { class: 'mkt-tab' + (view === 'browse' ? ' on' : ''), onclick: () => { view = 'browse'; render(); } }, 'Explorar'),
        h('button', { class: 'mkt-tab' + (view === 'deps' ? ' on' : ''), onclick: () => { view = 'deps'; render(); } }, 'Dependências do projeto')),
      view === 'browse' && h('div', { class: 'mkt-search' }, search),
      view === 'browse' && h('div', { class: 'mkt-chips' },
        chip('all', 'Tudo'), chip('extension', 'Extensões', 'puzzle'), chip('template', 'Templates', 'file'), chip('library', 'Bibliotecas', 'book'), chip('plugin', 'Plugins', 'plug'),
        ctx.project.manifest && h('label', { class: 'mkt-only' }, h('input', { type: 'checkbox', checked: onlyFramework, onchange: (e: Event) => { onlyFramework = (e.target as HTMLInputElement).checked; renderBody(); } }),
          ' só ', ctx.project.framework?.name ?? ctx.project.manifest.framework)),
    );
  };

  const sourceLine = () => h('div', { class: 'mkt-source muted' },
    h('span', null, 'Fonte: ', index ? index.name : indexUrl() || 'índice de exemplo', usingFallback ? ' (fallback offline)' : '', index?.updated ? `, ${index.updated}` : ''),
    h('span', { class: 'spacer' }),
    h('button', { class: 'tb-btn', title: 'Recarregar', onclick: () => load() }, icon('restart')),
    h('button', { class: 'tb-btn', title: 'Alterar índice', onclick: async () => {
      const v = await ctx.notify.prompt('URL do índice JSON (vazio = índice de exemplo embutido):', indexUrl());
      if (v !== null) { ctx.settings.set('marketplace.indexUrl', v.trim()); void load(); }
    } }, icon('gear')));

  const renderBody = () => {
    if (view === 'deps') { void renderDeps(); return; }
    if (loading) { fill(body, sourceLine(), h('p', { class: 'muted pad' }, 'Carregando índice…')); return; }
    if (error) {
      fill(body, sourceLine(), h('div', { class: 'card mkt-error' },
        h('b', null, 'Não foi possível carregar o índice da comunidade'),
        h('p', null, error),
        h('p', { class: 'muted' }, indexUrl()),
        h('div', { class: 'row gap' },
          h('button', { class: 'btn primary', onclick: () => load() }, 'Tentar de novo'),
          h('button', { class: 'btn', onclick: () => load(true) }, 'Usar índice de exemplo (offline)'))));
      return;
    }
    const fw = ctx.project.manifest?.framework ?? null;
    const q = query.trim().toLowerCase();
    const items = (index?.entries ?? []).filter((e) =>
      (filter === 'all' || e.type === filter)
      && (!onlyFramework || appliesTo(e, fw))
      && (!q || [e.name, e.description, e.author, ...(e.tags ?? [])].some((s) => s?.toLowerCase().includes(q))));
    fill(body, sourceLine(), items.length ? h('div', { class: 'mkt-list' }, ...items.map(card)) : h('p', { class: 'muted pad' }, 'Nada encontrado.'));
  };

  const installedDeps = () => ctx.project.manifest?.dependencies ?? {};

  const card = (e: CatalogEntry) => {
    const inst = loadInstalled();
    let state: 'install' | 'installed' | 'na' = 'install';
    let action: (() => Promise<void>) | null = null;
    let remove: (() => Promise<void>) | null = null;
    const fwOk = appliesTo(e, ctx.project.manifest?.framework ?? null);

    if (e.type === 'extension') {
      if (isExtensionInstalled(ctx, e)) {
        state = 'installed';
        remove = async () => {
          const id = e.extension!.id;
          saveInstalled({ ...inst, inline: inst.inline.filter((x) => x.id !== id) });
          const KEY = 'gameide.externalExtensions';
          const list = JSON.parse(localStorage.getItem(KEY) || '[]') as { id: string; url: string }[];
          localStorage.setItem(KEY, JSON.stringify(list.filter((x) => x.id !== id)));
          ctx.notify.info('Extensão removida. Reinicie o app para descarregá-la.');
        };
      } else action = async () => {
        const x = e.extension;
        if (!x) throw new Error('Entrada sem dados de extensão');
        const ok = await ctx.notify.confirm(`Instalar "${e.name}"${e.author ? ` de ${e.author}` : ''}? Extensões rodam com acesso total ao IDE e aos seus projetos. Instale apenas de fontes em que confia.`, 'Instalar');
        if (!ok) return;
        if (x.source) {
          const ext = await loadInlineExtension(x.source);
          saveInstalled({ ...inst, inline: [...inst.inline.filter((i) => i.id !== ext.id), { id: ext.id, entryId: e.id, source: x.source }] });
        } else if (x.url) await loadExternalExtension(x.url);
        else throw new Error('Entrada sem url nem source');
        ctx.notify.info(`${e.name} instalada`);
      };
    } else if (e.type === 'template') {
      if (inst.templates.some((t) => t.entry.id === e.id)) {
        state = 'installed';
        remove = async () => {
          templateDisposers.get(e.id)?.dispose(); templateDisposers.delete(e.id);
          saveInstalled({ ...inst, templates: inst.templates.filter((t) => t.entry.id !== e.id) });
          ctx.notify.info('Template removido');
        };
      } else action = async () => {
        if (!e.template || !ctx.registry.frameworks.has(e.template.framework)) throw new Error(`Framework "${e.template?.framework}" não está instalado`);
        const deps = (e.template.dependencies ?? []).map((id) => index?.entries.find((x) => x.id === id)).filter(Boolean) as CatalogEntry[];
        registerCatalogTemplate(ctx, e, deps);
        saveInstalled({ ...inst, templates: [...inst.templates.filter((t) => t.entry.id !== e.id), { entry: e, deps }] });
        ctx.notify.info(`Template "${e.name}" disponível em Novo projeto → ${ctx.registry.frameworks.get(e.template.framework)?.name}`);
      };
    } else {
      const key = e.type === 'plugin' ? e.plugin?.name : e.library?.kind === 'nuget' ? e.library.package : e.name;
      if (!ctx.project.isOpen) state = 'na';
      else if (key && key in installedDeps()) {
        state = 'installed';
        remove = async () => {
          const rows = await listDeps(ctx, index);
          const row = rows.find((r) => r.name === key);
          if (row) await removeDep(row);
        };
      } else if (fwOk) action = () => installEntry(ctx, e);
      else state = 'na';
    }

    const btn = state === 'installed'
      ? h('button', { class: 'btn small', onclick: () => run(`Remover ${e.name}`, remove!) }, icon('check'), ' Instalado, remover')
      : state === 'na'
        ? h('button', { class: 'btn small', disabled: true }, ctx.project.isOpen ? 'Outro framework' : 'Abra um projeto')
        : h('button', { class: 'btn small', onclick: () => run(`Instalar ${e.name}`, action!) }, icon('download'), ' Instalar');

    const usage = e.library?.usage ?? e.plugin?.usage;
    return h('div', { class: 'card mkt-card' },
      h('div', { class: 'mkt-card-head' },
        h('span', { class: 'mkt-ico' }, icon(e.icon && hasPixelIcon(e.icon) ? e.icon : TYPE_ICON[e.type])),
        h('div', { class: 'mkt-title' },
          h('b', null, e.name),
          h('small', { class: 'muted' }, TYPE_LABEL[e.type], e.author ? `, ${e.author}` : '', e.license ? `, ${e.license}` : '',
            e.library?.kind === 'nuget' ? `, NuGet ${e.library.version}` : '')),
        btn),
      h('p', null, e.description),
      h('div', { class: 'mkt-tags' },
        ...(e.frameworks ?? []).filter((f) => f !== '*').map((f) => h('span', { class: 'mkt-tag fw' }, ctx.registry.frameworks.get(f)?.name ?? f)),
        ...(e.tags ?? []).map((t) => h('span', { class: 'mkt-tag' }, t))),
      (usage || e.homepage) && h('details', null, h('summary', null, 'Detalhes'),
        usage && h('pre', { class: 'mkt-usage' }, usage),
        e.homepage && h('a', { href: e.homepage, target: '_blank', rel: 'noopener' }, e.homepage)),
    );
  };

  const removeDep = async (row: DepRow) => {
    if (!(await ctx.notify.confirm(`Remover ${row.name}${row.files.length ? ` e seus ${row.files.length} arquivo(s) em lib/` : ''}?`, 'Remover'))) return;
    if (row.kind === 'lua') await removeLua(ctx, row);
    else if (row.kind === 'nuget') await removeNuget(ctx, row.name);
    else await removePlugin(ctx, row.name);
    ctx.notify.info(`${row.name} removido`);
  };

  const renderDeps = async () => {
    if (!ctx.project.isOpen) { fill(body, h('p', { class: 'muted pad' }, 'Abra um projeto para gerenciar dependências.')); return; }
    const rows = await listDeps(ctx, index);
    const fw = ctx.project.manifest!.framework;
    const missing = rows.reduce((n, r) => n + r.missing.length, 0);
    fill(body, h('div', { class: 'pad' },
      h('div', { class: 'row gap' },
        h('button', { class: 'btn primary', onclick: () => addManual() }, icon('plus'), fw === 'monogame' ? ' Pacote NuGet' : ' Biblioteca Lua por URL'),
        h('button', { class: 'btn', onclick: () => { view = 'browse'; filter = 'library'; render(); } }, 'Procurar no catálogo'),
        missing > 0 && h('button', { class: 'btn', onclick: () => run('Restaurar', async () => { const n = await restoreDeps(ctx, index); ctx.notify.info(`${n} arquivo(s) restaurado(s)`); }) }, icon('download'), ` Restaurar ${missing} arquivo(s)`)),
      h('p', { class: 'muted' }, fw === 'monogame' ? 'Pacotes viram <PackageReference> no .csproj e são restaurados no build.' : 'Bibliotecas Lua são baixadas para lib/ e registradas em gameide.json → dependencies.'),
      rows.length ? h('div', null, ...rows.map((r) => h('div', { class: 'card mkt-dep' },
        h('div', { class: 'mkt-card-head' },
          h('span', { class: 'mkt-ico' }, icon(r.kind === 'nuget' ? 'box' : r.kind === 'plugin' ? 'plug' : 'book')),
          h('div', { class: 'mkt-title' }, h('b', null, r.name), h('small', { class: 'muted' }, r.kind === 'nuget' ? `NuGet ${r.value}` : r.kind === 'plugin' ? r.value.replace('solar2d-plugin:', 'publisher ') : r.value)),
          h('button', { class: 'btn small', onclick: () => run(`Remover ${r.name}`, () => removeDep(r)) }, 'Remover')),
        r.files.length > 0 && h('small', { class: r.missing.length ? 'err' : 'muted' }, r.missing.length ? `Faltando: ${r.missing.join(', ')}` : r.files.join(', ')),
        r.kind === 'nuget' && h('button', { class: 'btn small', onclick: () => run('Atualizar', async () => {
          const vs = (await nugetVersions(r.name)).reverse().slice(0, 30);
          const v = await ctx.notify.pick(`Versão de ${r.name}`, vs.map((x) => ({ label: x, detail: x === r.value ? 'atual' : undefined, value: x })));
          if (v) await installNuget(ctx, { package: r.name, version: v });
        }) }, 'Trocar versão')))) : h('p', { class: 'muted' }, 'Nenhuma dependência.')));
  };

  const addManual = async () => {
    if (ctx.project.manifest!.framework === 'monogame') {
      const pkg = (await ctx.notify.prompt('Nome do pacote NuGet:', ''))?.trim();
      if (!pkg) return;
      await run(`Adicionar ${pkg}`, async () => {
        let versions: string[] = [];
        try { versions = (await nugetVersions(pkg)).reverse(); } catch (e: any) {
          if (e?.status === 404) throw new Error(`Pacote ${pkg} não encontrado no nuget.org`);
        }
        const v = versions.length
          ? await ctx.notify.pick(`Versão de ${pkg}`, versions.slice(0, 30).map((x, i) => ({ label: x, detail: i === 0 ? 'mais recente' : undefined, value: x })))
          : await ctx.notify.prompt('Sem acesso ao nuget.org. Informe a versão:', '1.0.0');
        if (v) await installNuget(ctx, { package: pkg, version: v });
      });
      return;
    }
    const url = (await ctx.notify.prompt('URL de um arquivo .lua (raw.githubusercontent.com/…):', 'https://raw.githubusercontent.com/'))?.trim();
    if (!url) return;
    if (!/^https:\/\/.+\.lua$/i.test(url)) { ctx.notify.error('Informe uma URL https terminando em .lua'); return; }
    const name = (await ctx.notify.prompt('Nome (será salvo em lib/<nome>.lua):', url.split('/').pop()!.replace(/\.lua$/i, '')))?.trim();
    if (!name) return;
    await run(`Instalar ${name}`, () => installLua(ctx, name, url, [{ url, path: `lib/${name}.lua` }]));
  };

  let busy = false;
  const run = async (label: string, fn: () => Promise<void>) => {
    if (busy) return;
    busy = true; el.classList.add('busy');
    try { await fn(); } catch (e: any) { ctx.notify.error(`${label}: ${e?.message ?? e}`); }
    finally { busy = false; el.classList.remove('busy'); render(); }
  };

  const render = () => { renderTop(); renderBody(); };

  const subs = [
    ctx.events.on('project:opened', render),
    ctx.events.on('project:closed', render),
    ctx.events.on('project:manifest', () => { if (view === 'deps') render(); }),
    ctx.events.on('registry:changed', debounce(() => { if (!busy && !el.hidden) renderBody(); }, 200)),
  ];
  void load();
  return { dispose: () => subs.forEach((s) => s.dispose()), refresh: render };
}
