import { previewRelay } from './scripts/preview-relay.ts';
import { gamesBridge } from './scripts/games-bridge.ts';
import { runnerProxy } from './scripts/runner-proxy.ts';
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
  plugins: [previewRelay(), gamesBridge(), runnerProxy()],
  resolve: { alias: { '@core': resolve(import.meta.dirname, 'src/core') } },
  server: { host: true, headers: isolation, watch: { ignored: ['**/media/**', '**/games/*/builds/**', '**/games/_builds-android/**', '**/src-tauri/target/**'] } },
  preview: { headers: isolation },
  // wasmoon is UMD: let Vite pre-bundle it (CJS interop). Code passes the
  // wasm URL explicitly via 'wasmoon/dist/glue.wasm?url'.
  optimizeDeps: { include: ['wasmoon'] },
  build: {
    target: 'es2022',
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        remote: resolve(import.meta.dirname, 'remote.html'),
        preview: resolve(import.meta.dirname, 'preview.html'),
      },
    },
  },
});
