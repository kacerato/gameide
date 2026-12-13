// beforeDevCommand: reuse a Vite dev server already serving this project on
// :5173 (other tools/sessions), otherwise start one.
import { spawn } from 'node:child_process';

const url = 'http://localhost:5173/';
let running = false;
try { running = (await fetch(url, { signal: AbortSignal.timeout(1500) })).ok; } catch { running = false; }

if (running) {
  console.log(`[gameide] usando o servidor Vite já ativo em ${url}`);
  setInterval(() => {}, 1 << 30); // stay alive while tauri dev runs
} else {
  const child = spawn('npx', ['vite', '--port', '5173', '--strictPort'], { stdio: 'inherit', shell: true });
  child.on('exit', (code) => process.exit(code ?? 0));
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => child.kill(sig));
}
