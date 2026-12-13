import { debug } from './debug';
import { preview } from './preview-controller';
import { project } from './project';
import { registry } from './registry';
import type { CommandContribution } from './types';

/** Built-in commands available from the command palette. */
export function registerCoreCommands(shell: { run(o?: { stopOnEntry?: boolean }): Promise<void> }): void {
  const cmds: CommandContribution[] = [
    { id: 'run.start', title: 'Executar jogo', category: 'Executar', keybinding: 'F5', run: () => shell.run() },
    { id: 'run.debug', title: 'Depurar (parar no início)', category: 'Executar', run: () => shell.run({ stopOnEntry: true }) },
    { id: 'run.stop', title: 'Parar jogo', category: 'Executar', keybinding: 'Shift-F5', run: () => preview.stop() },
    { id: 'run.restart', title: 'Reiniciar jogo', category: 'Executar', run: () => preview.restart() },
    { id: 'debug.continue', title: 'Continuar', category: 'Depurar', keybinding: 'F8', run: () => debug.continue() },
    { id: 'debug.stepOver', title: 'Passar por cima', category: 'Depurar', keybinding: 'F10', run: () => debug.step('over') },
    { id: 'debug.stepInto', title: 'Entrar na função', category: 'Depurar', keybinding: 'F11', run: () => debug.step('into') },
    { id: 'debug.stepOut', title: 'Sair da função', category: 'Depurar', keybinding: 'Shift-F11', run: () => debug.step('out') },
    { id: 'debug.clearBreakpoints', title: 'Remover todos os breakpoints', category: 'Depurar', run: () => debug.clearBreakpoints() },
    { id: 'project.close', title: 'Fechar projeto', category: 'Projeto', run: () => (window as any).gameide.showProjects() },
    { id: 'editor.save', title: 'Salvar tudo', category: 'Editor', keybinding: 'Mod-s', run: (ctx) => ctx.workbench.saveAll() },
    { id: 'docs.open', title: 'Abrir documentação', category: 'Ajuda', run: (ctx) => ctx.workbench.showPanel('docs') },
  ];
  for (const c of cmds) registry.addCommand(c);
  // global keyboard shortcuts (physical keyboards / desktop)
  addEventListener('keydown', (e) => {
    if (!project.isOpen) return;
    const k = (e.shiftKey ? 'Shift-' : '') + e.key;
    const map: Record<string, string> = { F5: 'run.start', 'Shift-F5': 'run.stop', F8: 'debug.continue', F10: 'debug.stepOver', F11: 'debug.stepInto', 'Shift-F11': 'debug.stepOut' };
    const id = map[k];
    if (id) { e.preventDefault(); void registry.commands.find((c) => c.id === id)?.run({} as any); }
  });
}
