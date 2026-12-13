import type { Disposable, ExtensionContext } from '../../core/types';
import { fill, h, icon } from '../../ui/dom';
import { History } from '../asset-kit/history';
import { AutoSaver, baseOf, download, readBytes, readJSON, sibling, stem, writeChecked, writeFile } from '../asset-kit/io';
import { btn, injectStyles, numField, section, selectField, sep, smallBtn, token } from '../asset-kit/ui';
import {
  DEFAULT_SFX, SFX_PRESETS, audioContext, clonePcm, cut, decode, encodeWav, fade, gain, mutate, normalize, pcmLength, peak, reverse,
  silence, synth, toAudioBuffer, toMono, type Pcm, type SfxFile, type SfxParams, type Wave,
} from './dsp';

/* ======================================================= waveform widget */

interface WaveView {
  el: HTMLElement;
  setPcm(p: Pcm | null): void;
  /** [a, b) in samples, or null */
  selection(): [number, number] | null;
  setSelection(s: [number, number] | null): void;
  setPlayhead(sample: number | null): void;
  dispose(): void;
}

function waveView(onSelect: () => void): WaveView {
  const stage = h('div', { class: 'ak-stage', style: { flex: '0 0 auto', height: '34%', minHeight: '150px' } });
  const canvas = h('canvas', { class: 'ak-view' }) as HTMLCanvasElement;
  const info = h('div', { class: 'ak-info' });
  stage.append(canvas, info);
  let pcm: Pcm | null = null;
  let sel: [number, number] | null = null;
  let head: number | null = null;
  let peaks: Float32Array | null = null;

  const computePeaks = (w: number) => {
    if (!pcm) return;
    const n = pcmLength(pcm), per = Math.max(1, n / w);
    peaks = new Float32Array(w * 2);
    for (let x = 0; x < w; x++) {
      let mn = 0, mx = 0;
      const a = Math.floor(x * per), b = Math.min(n, Math.floor((x + 1) * per));
      for (const c of pcm.channels) for (let i = a; i < b; i++) { const v = c[i]; if (v < mn) mn = v; if (v > mx) mx = v; }
      peaks[x * 2] = mn; peaks[x * 2 + 1] = mx;
    }
  };

  const draw = () => {
    const r = stage.getBoundingClientRect();
    if (r.width < 2) return;
    const dpr = window.devicePixelRatio || 1;
    const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
    if (canvas.width !== W || canvas.height !== H || !peaks || peaks.length !== W * 2) { canvas.width = W; canvas.height = H; computePeaks(W); }
    const g = canvas.getContext('2d')!;
    g.clearRect(0, 0, W, H);
    if (!pcm || !peaks) return;
    const n = pcmLength(pcm);
    const toX = (s: number) => (s / n) * W;
    if (sel) { g.globalAlpha = 0.22; g.fillStyle = token('--fw'); g.fillRect(toX(sel[0]), 0, toX(sel[1]) - toX(sel[0]), H); g.globalAlpha = 1; }
    g.strokeStyle = token('--line'); g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke();
    g.fillStyle = token('--dim');
    for (let x = 0; x < W; x++) {
      const mn = peaks[x * 2], mx = peaks[x * 2 + 1];
      const y0 = (1 - mx) * H / 2, y1 = (1 - mn) * H / 2;
      g.fillRect(x, y0, 1, Math.max(1, y1 - y0));
    }
    if (head != null) { g.fillStyle = token('--fw'); g.fillRect(toX(head), 0, 2 * dpr, H); }
    const secs = (s: number) => (s / pcm!.sampleRate).toFixed(2) + 's';
    info.textContent = `${secs(n)} · ${pcm.sampleRate} Hz · ${pcm.channels.length === 1 ? 'mono' : pcm.channels.length + ' canais'} · pico ${(20 * Math.log10(peak(pcm) || 1e-9)).toFixed(1)} dB` + (sel ? ` · seleção ${secs(sel[0])}–${secs(sel[1])}` : '');
  };
  const ro = new ResizeObserver(() => { peaks = null; draw(); });
  ro.observe(stage);

  let downX = 0, dragging = false;
  const sampleAt = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); return Math.max(0, Math.min(pcmLength(pcm!), Math.round(((e.clientX - r.left) / r.width) * pcmLength(pcm!)))); };
  canvas.addEventListener('pointerdown', (e) => { if (!pcm) return; try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic or already released pointer */ } dragging = true; downX = sampleAt(e); sel = null; draw(); });
  canvas.addEventListener('pointermove', (e) => { if (!dragging || !pcm) return; const s = sampleAt(e); sel = s === downX ? null : [Math.min(downX, s), Math.max(downX, s)]; draw(); });
  const up = () => { if (!dragging) return; dragging = false; if (sel && sel[1] - sel[0] < (pcm?.sampleRate ?? 44100) * 0.005) sel = null; draw(); onSelect(); };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);

  return {
    el: stage,
    setPcm(p) { pcm = p; peaks = null; if (sel && p && sel[1] > pcmLength(p)) sel = null; draw(); },
    selection: () => sel,
    setSelection(s) { sel = s; draw(); },
    setPlayhead(s) { head = s; draw(); },
    dispose() { ro.disconnect(); },
  };
}

