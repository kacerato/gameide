import {createServer} from 'vite';
import {resolve} from 'node:path';
const server = await createServer({
  cacheDir: resolve('media/costa-brava/lab/vite'),
  server:{host:'127.0.0.1',port:5284,strictPort:true,hmr:false,watch:null},
});
await server.listen();
server.printUrls();
