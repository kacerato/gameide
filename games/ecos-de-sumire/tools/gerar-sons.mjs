// Efeitos e músicas TEMPORÁRIOS (CC0), sintetizados. Rodar na raiz:
//   node games/ecos-de-sumire/tools/gerar-sons.mjs
// Saída: assets/tmp/sons/<nome>.wav (o jogo prefere assets/sons/ quando existir).
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'tmp', 'sons');
mkdirSync(OUT, { recursive: true });
const SR = 22050;

function wav(nome, amostras) {
  const n = amostras.length, buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2, 28);
  buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(amostras[i] * 32767))), 44 + i * 2);
  writeFileSync(join(OUT, nome + '.wav'), buf);
}

let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const ondas = {
  quad: (f) => (f % 1 < 0.5 ? 1 : -1),
  pulso: (f) => (f % 1 < 0.25 ? 1 : -1),
  tri: (f) => 1 - 4 * Math.abs((f % 1) - 0.5),
  sen: (f) => Math.sin(f * 2 * Math.PI),
  ruido: () => rnd(),
};

/** tom com envelope e glissando: f0 -> f1 em dur segundos */
function tom({ f0, f1 = f0, dur, onda = 'quad', vol = 0.4, ataque = 0.005, queda = 1, vib = 0 }) {
  const n = Math.floor(dur * SR), out = new Float32Array(n);
  let fase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n, f = f0 * Math.pow(f1 / f0, t) * (1 + vib * Math.sin(i / SR * 30));
    fase += f / SR;
    const env = Math.min(1, i / (ataque * SR + 1)) * Math.pow(1 - t, queda);
    out[i] = ondas[onda](fase) * env * vol;
  }
  return out;
}
const junta = (...partes) => { const n = partes.reduce((a, p) => a + p.length, 0), o = new Float32Array(n); let k = 0; for (const p of partes) { o.set(p, k); k += p.length; } return o; };
const mistura = (...partes) => { const n = Math.max(...partes.map((p) => p.length)), o = new Float32Array(n); for (const p of partes) for (let i = 0; i < p.length; i++) o[i] += p[i]; return o; };
const silencio = (d) => new Float32Array(Math.floor(d * SR));

