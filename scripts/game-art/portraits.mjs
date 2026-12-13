import { Pixels, tiny as p, vale, sheet } from './pixels.mjs';

export const cast=[
  ['lia','Cartógrafa',p.peach,p.sand,p.copper,p.brick,p.teal,p.pine],
  ['bento','Pescador',p.sand,p.clay,p.light,p.steel,p.blue,p.navy],
  ['iara','Florista',p.clay,p.umber,p.umber,p.ink,p.fern,p.pine],
  ['tome','Ferreiro',p.peach,p.sand,p.brick,p.umber,p.slate,p.storm],
  ['bia','Inventora',p.sand,p.clay,p.storm,p.night,p.orange,p.brick],
  ['lume','Faroleira',p.oat,p.sand,p.white,p.light,p.pink,p.plum],
  ['nilo','Entregador',p.clay,p.umber,p.ink,p.night,p.grass,p.fern],
];
function bloom(c,x,y,col){
  for (const [a,b] of [[0,-2],[2,0],[0,2],[-2,0]]) c.oval(x+a,y+b,1,1,col);
  c.box(x-1,y-1,3,3,p.honey); c.dot(x-1,y-1,p.gold);
}
function shoulders(c,jacket,shade,skin){
  c.polygon([[3,47],[5,43],[10,40],[20,37],[29,37],[39,40],[44,43],[45,47]],shade);
  c.polygon([[5,47],[7,43],[15,40],[22,39],[27,39],[40,42],[43,47]],jacket);
  c.box(19,33,11,7,skin);c.box(22,39,5,3,skin);
  c.line(10,47,12,43,shade);c.line(38,47,36,43,shade);
}
function face(c,skin,shadow,wide){
  for(const x of [10,38]){
    c.oval(x,27,3,4,skin);c.oval(x,27,1,2,shadow);
  }
  c.box(12-wide,14,25+wide*2,15,shadow);c.oval(24,27,12+wide,11,shadow);
  c.box(13-wide,16,23+wide*2,12,skin); c.oval(24,26,11+wide,10,skin);
  c.box(23,29,2,2,shadow); c.dot(25,30,shadow);
  for(const x of [15,33]) c.box(x-2,29,4,2,skin===p.clay?p.copper:p.coral);
}
function expression(c,mood,eyeY,owner){
  for(let sign of [-1,1]){
    const x=24+sign*6,y=eyeY;
    if(mood===1){
      c.box(x-2,y,5,1,p.ink);c.box(x-1,y-1,3,1,p.ink);c.dot(x-2,y+1,p.ink);c.dot(x+2,y+1,p.ink);
    }else{
      c.box(x-1,y-2,3,5,p.ink);
      c.dot(x-1,y-2,p.white);
      c.dot(x,y+2,mood===2?p.blue:p.umber);
      if(mood===2){c.box(x+sign,y+2,2,1,p.ice);c.dot(x+sign,y+3,p.blue);}
    }
    if(mood===2) c.path([[x-2*sign,y-6],[x,y-5],[x+2*sign,y-4]],p.ink);
    else{
      const dy=mood===1?6:5;
      c.box(x-2,y-dy,5,1,p.ink);
      c.dot(x+2*sign,y-dy+1,p.ink);
      if(owner==='bento'||owner==='tome') c.box(x-2,y-dy-1,5,1,p.umber);
    }
  }
  const mouth=owner==='nilo'?33:32;
  if(mood===0) c.box(22,mouth,5,1,p.ink);
  if(mood===1){
    c.box(21,mouth-1,7,2,p.ink); c.box(22,mouth,5,2,p.wine);
    c.box(22,mouth-1,5,1,p.cream); c.box(23,mouth+1,3,1,p.coral);
  }
  if(mood===2){c.box(22,mouth-1,5,1,p.ink);c.dot(21,mouth,p.ink);c.dot(27,mouth,p.ink);}
}

