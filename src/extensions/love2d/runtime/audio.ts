import { Handles, multi } from './common';

/**
 * love.audio on WebAudio. 'static' sources play decoded AudioBuffers
 * (decoded before the game starts); 'stream' sources use an <audio>
 * element routed through the graph. The AudioContext is resumed on the
 * first user gesture (browser autoplay policy).
 */
interface Source {
  kind: 'static' | 'stream';
  path: string;
  volume: number; pitch: number; looping: boolean;
  playing: boolean; paused: boolean;
  offset: number; startedAt: number;
  node: AudioBufferSourceNode | null;
  gain: GainNode;
  pan: StereoPannerNode | null;
  el?: HTMLAudioElement;
  position: [number, number, number];
  relative: boolean;
  dispose(): void;
}

export class Audio {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  buffers = new Map<string, AudioBuffer>();
  urls = new Map<string, string>();
  private h: Handles;
  private sources = new Set<Source>();
  private masterVolume = 1;

  constructor(h: Handles) { this.h = h; }

  ensure(): AudioContext {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as any).webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.masterVolume;
      this.master.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  /** call from user gestures */
  unlock() { const c = this.ensure(); if (c.state === 'suspended') void c.resume(); }

  async preload(path: string, bytes: Uint8Array, mime: string) {
    this.urls.set(path, URL.createObjectURL(new Blob([bytes as BlobPart], { type: mime })));
    try {
      const ctx = this.ensure();
      const buf = await ctx.decodeAudioData(bytes.slice().buffer);
      this.buffers.set(path, buf);
    } catch { /* stream fallback via <audio> */ }
  }

