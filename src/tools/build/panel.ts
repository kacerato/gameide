import type { BuildArtifact, BuildContext, BuildOption, BuildTarget, Disposable, ExtensionContext, LogLevel } from '../../core/types';
import { fill, h, icon } from '../../ui/dom';
import { maskSecret, secrets, WEB_SECRET_WARNING } from '../git/secrets';
import { fmtBytes, HttpBuildServerClient } from './client';
import { PLATFORM_ICON } from './icons';
import { excludeMatcher, filteredProject, packagePreview, parsePatterns, projectExcludes, saveProjectExcludes } from './exclude';
import { clearBuilds, deleteBuild, listBuilds, saveBuild, type BuildRecord } from './history';
import { emptyState } from '../../ui/empty';
import { explanation } from './diagnostics';
import { openKeystore, serverTokenPrompt, unlockKey, type KeyReference } from './keystore';
import { diagnoseLog, playReview, requirements, serverHint, targetCard, targetName } from './views';
import { runnerService } from './runners';
import { isFast, openRunners } from './runners-view';

const MODE_LABEL: Record<BuildTarget['mode'], string> = { 'in-app': 'no app', server: 'no servidor', 'local-toolchain': 'com ferramenta local' };

/** campos com estes nomes são tratados como segredos (cofre, nunca em logs/histórico) */
export const SECRET_KEY = /pass(word)?|secret|token|storepass|keypass|pin\b/i;
const isSecret = (o: BuildOption) => o.type === 'string' && SECRET_KEY.test(o.key);

/** opções comuns oferecidas quando o alvo não as declara */
const COMMON: BuildOption[] = [
  { key: 'version', label: 'Versão', type: 'string', help: 'Versão exibida (ex.: 1.2.0)' },
  { key: 'versionCode', label: 'Código da versão', type: 'number', help: 'Inteiro crescente exigido pelas lojas' },
  { key: 'packageId', label: 'ID do pacote', type: 'string', help: 'ex.: com.estudio.jogo' },
  { key: 'icon', label: 'Ícone', type: 'file', help: 'PNG quadrado, de preferência 1024×1024' },
];

const SERVER_TOKEN = 'build.serverToken';
const SERVER_ORIGIN = 'gameide.build.tokenOrigin';
function endpoint(input: string) {
  try {
    const url = new URL(input);
    if (/^https?:$/.test(url.protocol) && !url.username && !url.password && !url.search && !url.hash) return url;
  } catch { /* invalid server */ }
  throw new Error('Informe uma URL HTTP ou HTTPS sem credenciais, parâmetros ou fragmentos.');
}
function allowsSecrets(url: URL) {
  return url.protocol === 'https:' || ['localhost','127.0.0.1','[::1]'].includes(url.hostname);
}
const secretKey = (root: string, target: string, key: string) => `build.${root}.${target}.${key}`;
const fileKey = (root: string, target: string, key: string) => `build.file.${root}.${target}.${key}`;

interface Running { target: BuildTarget; ac: AbortController; lines: { text: string; level: LogLevel }[]; progress: number; label: string; started: number; result?: BuildRecord }

export function serverClient(ctx: ExtensionContext): HttpBuildServerClient | null {
  const url = ctx.settings.get<string>('build.serverUrl', '').trim();
  if (!url) return null;
  const dest = endpoint(url);
  return new HttpBuildServerClient(url, async () => {
    if (!allowsSecrets(dest)) return null;
    const token = await (await secrets()).get(SERVER_TOKEN);
    const previous = localStorage.getItem(SERVER_ORIGIN);
    if (token && !previous) {
      if (!await ctx.notify.confirm('Usar o token salvo anteriormente em ' + dest.origin + '?','Usar token')) return null;
      localStorage.setItem(SERVER_ORIGIN, dest.origin);
    }
    return previous && previous !== dest.origin ? null : token;
  });
}

