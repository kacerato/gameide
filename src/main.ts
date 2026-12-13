import { inputMapPanel } from './panels/input-map';
import { remotePanel } from './panels/remote';
import { assistantPanel } from './panels/assistant';
import { tutorialsPanel } from './ui/learn';
import { initRecovery, recover } from './ui/recovery';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import '@fontsource/jetbrains-mono/400.css';
import './ui/styles.css';
import './ui/workbench.css';
import './ui/panels.css';
import { initTheme } from './ui/theme';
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
  initTheme();
  const viewport = window.visualViewport;
  if (viewport) {
    const fit = () => {
      if (viewport.scale !== 1) return;
      document.documentElement.style.setProperty('--viewport', viewport.height + 'px');
      document.documentElement.classList.toggle('compact-editor', viewport.width <= 700 && viewport.height <= 540);
    };
    viewport.addEventListener('resize', fit);
    fit();
  }
  const app = document.getElementById('app')!;
  const notify = createNotifier(document.body);
  setNotifier(notify);
  initRecovery(notify);
  events.on('editor:save-failed', e => notify.error('Não foi possível salvar. ' + String(e)));

  // core contributions (everything else comes from extensions)
  registerCoreLanguageServices();
  registry.addPanel(previewPanel);
  registry.addPanel(docsPanel);
  registry.addPanel(settingsPanel);
  registry.addPanel(extensionsPanel);
  registry.addPanel(tutorialsPanel);
  registry.addPanel(assistantPanel);
  registry.addPanel(remotePanel);
  registry.addPanel(inputMapPanel);
  preview.registerTransport(new WebTransport());

  const workspace = h('div', { class: 'workspace' });
  const shell = new Shell(workspace, notify);
  workbench.impl = shell;
  shell.mountExplorer();
  registerCoreCommands(shell);

  await loadAllExtensions();

  async function openEntry() {
    try { await shell.openFile(project.manifest!.entry); }
    catch { notify.warn('O arquivo de entrada não está disponível. Abra outro arquivo ou ajuste o projeto.'); }
    await recover(shell, notify);
  }
  /** idempotent: any way a project gets opened (home screen, command, extension) lands in the workspace */
  const enterWorkspace = () => {
    if (workspace.isConnected) return;
    screen.el.remove();
    app.append(workspace);
    shell.showPanel('code');
    void openEntry();
  };
  const screen = new ProjectsScreen(notify, enterWorkspace);

  const showProjects = async () => {
    preview.stop();
    try { await shell.saveAll(); } catch (e) { notify.error('Não foi possível salvar o projeto. ' + String(e)); return; }
    if (project.isOpen) { shell.closeAll(); project.close(); }
    workspace.remove();
    await screen.render();
    app.append(screen.el);
  };
  events.on('app:projects', () => void showProjects());
  events.on('project:opened', ({ manifest }: any) => {
    void warmDocs(manifest.framework);
    queueMicrotask(enterWorkspace);
  });
  (window as any).gameide = { shell, registry, project, preview, showProjects };

  const last = localStorage.getItem('gameide.lastProject');
  if (last) {
    try { await project.open(last); enterWorkspace(); return; }
    catch { localStorage.removeItem('gameide.lastProject'); /* projeto sumiu ou corrompeu: volta à lista */ }
  }
  await showProjects();
}

void main();
