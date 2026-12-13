import type { FrameworkExtension, PanelContribution } from '../core/types';
import { events } from '../core/events';
import { project } from '../core/project';
import type { Workbench } from '../core/workbench';
import { h, fill, icon } from './dom';
import { installed, frameworkRow, language, tagged } from './frameworks';
import { modal } from './sheets';
import { emptyState } from './empty';

const tourKey = 'gameide.tour';
export function firstVisit() { return !localStorage.getItem(tourKey); }

export function startTour(create: (fw: FrameworkExtension) => void) {
  const done = () => localStorage.setItem(tourKey, 'done');
  const {box, close} = modal({title:'Conheça o GameIDE', cancel:done});
  box.classList.add('guide');
  const exit = () => { done(); close(); };
  let framework: FrameworkExtension;
  function page(n: number) {
    const heading = ['Qual motor você quer usar?', 'Explore uma fase pronta', 'Teste ao seu ritmo', 'Seu projeto fica aqui'][n];
    const details = [
      'A escolha vale só para o próximo projeto. Você pode experimentar os outros depois.',
      'Comece com um template de ' + framework?.name + '. Abra o arquivo de entrada para editar o jogo em ' + (framework ? language(framework) : '') + '.',
      'Toque em Executar para jogar. Toque na margem do código para pausar em uma linha e examinar as variáveis.',
      'Os arquivos ficam neste dispositivo. Use o menu do projeto para exportar uma cópia em ZIP antes de limpar os dados do app.'
    ];
    const next = () => { if (n === 3) { exit(); create(framework); } else page(n+1); };
    fill(box, h('div',{class:'guide-top'},
      n > 0 && h('button',{class:'tb-btn',title:'Voltar',onclick:()=>page(n-1)},icon('back')),
      h('div',{class:'progress-bits', 'aria-label':'Etapa ' + (n+1) + ' de 4'}, ...[0,1,2,3].map(i=>h('i',{class:i<=n?'passed':''}))),
      h('button',{class:'btn ghost',onclick:exit},'Pular')),
      h('img',{class:'lesson-image',alt:'',src:'./brand/'+['valley.png','platformer.png','empty-debug.svg','empty-recover.svg'][n]}),
      h('h2',null,heading), h('p',null,details[n]),
      n === 0 ? installed().map(fw => frameworkRow(fw, () => { framework=fw; page(1); })) :
        tagged(h('button',{class:'btn primary big',onclick:next},n === 3 ? 'Escolher template' : 'Próximo',icon('right')),framework));
    box.scrollTop = 0;
  }
  page(0);
}

let stopLesson: (() => void) | undefined;
function lesson(w: Workbench, kind: 'code' | 'debug') {
  stopLesson?.();
  const root = project.root, path = w.activeEditor()?.path;
  if (!root || !path) return;
  w.showPanel('code');
  const callout = h('aside',{class:'coach','aria-live':'polite'});
  const comment = path.endsWith('.cs') ? '// Olá' : '-- Olá';
  const before = w.activeEditor()?.text() ?? '';
  let step = 0, focus: HTMLElement | null = null;
  const end = () => {
    focus?.classList.remove('coach-focus');
    subs.forEach(s=>s.dispose());
    callout.remove();
    stopLesson = undefined;
  };
  const advance = () => { step++; paint(); };
  const subs = [
    events.on('editor:changed', e => {
      if (kind === 'code' && step === 1 && e.path === path && e.text !== before && e.text.includes(comment)) advance();
    }),
    events.on('editor:saved', e => { if (kind === 'code' && step === 2 && e.path === path) advance(); }),
    events.on('debug:breakpoints', () => { if (kind === 'debug' && step === 0) advance(); }),
    events.on('preview:status', st => { if (kind === 'debug' && step === 1 && (st === 'running' || st === 'paused')) advance(); }),
    events.on('panel:shown', ({id}) => {
      if (kind === 'debug' && step === 2 && id === 'debug') advance();
      else if (id !== 'code' && !(kind === 'debug' && (id === 'preview' || id === 'debug'))) end();
    }),
    events.on('editor:active', ({path:p}) => { if (path !== p) end(); }),
    events.on('project:closed', end),
  ];
  stopLesson = end;
  const paint = () => {
    const text = kind === 'code' ? ['Toque no código para posicionar o cursor.', 'Em uma nova linha, digite ' + comment, 'Toque em Salvar ou aguarde o salvamento automático.','Seu comentário foi salvo. Use Desfazer se quiser removê-lo.'] :
      ['Toque à esquerda do número de uma linha executável para marcar um breakpoint.', 'Toque em Executar para iniciar o jogo.', 'Toque em Depurar para inspecionar a pilha e as variáveis.', 'No ponto de parada, use Por cima para avançar uma linha.'];
    const selectors = kind === 'code' ? ['.code-panel .cm-content','.code-panel .cm-content','.akey[title="Salvar"]'] :
      ['.cm-bp-gutter','.topbar .run','.bottom-nav .nav-btn:nth-child(5)'];
    focus?.classList.remove('coach-focus');
    focus = step < 3 ? document.querySelector<HTMLElement>(selectors[step]) : null;
    focus?.classList.add('coach-focus');
    if (kind === 'code' && step === 0) focus?.addEventListener('click', () => { if (callout.isConnected && step === 0) advance(); }, {once:true});
    if (step === 2 && kind === 'code') focus?.scrollIntoView({inline:'center',block:'nearest'});
    callout.dataset.step = String(step);
    fill(callout, h('div',null,h('b',null,step < 3 ? 'Passo ' + (step + 1) + ' de 3' : 'Lição concluída'), h('p',null,text[step])),
      step === 3 ? h('button',{class:'btn primary',onclick:end},'Concluir') : h('button',{class:'tb-btn',title:'Sair do tutorial',onclick:end},icon('close')));
  };
  document.querySelector('.code-panel')?.before(callout);
  paint();
}

let update = () => {};
export const tutorialsPanel: PanelContribution = {
  id:'tutorials', title:'Tutoriais', icon:'tutorial', location:'more', order:95,
  mount(el, ctx) {
    const w = ctx.workbench;
    const body = h('div',{class:'panel-scroll'});
    el.append(body);
    update = () => {
      const path = w.activeEditor()?.path;
      const ok = !!path && /\.(lua|cs)$/i.test(path);
      const start = async (kind: 'code' | 'debug') => {
        try {
          if (!ok) await w.openFile(ctx.project.manifest!.entry,{asText:true});
          if (!w.activeEditor()) throw Error('Abra um arquivo Lua ou C# para começar.');
          if (kind === 'debug' && ctx.preview.active) ctx.preview.stop();
          lesson(w,kind);
        } catch (e) { ctx.notify.error(String(e)); }
      };
      fill(body, emptyState('tutorial','Escreva no seu jogo', 'Pratique um comentário e veja como salvar em ' + (ok ? path : ctx.project.manifest?.entry) + '.', 'Começar no editor', () => void start('code')),
        h('section',null,h('h2',null,'Parar e investigar'),h('p',{class:'muted'},'Marque uma linha, inicie uma nova execução e confira a pilha no depurador.'),
        h('button',{class:'btn',onclick:()=>void start('debug')},icon('bug'),'Praticar depuração')),
        h('section',null,h('h2',null,'Cópia do projeto'),h('p',{class:'muted'},'Abra Todos os projetos e escolha Exportar .zip no menu do seu jogo. O arquivo pode ser importado em outro aparelho.')));
    };
    update();
  }, onShow:()=>update()
};
