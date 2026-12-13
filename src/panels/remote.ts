import JSZip from 'jszip';
import qrcode from 'qrcode-generator';
import { events } from '../core/events';
import { vfs } from '../core/fs';
import { preview } from '../core/preview-controller';
import { project } from '../core/project';
import type { PanelContribution } from '../core/types';
import { h, icon, fill } from '../ui/dom';
import { emptyState } from '../ui/empty';

type Session = {id:string; owner:string; link:string};
type Peer = {name:string; tag:string; state:string; online:boolean};
const allowed = /\.(lua|cs|csproj|glsl|frag|vert|hlsl|fx|png|jpg|jpeg|gif|webp|bmp|tga|atlas|anim|json|tmx|tsx|xml|wav|mp3|ogg|opus|flac|m4a|ttf|otf|woff2?|fnt|txt|csv|dat|obj|mgcb|xnb)$/i;
const privateFile = /(^|\/)(\.|secrets?[.\/]|credentials?[.\/]|google-services\.|tokens?[.\/]|passwords?[.\/]|keystore[.\/]|build\/|bin\/|obj\/|keys?\/)/i;

async function request(action:string, room?:Session, body?:Blob) {
  const response=await fetch('./_gameide/remote/'+action, {method:'POST',body,
    headers:{'x-gameide':'preview','x-room-id':room?.id||'','x-room-key':room?.owner||''},
    keepalive:action==='close',signal:AbortSignal.timeout(20000)});
  if (response.status===410) throw Error('Sessão encerrada. Inicie outra sessão.');
  if (response.status===413) throw Error('O jogo excede o limite de 32 MB da sessão.');
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw Error('Abra o GameIDE pelo servidor web local com preview remoto habilitado.');
  return response.json();
}

