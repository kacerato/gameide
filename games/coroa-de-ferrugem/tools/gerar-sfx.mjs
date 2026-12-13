// Efeitos sonoros de Coroa de Ferrugem com o GERADOR DE SFX DA IDE (src/tools/audio/dsp.ts).
//   node games/coroa-de-ferrugem/tools/gerar-sfx.mjs [--force]
// 1) escreve assets/sfx/<nome>.sfx.json (formato "gameide-sfx", abre no editor de efeito sonoro da IDE)
//    só se ainda não existir (depois de criado, o lugar de ajustar é a IDE);
// 2) renderiza cada .sfx.json para assets/sfx/<nome>.wav com o mesmo synth() do editor.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join, dirname } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'assets', 'sfx');
const dsp = await import(pathToFileURL(join(ROOT, '..', '..', 'src', 'tools', 'audio', 'dsp.ts')).href);

// parâmetros de partida (mesmos campos de SfxParams); valores fixos para o resultado ser reprodutível
const SONS = {
  pulo: { wave: 'square', freq: 300, slide: 900, sustain: 0.06, decay: 0.12, duty: 0.4, lowpass: 0.9, volume: 0.35 },
  aterrissa: { wave: 'noise', freq: 90, slide: -60, sustain: 0.02, decay: 0.08, lowpass: 0.35, volume: 0.35 },
  martelo: { wave: 'noise', freq: 600, slide: -1800, sustain: 0.03, decay: 0.08, lowpass: 0.6, highpass: 0.1, volume: 0.3 },
  acerto: { wave: 'square', freq: 180, slide: -400, sustain: 0.03, decay: 0.12, punch: 0.6, duty: 0.3, crush: 2, volume: 0.45 },
  pegar: { wave: 'triangle', freq: 500, slide: 600, sustain: 0.03, decay: 0.06, volume: 0.35 },
  arremesso: { wave: 'noise', freq: 900, slide: -1500, sustain: 0.05, decay: 0.12, lowpass: 0.5, highpass: 0.2, volume: 0.3 },
  dano: { wave: 'saw', freq: 360, slide: -700, sustain: 0.04, decay: 0.18, lowpass: 0.8, volume: 0.45 },
  explosao: { wave: 'noise', freq: 120, slide: -50, sustain: 0.18, decay: 0.6, punch: 0.6, lowpass: 0.55, volume: 0.6 },
  moeda: { wave: 'square', freq: 990, sustain: 0.05, decay: 0.2, punch: 0.4, arpMult: 1.5, arpTime: 0.05, duty: 0.5, volume: 0.3 },
  bandeira: { wave: 'square', freq: 330, slide: 500, sustain: 0.25, decay: 0.3, vibratoDepth: 0.1, vibratoSpeed: 12, arpMult: 1.5, arpTime: 0.15, volume: 0.35 },
  porta: { wave: 'saw', freq: 110, slide: 40, sustain: 0.12, decay: 0.15, lowpass: 0.3, volume: 0.35 },
  chave: { wave: 'triangle', freq: 1200, sustain: 0.04, decay: 0.25, arpMult: 1.33, arpTime: 0.06, volume: 0.35 },
  cura: { wave: 'sine', freq: 440, slide: 700, sustain: 0.2, decay: 0.25, vibratoDepth: 0.08, vibratoSpeed: 14, volume: 0.4 },
  quebra: { wave: 'noise', freq: 300, slide: -200, sustain: 0.05, decay: 0.25, punch: 0.4, lowpass: 0.5, crush: 3, volume: 0.45 },
  estouro: { wave: 'noise', freq: 220, slide: -150, sustain: 0.04, decay: 0.2, lowpass: 0.6, volume: 0.4 },
  canhao: { wave: 'noise', freq: 70, slide: -30, sustain: 0.08, decay: 0.35, punch: 0.8, lowpass: 0.4, volume: 0.55 },
  inimigo_dano: { wave: 'square', freq: 520, slide: -900, sustain: 0.03, decay: 0.08, duty: 0.25, volume: 0.35 },
  inimigo_morre: { wave: 'saw', freq: 400, slide: -500, deltaSlide: 300, sustain: 0.08, decay: 0.3, crush: 2, volume: 0.4 },
  alerta: { wave: 'square', freq: 880, sustain: 0.04, decay: 0.05, arpMult: 1.26, arpTime: 0.04, duty: 0.2, volume: 0.25 },
  corvo: { wave: 'saw', freq: 900, slide: -1200, sustain: 0.06, decay: 0.12, vibratoDepth: 0.3, vibratoSpeed: 30, volume: 0.25 },
  menu: { wave: 'square', freq: 660, sustain: 0.02, decay: 0.04, duty: 0.3, volume: 0.25 },
  confirma: { wave: 'square', freq: 520, sustain: 0.04, decay: 0.12, arpMult: 1.5, arpTime: 0.05, duty: 0.4, volume: 0.3 },
  vitoria: { wave: 'square', freq: 392, sustain: 0.45, decay: 0.5, arpMult: 1.335, arpTime: 0.18, vibratoDepth: 0.04, vibratoSpeed: 6, duty: 0.4, volume: 0.35 },
  joia: { wave: 'sine', freq: 1320, slide: 300, sustain: 0.1, decay: 0.45, arpMult: 1.5, arpTime: 0.08, vibratoDepth: 0.05, vibratoSpeed: 20, volume: 0.35 },
  fala: { wave: 'square', freq: 240, sustain: 0.02, decay: 0.03, duty: 0.15, lowpass: 0.7, volume: 0.2 },
  blindado: { wave: 'triangle', freq: 1600, slide: -400, sustain: 0.02, decay: 0.2, vibratoDepth: 0.2, vibratoSpeed: 40, volume: 0.3 },
  investida: { wave: 'noise', freq: 160, slide: 200, sustain: 0.25, decay: 0.2, lowpass: 0.35, volume: 0.4 },
  impacto: { wave: 'noise', freq: 60, slide: -30, sustain: 0.1, decay: 0.45, punch: 1, lowpass: 0.3, crush: 2, volume: 0.6 },
  grade: { wave: 'saw', freq: 80, slide: -20, sustain: 0.3, decay: 0.2, lowpass: 0.25, crush: 4, volume: 0.45 },
  chefe_risada: { wave: 'saw', freq: 140, sustain: 0.5, decay: 0.3, vibratoDepth: 0.25, vibratoSpeed: 9, lowpass: 0.5, volume: 0.4 },
  chefe_dano: { wave: 'square', freq: 160, slide: -260, sustain: 0.06, decay: 0.2, punch: 0.7, crush: 3, volume: 0.5 },
  chefe_morre: { wave: 'saw', freq: 220, slide: -120, deltaSlide: -40, sustain: 0.7, decay: 0.8, vibratoDepth: 0.15, vibratoSpeed: 7, lowpass: 0.6, volume: 0.5 },
  pulo_chefe: { wave: 'triangle', freq: 120, slide: 260, sustain: 0.15, decay: 0.2, lowpass: 0.5, volume: 0.4 },
};

mkdirSync(OUT, { recursive: true });
const force = process.argv.includes('--force');
for (const [nome, params] of Object.entries(SONS)) {
  const f = join(OUT, nome + '.sfx.json');
  if (force || !existsSync(f)) writeFileSync(f, JSON.stringify({ format: 'gameide-sfx', version: 1, params: { ...dsp.DEFAULT_SFX, ...params } }, null, 1));
}
let n = 0;
for (const f of readdirSync(OUT).filter((x) => x.endsWith('.sfx.json'))) {
  const sfx = JSON.parse(readFileSync(join(OUT, f), 'utf8'));
  const pcm = dsp.synth(sfx.params, 22050);
  writeFileSync(join(OUT, f.replace(/\.sfx\.json$/, '.wav')), dsp.encodeWav(pcm));
  n++;
}
console.log(`${n} efeitos renderizados em assets/sfx/ com o synth da IDE`);