export function mountBuildPanel(el: HTMLElement, ctx: ExtensionContext): Disposable & { refresh(): void } {
  el.classList.add('bld-panel');
  let view: 'targets' | 'history' | 'play' = 'targets';
  let selected: BuildTarget | null = null;
  let running: Running | null = null;
  let preparing = false;
  let revision = 0;
  const top = h('div', { class: 'bld-top' });
  const body = h('div', { class: 'bld-body scroll' });
  el.append(top, body);

  const root = () => ctx.project.root ?? '';
  const framework = () => ctx.project.manifest?.framework ?? '';
  const targets = () => framework() ? ctx.registry.targetsFor(framework()) : [];
  const androidTarget = () => targets().find(t => t.platform === 'android' && t.format === 'aab') ?? targets().find(t => t.platform === 'android');

  /* ---------------------------------------------------- opções salvas */

  const optsKey = (t: BuildTarget) => `gameide.build.opts.${root()}.${t.id}`;
  const loadOpts = (t: BuildTarget): Record<string, unknown> => { try { return JSON.parse(localStorage.getItem(optsKey(t)) || '{}'); } catch { return {}; } };
  const saveOpts = (t: BuildTarget, o: Record<string, unknown>) => localStorage.setItem(optsKey(t), JSON.stringify(o));

  const allOptions = (t: BuildTarget): { common: BuildOption[]; own: BuildOption[] } => {
    const own = t.options ?? [];
    const keys = new Set(own.map((o) => o.key));
    const common = t.mode === 'in-app' && t.format === 'zip' ? COMMON.filter((o) => o.key === 'version' && !keys.has('version')) : COMMON.filter((o) => !keys.has(o.key));
    if (t.platform === 'android') {
      if (!keys.has('minSdkVersion')) common.push({key:'minSdkVersion',label:'API mínima (minSdk)',type:'number',help:'Confirme o valor no projeto ou no compilador.'});
      if (!keys.has('targetSdkVersion')) common.push({key:'targetSdkVersion',label:'API de destino (targetSdk)',type:'number',help:'Confira se o servidor de build aplica esse valor.'});
      common.push({key:'lastPublishedCode',label:'Último versionCode publicado',type:'number',help:'Opcional. Use zero para o primeiro envio. Só para a verificação local.'});
    }
    return { common, own };
  };

  const defaultFor = (o: BuildOption): unknown => {
    const m = ctx.project.manifest;
    if (o.key === 'version') return m?.version ?? '0.1.0';
    if (o.key === 'packageId') return m?.packageId ?? '';
    if (o.key === 'versionCode') return 1;
    if (o.key === 'targetSdkVersion' || o.key === 'minSdkVersion') return m?.settings[o.key] ?? o.default ?? '';
    return o.default ?? (o.type === 'boolean' ? false : o.type === 'number' ? 0 : o.type === 'select' ? o.options?.[0] ?? '' : '');
  };

  /** resolve os valores finais (com segredos e arquivos) para o BuildContext */
  const resolveOptions = async (t: BuildTarget): Promise<{ values: Record<string, unknown>; secretKeys: string[] }> => {
    const saved = loadOpts(t);
    const store = await secrets();
    const values: Record<string, unknown> = {};
    const secretKeys: string[] = [];
    const ref = saved.keystore as KeyReference | undefined;
    const { common, own } = allOptions(t);
    for (const o of [...common, ...own]) {
      if (o.key === 'lastPublishedCode') continue;
      if (o.key === 'targetSdkVersion' || o.key === 'minSdkVersion') {
        const value = saved[o.key] ?? defaultFor(o);
        if (value !== '') values[o.key] = value;
        continue;
      }
      if (isSecret(o)) {
        if (ref?.fingerprint && ['keystorePassword','keyPassword'].includes(o.key)) continue;
        secretKeys.push(o.key); values[o.key] = (await store.get(secretKey(root(), t.id, o.key))) ?? ''; continue;
      }
      if (o.type === 'file') {
        const ref = saved[o.key] as { project?: string; stored?: string; name?: string } | undefined;
        if (ref?.project) {
          try { const data = await ctx.fs.readBinary(ctx.project.abs(ref.project)); values[o.key] = new File([data as BlobPart], ref.project.split('/').pop()!); } catch { values[o.key] = null; }
        } else if (ref?.stored) {
          const b64 = await store.get(fileKey(root(), t.id, o.key));
          values[o.key] = b64 ? new File([base64ToBytes(b64) as BlobPart], ref.name ?? o.key) : null;
        } else values[o.key] = null;
        continue;
      }
      values[o.key] = o.key in saved ? saved[o.key] : defaultFor(o);
    }
    if (ref?.fingerprint) {
      if (!(values.keystore instanceof File)) throw new Error('Keystore indisponível. Importe o backup no assistente.');
      const alias = String(values.keyAlias ?? values.keystoreAlias ?? ref.alias);
      const password = await unlockKey(values.keystore, alias, ref.fingerprint);
      if (!password) throw new DOMException('Cancelado','AbortError');
      values.keystorePassword = values.keyPassword = password;
      secretKeys.push('keystorePassword','keyPassword');
    }
    return { values, secretKeys };
  };

  /* -------------------------------------------------------------- top */

  const renderTop = () => {
    const srv = ctx.settings.get<string>('build.serverUrl', '').trim();
    const tab = (id: typeof view, title: string) => h('button', {
      class:'bld-tab' + (view === id ? ' on' : ''), 'aria-pressed':String(view === id),
      onclick: () => { view = id; selected = id === 'play' ? androidTarget() ?? null : null; render(); }
    }, title);
    top.hidden = !!running;
    fill(top, h('div', {class:'bld-tabs'},
      tab('targets','Alvos'), !!androidTarget() && tab('play','Play Store'), tab('history','Histórico'),
      h('button',{class:'tb-btn',title:srv ? 'Servidor ' + safeHost(srv) : 'Configurar servidor',
        'aria-label':'Configurar servidor', onclick:configureServer},icon('gear'))));
  };

  const configureServer = async () => {
    const cur = ctx.settings.get<string>('build.serverUrl', '');
    const store = await secrets();
    const tok = await store.get(SERVER_TOKEN);
    const c = await ctx.notify.pick('Servidor de build', [
      { label: 'URL do servidor', detail: cur || 'não configurado', value: 'url' },
      { label: tok ? 'Trocar token de acesso' : 'Definir token de acesso', detail: tok ? maskSecret(tok) : 'opcional', value: 'token' },
      tok ? { label: 'Remover token', value: 'deltoken' } : null,
      cur ? { label: 'Testar conexão', value: 'test' } : null,
      { label: 'Sobre o protocolo', detail: 'src/tools/build/SERVER_PROTOCOL.md', value: 'about' },
    ].filter(Boolean) as { label: string; detail?: string; value: string }[]);
    if (c === 'url') {
      const v = await ctx.notify.prompt('URL base do servidor (ex.: https://build.exemplo.com):', cur);
      if (v !== null) {
        if (v.trim()) {
          try {
            const dest = endpoint(v.trim());
            if (!allowsSecrets(dest)) ctx.notify.warn('HTTP expõe o projeto na rede. As assinaturas e os tokens exigem HTTPS.');
          } catch { ctx.notify.error('Informe uma URL HTTP ou HTTPS sem credenciais ou parâmetros.'); return; }
        }
        ctx.settings.set('build.serverUrl', v.trim());
      }
    }
    if (c === 'token') {
      let dest:URL;
      try { dest = endpoint(cur); } catch { ctx.notify.error('Configure o endereço do servidor primeiro.'); return; }
      if (!allowsSecrets(dest)) { ctx.notify.error('Use HTTPS para autenticar neste servidor.'); return; }
      if (!store.secure && !globalThis.crypto?.subtle) { ctx.notify.error('Abra em HTTPS ou localhost para guardar o token.'); return; }
      if (!store.secure) ctx.notify.warn(WEB_SECRET_WARNING);
      const v = await serverTokenPrompt();
      if (v?.trim()) {
        localStorage.removeItem(SERVER_ORIGIN);
        await store.set(SERVER_TOKEN, v.trim());
        localStorage.setItem(SERVER_ORIGIN, dest.origin);
        ctx.notify.info('Token salvo para ' + dest.host);
      }
    }
    if (c === 'deltoken') { await store.delete(SERVER_TOKEN); localStorage.removeItem(SERVER_ORIGIN); ctx.notify.info('Token removido'); }
    if (c === 'test') {
      try { const i = await serverClient(ctx)!.info(); ctx.notify.info(`Conectado: ${i.name ?? 'servidor'} ${i.version ?? ''} (protocolo ${i.protocol ?? '?'})`); }
      catch (e: any) { ctx.notify.error(e.message); }
    }
    if (c === 'about') ctx.notify.info('POST /v1/builds (multipart: project.zip + options) → GET /v1/builds/{id} (status + log) → baixar artefatos. Detalhes em SERVER_PROTOCOL.md.');
    render();
  };

  /* ------------------------------------------------------------ views */

  const render = () => {
    renderTop();
    body.scrollTop = 0;
    const current = ++revision;
    void renderBody(current).catch(() => {
      if (current === revision) fill(body, emptyState('build','Falha ao abrir o Build','Confira o armazenamento local e o acesso ao projeto.','Tentar novamente',render));
    });
  };

  const showPlay = (t: BuildTarget) => { view = 'play'; selected = t; render(); };
  const showForm = (t: BuildTarget) => { view = 'targets'; selected = t; render(); };
  const wizard = async (t: BuildTarget) => {
    const projectRoot = root();
    const store = await secrets();
    if (projectRoot !== root() || selected !== t) return;
    const id = fileKey(projectRoot,t.id,'keystore');
    openKeystore({ ctx, target:t, store, existing: !!loadOpts(t).keystore, download:(key,data)=>download(key.name,data),
      async save(key,bytes) {
        if (projectRoot !== root()) throw new Error('O projeto mudou. Reabra a keystore.');
        const cur = loadOpts(t);
        const aliasKey = t.options?.find(o=>o.key === 'keystoreAlias') ? 'keystoreAlias' : 'keyAlias';
        const previous = await store.get(id);
        await store.set(id,bytesToBase64(bytes));
        try {
          if (projectRoot !== root()) throw new Error('O projeto mudou.');
          saveOpts(t,{...cur,keystore:key,[aliasKey]:key.alias});
        } catch (error) {
          if (previous) await store.set(id,previous); else await store.delete(id);
          throw error;
        }
        render();
      },
      confirmBackup() {
        const cur = loadOpts(t);
        if (projectRoot === root() && cur.keystore) {
          (cur.keystore as KeyReference).backup = true;
          saveOpts(t,cur); render();
        }
      }
    });
  };

  const renderBody = async (current: number) => {
    if (!ctx.project.isOpen) { fill(body, h('p', { class: 'muted pad' }, 'Abra um projeto para gerar builds.')); return; }
    if (running) { renderRunning(); return; }
    if (view === 'history') { await renderHistory(current); return; }
    if (selected && view === 'play') {
      const t = selected;
      const saved = loadOpts(t);
      const {common, own} = allOptions(t);
      const values = {...saved};
      for (const o of [...common, ...own]) {
        const value = saved[o.key] ?? defaultFor(o);
        if (value !== '') values[o.key] = value;
      }
      const ref = saved.keystore as {stored?:boolean;project?:string} | undefined;
      const project = ctx.project.context()!;
      const keyAvailable = ref?.stored ? !!await (await secrets()).get(fileKey(root(),t.id,'keystore')) :
        !!ref?.project && await ctx.fs.exists(ctx.project.abs(ref.project));
      if (current !== revision) return;
      await playReview(body, {project, target:t, values, targets:targets(), keyAvailable,
        hasServer: !!ctx.settings.get<string>('build.serverUrl','').trim(), configure:configureServer, select:showPlay,
        edit:()=>showForm(t), wizard:()=>void wizard(t), start:()=>start(t)});
      return;
    }
    if (selected) { await renderForm(selected,current); return; }
    const list = targets();
    const fwName = ctx.project.framework?.name ?? framework();
    const hasServer = !!ctx.settings.get<string>('build.serverUrl', '').trim();
    fill(body, h('div', { class: 'pad' },
      h('div', {class:'row gap bld-list-head'}, h('h3',null,fwName), h('span',{class:'muted'},list.length + ' alvos'),
        h('span',{class:'spacer'}), h('button',{class:'btn ghost small',onclick:diagnoseLog},icon('explain-error'),'Explicar erro')),
      h('div',{class:'bld-grid'}, ...list.filter(isFast).map(t=>targetCard(t,hasServer,()=>showForm(t)))),
      h('div',{class:'row gap bld-runners-row'}, h('small',{class:'muted'},'Rápido: o motor já compilado (runner) é baixado uma vez e guardado; a IDE injeta o jogo e assina.'),
        h('span',{class:'spacer'}), h('button',{class:'btn ghost small',onclick:()=>openRunners(ctx)},icon('download'),'Runners')),
      list.some(t=>!isFast(t)) && h('details',{class:'bld-advanced'},
        h('summary',null,icon('right'),'Avançado: servidor de build e ferramentas locais'),
        h('div',{class:'bld-grid'}, ...list.filter(t=>!isFast(t)).map(t=>targetCard(t,hasServer,()=>showForm(t)))),
        !hasServer && list.some(t=>t.mode==='server') && serverHint(configureServer)),
      !list.some((t) => t.platform !== 'any') && h('p', { class: 'muted' }, `O framework ${fwName} ainda não declarou alvos de build próprios.`)));
  };

  const renderForm = async (t: BuildTarget,current:number) => {
    const saved = loadOpts(t);
    const store = await secrets();
    const { common, own } = allOptions(t);
    const projectFiles = (await ctx.project.context()?.listFiles()) ?? [];
    const hasServer = !!ctx.settings.get<string>('build.serverUrl', '').trim();

    const key = saved.keystore as KeyReference | undefined;
    const field = async (o: BuildOption): Promise<HTMLElement> => {
      const set = (v: unknown) => { if (revision !== current) return; const cur = loadOpts(t); cur[o.key] = v; saveOpts(t, cur); };
      let input: HTMLElement;
      if (key?.fingerprint && /^(?:keyPassword|keystorePassword|keyAlias|keystoreAlias)$/i.test(o.key)) return h('span',{hidden:true});
      if (isSecret(o)) {
        const k = secretKey(root(), t.id, o.key);
        const has = !!(await store.get(k));
        input = h('div', { class: 'bld-secret' },
          h('input', { class: 'input', type: 'password', autocomplete: 'off', placeholder: has ? 'Salvo no cofre' : 'Não definido',
            disabled:!store.secure && !globalThis.crypto?.subtle, onchange: async (e: Event) => { const v = (e.target as HTMLInputElement).value; if (v) await store.set(k, v); else await store.delete(k); (e.target as HTMLInputElement).value = ''; (e.target as HTMLInputElement).placeholder = v ? 'Salvo no cofre' : 'Não definido'; } }),
          has && h('button', { class: 'btn small', onclick: async () => { await store.delete(k); render(); } }, 'Apagar'));
      } else if (o.type === 'boolean') {
        input = h('input', { type: 'checkbox', checked: Boolean(o.key in saved ? saved[o.key] : defaultFor(o)), onchange: (e: Event) => set((e.target as HTMLInputElement).checked) });
      } else if (o.type === 'select') {
        const cur = String(o.key in saved ? saved[o.key] : defaultFor(o));
        input = h('select', { class: 'input', onchange: (e: Event) => set((e.target as HTMLSelectElement).value) },
          ...(o.options ?? []).map((x) => h('option', { value: x, selected: x === cur }, choiceLabel(x))));
      } else if (o.key === 'keystore' && key?.fingerprint) {
        return h('section',{class:'bld-key-meta'},
          h('b',null,key.name),h('p',null,'Alias ' + key.alias + '. Válida até ' + new Date(key.expires).toLocaleDateString('pt-BR') + '.'),
          !key.backup && h('p',{class:'bld-caution'},'Guarde uma cópia e a senha em locais separados.'),
          h('div',{class:'row gap'},
            h('button',{class:'btn small',onclick:async()=>{
              const data = await store.get(fileKey(root(),t.id,'keystore'));
              if (!data) { ctx.notify.error('Arquivo indisponível. Importe seu backup.'); return; }
              download(key.name,new Blob([base64ToBytes(data) as BlobPart], {type:'application/x-pkcs12'}));
            }},icon('download'),'Baixar cópia'),
            h('button',{class:'btn small',onclick:()=>void wizard(t)}, 'Trocar chave'),
            h('button',{class:'btn small',onclick:async()=>{
              if (!await ctx.notify.confirm('Excluir a keystore deste alvo? Guarde um backup antes de continuar.','Excluir')) return;
              await store.delete(fileKey(root(),t.id,'keystore')); set(undefined);render();
            }},'Excluir')));
      } else if (o.type === 'file') {
        input = fileField(t, o, saved, projectFiles, set);
      } else {
        input = h('input', { class: 'input', type: o.type === 'number' ? 'number' : 'text', value: String(o.key in saved ? saved[o.key] : defaultFor(o) ?? ''),
          autocapitalize: 'off', spellcheck: false,
          onchange: (e: Event) => { const v = (e.target as HTMLInputElement).value; set(o.type === 'number' ? v === '' ? undefined : Number(v) : v); } });
      }
      return h('label', { class: 'bld-field' + (o.type === 'boolean' ? ' inline' : '') },
        h('span', null, o.key === 'debuggable' ? 'Permitir depuração' : o.label, isSecret(o) ? [' ', icon('lock')] : ''), input, o.help && h('small', { class: 'muted' }, o.help));
    };

    const fields = await Promise.all([...common, ...own].map(field));
    if (current !== revision) return;
    const secretsWarn = !key?.fingerprint && [...common, ...own].some(isSecret) && !store.secure;
    fill(body, h('div', { class: 'pad' },
      h('div',{class:'row gap'},h('button', { class: 'tb-btn',title:'Voltar aos alvos', onclick: () => { selected = null; render(); } }, icon('back')),
        h('h3', { class: 'bld-h' }, icon(PLATFORM_ICON[t.platform] ?? 'box'), targetName(t))),
      h('p', { class: 'muted' }, isFast(t) && t.mode === 'in-app' && t.tier === 'fast' ? `Gera .${t.format} no app, com o motor pré-compilado (runner): sem servidor e sem toolchain.` : `Gera .${t.format} ${MODE_LABEL[t.mode]}.`), requirements(t),
      t.platform === 'android' && h('div',{class:'row gap bld-actions'},
        h('button',{class:'btn small',onclick:()=>showPlay(t)},icon('shield-check'),'Verificar Play Store'),
        own.some(o=>o.key==='keystore') && h('button',{class:'btn small',onclick:()=>void wizard(t)},icon('keystore'),'Keystore')),
      t.mode === 'server' && !hasServer && serverHint(configureServer),
      common.length > 0 && h('h4', null, 'Geral'),
      ...fields.slice(0, common.length),
      own.length > 0 && h('h4', null, 'Opções do alvo'),
      ...fields.slice(common.length),
      secretsWarn && h('p', { class: 'muted bld-note' }, icon('lock'), ' ', WEB_SECRET_WARNING),
      packageSection(current),
      h('div', { class: 'row gap bld-actions' },
        h('button', { class: 'btn primary big', onclick: () => t.platform === 'android' ? showPlay(t) : void start(t) },
          icon(t.platform === 'android' ? 'shield-check' : 'play'), t.platform === 'android' ? 'Verificar antes do build' : 'Gerar build'),
        h('button', { class: 'btn', onclick: () => {
          const cur = loadOpts(t);
          const keep = key?.stored ? {keystore:key,keyAlias:cur.keyAlias,keystoreAlias:cur.keystoreAlias} : {};
          saveOpts(t,keep); render();
        } }, 'Restaurar padrões'))));
  };

  /** lista editável de exclusões (gameide.json → build.exclude) + prévia do pacote */
  const packageSection = (current: number): HTMLElement => {
    const project = ctx.project.context();
    const list = projectExcludes(ctx);
    const isDefault = !(ctx.project.manifest as { build?: { exclude?: unknown } } | null)?.build?.exclude;
    const summary = h('p', { class: 'bld-pkg-summary' }, 'Calculando…');
    const skippedEl = h('p', { class: 'muted bld-note' });
    const area = h('textarea', { class: 'input bld-exclude', rows: Math.min(10, list.length + 1), spellcheck: false, autocapitalize: 'off' }) as HTMLTextAreaElement;
    area.value = list.join('\n'); // textarea: value é propriedade, não atributo
    let timer = 0;
    const refresh = async (patterns: string[]) => {
      if (!project) return;
      const p = await packagePreview(ctx, project, excludeMatcher(patterns));
      if (current !== revision) return;
      summary.textContent = `Entram ${p.files} arquivo(s), ${fmtBytes(p.bytes)}.`;
      skippedEl.textContent = p.skipped
        ? `Ficam fora ${p.skipped} arquivo(s), ${fmtBytes(p.skippedBytes)}: ${p.skippedTop.slice(0, 8).map(([k, n]) => `${k} (${n})`).join(', ')}${p.skippedTop.length > 8 ? '…' : ''}`
        : 'Nenhum arquivo excluído.';
    };
    area.addEventListener('input', () => { clearTimeout(timer); timer = window.setTimeout(() => void refresh(parsePatterns(area.value)), 250); });
    area.addEventListener('change', () => void saveProjectExcludes(ctx, parsePatterns(area.value)));
    void refresh(list);
    return h('section', { class: 'bld-pkg' },
      h('h4', null, 'Pacote'),
      summary, skippedEl,
      h('label', { class: 'bld-field' },
        h('span', null, 'Excluir do pacote', isDefault ? ' (padrão)' : ''),
        area,
        h('small', { class: 'muted' }, 'Um padrão por linha, vale para todos os alvos deste projeto. pasta/**, *.ext, caminho/arquivo; ! no início volta a incluir. builds/, .git/ e chaves de assinatura ficam sempre fora.')),
      h('div', { class: 'row gap' },
        h('button', { class: 'btn small', onclick: async () => { await saveProjectExcludes(ctx, null); render(); } }, 'Restaurar padrão')));
  };

  const fileField = (t: BuildTarget, o: BuildOption, saved: Record<string, unknown>, projectFiles: string[], set: (v: unknown) => void): HTMLElement => {
    const ref = saved[o.key] as { project?: string; stored?: string; name?: string } | undefined;
    const isIcon = /icon|ícone|image|splash/i.test(o.key + o.label);
    const candidates = projectFiles.filter((f) => isIcon ? /\.(png|jpe?g|webp)$/i.test(f) : !/\.(lua|cs|json|md)$/i.test(f));
    const label = ref?.project ? [icon('file'), ` ${ref.project}`] : ref?.stored ? [icon('lock'), ` ${ref.name} (guardado no cofre)`] : 'nenhum';
    const upload = h('input', { type: 'file', hidden: true, onchange: async (e: Event) => {
      const f = (e.target as HTMLInputElement).files?.[0];
      if (!f) return;
      if (f.size > 2 * 1024 * 1024) { ctx.notify.error('Arquivo grande demais para o cofre (máx. 2 MB)'); return; }
      const store = await secrets();
      if (!store.secure && !globalThis.crypto?.subtle) { ctx.notify.error('Abra em HTTPS ou localhost para usar o cofre.'); return; }
      await store.set(fileKey(root(), t.id, o.key), bytesToBase64(new Uint8Array(await f.arrayBuffer())));
      set({ stored: true, name: f.name });
      ctx.notify.info(`${f.name} guardado fora do projeto (não vai para o git)`);
      render();
    } }) as HTMLInputElement;
    return h('div', { class: 'bld-file' },
      h('span', { class: 'bld-file-cur' }, label),
      h('div', { class: 'row gap' },
        o.key !== 'keystore' && h('button', { class: 'btn small', onclick: async () => {
          const v = await ctx.notify.pick(`${o.label}: arquivo do projeto`, candidates.map((c) => ({ label: c, value: c })));
          if (v) { set({ project: v }); render(); }
        } }, 'Do projeto'),
        h('button', { class: 'btn small', onclick: () => upload.click() }, 'Do dispositivo'),
        ref && h('button', { class: 'btn small', onclick: async () => {
          if (ref.stored) await (await secrets()).delete(fileKey(root(), t.id, o.key));
          set(undefined); render();
        } }, 'Limpar'),
        upload));
  };

  /* ---------------------------------------------------------- execução */

  const start = async (t: BuildTarget) => {
    const project = ctx.project.context();
    if (!project || running || preparing) return;
    preparing = true;
    const current = revision;
    try {
      await ctx.workbench.saveAll();
      const {values,secretKeys} = await resolveOptions(t);
      if (current !== revision || project.root !== root()) return;
      await execute(t,project,values,secretKeys);
    } catch (e) {
      if (e instanceof Error && e.name !== 'AbortError') ctx.notify.error(e.message);
    } finally { preparing = false; }
  };

  const execute = async (t: BuildTarget, original: BuildContext['project'], values: Record<string,unknown>, secretKeys:string[]) => {
    // exclusões do projeto (gameide.json → build.exclude) valem para todo alvo; keystores nunca entram
    const excludes = projectExcludes(ctx);
    const project = filteredProject(original, excludeMatcher(excludes));
    const secretValues = secretKeys.map((k) => values[k]).filter((v): v is string => typeof v === 'string' && v.length > 0);
    const redact = (s: string) => secretValues.reduce((acc, v) => acc.split(v).join('[oculto]'), s);
    const server = t.mode === 'in-app' ? null : serverClient(ctx);
    const r: Running = { target: t, ac: new AbortController(), lines: [], progress: 0, label: 'Iniciando', started: Date.now() };
    running = r;
    render();

    const log = (line: string, level: LogLevel = 'log') => {
      for (const l of redact(String(line)).split('\n')) r.lines.push({ text: l, level });
      if (r.lines.length > 5000) { r.lines.splice(0, r.lines.length - 5000); rendered = Infinity; }
      scheduleLog();
    };
    const shown = Object.entries(values).filter(([k]) => !secretKeys.includes(k))
      .map(([k, v]) => `${k}=${v instanceof Blob ? `[arquivo ${(v as File).name ?? ''} ${fmtBytes(v.size)}]` : v === null || v === '' ? '(vazio)' : JSON.stringify(v)}`);
    log(`Build: ${targetName(t)} (${project.manifest.name}, ${project.manifest.framework})`, 'info');
    log(`Opções: ${shown.join(', ') || 'nenhuma'}`, 'debug');
    log(`Excluídos do pacote: ${excludes.join(', ') || 'nada além de builds/ e chaves'}`, 'debug');

    const bctx: BuildContext = {
      project, options: values, log,
      progress: (f, label) => { r.progress = Math.max(0, Math.min(1, f)); if (label) r.label = redact(label); scheduleLog(); },
      signal: r.ac.signal,
      server: !server ? null : { url:server.url, submit:async(job,progress)=>{
        const url = new URL(server.url);
        const hasKey = !!job.options.keystore || secretValues.length > 0;
        if (hasKey && !allowsSecrets(url)) {
          throw new Error('Use um servidor HTTPS para assinar o pacote.');
        }
        const payload = hasKey ? 'o projeto, a chave e as senhas de assinatura' : 'o projeto';
        if (!await ctx.notify.confirm('Enviar ' + payload + ' para ' + url.host + ' e iniciar o build?', 'Enviar e compilar')) {
          throw new DOMException('Cancelado','AbortError');
        }
        return server.submit(job,progress);
      } },
    };
    bctx.runners = runnerService(bctx, ctx.settings.get<string>('build.runnersMirror', '').trim());

    let artifacts: BuildArtifact[] = [];
    let status: BuildRecord['status'] = 'succeeded';
    let error: string | undefined;
    try {
      if (t.mode === 'server' && !bctx.server) throw new Error('Nenhum servidor de build configurado (Build → Configurar servidor).');
      artifacts = (await t.build(bctx)) ?? [];
      log(`Concluído em ${((Date.now() - r.started) / 1000).toFixed(1)} s. Arquivos gerados: ${artifacts.length}`, 'info');
      r.progress = 1; r.label = 'Concluído';
      if (project.root === root() && typeof values.versionCode === 'number' && t.options?.every((o) => o.key !== 'versionCode')) {
        const cur = loadOpts(t); cur.versionCode = values.versionCode + 1; saveOpts(t, cur);
      }
    } catch (e: any) {
      if (r.ac.signal.aborted || e?.name === 'AbortError') { status = 'canceled'; error = 'Cancelado pelo usuário'; log('Build cancelado', 'warn'); }
      else { status = 'failed'; error = redact(e?.message ?? String(e)); log(`Falhou: ${error}`, 'error'); }
    }
    const rec: BuildRecord = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      projectRoot: project.root, projectName: project.manifest.name, framework: project.manifest.framework,
      target: t.id, targetLabel: t.label, started: r.started, duration: Date.now() - r.started, status, error,
      artifacts: artifacts.map((a) => ({ name: redact(a.name), mime: a.mime, size: a.data.size, data: a.data })),
      log: r.lines.slice(-500).map((l) => l.text),
    };
    r.result = rec;
    await saveBuild(rec).catch((e) => console.warn('[build] histórico', e));
    if (running !== r) return;
    if (status === 'succeeded') ctx.notify.info(`Build pronto: ${rec.artifacts.map((a) => a.name).join(', ') || 'sem artefatos'}`);
    else if (status === 'failed') ctx.notify.error('Build falhou. Confira o diagnóstico.');
    renderRunning();
  };

  let logEl: HTMLElement | null = null;
  let barEl: HTMLElement | null = null;
  let labelEl: HTMLElement | null = null;
  let pending = false;
  const scheduleLog = () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => { pending = false; updateRunning(); });
  };
  let rendered = 0;
  const updateRunning = () => {
    if (!running || !logEl) return;
    const stick = logEl.scrollHeight - logEl.scrollTop - logEl.clientHeight < 40;
    if (rendered > running.lines.length) { logEl.replaceChildren(); rendered = 0; }
    const frag = document.createDocumentFragment();
    for (const l of running.lines.slice(rendered)) frag.append(h('div', { class: `log ${l.level}` }, l.text));
    rendered = running.lines.length;
    logEl.append(frag);
    if (stick) logEl.scrollTop = logEl.scrollHeight;
    if (barEl) barEl.style.width = `${Math.round(running.progress * 100)}%`;
    if (labelEl) labelEl.textContent = running.result?.status === 'failed' ? 'Build interrompido' :
      running.result?.status === 'canceled' ? 'Cancelado' : `${running.label} (${Math.round(running.progress * 100)}%)`;
  };

  const renderRunning = () => {
    const r = running!;
    const done = r.result;
    logEl = h('div', { class: 'bld-log' });
    barEl = h('div', { class: 'bld-bar' + (done ? ` ${done.status}` : '') });
    labelEl = h('span', null);
    rendered = 0;
    fill(body, h('div', { class: 'pad bld-run' },
      h('h3', { class: 'bld-h' }, icon(PLATFORM_ICON[r.target.platform] ?? 'box'), targetName(r.target)),
      h('div', { class: 'bld-track' }, barEl),
      h('div', { class: 'row gap' }, labelEl, h('span', { class: 'spacer' }),
        done
          ? h('button', { class: 'btn', onclick: () => { running = null; render(); } }, 'Fechar')
          : h('button', { class: 'btn', onclick: () => { r.ac.abort(); r.label = 'Cancelando…'; } }, icon('stop'), ' Cancelar')),
      done?.status === 'failed' && explanation(r.lines.map(l=>l.text)),
      done && artifactsView(done),
      logEl));
    updateRunning();
  };

  const artifactsView = (rec: BuildRecord) => rec.artifacts.length ? h('div', { class: 'bld-arts' }, ...rec.artifacts.map((a) => h('div', { class: 'card bld-art' },
    h('div', { class: 'bld-tinfo' }, h('b', null, a.name), h('small', { class: 'muted' }, `${fmtBytes(a.size)}, ${a.mime}`)),
    h('div', { class: 'row gap' },
      h('button', { class: 'btn small primary', disabled: !a.data.size && a.size > 0, onclick: () => download(a.name, a.data) }, icon('download'), ' Baixar'),
      /\.aab$/i.test(a.name) && h('a',{class:'btn small',href:'https://play.google.com/console/',target:'_blank',rel:'noopener noreferrer'},icon('android'),'Abrir Play Console'),
      canShare() && h('button', { class: 'btn small', onclick: () => share(a.name, a.data, a.mime) }, icon('upload'), ' Compartilhar'),
      h('button', { class: 'btn small', onclick: async () => {
        const dest = `builds/${a.name}`;
        await ctx.fs.write(ctx.project.abs(dest), new Uint8Array(await a.data.arrayBuffer()));
        ctx.notify.info(`Salvo em ${dest}`);
      } }, icon('save'), ' No projeto'))))) : (rec.status === 'succeeded' ? h('p', { class: 'muted' }, 'O alvo não produziu artefatos.') : null);

  const renderHistory = async (current:number) => {
    const recs = await listBuilds(root());
    if (revision !== current) return;
    fill(body, h('div', { class: 'pad' },
      h('button',{class:'btn small',onclick:diagnoseLog},icon('explain-error'),'Explicar erro de outro log'),
      recs.length ? h('div', { class: 'row gap' }, h('span', { class: 'muted' }, `${recs.length} build(s) deste projeto`), h('span', { class: 'spacer' }),
        h('button', { class: 'btn small', onclick: async () => { if (await ctx.notify.confirm('Apagar todo o histórico de builds deste projeto?', 'Apagar')) { await clearBuilds(root()); render(); } } }, 'Limpar')) :
        emptyState('build','Nenhum build ainda','Gere uma versão do projeto para ver os arquivos e os logs aqui.','Ver alvos',()=>{view='targets';render();}),
      ...recs.map((rec) => h('details', { class: 'card bld-hist' },
        h('summary', null,
          h('span', { class: `bld-st ${rec.status}` }, icon(rec.status === 'succeeded' ? 'check' : rec.status === 'failed' ? 'error' : 'stop')),
          h('span', { class: 'bld-tinfo' }, h('b', null, rec.targetLabel),
            h('small', { class: 'muted' }, `${new Date(rec.started).toLocaleString('pt-BR')} (${(rec.duration / 1000).toFixed(1)} s)`))),
        rec.status === 'failed' && explanation(rec.log.length ? rec.log : [rec.error ?? 'Build falhou']),
        artifactsView(rec),
        h('pre', { class: 'bld-log small' }, rec.log.slice(-200).join('\n')),
        h('button', { class: 'btn small', onclick: async () => { await deleteBuild(rec.id); render(); } }, 'Excluir do histórico')))));
  };

  const subs = [
    ctx.events.on('project:opened', () => { selected = null; render(); }),
    ctx.events.on('project:closed', () => { running?.ac.abort(); running = null; selected = null; view = 'targets'; render(); }),
    ctx.events.on('registry:changed', () => { if (!running && !selected) render(); }),
    ctx.events.on('settings:changed', ({ key }: { key: string }) => { if (key === 'build.serverUrl') render(); }),
  ];
  render();
  return { dispose: () => { running?.ac.abort(); subs.forEach((s) => s.dispose()); }, refresh: () => { if (!running) render(); } };
}

