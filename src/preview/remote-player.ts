import JSZip from 'jszip';
import { WebTransport } from './web-transport';

const article=document.querySelector('article')!;
const text=document.querySelector('p')!;
const retry=document.querySelector('button')!;
const game=new WebTransport();
const [id,key]=location.hash.slice(1).split('.');
const client=Array.from(crypto.getRandomValues(new Uint8Array(8))).map(v=>v.toString(16).padStart(2,'0')).join('');
const device=navigator.userAgent.match(/iPhone|iPad|Android|Windows|Macintosh|Linux/)?.[0] || 'Navegador';
let revision=0,state='Carregando';
const show = (message:string,allow=false) => {
  text.textContent=message;
  article.hidden=false;
  retry.hidden=!allow;
};
async function sync() {
  if (!id || !key) {show('Este link está incompleto. Leia o QR novamente.');return;}
  try {
    const response=await fetch('./_gameide/remote/join',{method:'POST',headers:{
      'x-gameide':'preview','x-room-id':id,'x-room-key':key,'x-client-id':client,'x-revision':String(revision),
      'x-device':device,'x-state':state},signal:AbortSignal.timeout(10000)});
    if ([403,410].includes(response.status)) {game.dispose();show('Sessão encerrada. Peça um novo QR.');return;}
    if (!response.ok) throw Error('Não foi possível entrar na sessão.');
    if (response.status!==204) {
      const zip=await JSZip.loadAsync(await response.arrayBuffer());
      const manifest=JSON.parse(await zip.file('gameide.json')!.async('string'));
      const files=new Map<string,Uint8Array>();
      for (const f of Object.values(zip.files)) if (!f.dir) files.set(f.name,await f.async('uint8array'));
      state='Carregando';
      show('Abrindo '+manifest.name+'…');
      await game.boot({files,framework:manifest.framework,manifest,resolution:manifest.resolution,breakpoints:[],debug:false,stopOnEntry:false},{
        el:document.getElementById('player')!,onMessage(m) {
          if(m.type==='runtime' && m.event.type==='started') {article.hidden=true;state='Rodando';}
          if(m.type==='runtime' && m.event.type==='error' && m.event.fatal) {
            state='Erro';show(m.event.message.split('\n')[0]);
          }
        }});
      revision=Number(response.headers.get('X-Revision'));

    }
    setTimeout(sync,1600);
  } catch {
    state='Sem rede';
    show('Conexão interrompida. Confira a rede e tente novamente.',true);
  }
}
retry.onclick=()=>{retry.hidden=true;revision=0;void sync();};
void sync();
