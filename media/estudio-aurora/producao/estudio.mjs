import { createServer } from "vite";
import { resolve } from "node:path";
const server=await createServer({
  cacheDir:resolve("media/estudio-aurora/lab/vite"),
  server:{host:'127.0.0.1',port:5274,strictPort:true,
    watch:{ignored:["**/media/**","**/games/**","**/src-tauri/**","**/docs/**","**/native/**"]}},
});
await server.listen();
server.printUrls();
