import {Pixels,paint as p} from './pixels.mjs';

// Letras de cinco colunas. Acentos ficam nas duas linhas acima da altura das letras.
const alphabet={
  A:[14,17,17,31,17,17,17], B:[30,17,17,30,17,17,30],
  C:[14,17,16,16,16,17,14], D:[30,17,17,17,17,17,30],
  E:[31,16,16,30,16,16,31], F:[31,16,16,30,16,16,16],
  G:[14,17,16,23,17,17,14], H:[17,17,17,31,17,17,17],
  I:[14,4,4,4,4,4,14], J:[7,2,2,2,2,18,12],
  K:[17,18,20,24,20,18,17], L:[16,16,16,16,16,16,31],
  M:[17,27,21,21,17,17,17], N:[17,25,21,21,19,17,17],
  O:[14,17,17,17,17,17,14], P:[30,17,17,30,16,16,16],
  Q:[14,17,17,17,21,18,13], R:[30,17,17,30,20,18,17],
  S:[15,16,16,14,1,1,30], T:[31,4,4,4,4,4,4],
  U:[17,17,17,17,17,17,14], V:[17,17,17,17,17,10,4],
  W:[17,17,17,21,21,21,10], X:[17,17,10,4,10,17,17],
  Y:[17,17,10,4,4,4,4], Z:[31,1,2,4,8,16,31],
  '0':[14,17,19,21,25,17,14], '1':[4,12,4,4,4,4,14],
  '2':[14,17,1,6,8,16,31], '3':[30,1,1,14,1,1,30],
  '4':[2,6,10,18,31,2,2], '5':[31,16,16,30,1,1,30],
  '6':[14,16,16,30,17,17,14], '7':[31,1,2,4,8,8,8],
  '8':[14,17,17,14,17,17,14], '9':[14,17,17,15,1,1,14],
  ':':[0,4,4,0,4,4,0], '.':[0,0,0,0,0,6,6],
  '!':[4,4,4,4,4,0,4], '?':[14,17,1,2,4,0,4],
  ',':[0,0,0,0,0,4,8], '-':[0,0,0,31,0,0,0],
  '/':[1,1,2,4,8,16,16], '+':[0,4,4,31,4,4,0],
};
function compose(str,callback,spacing=1){
  let x=0;
  for(const ch of str.toUpperCase()){
    if(ch===' '){x+=3+spacing; continue;}
    const [base,accent]=ch.normalize('NFD'),rows=alphabet[base];
    if(!rows) throw new Error('Letra sem desenho '+ch);
    const cuts=['I','1'].includes(base)?1:['.',':',',','!'].includes(base)?2:0;
    for(let y=0;y<7;y++) for(let i=0;i<5;i++) if(rows[y]&(16>>i)) callback(x+i-cuts,y);
    const points={'\u0302':[[1,-2],[2,-3],[3,-2]],'\u0301':[[2,-2],[3,-3]],'\u0300':[[1,-3],[2,-2]],'\u0303':[[0,-2],[1,-3],[2,-2],[3,-2],[4,-3]],'\u0327':[[2,7],[1,8],[2,8]]};
    if(accent) for(const [u,v] of points[accent]) callback(x+u-cuts,v);
    x+=5-2*cuts+spacing;
  }
  return x-spacing;
}

export function text(c,str,x,y,color=p.ink,scale=1,center=false,spacing=1){
  const width=compose(str,()=>{},spacing)*scale;
  if(center) x-=Math.floor(width/2);
  compose(str,(i,j)=>c.box(x+i*scale,y+j*scale,scale,scale,color),spacing);
  return width;
}
export function titleLetters(str,scale,fill,shadow,outline,edge,style){
  const w=compose(str,()=>{})*scale;
  const c=new Pixels(w+12,10*scale+10);
  const baseY=3*scale+3;
  compose(str,(x,y)=>{
    for(let row=0;row<scale;row++){
      const offset=style==='paper'?Math.floor((7*scale-y*scale-row-1)/7):0;
      c.box(6+x*scale+offset,baseY+y*scale+row,scale,1,fill);
    }
  });
  const a=new Pixels(c.w,c.h);
  for(let y=1;y<c.h-1;y++) for(let x=1;x<c.w-1;x++){
    if(!c.sample(x,y)) continue;
    const above=c.sample(x,y-1),below=c.sample(x,y+1);
    let col=above?below?fill:shadow:edge;
    if(style==='iron' && !c.sample(x-1,y)) col=edge;
    if(style==='iron' && !c.sample(x+1,y)) col=shadow;
    if(style==='paper' && scale===2 && above) col=fill;
    a.dot(x,y,col);
  }
  let border=a.outline(outline).outline(outline);
  const logo=new Pixels(c.w,c.h);
  logo.stamp(border,0,2);
  logo.stamp(border,0,1);
  logo.stamp(border);
  return logo;
}
