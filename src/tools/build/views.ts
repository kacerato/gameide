import type { BuildTarget, ProjectContext } from '../../core/types';
import { h, fill, icon } from '../../ui/dom';
import { emptyState } from '../../ui/empty';
import { sheet } from '../../ui/sheets';
import { PLATFORM_ICON } from './icons';
import { checkPlayStore, checklist, inspectAndroid } from './preflight';
import { explanation } from './diagnostics';
import { isTauri } from '../git/secrets';
import type { KeyReference } from './keystore';

const mode = { 'in-app':'No app', server:'Servidor', 'local-toolchain':'Ferramenta local' };

export function targetName(t: BuildTarget) {
  return t.label.replace(/\s*[•—]\s*/g, ', ');
}

export function requirements(t: BuildTarget) {
  if (!t.requirements?.length) return null;
  return h('details',{class:'bld-details'}, h('summary',null,icon('right'),'Requer'),
    h('ul',null,...t.requirements.map(req=>h('li',null,req))));
}

export function targetCard(t: BuildTarget, hasServer: boolean, open: () => void) {
  const status = t.mode === 'in-app' ? 'Disponível' : t.mode === 'local-toolchain' ?
    isTauri() ? 'Verifique a instalação' : hasServer ? 'Servidor alternativo' : 'Requer app desktop' :
    hasServer ? 'Servidor configurado' : 'Configure o servidor';
  const ready = t.mode === 'in-app' || (t.mode === 'server' && hasServer);
  return h('article',{class:'bld-target'},
    h('button', {class:'bld-open', onclick:open},
      h('span', {class:'bld-plat'},icon(PLATFORM_ICON[t.platform] ?? 'box')),
      h('span', {class:'bld-tinfo'}, h('b',null,targetName(t)),
        h('span',{class:'bld-tags'},h('code',null,'.' + t.format), h('span',{class:'bld-mode ' + (t.tier === 'fast' ? 'fast' : t.mode)},t.tier === 'fast' ? 'Rápido' : mode[t.mode])),
        h('small',{class:'bld-availability'},icon(ready ? 'check' : 'info'),status)),
      icon('right')),
    requirements(t));
}

export function serverHint(configure: () => void) {
  return emptyState('build','Conecte seu servidor','Este alvo precisa de um servidor para compilar o projeto.','Configurar servidor',configure);
}

interface Review {
  project: ProjectContext;
  target: BuildTarget;
  targets: BuildTarget[];
  values: Record<string, unknown>;
  hasServer: boolean;
  keyAvailable: boolean;
  configure(): void;
  select(t: BuildTarget): void;
  edit(): void;
  wizard(): void;
  start(): Promise<void>;
}

export async function playReview(body: HTMLElement, r: Review) {
  const t = r.target;
  const choices = r.targets.filter(t => t.platform === 'android');
  const status = h('p',{class:'muted',role:'status'},'Verificando arquivos do projeto…');
  const box = h('section',{class:'pad bld-play'},
    h('h3',{class:'bld-h'},icon('shield-check'),'Publicar na Play Store'),
    h('p',{class:'muted'},'Verificação local para jogos de celular e tablet. O envio à loja é feito no Play Console.'),
    h('label',{class:'bld-field'},'Alvo Android',
      h('select',{class:'input',onchange:(e:Event)=>r.select(choices.find(c=>c.id === (e.target as HTMLSelectElement).value)!)},
        ...choices.map(c=>h('option',{value:c.id,selected:t.id === c.id},targetName(c))))),
    h('div',{class:'row gap'},
      h('button',{class:'btn small',onclick:r.edit},icon('gear'),'Editar opções'),
      t.options?.some(o=>o.key==='keystore') && h('button',{class:'btn small',onclick:r.wizard},icon('keystore'),'Keystore')),
    status);
  fill(body,box);
  try {
    const facts = await inspectAndroid(r.project);
    const key = r.values.keystore as KeyReference | undefined;
    const alias = r.values.keyAlias ?? r.values.keystoreAlias;
    const valid = key?.fingerprint && key.alias === alias && Date.parse(key.expires) >= Date.now();
    const checks = checkPlayStore(t,r.values,facts, !r.keyAvailable ? 'missing' : valid ? 'validated' : 'unverified');
    const blocked = t.format === 'aab' && checks.some(c=>c.level==='error');
    const noServer = t.mode==='server' && !r.hasServer;
    status.replaceWith(checklist(checks));
    if (noServer) box.append(serverHint(r.configure));
    if (blocked) box.append(h('button',{class:'btn primary',onclick:r.edit},icon('gear'),'Corrigir opções'));
    else if (!noServer) {
      const generate = h('button',{class:'btn primary'},icon('box'),t.format === 'apk' ? 'Gerar APK de teste' : 'Gerar build');
      generate.onclick = async () => { generate.disabled = true; try { await r.start(); } finally { generate.disabled = false; } };
      box.append(generate);
    }
  } catch {
    fill(status,'Não foi possível verificar o projeto. Confira os arquivos e tente novamente.');
    box.append(h('button',{class:'btn',onclick:()=>r.select(t)},'Tentar novamente'));
  }
}

export function diagnoseLog() {
  const {body} = sheet('Explicar erro de build');
  const input = h('textarea',{class:'input bld-log-input',rows:6,spellcheck:false,placeholder:'Cole o trecho do log que contém o erro…','aria-label':'Trecho do log'});
  const result = h('div',{'aria-live':'polite'});
  const analyze = h('button',{class:'btn primary',disabled:true,onclick:()=>{
    fill(result,explanation(input.value.trim().split(/\r?\n/)));
    result.scrollIntoView({block:'nearest'});
  }},icon('explain-error'),'Analisar log');
  input.oninput = () => {analyze.disabled = !input.value.trim(); result.replaceChildren();};
  body.append(h('p',{class:'muted'},'A análise acontece neste aparelho. Remova senhas e tokens antes de colar.'),input,analyze,result);
}