// ---------------------------------------------------------------- efeitos
wav('golpe', mistura(tom({ f0: 900, f1: 200, dur: 0.12, onda: 'ruido', vol: 0.25, queda: 2 }), tom({ f0: 520, f1: 260, dur: 0.1, onda: 'tri', vol: 0.25 })));
wav('acerto', mistura(tom({ f0: 180, f1: 60, dur: 0.12, onda: 'quad', vol: 0.3, queda: 2 }), tom({ f0: 2000, f1: 400, dur: 0.08, onda: 'ruido', vol: 0.3 })));
wav('golpe_inimigo', tom({ f0: 300, f1: 120, dur: 0.15, onda: 'pulso', vol: 0.25 }));
wav('dano', junta(tom({ f0: 400, f1: 150, dur: 0.18, onda: 'quad', vol: 0.35, queda: 1.5 }), tom({ f0: 140, f1: 90, dur: 0.1, onda: 'quad', vol: 0.25 })));
wav('esquiva', tom({ f0: 1400, f1: 400, dur: 0.16, onda: 'ruido', vol: 0.18, queda: 1.2 }));
wav('derrotado', junta(tom({ f0: 600, f1: 900, dur: 0.06, onda: 'pulso', vol: 0.25 }), tom({ f0: 1200, f1: 300, dur: 0.2, onda: 'ruido', vol: 0.22, queda: 2 })));
wav('moeda', junta(tom({ f0: 988, dur: 0.05, onda: 'quad', vol: 0.22 }), tom({ f0: 1319, dur: 0.12, onda: 'quad', vol: 0.22 })));
wav('cura', junta(...[523, 659, 784, 1047].map((f) => tom({ f0: f, dur: 0.07, onda: 'tri', vol: 0.3 }))));
wav('item', junta(...[659, 784, 988, 1319].map((f) => tom({ f0: f, dur: 0.08, onda: 'pulso', vol: 0.22 }))));
wav('fragmento', junta(...[523, 784, 1047, 784, 1047, 1568].map((f, i) => tom({ f0: f, dur: i === 5 ? 0.35 : 0.08, onda: 'quad', vol: 0.22, vib: i === 5 ? 0.01 : 0 }))));
wav('bau', junta(tom({ f0: 200, f1: 320, dur: 0.12, onda: 'tri', vol: 0.3 }), tom({ f0: 392, dur: 0.06, onda: 'quad', vol: 0.2 }), tom({ f0: 523, dur: 0.12, onda: 'quad', vol: 0.2 })));
wav('salvar', junta(...[392, 523, 659, 784].map((f) => tom({ f0: f, dur: 0.1, onda: 'sen', vol: 0.35, queda: 0.5 }))));
wav('falar', tom({ f0: 660, f1: 700, dur: 0.05, onda: 'pulso', vol: 0.15 }));
wav('menu', tom({ f0: 880, dur: 0.04, onda: 'pulso', vol: 0.15 }));
wav('confirmar', junta(tom({ f0: 660, dur: 0.05, onda: 'quad', vol: 0.2 }), tom({ f0: 990, dur: 0.1, onda: 'quad', vol: 0.2 })));
wav('erro', junta(tom({ f0: 200, dur: 0.08, onda: 'quad', vol: 0.25 }), silencio(0.03), tom({ f0: 160, dur: 0.12, onda: 'quad', vol: 0.25 })));
wav('aviso', tom({ f0: 1200, f1: 1500, dur: 0.12, onda: 'pulso', vol: 0.16, vib: 0.03 }));
wav('tiro', tom({ f0: 700, f1: 250, dur: 0.14, onda: 'tri', vol: 0.25 }));
wav('explosao', mistura(tom({ f0: 600, f1: 40, dur: 0.5, onda: 'ruido', vol: 0.4, queda: 1.6 }), tom({ f0: 90, f1: 40, dur: 0.4, onda: 'quad', vol: 0.25, queda: 1.5 })));
wav('vento', mistura(tom({ f0: 300, f1: 1600, dur: 0.6, onda: 'ruido', vol: 0.2, queda: 0.8, ataque: 0.1 }), tom({ f0: 400, f1: 900, dur: 0.6, onda: 'sen', vol: 0.15 })));
wav('selo', junta(tom({ f0: 110, f1: 220, dur: 0.4, onda: 'tri', vol: 0.35, ataque: 0.05 }), ...[440, 554, 659, 880].map((f) => tom({ f0: f, dur: 0.1, onda: 'quad', vol: 0.2 }))));
wav('queda', tom({ f0: 800, f1: 80, dur: 0.5, onda: 'tri', vol: 0.3, queda: 0.6 }));
wav('derrota', junta(...[392, 349, 311, 262].map((f, i) => tom({ f0: f, dur: i === 3 ? 0.6 : 0.2, onda: 'tri', vol: 0.35 }))));
wav('chefe', mistura(tom({ f0: 70, f1: 50, dur: 0.9, onda: 'quad', vol: 0.3, ataque: 0.05, queda: 0.7 }), tom({ f0: 140, f1: 100, dur: 0.9, onda: 'pulso', vol: 0.2, vib: 0.05, ataque: 0.05 })));
wav('investida', tom({ f0: 200, f1: 1000, dur: 0.3, onda: 'ruido', vol: 0.3 }));
wav('pouso', mistura(tom({ f0: 300, f1: 50, dur: 0.3, onda: 'ruido', vol: 0.35 }), tom({ f0: 80, f1: 40, dur: 0.3, onda: 'quad', vol: 0.2 })));
wav('cor', junta(...[523, 659, 784, 1047, 1319, 1568, 2093].map((f, i) => tom({ f0: f, dur: i === 6 ? 0.9 : 0.09, onda: i % 2 ? 'tri' : 'sen', vol: 0.3, vib: i === 6 ? 0.01 : 0, queda: i === 6 ? 1.5 : 1 }))));

