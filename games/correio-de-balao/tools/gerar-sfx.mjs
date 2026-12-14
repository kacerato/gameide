// Efeitos sonoros do Correio de Balão com o GERADOR DE SFX DA IDE (src/tools/audio/dsp.ts).
//   node games/correio-de-balao/tools/gerar-sfx.mjs [--force]
// 1) escreve assets/sons/sfx/<nome>.sfx.json (formato "gameide-sfx": abre no editor de efeito sonoro da IDE),
//    só se ainda não existir: depois de criado, o lugar de ajustar é a IDE;
// 2) renderiza cada .sfx.json para assets/sons/<nome>.wav com o mesmo synth() do editor.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join, dirname } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'assets', 'sons', 'sfx');
const OUT = join(ROOT, 'assets', 'sons');
const dsp = await import(pathToFileURL(join(ROOT, '..', '..', 'src', 'tools', 'audio', 'dsp.ts')).href);

const SONS = {
  queimador: { wave: 'noise', freq: 220, slide: 60, attack: 0.02, sustain: 0.12, decay: 0.16, lowpass: 0.32, highpass: 0.02, volume: 0.32 },
  carta: { wave: 'triangle', freq: 660, slide: 500, sustain: 0.04, decay: 0.12, arpMult: 1.5, arpTime: 0.05, volume: 0.35 },
  selo: { wave: 'square', freq: 1180, sustain: 0.03, decay: 0.18, punch: 0.4, arpMult: 1.335, arpTime: 0.04, duty: 0.4, volume: 0.25 },
  combustivel: { wave: 'sine', freq: 300, slide: 520, sustain: 0.14, decay: 0.18, vibratoDepth: 0.12, vibratoSpeed: 16, volume: 0.4 },
  soltar: { wave: 'noise', freq: 700, slide: -900, sustain: 0.04, decay: 0.12, lowpass: 0.55, highpass: 0.15, volume: 0.3 },
  entrega: { wave: 'square', freq: 523, sustain: 0.08, decay: 0.3, punch: 0.3, arpMult: 1.26, arpTime: 0.07, duty: 0.45, volume: 0.32 },
  quase: { wave: 'triangle', freq: 392, slide: 120, sustain: 0.05, decay: 0.2, arpMult: 1.19, arpTime: 0.08, volume: 0.32 },
  perdeu: { wave: 'triangle', freq: 420, slide: -380, sustain: 0.05, decay: 0.25, volume: 0.3 },
  bate: { wave: 'noise', freq: 90, slide: -40, sustain: 0.03, decay: 0.12, lowpass: 0.4, volume: 0.35 },
  dano: { wave: 'saw', freq: 520, slide: -800, sustain: 0.04, decay: 0.2, punch: 0.5, lowpass: 0.8, crush: 2, volume: 0.42 },
  passaro: { wave: 'saw', freq: 1300, slide: -900, sustain: 0.04, decay: 0.08, vibratoDepth: 0.3, vibratoSpeed: 35, lowpass: 0.8, volume: 0.18 },
  raio_aviso: { wave: 'noise', freq: 900, sustain: 0.25, decay: 0.15, vibratoDepth: 0.5, vibratoSpeed: 30, highpass: 0.3, volume: 0.2 },
  trovao: { wave: 'noise', freq: 70, slide: -25, sustain: 0.2, decay: 0.9, punch: 0.8, lowpass: 0.35, crush: 2, volume: 0.6 },
  rajada: { wave: 'noise', freq: 300, slide: 200, attack: 0.15, sustain: 0.2, decay: 0.35, lowpass: 0.25, volume: 0.25 },
  alerta: { wave: 'square', freq: 880, sustain: 0.05, decay: 0.05, arpMult: 0.75, arpTime: 0.06, duty: 0.25, volume: 0.22 },
  menu: { wave: 'square', freq: 700, sustain: 0.02, decay: 0.04, duty: 0.3, volume: 0.22 },
  confirma: { wave: 'square', freq: 560, sustain: 0.04, decay: 0.14, arpMult: 1.5, arpTime: 0.05, duty: 0.4, volume: 0.28 },
  voltar: { wave: 'square', freq: 520, sustain: 0.03, decay: 0.1, arpMult: 0.75, arpTime: 0.04, duty: 0.4, volume: 0.25 },
  compra: { wave: 'square', freq: 990, sustain: 0.06, decay: 0.3, punch: 0.4, arpMult: 1.5, arpTime: 0.06, duty: 0.5, volume: 0.28 },
  erro: { wave: 'square', freq: 180, sustain: 0.08, decay: 0.1, duty: 0.3, crush: 2, volume: 0.28 },
  estrela: { wave: 'sine', freq: 880, slide: 400, sustain: 0.08, decay: 0.35, arpMult: 1.5, arpTime: 0.07, vibratoDepth: 0.04, vibratoSpeed: 18, volume: 0.35 },
  conquista: { wave: 'square', freq: 660, sustain: 0.3, decay: 0.4, arpMult: 1.335, arpTime: 0.12, vibratoDepth: 0.04, vibratoSpeed: 8, duty: 0.4, volume: 0.3 },
  vitoria: { wave: 'square', freq: 392, sustain: 0.5, decay: 0.5, arpMult: 1.26, arpTime: 0.14, vibratoDepth: 0.03, vibratoSpeed: 6, duty: 0.45, volume: 0.32 },
  derrota: { wave: 'triangle', freq: 330, slide: -160, sustain: 0.4, decay: 0.5, arpMult: 0.84, arpTime: 0.2, vibratoDepth: 0.06, vibratoSpeed: 5, volume: 0.38 },
  remendo: { wave: 'triangle', freq: 300, slide: 300, sustain: 0.06, decay: 0.15, arpMult: 1.5, arpTime: 0.06, volume: 0.32 },
};

mkdirSync(SRC, { recursive: true });
const force = process.argv.includes('--force');
for (const [nome, params] of Object.entries(SONS)) {
  const f = join(SRC, nome + '.sfx.json');
  if (force || !existsSync(f)) writeFileSync(f, JSON.stringify({ format: 'gameide-sfx', version: 1, params: { ...dsp.DEFAULT_SFX, ...params } }, null, 1));
}
let n = 0;
for (const f of readdirSync(SRC).filter((x) => x.endsWith('.sfx.json'))) {
  const sfx = JSON.parse(readFileSync(join(SRC, f), 'utf8'));
  const pcm = dsp.synth(sfx.params, 22050);
  writeFileSync(join(OUT, f.replace(/\.sfx\.json$/, '.wav')), dsp.encodeWav(pcm));
  n++;
}
console.log(`${n} efeitos renderizados em assets/sons/ com o synth da IDE`);
