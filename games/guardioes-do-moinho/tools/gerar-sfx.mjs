// Efeitos sonoros de Guardiões do Moinho com o GERADOR DE EFEITOS DA IDE (src/tools/audio/dsp.ts).
//   node games/guardioes-do-moinho/tools/gerar-sfx.mjs [--force]
// 1) escreve assets/sfx/<nome>.sfx.json (formato gameide-sfx; abre no editor de efeito sonoro da IDE),
//    só se ainda não existir: depois de criado, o lugar de ajustar é o editor da IDE;
// 2) renderiza cada .sfx.json em assets/sfx/<nome>.wav com o mesmo synth() do editor.
//    O ruído do synth usa Math.random: aqui ele é trocado por um gerador fixo para o WAV sair igual sempre.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join, dirname } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'assets', 'sfx');
const dsp = await import(pathToFileURL(join(ROOT, '..', '..', 'src', 'tools', 'audio', 'dsp.ts')).href);

const SONS = {
  menu: { wave: 'square', freq: 700, sustain: 0.02, decay: 0.05, duty: 0.3, lowpass: 0.8, volume: 0.25 },
  confirma: { wave: 'square', freq: 523, sustain: 0.05, decay: 0.14, arpMult: 1.5, arpTime: 0.06, duty: 0.4, volume: 0.3 },
  negado: { wave: 'square', freq: 180, slide: -60, sustain: 0.08, decay: 0.1, duty: 0.25, lowpass: 0.6, volume: 0.3 },
  construir: { wave: 'noise', freq: 220, slide: -120, sustain: 0.06, decay: 0.22, punch: 0.6, lowpass: 0.45, volume: 0.45 },
  melhorar: { wave: 'square', freq: 392, slide: 300, sustain: 0.12, decay: 0.3, arpMult: 1.26, arpTime: 0.07, vibratoDepth: 0.05, vibratoSpeed: 14, duty: 0.4, volume: 0.32 },
  vender: { wave: 'triangle', freq: 880, slide: -200, sustain: 0.05, decay: 0.2, arpMult: 0.75, arpTime: 0.06, volume: 0.35 },
  farinha: { wave: 'square', freq: 1046, sustain: 0.03, decay: 0.12, punch: 0.3, arpMult: 1.5, arpTime: 0.04, duty: 0.5, lowpass: 0.85, volume: 0.22 },
  flecha: { wave: 'noise', freq: 1400, slide: -2200, sustain: 0.02, decay: 0.07, lowpass: 0.7, highpass: 0.25, volume: 0.25 },
  acerto: { wave: 'noise', freq: 500, slide: -400, sustain: 0.01, decay: 0.06, lowpass: 0.5, volume: 0.3 },
  metal: { wave: 'triangle', freq: 1800, slide: -500, sustain: 0.01, decay: 0.14, vibratoDepth: 0.25, vibratoSpeed: 45, volume: 0.25 },
  catapulta: { wave: 'noise', freq: 140, slide: 240, sustain: 0.08, decay: 0.14, lowpass: 0.35, volume: 0.4 },
  explode: { wave: 'noise', freq: 110, slide: -60, sustain: 0.1, decay: 0.42, punch: 0.7, lowpass: 0.5, crush: 2, volume: 0.55 },
  sino: { wave: 'sine', freq: 660, sustain: 0.05, decay: 0.9, punch: 0.4, vibratoDepth: 0.03, vibratoSpeed: 7, arpMult: 2.01, arpTime: 0.01, volume: 0.42 },
  sopro: { wave: 'noise', freq: 600, slide: -250, attack: 0.05, sustain: 0.18, decay: 0.25, lowpass: 0.35, highpass: 0.08, volume: 0.35 },
  quebra: { wave: 'noise', freq: 900, slide: -900, sustain: 0.03, decay: 0.16, punch: 0.4, lowpass: 0.6, crush: 3, volume: 0.35 },
  divide: { wave: 'square', freq: 300, slide: 600, sustain: 0.04, decay: 0.1, duty: 0.2, crush: 2, volume: 0.3 },
  celeiro: { wave: 'saw', freq: 160, slide: -90, sustain: 0.1, decay: 0.3, punch: 0.6, lowpass: 0.55, crush: 2, volume: 0.5 },
  onda: { wave: 'square', freq: 330, sustain: 0.2, decay: 0.3, arpMult: 1.335, arpTime: 0.12, vibratoDepth: 0.05, vibratoSpeed: 8, duty: 0.35, volume: 0.32 },
  onda_limpa: { wave: 'triangle', freq: 523, slide: 200, sustain: 0.1, decay: 0.3, arpMult: 1.5, arpTime: 0.08, volume: 0.35 },
  chefe: { wave: 'saw', freq: 98, slide: -10, sustain: 0.6, decay: 0.5, vibratoDepth: 0.12, vibratoSpeed: 5, lowpass: 0.4, volume: 0.5 },
  chefe_cai: { wave: 'noise', freq: 80, slide: -40, sustain: 0.4, decay: 0.9, punch: 1, lowpass: 0.45, crush: 3, volume: 0.6 },
  vitoria: { wave: 'square', freq: 392, sustain: 0.5, decay: 0.6, arpMult: 1.26, arpTime: 0.13, vibratoDepth: 0.04, vibratoSpeed: 6, duty: 0.45, volume: 0.35 },
  derrota: { wave: 'saw', freq: 300, slide: -180, deltaSlide: -20, sustain: 0.5, decay: 0.6, vibratoDepth: 0.1, vibratoSpeed: 5, lowpass: 0.5, volume: 0.4 },
  estrela: { wave: 'sine', freq: 1046, slide: 400, sustain: 0.06, decay: 0.35, arpMult: 1.5, arpTime: 0.05, vibratoDepth: 0.04, vibratoSpeed: 18, volume: 0.35 },
};

// ruído reprodutível: o synth da IDE usa Math.random
let semente = 12345;
Math.random = () => ((semente = (semente * 1664525 + 1013904223) >>> 0) / 4294967296);

mkdirSync(OUT, { recursive: true });
const force = process.argv.includes('--force');
for (const [nome, params] of Object.entries(SONS)) {
  const f = join(OUT, nome + '.sfx.json');
  if (force || !existsSync(f)) writeFileSync(f, JSON.stringify({ format: 'gameide-sfx', version: 1, params: { ...dsp.DEFAULT_SFX, ...params } }, null, 1));
}
let n = 0;
for (const f of readdirSync(OUT).filter((x) => x.endsWith('.sfx.json')).sort()) {
  semente = 12345 + n * 7;
  const sfx = JSON.parse(readFileSync(join(OUT, f), 'utf8'));
  const pcm = dsp.synth(sfx.params, 22050);
  writeFileSync(join(OUT, f.replace(/\.sfx\.json$/, '.wav')), dsp.encodeWav(pcm));
  n++;
}
console.log(`${n} efeitos renderizados em assets/sfx/ com o synth da IDE`);
