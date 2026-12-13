import { project } from '../core/project';
import type { PanelContribution } from '../core/types';
import { fill, h } from '../ui/dom';

const LABELS: Record<string, string> = {
  'editor.fontSize': 'Tamanho da fonte', 'editor.tabSize': 'Tamanho do tab', 'editor.useTabs': 'Usar tabs', 'editor.wordWrap': 'Quebra de linha',
  'editor.lineNumbers': 'Números de linha', 'editor.formatOnSave': 'Formatar ao salvar', 'editor.autoSave': 'Salvar automaticamente',
  'editor.accessoryBar': 'Barra de teclas extra', 'preview.autoRestart': 'Reiniciar ao salvar (sem hot reload)', 'preview.hotReload': 'Hot reload',
  'preview.showMetrics': 'Mostrar métricas no preview', 'preview.virtualGamepad': 'Gamepad virtual', 'preview.scaleMode': 'Escala (fit/pixel/native)',
  'build.serverUrl': 'Servidor de build (URL)', 'git.authorName': 'Git: nome', 'git.authorEmail': 'Git: e-mail', 'git.corsProxy': 'Git: proxy CORS (web)',
};

/** Settings: IDE preferences + project manifest (resolution, orientation, package id). */
export const settingsPanel: PanelContribution = {
  id: 'settings', title: 'Configurações', icon: 'gear', location: 'more', order: 90,
  mount(el, ctx) {
    el.classList.add('settings-panel', 'scroll');
    const render = () => {
      const m = project.manifest;
      const field = (key: string) => {
        const v = ctx.settings.get(key);
        const input = typeof v === 'boolean'
          ? h('input', { type: 'checkbox', checked: v, onchange: (e: Event) => ctx.settings.set(key, (e.target as HTMLInputElement).checked) })
          : h('input', { class: 'input', type: typeof v === 'number' ? 'number' : 'text', value: String(v ?? ''), onchange: (e: Event) => { const t = (e.target as HTMLInputElement).value; ctx.settings.set(key, typeof v === 'number' ? Number(t) : t); } });
        return h('label', { class: 'set-row' }, h('span', null, LABELS[key] ?? key), input);
      };
      const groups = new Map<string, string[]>();
      for (const k of ctx.settings.keys()) { const g = k.split('.')[0]; groups.set(g, [...(groups.get(g) ?? []), k]); }
      fill(el, 
        m && h('section', { class: 'card' }, h('h3', null, 'Projeto'),
          h('label', { class: 'set-row' }, h('span', null, 'Nome'), h('input', { class: 'input', value: m.name, onchange: (e: Event) => void project.saveManifest({ name: (e.target as HTMLInputElement).value }) })),
          h('label', { class: 'set-row' }, h('span', null, 'Arquivo de entrada'), h('input', { class: 'input', value: m.entry, onchange: (e: Event) => void project.saveManifest({ entry: (e.target as HTMLInputElement).value }) })),
          h('label', { class: 'set-row' }, h('span', null, 'Resolução'), h('input', { class: 'input', value: `${m.resolution.width}x${m.resolution.height}`, onchange: (e: Event) => { const r = /(\d+)\D+(\d+)/.exec((e.target as HTMLInputElement).value); if (r) void project.saveManifest({ resolution: { width: +r[1], height: +r[2] } }); } })),
          h('label', { class: 'set-row' }, h('span', null, 'Orientação'), h('select', { class: 'input', onchange: (e: Event) => void project.saveManifest({ orientation: (e.target as HTMLSelectElement).value as any }) },
            h('option', { value: 'landscape', selected: m.orientation === 'landscape' }, 'Paisagem'), h('option', { value: 'portrait', selected: m.orientation === 'portrait' }, 'Retrato'))),
          h('label', { class: 'set-row' }, h('span', null, 'Package id'), h('input', { class: 'input', value: m.packageId ?? '', onchange: (e: Event) => void project.saveManifest({ packageId: (e.target as HTMLInputElement).value }) })),
          h('label', { class: 'set-row' }, h('span', null, 'Versão'), h('input', { class: 'input', value: m.version, onchange: (e: Event) => void project.saveManifest({ version: (e.target as HTMLInputElement).value }) }))),
        ...[...groups].map(([g, keys]) => h('section', { class: 'card' }, h('h3', null, g), ...keys.map(field))),
      );
    };
    render();
    const s = ctx.events.on('project:opened', render);
    return s;
  },
  onShow() {},
};
