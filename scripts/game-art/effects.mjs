import { Pixels, tiny as p, vale, sheet, sparkle } from './pixels.mjs';

function dew(c,t){
  const y=[9,8,7,6,7,8][t];
  c.oval(7,y+2,3,3,p.navy);c.oval(7,y+1,3,3,p.blue);
  c.polygon([[7,y-4],[5,y],[8,y+1]],p.blue);
  c.box(6,y,2,3,p.aqua);c.dot(5,y+2,p.white);
  c.box(7,y+4,2,1,p.ice);
  sparkle(c,10,y-2,[0,1,2,3,2,1][t],p.cream);
  if(t>=2 && t<=4) sparkle(c,3,4,1,p.aqua);
}
function dust(c,t){
  for(let i=0;i<5;i++){
    const dx=[-1,-.5,.1,.7,1][i],height=[5,7,10,8,4][i];
    const x=Math.round(7+dx*(t+1)),y=14-Math.round(height*t/5);
    const r=Math.max(0,[0,1,2,2,1,0][t]-(i%2));
    c.oval(x,y,r,r,i%2?p.sand:p.clay);
    if(r) c.box(x-r+1,y-r,2,1,p.oat);
    if(t===1||t===2) c.dot(x+1,y+1,p.umber);
  }
}
function splash(c,t){
  for(const [i,v] of [-6,-3,1,4,6].entries()){
    const x=7+Math.round(v*(t+1)/6),y=13-Math.round((10-i%3*2)*Math.sin((t+.3)*Math.PI/5.7));
    c.dot(x,y,p.ice);
    if(t>0 && t<5){
      c.box(x,y+1,2,1,p.aqua);c.dot(x,y+2,p.blue);
    }
  }
  if(t>2){c.box(7-t,14,t-1,1,p.ice);c.box(10,14,t,1,p.aqua);}
}
function leaves(c,t){
  for(let i=0;i<2;i++){
    const x=(i?10:4)+[-1,0,2,2,1,-1][(t+i*3)%6],y=2+2*((t+3*i)%6);
    const flip=(i+t)%3===1;
    c.polygon([[x-2,y],[x-1,y-1],[x+2,y-1],[x+1,y+(flip?0:2)],[x-1,y+1]],i?p.fern:p.copper);
    c.line(x-2,y,x+2,y-1,i?p.lime:p.gold);
    c.dot(x-3,y+1,p.umber);
  }
}
function harvest(c,t){
  const r=[1,2,3,4,2,1][t];
  sparkle(c,7,10-t,r,p.honey);
  if(r>1) sparkle(c,7,10-t,r-1,p.cream);
  for(const [x,y] of [[3,5],[12,11],[13,3]]) if(t>=1 && t<5) sparkle(c,x,y,Number(t>1 && t<4),p.gold);
}
export function effectSheet(){
  return sheet(vale,'efeitos',[
    ['orvalho',dew,7,'loop'],['terra',dust,12],['gotas',splash,12],['folhas',leaves,7,'loop'],['colheita',harvest,10]
  ].map(([name,draw,fps,mode='once'])=>({name,fps,mode,cells:Array.from({length:6},(_,i)=>{
    const c=new Pixels(16,16);draw(c,i);return c;
  })})));
}
