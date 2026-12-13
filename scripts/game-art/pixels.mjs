// Raster inteiro em RGB, com zero reservado à transparência.
import { crc32, deflateSync } from 'node:zlib';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync, writeFileSync } from 'node:fs';

export const games = fileURLToPath(new URL('../../games/', import.meta.url));
export const vale = join(games, 'vale-do-orvalho', 'assets');
export const sheetPreview = fileURLToPath(new URL('./pranchas/', import.meta.url));
export const paint = {
  ink:0x3f2631, umber:0x733e39, clay:0xb86f50, sand:0xe4a672, oat:0xead4aa,
  brick:0xbe4a2f, copper:0xd77643, wine:0xa22633, red:0xe43b44, coral:0xf6757a, orange:0xf77622,
  honey:0xfeae34, gold:0xfee761, lime:0x9fe06b, grass:0x63c74d, fern:0x3e8948, pine:0x265c42,
  fir:0x193c3e, navy:0x124e89, blue:0x0099db, aqua:0x2ce8f5, ice:0xb8f8ff, white:0xffffff,
  light:0xc0cbdc, steel:0x8b9bb4, slate:0x5a6988, storm:0x3a4466, night:0x262b44,
  plum:0x68386c, pink:0xb55088, peach:0xfad5ae, cream:0xfff4d2, teal:0x239f91,
};

// Tons planos amostrados nas prévias públicas da série Tiny. A moldura de loja e os títulos usam tintas próprias.
export const tiny = {
  ink:0x3f2631, umber:0x763b36, clay:0xbd6c4a, sand:0xeaa56c, oat:0xf7c282,
  brick:0xc34b35, copper:0xcf8254, wine:0xaa2c23, red:0xe84537, coral:0xf28462, orange:0xe19a65,
  honey:0xe38628, gold:0xfdbe53, lime:0xc6e58d, grass:0x84c669, fern:0x479f4a, pine:0x25956a,
  fir:0x4e974c, navy:0x297aae, blue:0x0099db, aqua:0x99d8f8, ice:0xebeff8, white:0xffffff,
  light:0xc0cbdc, steel:0x8b9bb4, slate:0x5a6988, storm:0x52607c, night:0x262b44,
  plum:0x9b4ca3, pink:0xd176d0, peach:0xfdd6b4, cream:0xebeff8, teal:0x43e1b3,
};

const u32 = n => Buffer.from([n>>>24,n>>>16,n>>>8,n]);
function chunk(tag,data){
  const body=Buffer.concat([Buffer.from(tag),data]);
  return Buffer.concat([u32(data.length),body,u32(crc32(body))]);
}