export const remotePanel:PanelContribution = {
  id:'remote',title:'Preview remoto',location:'more',order:52,icon:'qr',
  mount(el,ctx) {
    const body=h('div',{class:'panel-scroll remote-box'});
    el.append(body);
    const note=h('p',{class:'msg',role:'status'});
    const peers=h('div');
    const auto=h('input',{type:'checkbox',checked:true});
    const update=h('button',{class:'btn',onclick:()=>void publish()},icon('reload'),'Atualizar jogo');
    let room:Session|undefined, heartbeat:number|undefined, delayed:number|undefined;
    let generation=0, busy=false, queued=false;
    const status=(message:string,err=false)=>{note.className=err?'msg error':'msg';note.textContent=message;};
    const refresh = async () => {
      const active=room;
      if (!active) return;
      try {
        const response:{devices:Peer[]}=await request('status',active);
        if (active!==room) return;
        fill(peers,h('h2',null,'Aparelhos ('+response.devices.filter(d=>d.online).length+')'),
          !response.devices.length && h('p',{class:'muted'},'Aguardando a primeira conexão…'),
          ...response.devices.map(d=>h('div',{class:'set-row'},icon('remote-device'),
            h('span',null,d.name+' '+d.tag.slice(-4)),h('b',{class:!d.online?'muted':d.state==='Erro'?'err':'online'},d.online?d.state:'Desconectado'))));
      } catch(e) { if(active===room) {status(String(e),true);peers.replaceChildren();} }
    };
    async function publish() {
      if (busy) {queued=true;return;}
      const active=room, root=project.root;
      if (!active || !root || !project.manifest) return;
      status('Preparando arquivos…');
      busy=true;update.disabled=true;
      try {
        const zip=new JSZip();
        const {name,framework,entry,orientation,version}=project.manifest;
        zip.file('gameide.json',JSON.stringify({name,framework,entry,orientation,version,resolution:preview.effectiveResolution(),settings:{}}));
        let size=0;
        for (const path of await vfs.walk(root)) {
          if(active!==room || root!==project.root) return;
          const rel=project.rel(path);
          if (!allowed.test(rel) || privateFile.test(rel) || rel==='gameide.json') continue;
          const bytes=await vfs.readBinary(path);
          size+=bytes.length;
          if (size>32*1024*1024) throw Error('O projeto excede 32 MB.');
          zip.file(rel,bytes);
        }
        if (!zip.file(entry)) throw Error('Arquivo de entrada indisponível.');
        const blob=await zip.generateAsync({type:'blob'});
        if (active!==room) return;
        const data=await request('publish',active,blob);
        if (active===room) status('Versão '+data.revision+' pronta às '+new Date().toLocaleTimeString('pt-BR')+'.');
      } catch(e) { if(active===room) status('Falha na atualização. '+String(e),true); }
      finally {
        if (active===room) {
          busy=false;update.disabled=false;
          if (queued) { queued=false; void publish(); }
        }
      }
    }
    function close() {
      generation++;
      clearInterval(heartbeat);clearTimeout(delayed);
      if (room) void request('close',room).catch(()=>{});
      room=undefined;busy=false;queued=false;update.disabled=false;
      initial();
    }
    async function start() {
      const started=++generation;
      fill(body,h('p',{role:'status'},'Iniciando a sessão…'));
      try {
        await ctx.workbench.saveAll();
        const current:Session=await request('new');
        if (generation!==started) {void request('close',current);return;}
        room=current;
        const qr=qrcode(0,'M');
        qr.addData(current.link);
        qr.make();
        const local=['127.0.0.1','localhost','[::1]'].includes(new URL(current.link).hostname);
        const link=h('input',{class:'input',readOnly:true,value:current.link,'aria-label':'Link do jogo',onclick:()=>link.select()});
        fill(body,h('h2',null,local?'Sessão neste computador':'Leia o código no outro aparelho'),
          h('p',{class:'muted'},local?'Para conectar outro aparelho, inicie o servidor com acesso à rede local.':'Conecte os dois aparelhos à mesma rede Wi-Fi.'),
          h('img',{class:'preview-qr',src:qr.createDataURL(6,24),alt:'QR de acesso ao jogo'}),
          h('div',{class:'row'},link,h('button',{class:'tb-btn',title:'Copiar link',onclick:async()=>{
            try {await navigator.clipboard.writeText(link.value);ctx.notify.info('Link copiado.');}
            catch {link.select();ctx.notify.info('Link selecionado. Copie o texto.');}
          }},icon('copy'))),note,peers,
          h('label',{class:'set-row'},h('span',null,'Atualizar ao salvar'),auto),
          h('div',{class:'row'},update,h('button',{class:'btn ghost err',onclick:close},'Encerrar sessão')));
        heartbeat=window.setInterval(()=>void refresh(),2400);
        void refresh();await publish();
      } catch(e) {if(started===generation) {close();status('Não foi possível abrir o preview. '+String(e),true);}}
    }
    function initial() {
      status('');
      fill(body,emptyState('remote','Jogue em outra tela','Abra uma sessão temporária para testar o jogo no navegador de outro aparelho.','Criar código QR',()=>void start()),note,
        h('section',null,h('h2',null,'Antes de compartilhar'),
          h('p',{class:'muted'},'Quem tiver o link poderá ler o código e os assets do jogo enquanto a sessão estiver aberta. Use uma rede de confiança e retire dados privados do projeto.'),
          h('details',null,h('summary',null,icon('wifi'),' Como conectar pelo Wi-Fi'),h('p',null,'No computador, gere o app web e inicie o preview na rede local. Abra o GameIDE nesse servidor e leia o QR com o celular.'),
            h('pre',null,'npm run build\nnpm run preview -- --host 0.0.0.0'))));
    }
    const saved=events.on('fs:changed',({path})=>{
      if(!room || !auto.checked || !project.root || !path.startsWith(project.root+'/') || privateFile.test(project.rel(path))) return;
      clearTimeout(delayed);delayed=window.setTimeout(()=>void publish(),400);
    });
    const closed=events.on('project:closed',close);
    window.addEventListener('pagehide',close);
    initial();
    return {dispose(){close();saved.dispose();closed.dispose();window.removeEventListener('pagehide',close);}};
  }
};
