/**
 * "Motores nativos" panel: shows which engines/toolchains were found, lets
 * the user set paths and explains exactly what to install when missing.
 */
import type { ExtensionContext, PanelContribution } from '../../core/types';
import { fill, h, icon } from '../../ui/dom';
import { native } from './bridge';
import { ENGINES, host, installHint, locate, type EngineKind } from './engines';
import { syncProject, workspaceDir } from './workspace';

const TOOLS: { kind: string; name: string; hint: string }[] = [
  { kind: 'apksigner', name: 'apksigner (Android SDK build-tools)', hint: 'Assinatura APK v2/v3. Instale o Android SDK (Android Studio ou cmdline-tools → sdkmanager "build-tools;34.0.0") e defina ANDROID_HOME.' },
  { kind: 'jarsigner', name: 'jarsigner / keytool (JDK)', hint: 'Assinatura v1 e criação de keystore. Instale um JDK 17+ e defina JAVA_HOME.' },
  { kind: 'adb', name: 'adb (instalar no celular via USB)', hint: 'Android SDK platform-tools.' },
];

/** found / missing marker: pixel icon tinted with the state tokens */
function status(found: boolean): HTMLElement {
  const el = icon(found ? 'check' : 'warn');
  el.style.color = found ? 'var(--run)' : 'var(--warn)';
  el.removeAttribute('aria-hidden');
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', found ? 'encontrado' : 'não encontrado');
  return el;
}

export function enginesPanel(ctx: ExtensionContext): PanelContribution {
  return {
    id: 'native-engines', title: 'Motores nativos', icon: 'bolt', location: 'more', order: 60,
    mount(el) {
      el.classList.add('scroll');
      const render = async () => {
        const h0 = await host();
        const rows = await Promise.all((Object.keys(ENGINES) as EngineKind[]).map(async (k) => {
          const spec = ENGINES[k];
          const path = await locate(k, true);
          const input = h('input', { class: 'input', placeholder: 'Detecção automática', value: ctx.settings.get<string>(spec.settingKey, '') ?? '',
            onchange: (e: Event) => { ctx.settings.set(spec.settingKey, (e.target as HTMLInputElement).value.trim()); void render(); } });
          return h('section', { class: 'card' },
            h('h3', { class: 'row gap' }, status(!!path), spec.name),
            path ? h('p', { class: 'muted' }, path) : h('p', null, await installHint(k)),
            h('label', { class: 'set-row' }, h('span', null, 'Caminho do executável'), input));
        }));
        const tools = await Promise.all(TOOLS.map(async (t) => {
          const path = await locate(t.kind, true);
          return h('p', { class: 'row gap' }, status(!!path), `${t.name}: `, h('span', { class: 'muted' }, path ?? t.hint));
        }));
        const ws = ctx.project.isOpen ? await workspaceDir() : null;
        fill(el,
          h('section', { class: 'card' },
            h('h3', null, 'Runtime nativo'),
            h('p', null, 'Escolha um motor instalado no menu Runtime do jogo. Acompanhe os erros e as métricas no depurador.'),
            h('p', { class: 'muted' }, `Sistema ${h0.os} ${h0.arch}`),
            ws && h('p', { class: 'muted' }, `Pasta de trabalho em ${ws}`),
            h('div', { class: 'row gap' },
              ws && h('button', { class: 'btn small', onclick: async () => { const d = await syncProject(); ctx.notify.info(`Sincronizado em ${d}`); } }, 'Sincronizar agora'),
              ws && !h0.mobile && h('button', { class: 'btn small', onclick: async () => { await syncProject(); await native.reveal(ws); } }, 'Abrir pasta'),
              h('button', { class: 'btn small', onclick: () => void render() }, 'Procurar novamente'))),
          ...rows,
          h('section', { class: 'card' }, h('h3', null, 'Ferramentas Android'), ...tools),
          h('section', { class: 'card' }, h('h3', null, 'Lua'),
            h('p', null, 'O aplicativo inclui o formatador StyLua e o analisador Selene.')),
        );
      };
      void render();
      const sub = ctx.events.on('settings:changed', ({ key }: { key: string }) => { if (key.startsWith('native.') && key.endsWith('.path')) void render(); });
      return { dispose: () => sub.dispose() };
    },
  };
}
