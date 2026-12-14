// Música ORIGINAL de Guardiões do Moinho (CC0), composta aqui como dados e sintetizada em chiptune.
//   node games/guardioes-do-moinho/tools/gerar-musica.mjs
// Saída: assets/musica/titulo.wav (valsa calma, 3/4) e assets/musica/campo.wav (marcha de campo, 4/4).
// Cada faixa tem um número exato de compassos e começa/termina sem estalo, para tocar em laço.
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SR = 22050;
const NOTAS = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const freq = (n) => { const m = /^([A-G]#?)(\d)$/.exec(n); const midi = 12 * (+m[2] + 1) + NOTAS[m[1]]; return 440 * Math.pow(2, (midi - 69) / 12); };
const ACORDES = { G: ['G3', 'B3', 'D4'], C: ['C4', 'E4', 'G4'], D: ['D4', 'F#4', 'A4'], Em: ['E3', 'G3', 'B3'], A: ['A3', 'C#4', 'E4'], Bm: ['B3', 'D4', 'F#4'], Am: ['A3', 'C4', 'E4'] };
let semente = 99;
const rnd = () => ((semente = (semente * 1664525 + 1013904223) >>> 0) / 4294967296);

function onda(tipo, fase, duty = 0.5) {
  const f = fase - Math.floor(fase);
  if (tipo === 'quadrada') return f < duty ? 0.6 : -0.6;
  if (tipo === 'triangulo') return 4 * Math.abs(f - 0.5) - 1;
  if (tipo === 'seno') return Math.sin(fase * Math.PI * 2);
  return 0;
}

function faixa({ bpm, tempos, compassos, melodia, contra, acordes, baixo, bateria, volumes }) {
  const seg = 60 / bpm;
  const total = Math.round(compassos * tempos * seg * SR);
  const buf = new Float32Array(total);
  const nota = (inicio, dur, f, tipo, vol, opt = {}) => {
    const a = Math.floor(inicio * SR), n = Math.floor(dur * SR);
    const atq = Math.floor((opt.ataque ?? 0.008) * SR), rel = Math.floor((opt.soltura ?? 0.06) * SR);
    let fase = 0;
    for (let i = 0; i < n + rel && a + i < total; i++) {
      const t = i / SR;
      let env = i < atq ? i / atq : i < n ? 1 - (opt.decai ?? 0) * Math.min(1, t / dur) : Math.max(0, 1 - (i - n) / rel);
      if (i >= n) env *= 1 - (opt.decai ?? 0);
      const vib = opt.vib ? 1 + Math.sin(t * 2 * Math.PI * 5.5) * opt.vib * Math.min(1, t * 4) : 1;
      fase += (f * vib) / SR;
      buf[a + i] += onda(tipo, fase, opt.duty ?? 0.5) * vol * env;
    }
  };
  const ruido = (inicio, dur, vol, corte = 1) => {
    const a = Math.floor(inicio * SR), n = Math.floor(dur * SR);
    let y = 0;
    for (let i = 0; i < n && a + i < total; i++) { const x = rnd() * 2 - 1; y += (x - y) * corte; buf[a + i] += y * vol * Math.pow(1 - i / n, 2); }
  };
  const bumbo = (inicio, vol) => {
    const a = Math.floor(inicio * SR), n = Math.floor(0.16 * SR);
    let fase = 0;
    for (let i = 0; i < n && a + i < total; i++) { const t = i / SR; fase += (55 + 110 * Math.exp(-t * 30)) / SR; buf[a + i] += Math.sin(fase * 2 * Math.PI) * vol * Math.pow(1 - i / n, 2); }
  };
  // melodia e contracanto
  const tocar = (linha, tipo, vol, opt) => { let t = 0; for (const [n, d] of linha) { if (n !== 'r') nota(t * seg, d * seg * 0.92, freq(n), tipo, vol, opt); t += d; } };
  tocar(melodia, 'quadrada', volumes.melodia, { duty: 0.25, vib: 0.006, soltura: 0.08 });
  if (contra) tocar(contra, 'triangulo', volumes.contra, { soltura: 0.1 });
  // acordes arpejados e baixo
  acordes.forEach((ac, c) => {
    const notas = ACORDES[ac];
    const t0 = c * tempos * seg;
    const passo = seg / 2;
    for (let k = 0; k < tempos * 2; k++) nota(t0 + k * passo, passo * 0.8, freq(notas[k % 3]) * 2, 'quadrada', volumes.arpejo, { duty: 0.125, decai: 0.7, soltura: 0.02 });
    const raiz = notas[0].replace(/\d/, (d) => String(+d - 1));
    baixo(c, t0, seg, (n, ini, dur) => nota(ini, dur, freq(n), 'triangulo', volumes.baixo, { soltura: 0.03 }), raiz, notas);
  });
  if (bateria) for (let c = 0; c < compassos; c++) bateria(c * tempos * seg, seg, { bumbo, ruido });
  // normaliza a -3 dB, sem estalo nas pontas
  let pico = 0; for (const v of buf) pico = Math.max(pico, Math.abs(v));
  const g = 0.7 / pico;
  const borda = Math.floor(0.004 * SR);
  for (let i = 0; i < total; i++) { let v = buf[i] * g; if (i < borda) v *= i / borda; if (i > total - borda) v *= (total - i) / borda; buf[i] = v; }
  return buf;
}

function wav(buf, caminho) {
  const n = buf.length, out = Buffer.alloc(44 + n * 2);
  out.write('RIFF', 0); out.writeUInt32LE(36 + n * 2, 4); out.write('WAVE', 8); out.write('fmt ', 12);
  out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22); out.writeUInt32LE(SR, 24); out.writeUInt32LE(SR * 2, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34);
  out.write('data', 36); out.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) out.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(buf[i] * 32767))), 44 + i * 2);
  mkdirSync(dirname(caminho), { recursive: true });
  writeFileSync(caminho, out);
}