export class Pixels {
  constructor(w,h,bg=0){
    this.w=w; this.h=h;
    this.data=new Uint32Array(w*h).fill(bg);
  }
  sample(x,y){return x>=0 && x<this.w && y>=0 && y<this.h ? this.data[x+y*this.w] : 0;}
  dot(x,y,color){
    x=Math.round(x); y=Math.round(y);
    if(x>=0 && x<this.w && y>=0 && y<this.h) this.data[y*this.w+x]=color;
  }
  box(x,y,w,h,color){
    x=Math.round(x); y=Math.round(y);
    const left=Math.max(x,0), right=Math.min(this.w,x+Math.round(w));
    if(right<=left) return;
    for(let row=Math.max(y,0);row<Math.min(y+h,this.h);row++) this.data.fill(color,row*this.w+left,row*this.w+right);
  }
  line(x1,y1,x2,y2,color){
    const length=Math.max(Math.abs(x1-x2),Math.abs(y1-y2),1);
    for(let i=0;i<=length;i++) this.dot(x1+(x2-x1)*i/length,y1+(y2-y1)*i/length,color);
  }
  path(points,color){
    for(let i=1;i<points.length;i++) this.line(...points[i-1],...points[i],color);
  }
  polygon(points,color){
    let ys=points.map(p=>p[1]);
    for(let y=Math.min(...ys);y<=Math.max(...ys);y++){
      const cuts=[];
      for(let i=0,j=points.length-1;i<points.length;j=i++){
        let [x0,y0]=points[i],[x1,y1]=points[j];
        if((y0<=y && y1>y)||(y1<=y && y0>y)) cuts.push(x0+(x1-x0)*(y-y0)/(y1-y0));
      }
      cuts.sort((a,b)=>a-b);
      for(let i=0;i<cuts.length;i+=2) this.box(Math.round(cuts[i]),y,Math.round(cuts[i+1])-Math.round(cuts[i])+1,1,color);
    }
    this.path([...points,points[0]],color);
  }
  oval(x,y,rx,ry,color){
    for(let j=-ry;j<=ry;j++){
      const dx=Math.round(rx*Math.sqrt(1-(j/(ry+.2))**2));
      this.box(x-dx,y+j,dx*2+1,1,color);
    }
  }
  stamp(image,x=0,y=0,scale=1){
    for(let row=0;row<image.h;row++) for(let col=0;col<image.w;col++){
      const c=image.sample(col,row);
      if(c) this.box(x+col*scale,y+row*scale,scale,scale,c);
    }
  }
  sprite(x,y,strings,legend){
    strings.forEach((row,j)=>[...row].forEach((ch,i)=>{
      if(!['.',' '].includes(ch)){
        if(!(ch in legend)) throw new Error('Cor desconhecida '+ch);
        this.dot(x+i,y+j,legend[ch]);
      }
    }));
  }
  outline(color=paint.ink){
    const out=new Pixels(this.w,this.h);
    for(const [x,y] of [[-1,0],[1,0],[0,-1],[0,1]])
      for(let i=0;i<this.data.length;i++) if(this.data[i]) out.dot(i%this.w+x,Math.floor(i/this.w)+y,color);
    out.stamp(this);
    return out;
  }
  flip(){
    const out=new Pixels(this.w,this.h);
    for(let y=0;y<this.h;y++) for(let x=0;x<this.w;x++) out.dot(this.w-1-x,y,this.sample(x,y));
    return out;
  }
  zoom(n){const out=new Pixels(this.w*n,this.h*n);out.stamp(this,0,0,n);return out;}
  png(){
    const header=Buffer.concat([u32(this.w),u32(this.h),Buffer.from([8,6,0,0,0])]);
    const data=Buffer.alloc((this.w*4+1)*this.h);
    for(let i=0;i<this.data.length;i++){
      let c=this.data[i];
      data.writeUInt32BE(c ? c*256+255 : 0,1+i*4+Math.floor(i/this.w));
    }
    return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(data,{level:9})),chunk('IEND',Buffer.alloc(0))]);
  }
  save(dir,name){save(dir,name+'.png',this.png());}
}
export function save(dir,file,data){
  const target=join(dir,file);
  mkdirSync(dirname(target),{recursive:true});
  writeFileSync(target,data);
}
export function json(dir,name,obj){save(dir,name+'.json',JSON.stringify(obj,null,1)+'\n');}
export function rng(seed){
  return n=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return Math.floor(n*seed/4294967296);};
}
export function sparkle(canvas,x,y,size,c=paint.white){
  canvas.line(x-size,y,x+size,y,c);canvas.line(x,y-size,x,y+size,c);
  if(size>=3) canvas.box(x-1,y-1,3,3,c);
}

// Cada sequência ocupa uma linha do atlas. Os nomes dos quadros acompanham o editor de animação.
export function sheet(dir,name,rows){
  const {w,h}=rows[0].cells[0], cols=rows[0].cells.length;
  const canvas=new Pixels(w*cols,h*rows.length);
  const frames=[], clips=[];
  rows.forEach((row,j)=>{
    if(row.cells.length!==cols) throw new Error('Grade irregular '+name);
    const names=row.cells.map((cell,i)=>{
      if(cell.w!==w || cell.h!==h || !cell.data.some(Boolean)) throw new Error('Quadro inválido '+row.name+' '+i);
      const id=row.name+'_'+(row.states?.[i]??i);
      canvas.stamp(cell,i*w,j*h);
      frames.push({name:id,x:i*w,y:j*h,w,h});return id;
    });
    if(row.states) names.forEach(id=>clips.push({name:id,frames:[id],fps:1,mode:'once'}));
    else clips.push({name:row.name,frames:names,fps:row.fps,mode:row.mode??'loop'});
  });
  const rel='assets/'+name;
  canvas.save(dir,name);
  json(dir,name+'.anim',{format:'gameide-anim',version:1,atlas:rel+'.atlas.json',clips});
  json(dir,name+'.atlas',{format:'gameide-atlas',version:1,image:rel+'.png',mode:'slice',grid:{cellW:w,cellH:h,margin:0,spacing:0},sources:[],padding:0,pot:false,frames});
  json(dir,name,{image:name.split('/').at(-1)+'.png',frameWidth:w,frameHeight:h,columns:cols,firstFrame:0,
    animations:clips.map(({name,fps,mode,frames:ids})=>({name,fps,mode,frames:ids.map(id=>frames.findIndex(f=>f.name===id))}))});
  return canvas;
}
export function pixelSource(dir,name,row){
  const {w,h}=row.cells[0];
  const colors=[...new Set(row.cells.flatMap(c=>Array.from(c.data)).filter(Boolean))];
  json(dir,name+'.pixel',{format:'gameide-pixel',version:1,width:w,height:h,fps:row.fps,
    layers:[{name:row.name,visible:true,opacity:1}],
    palette:colors.map(c=>'#'+c.toString(16).padStart(6,'0')),
    frames:row.cells.map(c=>({duration:Math.round(1000/row.fps),cels:['data:image/png;base64,'+c.png().toString('base64')]}))});
}
