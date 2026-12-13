import type { BuildTarget, ExtensionContext } from '../../core/types';
import { fill, h, icon } from '../../ui/dom';
import { sheet } from '../../ui/sheets';
import type { SecretStore } from '../git/secrets';
import type { KeyInput, KeyResult } from './keystore.worker';

export interface KeyReference {
  stored: true;
  name: string;
  alias: string;
  expires: string;
  fingerprint: string;
  backup: boolean;
}

function runWorker(input: KeyInput, signal: AbortSignal) {
  return new Promise<KeyResult>((resolve, reject) => {
    const worker = new Worker(new URL('./keystore.worker.ts', import.meta.url), { type: 'module' });
    const stop = () => { worker.terminate(); clearTimeout(timeout); signal.removeEventListener('abort', abort); };
    const abort = () => { stop(); reject(new DOMException('Operação cancelada', 'AbortError')); };
    const timeout = setTimeout(() => { stop(); reject(new Error('Operação longa demais. Verifique o arquivo e tente novamente.')); }, 90000);
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) { abort(); return; }
    worker.onmessage = ({data}) => { stop(); data.result ? resolve(data.result) : reject(new Error(data.error)); };
    worker.onerror = () => { stop(); reject(new Error('Não foi possível iniciar o assistente. Reabra a IDE e tente novamente.')); };
    worker.postMessage(input);
  });
}

const passwordInput = () => h('input', { class:'input', type:'password', autocomplete:'new-password', spellcheck:false, required:true });
const field = (label:string, input:HTMLElement) => h('label', { class:'bld-field' }, label, input);
const message = (e:unknown) => e instanceof Error ? e.message : 'Não foi possível concluir a operação.';

export function serverTokenPrompt(): Promise<string | null> {
  return new Promise(resolve => {
    const {body,close} = sheet('Token do servidor', () => resolve(null));
    const input = passwordInput();
    const form = h('form',{class:'bld-key'}, field('Token de acesso',input),
      h('p',{class:'muted'},'O servidor receberá o token no cabeçalho de autenticação.'),
      h('button',{class:'btn primary'},icon('lock'),'Guardar token'));
    form.onsubmit = e => {
      e.preventDefault();
      const value = input.value.trim();
      input.value = '';
      close(); resolve(value || null);
    };
    body.append(form);
    input.focus();
  });
}

/** Password is only returned to the current build. It never becomes a saved setting. */
export function unlockKey(key: File, alias: string, fingerprint: string): Promise<string | null> {
  return new Promise(resolve => {
    const controller = new AbortController();
    const {body, close} = sheet('Desbloquear keystore', () => { controller.abort(); resolve(null); });
    const password = passwordInput();
    const error = h('p', {class:'err',role:'alert'});
    const submit = h('button', {class:'btn primary'}, icon('keystore'), 'Desbloquear');
    const form = h('form', { class:'bld-key' },
      h('p', null, key.name + ' (' + alias + ')'), field('Senha para este build', password), error, submit);
    form.onsubmit = async e => {
      e.preventDefault();
      if (submit.disabled) return;
      const value = password.value;
      password.value = '';
      error.textContent = '';
      submit.disabled = true;
      submit.textContent = 'Verificando…';
      try {
        const result = await runWorker({file:await key.arrayBuffer(), alias, password:value},controller.signal);
        if (result.fingerprint !== fingerprint) throw new Error('O certificado mudou. Importe a chave novamente.');
        if (body.isConnected) { close(); resolve(value); }
      } catch (e) { error.textContent = message(e); }
      finally { submit.disabled = false; submit.textContent = 'Desbloquear'; }
    };
    body.append(form);
    password.focus();
  });
}

interface Wizard {
  target: BuildTarget;
  ctx: ExtensionContext;
  store: SecretStore;
  existing: boolean;
  save(key: KeyReference, bytes: Uint8Array): Promise<void>;
  confirmBackup(): void;
  download(key: KeyReference, data: Blob): void;
}

