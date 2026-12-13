import {Pixels,paint as p,rng,sparkle} from './pixels.mjs';
import {cartographer} from './cartographer.mjs';

function cloud(c,x,y,w){
  for(const [dx,dy,r] of [[1,3,4],[6,1,5],[11,-2,7],[19,0,6],[26,2,4]]) c.oval(x+dx,y+dy,r+1,r,p.white);
  c.box(x-9,y+4,w,2,p.white); c.box(x+4,y+6,w-18,1,p.ice);
}
function cottage(c,x,y){
  c.oval(x,y,35,4,p.fern);
  c.box(x-16,y-19,39,19,p.umber);
  c.box(x-15,y-18,37,15,p.clay);
  for(let k=0;k<4;k++) c.box(x-14,y-17+4*k,35,2,p.sand);
  c.box(x-20,y-18,26,18,p.oat);c.box(x-19,y-17,23,14,p.cream);
  c.polygon([[x-20,y-17],[x-7,y-32],[x+6,y-17]],p.oat);
  for(const j of [-20,-7,5,21]) c.box(x+j,y-18,2,18,p.umber);
  c.box(x+12,y-41,5,17,p.umber);c.box(x+13,y-40,3,15,p.brick);
  c.box(x+11,y-42,7,3,p.umber); c.box(x+11,y-42,6,1,p.clay);
  for(let i=0;i<4;i++) c.oval(x+14+i*3,y-45-i*3,2+i,1+i,p.white);
  c.polygon([[x-10,y-35],[x+12,y-35],[x+27,y-16],[x+5,y-16]],p.wine);
  for(let i=0;i<4;i++){
    c.box(x-8+i*4,y-35+i*4,22,3,p.red);
    for(let k=0;k<4;k++) c.box(x-6+i*4+k*5,y-35+i*4,3,1,p.coral);
  }
  for(let j=0;j<17;j++){
    const a=x-7+j;
    c.box(a,y-35+j,3,4,p.ink); c.box(a,y-35+j,3,2,p.copper);
    c.box(x-8-j,y-35+j,3,4,p.umber); c.box(x-8-j,y-35+j,3,2,p.honey);
  }
  c.box(x-11,y-13,9,13,p.umber);c.box(x-10,y-12,7,12,p.teal);c.dot(x-5,y-6,p.gold);
  c.box(x-13,y-2,13,3,p.clay);c.box(x-14,y,15,2,p.oat);
  for(const j of [-16,1,14]){
    c.box(x+j-3,y-13,6,7,p.umber);c.box(x+j-2,y-12,4,4,p.honey);
    c.box(x+j-2,y-12,1,4,p.cream); c.box(x+j-3,y-10,6,1,p.copper);
    c.box(x+j-4,y-7,8,1,p.cream);
  }
  c.oval(x-6,y-22,3,3,p.umber);c.oval(x-6,y-22,2,2,p.blue);c.dot(x-7,y-23,p.ice);
}
function bush(c,x,y,r,rand,fruit=false){
  const green=fruit?p.pine:p.fern, core=fruit?p.fern:p.grass, light=fruit?p.grass:p.lime;
  c.oval(x,y,r,r,green);c.oval(x-1,y-2,r-1,r-2,core);
  for(let i=0;i<r+2;i++){
    const dx=rand(r*2-2)-r+1;
    const dy=Math.floor(Math.sqrt(r*r-dx*dx));
    c.oval(x+dx,y-dy+rand(3),2+rand(3),2,light);
    if(i%2===0) c.box(x+dx,y+dy-2,2,1,core);
    if(i%3===0) c.box(x+dx,y-2+rand(4),3,1,light);
  }
  if(fruit) for(let j=0;j<3;j++){
    const a=x+rand(r*2-5)-r+3,b=y+rand(r)-r+1;
    c.oval(a,b,2,2,p.wine);c.oval(a,b-1,2,1,p.red);c.dot(a-1,b-1,p.cream);
    c.dot(a,b-3,p.fir);
  }
}

function orchardTree(c,x,y,rand){
  c.oval(x,y,22,3,p.fern);
  c.polygon([[x-7,y],[x-3,y-6],[x-4,y-22],[x+4,y-22],[x+3,y-6],[x+8,y]],p.umber);
  c.box(x-2,y-18,3,15,p.clay); c.line(x+1,y-15,x+6,y-20,p.copper);
  for(let i of [-12,1,12]) bush(c,x+i,y-22-rand(4),11,rand,true);
  bush(c,x-5,y-37,11,rand,true);bush(c,x+7,y-35,10,rand,true);
}
function fence(c,x,y,n){
  for(let i=0;i<n-1;i++){
    c.box(x+i*12,y-7,14,3,p.copper);c.box(x+i*12,y-7,14,1,p.sand);
    c.box(x+i*12,y-3,14,2,p.umber);
  }
  for(let i=0;i<n;i++){
    const u=x+i*12;
    c.box(u,y-9,4,11,p.umber); c.box(u,y-9,3,10,p.copper);
    c.box(u,y-10,3,2,p.oat); c.dot(u+2,y-6,p.umber);
  }
}

