import { Pixels, tiny, paint as p, vale, sheet, json, sparkle } from './pixels.mjs';
import { text } from './letters.mjs';
import { portrait } from './portraits.mjs';

const rows=[
  ['estacao','primavera','verao','outono','inverno','dia','noite'],
  ['clima','sol','chuva','tempestade','nublado','neve','vento'],
  ['status','moeda','coracao','meio_coracao','sem_coracao','energia','hora'],
  ['colheita','maca','cenoura','morango','peixe','semente','flor'],
  ['kit','enxada','regador','machado','picareta','vara','mapa'],
  ['menu','pausa','voltar','sair','confirmar','cancelar','loja'],
];

function symbol(name){
  const c=new Pixels(16,16),p=tiny;
  const sun=(x,y,r)=>{
    for(let i=0;i<8;i++){
      const a=Math.PI*i/4;
      c.dot(x+Math.cos(a)*(r+2),y+Math.sin(a)*(r+2),p.honey);
    }
    c.oval(x,y,r,r,p.honey);c.oval(x-1,y-1,r-1,r-1,p.gold);
    c.dot(x-1,y-2,p.white);
  };
  const cloud=()=>{
    c.oval(5,7,3,2,p.light);c.oval(8,6,3,3,p.cream);c.oval(11,7,2,2,p.light);
    c.box(4,7,8,2,p.white); c.box(4,9,8,1,p.steel);
  };
  const flower=(x,y,petal)=>{
    for(const [u,v] of [[-3,0],[0,3],[3,0],[0,-3]]) c.oval(x+u,y+v,2,2,petal);
    c.oval(x,y,2,2,p.honey);c.box(x-1,y-1,2,2,p.gold);
  };
  const leaf=(x,y)=>{c.box(x-1,y,2,3,p.pine); c.box(x+1,y-1,3,2,p.fern); c.dot(x+3,y-2,p.lime);};
  switch(name){
    case 'primavera':flower(7,7,p.coral);break;
    case 'flor':c.box(7,7,2,7,p.pine);c.box(9,10,3,2,p.grass);flower(7,6,p.cream);break;
    case 'verao':case 'sol':case 'dia':sun(7,7,4);break;
    case 'outono':
      c.polygon([[2,9],[5,4],[13,2],[12,9],[8,13],[4,12]],p.orange);
      c.line(3,13,11,5,p.umber);c.line(5,6,10,4,p.honey);break;
    case 'inverno':
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3;
        c.line(7,7,Math.round(7+Math.cos(a)*6),Math.round(7+Math.sin(a)*6),p.ice);
        c.box(7+Math.round(Math.cos(a)*4),7+Math.round(Math.sin(a)*4),2,2,p.aqua);
      }
      c.box(6,6,3,3,p.white);break;
    case 'noite':
      c.oval(7,7,5,5,p.gold);c.oval(10,5,4,4,0); sparkle(c,12,4,1,p.cream);break;
    case 'nublado':sun(10,5,3);cloud();break;
    case 'chuva':case 'neve':
      cloud();for(let i=0;i<3;i++) c.line(5+3*i,11,4+3*i,13,name==='neve'?p.white:p.aqua);break;
    case 'tempestade':
      cloud();c.polygon([[8,7],[5,11],[8,11],[6,14],[11,9],[8,9],[10,7]],p.gold);break;
    case 'vento':
      c.path([[3,6],[10,6],[11,4],[10,3],[8,3]],p.ice);
      c.path([[2,9],[12,9],[13,10],[12,12],[10,12]],p.aqua);break;
    case 'moeda':
      c.oval(7,8,5,5,p.copper);c.oval(7,7,5,5,p.honey);c.oval(7,7,4,4,p.gold);
      c.oval(7,7,3,3,p.honey);c.box(6,5,2,5,p.gold);c.box(4,4,2,1,p.white);break;
    case 'coracao':case 'meio_coracao':case 'sem_coracao':
      c.sprite(2,3,['.RRR...RRR.','RCCRR.RCCRR','RWRRRRRRRRR','RRRRRRRRRRD','.RRRRRRRRD.','..RRRRRRD..','...RRRRD...','....RRD....','.....D.....'],{R:p.red,D:p.wine,C:p.coral,W:p.white});
      if(name!=='coracao'){
        for(let i=0;i<c.data.length;i++) if(c.data[i] && (name==='sem_coracao'||i%16>7)) c.data[i]=p.sand;
      }
      break;
    case 'energia':c.polygon([[8,1],[3,9],[7,9],[6,14],[13,6],[9,6],[11,1]],p.gold);c.line(5,8,9,3,p.honey);break;
    case 'hora':
      c.oval(7,7,6,6,p.copper);c.oval(7,7,5,5,p.cream);
      c.path([[7,3],[7,7],[10,9]],p.ink);c.dot(7,7,p.red);break;
    case 'maca':
      c.oval(6,9,4,4,p.red);c.oval(10,9,3,4,p.red);c.box(5,11,7,2,p.wine); c.box(4,7,2,2,p.peach);leaf(8,3);break;
    case 'morango':
      c.polygon([[3,6],[10,4],[13,7],[8,14],[4,11]],p.red);
      for(let i=0;i<6;i++) c.dot(5+i%3*2+Math.floor(i/3),7+Math.floor(i/3)*2,p.gold);
      c.box(5,4,6,2,p.grass);leaf(8,3);break;
    case 'cenoura':
      c.polygon([[2,14],[5,5],[9,5],[11,8],[9,11]],p.orange);
      c.line(4,11,7,6,p.honey);c.line(7,8,8,9,p.brick);
      c.line(9,6,10,2,p.fern);c.line(10,6,14,4,p.grass);c.box(11,2,2,3,p.fern);break;
    case 'peixe':
      c.polygon([[1,5],[5,7],[8,4],[12,5],[14,8],[11,10],[8,11],[5,9],[1,11]],p.blue);
      c.box(7,7,6,3,p.aqua);c.box(7,9,5,2,p.cream);c.dot(11,7,p.ink);break;
    case 'semente':
      c.box(3,3,10,10,p.cream);c.box(3,3,10,2,p.red);c.box(3,12,10,2,p.copper);
      c.oval(7,8,2,2,p.umber);c.box(8,6,3,2,p.fern);break;
    case 'enxada':case 'machado':case 'picareta':
      c.line(3,13,11,5,p.umber);c.line(3,12,11,4,p.copper);
      if(name==='machado'){
        c.polygon([[6,3],[10,2],[14,6],[13,11],[9,8]],p.steel);
        c.line(13,5,13,9,p.light);c.line(14,6,13,10,p.white);
      }else if(name==='picareta'){
        c.path([[4,2],[8,2],[13,7],[13,11]],p.light);c.line(7,3,12,8,p.steel);
        c.box(9,4,2,2,p.slate);
      }else{
        c.line(7,2,13,8,p.steel); c.line(9,3,14,8,p.light); c.box(11,8,3,2,p.slate);
      }
      break;
    case 'regador':
      c.oval(5,7,3,4,p.steel);c.oval(5,7,2,3,0);
      c.box(3,6,8,7,p.blue); c.box(3,6,8,2,p.aqua);c.box(3,11,8,2,p.navy);
      c.line(9,10,13,6,p.steel);c.line(10,10,14,6,p.ice);c.line(12,4,14,6,p.light);
      c.box(5,8,2,2,p.ice); break;
    case 'vara':
      c.path([[2,13],[7,5],[10,3],[13,4]],p.copper);c.line(13,4,13,11,p.light);
      c.box(12,10,2,3,p.red); c.box(12,10,2,1,p.white);
      c.oval(5,11,2,2,p.steel);c.dot(5,11,p.ink); break;
    case 'mapa':
      c.polygon([[2,4],[5,2],[9,4],[13,2],[13,11],[9,13],[5,11],[2,13]],p.cream);
      c.line(5,3,5,11,p.sand);c.line(9,4,9,12,p.sand);
      c.line(4,9,10,5,p.teal);c.line(8,4,11,7,p.red); c.line(11,4,8,7,p.red); break;
    case 'pausa': c.box(4,3,3,10,p.cream); c.box(9,3,3,10,p.cream);break;
    case 'voltar':c.polygon([[2,7],[7,2],[7,5],[12,5],[14,8],[14,12],[10,9],[7,9],[7,12]],p.gold);break;
    case 'sair':c.box(2,2,8,12,p.copper);c.box(6,7,7,2,p.cream);c.polygon([[10,4],[14,8],[10,11]],p.cream);break;
    case 'confirmar':
      for(let i=0;i<3;i++) c.path([[3,7+i],[6,10+i],[13,3+i]],p.grass);break;
    case 'cancelar':
      for(let i=0;i<3;i++){c.line(3+i,3,11+i,12,p.red);c.line(3+i,12,11+i,3,p.red);}break;
    case 'loja':
      c.box(3,6,10,7,p.cream);c.box(8,8,3,5,p.umber);c.box(4,8,3,3,p.blue);
      for(let i=0;i<4;i++) c.box(2+3*i,3,3,4,i%2?p.cream:p.red);
      break;
    default:throw new Error(name);
  }
  return c.outline();
}

