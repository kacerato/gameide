import path from 'node:path';
import { voiceLines, synthVoices, WORK, ROOT } from './edit.mjs';
for (const [nome, md] of [['apresentacao', 'apresentacao.md'], ['tutorial', 'tutorial.md'], ['trailer', 'trailer.md'], ['shorts', 'trailer.md']]) {
  const v = synthVoices(voiceLines(path.join(ROOT, 'roteiros', md)), path.join(WORK, 'voz', nome));
  const tot = Object.values(v).reduce((a, x) => a + x.dur, 0);
  console.log(nome, Object.keys(v).length, 'falas', tot.toFixed(1), 's');
}
