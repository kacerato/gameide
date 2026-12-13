import { events } from '../core/events';
import { project } from '../core/project';
import { vfs } from '../core/fs';
import type { Notifier } from '../core/types';
import type { Workbench } from '../core/workbench';
import { h, icon } from './dom';
import { modal } from './sheets';

const prefix = 'gameide.draft:';
const key = (root: string, path: string) => prefix + root + '/' + path;
type Draft = { text: string; base: number; time: number };

function checksum(text: string) {
  let value = 2166136261;
  for (let i = 0; i < text.length; i++) value = Math.imul(value ^ text.charCodeAt(i), 16777619);
  return value >>> 0;
}

let warned = false;
export function keepDraft(path: string, text: string, original: string) {
  if (!project.root) return;
  const id = key(project.root, path);
  if (text === original) { localStorage.removeItem(id); return; }
  try {
    localStorage.setItem(id, JSON.stringify({text, time:Date.now(), base:checksum(original)}));
  } catch {
    if (!warned) events.emit('draft:full');
    warned = true;
  }
}

export function clearDraft(root: string, path: string, saved: string) {
  const id = key(root, path);
  const data = localStorage.getItem(id);
  if (!data) return;
  const draft: Draft = JSON.parse(data);
  if (draft.text === saved) localStorage.removeItem(id);
  else localStorage.setItem(id, JSON.stringify({...draft, base:checksum(saved)}));
}

export function initRecovery(notify: Notifier) {
  events.on('draft:full', () => notify.warn('Sem espaço para salvar o rascunho. Salve seu arquivo antes de sair.'));
  events.on('fs:changed', ({kind,path,to}) => {
    if (kind !== 'delete' && kind !== 'rename') return;
    const old = prefix + path;
    for (const k of Object.keys(localStorage).filter(k => k === old || k.startsWith(old + '/'))) {
      if (kind === 'rename' && to) localStorage.setItem(prefix + to + k.slice(old.length), localStorage.getItem(k)!);
      localStorage.removeItem(k);
    }
  });
}

function when(time:number) {
  const now = new Date(), d = new Date(time), yesterday = new Date();
  yesterday.setDate(now.getDate()-1);
  const date = d.toDateString() === now.toDateString() ? 'hoje' : d.toDateString() === yesterday.toDateString() ? 'ontem' : 'em ' + d.toLocaleDateString('pt-BR');
  return date + ' às ' + d.toLocaleTimeString('pt-BR', {hour:'2-digit',minute:'2-digit'});
}

export async function recover(shell: Workbench, notify: Notifier) {
  const root = project.root;
  if (!root) return;
  const start = key(root,'');
  for (const id of Object.keys(localStorage).filter(k => k.startsWith(start))) {
    if (project.root !== root) return;
    const path = id.slice(start.length);
    if (!path || path.split('/').some(x => !x || x === '..' || x === '.')) continue;
    const data = localStorage.getItem(id);
    if (!data) continue;
    let draft: Draft;
    try { draft = JSON.parse(data); if (typeof draft.text !== 'string') continue; } catch { continue; }
    const current = await vfs.readText(project.abs(path)).catch(() => null);
    const text = current?.replace(/\r\n/g,'\n');
    if (text === draft.text) { clearDraft(root,path,text); continue; }
    const copy = text != null && checksum(text) !== draft.base;
    const restore = await new Promise<boolean | null>(resolve => {
      const {box,close} = modal({title:'Recuperar trabalho', cancel:()=>resolve(null)});
      const finish=(choice:boolean) => { close(); resolve(choice); };
      box.classList.add('recovery');
      box.append(h('img',{src:'./brand/empty-recover.svg',alt:'',width:160}),
        h('h2',{class:'row gap'},icon('recover'),'Recuperar trabalho?'),h('p',null,'Encontramos alterações não salvas de ' + when(draft.time) + '.'),
        h('b',null,path),h('pre',null,draft.text.slice(0,320)),
        copy ? h('p',{class:'muted'},'O original também mudou. Vamos recuperar sua edição em uma cópia.') : '',
        h('div',{class:'row gap'},h('button',{class:'btn ghost err',onclick:()=>finish(false)},'Descartar'),
          h('button',{class:'btn primary',onclick:()=>finish(true)},copy ? 'Restaurar cópia' : 'Restaurar')));
    });
    if (project.root !== root || localStorage.getItem(id) !== data) continue;
    if (restore === false) { localStorage.removeItem(id); continue; }
    if (!restore) continue;
    try {
      let target = path;
      const disk = await vfs.readText(project.abs(path)).catch(() => null);
      if (copy || disk !== current) {
        let i = 1;
        do { target = path.replace(/(\.[^./]+)?$/, '-recuperado-' + i++ + '$1'); } while (await vfs.exists(project.abs(target)));
      }
      if (project.root !== root) return;
      await vfs.write(project.abs(target), current?.includes('\r\n') ? draft.text.replace(/\n/g,'\r\n') : draft.text);
      if (project.root !== root) return;
      await shell.openFile(target,{asText:true});
      clearDraft(root,path,draft.text);
      notify.info('Alterações restauradas em ' + target);
    } catch (e) { notify.error('Não foi possível restaurar. O rascunho foi mantido. ' + String(e)); }
  }
}
