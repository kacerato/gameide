import type { Plugin, ViteDevServer, PreviewServer } from 'vite';
import { randomBytes } from 'node:crypto';
import { networkInterfaces } from 'node:os';
import type { AddressInfo } from 'node:net';

interface Room {
  key: string;
  owner: string;
  until: number;
  revision: number;
  game?: Buffer;
  devices: Map<string,{name:string; seen:number; state:string}>;
}

const lifetime = 10 * 60 * 1000;
const maxBytes = 32 * 1024 * 1024;
const token = () => randomBytes(24).toString('base64url');

function connect(server:ViteDevServer|PreviewServer) {
  const rooms = new Map<string,Room>();
  const cleanup = () => { for (const [id,r] of rooms) if (r.until < Date.now()) rooms.delete(id); };
  const timer = setInterval(cleanup,30000);
  timer.unref();
  server.httpServer?.once('close',()=>{clearInterval(timer);rooms.clear();});
  server.middlewares.use('/_gameide/remote', async(req,res) => {
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Type','application/json');
    const send=(status:number,payload:unknown={})=>{res.statusCode=status;res.end(JSON.stringify(payload));};
    if (req.method!=='POST' || req.headers['x-gameide']!=='preview') return send(405);
    const origin = req.headers.origin;
    if (!origin || !['http://'+req.headers.host,'https://'+req.headers.host].includes(origin)) return send(403);
    const action = req.url?.slice(1);
    const auth = String(req.headers['x-room-key'] || '');
    const address = server.httpServer?.address() as AddressInfo | undefined;
    if (action==='new') {
      cleanup();
      if (rooms.size>=4) return send(429);
      const id=token(), r:Room={key:token(),owner:token(),until:Date.now()+lifetime,devices:new Map(),revision:0};
      rooms.set(id,r);
      const u = new URL(origin);
      if (['localhost','127.0.0.1','[::1]'].includes(u.hostname) && ['::','0.0.0.0'].includes(address?.address || '')) {
        const ips=Object.values(networkInterfaces()).flat();
        const lan=ips.find(ip=>ip && ip.family==='IPv4' && !ip.internal && /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip.address));
        if (lan) u.hostname=lan.address;
      }
      return send(200,{id,owner:r.owner,link:u.origin+'/remote.html#'+id+'.'+r.key});
    }
    const id=String(req.headers['x-room-id']||'');
    const r=rooms.get(id);
    if (!r || r.until < Date.now()) return send(410);
    if (action==='join') {
      if (auth!==r.key) return send(403);
      const tag=String(req.headers['x-client-id']||'');
      if (!/^[0-9a-f]{16}$/.test(tag)) return send(400);
      if (!r.devices.has(tag) && r.devices.size>=12) return send(429);
      const name=String(req.headers['x-device']||'Web').slice(0,36);
      const state=String(req.headers['x-state']||'iniciando').slice(0,32);
      r.devices.set(tag,{name,seen:Date.now(),state});
      if (!r.game || Number(req.headers['x-revision'])===r.revision) return send(204);
      res.setHeader('Content-Type','application/zip');
      res.setHeader('X-Revision',r.revision);
      res.end(r.game);
      return;
    }
    if (auth!==r.owner) return send(403);
    if (action==='close') {rooms.delete(id);return send(200);}
    if (action==='status') {
      r.until=Date.now()+lifetime;
      const devices=[];
      for (const [tag,d] of r.devices) {
        const age=Date.now()-d.seen;
        if (age>60000) r.devices.delete(tag);
        else devices.push({...d,tag,online:age<8000});
      }
      return send(200,{devices,revision:r.revision});
    }
    if(action!=='publish') return send(404);
    if(Number(req.headers['content-length'])>maxBytes) return send(413);
    let size=0;
    const chunks:Buffer[]=[];
    try {
      for await(const data of req) {
        size+=data.length;
        if(size>maxBytes) return send(413);
        chunks.push(data);
      }
      if(!size) return send(400);
      r.game=Buffer.concat(chunks);
      r.revision++;
      r.until=Date.now()+lifetime;
      send(200,{revision:r.revision});
    } catch {send(400);}
  });
}

export function previewRelay(): Plugin {
  return {name:'gameide-preview',configureServer:connect,configurePreviewServer:connect};
}
