// EDL da apresentação longa (8–12 min): cada ferramenta da IDE, os 3 motores e os jogos.
import path from 'node:path';
import fs from 'node:fs';
import { build } from '../edit.mjs';
import { SFX, MUSIC, ROOT, ACC } from './comum.mjs';

const B = ACC.brand;
const cap = (c) => fs.existsSync(path.join(ROOT, 'capturas', c, 'capture.json'));
const card = (title, sub, narr, chapter = title, accent = B) => ({ kind: 'card', title, sub, narr, chapter, accent, dur: 2.4 });
const side = (title, bullets, kicker, accent = B) => ({ kicker, title, bullets, accent });

const jogos = [
  { id: 'vale', cap: 'jogo-vale', narr: 'a-jogo-vale', title: 'Vale do Orvalho', sub: 'LÖVE · fazenda', acc: ACC.love },
  { id: 'ecos', cap: 'jogo-ecos', narr: 'a-jogo-ecos', title: 'Ecos de Sumirê', sub: 'Solar2D · RPG de ação', acc: ACC.solar },
  { id: 'coroa', cap: 'jogo-coroa', narr: 'a-jogo-coroa', title: 'Coroa de Ferrugem', sub: 'MonoGame · plataforma', acc: ACC.mono },
  { id: 'faroleiro', cap: 'jogo-faroleiro', narr: 'a-jogo-faroleiro', title: 'Faroleiro', sub: 'LÖVE · quebra-cabeça', acc: ACC.love },
  { id: 'correio', cap: 'jogo-correio', narr: 'a-jogo-correio', title: 'Correio de Balão', sub: 'Solar2D · arcade', acc: ACC.solar },
  { id: 'moinho', cap: 'jogo-moinho', narr: 'a-jogo-moinho', title: 'Guardiões do Moinho', sub: 'MonoGame · defesa de torres', acc: ACC.mono },
].filter((j) => cap(j.cap));