function slab(c,x,y,w,h,col,r=2){
  c.box(x+r,y,w-2*r,h,col);c.box(x,y+r,w,h-2*r,col);
  if(r>=2) c.box(x+1,y+1,w-2,h-2,col);
}
export function frame(w,h,style='papel'){
  const c=new Pixels(w,h);
  const [body,edge,shadow]={
    papel:[p.cream,p.sand,p.copper],madeira:[p.copper,p.sand,p.umber],folha:[p.pine,p.teal,p.fir],
    encaixe:[p.oat,p.sand,p.clay],ativo:[p.cream,p.gold,p.honey],ceu:[p.navy,p.blue,p.storm],
  }[style];
  slab(c,0,0,w,h,p.ink);slab(c,1,1,w-2,h-2,shadow);slab(c,1,1,w-2,h-4,edge);slab(c,2,3,w-4,h-7,body);
  c.box(3,1,w-6,1,style==='folha'?p.grass:p.cream);
  c.dot(2,2,p.gold);c.dot(w-3,2,p.gold);
  if(style==='papel'){
    c.box(3,h-4,w-6,1,p.oat);
    for(let x of [3,w-4]) for(let y of [3,h-5]) c.dot(x,y,p.clay);
  }
  return c;
}
export function tag(str,w,style='folha'){
  const c=frame(w,19,style);text(c,str,Math.floor(w/2),6,style==='ativo'||style==='madeira'?p.ink:p.cream,1,true);return c;
}
function slots(cols,lines,selection=-1){
  const c=frame(cols*20+10,lines*20+10,'madeira');
  for(let i=0;i<cols*lines;i++) c.stamp(frame(20,20,i===selection?'ativo':'encaixe'),5+i%cols*20,4+Math.floor(i/cols)*20);
  return c;
}
function dialogue(){
  const blank=frame(286,64);
  blank.stamp(frame(54,55,'madeira'),5,4);
  blank.stamp(frame(82,18,'folha'),64,4);
  blank.polygon([[266,50],[274,50],[270,54]],p.clay);
  blank.save(vale,'ui/dialogo');
  blank.stamp(portrait(2,1),8,7);text(blank,'Iara',105,10,p.cream,1,true);
  text(blank,'O orvalho chegou mais cedo!',65,29);
  text(blank,'Vamos regar o pomar?',65,42);
  return blank;
}
function pause(){
  const c=frame(132,142);
  c.stamp(tag('Pausa',104),14,7); c.stamp(symbol('pausa'),20,8);
  ['Continuar','Mochila','Mapa','Salvar e sair'].forEach((s,i)=>c.stamp(tag(s,110,i===0?'ativo':'madeira'),11,34+i*24));
  c.stamp(symbol('voltar'),16,35); return c;
}
function market(){
  const c=frame(234,148);
  c.stamp(tag('Mercearia da vila',152),8,8);c.stamp(symbol('loja'),15,9);
  c.stamp(symbol('moeda'),169,10);text(c,'326',189,14);
  const list=[['semente','Sementes',12],['maca','Maçã',24],['cenoura','Cenoura',18],['regador','Regador',180]];
  list.forEach(([id,name,cost],i)=>{
    const top=32+i*22;
    c.stamp(frame(136,21,i===0?'ativo':'encaixe'),8,top);c.stamp(symbol(id),12,top+1);
    text(c,name,34,top+7);c.stamp(symbol('moeda'),97,top+2);text(c,''+cost,116,top+7);
  });
  c.stamp(portrait(2,1),162,33);text(c,'Iara',187,87,p.umber,1,true);
  c.stamp(tag('Comprar',78),147,101);text(c,'Vender',34,128);text(c,'Voltar',172,128);
  return c;
}
function energy(value){
  const c=frame(98,18,'madeira');c.box(17,5,75,7,p.ink);
  const width=Math.round(73*value);
  c.box(18,6,width,5,p.fern);c.box(18,6,width,3,p.grass);
  for(let x=26;x<91;x+=9) c.box(x,6,1,5,p.ink);
  c.stamp(symbol('energia'),2,1);return c;
}
export function kit(){
  const icons=sheet(vale,'ui/icones',rows.map(([name,...states])=>({name,states,fps:1,mode:'once',cells:states.map(symbol)})));
  const metadata={unit:'px',slices:{},inventory:{columns:6,rows:6,slotSize:20,origin:[5,4]},hotbar:{columns:10,slotSize:20,origin:[5,4]},
    energy:{origin:[18,6],size:[73,5]},clock:{timeOrigin:[24,10]},dialogue:{portrait:[8,7],nameCenter:[105,10],text:[65,29]}};
  for(const style of ['papel','madeira','folha','encaixe','ativo','ceu']){
    const file='ui/'+style;
    frame(20,20,style).save(vale,file);
    metadata.slices[style+'.png']={left:5,top:5,right:5,bottom:6};
  }
  json(vale,'ui/layout',metadata);
  const bar=slots(10,1),bag=slots(6,6),dialog=dialogue(),shop=market(),menu=pause(),gauge=energy(.72);
  bar.save(vale,'ui/hotbar');bag.save(vale,'ui/inventario');
  menu.save(vale,'ui/pausa');shop.save(vale,'ui/loja');gauge.save(vale,'ui/energia');
  energy(0).save(vale,'ui/energia-vazia'); energy(1).save(vale,'ui/energia-cheia');
  const clock=frame(100,26);clock.stamp(symbol('hora'),5,4);clock.save(vale,'ui/relogio');
  text(clock,'06:35',24,10);clock.stamp(symbol('primavera'),61,5);clock.stamp(symbol('sol'),78,5);
  for(const name of ['moeda','coracao','primavera','verao','outono','inverno','sol','chuva','tempestade']) symbol(name).save(vale,'ui/'+name);
  const items=['enxada','regador','machado','picareta','vara','mapa','semente','maca','peixe','flor','cenoura','morango'];
  items.forEach((name,i)=>{
    if(i<10){
      const x=5+20*i;
      if(i===1) bar.stamp(frame(20,20,'ativo'),x,4);
      bar.stamp(symbol(name),x+2,5);
    }
    bag.stamp(symbol(name),7+i%6*20,5+Math.floor(i/6)*20);
  });
  const c=new Pixels(540,286,0x23483e);
  c.stamp(bag,9,11);c.stamp(menu,147,6);c.stamp(shop,294,5);
  c.stamp(bar,11,159);c.stamp(clock,228,161);c.stamp(gauge,338,165);
  for(let i=0;i<5;i++) c.stamp(symbol(['coracao','coracao','coracao','meio_coracao','sem_coracao'][i]),444+i*16,166);
  c.stamp(dialog,10,204);
  for(let i=0;i<2;i++) for(let j=0;j<3;j++) for(let x=0;x<6;x++){
    const name=rows[i*3+j][x+1];
    c.stamp(symbol(name),303+i*114+x*18,209+j*20);
  }
  return c;
}
