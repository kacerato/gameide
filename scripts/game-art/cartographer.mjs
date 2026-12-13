import { Pixels, tiny as p, vale, sheet, pixelSource, sparkle } from './pixels.mjs';

const headColors={K:p.ink,U:p.umber,B:p.brick,C:p.copper,M:p.clay,H:p.honey,Y:p.gold,
  A:p.teal,G:p.pine,W:p.cream,S:p.sand,P:p.peach,R:p.coral,D:p.wine};
const heads={
  sul:[
    '...YYYYY....',
    '..YHHHYHH...',
    '..AAAGGGGWR.',
    'YYHHHHHHHHYY',
    '..UCCBUBBU..',
    '..UBPPPPBU..',
    '.SUKPPPKUS..',
    '..BRPPPRBU..',
    '.CBUSSSSUBC.',
  ],
  norte:[
    '...YYYYYY...',
    '..YHHHHHHH..',
    '.RGGGGAAGA..',
    'YHHHHHHHHHHY',
    '..UCCBBBUU..',
    '..CBUBBCUU..',
    '.SBUUCCUUBS.',
    '.BBBCUBCBU..',
    '.CBUUBUBUU..',
  ],
  leste:[
    '....YYYYY...',
    '...YHHHHHH..',
    '..WRAGGGGA..',
    '.YHHHHHHHHYY',
    '..UCCBUUUU..',
    '..CUBUBPPP..',
    '.UBSUUPPKP..',
    '.UBBUURPPP..',
    'CBUBUUSSS...',
  ],
};
const actionDefs=[
  ['parada',4], ['andar',10], ['regar',8], ['carpir',10], ['colher',8],
  ['machado',12], ['picareta',12], ['lancar',10], ['recolher',9], ['dormir',3],
];
const dirs=['sul','leste','norte','oeste'];
const six=fn=>Array.from({length:6},(_,i)=>fn(i));

function poseHead(c,face,x,y,t,blink){
  c.sprite(x-5,y,heads[face],headColors);
  if(blink){
    if(face==='sul'){ c.dot(x-2,y+6,p.clay); c.dot(x+2,y+6,p.clay); }
    if(face==='leste') c.dot(x+3,y+6,p.clay);
  }
  if(t===1||t===2){
    const bx=x+(face==='sul'?4:face==='norte'?-4:-5);
    c.dot(bx,y+7,p.brick); c.dot(bx,y+8,p.copper);
  }
}

function body(face,x,y,t,walk,blink){
  const c=new Pixels(16,16);
  const side=face==='leste', front=face==='sul';
  const stride=walk?[0,1,2,0,-1,-2][t]:0;
  if(side){
    c.box(x-1-stride,13,2,2,p.umber);c.box(x-1-stride,13,2,1,p.navy);
    c.box(x+1+stride,13,2,2,p.umber);c.box(x+1+stride,13,2,1,p.teal);
    if(!stride) c.dot(x+3,14,p.clay);
    if(t===1||t===4) c.dot(x+(t===1?3:-2),14,p.sand);
  }else{
    for(let i of [-1,1]){
      const lift=(i*stride)>0?1:0;
      const px=x+(i===-1?-2:1);
      c.box(px,13-lift,2,2,p.umber);
      c.box(px,13-lift,2,1,p.navy);
      if(i*stride<0) c.dot(px,14,p.clay);
    }
  }
  c.box(x-2,y+8,5,13-(y+8)+1,p.pine);
  c.box(x-2,y+9,5,3,p.teal);
  c.box(x-3,y+11,7,1,p.teal);
  for(let sign of [-1,1]){
    const ax=x+sign*3, ay=y+9+(stride*sign>0?-1:0);
    c.box(ax,ay,1,2,p.cream);
    c.dot(ax,ay+2,p.sand);
  }
  if(front){
    c.dot(x-1,y+10,p.gold);c.dot(x+1,y+10,p.gold);
    c.line(x+2,y+9,x-1,y+12,p.umber);
    c.box(x-3,y+11,3,2,p.copper); c.dot(x-2,y+12,p.honey);
  }else{
    c.box(x-2-(side?2:0),y+9,4,4,p.umber);
    c.box(x-2-(side?2:0),y+9,4,2,p.copper);
    c.box(x-2-(side?2:0),y+9,4,1,p.cream);
    c.dot(x-1-(side?2:0),y+11,p.honey);
    if(side){
      c.box(x,y+10,2,2,p.cream);c.dot(x+1-Math.sign(stride),y+12,p.sand);
    }
  }
  c.box(x-2,y+8,5,2,p.wine); c.box(x-1,y+9,4,1,p.red);
  if(front) c.dot(x,y+10,p.red);
  poseHead(c,face,x,y,t,blink);
  return c.outline();
}

