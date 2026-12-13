import {Pixels,paint as p,rng,sparkle} from './pixels.mjs';

const dusk=0x34274d,shade=0x584575,iris=0x8766a0,raspberry=0xc45179,coral=0xfa8589,pearl=0xffe8bb;
function shrine(c,x,y,floors,scale=1){
  const u=new Pixels(56,80);
  let h=76;
  for(let level=0;level<floors;level++){
    const r=15-level*2;
    u.box(27-r,h-14,r*2,14,raspberry);u.box(27-r,h-14,r*2,6,shade);
    for(let k=-1;k<=1;k++){
      u.box(24+k*7,h-9,5,7,dusk);
      u.box(25+k*7,h-8,3,5,pearl);
      u.box(25+k*7,h-7,3,2,p.honey);
    }
    u.box(26-r,h-14,2,14,dusk);u.box(27+r,h-14,2,14,dusk);
    u.box(24-r,h-3,r*2+6,1,p.copper);
    u.box(23-r,h-2,r*2+8,2,dusk);
    u.polygon([[27,h-24],[18-r,h-16],[22-r,h-12],[32+r,h-12],[36+r,h-16]],dusk);
    u.polygon([[27,h-24],[21-r,h-16],[23-r,h-15],[31+r,h-15],[33+r,h-16]],shade);
    u.path([[18-r,h-16],[22-r,h-14],[32+r,h-14],[36+r,h-16]],coral);
    u.path([[24-r,h-15],[27,h-22],[30+r,h-15]],iris);
    u.box(25-r,h-12,r*2+3,1,pearl);
    h-=18;
  }
  u.box(26,h-11,2,9,dusk);u.dot(27,h-12,p.cream);
  c.stamp(u,x-27*scale,y-76*scale,scale);
}
function crane(c,x,y,s,mirror=false){
  const a=new Pixels(28,19);
  a.polygon([[1,0],[14,10],[6,12]],pearl);
  a.polygon([[6,12],[13,10],[23,4],[18,14],[13,17]],p.white);
  a.polygon([[9,11],[1,5],[13,8],[18,14]],0xc3b9ec);
  a.polygon([[10,12],[19,1],[17,13],[13,16]],p.white);
  a.polygon([[10,12],[19,1],[13,16]],0xfce2db);
  a.polygon([[17,15],[23,5],[24,6],[19,13]],pearl);
  a.polygon([[23,5],[27,7],[23,7]],p.coral);a.dot(23,6,dusk);
  a.polygon([[13,16],[18,14],[10,12]],0xe9acae);
  c.stamp(mirror?a.flip():a,x,y,s);
}
function islet(c,x,y,r,trees,rand){
  c.oval(x,y-1,r,5,shade);
  c.oval(x,y-4,r-4,4,raspberry);
  c.box(x-r,y,r*2,5,dusk);
  for(let i=0;i<trees;i++){
    const u=x-r+4+rand(r*2-8),h=rand(9)+4;
    c.box(u,y-h-6,2,h+1,dusk); c.oval(u,y-h-7,6,4,iris);c.oval(u-1,y-h-9,5,3,coral);
  }
  c.box(x-r-4,y+4,r*2+12,1,iris);
}
function lantern(c,x,y){
  c.box(x-3,y-6,7,13,dusk);c.oval(x,y,5,6,p.red);c.oval(x,y,3,6,p.orange);
  c.box(x-1,y-5,3,11,pearl);c.box(x-3,y-7,7,2,dusk);c.box(x-3,y+6,7,2,dusk);
  c.box(x-1,y+8,3,3,p.honey); c.box(x,y+11,1,4,p.wine);
}

export function islands(){
  const c=new Pixels(320,180,0xaf91ca),rand=rng(182);
  c.oval(262,55,32,32,coral);c.oval(262,55,29,29,pearl);
  for(let i=0;i<60;i++){
    const x=rand(320),y=rand(77),w=rand(23)+2;
    c.box(x,y,w,1,i%3===0?0xe3c0df:0xc4a4d4);
    if(i%5===0) c.box(x+5,y-2,w+13,1,pearl);
  }
  c.polygon([[0,85],[32,63],[53,84],[70,75],[96,95],[125,68],[147,79],[184,57],[223,83],[238,66],[283,90],[311,65],[319,71],[319,114],[0,114]],iris);
  for(const [x,y] of [[184,57],[238,66],[32,63],[125,68]]){
    c.polygon([[x,y],[x-14,y+14],[x-4,y+7],[x+7,y+12],[x+4,y+5]],shade);
  }
  c.polygon([[0,112],[57,72],[84,89],[106,83],[124,95],[149,86],[176,97],[204,72],[238,97],[271,66],[308,82],[319,79],[319,112]],shade);
  c.box(0,107,320,73,0x635581);
  for(let i=0;i<460;i++){
    const x=rand(320),y=rand(73)+107;
    c.box(x,y,rand(13)+1,1,rand(4)===0?shade:iris);
  }
  for(let i=0;i<80;i++){
    const y=rand(73)+107;
    c.box(225+rand(62),y,3+rand(11),1,i%2?coral:pearl);
  }
  for(let x=0;x<330;x+=15){
    const a=98+rand(5);
    c.oval(x,a,13,5,dusk);c.oval(x-1,a-2,11,5,iris);
    c.box(x-5,a+4,14,1,coral);
  }
  islet(c,189,109,31,6,rand);shrine(c,193,104,1);
  islet(c,84,119,49,9,rand);shrine(c,76,113,2);
  islet(c,264,126,48,13,rand);shrine(c,260,121,3);shrine(c,296,119,1);
  for(let i=0;i<23;i++){
    const x=rand(300),y=128+rand(47);
    c.box(x,y,rand(14)+1,1,pearl);
    if(i%4===0) sparkle(c,x,y-1,1,p.white);
  }
  // Galhos, lanternas e dobras de papel.
  for(let side=0;side<2;side++){
    const sign=side?-1:1,base=side?319:0;
    c.polygon([[base,0],[base+sign*78,0],[base+sign*37,8],[base+sign*35,14],[base+sign*19,23],[base+sign*5,41],[base,72]],dusk);
    for(let i=0;i<90;i++){
      const x=rand(82),y=rand(22)-Math.floor(x/4);
      const a=base+sign*x;
      c.oval(a,y,3+rand(6),2+rand(4),rand(3)===1?dusk:shade);
      if(i%2===0) c.oval(a,y+4,3,2,i%4?raspberry:coral);
    }
    for(let i=0;i<17;i++){
      const x=base+sign*rand(72),y=rand(64)+10;
      c.box(x,y,2,1,coral);c.dot(x+2,y-1,pearl);
    }
  }
  for(let [x,y] of [[19,53],[46,37],[301,44]]){
    c.box(x,0,1,y,dusk);lantern(c,x,y);
  }
  for(let [x,y] of [[2,137],[72,158],[258,174],[301,149]]){
    c.box(x,y,5,180-y,dusk);c.box(x-1,y-1,7,2,raspberry);
  }
  c.polygon([[0,135],[98,169],[90,179],[0,179]],dusk);
  c.polygon([[0,139],[90,170],[79,179],[0,179]],shade);
  for(let i=0;i<5;i++) c.line(14+i*14,144+i*5,-8+i*14,162+i*5,dusk);
  crane(c,14,101,2);crane(c,94,78,1);crane(c,207,45,1,true);
  for(let i=0;i<13;i++){
    const x=rand(220)+50,y=rand(50)+73;
    c.line(x,y,x+2,y-1,p.coral);c.dot(x+3,y-1,pearl);
  }
  return c;
}
