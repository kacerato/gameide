import { settings } from '../core/settings';
import { project } from '../core/project';
import type { PanelContribution } from '../core/types';
import { fill, h } from '../ui/dom';

const LABELS: Record<string, string> = {
  'ui.split': 'Dividir a tela a partir de 820 px', 'ui.haptics': 'Vibração ao tocar', 'ui.theme': 'Tema', 'editor.ligatures': 'Ligaduras de código', 'editor.minimapOutline': 'Estrutura do arquivo',
  'preview.transport': 'Runtime', 'git.cloneDepth': 'Profundidade do clone',
  'editor.fontSize': 'Tamanho da fonte', 'editor.tabSize': 'Tamanho do tab', 'editor.useTabs': 'Usar tabs', 'editor.wordWrap': 'Quebra de linha',
  'editor.lineNumbers': 'Números de linha', 'editor.formatOnSave': 'Formatar ao salvar', 'editor.autoSave': 'Salvar automaticamente',
  'editor.accessoryBar': 'Barra de teclas extra', 'preview.autoRestart': 'Reiniciar ao salvar (sem hot reload)', 'preview.hotReload': 'Hot reload',
  'preview.showMetrics': 'Mostrar métricas no preview', 'preview.virtualGamepad': 'Gamepad virtual', 'preview.scaleMode': 'Escala (fit/pixel/native)',
  'build.serverUrl': 'Servidor de build (URL)', 'git.authorName': 'Git: nome', 'git.authorEmail': 'Git: e-mail', 'git.corsProxy': 'Git: proxy CORS (web)',
};

const sectionNames: Record<string,string> = {ui:'Aparência',editor:'Editor',preview:'Preview',build:'Build',git:'Git',native:'Motor nativo'};
const options: Record<string, Record<string,string>> = {
  'ui.theme': { dark:'Escuro',light:'Claro' },
  'preview.scaleMode': {fit:'Ajustar',pixel:'Pixel perfeito',native:'1:1'}
};
export function preferenceGroups(filter?: string[]) {
  const keys = settings.keys().filter(k => !k.startsWith('assistant.') && !k.startsWith('device.'));
  const groups = filter ?? [...new Set(['ui','editor','preview',...keys.map(k=>k.split('.')[0])])];
  function field(key:string) {
    const value = settings.get(key);
    const input = options[key]
      ? h('select', {class:'input'}, ...Object.entries(options[key]).map(([v,name])=>h('option',{selected:v===value,value:v},name)))
      : typeof value === 'boolean' ? h('input',{type:'checkbox',role:'switch', checked:value})
      : h('input',{class:'input',type:typeof value === 'number'?'number':'text',value:String(value ?? '')});
    input.dataset.setting = key;
    input.onchange = () => {
      if (key === 'editor.fontSize' || key === 'editor.tabSize') {
        const [min,max] = key === 'editor.fontSize' ? [10,36] : [1,16];
        input.value = String(Math.min(max,Math.max(min,Math.round(+input.value))));
      }
      settings.set(key, typeof value === 'boolean' ? (input as HTMLInputElement).checked : typeof value === 'number' ? +input.value : input.value);
    };
    return h('label',{class:'set-row'},h('span',null,LABELS[key] ?? key),input);
  }
  return groups.map(g => h('section',{class:'card preferences'},h('h3',null,sectionNames[g] ?? g),
    ...keys.filter(k=>k.startsWith(g+'.')).map(field)));
}

/** Settings: IDE preferences + project manifest (resolution, orientation, package id). */
export const settingsPanel: PanelContribution = {
  id: 'settings', title: 'Configurações', icon: 'gear', location: 'more', order: 90,
  mount(el, ctx) {
    el.classList.add('settings-panel', 'scroll');
    const render = () => {
      const m = project.manifest;
      fill(el, 
        m && h('section', { class: 'card' }, h('h3', null, 'Projeto'),
          h('label', { class: 'set-row' }, h('span', null, 'Nome'), h('input', { class: 'input', value: m.name, onchange: (e: Event) => void project.saveManifest({ name: (e.target as HTMLInputElement).value }) })),
          h('label', { class: 'set-row' }, h('span', null, 'Arquivo de entrada'), h('input', { class: 'input', value: m.entry, onchange: (e: Event) => void project.saveManifest({ entry: (e.target as HTMLInputElement).value }) })),
          h('label', { class: 'set-row' }, h('span', null, 'Resolução'), h('input', { class: 'input', value: `${m.resolution.width}x${m.resolution.height}`, onchange: (e: Event) => { const r = /(\d+)\D+(\d+)/.exec((e.target as HTMLInputElement).value); if (r) void project.saveManifest({ resolution: { width: +r[1], height: +r[2] } }); } })),
          h('label', { class: 'set-row' }, h('span', null, 'Orientação'), h('select', { class: 'input', onchange: (e: Event) => void project.saveManifest({ orientation: (e.target as HTMLSelectElement).value as any }) },
            h('option', { value: 'landscape', selected: m.orientation === 'landscape' }, 'Paisagem'), h('option', { value: 'portrait', selected: m.orientation === 'portrait' }, 'Retrato'))),
          h('label', { class: 'set-row' }, h('span', null, 'Package id'), h('input', { class: 'input', value: m.packageId ?? '', onchange: (e: Event) => void project.saveManifest({ packageId: (e.target as HTMLInputElement).value }) })),
          h('label', { class: 'set-row' }, h('span', null, 'Versão'), h('input', { class: 'input', value: m.version, onchange: (e: Event) => void project.saveManifest({ version: (e.target as HTMLInputElement).value }) }))),
        ...preferenceGroups(),
      );
    };
    render();
    const s = ctx.events.on('project:opened', render);
    const option = ctx.events.on('settings:changed', ({key,value}) => {
      const input = [...el.querySelectorAll<HTMLInputElement|HTMLSelectElement>('[data-setting]')]
        .find(i => i.dataset.setting === key);
      if (input instanceof HTMLInputElement && input.type === 'checkbox') input.checked = !!value;
      else if (input) input.value = String(value);
    });
    return { dispose() { s.dispose(); option.dispose(); } };
  },
};