function can(c,hx,hy,t){
  const pitch=t>=2 && t<=4?1:0;
  const cx=Math.min(11,hx+1),cy=hy-1;
  c.box(cx-1,cy,4,3,p.blue);c.box(cx-1,cy,4,1,p.aqua);
  c.box(cx-1,cy+2,4,1,p.navy);c.dot(cx,cy+1,p.ice);
  c.box(cx-1,cy-2,3,1,p.steel);c.dot(cx-1,cy-1,p.steel);c.dot(cx+1,cy-1,p.steel);
  c.line(cx+2,cy+1,cx+4,cy-1+pitch*2,p.steel);
  c.box(cx+4,cy-2+pitch*2,1,2,p.ice);
  c.box(hx-1,hy-1,2,2,p.sand);
}
function tool(c,action,t,hx,hy,face){
  const dx=[2,-2,2,4,4,3][t];
  const dy=[-5,-6,-5,0,3,-1][t];
  const tipX=Math.min(13,hx+dx),tipY=Math.max(2,Math.min(13,hy+dy+(face==='norte'?-1:0)));
  c.line(hx-1,hy,tipX,tipY,p.copper);
  c.dot(tipX,tipY,p.honey);
  const up=t<3;
  if(action==='picareta'){
    if(up){
      c.box(tipX-2,tipY,5,1,p.light);
      c.dot(tipX-3,tipY+1,p.steel); c.dot(tipX+3,tipY+1,p.steel);
    }else{
      c.box(tipX,tipY-2,1,5,p.light); c.dot(tipX-1,tipY-3,p.steel); c.dot(tipX-1,tipY+3,p.steel);
    }
    c.dot(tipX,tipY,p.slate);
  }else if(action==='carpir'){
    c.box(tipX-1,tipY-1,2,2,p.slate);
    c.line(tipX,tipY,tipX+1,tipY+1,p.steel);
    c.box(tipX,tipY+1,2,1,p.light);
  }else{
    c.box(tipX,tipY-1,2,3,p.steel);
    c.box(tipX+1,tipY-1,1,3,p.white);
    c.dot(tipX-1,tipY,p.slate); c.dot(tipX,tipY,p.light);
  }
  c.box(hx-1,hy,2,2,p.sand);
}
function fishing(c,t,hx,hy,reeling){
  const k=reeling?5-t:t;
  const topX=[4,7,10,13,14,14][k],topY=[3,1,2,4,6,8][k];
  c.path([[hx-1,hy+1],[hx,hy],[Math.round((topX+hx)/2),Math.round((topY+hy)/2)-1],[topX,topY]],p.copper);
  c.box(hx-1,hy-1,2,2,p.honey); c.dot(hx-1,hy,p.slate);
  c.dot(hx,hy+1,p.sand);
  const bobY=[6,3,4,7,10,13][k],bobX=Math.min(14,topX+1);
  c.line(topX,topY+1,bobX,bobY,p.light);
  if(reeling && t>=2){
    c.box(bobX-2,bobY,3,2,p.aqua); c.box(bobX-1,bobY+1,2,1,p.blue);
    c.dot(bobX-3,bobY-1,p.blue); c.dot(bobX-3,bobY+1,p.blue); c.dot(bobX,bobY,p.ink);
  }else{
    c.dot(bobX,bobY,p.red); c.dot(bobX,bobY-1,p.white);
  }
}

