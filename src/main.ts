import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import '@fontsource/jetbrains-mono/400.css';
import './ui/styles.css';
import { registerCoreCommands } from './core/commands';
import { setNotifier } from './core/context';
import { events } from './core/events';
import { loadAllExtensions } from './core/loader';
import { preview } from './core/preview-controller';
import { project } from './core/project';
import { registry } from './core/registry';
import { workbench } from './core/workbench';
import { registerCoreLanguageServices, warmDocs } from './editor/services';
import { docsPanel } from './panels/docs';
import { extensionsPanel } from './panels/extensions';
import { previewPanel } from './panels/preview';
import { settingsPanel } from './panels/settings';
import { WebTransport } from './preview/web-transport';
import { h } from './ui/dom';
import { createNotifier } from './ui/notify';
import { ProjectsScreen } from './ui/projects';
import { Shell } from './ui/shell';

async function main() {
  const app = document.getElementById('app')!;
  const notify = createNotifier(document.body);
  setNotifier(notify);

  // core contributions (everything else comes from extensions)
  registerCoreLanguageServices();
  registry.addPanel(previewPanel);
  registry.addPanel(docsPanel);
  registry.addPanel(settingsPanel);
  registry.addPanel(extensionsPanel);
  preview.registerTransport(new WebTransport());

  const workspace = h('div', { class: 'workspace' });
  const shell = new Shell(workspace, notify);
  workbench.impl = shell;
  shell.mountExplorer();
  registerCoreCommands(shell);

  await loadAllExtensions();

  const screen = new ProjectsScreen(notify, () => {
    screen.el.remove();
    app.append(workspace);
    shell.closeAll();
    shell.showPanel('code');
    void shell.openFile(project.manifest!.entry);
  });

  const showProjects = async () => {
    preview.stop();
    await shell.saveAll().catch(() => {});
    if (project.isOpen) project.close();
    workspace.remove();
    await screen.render();
    app.append(screen.el);
  };
  events.on('app:projects', () => void showProjects());
  events.on('project:opened', ({ manifest }: any) => {
    void warmDocs(manifest.framework);
    // the open project's framework colors the chrome (run button, active tab, focus)
    const color = registry.frameworks.get(manifest.framework)?.color;
    if (color) document.documentElement.style.setProperty('--fw', color); else document.documentElement.style.removeProperty('--fw');
  });
  events.on('project:closed', () => document.documentElement.style.removeProperty('--fw'));
  (window as any).gameide = { shell, registry, project, preview, showProjects };

  const last = localStorage.getItem('gameide.lastProject');
  if (last) {
    try { await project.open(last); screen.el.remove(); app.append(workspace); shell.showPanel('code'); void shell.openFile(project.manifest!.entry); return; }
    catch { localStorage.removeItem('gameide.lastProject'); /* projeto sumiu ou corrompeu: volta à lista */ }
  }
  await showProjects();
}

void main();
