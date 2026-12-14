// Músicas originais do Correio de Balão (CC0), sintetizadas aqui mesmo, em loop perfeito.
//   node games/correio-de-balao/tools/gerar-musica.mjs
// Saída: assets/sons/musica_tema.wav, musica_voo.wav, musica_tempestade.wav (mono, 22 050 Hz, 16 bits)
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const SR = 22050;
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'sons');
mkdirSync(OUT, { recursive: true });

const NOTAS = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
function freq(n) { const m = n.match(/^([A-G][#b]?)(\d)$/); const midi = 12 * (+m[2] + 1) + NOTAS[m[1]]; return 440 * 2 ** ((midi - 69) / 12); }
const ACORDES = {
  C: ['C3', 'E3', 'G3'], G: ['G2', 'B2', 'D3'], Am: ['A2', 'C3', 'E3'], F: ['F2', 'A2', 'C3'], Em: ['E2', 'G2', 'B2'], Dm: ['D3', 'F3', 'A3'],
  D: ['D3', 'F#3', 'A3'], Bb: ['Bb2', 'D3', 'F3'], A: ['A2', 'C#3', 'E3'], Gm: ['G2', 'Bb2', 'D3'],
};

// ---------------------------------------------------------------- instrumentos
function osc(tipo, fase) {
  const p = fase % 1;
  switch (tipo) {
    case 'sine': return Math.sin(p * 2 * Math.PI);
    case 'tri': return 4 * Math.abs(p - 0.5) - 1;
    case 'square': return p < 0.5 ? 0.8 : -0.8;
    case 'pulse': return p < 0.25 ? 0.8 : -0.8;
    case 'saw': return 2 * p - 1;
  }
}
/** soma uma nota no buffer (com volta ao início = loop sem emenda) */
function nota(buf, t0, dur, f, { tipo = 'square', vol = 0.2, a = 0.01, d = 0.08, s = 0.6, r = 0.12, vib = 0, vibHz = 5.5, mix2 = null }) {
  const n0 = Math.floor(t0 * SR), total = Math.floor((dur + r) * SR);
  let fase = 0, fase2 = 0;
  for (let i = 0; i < total; i++) {
    const t = i / SR;
    let env;
    if (t < a) env = t / a; else if (t < a + d) env = 1 - (1 - s) * ((t - a) / d); else if (t < dur) env = s; else env = s * Math.max(0, 1 - (t - dur) / r);
    const ff = f * (1 + (t > 0.12 ? vib * Math.sin(2 * Math.PI * vibHz * t) : 0));
    fase += ff / SR;
    let v = osc(tipo, fase);
    if (mix2) { fase2 += (ff * mix2.ratio) / SR; v = v * (1 - mix2.amt) + osc(mix2.tipo, fase2) * mix2.amt; }
    const k = (n0 + i) % buf.length;
    buf[k] += v * env * vol;
  }
}
function bumbo(buf, t0, vol = 0.5) {
  const n0 = Math.floor(t0 * SR), total = Math.floor(0.18 * SR);
  let fase = 0;
  for (let i = 0; i < total; i++) { const t = i / SR; const f = 50 + 90 * Math.exp(-t * 30); fase += f / SR; buf[(n0 + i) % buf.length] += Math.sin(fase * 2 * Math.PI) * Math.exp(-t * 14) * vol; }
}
let ruidoSeed = 12345;
const ruido = () => { ruidoSeed = (ruidoSeed * 1103515245 + 12345) & 0x7fffffff; return (ruidoSeed / 0x7fffffff) * 2 - 1; };
function chiado(buf, t0, dur, vol, brilho = 0.6) {
  const n0 = Math.floor(t0 * SR), total = Math.floor(dur * SR);
  let lp = 0, prev = 0;
  for (let i = 0; i < total; i++) {
    const t = i / SR; const x = ruido();
    lp += (x - lp) * brilho; const hp = lp - prev; prev = lp; // passa-faixa simples
    buf[(n0 + i) % buf.length] += hp * Math.exp(-t / (dur * 0.35)) * vol;
  }
}

// ---------------------------------------------------------------- partitura
function parse(compassos) { return compassos.map((c) => c.trim().split(/\s+/)); }
/** melodia em colcheias: nota, '-' (sustenta), '.' (pausa) */
function tocarMelodia(buf, linhas, bpm, inst, transp = 1) {
  const col = 60 / bpm / 2;
  linhas.forEach((slots, bar) => {
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      if (s === '-' || s === '.') continue;
      let len = 1; while (i + len < slots.length && slots[i + len] === '-') len++;
      nota(buf, (bar * 8 + i) * col, len * col * 0.92, freq(s) * transp, inst);
    }
  });
}
function wav(nome, buf) {
  // normaliza com folga, passa-baixa suave e grava
  let lp = 0; for (let i = 0; i < buf.length; i++) { lp += (buf[i] - lp) * 0.55; buf[i] = lp; }
  let pico = 0; for (const v of buf) pico = Math.max(pico, Math.abs(v));
  const g = 0.82 / (pico || 1);
  const out = Buffer.alloc(44 + buf.length * 2);
  out.write('RIFF', 0); out.writeUInt32LE(36 + buf.length * 2, 4); out.write('WAVE', 8); out.write('fmt ', 12);
  out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22); out.writeUInt32LE(SR, 24); out.writeUInt32LE(SR * 2, 28);
  out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34); out.write('data', 36); out.writeUInt32LE(buf.length * 2, 40);
  for (let i = 0; i < buf.length; i++) out.writeInt16LE(Math.round(Math.max(-1, Math.min(1, buf[i] * g)) * 32767), 44 + i * 2);
  writeFileSync(join(OUT, `musica_${nome}.wav`), out);
  console.log(`musica_${nome}.wav ${(buf.length / SR).toFixed(1)} s`);
}

// ---------------------------------------------------------------- 1) tema (menus): valsinha-folk em Dó, 96 bpm
{
  const bpm = 96, beat = 60 / bpm, compassos = 16;
  const buf = new Float32Array(Math.round(compassos * 4 * beat * SR));
  const acordes = 'C G Am F C G F G Am Em F C Dm G C C'.split(' ');
  const mel = parse([
    'E5 - G5 - E5 D5 C5 -', 'D5 - B4 - D5 - G5 -', 'C5 - E5 - A5 - G5 E5', 'F5 - E5 - D5 - C5 -',
    'E5 - G5 - C6 - B5 A5', 'G5 - D5 - G5 - F5 -', 'E5 - F5 - A5 - G5 F5', 'E5 - D5 - . - . -',
    'A4 - C5 - E5 - A5 -', 'G5 - E5 - B4 - E5 -', 'F5 - A5 - C6 - A5 -', 'G5 - E5 - C5 - E5 -',
    'F5 - D5 - A4 - D5 -', 'B4 - D5 - G5 - F5 -', 'E5 - D5 - C5 - G4 -', 'C5 - - - . - G4 -',
  ]);
  tocarMelodia(buf, mel, bpm, { tipo: 'square', vol: 0.13, a: 0.02, d: 0.1, s: 0.55, r: 0.15, vib: 0.006, mix2: { tipo: 'tri', ratio: 2, amt: 0.35 } });
  tocarMelodia(buf, mel, bpm, { tipo: 'sine', vol: 0.05, a: 0.03, s: 0.7, r: 0.2 }, 0.5);
  acordes.forEach((c, bar) => {
    const [r, t, q] = ACORDES[c];
    const t0 = bar * 4 * beat;
    nota(buf, t0, beat * 0.8, freq(r) / 2, { tipo: 'tri', vol: 0.32, a: 0.005, d: 0.1, s: 0.7, r: 0.08 });
    nota(buf, t0 + 2 * beat, beat * 0.8, freq(q) / 2, { tipo: 'tri', vol: 0.28, a: 0.005, d: 0.1, s: 0.7, r: 0.08 });
    for (const k of [1, 3]) for (const n of [r, t, q]) nota(buf, t0 + k * beat, beat * 0.35, freq(n), { tipo: 'pulse', vol: 0.035, a: 0.005, d: 0.08, s: 0.4, r: 0.06 });
    for (let k = 0; k < 8; k++) nota(buf, t0 + k * beat / 2, beat * 0.4, freq([r, t, q, t][k % 4]) * 2, { tipo: 'sine', vol: 0.03, a: 0.005, d: 0.15, s: 0.2, r: 0.1 });
    bumbo(buf, t0, 0.35); bumbo(buf, t0 + 2 * beat, 0.25);
    for (let k = 0; k < 4; k++) chiado(buf, t0 + (k + 0.5) * beat, 0.06, 0.08, 0.9);
  });
  wav('tema', buf);
}

// ---------------------------------------------------------------- 2) voo: alegre em Sol, 126 bpm
{
  const bpm = 126, beat = 60 / bpm, compassos = 16;
  const buf = new Float32Array(Math.round(compassos * 4 * beat * SR));
  const acordes = 'G D Em C G D C D Em C G D C D G G'.split(' ');
  const mel = parse([
    'B4 D5 G5 - B5 - A5 G5', 'F#5 - A5 - D5 - . F#5', 'G5 - E5 - B4 - E5 G5', 'A5 - G5 - E5 - C5 -',
    'B4 D5 G5 - B5 - D6 B5', 'A5 - F#5 - A5 - D6 -', 'C6 - B5 - A5 - G5 E5', 'F#5 - - - A5 - - -',
    'E5 G5 B5 - E5 G5 B5 -', 'C5 E5 G5 - C6 - B5 -', 'D5 G5 B5 - D6 - B5 G5', 'A5 - F#5 - D5 - F#5 A5',
    'G5 - E5 - C5 - E5 G5', 'F#5 - A5 - D6 - C6 A5', 'B5 - G5 - D5 - B4 -', 'G5 - - - . - D5 -',
  ]);
  tocarMelodia(buf, mel, bpm, { tipo: 'pulse', vol: 0.12, a: 0.01, d: 0.06, s: 0.6, r: 0.1, vib: 0.005, mix2: { tipo: 'square', ratio: 1.003, amt: 0.4 } });
  acordes.forEach((c, bar) => {
    const [r, t, q] = ACORDES[c];
    const t0 = bar * 4 * beat;
    const baixo = [r, r, q, r, r, r, q, t];
    baixo.forEach((n, k) => nota(buf, t0 + k * beat / 2, beat * 0.42, freq(n) / 2, { tipo: 'tri', vol: 0.3, a: 0.004, d: 0.06, s: 0.6, r: 0.04 }));
    for (let k = 0; k < 16; k++) nota(buf, t0 + k * beat / 4, beat * 0.2, freq([r, t, q, t][k % 4]) * 2, { tipo: 'sine', vol: 0.028, a: 0.003, d: 0.08, s: 0.15, r: 0.05 });
    for (const k of [0, 2]) bumbo(buf, t0 + k * beat, 0.4);
    bumbo(buf, t0 + 3.5 * beat, 0.18);
    for (const k of [1, 3]) chiado(buf, t0 + k * beat, 0.16, 0.22, 0.5);
    for (let k = 0; k < 8; k++) chiado(buf, t0 + k * beat / 2, 0.04, k % 2 ? 0.07 : 0.04, 0.95);
  });
  wav('voo', buf);
}

// ---------------------------------------------------------------- 3) tempestade: Ré menor, 112 bpm
{
  const bpm = 112, beat = 60 / bpm, compassos = 16;
  const buf = new Float32Array(Math.round(compassos * 4 * beat * SR));
  const acordes = 'Dm Bb C A Dm Bb Gm A F C Dm A Bb C Dm Dm'.split(' ');
  const mel = parse([
    'A4 - D5 - F5 - E5 D5', 'D5 - - - F5 - Bb5 -', 'G5 - E5 - C5 - E5 G5', 'A5 - - - C#5 - E5 -',
    'F5 - E5 - D5 - A4 -', 'Bb4 - D5 - F5 - D5 -', 'G5 - Bb5 - A5 - G5 -', 'E5 - - - . - . -',
    'A5 - C6 - A5 - F5 -', 'G5 - E5 - C5 - G5 -', 'F5 - A5 - D6 - A5 -', 'C#6 - - - A5 - E5 -',
    'D6 - Bb5 - F5 - D5 -', 'E5 - G5 - C6 - E5 -', 'D5 - F5 - A5 - F5 -', 'D5 - - - . - . -',
  ]);
  tocarMelodia(buf, mel, bpm, { tipo: 'saw', vol: 0.09, a: 0.03, d: 0.2, s: 0.6, r: 0.25, vib: 0.008, vibHz: 4.5, mix2: { tipo: 'square', ratio: 0.5, amt: 0.3 } });
  acordes.forEach((c, bar) => {
    const [r, t, q] = ACORDES[c];
    const t0 = bar * 4 * beat;
    for (let k = 0; k < 8; k++) nota(buf, t0 + k * beat / 2, beat * 0.4, freq(r) / 2, { tipo: 'square', vol: 0.12, a: 0.004, d: 0.05, s: 0.5, r: 0.04 });
    for (const n of [r, t, q]) nota(buf, t0, beat * 3.8, freq(n), { tipo: 'saw', vol: 0.028, a: 0.4, d: 0.5, s: 0.8, r: 0.4 });
    bumbo(buf, t0, 0.45); bumbo(buf, t0 + 1.5 * beat, 0.3); bumbo(buf, t0 + 2 * beat, 0.4);
    chiado(buf, t0 + beat, 0.2, 0.2, 0.4); chiado(buf, t0 + 3 * beat, 0.2, 0.2, 0.4);
    if (bar % 4 === 3) for (let k = 0; k < 4; k++) chiado(buf, t0 + (3 + k / 4) * beat, 0.08, 0.12, 0.3);
  });
  wav('tempestade', buf);
}
