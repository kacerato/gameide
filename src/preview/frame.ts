import { pixelSvg } from '../ui/pixel-icons';
/**
 * Runs INSIDE the preview iframe. Loads the framework runtime extension,
 * forwards IDE commands to it and runtime events back to the IDE.
 */
import { runtimeLoaderFor } from '../core/registry';
import type { PreviewCommand, PreviewMessage } from '../core/preview-protocol';
import { NO_PREVIEW_INSETS, type PreviewInsets } from '../core/preview-safe-area';
import type { GameRuntime, ProjectManifest, Resolution, RuntimeEvent, Breakpoint } from '../core/types';

interface BootMsg {
  type: 'boot'; framework: string; files: Record<string, Uint8Array>; manifest: ProjectManifest;
  resolution: Resolution; safeInsets?: PreviewInsets; breakpoints: Breakpoint[]; debug: boolean; stopOnEntry: boolean;
}
type FrameOptions = { type: 'frame:options'; scaleMode?: 'fit' | 'pixel' | 'native'; gamepad?: boolean };

const canvas = document.getElementById('game') as HTMLCanvasElement;
const msg = document.getElementById('msg')!;
const pad = document.getElementById('pad')!;
let runtime: GameRuntime | null = null;
let safeInsets: Readonly<PreviewInsets> = NO_PREVIEW_INSETS;
let resolution: Resolution = { width: 800, height: 600 };
let scaleMode: 'fit' | 'pixel' | 'native' = 'fit';

const post = (m: PreviewMessage) => parent.postMessage(m, '*');
const emit = (event: RuntimeEvent) => post({ type: 'runtime', event });

function layout() {
  canvas.width = resolution.width;
  canvas.height = resolution.height;
  const vw = innerWidth, vh = innerHeight;
  let s = Math.min(vw / resolution.width, vh / resolution.height);
  if (scaleMode === 'pixel') s = s >= 1 ? Math.floor(s) : s;
  if (scaleMode === 'native') s = 1;
  canvas.style.width = resolution.width * s + 'px';
  canvas.style.height = resolution.height * s + 'px';
  canvas.classList.toggle('pixel', scaleMode === 'pixel');
}
addEventListener('resize', layout);

addEventListener('error', (e) => emit({ type: 'error', message: e.message, fatal: false }));
addEventListener('unhandledrejection', (e) => emit({ type: 'error', message: String((e.reason as Error)?.message ?? e.reason), fatal: false }));

/* ----- virtual gamepad: synthesizes keyboard events so every runtime gets them ----- */
const PAD: { label: string; key: string; code: string; x: string; y: string }[] = [
  { label: 'arrow-up', key: 'ArrowUp', code: 'ArrowUp', x: '70px', y: '130px' },
  { label: 'arrow-down', key: 'ArrowDown', code: 'ArrowDown', x: '70px', y: '18px' },
  { label: 'arrow-left', key: 'ArrowLeft', code: 'ArrowLeft', x: '14px', y: '74px' },
  { label: 'arrow-right', key: 'ArrowRight', code: 'ArrowRight', x: '126px', y: '74px' },
  { label: 'A', key: ' ', code: 'Space', x: 'calc(100% - 80px)', y: '90px' },
  { label: 'B', key: 'z', code: 'KeyZ', x: 'calc(100% - 146px)', y: '120px' },
  { label: 'X', key: 'x', code: 'KeyX', x: 'calc(100% - 146px)', y: '40px' },
  { label: 'enter', key: 'Enter', code: 'Enter', x: 'calc(100% - 80px)', y: '12px' },
];
function keyEvent(type: 'keydown' | 'keyup', key: string, code: string) {
  const ev = new KeyboardEvent(type, { key, code, bubbles: true });
  window.dispatchEvent(ev);
  canvas.dispatchEvent(new KeyboardEvent(type, { key, code, bubbles: false }));
}
for (const b of PAD) {
  const el = document.createElement('div');
  el.className = 'pbtn'; el.setAttribute('aria-label', b.key);
  if (b.label.length === 1) el.textContent = b.label; else el.innerHTML = pixelSvg(b.label);
  el.style.left = b.x; el.style.bottom = b.y;
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); el.setPointerCapture(e.pointerId); el.classList.add('down'); keyEvent('keydown', b.key, b.code); });
  const up = () => { if (!el.classList.contains('down')) return; el.classList.remove('down'); keyEvent('keyup', b.key, b.code); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  pad.append(el);
}

