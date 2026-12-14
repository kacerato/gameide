import { chromium } from 'playwright-core'; import fs from 'fs';
const svg = fs.readFileSync('../../../public/brand/symbol.svg','utf8');
const b = await chromium.launch({ channel:'msedge', headless:true }); const p = await b.newPage();
await p.setContent(`<canvas id=c width=16 height=16></canvas>`);
const r = await p.evaluate(async (svg) => { const img = new Image(); img.src = 'data:image/svg+xml;base64,' + btoa(svg); await img.decode(); const c = document.getElementById('c').getContext('2d'); c.imageSmoothingEnabled=false; c.drawImage(img,0,0,16,16); const d = c.getImageData(0,0,16,16).data; const rows=[]; for(let y=0;y<16;y++){let s='';for(let x=0;x<16;x++){const i=(y*16+x)*4; if(d[i+3]<128){s+='.';continue;} const hx='#'+[d[i],d[i+1],d[i+2]].map(v=>v.toString(16).padStart(2,'0')).join(''); s+= hx==='#5ef2be'?'m':hx==='#1eb190'?'d':hx==='#ffbb62'?'a':'?';} rows.push(s);} return rows.join('\n'); }, svg);
console.log(r); await b.close();