export function orchard(withHero=true){
  const rand=rng(314159),c=new Pixels(320,180,0x83dcf2);
  c.oval(260,44,23,23,0xffefaa); c.oval(260,44,20,20,p.cream);
  for(let i=0;i<16;i++) cloud(c,rand(345)-15,5+rand(58),36+rand(19));
  c.box(0,69,320,45,p.ice);
  for(let i=0;i<21;i++){
    let x=-15+i*18;
    c.oval(x,89,18+rand(10),12+rand(12),0x85d5c7);
  }
  for(let i=0;i<21;i++){
    let x=-15+i*18;
    c.oval(x,103,25,12+rand(14),0x52aea5);
  }
  c.box(0,98,320,24,0x55c8d9);
  for(let i=0;i<115;i++) c.box(rand(320),98+rand(24),3+rand(9),1,i%5===0?p.cream:p.ice);
  for(let x=0;x<330;x+=8){
    const y=105+Math.round(Math.sin((x-50)/55)*8)+rand(4);
    c.oval(x,y+2,12,3,p.oat);c.box(x-5,y+4,10,71,p.grass);
    c.oval(x,y,11,3,p.lime); c.box(x-4,y,8,8,p.lime);
  }
  c.box(0,118,320,62,p.grass);
  for(let i=0;i<560;i++){
    const x=rand(320),y=119+rand(61);
    c.box(x,y,1+rand(4),1,i%3?p.lime:p.fern);
  }
  c.polygon([[213,115],[225,115],[200,136],[189,155],[190,179],[89,179],[137,145]],p.sand);
  c.polygon([[214,115],[225,115],[197,136],[177,155],[177,179],[99,179],[142,143]],p.oat);
  for(let i=0;i<70;i++){
    const x=rand(120)+99,y=119+rand(60);
    if(c.sample(x,y)===p.oat) c.box(x,y,3,1,p.sand);
  }
  for(let x of [0,33,66,95,262,305]) bush(c,x,105,14,rand);
  orchardTree(c,258,117,rand);orchardTree(c,295,124,rand);
  cottage(c,225,116);fence(c,244,131,6);fence(c,13,130,8);
  orchardTree(c,28,117,rand);orchardTree(c,68,120,rand);
  if(withHero){
    c.oval(101,149,17,3,p.fern);
    c.stamp(cartographer('regar','leste',3),84,119,2);
  }
  for(let side of [0,1]){
    for(let j=0;j<3;j++){
      const y=142+j*15, width=69+j*9;
      const x=side?320-width:0;
      c.box(x,y,width,13,p.umber); c.box(x+2,y,width-4,10,p.clay);
      for(let k=0;k<5;k++){
        const a=x+7+k*14,b=y+4;
        c.oval(a,b+1,6,2,p.umber);c.box(a,b-6,2,6,p.pine);
        c.oval(a-3,b-4,3,2,p.fern); c.oval(a+3,b-6,3,2,p.grass);
        c.box(a+2,b-7,4,1,p.lime);c.box(a-5,b-5,4,1,p.lime);
        if((k+j)%3!==1){
          c.oval(a,b,3,3,side?p.brick:p.wine); c.oval(a,b-1,3,2,side?p.orange:p.red);
          c.dot(a-1,b-2,p.cream);c.box(a-2,b-4,4,1,p.grass);
        }
      }
    }
  }
  for(let i=0;i<90;i++){
    const x=rand(319),y=111+rand(68);
    if(c.sample(x,y)===p.grass && (x<94 || x>131)) {
      c.box(x,y,3,1,i%2?p.cream:p.gold);c.dot(x+1,y-1,p.honey); c.dot(x+1,y+1,p.fern);
    }
  }
  for(const x of [0,315]){
    for(let j=0;j<4;j++) bush(c,x+(x? -1:1)*(j*14),20-j*7,16,rand,true);
    for(let j=0;j<2;j++) bush(c,x,41+j*15,11,rand,true);
  }
  for(const [x,y] of [[47,139],[215,133],[277,153],[84,162],[153,111]]) sparkle(c,x,y,2,p.white);
  return c;
}
