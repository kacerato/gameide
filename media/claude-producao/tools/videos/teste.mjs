import { build } from '../edit.mjs';
import { SFX, MUSIC, ROOT } from './comum.mjs';
import path from 'node:path';
const edl = [
  { kind: 'logo', dur: 3.5, sub: 'Tutorial: um jogo do zero' },
  { kind: 'card', title: 'Criando o projeto', sub: 'Motor, modelo e configuração', num: 'Passo 1', narr: 't-cap1', dur: 2.5 },
  { kind: 'phone', cap: 'tut-novo', from: 0, to: 'proximo+0.6', narr: 't-novo-1', side: { kicker: 'Passo 1', title: 'Escolha o motor', bullets: ['LÖVE, Solar2D ou MonoGame', 'Lua ou C#'] } },
  { kind: 'phone', cap: 'tut-novo', from: 'proximo+0.6', to: 'template-vazio+1.2', narr: 't-novo-2', side: { kicker: 'Passo 1', title: 'Modelo vazio', bullets: ['main.lua e conf.lua', 'só o essencial'] } },
  { kind: 'phone', cap: 'tut-novo', from: 'template-vazio+1.2', narr: 't-novo-3', zooms: [{ at: 2.5, dur: 4, rect: [12, 560, 388, 230], label: 'Retrato · 360 × 640' }] },
];
const meta = await build('teste', edl, { roteiro: path.join(ROOT, 'roteiros', 'tutorial.md'), music: MUSIC.tutorial, sfx: SFX, outDir: path.join(ROOT, 'build', 'previas'), burn: true });
console.log(meta.duration);
