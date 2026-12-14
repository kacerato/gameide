// "Mar Noturno" — música original do Faroleiro (CC0), sintetizada por este script.
// Ré dórico, 84 bpm, 16 compassos em loop perfeito (as caudas das notas dão a volta no fim).
// Camadas: pad suave, harpa em arpejo, baixo, flauta, sinos e mar (ruído filtrado).
// Uso: node tools/gera-musica.mjs  ->  assets/musica/mar_noturno.wav
import { writeFileSync, mkdirSync } from 'node:fs';

const SR = 22050, BPM = 84, COMPASSOS = 16;
const beat = 60 / BPM, bar = beat * 4;
const N = Math.round(COMPASSOS * bar * SR);
const L = new Float32Array(N);

const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
let semente = 12345;
const rnd = () => { semente = (semente * 1664525 + 1013904223) >>> 0; return semente / 4294967296; };

/** soma uma nota com envelope ADSR simples, com volta no fim do loop */
function nota(t0, dur, freq, vol, timbre) {
  const ini = Math.round(t0 * SR);
  const { a = 0.01, r = 0.3, forma = 'seno', vib = 0, vibHz = 5, brilho = 0 } = timbre;
  const tot = Math.round((dur + r) * SR);
  let fase = 0, fase2 = 0;
  for (let i = 0; i < tot; i++) {
    const t = i / SR;
    let env;
    if (t < a) env = t / a;
    else if (t < dur) env = 1;
    else env = Math.max(0, 1 - (t - dur) / r);
    if (timbre.pluck) env *= Math.exp(-t * timbre.pluck);
    const f = freq * (1 + vib * Math.sin(2 * Math.PI * vibHz * t) * Math.min(1, t / 0.4));
    fase += f / SR; fase2 += (f * 2.003) / SR;
    let x;
    if (forma === 'seno') x = Math.sin(2 * Math.PI * fase) + brilho * Math.sin(2 * Math.PI * fase2) * 0.5;
    else if (forma === 'tri') x = 1 - 4 * Math.abs((fase % 1) - 0.5);
    else x = Math.sin(2 * Math.PI * fase);
    L[(ini + i) % N] += x * env * vol;
  }
}

// acordes por compasso (notas MIDI) e fundamental
const D = 50, Bb = 46, F = 41, C = 48, G = 43, A = 45;
const PROG = [
  { raiz: D, ac: [62, 65, 69, 72] },      // Rém7
  { raiz: Bb, ac: [58, 62, 65, 69] },     // Si♭maj7
  { raiz: F, ac: [60, 65, 69, 72] },      // Fá
  { raiz: C, ac: [60, 64, 67, 71] },      // Dó (maj7)
  { raiz: D, ac: [62, 65, 69, 74] },      // Rém
  { raiz: Bb, ac: [58, 62, 65, 70] },     // Si♭
  { raiz: G, ac: [58, 62, 67, 70] },      // Sol m
  { raiz: A, ac: [61, 64, 69, 71] },      // Lá (sus → maior)
];

for (let c = 0; c < COMPASSOS; c++) {
  const ch = PROG[c % 8];
  const t = c * bar;
  // pad (entrada lenta)
  for (const m of ch.ac.slice(0, 3)) nota(t, bar * 0.98, hz(m - 12), 0.045, { a: 1.2, r: 1.6, forma: 'tri' });
  // baixo
  nota(t, bar * 0.9, hz(ch.raiz - 12 + 12), 0.10, { a: 0.08, r: 0.8, forma: 'seno' });
  nota(t + beat * 2.5, beat * 1.2, hz(ch.raiz - 12 + 19), 0.05, { a: 0.05, r: 0.5, forma: 'seno' });
  // harpa: arpejo em colcheias subindo e descendo
  const arp = [...ch.ac, ch.ac[1] + 12, ch.ac[2] + 12, ch.ac[3], ch.ac[1]];
  for (let k = 0; k < 8; k++) {
    if (c < 2 && k % 2 === 1) continue; // começo mais vazio
    const vel = 0.07 + (k === 0 ? 0.03 : 0) + rnd() * 0.01;
    nota(t + k * beat / 2 + rnd() * 0.008, beat * 0.4, hz(arp[k]), vel, { a: 0.004, r: 0.9, forma: 'seno', pluck: 3.2, brilho: 0.35 });
  }
}

// flauta: tema nos compassos 5–8 e 13–16 (variação)
const TEMA = [
  [0, 1.5, 74], [1.5, 0.5, 72], [2, 1, 69], [3, 1, 72],
  [4, 2, 70], [6, 1, 69], [7, 1, 65],
  [8, 1.5, 69], [9.5, 0.5, 67], [10, 2, 65], [12, 1, 64],
  [13, 1, 65], [14, 2, 64],
];
const VAR = [
  [0, 1, 74], [1, 1, 76], [2, 1.5, 77], [3.5, 0.5, 76], [4, 2, 74],
  [6, 1, 72], [7, 1, 70], [8, 2, 69], [10, 1, 72], [11, 1, 70],
  [12, 1.5, 69], [13.5, 0.5, 67], [14, 2, 69],
];
for (const [ini, dur, m] of TEMA) nota(4 * bar + ini * beat, dur * beat * 0.95, hz(m), 0.075, { a: 0.09, r: 0.35, forma: 'seno', vib: 0.006, vibHz: 5.2, brilho: 0.15 });
for (const [ini, dur, m] of VAR) nota(12 * bar + ini * beat, dur * beat * 0.95, hz(m), 0.075, { a: 0.09, r: 0.35, forma: 'seno', vib: 0.006, vibHz: 5.2, brilho: 0.15 });

// sinos esparsos (como boias ao longe)
for (const [c, b, m] of [[1, 2, 86], [3, 0, 84], [6, 3, 81], [9, 2, 86], [11, 1, 88], [14, 0, 81]]) {
  nota(c * bar + b * beat, 0.05, hz(m), 0.05, { a: 0.002, r: 2.2, forma: 'seno', pluck: 1.4, brilho: 0.6 });
}

// mar: ruído filtrado com ondulação lenta (período = 2 compassos, fecha o loop)
let lp = 0, lp2 = 0;
for (let i = 0; i < N + SR; i++) {
  const t = i / SR;
  const onda = 0.5 + 0.5 * Math.sin((2 * Math.PI * t) / (bar * 2) - 1.2);
  const x = rnd() * 2 - 1;
  lp += 0.035 * (x - lp);
  lp2 += 0.035 * (lp - lp2);
  if (i >= SR) L[(i - SR) % N] += lp2 * (0.25 + 0.75 * onda * onda) * 0.55;
}

// normaliza e grava WAV 16 bits mono
let pico = 0;
for (const v of L) pico = Math.max(pico, Math.abs(v));
const g = 0.85 / pico;
const buf = Buffer.alloc(44 + N * 2);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 2, 4); buf.write('WAVE', 8);
buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
buf.write('data', 36); buf.writeUInt32LE(N * 2, 40);
for (let i = 0; i < N; i++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * g)) * 32767), 44 + i * 2);
mkdirSync('assets/musica', { recursive: true });
writeFileSync('assets/musica/mar_noturno.wav', buf);
console.log(`mar_noturno.wav: ${(N / SR).toFixed(1)} s, ${(buf.length / 1048576).toFixed(2)} MB`);
