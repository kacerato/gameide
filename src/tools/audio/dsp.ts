/** Plain PCM audio kept as Float32 channels (no AudioBuffer so it can be cloned/undone freely). */
export interface Pcm { sampleRate: number; channels: Float32Array[] }

export const pcmLength = (p: Pcm) => p.channels[0]?.length ?? 0;
export const clonePcm = (p: Pcm): Pcm => ({ sampleRate: p.sampleRate, channels: p.channels.map((c) => new Float32Array(c)) });

let ac: AudioContext | null = null;
export function audioContext(): AudioContext {
  if (!ac) ac = new (window.AudioContext || (window as any).webkitAudioContext)();
  if (ac.state === 'suspended') void ac.resume();
  return ac;
}

export async function decode(bytes: Uint8Array): Promise<Pcm> {
  const buf = await audioContext().decodeAudioData(bytes.slice().buffer as ArrayBuffer);
  const channels: Float32Array[] = [];
  for (let i = 0; i < buf.numberOfChannels; i++) channels.push(new Float32Array(buf.getChannelData(i)));
  return { sampleRate: buf.sampleRate, channels };
}

export function toAudioBuffer(p: Pcm, from = 0, to = pcmLength(p)): AudioBuffer {
  const n = Math.max(1, to - from);
  const b = audioContext().createBuffer(p.channels.length, n, p.sampleRate);
  p.channels.forEach((c, i) => b.copyToChannel(c.subarray(from, from + n) as Float32Array<ArrayBuffer>, i));
  return b;
}

/** 16-bit PCM WAV */
export function encodeWav(p: Pcm): Uint8Array {
  const nc = p.channels.length, n = pcmLength(p), bytes = 44 + n * nc * 2;
  const dv = new DataView(new ArrayBuffer(bytes));
  const str = (o: number, s: string) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); dv.setUint32(4, bytes - 8, true); str(8, 'WAVE');
  str(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, nc, true);
  dv.setUint32(24, p.sampleRate, true); dv.setUint32(28, p.sampleRate * nc * 2, true); dv.setUint16(32, nc * 2, true); dv.setUint16(34, 16, true);
  str(36, 'data'); dv.setUint32(40, n * nc * 2, true);
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < nc; c++) {
    const v = Math.max(-1, Math.min(1, p.channels[c][i]));
    dv.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true); o += 2;
  }
  return new Uint8Array(dv.buffer);
}

/* ------------------------------------------------------------ edits */

export function trim(p: Pcm, a: number, b: number): Pcm { return { sampleRate: p.sampleRate, channels: p.channels.map((c) => c.slice(a, b)) }; }
export function cut(p: Pcm, a: number, b: number): Pcm {
  return { sampleRate: p.sampleRate, channels: p.channels.map((c) => { const o = new Float32Array(c.length - (b - a)); o.set(c.subarray(0, a)); o.set(c.subarray(b), a); return o; }) };
}
export function fade(p: Pcm, a: number, b: number, dir: 'in' | 'out'): void {
  const n = Math.max(1, b - a);
  for (const c of p.channels) for (let i = a; i < b; i++) { const t = (i - a) / n; c[i] *= dir === 'in' ? t * t : (1 - t) * (1 - t); }
}
export function gain(p: Pcm, a: number, b: number, g: number): void { for (const c of p.channels) for (let i = a; i < b; i++) c[i] *= g; }
export function peak(p: Pcm, a = 0, b = pcmLength(p)): number { let m = 0; for (const c of p.channels) for (let i = a; i < b; i++) m = Math.max(m, Math.abs(c[i])); return m; }
export function normalize(p: Pcm, a: number, b: number, target = 0.966 /* -0.3 dB */): void { const m = peak(p, a, b); if (m > 0) gain(p, a, b, target / m); }
export function reverse(p: Pcm, a: number, b: number): void { for (const c of p.channels) c.subarray(a, b).reverse(); }
export function toMono(p: Pcm): Pcm {
  if (p.channels.length < 2) return p;
  const n = pcmLength(p), o = new Float32Array(n);
  for (const c of p.channels) for (let i = 0; i < n; i++) o[i] += c[i] / p.channels.length;
  return { sampleRate: p.sampleRate, channels: [o] };
}
export function silence(p: Pcm, a: number, b: number): void { for (const c of p.channels) c.fill(0, a, b); }

/* ------------------------------------------------------------ retro sfx */

export type Wave = 'square' | 'saw' | 'sine' | 'triangle' | 'noise';
export interface SfxParams {
  wave: Wave;
  /** start frequency (Hz) */
  freq: number;
  /** Hz per second */
  slide: number;
  /** change of slide per second */
  deltaSlide: number;
  minFreq: number;
  attack: number; sustain: number; decay: number;
  punch: number;
  duty: number; dutySweep: number;
  vibratoDepth: number; vibratoSpeed: number;
  arpMult: number; arpTime: number;
  /** 0..1, 1 = no filter */
  lowpass: number;
  /** 0..1, 0 = no filter */
  highpass: number;
  /** sample-rate reduction (1 = off) */
  crush: number;
  volume: number;
}

export interface SfxFile { format: 'gameide-sfx'; version: 1; params: SfxParams }

