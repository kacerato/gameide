import type { CommandContribution, Disposable, ExtensionContext, ToolExtension } from '../../core/types';
import { debugPanelApi, createDebugPanel } from './debug-panel';
import { createProblemsPanel, ProblemsStore } from './problems';
import { createProfilerPanel, ProfilerStore } from './profiler';
import { evalOrThrow } from './util';
import { registerPixelIcon } from '../../ui/pixel-icons';
import './debugger.css';

registerPixelIcon('up', [
  '............', '............', '............', '.....##.....', '....####....', '...##..##...',
  '..##....##..', '.##......##.', '.#........#.', '............', '............', '............']);
registerPixelIcon('rec', [
  '............', '............', '....####....', '...######...', '..########..', '..########..',
  '..########..', '..########..', '...######...', '....####....', '............', '............']);

/**
 * Debugger tool: "Depurar" (controls, call stack, variables, watches,
 * breakpoints, console + REPL), "Problemas" (diagnostics + runtime errors)
 * and "Profiler" (live charts, function timings, recorded sessions).
 */
const ext: ToolExtension = {
  kind: 'tool',
  id: 'debugger',
  name: 'Depurador e Profiler',
  version: '1.0.0',
  description: 'Depuração passo a passo, variáveis, watches, console com REPL, lista de problemas e profiler em tempo real.',
  icon: 'bug',
  activate(ctx: ExtensionContext): Disposable {
    const problems = new ProblemsStore(ctx);
    const profiler = new ProfilerStore(ctx);
    const subs: Disposable[] = [
      problems, profiler,
      ctx.registerPanel(createDebugPanel()),
      ctx.registerPanel(createProblemsPanel(problems)),
      ctx.registerPanel(createProfilerPanel(profiler)),
    ];

    const open = (id: string) => ctx.workbench.showPanel(id);
    const cmds: CommandContribution[] = [
      { id: 'debug.show', title: 'Abrir depurador', category: 'Depurar', keybinding: 'Mod-Shift-d', run: () => { open('debug'); debugPanelApi.showView('state'); } },
      { id: 'debug.pause', title: 'Pausar', category: 'Depurar', keybinding: 'F6', run: () => ctx.debug.pause() },
      { id: 'debug.showConsole', title: 'Abrir console', category: 'Depurar', keybinding: 'Mod-Shift-y', run: () => { open('debug'); debugPanelApi.showView('console'); } },
      { id: 'debug.repl', title: 'REPL do jogo', category: 'Depurar', run: () => { open('debug'); debugPanelApi.focusRepl(); } },
      { id: 'debug.clearConsole', title: 'Limpar console', category: 'Depurar', run: () => ctx.debug.clearLogs() },
      { id: 'debug.showBreakpoints', title: 'Listar breakpoints', category: 'Depurar', run: () => { open('debug'); debugPanelApi.showView('bps'); } },
      {
        id: 'debug.toggleAllBreakpoints', title: 'Ativar/desativar todos os breakpoints', category: 'Depurar', run: () => {
          const all = ctx.debug.allBreakpoints();
          const on = !all.every((b) => b.enabled);
          for (const b of all) ctx.debug.updateBreakpoint(b.file, b.line, { enabled: on });
          ctx.notify.info(on ? 'Breakpoints ativados' : 'Breakpoints desativados');
        },
      },
      { id: 'debug.addWatch', title: 'Observar expressão…', category: 'Depurar', run: () => { open('debug'); void debugPanelApi.addWatchPrompt(); } },
      {
        id: 'debug.evaluateSelection', title: 'Avaliar seleção', category: 'Depurar', keybinding: 'Mod-Shift-e', run: async () => {
          const ed = ctx.workbench.activeEditor();
          const expr = ed?.selection().text.trim();
          if (!expr) { ctx.notify.warn('Selecione uma expressão no editor.'); return; }
          if (!ctx.preview.active) { ctx.notify.warn('Execute o jogo para avaliar expressões.'); return; }
          const s = ctx.debug.state;
          try {
            const v = await evalOrThrow(ctx.debug.evaluate(expr, s.status === 'paused' ? s.stack[s.selectedFrame]?.id : undefined));
            ctx.notify.info(`${expr} = ${v.value}${v.type ? ` (${v.type})` : ''}`, { label: 'Observar', run: () => { ctx.debug.addWatch(expr); } });
          } catch (e: any) { ctx.notify.error(`${expr}: ${e?.message ?? e}`); }
        },
      },
      { id: 'problems.show', title: 'Mostrar problemas', category: 'Problemas', keybinding: 'Mod-Shift-m', run: () => open('problems') },
      { id: 'problems.scan', title: 'Analisar todos os arquivos do projeto', category: 'Problemas', run: () => { open('problems'); return problems.scanProject(); } },
      { id: 'profiler.show', title: 'Abrir profiler', category: 'Profiler', run: () => open('profiler') },
      { id: 'profiler.record', title: 'Gravar/parar sessão de perfil', category: 'Profiler', keybinding: 'Mod-Alt-r', run: () => profiler.toggle() },
      { id: 'profiler.export', title: 'Exportar perfil (JSON)', category: 'Profiler', run: () => profiler.export() },
    ];
    for (const c of cmds) subs.push(ctx.registerCommand(c));

    // shortcuts for physical keyboards (the core only maps its own keys)
    const onKey = (e: KeyboardEvent) => {
      if (!ctx.project.isOpen || e.defaultPrevented) return;
      for (const c of cmds) if (c.keybinding && matches(c.keybinding, e)) {
        e.preventDefault();
        void Promise.resolve(c.run(ctx)).catch((err) => ctx.notify.error(String(err?.message ?? err)));
        return;
      }
    };
    addEventListener('keydown', onKey);
    subs.push({ dispose: () => removeEventListener('keydown', onKey) });

    // local test harness (dev server only, never part of a build):
    //   localStorage.setItem('gameide.debugSim', '1') or run gameideDebugSim() in the console
    if (import.meta.env.DEV) {
      const load = () => import('./dev/fake-runtime');
      (window as any).gameideDebugSim = () => load().then((m) => m.createSimProject(ctx));
      if (localStorage.getItem('gameide.debugSim') === '1') void load().then((m) => subs.push(m.installSim(ctx)));
    }

    return { dispose: () => { for (const s of subs.splice(0)) try { s.dispose(); } catch (e) { console.error(e); } } };
  },
};

function matches(binding: string, e: KeyboardEvent): boolean {
  const parts = binding.split('-');
  const key = parts.pop()!.toLowerCase();
  const mods = new Set(parts.map((p) => p.toLowerCase()));
  const mod = e.ctrlKey || e.metaKey;
  if (mods.has('mod') !== mod) return false;
  if (mods.has('shift') !== e.shiftKey) return false;
  if (mods.has('alt') !== e.altKey) return false;
  return e.key.toLowerCase() === key;
}

export default ext;