export function openKeystore(wizard: Wizard) {
  const {ctx, target, store} = wizard;
  if (!globalThis.crypto?.subtle) {
    ctx.notify.error('A keystore precisa de uma conexão HTTPS, localhost ou do aplicativo instalado.');
    return;
  }
  const controller = new AbortController();
  const dismiss = () => { controller.abort(); changes.dispose(); };
  const {body, box, close} = sheet('Keystore de upload', dismiss);
  const changes = ctx.events.on('project:closed', () => { dismiss(); close(); });
  body.classList.add('bld-key');
  let mode: 'create'|'import' = 'create';
  const alias = h('input', { class:'input', value:'upload', required:true, autocapitalize:'off', spellcheck:false });
  const owner = h('input', { class:'input', value:ctx.project.manifest?.name, maxlength:64, required:true });
  const filename = h('span',{class:'muted'},'Nenhum arquivo');
  const file = h('input', { hidden:true, type:'file', accept:'.p12,.pfx,.keystore,.jks',
    onchange:()=>{ filename.textContent = file.files?.[0]?.name ?? 'Nenhum arquivo'; } });
  const choose = h('div',{class:'bld-field'},'Arquivo PKCS#12',
    h('div',{class:'row gap'}, h('button',{class:'btn small', type:'button',onclick:()=>file.click()},icon('upload'),'Escolher arquivo'),filename),file);
  const step = (i:number, label:string) => h('div', {class:'bld-key-heading'},
    h('span', {class:'muted'},'Etapa ' + i + ' de 3'), h('h3',{class:'bld-h'},icon('keystore'),label),
    h('div',{class:'bld-steps'},...[1,2,3].map(n=>h('span',{class:n <= i ? 'active' : ''}))));
  const first = () => {
    const create = mode === 'create';
    const password = passwordInput(), confirm = passwordInput();
    const error = h('p', {class:'err',role:'alert'});
    const submit = h('button', {class:'btn primary',type:'submit'}, create ? 'Criar e verificar' : 'Verificar arquivo');
    const option = (id: typeof mode, text:string) => h('button', { type:'button', class:'bld-tab' + (mode === id ? ' on' : ''),
      'aria-pressed':String(mode === id), onclick:() => { if (id !== mode) { mode = id; first(); } } }, text);
    const form = h('form', null, h('div', {class:'bld-tabs'},option('create','Criar'), option('import','Importar')),
      create ? field('Nome no certificado', owner) : choose,
      field('Alias da chave', alias), field('Senha da keystore', password),
      create && field('Repita a senha', confirm),
      h('small', {class:'muted'}, create ? 'Use pelo menos 12 caracteres, sem acentos, para compatibilidade com o JDK. A chave RSA de 3072 bits vale por 30 anos.' :
        'Selecione uma chave RSA protegida com a mesma senha do arquivo. O JDK também pode salvar PKCS#12 com extensão .jks.'),
      error, submit);
    form.onsubmit = async e => {
      e.preventDefault();
      if (submit.disabled) return;
      const name = alias.value.trim();
      if (!name || (create && !/^[A-Za-z0-9._-]{1,64}$/.test(name))) { error.textContent = 'Use letras sem acento, números, ponto, hífen ou sublinhado no alias.'; return; }
      if (create && !owner.value.trim()) { error.textContent = 'Informe o titular do certificado.'; return; }
      if (create && !/^[\x20-\x7e]{12,}$/.test(password.value)) { error.textContent = 'Use no mínimo 12 caracteres sem acentos.'; return; }
      if (create && password.value !== confirm.value) { error.textContent = 'As senhas são diferentes.'; return; }
      const selected = create ? null : file.files?.[0];
      if (!create && (!selected?.size || selected.size > 2 * 1024 * 1024)) { error.textContent = 'Selecione um arquivo válido de até 2 MB.'; return; }
      const value = password.value;
      password.value = confirm.value = '';
      submit.disabled = true;
      form.querySelectorAll('input,button').forEach(control => control.setAttribute('disabled',''));
      box.focus({preventScroll:true});
      error.textContent = '';
      submit.textContent = create ? 'Gerando a chave…' : 'Verificando a assinatura…';
      try {
        const result = await runWorker({owner:owner.value.trim(), alias:name, password:value, file:await selected?.arrayBuffer()},controller.signal);
        if (body.isConnected) second(result);
      } catch (e) { error.textContent = message(e); }
      finally {
        form.querySelectorAll('input,button').forEach(control => control.removeAttribute('disabled'));
        submit.textContent = create ? 'Criar e verificar' : 'Verificar arquivo';
      }
    };
    fill(body, step(1, 'Escolha sua chave'), form);
    body.scrollTop = 0;
    box.focus({preventScroll:true});
  };
  const second = (result: KeyResult) => {
    const {bytes, alias, expires, fingerprint} = result;
    const key: KeyReference = {stored:true, name:alias.replace(/[^A-Za-z0-9_.-]/g,'-')+'.p12', alias, expires, fingerprint, backup:false};
    const error = h('p', {class:'err',role:'alert'});
    const back = h('button', {class:'btn ghost', onclick:first},'Voltar');
    const save = h('button', {class:'btn primary'}, icon('lock'), 'Guardar no cofre');
    save.onclick = async () => {
      if (save.disabled) return;
      save.disabled = back.disabled = true;
      try {
        if (wizard.existing && !await ctx.notify.confirm('Substituir a chave deste alvo? Faça um backup da chave atual antes de continuar.', 'Substituir')) return;
        if (!body.isConnected) return;
        await wizard.save(key,bytes);
        if (body.isConnected) third(key,bytes);
      } catch (e) { error.textContent = message(e); }
      finally { save.disabled = back.disabled = false; }
    };
    fill(body,step(2,'Guarde a chave'),
      h('b',null, key.name), h('p',{class:'muted'},target.label + '. Certificado válido até ' + new Date(expires).toLocaleDateString('pt-BR') + '.'),
      h('details', {class:'bld-details'}, h('summary',null, 'Impressão digital SHA-256'), h('code',null,fingerprint)),
      h('p',null,store.secure ? 'O arquivo protegido vai para o cofre do sistema.' : 'O arquivo protegido pela sua senha fica no armazenamento local deste navegador. Limpar os dados pode apagar a chave.'),
      h('p',{class:'muted'},'Sua senha será solicitada ao gerar o build. O arquivo fica fora do projeto e do Git.'),error,
      h('div',{class:'row gap'},back,save));
    body.scrollTop = 0;
    box.focus({preventScroll:true});
  };
  const third = (key:KeyReference, bytes:Uint8Array) => {
    const done = h('button',{class:'btn primary',disabled:true,onclick:()=>{
      wizard.confirmBackup(); dismiss(); close(); ctx.notify.info('Backup confirmado para ' + target.label);
    }},'Concluir');
    const confirmed = h('input',{type:'checkbox',onchange:()=>{done.disabled = !confirmed.checked;}});
    fill(body, step(3,'Faça um backup'), h('p',null,'Keystore guardada. Baixe uma cópia e mantenha a senha em um local seguro separado.'),
      h('button',{class:'btn',onclick:()=>wizard.download(key,new Blob([bytes as BlobPart],{type:'application/x-pkcs12'}))},icon('download'),'Baixar ' + key.name),
      h('label',{class:'bld-ack'},confirmed,'Guardei uma cópia e a senha.'),done);
    body.scrollTop = 0;
    box.focus({preventScroll:true});
  };
  first();
}
