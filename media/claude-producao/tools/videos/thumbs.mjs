// Miniaturas 1280×720 para o YouTube: fundo "Vale do Broto", celular com um quadro real da IDE e título curto.
import path from 'node:path';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import * as G from '../graficos.mjs';
import { ROOT, ACC } from './comum.mjs';
import { resolveT } from '../edit.mjs';

const OUT = path.join(ROOT, 'saida');
const TMP = path.join(ROOT, 'build', 'thumbs'); fs.mkdirSync(TMP, { recursive: true });
const url = (f) => pathToFileURL(f).href;
function frame(cap, at, name) {
  const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'capturas', cap, 'capture.json'), 'utf8'));
  const t = resolveT(m, at, 1);
  const f = path.join(TMP, name + '.png');
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-ss', String(t), '-i', path.join(ROOT, 'capturas', cap, 'screen.mp4'), '-frames:v', '1', f]);
  return f;
}
const bg = path.join(ROOT, 'build', 'fundo_16x9.png');
const specs = [
  { out: path.join(OUT, 'thumb_trailer.png'), ...G.thumb({ bg: url(bg), shot: url(frame('tut-jogar', 'hot-reload+5', 't1')), tag: 'LÖVE · Solar2D · MonoGame', title: 'Faça jogos<br>no celular', accent: ACC.brand }) },
  { out: path.join(OUT, 'thumb_apresentacao.png'), ...G.thumb({ bg: url(bg), shot: url(frame('ap-tilemap', 'camadas-1', 't2')), tag: 'Tour completo', title: 'Todas as<br>ferramentas<br>da GameIDE', accent: ACC.amber }) },
  { out: path.join(OUT, 'thumb_tutorial.png'), ...G.thumb({ bg: url(bg), shot: url(frame('tut-particulas', 'testa+8', 't3')), tag: 'Tutorial', title: 'Um jogo<br>do zero,<br>só no celular', accent: ACC.love }) },
];
await G.render(specs, { force: true });
console.log(specs.map((s) => s.out).join('\n'));
