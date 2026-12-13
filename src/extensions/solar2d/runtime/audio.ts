/** Solar2D-style audio (32 channels) on top of WebAudio. */

interface Sound { path: string; buffer: AudioBuffer | null; ready: Promise<AudioBuffer | null> }
interface Channel {
  gain: GainNode;
  volume: number;
  source: AudioBufferSourceNode | null;
  sound: number;
  loopsLeft: number;
  playing: boolean;
  paused: boolean;
  offset: number;
  startedAt: number;
  stopTimer: number;
  token: number;
}

export const AUDIO_EXT = /\.(wav|mp3|ogg|oga|m4a|aac|caf|flac|webm)$/i;

export class SolarAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sounds = new Map<number, Sound>();
  private byPath = new Map<string, number>();
  private nextSound = 1;
  private channels: Channel[] = [];
  private reserved = 0;
  private masterVolume = 1;

  constructor(private files: Map<string, Uint8Array>, private onDone: (ch: number, completed: boolean) => void) {}

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    try {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.masterVolume;
      this.master.connect(this.ctx.destination);
      for (let i = 0; i <= 32; i++) {
        const gain = this.ctx.createGain();
        gain.connect(this.master);
        this.channels[i] = { gain, volume: 1, source: null, sound: 0, loopsLeft: 0, playing: false, paused: false, offset: 0, startedAt: 0, stopTimer: 0, token: 0 };
      }
    } catch { this.ctx = null; }
    return this.ctx;
  }

  /** browsers only start audio after a user gesture */
  unlock() { const c = this.ensure(); if (c && c.state === 'suspended') void c.resume(); }

  load(path: string): number {
    const existing = this.byPath.get(path);
    if (existing) return existing;
    const bytes = this.files.get(path);
    if (!bytes) return -1;
    const id = this.nextSound++;
    const ctx = this.ensure();
    const snd: Sound = { path, buffer: null, ready: Promise.resolve(null) };
    if (ctx) {
      const copy = bytes.slice().buffer;
      snd.ready = ctx.decodeAudioData(copy).then((b) => (snd.buffer = b)).catch(() => {
        console.warn(`[solar2d] não foi possível decodificar áudio ${path}`);
        return null;
      });
    }
    this.sounds.set(id, snd);
    this.byPath.set(path, id);
    return id;
  }

  dispose(id: number) {
    const s = this.sounds.get(id);
    if (!s) return;
    for (let i = 1; i <= 32; i++) if (this.channels[i]?.sound === id) this.stop(i);
    this.sounds.delete(id);
    this.byPath.delete(s.path);
  }

  duration(id: number): number { return (this.sounds.get(id)?.buffer?.duration ?? 0) * 1000; }

  freeChannel(start = 1): number {
    this.ensure();
    for (let i = Math.max(start, this.reserved + 1); i <= 32; i++) {
      const c = this.channels[i];
      if (c && !c.playing && !c.paused) return i;
    }
    return 0;
  }

  reserve(n: number) { this.reserved = Math.max(0, Math.min(32, n)); }

  play(id: number, channel: number, loops: number, durationMs: number, fadeinMs: number): number {
    const ctx = this.ensure();
    const snd = this.sounds.get(id);
    if (!ctx || !snd) return 0;
    const ch = channel > 0 ? channel : this.freeChannel(1);
    if (!ch) return 0;
    if (this.channels[ch].playing || this.channels[ch].paused) this.stop(ch, true);
    const c = this.channels[ch];
    c.sound = id;
    c.loopsLeft = loops;
    c.playing = true;
    c.paused = false;
    c.offset = 0;
    c.token++;
    const token = c.token;
    if (fadeinMs > 0) {
      c.gain.gain.setValueAtTime(0, ctx.currentTime);
      c.gain.gain.linearRampToValueAtTime(c.volume, ctx.currentTime + fadeinMs / 1000);
    } else {
      c.gain.gain.cancelScheduledValues(ctx.currentTime);
      c.gain.gain.setValueAtTime(c.volume, ctx.currentTime);
    }
    const start = () => {
      if (c.token !== token || !c.playing) return;
      this.startSource(ch, 0);
    };
    if (snd.buffer) start(); else void snd.ready.then(start);
    if (durationMs > 0) c.stopTimer = window.setTimeout(() => { if (c.token === token) this.stop(ch); }, durationMs);
    return ch;
  }

  private startSource(ch: number, offset: number) {
    const ctx = this.ctx!;
    const c = this.channels[ch];
    const snd = this.sounds.get(c.sound);
    if (!snd?.buffer) { this.finish(ch, false); return; }
    const src = ctx.createBufferSource();
    src.buffer = snd.buffer;
    src.loop = c.loopsLeft < 0;
    src.connect(c.gain);
    const token = c.token;
    src.onended = () => {
      if (c.token !== token || c.source !== src || c.paused) return;
      if (c.loopsLeft > 0) { c.loopsLeft--; this.startSource(ch, 0); return; }
      this.finish(ch, true);
    };
    c.source = src;
    c.startedAt = ctx.currentTime - offset;
    src.start(0, offset);
  }

  private finish(ch: number, completed: boolean) {
    const c = this.channels[ch];
    if (!c.playing && !c.paused) return;
    c.playing = false;
    c.paused = false;
    c.source = null;
    clearTimeout(c.stopTimer);
    this.onDone(ch, completed);
  }

  private each(ch: number, fn: (i: number) => void) {
    if (!this.ctx) return;
    if (ch > 0) fn(ch); else for (let i = 1; i <= 32; i++) fn(i);
  }

  stop(ch: number, silent = false) {
    this.each(ch, (i) => {
      const c = this.channels[i];
      if (!c.playing && !c.paused) return;
      c.token++;
      try { c.source?.stop(); } catch { /* ignore */ }
      if (silent) { c.playing = false; c.paused = false; c.source = null; clearTimeout(c.stopTimer); }
      else this.finish(i, false);
    });
  }

  pause(ch: number) {
    this.each(ch, (i) => {
      const c = this.channels[i];
      if (!c.playing || !c.source) return;
      const dur = c.source.buffer?.duration ?? 1;
      c.offset = (this.ctx!.currentTime - c.startedAt) % dur;
      c.paused = true;
      c.playing = false;
      try { c.source.stop(); } catch { /* ignore */ }
    });
  }

  resume(ch: number) {
    this.each(ch, (i) => {
      const c = this.channels[i];
      if (!c.paused) return;
      c.paused = false;
      c.playing = true;
      c.token++;
      this.startSource(i, c.offset);
    });
  }

  setVolume(v: number, ch: number) {
    v = Math.max(0, Math.min(1, v));
    if (ch <= 0) { this.masterVolume = v; if (this.master) this.master.gain.value = v; return; }
    this.ensure();
    const c = this.channels[ch];
    if (!c) return;
    c.volume = v;
    c.gain.gain.cancelScheduledValues(this.ctx!.currentTime);
    c.gain.gain.setValueAtTime(v, this.ctx!.currentTime);
  }

  getVolume(ch: number): number { return ch <= 0 ? this.masterVolume : this.channels[ch]?.volume ?? 1; }

  fade(ch: number, ms: number, to: number) {
    this.each(ch, (i) => {
      const c = this.channels[i];
      const t = this.ctx!.currentTime;
      c.gain.gain.cancelScheduledValues(t);
      c.gain.gain.setValueAtTime(c.gain.gain.value, t);
      c.gain.gain.linearRampToValueAtTime(to, t + ms / 1000);
      c.volume = to;
    });
  }

  stopAfter(ch: number, ms: number) { window.setTimeout(() => this.stop(ch), ms); }

  active(ch: number) { const c = this.channels[ch]; return !!c && (c.playing || c.paused); }
  playing(ch: number) { return !!this.channels[ch]?.playing; }
  paused(ch: number) { return !!this.channels[ch]?.paused; }

  suspend() { void this.ctx?.suspend(); }
  resumeAll() { void this.ctx?.resume(); }

  close() {
    for (let i = 1; i <= 32; i++) { const c = this.channels[i]; if (c) { c.token++; try { c.source?.stop(); } catch { /* ignore */ } clearTimeout(c.stopTimer); } }
    void this.ctx?.close();
    this.ctx = null;
  }
}