export function portrait(index,mood){
  const [id,,skin,shadow,hair,low,jacket,shade]=cast[index];
  const c=new Pixels(48,48);
  if(id==='lia'){
    c.oval(24,24,16,16,low);
    for(const x of [9,39]){
      c.oval(x,32,4,7,low); c.oval(x-1,31,3,5,hair);c.box(x-3,36,6,2,p.red);c.box(x-2,38,5,4,low);
    }
  }
  if(id==='iara'){
    for(const [x,y,r] of [[10,18,7],[7,26,6],[9,33,7],[17,10,8],[24,9,8],[31,11,8],[37,18,7],[40,25,6],[38,33,7],[24,24,15]]){
      c.oval(x,y,r,r,low);c.oval(x-1,y-1,r-2,r-2,hair);
      c.box(x-3,y-r+2,3,1,p.clay);c.dot(x-4,y-r+3,p.clay);
    }
  }else if(id==='lume'){
    c.oval(19,8,9,6,low); c.oval(18,7,8,5,hair);
    c.box(11,10,18,2,p.plum);
    c.oval(24,22,15,13,low);
  }else if(id==='bia'){
    c.oval(22,24,16,17,low);c.oval(38,31,6,10,hair);c.oval(39,34,4,7,low);
    c.box(38,24,5,3,p.red);
  }else if(id!=='iara') c.oval(24,19,15,14,low);
  shoulders(c,jacket,shade,shadow);
  face(c,skin,shadow,id==='tome'||id==='bento'?1:0);
  switch(id){
    case 'lia':
      c.box(9,15,5,11,low);c.box(34,14,4,11,low);
      c.polygon([[12,13],[33,15],[35,23],[28,16],[19,18],[14,22],[14,26],[11,22]],hair);
      c.line(20,16,16,19,p.honey); c.line(31,17,33,19,p.honey);
      c.oval(24,13,20,4,p.copper); c.oval(24,12,20,3,p.gold);
      c.box(11,7,26,6,p.honey); c.box(14,4,20,5,p.honey); c.box(17,3,14,2,p.gold);
      c.box(13,8,23,4,p.pine);c.box(11,9,26,2,p.teal);
      c.line(17,5,20,5,p.cream);c.line(13,7,15,6,p.gold);
      bloom(c,34,9,p.cream); c.box(36,12,4,3,p.red); c.box(35,15,2,4,p.wine);
      c.polygon([[13,38],[24,40],[34,38],[32,42],[22,44],[16,42]],p.wine);
      c.polygon([[14,38],[24,40],[33,38],[27,42],[24,45],[21,42]],p.red);
      c.line(33,40,25,47,p.umber); c.line(34,40,26,47,p.copper);
      c.box(15,29,1,1,p.clay); c.dot(17,30,p.clay);c.dot(34,30,p.clay);
      break;
    case 'bento':
      c.box(9,12,30,6,p.navy);c.oval(24,11,14,7,p.blue);
      c.box(13,6,18,3,p.ice);c.box(10,10,28,3,p.light);
      c.box(9,13,30,4,p.storm);c.box(15,17,17,2,p.night);
      c.box(22,9,5,5,p.honey); c.box(23,9,3,3,p.gold);
      c.box(10,18,3,9,hair);c.box(36,18,3,9,hair);
      c.polygon([[11,26],[16,31],[22,34],[27,34],[33,31],[37,26],[36,35],[30,40],[23,43],[16,39],[12,34]],low);
      c.polygon([[11,26],[16,31],[22,34],[27,34],[33,31],[37,26],[35,34],[27,39],[25,37],[23,41],[19,37],[19,39],[13,33]],hair);
      c.box(13,29,3,1,p.umber);c.box(33,29,3,1,p.umber);
      c.line(13,41,17,46,p.cream); c.line(36,41,31,46,p.cream);
      break;
    case 'iara':
      for(let x of [12,18,28,35,31,25]){
        const y=x===12||x===35?17:13;
        c.oval(x,y,4,4,p.ink);c.oval(x-1,y-1,3,3,p.umber);
      }
      c.path([[7,19],[10,15],[15,11],[22,10],[30,10],[36,14],[39,18]],p.gold);
      bloom(c,11,13,p.coral);bloom(c,17,10,p.cream);bloom(c,8,18,p.gold);
      for(const x of [9,39]){c.oval(x,31,2,3,p.honey);c.oval(x,31,1,2,p.ink);c.dot(x-1,29,p.gold);}
      c.polygon([[15,40],[24,43],[33,40],[27,47],[21,47]],p.cream);
      bloom(c,32,42,p.gold);c.box(27,45,3,1,p.grass);
      break;
    case 'tome':
      c.oval(23,11,14,7,low);
      c.polygon([[9,18],[7,10],[12,11],[14,4],[19,6],[25,2],[25,6],[33,4],[32,7],[38,9],[35,18],[31,15],[20,17],[15,19]],hair);
      c.line(17,11,21,8,p.copper); c.line(28,11,32,9,p.copper);
      c.box(8,14,31,3,p.wine); c.box(9,14,30,1,p.red); c.box(31,13,6,5,p.red);
      c.box(37,15,5,3,p.wine);c.box(39,18,4,4,p.red);
      c.box(11,17,3,8,low);c.box(35,17,3,8,low);
      c.oval(23,36,6,3,low); c.box(22,34,5,2,hair);
      c.box(11,40,3,8,p.umber);c.box(34,40,3,8,p.umber);
      c.box(13,44,22,4,p.clay); c.box(13,45,2,2,p.honey); c.box(32,45,2,2,p.honey);
      c.line(31,26,34,31,p.brick);
      break;
    case 'bia':
      c.polygon([[8,22],[10,12],[19,5],[28,6],[36,10],[39,22],[35,19],[30,16],[24,19],[27,14],[19,19],[13,18],[12,25]],hair);
      c.box(7,15,3,14,p.honey);c.box(9,20,4,10,p.slate);c.box(6,22,5,5,p.honey);c.box(7,23,3,3,p.cream);
      c.box(37,20,4,8,p.honey);
      c.box(8,11,31,3,p.umber);
      for(const x of [17,31]){
        c.oval(x,11,6,5,p.ink);c.oval(x,11,5,4,p.honey);c.oval(x,11,4,3,p.navy);
        c.line(x-4,11,x-2,9,p.aqua);c.line(x-3,12,x,9,p.ice); c.dot(x+3,12,p.blue);
      }
      c.polygon([[11,40],[16,38],[23,43],[15,46]],p.gold);
      c.polygon([[37,40],[31,38],[25,43],[33,46]],p.gold);
      c.box(23,42,2,6,p.ink); c.box(23,43,2,2,p.light);
      break;
    case 'lume':
      c.oval(24,15,14,7,hair);
      c.polygon([[10,19],[15,12],[27,11],[34,16],[29,16],[18,20],[16,19],[12,26]],hair);
      c.line(18,17,27,13,low); c.line(14,18,19,16,low);
      c.box(10,18,3,10,low);c.box(36,16,3,11,hair);
      c.line(33,12,38,10,p.honey);
      c.box(34,11,2,3,p.coral);
      for(const x of [18,30]){
        c.oval(x,26,5,4,p.plum); c.oval(x,26,4,3,p.cream);
        c.line(x-4,26,x-3,24,p.white); c.box(x-2,31,3,1,p.clay);
      }
      c.box(23,25,3,1,p.plum);
      c.box(13,39,22,3,p.plum);c.box(16,41,14,2,p.pink);
      c.oval(24,43,3,3,p.honey);c.oval(24,43,2,2,p.aqua);c.dot(23,42,p.white);
      break;
    case 'nilo':
      c.polygon([[8,15],[11,9],[21,4],[34,9],[39,16],[36,24],[32,17],[30,21],[25,17],[24,21],[17,18],[15,21],[13,20],[11,26]],hair);
      c.oval(25,10,15,6,p.fern);c.oval(22,10,13,5,p.grass);
      c.box(9,13,30,3,p.pine); c.oval(18,15,15,2,p.fern);
      c.box(20,4,5,2,p.lime);
      c.box(31,8,7,5,p.cream);c.line(31,8,34,10,p.red);c.line(37,8,34,10,p.red);
      c.box(35,25,2,4,p.gold);c.dot(36,28,p.white);
      c.polygon([[16,39],[22,41],[28,40],[33,39],[27,44],[21,45]],p.honey);
      c.box(28,41,8,3,p.gold); c.line(17,40,25,47,p.umber);c.line(15,40,23,47,p.clay);
      break;
  }
  expression(c,mood,id==='lume'?26:25,id);
  return c.outline();
}
export function portraitSheet(){
  const poses=['neutro','feliz','triste'];
  return sheet(vale,'retratos',cast.map(([name],i)=>({name,fps:1,mode:'once',states:poses,cells:poses.map((_,j)=>portrait(i,j))})));
}