/* ========================================================== player */

class Player {
  private src: AudioBufferSourceNode | null = null;
  private start = 0;
  private offset = 0;
  private raf = 0;
  constructor(private onHead: (s: number | null) => void) {}
  play(p: Pcm, from = 0, to = pcmLength(p), loop = false) {
    this.stop();
    const ac = audioContext();
    const src = ac.createBufferSource();
    src.buffer = toAudioBuffer(p, from, to);
    src.loop = loop;
    src.connect(ac.destination);
    src.onended = () => { if (this.src === src) this.stop(); };
    src.start();
    this.src = src; this.start = ac.currentTime; this.offset = from;
    const len = to - from;
    const tick = () => {
      if (!this.src) return;
      let el = (audioContext().currentTime - this.start) * p.sampleRate;
      if (loop) el %= len;
      this.onHead(this.offset + Math.min(len, el));
      this.raf = requestAnimationFrame(tick);
    };
    tick();
  }
  get playing() { return !!this.src; }
  stop() {
    cancelAnimationFrame(this.raf);
    if (this.src) { const s = this.src; this.src = null; try { s.stop(); } catch { /* already stopped */ } }
    this.onHead(null);
  }
}

/* ================================================== audio file editor */

export function openAudioEditor(el: HTMLElement, file: string, ctx: ExtensionContext): Disposable {
  injectStyles();
  const isWav = /\.wav$/i.test(file);
  let pcm: Pcm | null = null;
  let dirty = false;
  let loop = false;
  const history = new History<Pcm>(20);
  const root = h('div', { class: 'ak-root' });
  const topBar = h('div', { class: 'ak-bar' });
  const wave = waveView(() => render());
  const player = new Player((s) => wave.setPlayhead(s));
  const body = h('div', { class: 'scroll', style: { flex: '1', minHeight: '0', background: 'var(--bg2)' } });
  root.append(topBar, wave.el, body);
  el.append(root);

  const range = (): [number, number] => wave.selection() ?? [0, pcm ? pcmLength(pcm) : 0];
  function apply(fn: (p: Pcm, a: number, b: number) => Pcm | void, keepSel = true) {
    if (!pcm) return;
    player.stop();
    history.push(clonePcm(pcm));
    const [a, b] = range();
    const res = fn(pcm, a, b);
    if (res) pcm = res;
    dirty = true;
    if (!keepSel) wave.setSelection(null);
    wave.setPcm(pcm);
    render();
  }
  function undo() { if (!pcm) return; const s = history.undo(clonePcm(pcm)); if (s) { pcm = s; dirty = true; wave.setPcm(pcm); render(); } }
  function redo() { if (!pcm) return; const s = history.redo(clonePcm(pcm)); if (s) { pcm = s; dirty = true; wave.setPcm(pcm); render(); } }

  async function save() {
    if (!pcm) return;
    const target = isWav ? file : sibling(file, stem(file) + '.wav');
    if (!isWav && !(await writeChecked(ctx, target, encodeWav(pcm)))) return;
    if (isWav) await writeFile(ctx, target, encodeWav(pcm));
    dirty = false; render();
    ctx.notify.info(`Salvo ${target}`, target !== file ? { label: 'Abrir', run: () => void ctx.workbench.openFile(target) } : undefined);
  }

  function render() {
    const sel = wave.selection();
    fill(topBar,
      btn(player.playing ? 'stop' : 'play', player.playing ? 'Parar' : sel ? 'Tocar seleção' : 'Tocar', () => { if (!pcm) return; if (player.playing) player.stop(); else { const [a, b] = range(); player.play(pcm, a, b, loop); } render(); }),
      btn('loop', 'Repetir', () => { loop = !loop; render(); }, loop ? 'on' : ''),
      sep(),
      btn('undo', 'Desfazer', undo), btn('redo', 'Refazer', redo),
      sep(),
      btn(h('span', { style: { display: 'inline-flex', gap: '6px', alignItems: 'center' } }, icon('save'), h('small', null, isWav ? 'Salvar' : 'Exportar WAV')), dirty ? 'Salvar como WAV (há alterações)' : 'Salvar como WAV', () => void save(), dirty ? 'txt on' : 'txt'),
      btn('download', 'Baixar WAV', () => pcm && download(stem(file) + '.wav', encodeWav(pcm), 'audio/wav')),
    );
    const scope = sel ? 'seleção' : 'tudo';
    fill(body,
      section(`Edição (${scope})`,
        h('p', { class: 'muted', style: { margin: '0 0 6px', fontSize: '12.5px' } }, 'Arraste na forma de onda para selecionar um trecho; toque para limpar a seleção.'),
        h('div', { class: 'ak-row' },
          smallBtn('scissors', 'Recortar (manter seleção)', () => apply((p, a, b) => ({ sampleRate: p.sampleRate, channels: p.channels.map((c) => c.slice(a, b)) }), false), { disabled: !sel }),
          smallBtn('trash', 'Apagar trecho', () => apply((p, a, b) => cut(p, a, b), false), { disabled: !sel }),
          h('button', { class: 'btn small', disabled: !sel, onclick: () => apply((p, a, b) => silence(p, a, b)) }, 'Silenciar'),
          h('button', { class: 'btn small', onclick: () => apply((p, a, b) => fade(p, a, b, 'in')) }, 'Fade in'),
          h('button', { class: 'btn small', onclick: () => apply((p, a, b) => fade(p, a, b, 'out')) }, 'Fade out'),
          h('button', { class: 'btn small', onclick: () => apply((p, a, b) => normalize(p, a, b)) }, 'Normalizar'),
          h('button', { class: 'btn small', onclick: () => apply((p, a, b) => gain(p, a, b, Math.pow(10, 3 / 20))) }, '+3 dB'),
          h('button', { class: 'btn small', onclick: () => apply((p, a, b) => gain(p, a, b, Math.pow(10, -3 / 20))) }, '−3 dB'),
          h('button', { class: 'btn small', onclick: () => apply((p, a, b) => reverse(p, a, b)) }, 'Inverter'),
          pcm && pcm.channels.length > 1 && h('button', { class: 'btn small', onclick: () => apply((p) => toMono(p)) }, 'Converter p/ mono'))),
      section('Trim automático',
        h('button', { class: 'btn small', onclick: () => apply((p) => {
          const n = pcmLength(p), th = 0.01;
          let a = 0, b = n;
          while (a < n && p.channels.every((c) => Math.abs(c[a]) < th)) a++;
          while (b > a && p.channels.every((c) => Math.abs(c[b - 1]) < th)) b--;
          return { sampleRate: p.sampleRate, channels: p.channels.map((c) => c.slice(a, b)) };
        }, false) }, 'Remover silêncio do início/fim')),
      !isWav && section('Formato', h('p', { class: 'muted', style: { margin: '0', fontSize: '13px' } }, `${baseOf(file)} é comprimido; as edições são exportadas como ${stem(file)}.wav (o original não é alterado).`)),
    );
  }

  render();
  (async () => {
    try {
      pcm = await decode(await readBytes(ctx, file));
      wave.setPcm(pcm);
      render();
    } catch (e: any) {
      fill(body, h('div', { class: 'ak-empty' }, h('b', null, 'Não foi possível decodificar o áudio'), h('span', { class: 'ak-err' }, String(e?.message ?? e))));
    }
  })();

  return {
    dispose() {
      player.stop(); wave.dispose(); root.remove();
      // same contract as the other editors: closing never loses work
      if (dirty && pcm) {
        const target = isWav ? file : sibling(file, stem(file) + '.wav');
        const data = encodeWav(pcm);
        void ctx.fs.exists(ctx.project.abs(target)).then(async (ex) => {
          if (!isWav && ex) { ctx.notify.warn(`Edições de ${baseOf(file)} descartadas: ${target} já existe`); return; }
          await writeFile(ctx, target, data);
          ctx.notify.info(isWav ? `${baseOf(file)} salvo ao fechar` : `Edições salvas em ${target}`);
        });
      }
    },
  };
}

