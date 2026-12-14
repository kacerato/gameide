// EDL do tutorial "Criando um jogo do zero na GameIDE" (Chuva de Estrelas).
import path from 'node:path';
import { build } from '../edit.mjs';
import { SFX, MUSIC, ROOT, ACC } from './comum.mjs';

const L = ACC.love;
const step = (n, title, sub, narr) => ({ kind: 'card', title, sub, num: `Parte ${n}`, narr, accent: L, chapter: `${n}. ${title}`, dur: 2.6 });

export const edl = [
  { kind: 'logo', dur: 3.2, sub: 'Criando um jogo do zero', chapter: 'Abertura' },
  // gancho: o jogo pronto
  { kind: 'phone', cap: 'tut-som', from: 'testa+1.5', narr: 't-abre', layout: 'center', speed: 1, maxSpeed: 1 },
  { kind: 'phone', cap: 'tut-particulas', from: 'testa+2', narr: 't-ideia', side: { kicker: 'O jogo', title: 'Chuva de Estrelas', bullets: ['Arraste o dedo para mover o Broto', 'Cada estrela vale um ponto', 'LÖVE, em Lua, no celular'], accent: L } },

  step(1, 'Criando o projeto', 'Motor, modelo e configuração', 't-cap1'),
  { kind: 'phone', cap: 'tut-novo', from: 0, to: 'proximo+0.6', narr: 't-novo-1', side: { kicker: 'Parte 1', title: 'Escolha o motor', bullets: ['LÖVE, Solar2D ou MonoGame', 'Vale só para o próximo projeto'], accent: L } },
  { kind: 'phone', cap: 'tut-novo', from: 'proximo+0.6', to: 'template-vazio+1.2', narr: 't-novo-2', side: { kicker: 'Parte 1', title: 'Modelo vazio', bullets: ['main.lua e conf.lua', 'Só o essencial'], accent: L } },
  { kind: 'phone', cap: 'tut-novo', from: 'template-vazio+1.2', narr: 't-novo-3', zooms: [{ at: 3.2, dur: 4.2, rect: [12, 560, 388, 230], label: 'Retrato · 360 × 640', accent: L }] },

  step(2, 'Desenhando os sprites', 'Pixel art 16 × 16', 't-cap2'),
  { kind: 'phone', cap: 'tut-pixel', from: 0, to: 'desenho-broto+1', narr: 't-pixel-1', side: { kicker: 'Parte 2', title: 'Novo pixel art', bullets: ['Assets → Novo', '16 × 16 pixels'], accent: L } },
  { kind: 'phone', cap: 'tut-pixel', from: 'desenho-broto+1', to: 'broto-pronto', narr: 't-pixel-2', fit: true, maxSpeed: 2.2, side: { kicker: 'Parte 2', title: 'Pintando o Broto', bullets: ['Toque na paleta para trocar de cor', 'Arraste para pintar'], accent: L }, badge: 'acelerado' },
  { kind: 'phone', cap: 'tut-pixel', from: 'broto-pronto', to: 'estrela', narr: 't-pixel-3', side: { kicker: 'Parte 2', title: 'Exportar PNG', bullets: ['Mais ações → Exportar PNG', 'assets/broto.png'], accent: L } },
  { kind: 'phone', cap: 'tut-pixel', from: 'estrela', to: 'estrela-pronta', narr: 't-pixel-4', fit: true, maxSpeed: 2.2, side: { kicker: 'Parte 2', title: 'A estrela', bullets: ['Amarelo, laranja e um brilho', 'Mesmo caminho do Broto'], accent: L } },
  { kind: 'phone', cap: 'tut-pixel', from: 'estrela-pronta', narr: 't-pixel-5' },

  step(3, 'Escrevendo o código', 'Lua, com autocompletar', 't-cap3'),
  { kind: 'phone', cap: 'tut-codigo', from: 0, to: 'digita-base', narr: 't-cod-1' },
  { kind: 'phone', cap: 'tut-codigo', from: 'digita-base', to: 'autocompletar+1.6', narr: 't-cod-2', fit: true, maxSpeed: 1.4, zooms: [{ at: 5.5, dur: 4.5, rect: [0, 330, 412, 280], label: 'Autocompletar', accent: L }] },
  { kind: 'phone', cap: 'tut-codigo', from: 'autocompletar+1.6', to: 'documentacao', narr: 't-cod-3', fit: true, maxSpeed: 1.4, side: { kicker: 'Parte 3', title: 'love.load, update e draw', bullets: ['Carrega as imagens', 'Segue o dedo', 'Desenha o Broto'], accent: L } },
  { kind: 'phone', cap: 'tut-codigo', from: 'documentacao', narr: 't-cod-4', zooms: [{ at: 1.2, dur: 4.5, rect: [0, 250, 412, 300], label: 'Documentação', accent: L }] },

  step(4, 'Jogando e ajustando', 'Executar e recarga ao vivo', 't-cap4'),
  { kind: 'phone', cap: 'tut-jogar', from: 0, to: 'volta-codigo', narr: 't-jogo-1' },
  { kind: 'phone', cap: 'tut-jogar', from: 'volta-codigo', to: 'draw', narr: 't-jogo-2', fit: true, maxSpeed: 2 },
  { kind: 'phone', cap: 'tut-jogar', from: 'draw', to: 'joga', narr: 't-jogo-3', fit: true, maxSpeed: 2.5 },
  { kind: 'phone', cap: 'tut-jogar', from: 'joga', to: 'hot-reload', narr: 't-jogo-4', side: { kicker: 'Parte 4', title: 'Funcionou!', bullets: ['Estrelas caindo', 'Placar subindo'], accent: L } },
  { kind: 'phone', cap: 'tut-jogar', from: 'hot-reload', narr: 't-jogo-5', side: { kicker: 'Parte 4', title: 'Recarga ao vivo', bullets: ['0.7 → 0.3', 'Sem reiniciar o jogo'], accent: L } },

  step(5, 'Partículas', 'Um brilho para cada estrela', 't-cap5'),
  { kind: 'phone', cap: 'tut-particulas', from: 0, to: 'taxa', narr: 't-part-1' },
  { kind: 'phone', cap: 'tut-particulas', from: 'taxa', to: 'exporta', narr: 't-part-2', side: { kicker: 'Parte 5', title: 'Editor de partículas', bullets: ['Predefinição Faíscas', 'Taxa 0: só solta quando pedimos'], accent: L } },
  { kind: 'phone', cap: 'tut-particulas', from: 'exporta', to: 'testa', narr: 't-part-3', fit: true, maxSpeed: 3 },
  { kind: 'phone', cap: 'tut-particulas', from: 'testa', narr: 't-part-4' },

  step(6, 'Som', 'Gerador de efeitos', 't-cap6'),
  { kind: 'phone', cap: 'tut-som', from: 0, to: 'exporta', narr: 't-som-1' },
  { kind: 'phone', cap: 'tut-som', from: 'exporta', to: 'testa+3', narr: 't-som-2', fit: true, maxSpeed: 3 },

  step(7, 'Fonte do placar', 'Bitmap font', 't-cap7'),
  { kind: 'phone', cap: 'tut-fonte', from: 0, to: 'gera', narr: 't-fonte-1', fit: true, maxSpeed: 1.6, side: { kicker: 'Parte 7', title: 'Importar fonte', bullets: ['Prévia em vários tamanhos', 'Texto de exemplo livre'], accent: L } },
  { kind: 'phone', cap: 'tut-fonte', from: 'gera', narr: 't-fonte-2', fit: true, maxSpeed: 1.6, side: { kicker: 'Parte 7', title: 'Fonte bitmap', bullets: ['Gera .fnt + PNG', 'Nítida em qualquer tela'], accent: L } },

  step(8, 'Depurando', 'Breakpoint e variáveis', 't-cap8'),
  { kind: 'phone', cap: 'tut-depurar', from: 0, to: 'roda', narr: 't-dep-1', zooms: [{ at: 1.5, dur: 4, rect: [0, 300, 230, 200], label: 'Breakpoint', accent: L }] },
  { kind: 'phone', cap: 'tut-depurar', from: 'roda', to: 'continua', narr: 't-dep-2', fit: true, maxSpeed: 2 },
  { kind: 'phone', cap: 'tut-depurar', from: 'continua', narr: 't-dep-3' },

  step(9, 'Gerando o APK', 'Build para Android', 't-cap9'),
  { kind: 'phone', cap: 'tut-build', from: 0, to: 'servidor', narr: 't-build-1', side: { kicker: 'Parte 9', title: 'Build', bullets: ['.love, web, APK, AAB', 'Executáveis para computador'], accent: L } },
  { kind: 'phone', cap: 'tut-build', from: 'servidor', to: 'gera+2', narr: 't-build-2', fit: true, maxSpeed: 1.8, side: { kicker: 'Parte 9', title: 'Servidor de build', bullets: ['love-android 11.5', 'Assinatura automática'], accent: L } },
  { kind: 'phone', cap: 'tut-build', from: 'gera+2', narr: 't-build-3', fit: true, maxSpeed: 12, zooms: [{ at: -6, dur: 5.5, rect: [0, 120, 412, 330], label: 'APK pronto', accent: L }] },

  { kind: 'cta', dur: 9, title: 'Agora é a sua vez!', lines: ['Inscreva-se', 'Veja a apresentação completa'], narr: 't-fim', chapter: 'Encerramento' },
];

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  const only = process.argv.includes('--previa') ? edl.map((_, i) => i).filter((i) => i < 8) : null;
  const meta = await build('tutorial', edl, { roteiro: path.join(ROOT, 'roteiros', 'tutorial.md'), music: MUSIC.tutorial, musicVol: 0.3, sfx: SFX, burn: true, preview: only, outDir: only ? path.join(ROOT, 'build', 'previas') : undefined });
  console.log(JSON.stringify({ dur: meta.duration, chapters: meta.chapters }, null, 1));
}
