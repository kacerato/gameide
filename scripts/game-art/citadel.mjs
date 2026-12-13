import {Pixels,paint as p,rng,sparkle} from './pixels.mjs';

const stone=0x38374b,granite=0x28243b,iron=0x191728,wall=0x574357,ember=0xf6713b;
function tower(c,x,y,r,spire=true){
  c.box(x-r,y,2*r,159-y,granite);
  c.box(x-r,y,r,159-y,stone);
  c.box(x+r-2,y,2,159-y,iron);
  c.box(x-r-2,y,2*r+4,4,iron);
  c.box(x-r-2,y,2*r+4,1,p.clay);
  if(spire){
    c.polygon([[x-r-4,y-1],[x,y-r*3],[x+r+3,y-1]],iron);
    c.polygon([[x-r-4,y-1],[x,y-r*3],[x-3,y-1]],p.wine);
    c.line(x-r-3,y-2,x,y-r*3,p.copper);
    c.box(x,y-r*3-8,1,10,iron);
    c.polygon([[x+1,y-r*3-8],[x+11,y-r*3-7],[x+15,y-r*3-8],[x+10,y-r*3-4],[x+1,y-r*3-4]],p.wine);
  }else{
    for(let j=-r;j<=r;j+=5) c.box(x+j-1,y-3,3,4,iron);
  }
  for(let j=y+9;j<142;j+=17) for(const side of [-1,1]){
    const a=x+side*Math.round(r*.5);
    c.box(a-1,j,3,7,iron);c.box(a,j-1,1,6,p.orange);c.box(a-1,j+2,2,4,p.honey);
    c.box(a-2,j+3,5,1,iron);
  }
  c.box(x-r-2,y+19,2*r+4,3,iron);c.box(x-r-2,y+19,2*r+4,1,wall);
}
function gear(c,x,y,r){
  const g=new Pixels(2*r+9,2*r+9);
  const a=r+4,half=Math.max(2,Math.round(r/8));
  for(let i=0;i<12;i++){
    const dx=Math.round(r*Math.cos(i*Math.PI/6)),dy=Math.round(r*Math.sin(i*Math.PI/6));
    g.box(a+dx-half,a+dy-half,2*half+1,2*half+1,iron);
  }
  g.oval(a,a,r,r,iron);g.oval(a,a,r-4,r-4,0);
  for(let i=0;i<8;i++){
    const dx=Math.round(r*Math.cos(i*Math.PI/4)),dy=Math.round(r*Math.sin(i*Math.PI/4));
    for(let j=-1;j<=1;j++){
      g.line(a+j,a,a+dx+j,a+dy,iron);g.line(a,a+j,a+dx,a+dy+j,iron);
    }
  }
  g.oval(a,a,6,6,iron);g.oval(a,a,4,4,p.umber);g.oval(a,a,2,2,granite);g.dot(a-2,a-3,p.honey);
  c.stamp(g,x-a,y-a);
}
function link(c,x,y,h){
  for(let i=0;i<h;i+=11){
    c.box(x,y+i,5,9,iron); c.box(x+1,y-1+i,3,11,iron);
    c.box(x+2,y+2+i,1,5,wall);c.box(x+1,y+8+i,3,4,iron);
    c.box(x+1,y+i,1,5,p.umber);c.dot(x+1,y+i,p.copper);
  }
}
function king(c,x,y){
  const a=new Pixels(25,26);
  a.polygon([[4,14],[11,13],[12,20],[3,22],[1,19]],p.wine);
  a.polygon([[4,14],[12,13],[10,18],[4,18],[1,19]],p.red);
  a.box(11,15,8,6,p.storm);a.box(10,14,11,2,p.light);
  a.box(12,20,2,3,p.clay);a.box(17,20,3,3,p.clay);
  a.box(11,22,4,2,iron);a.box(17,22,4,2,iron);
  a.oval(15,11,5,5,p.sand);a.box(10,8,4,5,p.umber);a.box(12,8,8,2,p.umber);
  a.box(18,10,1,2,p.ink);a.box(14,12,7,3,p.umber);a.box(16,14,4,2,p.copper);
  a.box(11,6,9,2,p.gold);a.box(11,7,9,1,p.honey);a.dot(16,6,p.red);
  for(const k of [11,15,19]) a.box(k,k===15?3:4,1,3,p.gold);
  a.box(12,14,3,2,p.cream);a.box(18,17,3,2,p.sand);
  c.stamp(a.outline(iron),x,y,2);
}

export function keep(){
  const c=new Pixels(320,180,0x70455a),rand=rng(292);
  for(let i=0;i<84;i++){
    const x=rand(320),y=rand(82);
    if(i%17===0) sparkle(c,x,y,1,p.oat);
    else c.dot(x,y,p.sand);
  }
  c.oval(66,69,33,33,p.copper);c.oval(66,69,30,30,p.honey);
  c.oval(66,69,27,27,p.oat);c.oval(71,69,25,25,p.cream);
  for(let i=0;i<39;i++){
    const x=rand(340)-10,y=43+rand(71);
    c.box(x,y,7+rand(43),2,0x9d4e52);c.box(x+3,y+2,6+rand(31),1,p.copper);
  }
  c.polygon([[0,120],[0,95],[65,84],[129,98],[169,90],[213,98],[254,84],[319,91],[319,160],[0,160]],p.brick);
  for(let i=0;i<40;i++){
    const x=i*9,y=80+rand(34),r=4+rand(6);
    c.box(x-r,y,r*2,140-y,wall);
    c.polygon([[x-r-2,y],[x,y-10-rand(24)],[x+r+1,y]],wall);
    if(i%3===0) c.box(x,y+3,2,6,p.honey);
  }
  for(let x=0;x<320;x+=14){
    const y=103+rand(13);c.box(x,y,14,160-y,stone);c.box(x+4,y+4,2,5,p.copper);
  }
  tower(c,248,91,14,false);tower(c,275,66,13);tower(c,218,103,9);tower(c,306,82,9);
  c.box(215,130,105,36,granite);c.box(215,126,105,5,iron);
  for(let x=220;x<320;x+=9)c.box(x,121,5,7,iron);
  c.oval(247,146,10,13,iron);c.box(237,146,21,26,iron);
  for(let x of [233,260]){c.box(x,138,3,10,p.copper); c.oval(x+1,135,2,4,ember); c.oval(x+1,135,1,2,p.gold);}
  c.path([[98,140],[139,151],[174,154],[204,149],[234,139]],iron);
  c.line(105,154,243,154,iron);
  for(let i=0;i<18;i++) c.box(106+i*8,155,7,4,granite);
  tower(c,15,74,13,false);tower(c,92,107,8);
  gear(c,50,133,26); gear(c,22,101,14);gear(c,294,153,29);
  c.polygon([[0,141],[113,141],[122,150],[131,157],[131,179],[0,179]],iron);
  c.box(0,141,113,4,stone);
  for(let i=0;i<8;i++){c.box(i*15,141,12,2,p.clay);c.box(i*15,143,8,2,wall);}
  king(c,45,94);
  c.box(0,170,320,10,iron);
  for(let x=0;x<320;x+=9) c.box(x,168-rand(4),5,8,iron);
  link(c,7,0,59);link(c,28,-4,26);link(c,302,-3,58);link(c,313,-7,84);
  for(let i=0;i<125;i++){
    const x=rand(320),y=rand(92)+87;
    if(x>48 && x<90 && y<148) continue;
    c.box(x,y,1,i%3===0?2:1,i%2===0?ember:p.honey);
  }
  return c;
}