/* ------------------------------------------------------------- helpers */

function safeHost(u: string) { try { return new URL(u).host; } catch { return u; } }

function choiceLabel(value:string) {
  const labels:Record<string,string> = {
    landscape:'Paisagem', portrait:'Retrato', sensor:'Seguir o aparelho',
    Release:'Lançamento', Debug:'Depuração', compat:'Compatibilidade', release:'Lançamento',
    universal:'Universal (todos os processadores)', 'arm64-v8a':'ARM 64 bits (arm64-v8a)', 'armeabi-v7a':'ARM 32 bits (armeabi-v7a)', x86_64:'Intel 64 bits (x86_64)', x86:'Intel 32 bits (x86)',
  };
  return labels[value] ?? value;
}

function download(name: string, data: Blob) {
  const a = h('a', { href: URL.createObjectURL(data), download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

function canShare(): boolean { return typeof navigator !== 'undefined' && typeof navigator.canShare === 'function'; }

async function share(name: string, data: Blob, mime: string) {
  const file = new File([data], name, { type: mime });
  if (!navigator.canShare?.({ files: [file] })) { download(name, data); return; }
  try { await navigator.share({ files: [file], title: name }); } catch (e: any) { if (e?.name !== 'AbortError') download(name, data); }
}

function bytesToBase64(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}
function base64ToBytes(s: string): Uint8Array { const bin = atob(s); const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; }
