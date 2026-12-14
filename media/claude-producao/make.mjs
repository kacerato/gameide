// Pipeline reprodutível dos vídeos da GameIDE.
//
//   node make.mjs                 → monta os 4 vídeos a partir das capturas existentes
//   node make.mjs capturas        → regrava todas as capturas (precisa do servidor na porta 5194)
//   node make.mjs trailer|shorts|apresentacao|tutorial|thumbs   → só um item
//
// Pré-requisitos: `npm install` em tools/ (playwright-core), Microsoft Edge, ffmpeg no PATH,
// Python com numpy/PIL/fontTools, edge-tts 7.4.2 em tools/pydeps (pip install --target tools/pydeps edge-tts==7.4.2).
// Material pesado (perfis do navegador, quadros, segmentos) vai para GV_WORK (padrão C:/Users/donod/gameide-video-work),
// fora do repositório, porque o Vite observa o repositório inteiro.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const HERE = import.meta.dirname;
const T = path.join(HERE, 'tools');
const run = (cmd, args, opts = {}) => { console.log('»', cmd, args.join(' ')); const r = spawnSync(cmd, args, { stdio: 'inherit', cwd: T, ...opts }); if (r.status) throw new Error(cmd + ' falhou'); };
const want = process.argv.slice(2);
const all = !want.length;
const has = (k) => all || want.includes(k);

// identidade e trilha (só gera se faltar)
if (!fs.existsSync(path.join(HERE, 'build', 'fundo_16x9.mp4'))) run('python', ['fundo.py']);
if (!fs.existsSync(path.join(HERE, 'build', 'musica', 'trilha_trailer.wav'))) run('python', ['musica.py', path.join(HERE, 'build', 'musica')]);

if (want.includes('capturas')) {
  run('node', ['cenas/base-apresentacao.mjs']);
  run('node', ['cenas/tutorial.mjs']);
  run('node', ['cenas/apresentacao.mjs']);
  run('node', ['cenas/jogos.mjs']);
}
if (has('tutorial')) run('node', ['videos/tutorial.mjs']);
if (has('apresentacao')) run('node', ['videos/apresentacao.mjs']);
if (has('trailer')) run('node', ['videos/trailer.mjs', 'trailer']);
if (has('shorts')) run('node', ['videos/trailer.mjs', 'shorts']);
if (has('thumbs')) run('node', ['videos/thumbs.mjs']);