const L = (s) => s.trim().split(/\s+/).map((x) => { const [n, d] = x.split(':'); return [n, +d]; });

// ---------------------------------------------------------------- valsa do título (3/4, Sol maior)
const titulo = faixa({
  bpm: 100, tempos: 3, compassos: 16,
  melodia: L(`D5:1.5 B4:0.5 G4:1  A4:1 B4:1 D5:1  E5:2 D5:1  B4:3
              G4:1 B4:1 E5:1  E5:1.5 D5:0.5 C5:1  B4:1 A4:1 F#4:1  A4:3
              D5:1.5 B4:0.5 G4:1  A4:1 B4:1 D5:1  G5:2 E5:1  D5:3
              E5:1 D5:1 B4:1  A4:1.5 B4:0.5 A4:1  F#4:1 A4:1 D5:1  G4:3`),
  contra: L(`r:3 r:3 C5:3 G4:3  B4:3 G4:3 D4:3 F#4:3  r:3 r:3 B4:3 A4:3  G4:3 E4:3 C4:3 B3:3`),
  acordes: ['G', 'G', 'C', 'G', 'Em', 'C', 'D', 'D', 'G', 'G', 'C', 'G', 'Em', 'D', 'D', 'G'],
  baixo: (c, t0, seg, n, raiz) => { n(raiz, t0, seg * 1.6); },
  bateria: (t0, seg, { ruido }) => { ruido(t0 + seg, 0.04, 0.05, 0.9); ruido(t0 + seg * 2, 0.04, 0.05, 0.9); },
  volumes: { melodia: 0.30, contra: 0.22, arpejo: 0.06, baixo: 0.32 },
});
wav(titulo, join(ROOT, 'assets', 'musica', 'titulo.wav'));

// ---------------------------------------------------------------- marcha do campo (4/4, Ré maior)
const campo = faixa({
  bpm: 128, tempos: 4, compassos: 16,
  melodia: L(`D5:.5 F#5:.5 A5:1 F#5:.5 E5:.5 D5:1   E5:.5 F#5:.5 E5:.5 D5:.5 B4:1 A4:1
              B4:.5 D5:.5 G5:1 F#5:.5 G5:.5 B5:1   A5:1.5 G5:.5 F#5:1 E5:1
              F#5:.5 E5:.5 D5:.5 B4:.5 F#5:1 D5:1  G5:.5 F#5:.5 E5:.5 D5:.5 B4:1 G4:1
              A4:.5 B4:.5 C#5:.5 D5:.5 E5:1 F#5:.5 G5:.5   A5:2 r:1 A4:1
              D5:.5 F#5:.5 A5:1 F#5:.5 E5:.5 D5:1   E5:.5 F#5:.5 E5:.5 D5:.5 B4:1 A4:1
              B4:.5 D5:.5 G5:1 B5:1 A5:.5 G5:.5   F#5:1 A5:1 E5:2
              D5:.5 F#5:.5 B5:1 A5:.5 F#5:.5 D5:1   G5:.5 F#5:.5 E5:.5 G5:.5 B5:1 G5:1
              A5:.5 G5:.5 F#5:.5 E5:.5 C#5:1 E5:1   D5:3 r:1`),
  contra: L(`F#4:4 B4:4 B4:4 C#5:4  D5:4 B4:4 A4:4 C#5:4  F#4:4 B4:4 D5:4 C#5:4  D5:4 B4:4 C#5:4 F#4:4`),
  acordes: ['D', 'D', 'G', 'A', 'Bm', 'G', 'A', 'A', 'D', 'D', 'G', 'A', 'Bm', 'G', 'A', 'D'],
  baixo: (c, t0, seg, n, raiz, notas) => {
    const quinta = notas[2].replace(/\d/, (d) => String(+d - 1));
    n(raiz, t0, seg * 0.8); n(quinta, t0 + seg, seg * 0.8); n(raiz, t0 + seg * 2, seg * 0.8); n(quinta, t0 + seg * 3, seg * 0.8);
  },
  bateria: (t0, seg, { bumbo, ruido }) => {
    bumbo(t0, 0.5); bumbo(t0 + seg * 2, 0.45);
    ruido(t0 + seg, 0.1, 0.16, 0.6); ruido(t0 + seg * 3, 0.1, 0.16, 0.6);
    for (let k = 0; k < 8; k++) ruido(t0 + k * seg / 2, 0.03, k % 2 ? 0.035 : 0.05, 0.95);
  },
  volumes: { melodia: 0.28, contra: 0.18, arpejo: 0.05, baixo: 0.34 },
});
wav(campo, join(ROOT, 'assets', 'musica', 'campo.wav'));
console.log(`música: titulo.wav ${(titulo.length / SR).toFixed(1)} s, campo.wav ${(campo.length / SR).toFixed(1)} s`);