export const DEFAULT_SFX: SfxParams = {
  wave: 'square', freq: 440, slide: 0, deltaSlide: 0, minFreq: 20, attack: 0, sustain: 0.1, decay: 0.2, punch: 0,
  duty: 0.5, dutySweep: 0, vibratoDepth: 0, vibratoSpeed: 0, arpMult: 1, arpTime: 0, lowpass: 1, highpass: 0, crush: 1, volume: 0.5,
};

const r = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

export const SFX_PRESETS: Record<string, () => Partial<SfxParams>> = {
  'Pulo': () => ({ wave: pick(['square', 'triangle'] as Wave[]), freq: r(250, 400), slide: r(600, 1200), attack: 0, sustain: r(0.05, 0.1), decay: r(0.1, 0.2), duty: r(0.3, 0.5), lowpass: 0.9 }),
  'Moeda': () => ({ wave: 'square', freq: r(800, 1300), sustain: r(0.03, 0.07), decay: r(0.15, 0.3), punch: r(0.3, 0.6), arpMult: r(1.3, 1.6), arpTime: r(0.04, 0.08), duty: 0.5 }),
  'Explosão': () => ({ wave: 'noise', freq: r(60, 180), slide: r(-80, -20), sustain: r(0.1, 0.25), decay: r(0.4, 0.8), punch: r(0.3, 0.7), lowpass: r(0.4, 0.8), volume: 0.6 }),
  'Laser': () => ({ wave: pick(['saw', 'square'] as Wave[]), freq: r(900, 1600), slide: r(-3500, -1800), deltaSlide: r(0, 2000), sustain: r(0.05, 0.12), decay: r(0.05, 0.15), duty: r(0.2, 0.5) }),
  'Power-up': () => ({ wave: pick(['square', 'sine'] as Wave[]), freq: r(250, 400), slide: r(400, 900), sustain: r(0.2, 0.35), decay: r(0.2, 0.4), vibratoDepth: r(0.05, 0.2), vibratoSpeed: r(8, 18) }),
  'Dano': () => ({ wave: pick(['noise', 'saw'] as Wave[]), freq: r(150, 400), slide: r(-800, -300), sustain: r(0.02, 0.06), decay: r(0.08, 0.2), lowpass: r(0.6, 1) }),
  'Blip': () => ({ wave: pick(['square', 'sine', 'triangle'] as Wave[]), freq: r(500, 1100), sustain: r(0.02, 0.06), decay: r(0.02, 0.08), duty: r(0.2, 0.5) }),
};

export function mutate(p: SfxParams, amount = 0.1): SfxParams {
  const m = (v: number, span: number) => v + (Math.random() * 2 - 1) * span * amount;
  return {
    ...p, freq: Math.max(20, m(p.freq, p.freq)), slide: m(p.slide, 400), sustain: Math.max(0, m(p.sustain, 0.1)), decay: Math.max(0.01, m(p.decay, 0.2)),
    duty: Math.min(0.95, Math.max(0.05, m(p.duty, 0.3))), lowpass: Math.min(1, Math.max(0.05, m(p.lowpass, 0.3))),
  };
}

export function synth(pp: SfxParams, sampleRate = 44100): Pcm {
  const p = { ...DEFAULT_SFX, ...pp };
  const total = Math.max(0.01, p.attack + p.sustain + p.decay);
  const n = Math.ceil(total * sampleRate);
  const out = new Float32Array(n);
  const dt = 1 / sampleRate;
  let freq = p.freq, slide = p.slide, duty = p.duty, phase = 0, noise = Math.random() * 2 - 1;
  let lp = 0, hp = 0, prevX = 0, held = 0;
  const lpA = p.lowpass >= 1 ? 1 : Math.max(0.001, p.lowpass * p.lowpass);
  const hpA = p.highpass <= 0 ? 0 : 1 - Math.min(0.999, p.highpass) * 0.5;
  const crushN = Math.max(1, Math.round(p.crush));
  for (let i = 0; i < n; i++) {
    const t = i * dt;
    let env: number;
    if (t < p.attack) env = t / p.attack;
    else if (t < p.attack + p.sustain) env = 1 + p.punch * (1 - (t - p.attack) / Math.max(1e-6, p.sustain));
    else env = Math.max(0, 1 - (t - p.attack - p.sustain) / Math.max(1e-6, p.decay));
    let f = freq * (1 + p.vibratoDepth * Math.sin(2 * Math.PI * p.vibratoSpeed * t));
    if (p.arpTime > 0 && t >= p.arpTime) f *= p.arpMult;
    freq = Math.max(p.minFreq, freq + slide * dt);
    slide += p.deltaSlide * dt;
    duty = Math.min(0.95, Math.max(0.05, duty + p.dutySweep * dt));
    phase += f * dt;
    if (phase >= 1) { phase -= Math.floor(phase); noise = Math.random() * 2 - 1; }
    let x: number;
    switch (p.wave) {
      case 'square': x = phase < duty ? 1 : -1; break;
      case 'saw': x = 2 * phase - 1; break;
      case 'sine': x = Math.sin(2 * Math.PI * phase); break;
      case 'triangle': x = 1 - 4 * Math.abs(phase - 0.5); break;
      default: x = noise;
    }
    lp += lpA * (x - lp); x = lp;
    if (hpA) { hp = hpA * (hp + x - prevX); prevX = x; x = hp; }
    if (crushN > 1) { if (i % crushN === 0) held = x; x = held; }
    out[i] = Math.max(-1, Math.min(1, x * env * p.volume));
  }
  return { sampleRate, channels: [out] };
}