async function boot(m: BootMsg) {
  resolution = m.resolution;
  safeInsets = m.safeInsets ?? NO_PREVIEW_INSETS;
  layout();
  const loader = runtimeLoaderFor(m.framework);
  if (!loader) { msg.textContent = `Sem runtime web para "${m.framework}".`; emit({ type: 'error', message: `Sem runtime web para ${m.framework}`, fatal: true }); return; }
  try {
    const factory = (await loader()).default;
    runtime = await factory();
    msg.textContent = '';
    canvas.focus();
    await runtime.start({
      canvas,
      files: new Map(Object.entries(m.files)),
      manifest: m.manifest,
      resolution: m.resolution,
      breakpoints: m.breakpoints,
      debug: m.debug,
      stopOnEntry: m.stopOnEntry,
      host: { emit, assetBase: new URL('./', location.href).href, previewSafeInsets: () => safeInsets },
    });
  } catch (e: any) {
    msg.textContent = 'Erro ao iniciar:\n' + (e?.message ?? e);
    emit({ type: 'error', message: String(e?.message ?? e), fatal: true });
  }
}

async function command(c: PreviewCommand) {
  const r = runtime;
  const reply = async (id: number, fn: () => Promise<unknown> | undefined) => {
    try {
      const p = fn();
      if (!p) throw new Error('não suportado por este runtime');
      post({ type: 'response', id, result: await p });
    } catch (e: any) { post({ type: 'response', id, error: String(e?.message ?? e) }); }
  };
  switch (c.type) {
    case 'pause': r?.pause(); break;
    case 'resume': r?.resume(); break;
    case 'stop': r?.stop(); runtime = null; break;
    case 'continue': r?.continue?.(); break;
    case 'step': r?.step?.(c.kind); break;
    case 'setBreakpoints': r?.setBreakpoints?.(c.breakpoints); break;
    case 'hotReload': {
      const ok = r?.hotReload ? await r.hotReload(c.changed) : false;
      emit({ type: 'hotReloaded', ok });
      break;
    }
    case 'resize': resolution = c.resolution; safeInsets = c.safeInsets ?? NO_PREVIEW_INSETS; layout(); r?.resize?.(c.resolution); break;
    case 'input': keyEvent(c.down ? 'keydown' : 'keyup', c.name, c.name); break;
    case 'getScopes': await reply(c.id, () => r?.getScopes?.(c.frameId)); break;
    case 'getVariables': await reply(c.id, () => r?.getVariables?.(c.ref)); break;
    case 'evaluate': await reply(c.id, () => r?.evaluate?.(c.expr, c.frameId)); break;
    case 'repl': await reply(c.id, () => r?.repl?.(c.code)); break;
  }
}

addEventListener('message', (e: MessageEvent) => {
  if (e.source !== parent) return;
  const m = e.data as BootMsg | PreviewCommand | FrameOptions;
  if (m.type === 'boot') void boot(m as BootMsg);
  else if (m.type === 'frame:options') {
    const o = m as FrameOptions;
    if (o.scaleMode) { scaleMode = o.scaleMode; layout(); }
    if (o.gamepad != null) pad.classList.toggle('on', o.gamepad);
  } else void command(m as PreviewCommand);
});

parent.postMessage({ type: 'frame:ready' }, '*');
