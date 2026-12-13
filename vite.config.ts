import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// Cross-origin isolation lets runtimes use SharedArrayBuffer/Atomics
// (blocking breakpoints inside workers) when the browser supports it.
const isolation = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

export default defineConfig({
  base: './',
  resolve: { alias: { '@core': resolve(__dirname, 'src/core') } },
  server: { host: true, headers: isolation },
  preview: { headers: isolation },
  // wasmoon is UMD: let Vite pre-bundle it (CJS interop). Code passes the
  // wasm URL explicitly via 'wasmoon/dist/glue.wasm?url'.
  optimizeDeps: { include: ['wasmoon'] },
  build: {
    target: 'es2022',
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        preview: resolve(__dirname, 'preview.html'),
      },
    },
  },
});