  newSource(path: string, kind: string): number {
    if (!this.urls.has(path)) throw new Error(`Não foi possível abrir o áudio "${path}": arquivo não existe ou formato não suportado`);
    const ctx = this.ensure();
    const gain = ctx.createGain();
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) { gain.connect(pan); pan.connect(this.master!); } else gain.connect(this.master!);
    const s: Source = {
      kind: kind === 'stream' || !this.buffers.has(path) ? 'stream' : 'static', path,
      volume: 1, pitch: 1, looping: false, playing: false, paused: false, offset: 0, startedAt: 0,
      node: null, gain, pan, position: [0, 0, 0], relative: false,
      dispose: () => { this.stopSource(s); gain.disconnect(); s.el?.pause(); this.sources.delete(s); },
    };
    if (s.kind === 'stream') {
      const el = new window.Audio(this.urls.get(path));
      el.preload = 'auto';
      const node = ctx.createMediaElementSource(el);
      node.connect(gain);
      el.addEventListener('ended', () => { if (!s.looping) { s.playing = false; s.offset = 0; } });
      s.el = el;
    }
    this.sources.add(s);
    return this.h.add(s);
  }

  clone(id: number): number {
    const o = this.h.must<Source>(id, 'Source');
    const n = this.newSource(o.path, o.kind);
    const s = this.h.get<Source>(n)!;
    s.volume = o.volume; s.pitch = o.pitch; s.looping = o.looping;
    s.gain.gain.value = o.volume;
    return n;
  }

  private now() { return this.ctx ? this.ctx.currentTime : 0; }

  private stopSource(s: Source) {
    if (s.node) { s.node.onended = null; try { s.node.stop(); } catch { /* ignore */ } s.node.disconnect(); s.node = null; }
    if (s.el) s.el.pause();
  }

  private tell(s: Source): number {
    if (s.kind === 'stream') return s.el ? s.el.currentTime : 0;
    if (!s.playing) return s.offset;
    const buf = this.buffers.get(s.path)!;
    let t = s.offset + (this.now() - s.startedAt) * s.pitch;
    if (s.looping) t %= buf.duration;
    return Math.min(t, buf.duration);
  }

  private play(s: Source) {
    const ctx = this.ensure();
    if (ctx.state === 'suspended') void ctx.resume();
    if (s.playing) return true;
    if (s.kind === 'stream') {
      s.el!.loop = s.looping;
      s.el!.playbackRate = s.pitch;
      void s.el!.play().catch(() => { /* waits for gesture */ });
      s.playing = true; s.paused = false;
      return true;
    }
    const buf = this.buffers.get(s.path)!;
    const node = ctx.createBufferSource();
    node.buffer = buf;
    node.loop = s.looping;
    node.playbackRate.value = s.pitch;
    node.connect(s.gain);
    node.onended = () => { if (s.node === node) { s.playing = false; s.offset = 0; s.node = null; } };
    node.start(0, Math.min(s.offset, buf.duration));
    s.node = node; s.startedAt = this.now(); s.playing = true; s.paused = false;
    return true;
  }

  call(id: number, name: string, a: any[]): unknown {
    const s = this.h.must<Source>(id, 'Source');
    const n = (i: number, d = 0) => (typeof a[i] === 'number' ? a[i] : d);
    switch (name) {
      case 'play': return this.play(s);
      case 'stop': this.stopSource(s); s.playing = false; s.paused = false; s.offset = 0; if (s.el) s.el.currentTime = 0; return;
      case 'pause': if (s.playing) { s.offset = this.tell(s); this.stopSource(s); s.playing = false; s.paused = true; } return;
      case 'isPlaying': return s.playing;
      case 'setVolume': s.volume = Math.max(0, n(0)); s.gain.gain.value = s.volume; return;
      case 'getVolume': return s.volume;
      case 'setLooping': s.looping = !!a[0]; if (s.node) s.node.loop = s.looping; if (s.el) s.el.loop = s.looping; return;
      case 'isLooping': return s.looping;
      case 'setPitch': s.pitch = Math.max(0.01, n(0, 1)); if (s.node) { s.offset = this.tell(s); s.startedAt = this.now(); s.node.playbackRate.value = s.pitch; } if (s.el) s.el.playbackRate = s.pitch; return;
      case 'getPitch': return s.pitch;
      case 'seek': {
        let t = n(0);
        if (a[1] === 'samples') t /= this.buffers.get(s.path)?.sampleRate ?? 44100;
        if (s.el) { s.el.currentTime = t; return; }
        const was = s.playing;
        if (was) { this.stopSource(s); s.playing = false; }
        s.offset = t;
        if (was) this.play(s);
        return;
      }
      case 'tell': { const t = this.tell(s); return a[0] === 'samples' ? Math.floor(t * (this.buffers.get(s.path)?.sampleRate ?? 44100)) : t; }
      case 'getDuration': {
        const d = s.kind === 'static' ? this.buffers.get(s.path)!.duration : (s.el && isFinite(s.el.duration) ? s.el.duration : -1);
        return a[0] === 'samples' ? Math.floor(d * (this.buffers.get(s.path)?.sampleRate ?? 44100)) : d;
      }
      case 'getType': return s.kind;
      case 'getChannelCount': return this.buffers.get(s.path)?.numberOfChannels ?? 2;
      case 'setPosition': s.position = [n(0), n(1), n(2)]; if (s.pan) s.pan.pan.value = Math.max(-1, Math.min(1, n(0) / 10)); return;
      case 'getPosition': return multi(...s.position);
      case 'setRelative': s.relative = !!a[0]; return;
      case 'isRelative': return s.relative;
      case 'getFreeBufferCount': return 0;
      case 'setVelocity': case 'setDirection': case 'setCone': case 'setAttenuationDistances': case 'setRolloff':
      case 'setVolumeLimits': case 'setAirAbsorption': case 'setFilter': case 'setEffect': return;
      case 'getVelocity': case 'getDirection': return multi(0, 0, 0);
      case 'getAttenuationDistances': return multi(1, 3.4e38);
      case 'getRolloff': return 1;
      case 'getVolumeLimits': return multi(0, 1);
      case 'getCone': return multi(Math.PI * 2, Math.PI * 2, 0, 1);
      case 'getAirAbsorption': return 0;
      case 'getFilter': case 'getEffect': return undefined;
      case 'getActiveEffects': return [];
      case 'queue': throw new Error('Source:queue não é suportado no preview web');
    }
    throw new Error(`Source:${name} não é suportado no preview web`);
  }

  stopAll() { for (const s of this.sources) { this.stopSource(s); s.playing = false; s.offset = 0; } }
  pauseAll(): number[] { const out: number[] = []; for (const s of this.sources) if (s.playing) { s.offset = this.tell(s); this.stopSource(s); s.playing = false; s.paused = true; } return out; }
  setMaster(v: number) { this.masterVolume = v; if (this.master) this.master.gain.value = v; }
  getMaster() { return this.masterVolume; }
  active() { let n = 0; for (const s of this.sources) if (s.playing) n++; return n; }

  /** suspend output while the debugger is paused */
  suspend(on: boolean) { if (this.ctx) void (on ? this.ctx.suspend() : this.ctx.resume()); }

  dispose() {
    this.stopAll();
    for (const u of this.urls.values()) URL.revokeObjectURL(u);
    void this.ctx?.close();
    this.ctx = null;
  }
}
