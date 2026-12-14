// Efeitos sonoros do Faroleiro no formato do gerador de efeitos da GameIDE (.sfx.json),
// renderizados para .wav com o MESMO sintetizador do editor (src/tools/audio/dsp.ts).
// No editor: abra assets/sons/<nome>.sfx.json, ajuste e use "Exportar <nome>.wav".
// Uso (na pasta do jogo): node tools/gera-sons.mjs [--so-wav]   (--so-wav: não reescreve os .sfx.json já ajustados no editor)
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { synth, encodeWav, DEFAULT_SFX } from '../../../src/tools/audio/dsp.ts';

const SONS = {
  girar: { wave: 'square', freq: 520, slide: -900, sustain: 0.02, decay: 0.07, duty: 0.3, lowpass: 0.65, volume: 0.35 },
  pegar: { wave: 'triangle', freq: 300, slide: 700, sustain: 0.04, decay: 0.08, volume: 0.4 },
  soltar: { wave: 'noise', freq: 900, slide: -1600, sustain: 0.02, decay: 0.18, lowpass: 0.45, volume: 0.45 },
  acender: { wave: 'sine', freq: 660, sustain: 0.09, decay: 0.55, punch: 0.3, arpMult: 1.5, arpTime: 0.07, vibratoDepth: 0.01, vibratoSpeed: 9, volume: 0.45 },
  cristal: { wave: 'triangle', freq: 1320, sustain: 0.05, decay: 0.75, punch: 0.2, arpMult: 1.335, arpTime: 0.05, vibratoDepth: 0.015, vibratoSpeed: 12, volume: 0.38 },
  apagar: { wave: 'sine', freq: 500, slide: -420, sustain: 0.02, decay: 0.22, volume: 0.28 },
  sino: { wave: 'sine', freq: 880, sustain: 0.02, decay: 1.3, punch: 0.6, arpMult: 2, arpTime: 0.012, vibratoDepth: 0.008, vibratoSpeed: 5, volume: 0.45 },
  mare: { wave: 'noise', freq: 300, slide: -100, attack: 0.25, sustain: 0.3, decay: 0.65, lowpass: 0.22, volume: 0.42 },
  onda: { wave: 'noise', freq: 500, attack: 0.15, sustain: 0.1, decay: 0.35, lowpass: 0.28, volume: 0.32 },
  desfazer: { wave: 'square', freq: 700, slide: -1200, sustain: 0.03, decay: 0.07, lowpass: 0.6, volume: 0.25 },
  reiniciar: { wave: 'saw', freq: 300, slide: 500, sustain: 0.05, decay: 0.15, lowpass: 0.5, volume: 0.25 },
  bloqueado: { wave: 'square', freq: 160, sustain: 0.04, decay: 0.08, arpMult: 0.8, arpTime: 0.04, lowpass: 0.5, volume: 0.3 },
  dica: { wave: 'sine', freq: 990, sustain: 0.06, decay: 0.28, arpMult: 1.25, arpTime: 0.06, volume: 0.32 },
  estrela: { wave: 'square', freq: 880, sustain: 0.05, decay: 0.28, punch: 0.4, duty: 0.25, arpMult: 1.5, arpTime: 0.05, lowpass: 0.8, volume: 0.3 },
  vitoria: { wave: 'triangle', freq: 523, sustain: 0.25, decay: 0.8, punch: 0.25, arpMult: 1.498, arpTime: 0.12, vibratoDepth: 0.03, vibratoSpeed: 7, volume: 0.45 },
  clique: { wave: 'square', freq: 900, sustain: 0.015, decay: 0.03, lowpass: 0.8, volume: 0.2 },
  foco: { wave: 'square', freq: 1200, sustain: 0.01, decay: 0.02, lowpass: 0.7, volume: 0.12 },
  passo: { wave: 'noise', freq: 2000, sustain: 0.01, decay: 0.05, lowpass: 0.4, volume: 0.15 },
};

mkdirSync('assets/sons', { recursive: true });
const soWav = process.argv.includes('--so-wav');
for (const [nome, p] of Object.entries(SONS)) {
  const arq = `assets/sons/${nome}.sfx.json`;
  let params = { ...DEFAULT_SFX, ...p };
  if (soWav && existsSync(arq)) params = JSON.parse(readFileSync(arq, 'utf8')).params;
  else writeFileSync(arq, JSON.stringify({ format: 'gameide-sfx', version: 1, params }, null, 2) + '\n');
  writeFileSync(`assets/sons/${nome}.wav`, encodeWav(synth(params, 22050)));
}
console.log(`${Object.keys(SONS).length} efeitos (.sfx.json + .wav)`);
