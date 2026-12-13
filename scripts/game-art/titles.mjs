import {join} from 'node:path';
import { Pixels, paint as p, games, json, sparkle } from './pixels.mjs';
import { text, titleLetters } from './letters.mjs';
import { orchard } from './orchard.mjs';
import { islands } from './paper.mjs';
import { keep } from './citadel.mjs';

const gamesArt=[
  {id:'vale-do-orvalho',title:'Vale do Orvalho',first:'Vale do',last:'Orvalho',art:orchard,style:'orchard',
    fill:p.cream,shade:p.honey,edge:p.white,outline:p.pine,accent:p.gold,back:p.fir},
  {id:'ecos-de-sumire',title:'Ecos de Sumirê',first:'Ecos de',last:'Sumirê',art:islands,style:'paper',
    fill:p.cream,shade:p.coral,edge:p.white,outline:0x583253,accent:p.ice,back:0x34274d},
  {id:'coroa-de-ferrugem',title:'Coroa de Ferrugem',first:'Coroa de',last:'Ferrugem',art:keep,style:'iron',
    fill:p.honey,shade:p.copper,edge:p.gold,outline:0x211b31,accent:p.oat,back:0x191728},
];

function leaf(c,x,y,flip){
  const a=new Pixels(18,15);
  a.polygon([[1,2],[12,3],[16,7],[16,12],[9,12],[4,9]],p.fern);
  a.polygon([[1,2],[12,3],[16,7],[16,10],[8,6]],p.lime);
  a.line(5,5,16,12,p.pine);
  c.stamp(flip?a.outline(p.pine).flip():a.outline(p.pine),x,y);
}
function dew(c,x,y){
  const a=new Pixels(15,20);
  a.polygon([[7,1],[13,11],[12,15],[7,18],[2,15],[1,11]],p.blue);
  a.oval(7,12,5,4,p.teal);
  a.oval(7,10,5,4,p.aqua);a.line(3,10,6,6,p.white);a.dot(4,12,p.ice);
  c.stamp(a.outline(p.pine),x-7,y);
}
function crown(c,x,y){
  const a=new Pixels(39,23);
  a.polygon([[1,6],[11,12],[18,1],[25,12],[36,6],[33,19],[5,19]],p.copper);
  a.polygon([[1,6],[11,12],[18,1],[25,12],[36,6],[33,16],[5,16]],p.honey);
  a.path([[1,6],[11,12],[18,1],[25,12],[36,6]],p.gold);
  a.box(4,17,31,2,p.gold);a.box(6,20,27,1,p.honey);
  a.polygon([[18,8],[22,13],[18,18],[14,13]],p.umber);
  a.polygon([[18,9],[21,13],[18,16],[16,13]],p.red);a.dot(18,11,p.cream);
  for(let u of [7,29]) a.oval(u,14,1,1,p.cream);
  c.stamp(a.outline(0x191728),x-18,y);
}
function composeLogo(theme){
  const {first,last,style,fill,shade,outline,edge,accent,back}=theme;
  const top=titleLetters(first,2,accent,shade,outline,edge,style);
  const main=titleLetters(style==='paper'?'Sumire':last,style==='paper'?5:4,fill,shade,outline,edge,style);
  const c=new Pixels(220,84);
  if(style==='orchard'){
    for(let flip of [false,true]){
      leaf(c,flip?153:49,24,flip);leaf(c,flip?190:12,43,flip);
      leaf(c,flip?159:42,14,flip);leaf(c,flip?186:16,61,flip);
    }
    c.path([[38,71],[89,75],[104,73],[111,77],[127,74],[132,75],[181,71]],p.pine);
    c.path([[50,71],[89,74],[104,72],[111,76],[127,73],[132,74],[169,71]],p.lime);
    dew(c,110,1);
  }else if(style==='paper'){
    for(let k=0;k<3;k++){
      const y=28-k*4;
      c.polygon([[17+12*k,y],[53+3*k,y-1],[64,y+2],[28+12*k,y+1]],outline);
      c.polygon([[205-12*k,y],[165-3*k,y-1],[156,y+2],[190-12*k,y+1]],outline);
    }
    c.polygon([[14,74],[93,73],[202,71],[164,76],[41,79]],outline);
    c.polygon([[23,75],[196,72],[160,74],[38,77]],p.coral);
    c.polygon([[103,7],[110,0],[117,7],[110,14]],outline);
    c.polygon([[106,7],[110,3],[114,7],[110,11]],p.ice);
    sparkle(c,26,31,2,p.cream);sparkle(c,182,11,2,p.cream);
  }else{
    for(const sign of [-1,1]){
      for(let k=0;k<5;k++){
        const x=110+sign*(52+k*9),y=27-k%2;
        c.oval(x,y,6,3,back);c.oval(x,y,4,1,p.copper);c.box(x-2,y,5,1,p.ink);
      }
    }
    c.box(21,71,178,6,outline);c.box(23,72,174,2,p.copper);
    for(let x=26;x<198;x+=14)c.box(x,72,2,2,p.gold);
    crown(c,110,1);
  }
  c.stamp(top,Math.floor((220-top.w)/2),style==='iron'?14:12);
  c.stamp(main,Math.floor((220-main.w)/2),style==='paper'?23:25);
  if(style==='paper'){
    c.polygon([[173,35],[182,26],[193,35],[188,36],[182,32],[177,36]],outline);
    c.path([[176,34],[182,29],[190,34]],edge); c.path([[177,34],[182,30],[189,34]],p.cream);
  }
  if(style==='orchard'){
    dew(c,110,66);sparkle(c,30,38,2,p.white);sparkle(c,182,32,2,p.white);
  }
  if(style==='iron'){
    sparkle(c,20,43,2,p.cream);sparkle(c,182,67,2,p.cream);
  }
  return c;
}
function button(theme){
  const {style,accent,outline,back}=theme;
  const c=new Pixels(124,20);
  c.box(5,0,114,20,back);c.box(3,2,118,16,back);
  c.box(1,5,122,10,back); c.box(0,9,124,2,accent);
  c.box(6,1,112,16,accent);c.box(4,3,116,12,accent);
  c.box(7,2,110,14,outline);c.box(5,4,114,10,outline);
  c.box(4,8,5,2,accent);c.box(115,8,5,2,accent);
  if(style==='iron'){c.box(2,5,2,8,p.copper);c.box(120,5,2,8,p.copper);}
  text(c,'Toque para jogar',62,6,p.cream,1,true);
  return c;
}
export function titles(){
  const board=new Pixels(320,552,p.night);
  for(let i=0;i<gamesArt.length;i++){
    const theme=gamesArt[i],dir=join(games,theme.id,'assets');
    const bg=theme.art(),logo=composeLogo(theme),cta=button(theme);
    if(theme.style==='orchard') orchard(false).save(dir,'pomar');
    const title=new Pixels(320,180);
    const logoPos=[50,3], start=[98,153];
    title.stamp(bg);title.stamp(logo,...logoPos);title.stamp(cta,...start);
    bg.save(dir,'fundo');logo.save(dir,'logo');cta.save(dir,'jogar');title.save(dir,'titulo');
    json(dir,'titulo',{title:theme.title,width:320,height:180,sampling:'nearest',layers:[
      {image:'fundo.png',x:0,y:0},{image:'logo.png',x:logoPos[0],y:logoPos[1]},
      {image:'jogar.png',x:start[0],y:start[1],action:'iniciar',hitbox:[start[0],start[1]-3,cta.w,cta.h+6]},
    ]});
    board.stamp(title,0,i*186);
  }
  return board;
}
