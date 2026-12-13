// Executar na raiz com node scripts/game-art/build.mjs
import { Pixels, paint as p, tiny, vale, sheetPreview, save, json } from './pixels.mjs';
import { farmerSheet } from './cartographer.mjs';
import { cast, portraitSheet } from './portraits.mjs';
import { kit } from './kit.mjs';
import { effectSheet } from './effects.mjs';
import { titles } from './titles.mjs';
import { text } from './letters.mjs';

const hero=farmerSheet(),portraits=portraitSheet(),ui=kit(),effects=effectSheet(),covers=titles();
const names=['Lia','Bento','Iara','Tomé','Bia','Lume','Nilo'];
json(vale,'elenco',{image:'retratos.png',cellSize:48,expressions:['neutro','feliz','triste'],
  characters:cast.map(([id,occupation],row)=>({id,name:names[row],occupation,row}))});
save(vale,'paleta.hex',[...new Set(Object.values(tiny))].map(c=>c.toString(16).padStart(6,'0')).join('\n')+'\n');
hero.zoom(4).save(sheetPreview,'movimento');
portraits.zoom(3).save(sheetPreview,'retratos');
effects.zoom(5).save(sheetPreview,'efeitos');
ui.zoom(2).save(sheetPreview,'interface');
covers.zoom(3).save(sheetPreview,'titulos');

function fragment(source,x,y,w,h){
  const out=new Pixels(w,h);out.stamp(source,-x,-y);return out;
}
const board=new Pixels(1024,932,0x111925);
const head=0x71e1ae;
text(board,'Arte dos jogos',16,15,p.cream,2);
text(board,'GameIDE / CC0',1008-74,20,head);
for(let i=0;i<3;i++) board.stamp(fragment(covers,0,i*186,320,180),16+i*336,45);
text(board,'Vale do Orvalho',16,246,head,2);
text(board,'Expressões',219,252,p.light);
text(board,'Efeitos',786,246,head,2);
for(let i=0;i<cast.length;i++){
  const x=16+i*104;
  text(board,names[i],x+48,278,p.cream,1,true);
  for(let j=0;j<3;j++){
    const y=294+j*96;
    board.box(x,y,96,96,i%2===0?0x283348:0x243044);
    board.stamp(fragment(portraits,j*48,i*48,48,48),x,y,2);
  }
}
for(let j=0;j<5;j++){
  const y=278+j*63;
  text(board,['Orvalho','Poeira','Gotas','Folhas','Colheita'][j],786,y,p.cream);
  board.box(786,y+14,222,42,0x283348);
  for(let i=0;i<6;i++) board.stamp(fragment(effects,i*16,j*16,16,16),788+i*37,y+19,2);
}
text(board,'Movimento',16,607,head,2);text(board,'Interface',468,607,head,2);
for(let j=0;j<10;j++){
  const x=16+224*(j%2),y=637+Math.floor(j/2)*52;
  text(board,['Parada','Andar','Regar','Carpir','Colher','Machado','Picareta','Lançar','Recolher','Dormir'][j],x,y,p.cream);
  board.box(x,y+12,208,36,0x283348);
  board.stamp(fragment(hero,0,(j*4+[0,3,1,1,0,1,0,1,3,1][j])*16,96,16),x+8,y+14,2);
}
board.stamp(ui,468,630);
board.save(sheetPreview,'prancha');

// Também disponível como gerador independente da arte de mundo.
await import('./worlds/build.mjs');
