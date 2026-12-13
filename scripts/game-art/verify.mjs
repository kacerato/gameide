import assert from 'node:assert/strict';
import {verifyWorlds} from './worlds/verify.mjs';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { crc32, inflateSync } from 'node:zlib';
import { games, vale, Pixels } from './pixels.mjs';

function decode(bytes){
  assert.deepEqual([...bytes.subarray(0,8)],[137,80,78,71,13,10,26,10]);
  const packets=[];
  let w,h;
  for(let i=8;i<bytes.length;){
    const length=bytes.readUInt32BE(i),tag=bytes.toString('ascii',i+4,i+8);
    const data=bytes.subarray(i+8,i+8+length);
    assert.equal(crc32(bytes.subarray(i+4,i+8+length)),bytes.readUInt32BE(i+8+length));
    if(tag==='IHDR'){
      w=data.readUInt32BE(0);h=data.readUInt32BE(4);
      assert.deepEqual([...data.subarray(8)],[8,6,0,0,0]);
    }else if(tag==='IDAT') packets.push(data);
    i+=length+12;
  }
  const raw=inflateSync(Buffer.concat(packets)),c=new Pixels(w,h);
  assert.equal(raw.length,(w*4+1)*h);
  for(let y=0;y<h;y++){
    const row=y*(w*4+1);
    assert.equal(raw[row],0);
    for(let x=0;x<w;x++){
      const value=raw.readUInt32BE(row+1+x*4);
      assert(value===0||(value&255)===255,'Alfa intermediário');
      c.dot(x,y,value>>>8);
    }
  }
  assert(c.data.some(Boolean));
  return c;
}
const png=path=>decode(readFileSync(path));
const info=path=>JSON.parse(readFileSync(path,'utf8'));
const palette=new Set(readFileSync(join(vale,'paleta.hex'),'utf8').trim().split(/\r?\n/).map(hex=>parseInt(hex,16)));
assert.equal(palette.size,32);

function sheet(name,w,h,expectedClips,perClip){
  const path=join(vale,name),image=png(path+'.png');
  const meta=info(path+'.json'),atlas=info(path+'.atlas.json'),anim=info(path+'.anim.json');
  assert.equal(atlas.format,'gameide-atlas');assert.equal(anim.format,'gameide-anim');
  assert.equal(atlas.image,'assets/'+name+'.png');assert.equal(anim.atlas,'assets/'+name+'.atlas.json');
  assert.equal(meta.frameWidth,w);assert.equal(meta.frameHeight,h);
  assert.equal(meta.animations.length,expectedClips);assert.equal(anim.clips.length,expectedClips);
  assert.equal(atlas.grid.cellW,w);assert.equal(atlas.grid.cellH,h);
  assert.equal(image.w,w*meta.columns);assert.equal(image.h*image.w,atlas.frames.length*w*h);
  assert.equal(atlas.frames.length,expectedClips*perClip);
  const colors=new Set(image.data);
  for(const col of colors) if(col) assert(palette.has(col),name+' usa cor '+col.toString(16));
  const names=new Set(),seen=new Set(),cells=[];
  for(let i=0;i<atlas.frames.length;i++){
    const f=atlas.frames[i];
    assert(!names.has(f.name)); names.add(f.name);
    assert.equal(f.w,w);assert.equal(f.h,h);
    assert.equal(f.x,i%meta.columns*w);assert.equal(f.y,Math.floor(i/meta.columns)*h);
    const frame=new Pixels(w,h);frame.stamp(image,-f.x,-f.y);
    assert(frame.data.some(Boolean),'Quadro vazio '+f.name);cells.push(frame);
  }
  anim.clips.forEach((clip,i)=>{
    const seq=meta.animations[i];
    assert.equal(seq.name,clip.name);assert.equal(seq.fps,clip.fps);assert(seq.fps>0);
    assert.equal(seq.frames.length,perClip);
    assert.deepEqual(clip.frames,seq.frames.map(frame=>atlas.frames[frame].name));
    const distinct=new Set();
    for(const frame of seq.frames){distinct.add(cells[frame].data.toString());seen.add(frame);}
    if(perClip>1) assert(distinct.size>=3,clip.name+' sem poses distintas');
  });
  assert.equal(seen.size,atlas.frames.length);
  console.log(name,atlas.frames.length+' quadros',anim.clips.length+' clipes',colors.size-1+' cores');
  return {cells,names};
}
const farmer=sheet('cartografa',16,16,40,6);
for(const dir of ['sul','norte','leste','oeste']) for(const action of ['parada','andar','regar','carpir','colher','machado','picareta','lancar','recolher','dormir']){
  for(let i=0;i<6;i++) assert(farmer.names.has(action+'_'+dir+'_'+i));
}
const edit=info(join(vale,'regar.pixel.json'));assert.equal(edit.format,'gameide-pixel');assert.equal(edit.frames.length,6);
edit.frames.forEach(({cels},i)=>{
  const cel=decode(Buffer.from(cels[0].split(',')[1],'base64'));
  assert.deepEqual(cel.data,farmer.cells[9*6+i].data);
});
const portraits=sheet('retratos',48,48,21,1);
assert.equal(new Set(portraits.cells.map(c=>c.data.toString())).size,21);
const orchard=png(join(vale,'pomar.png'));
assert.equal(orchard.w,320);assert.equal(orchard.h,180);
assert.notDeepEqual(orchard.data,png(join(vale,'fundo.png')).data);
const characters=info(join(vale,'elenco.json')).characters;
assert.equal(characters.length,7);
for(const {id} of characters) for(const mood of ['neutro','feliz','triste']) assert(portraits.names.has(id+'_'+mood));
sheet('efeitos',16,16,5,6);sheet('ui/icones',16,16,36,1);
const ui=info(join(vale,'ui/layout.json'));assert.equal(ui.inventory.columns*ui.inventory.rows,36);
for(const [file,b] of Object.entries(ui.slices)){
  const c=png(join(vale,'ui',file));
  assert(c.w>b.left+b.right&&c.h>b.top+b.bottom);
}
for(const name of ['hotbar','inventario','dialogo','pausa','loja','energia','energia-vazia','energia-cheia','relogio','moeda','coracao','primavera','verao','outono','inverno','sol','chuva','tempestade']) png(join(vale,'ui',name+'.png'));
for(const id of ['vale-do-orvalho','ecos-de-sumire','coroa-de-ferrugem']){
  const folder=join(games,id,'assets');
  assert(existsSync(join(games,id,'ASSETS_LICENSES.md')));
  const title=png(join(folder,'titulo.png')),spec=info(join(folder,'titulo.json'));
  assert.equal(title.w,320);assert.equal(title.h,180);assert(title.data.every(Boolean));
  const test=new Pixels(spec.width,spec.height);
  for(const layer of spec.layers) test.stamp(png(join(folder,layer.image)),layer.x,layer.y);
  assert.deepEqual(test.data,title.data);
  console.log(spec.title,'320×180',spec.layers.length+' camadas');
}

verifyWorlds(png,info,palette);
const {verifyEditor} = await import('./worlds/verify-editor.mjs');
await verifyEditor();