/* ====================================================== retro SFX editor */

export function openSfxEditor(el: HTMLElement, file: string, ctx: ExtensionContext): Disposable {
  injectStyles();
  let params: SfxParams = { ...DEFAULT_SFX };
  let pcm: Pcm = synth(params);
  let loaded = false;
  const history = new History<string>(60);
  const saver = new AutoSaver(async () => { if (loaded) await writeFile(ctx, file, JSON.stringify({ format: 'gameide-sfx', version: 1, params } satisfies SfxFile, null, 2)); }, 600);
  const root = h('div', { class: 'ak-root' });
  const topBar = h('div', { class: 'ak-bar' });
  const wave = waveView(() => {});
  const player = new Player((s) => wave.setPlayhead(s));
  const body = h('div', { class: 'scroll', style: { flex: '1', minHeight: '0', background: 'var(--bg2)' } });
  root.append(topBar, wave.el, body);
  el.append(root);

  const regen = (play = true) => { pcm = synth(params); wave.setPcm(pcm); if (play) player.play(pcm); };
  let lastSnap = 0;
  const set = (fn: () => void, play = false, rerender = false) => {
    const now = performance.now();
    if (now - lastSnap > 800) history.push(JSON.stringify(params));
    lastSnap = now;
    fn(); saver.touch(); regen(play); if (rerender) render();
  };
  const restore = (s: string | null) => { if (s) { params = JSON.parse(s); saver.touch(); regen(); render(); } };

  async function exportWav() {
    const target = sibling(file, stem(file) + '.wav');
    await writeFile(ctx, target, encodeWav(pcm));
    ctx.notify.info(`Exportado ${target}`);
  }

  function render() {
    const P = params;
    const nf = (label: string, k: keyof SfxParams, min: number, max: number, step = 0.01) =>
      numField(label, () => P[k] as number, (v) => set(() => { (P as any)[k] = v; }), { min, max, step });
    fill(topBar,
      btn('play', 'Tocar', () => player.play(pcm)),
      btn('stop', 'Parar', () => player.stop()),
      sep(),
      btn('dice', 'Aleatório', () => set(() => { const keys = Object.keys(SFX_PRESETS); params = { ...DEFAULT_SFX, ...SFX_PRESETS[keys[Math.floor(Math.random() * keys.length)]]() }; }, true, true)),
      btn('sparkle', 'Mutar levemente', () => set(() => { params = mutate(params); }, true, true)),
      btn('undo', 'Desfazer', () => restore(history.undo(JSON.stringify(params)))),
      btn('redo', 'Refazer', () => restore(history.redo(JSON.stringify(params)))),
      sep(),
      btn(h('span', { style: { display: 'inline-flex', gap: '6px', alignItems: 'center' } }, icon('download'), h('small', null, `Exportar ${stem(file)}.wav`)), 'Exportar WAV', () => void exportWav(), 'txt'),
    );
    fill(body,
      section('Predefinições',
        h('div', { class: 'ak-chips', style: { padding: '0' } }, ...Object.entries(SFX_PRESETS).map(([name, gen]) =>
          h('button', { class: 'ak-chip', onclick: () => set(() => { params = { ...DEFAULT_SFX, ...gen() }; }, true, true) }, name)))),
      section('Onda',
        selectField<Wave>('Forma de onda', [{ value: 'square', label: 'Quadrada' }, { value: 'saw', label: 'Dente de serra' }, { value: 'sine', label: 'Senoide' }, { value: 'triangle', label: 'Triangular' }, { value: 'noise', label: 'Ruído' }], () => P.wave, (v) => set(() => { P.wave = v; }, true)),
        nf('Volume', 'volume', 0, 1),
        nf('Duty (quadrada)', 'duty', 0.05, 0.95), nf('Varredura do duty', 'dutySweep', -2, 2)),
      section('Envelope (s)', nf('Ataque', 'attack', 0, 1), nf('Sustentação', 'sustain', 0, 2), nf('Soco (punch)', 'punch', 0, 1), nf('Decaimento', 'decay', 0.01, 3)),
      section('Frequência',
        nf('Inicial (Hz)', 'freq', 20, 4000, 1), nf('Deslize (Hz/s)', 'slide', -5000, 5000, 10), nf('Aceleração do deslize', 'deltaSlide', -10000, 10000, 10), nf('Mínima (Hz)', 'minFreq', 10, 1000, 1),
        nf('Vibrato (profund.)', 'vibratoDepth', 0, 1), nf('Vibrato (Hz)', 'vibratoSpeed', 0, 40, 0.5),
        nf('Arpejo (×)', 'arpMult', 0.25, 4), nf('Arpejo em (s)', 'arpTime', 0, 1)),
      section('Filtros', nf('Passa-baixa', 'lowpass', 0.02, 1), nf('Passa-alta', 'highpass', 0, 1), nf('Bitcrush', 'crush', 1, 32, 1)),
    );
  }

  render();
  (async () => {
    try {
      const f = await readJSON<Partial<SfxFile>>(ctx, file, () => ({ params: { ...DEFAULT_SFX, ...SFX_PRESETS['Moeda']() } }));
      params = { ...DEFAULT_SFX, ...(f.params ?? {}) };
      loaded = true;
      regen(false); render();
    } catch (e: any) {
      fill(body, h('div', { class: 'ak-empty' }, h('b', null, 'JSON inválido'), h('span', { class: 'ak-err' }, String(e?.message ?? e))));
    }
  })();

  return { dispose() { player.stop(); wave.dispose(); void saver.close(); root.remove(); } };
}
