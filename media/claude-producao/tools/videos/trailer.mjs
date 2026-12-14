// Trailer (16:9, ~85 s) e Shorts (9:16, ~50 s), cortados no compasso da trilha (116 BPM, compasso 2,069 s).
import path from 'node:path';
import fs from 'node:fs';
import { build } from '../edit.mjs';
import { SFX, MUSIC, ROOT, ACC } from './comum.mjs';

const BAR = 2.0690; const b = (n) => +(n * BAR).toFixed(3);
const cap = (c) => fs.existsSync(path.join(ROOT, 'capturas', c, 'capture.json'));
const T = (title, kicker, accent = ACC.brand) => ({ title, kicker, bullets: [], accent });

const jogos = [['jogo-vale', 'Vale do Orvalho', 'LÖVE', ACC.love], ['jogo-ecos', 'Ecos de Sumirê', 'Solar2D', ACC.solar], ['jogo-coroa', 'Coroa de Ferrugem', 'MonoGame', ACC.mono],
  ['jogo-faroleiro', 'Faroleiro', 'LÖVE', ACC.love], ['jogo-correio', 'Correio de Balão', 'Solar2D', ACC.solar], ['jogo-moinho', 'Guardiões do Moinho', 'MonoGame', ACC.mono]].filter(([c]) => cap(c));

const INICIO = { 'jogo-vale': 'inicio+3', 'jogo-ecos': 'inicio+4', 'jogo-coroa': 'inicio+11', 'jogo-faroleiro': 'momento', 'jogo-moinho': 'momento+4', 'jogo-correio': 'momento+3' };

export const trailer = [
  { kind: 'logo', fixDur: b(4), sub: 'Um estúdio de jogos 2D no seu celular', narr: 'r-1', lead: 1.6 },
  // build (8 compassos)
  { kind: 'phone', cap: 'ap-editor', from: 'digita', fixDur: b(2), speed: 1.2, narr: 'r-2', lead: 0.2, side: T('Autocompletar', 'Código') },
  { kind: 'phone', cap: 'ap-editor', from: 'documentacao+0.3', fixDur: b(2), side: T('Documentação na hora', 'Código') },
  { kind: 'phone', cap: 'tut-pixel', from: 'desenho-broto+6', fixDur: b(2), speed: 3, narr: 'r-3', lead: 0.2, side: T('Pixel art', 'Arte'), noBadge: true },
  { kind: 'phone', cap: 'ap-tilemap', from: 'pinta', fixDur: b(2), side: T('Tilemap com autotile', 'Fases', ACC.solar) },
  // main (10 compassos)
  { kind: 'phone', cap: 'ap-particulas', from: 'presets', fixDur: b(2), speed: 1.3, side: T('Partículas', 'Efeitos'), noBadge: true },
  { kind: 'phone', cap: 'tut-jogar', from: 'joga+1', fixDur: b(2), narr: 'r-4', lead: 0.2, side: T('Rode na hora', 'Preview', ACC.love) },
  { kind: 'phone', cap: 'tut-jogar', from: 'hot-reload+3', fixDur: b(2), side: T('Recarga ao vivo', 'Preview', ACC.love) },
  { kind: 'phone', cap: 'ap-motores', from: 'solar', fixDur: b(2), narr: 'r-5', lead: 0.2, side: T('Solar2D', 'Lua', ACC.solar) },
  { kind: 'phone', cap: 'ap-motores', from: 'mono+4', fixDur: b(2), side: T('MonoGame', 'C#', ACC.mono) },
  // breakdown: jogos
  ...jogos.slice(0, 6).map(([c, t, fw, acc]) => ({ kind: 'land', crop: 'auto', cap: c, from: INICIO[c] || 'inicio+4', fixDur: b(jogos.length > 3 ? 2 : 4), lower: { title: t, sub: fw, accent: acc }, lowerAt: 0.2 })),
  // finale
  { kind: 'phone', cap: 'tut-build', from: 'gera', fixDur: b(3), speed: 6, narr: 'r-6', lead: 0.2, side: T('Gere o APK', 'Build'), noBadge: true },
  { kind: 'cta', fixDur: b(5), title: 'Faça jogos onde você estiver', lines: ['GameIDE', 'Inscreva-se'], narr: 'r-7', lead: 0.6 },
];

export const shorts = [
  { kind: 'logo', fixDur: b(2), narr: 's-1', lead: 0.2, sub: 'Um jogo inteiro só no celular?' },
  { kind: 'phone', cap: 'ap-editor', from: 'digita', fixDur: b(3), speed: 1.2, narr: 's-2', lead: 0.1, top: { title: 'Código', sub: 'autocompletar + documentação' } },
  { kind: 'phone', cap: 'tut-pixel', from: 'desenho-broto+4', fixDur: b(2), speed: 3, narr: 's-3', lead: 0.1, top: { title: 'Pixel art' }, noBadge: true },
  { kind: 'phone', cap: 'ap-tilemap', from: 'pinta', fixDur: b(2), top: { title: 'Tilemap', sub: 'autotile' } },
  { kind: 'phone', cap: 'ap-particulas', from: 'presets', fixDur: b(2), top: { title: 'Partículas' }, noBadge: true },
  { kind: 'phone', cap: 'tut-jogar', from: 'joga+1', fixDur: b(3), narr: 's-4', lead: 0.1, top: { title: 'Roda na hora', sub: 'recarga ao vivo' } },
  { kind: 'phone', cap: 'tut-jogar', from: 'hot-reload+3', fixDur: b(2), top: { title: 'Mais estrelas!' } },
  ...jogos.slice(0, 3).map(([c, t, fw, acc]) => ({ kind: 'land', crop: 'auto', cap: c, from: INICIO[c] || 'inicio+4', fixDur: b(2), top: { title: t, sub: fw, accent: acc } })),
  { kind: 'phone', cap: 'ap-motores', from: 'solar', fixDur: b(2), narr: 's-5', lead: 0.1, top: { title: 'LÖVE · Solar2D · MonoGame' } },
  { kind: 'cta', fixDur: b(4), title: 'GameIDE', lines: ['Siga', 'Tutorial completo no canal'], narr: 's-6', lead: 0.3 },
];

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  const which = process.argv[2] || 'trailer';
  const ok = (l) => l.filter((s) => !s.cap || cap(s.cap));
  const rot = path.join(ROOT, 'roteiros', 'trailer.md');
  if (which === 'trailer') console.log(await build('trailer', ok(trailer), { roteiro: rot, music: MUSIC.trailer, musicVol: 0.55, sfx: SFX, burn: true, plan: { gap: 0 } }));
  else console.log(await build('shorts', ok(shorts), { fmt: '9x16', roteiro: rot, music: MUSIC.trailer, musicStart: 24.83, musicVol: 0.55, sfx: SFX, burn: true, plan: { gap: 0 } }));
}
