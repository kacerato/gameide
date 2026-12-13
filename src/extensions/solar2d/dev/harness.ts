/**
 * Dev harness: runs the Solar2D web runtime standalone (no IDE), with a template
 * or files injected via window.__files. Open /src/extensions/solar2d/dev/harness.html?t=solar2d-physics
 */
import factory from '../runtime/index';
import { templates } from '../templates';
import type { GameRuntime, RuntimeEvent } from '../../../core/types';

const logEl = document.getElementById('log')!;
const canvas = document.getElementById('game') as HTMLCanvasElement;
canvas.width = 320; canvas.height = 480;
const events: RuntimeEvent[] = [];
(window as any).__events = events;
const enc = new TextEncoder();

let res = { width: 320, height: 480 };
async function boot(files: Map<string, Uint8Array>, debug = false) {
  (window as any).__rt?.stop();
  const rt: GameRuntime = await factory();
  (window as any).__rt = rt;
  await rt.start({
    canvas, files, debug, breakpoints: [], stopOnEntry: false, resolution: res,
    manifest: { name: 'harness', framework: 'solar2d', version: '1', entry: 'main.lua', resolution: res, orientation: 'portrait', settings: {} },
    host: {
      assetBase: location.origin + '/',
      emit(ev) {
        events.push(ev);
        if (ev.type === 'metrics') return;
        logEl.textContent += JSON.stringify(ev) + '\n';
      },
    },
  });
}

const id = new URLSearchParams(location.search).get('t') ?? 'solar2d-empty';
const tpl = templates.find((t) => t.id === id)!;
const list = typeof tpl.files === 'function' ? await tpl.files() : tpl.files;
const files = new Map(list.map((f) => [f.path, typeof f.content === 'string' ? enc.encode(f.content) : f.content]));
(window as any).__boot = (extra: Record<string, string | Uint8Array> = {}, debug = false) => {
  for (const [k, v] of Object.entries(extra)) files.set(k, typeof v === 'string' ? enc.encode(v) : v);
  return boot(files, debug);
};
/** roda um jogo de games/<id> (lista de arquivos relativa à pasta do jogo) */
(window as any).__bootGame = async (dir: string, paths: string[], w = 320, h = 480) => {
  files.clear();
  res = { width: w, height: h };
  await Promise.all(paths.map(async (p) => {
    const r = await fetch(`/${dir}/${p}`);
    files.set(p, new Uint8Array(await r.arrayBuffer()));
  }));
  return boot(files);
};
(window as any).__reload = (path: string, src: string) => (window as any).__rt.hotReload([{ path, data: enc.encode(src) }]);
(window as any).__tap = (x: number, y: number, phase: 'began' | 'moved' | 'ended' = 'began') => {
  const r = canvas.getBoundingClientRect();
  const type = phase === 'began' ? 'pointerdown' : phase === 'moved' ? 'pointermove' : 'pointerup';
  canvas.dispatchEvent(new PointerEvent(type, { clientX: r.left + (x * r.width) / res.width, clientY: r.top + (y * r.height) / res.height, pointerId: 1, bubbles: true, buttons: phase === 'ended' ? 0 : 1 }));
};
await boot(files);