export const edl = [
  { kind: 'logo', dur: 3.4, sub: 'Um estúdio de jogos 2D no seu celular', chapter: 'Abertura' },
  { kind: 'phone', cap: 'ap-preview', from: 'joga', to: 'resolucao', narr: 'a-abre', layout: 'center' },
  { kind: 'phone', cap: 'ap-inicio', from: 'home', to: 'novo', narr: 'a-intro', side: side('GameIDE', ['LÖVE e Solar2D, em Lua', 'MonoGame, em C#', 'Feita para o toque'], 'O que é') },

  card('Início e projetos', 'Guia, modelos e motores', null),
  { kind: 'phone', cap: 'ap-inicio', from: 0, to: 'home+1', narr: 'a-inicio', side: side('Tela inicial', ['Seus projetos', 'Modelos prontos', 'Os três motores'], 'Início') },
  { kind: 'phone', cap: 'ap-inicio', from: 'novo', narr: 'a-novo', side: side('Novo projeto', ['Motor → modelo → configuração', 'Plataforma, top-down, física, shader'], 'Início') },

  card('Editor de código', 'Feito para o polegar', null),
  { kind: 'phone', cap: 'ap-editor', from: 0, to: 'digita', narr: 'a-editor-1', side: side('Editor de código', ['Abas grandes', 'Fileira de símbolos', 'Fileira de ações'], 'Editor') },
  { kind: 'phone', cap: 'ap-editor', from: 'digita', to: 'documentacao', narr: 'a-editor-2', zooms: [{ at: 1.5, dur: 5, rect: [0, 560, 412, 200], label: 'Autocompletar' }] },
  { kind: 'phone', cap: 'ap-editor', from: 'documentacao', to: 'diagnostico', narr: 'a-editor-3', zooms: [{ at: 1.0, dur: 5, rect: [0, 400, 412, 260], label: 'Documentação' }] },
  { kind: 'phone', cap: 'ap-editor', from: 'diagnostico', to: 'renomear', narr: 'a-editor-4', side: side('Diagnósticos', ['Erro sublinhado na hora', 'Painel Problemas'], 'Editor') },
  { kind: 'phone', cap: 'ap-editor', from: 'renomear', narr: 'a-editor-5', side: side('Renomear e refatorar', ['Troca o nome com segurança', 'Extrair função e mais'], 'Editor') },

  card('Arquivos', 'Explorador em gaveta', null),
  { kind: 'phone', cap: 'ap-explorador', narr: 'a-explorador', side: side('Explorador', ['Toque abre', 'Segure para ações', 'Importe do aparelho'], 'Arquivos') },

  card('Preview do jogo', 'Rode e teste na hora', null),
  { kind: 'phone', cap: 'ap-preview', from: 0, to: 'resolucao', narr: 'a-preview-1', side: side('Executar', ['O jogo roda dentro da IDE', 'Com o motor do projeto'], 'Preview') },
  { kind: 'phone', cap: 'ap-preview', from: 'resolucao', to: 'metricas', narr: 'a-preview-2', side: side('Teste em qualquer tela', ['Resoluções de aparelhos', 'Girar e tela cheia', 'Gamepad virtual'], 'Preview') },
  { kind: 'phone', cap: 'ap-preview', from: 'metricas', narr: 'a-preview-3', side: side('Métricas e recarga ao vivo', ['FPS e memória', 'Mudanças sem reiniciar'], 'Preview') },

  card('Editor de cena', 'Monte fases visualmente', null),
  { kind: 'phone', cap: 'ap-cena', narr: 'a-cena', side: side('Editor de cena', ['Alças para o dedo', 'Inspetor de propriedades', 'Código gerado para o motor'], 'Cena', ACC.mono) },

  card('Pixel art', 'Desenhe seus sprites', null),
  { kind: 'phone', cap: 'ap-pixel', narr: 'a-pixel', side: side('Pixel art', ['Lápis, balde e formas', 'Simetria', 'Camadas e quadros'], 'Arte') },

  card('Atlas e animação', 'Folhas de sprites e clipes', null),
  { kind: 'phone', cap: 'ap-atlas', narr: 'a-atlas', side: side('Atlas e animação', ['Fatiar ou empacotar', 'Clipes com FPS e repetição'], 'Arte', ACC.solar) },

  card('Tilemap', 'Fases com autotile', null),
  { kind: 'phone', cap: 'ap-tilemap', narr: 'a-tilemap', side: side('Tilemap com autotile', ['Pinte o terreno', 'Bordas automáticas', 'Camadas, colisão e objetos'], 'Fases', ACC.solar) },

  card('Partículas', 'Fogo, chuva e faíscas', null),
  { kind: 'phone', cap: 'ap-particulas', narr: 'a-particulas', side: side('Partículas', ['Predefinições', 'Arraste o emissor', 'Cores e tamanho ao longo da vida'], 'Efeitos') },

  card('Fontes', 'Bitmap fonts', null),
  { kind: 'phone', cap: 'ap-fontes', narr: 'a-fontes', side: side('Fontes', ['Prévia em vários tamanhos', 'Gera .fnt + PNG'], 'Texto') },

  card('Áudio', 'Gerador de efeitos', null),
  { kind: 'phone', cap: 'ap-audio', narr: 'a-audio', side: side('Efeitos sonoros', ['Pulo, moeda, explosão, laser', 'Onda, envelope e tom', 'Exporta WAV'], 'Som') },

  card('Shaders', 'Código e prévia ao vivo', null),
  { kind: 'phone', cap: 'ap-shaders', narr: 'a-shaders', side: side('Shaders', ['GLSL com prévia', 'Uniforms como controles'], 'Efeitos') },

  card('Depurador', 'Breakpoints de verdade', null),
  { kind: 'phone', cap: 'ap-depurador', narr: 'a-depurador', fit: true, maxSpeed: 1.5, side: side('Depurador', ['Toque na margem', 'Variáveis e pilha', 'Passo a passo'], 'Depurar') },

  card('Profiler e Problemas', 'Desempenho e erros', null),
  { kind: 'phone', cap: 'ap-profiler', narr: 'a-profiler', fit: true, maxSpeed: 2, side: side('Profiler', ['Grava o desempenho', 'Tempo de cada quadro'], 'Depurar') },

  card('Git', 'Histórico do projeto', null),
  { kind: 'phone', cap: 'ap-git', narr: 'a-git', side: side('Git embutido', ['Mudanças e diferenças', 'Commits e sincronização'], 'Versões') },

  card('Comunidade e extensões', 'Bibliotecas, modelos e ferramentas', null),
  { kind: 'phone', cap: 'ap-comunidade', narr: 'a-comunidade', side: side('Comunidade', ['Instale com um toque', 'Tudo é extensão'], 'Extensões') },

  card('Build', 'APK, .love, zip e mais', null),
  { kind: 'phone', cap: 'ap-build', narr: 'a-build', side: side('Build', ['APK e AAB', '.love e zip', 'Verificação antes de empacotar'], 'Publicar') },

  card('Motores nativos', 'O jogo como o jogador vai ver', null),
  ...(cap('ap-nativo') ? [{ kind: 'land', cap: 'ap-nativo', narr: 'a-nativo' }] : [{ kind: 'still', image: path.join(ROOT, '..', '..', 'games', 'vale-do-orvalho', 'docs', 'android', '12-jogo-hud.png'), narr: 'a-nativo', rect: [120, 120, 1680, 780] }]),

  card('Do seu jeito', 'Temas e preferências', null),
  { kind: 'phone', cap: 'ap-temas', narr: 'a-temas', side: side('Temas', ['Escuro ou claro', 'Fonte e quebra de linha'], 'Preferências') },

  card('Três motores', 'LÖVE, Solar2D e MonoGame', null),
  { kind: 'phone', cap: 'ap-motores', narr: 'a-motores', side: side('Três motores, uma IDE', ['LÖVE · Lua', 'Solar2D · Lua', 'MonoGame · C#'], 'Motores') },

  card('Feito com a GameIDE', 'Seis jogos de verdade', 'a-jogos', 'Jogos feitos com a GameIDE'),
  ...jogos.map((j) => ({ kind: 'land', crop: 'auto', cap: j.cap, from: ({ 'jogo-coroa': 'inicio+10', 'jogo-faroleiro': 'momento-1', 'jogo-moinho': 'momento', 'jogo-correio': 'momento' })[j.cap] || 'inicio+2', narr: j.narr, minDur: 6.5, lower: { title: j.title, sub: j.sub, accent: j.acc } })),

  { kind: 'cta', dur: 10, title: 'Crie o seu primeiro jogo hoje', lines: ['Inscreva-se', 'Assista ao tutorial'], narr: 'a-fim', chapter: 'Encerramento' },
];

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  const missing = [...new Set(edl.filter((s) => s.cap && !cap(s.cap)).map((s) => s.cap))];
  if (missing.length) console.log('faltam capturas:', missing.join(', '));
  const ok = edl.filter((s) => !s.cap || cap(s.cap));
  const meta = await build('apresentacao', ok, { roteiro: path.join(ROOT, 'roteiros', 'apresentacao.md'), music: MUSIC.longa, musicVol: 0.3, sfx: SFX, burn: true });
  console.log(JSON.stringify({ dur: meta.duration, chapters: meta.chapters.length }, null, 1));
}