// ---------------------------------------------------------------- músicas (loops curtos, escala pentatônica)
const NOTA = (n) => 440 * Math.pow(2, (n - 69) / 12);
function musica(nome, { bpm, raiz, melodia, baixo, ondaM = 'pulso', ondaB = 'tri', volM = 0.13, volB = 0.16, percussao = false }) {
  const passo = 60 / bpm / 2; // colcheias
  const total = melodia.length * passo;
  const out = new Float32Array(Math.floor(total * SR));
  const tocar = (seq, onda, vol, oit) => {
    seq.forEach((n, i) => {
      if (n == null || n === '.') return;
      let len = 1; while (seq[i + len] === '-') len++;
      const t = tom({ f0: NOTA(raiz + n + oit), dur: passo * len * 0.95, onda, vol, ataque: 0.01, queda: 0.6, vib: 0.004 });
      const ini = Math.floor(i * passo * SR);
      for (let k = 0; k < t.length && ini + k < out.length; k++) out[ini + k] += t[k];
    });
  };
  tocar(melodia, ondaM, volM, 12);
  tocar(baixo, ondaB, volB, -12);
  if (percussao) for (let i = 0; i < melodia.length; i += 2) {
    const t = tom({ f0: i % 8 === 0 ? 120 : 3000, f1: i % 8 === 0 ? 50 : 1500, dur: 0.06, onda: i % 8 === 0 ? 'quad' : 'ruido', vol: 0.12, queda: 3 });
    const ini = Math.floor(i * passo * SR); for (let k = 0; k < t.length && ini + k < out.length; k++) out[ini + k] += t[k];
  }
  wav('musica_' + nome, out);
}
// graus da pentatônica menor japonesa (in): 0 1 5 7 8
const _ = '.', h = '-';
musica('titulo', { bpm: 84, raiz: 62, melodia: [7, h, 8, h, 12, h, h, h, 13, h, 12, h, 8, h, 7, h, 5, h, 7, h, 8, h, h, h, 7, h, 5, h, 1, h, 0, h], baixo: [0, h, h, h, h, h, h, h, 5, h, h, h, h, h, h, h, 1, h, h, h, h, h, h, h, 0, h, h, h, h, h, h, h], ondaM: 'tri', volM: 0.18 });
musica('vila', { bpm: 104, raiz: 60, melodia: [0, _, 5, 7, 8, h, 7, 5, 7, h, h, _, 12, 8, 7, h, 5, _, 7, 8, 12, h, 13, 12, 8, h, h, _, 7, 5, 0, h], baixo: [0, _, 7, _, 0, _, 7, _, 5, _, 12, _, 5, _, 12, _, 8, _, 3, _, 8, _, 3, _, 7, _, 2, _, 7, _, 2, _] });
musica('campo', { bpm: 120, raiz: 57, melodia: [0, 3, 5, 7, 10, h, 7, 5, 7, h, 12, h, 10, 7, 5, 3, 5, h, 7, h, 3, h, 0, 3, 5, h, h, h, _, _, _, _], baixo: [0, _, 0, _, 7, _, 7, _, 5, _, 5, _, 3, _, 3, _, 0, _, 0, _, 7, _, 7, _, 5, _, 5, _, 7, _, 7, _], percussao: true });
musica('bosque', { bpm: 92, raiz: 59, melodia: [0, h, 1, h, 5, h, 1, h, 7, h, 8, h, 7, h, 5, h, 1, h, 5, h, 8, h, 12, h, 8, h, 7, h, 5, h, 1, h], baixo: [0, h, h, h, 0, h, h, h, 8, h, h, h, 8, h, h, h, 5, h, h, h, 5, h, h, h, 7, h, h, h, 7, h, h, h], ondaM: 'tri' });
musica('templo', { bpm: 70, raiz: 55, melodia: [12, h, h, h, 8, h, 7, h, 5, h, h, h, 1, h, h, h, 0, h, 1, h, 5, h, 7, h, 8, h, h, h, h, h, h, h], baixo: [0, h, h, h, h, h, h, h, 1, h, h, h, h, h, h, h, 5, h, h, h, h, h, h, h, 0, h, h, h, h, h, h, h], ondaM: 'sen', volM: 0.18 });
musica('chefe', { bpm: 150, raiz: 52, melodia: [0, 0, 12, 0, 11, 0, 7, 8, 0, 0, 12, 0, 13, 12, 8, 7, 0, 0, 12, 0, 11, 0, 7, 8, 13, h, 12, h, 8, h, 7, h], baixo: [0, _, 0, _, 0, _, 0, _, 1, _, 1, _, 1, _, 1, _, 0, _, 0, _, 0, _, 0, _, 8, _, 8, _, 7, _, 7, _], ondaM: 'quad', volM: 0.11, percussao: true });
musica('bambu', { bpm: 96, raiz: 64, melodia: [0, h, 2, 4, 7, h, 4, 2, 9, h, 7, h, 4, h, 2, h, 0, h, 4, h, 7, 9, 12, h, 9, h, 7, 4, 2, h, h, h], baixo: [0, _, 7, _, 0, _, 7, _, 5, _, 9, _, 5, _, 9, _, 0, _, 7, _, 0, _, 7, _, 2, _, 7, _, 2, _, 7, _], ondaM: 'tri', volM: 0.17 });
musica('bambuzal', { bpm: 112, raiz: 57, melodia: [0, 3, 5, h, 7, h, 10, 7, 5, h, 3, h, 0, h, h, h, 12, 10, 7, h, 5, h, 7, 10, 12, h, 15, h, 12, h, h, h], baixo: [0, h, 0, h, 5, h, 5, h, 3, h, 3, h, 7, h, 7, h, 0, h, 0, h, 5, h, 5, h, 8, h, 8, h, 7, h, 7, h], ondaM: 'pulso', volM: 0.12, percussao: true });
musica('lago', { bpm: 76, raiz: 60, melodia: [12, h, 11, h, 7, h, h, h, 4, h, 7, h, 11, h, h, h, 12, h, 14, h, 16, h, 14, h, 12, h, 11, h, 7, h, h, h], baixo: [0, h, h, h, h, h, h, h, 9, h, h, h, h, h, h, h, 5, h, h, h, h, h, h, h, 7, h, h, h, h, h, h, h], ondaM: 'sen', volM: 0.2 });
console.log('sons gerados em', OUT);
