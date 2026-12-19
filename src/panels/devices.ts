import { preview } from '../core/preview-controller';
import { settings } from '../core/settings';
import { h, icon } from '../ui/dom';
import { sheet } from '../ui/sheets';

const devices = [
  {name:'Compacto',width:360,height:640,top:24,bottom:16,shape:'none'},
  {name:'Recorte largo',width:390,height:844,top:47,bottom:34,shape:'notch'},
  {name:'Câmera central',width:360,height:800,top:36,bottom:24,shape:'hole'},
  {name:'Ultralongo 22:9',width:360,height:880,top:44,bottom:24,shape:'pill'},
  {name:'Tablet',width:810,height:1080,top:26,bottom:20,shape:'none'}
];

export function deviceFrame(device: HTMLElement, refresh:()=>void) {
  const bezel = h('div',{class:'bezel',hidden:true,'aria-hidden':'true'},
    h('div',{class:'cutout'}),h('div',{class:'safe-box'}),h('div',{class:'gesture-line'}));
  device.append(bezel);
  let active: typeof devices[number] | undefined;
  function paint() {
    bezel.hidden = !active;
    device.classList.toggle('framed',!!active);
    if (!active) return;
    const r = preview.effectiveResolution();
    const horizontal = r.width > r.height;
    bezel.className = 'bezel ' + active.shape + (horizontal ? ' sideways' : '');
    bezel.style.setProperty('--head', (100 * active.top / active.height) + '%');
    bezel.style.setProperty('--foot', (100 * active.bottom / active.height) + '%');
    bezel.classList.toggle('show-safe', settings.get('device.safe',true));
    bezel.classList.toggle('no-cutout', !settings.get('device.notch',true));
  }
  function choose() {
    const {body,close} = sheet('Moldura do aparelho');
    const pick = (model?:typeof active) => {
      active = model;
      preview.setResolution(model ? {width:model.width,height:model.height} : null, model);
      paint(); refresh(); close();
    };
    const flag = (key:string,label:string,name:string) => h('label',{class:'set-row'},icon(name),h('span',null,label),
      h('input',{type:'checkbox',checked:settings.get(key,true),onchange:(e:Event)=>{
        settings.set(key,(e.target as HTMLInputElement).checked);
        paint();
      }}));
    const orientation = h('select',{class:'input','aria-label':'Orientação'},
      h('option',{value:'portrait'},'Retrato'),h('option',{value:'landscape'},'Paisagem'));
    const r = preview.effectiveResolution();
    orientation.value = r.width > r.height ? 'landscape' : 'portrait';
    const apply = (model?:typeof active) => { preview.landscape = orientation.value === 'landscape'; pick(model); };
    body.append(h('label',{class:'set-row'},icon('rotate'),h('span',null,'Orientação'),orientation),
      flag('device.safe','Exibir área segura','safe-area'),flag('device.notch','Mostrar recorte da câmera','notch'),
      h('p',{class:'muted'},'Medidas simuladas em pixels. Escolha um modelo para aplicar.'),
      ...devices.map(m => h('button',{class:'model-row',onclick:()=>apply(m),'aria-pressed':String(active===m)},
        h('span',{class:'device-mini '+m.shape,style:{aspectRatio:m.width+'/'+m.height}}),
        h('span',null,h('b',null,m.name),h('small',null,m.width+' × '+m.height+' px, margens de '+m.top+' e '+m.bottom+' px')),
        icon(active===m ? 'check':'right'))),
      h('button',{class:'btn ghost',onclick:()=>pick()},'Sem moldura'));
  }
  return {choose,paint,reset(){active=undefined;preview.clearFrameMargins();paint();},get active(){return !!active;}};
}