function asleep(t,face){
  const c=new Pixels(16,16),rise=[0,0,1,1,1,0][t],profile=face==='leste';
  c.box(2,8,12,6,p.storm);c.box(1,8,13,4,p.cream);c.box(2,12,11,1,p.oat);
  const x=profile?4:7;
  c.oval(x,8,3,3,p.umber);
  c.box(x-2,5,5,1,p.copper);c.box(x-3,6,3,1,p.brick);
  if(face!=='norte'){
    c.box(x-2,7,5,4,p.peach);c.box(x-2,7,2,1,p.copper);
    c.box(x-2,8,2,1,p.umber);c.box(x+1,8,2,1,p.umber);
    c.dot(x-2,9,p.coral);c.dot(x+2,9,p.coral);
  }else{
    c.box(x-2,7,5,3,p.brick);c.box(x-1,8,2,2,p.copper);
    c.dot(x-2,10,p.red);c.dot(x+2,10,p.red);
  }
  const a=profile?8:3;
  c.box(a,10-rise,profile?6:9,4+rise,p.teal);
  c.box(a,10-rise,profile?6:9,1,p.ice);
  if(profile) c.box(8,8-rise,5,2,p.teal);
  c.dot(a+2,12-rise,p.gold);c.dot(a+4,13-rise,p.gold);c.dot(a+1,11-rise,p.aqua);
  c.box(x,10,2,1,p.sand);
  const out=c.outline();
  const z=8+Math.floor(t/2);
  out.box(z,4-t%3,3,1,p.navy);out.dot(z+1,5-t%3,p.navy);out.box(z,6-t%3,3,1,p.navy);
  out.box(z,3-t%3,3,1,p.white);out.dot(z+1,4-t%3,p.white);out.box(z,5-t%3,3,1,p.white);
  return out;
}
export function cartographer(action,direction,t){
  if(direction==='oeste') return cartographer(action,'leste',t).flip();
  if(action==='dormir') return asleep(t,direction);
  const side=direction==='leste', back=direction==='norte',walk=action==='andar';
  const still=action==='parada'||walk;
  const swing=['carpir','picareta','machado'].includes(action);
  const x=still?7:6;
  let y=walk?[1,2,1,1,2,1][t]:[1,1,1,2,2,1][t];
  if(swing) y=[1,1,1,2,2,1][t];
  if(action==='colher') y=[1,2,2,1,1,1][t];
  const farmer=body(direction,x,y,t,walk,action==='parada'&&t===4);
  if(still){
    if(!walk){
      const a=[1,2,1,2,1,0][t];
      farmer.dot(x-3,y+1,a===0?p.honey:p.gold);farmer.dot(x+a-2,y+1,p.cream);
    }
    return farmer;
  }
  const prop=new Pixels(16,16);
  const hx=x+3, hy=(back?8:side?10:11)+(swing?[-1,-2,-2,0,1,0][t]:0);
  if(action==='regar') can(prop,hx,hy+[0,-1,-1,0,1,0][t],t);
  if(swing) tool(prop,action,t,hx,hy,direction);
  if(action==='lancar'||action==='recolher') fishing(prop,t,hx,hy,action==='recolher');
  if(action==='colher'){
    const px=[9,11,12,12,12,11][t],py=[11,12,12,8,6,8][t]-(back?2:0);
    prop.line(hx-1,hy,px-1,py+1,p.sand);
    prop.box(px-1,py,3,2,p.red);prop.dot(px,py+2,p.wine);prop.dot(px-1,py,p.peach);
    prop.dot(px,py-1,p.fern);prop.dot(px-1,py-2,p.lime);prop.dot(px+1,py-1,p.grass);
  }
  const merged=new Pixels(16,16);
  merged.stamp(farmer);
  merged.stamp(prop.outline());
  if(action==='regar' && t>=2 && t<=4){
    merged.dot(15,hy+1+t%2,p.ice);merged.dot(14,hy+3+(t+1)%2,p.aqua);
    if(t===4) merged.dot(13,hy+4,p.blue);
  }
  if(swing && t===4){merged.dot(15,11,p.gold); merged.dot(11,14,p.honey);}
  if(action==='colher' && t===4) sparkle(merged,13,2,1,p.gold);
  return merged;
}

export function farmerSheet(){
  const rows=actionDefs.flatMap(([action,fps])=>dirs.map(direction=>({
    name:action+'_'+direction,fps,mode:['parada','andar','regar','dormir'].includes(action)?'loop':'once',
    cells:six(i=>cartographer(action,direction,i))
  })));
  pixelSource(vale,'regar',rows.find(r=>r.name==='regar_leste'));
  return sheet(vale,'cartografa',rows);
}
