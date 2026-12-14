import { deviceFrame } from './devices';
import { debug } from '../core/debug';
import { events } from '../core/events';
import { preview, RESOLUTION_PRESETS } from '../core/preview-controller';
import { project } from '../core/project';
import { registry } from '../core/registry';
import { settings } from '../core/settings';
import type { PanelContribution, RuntimeEvent, RuntimeMetrics } from '../core/types';
import { fill, h, icon } from '../ui/dom';

/**
 * Preview panel: run/pause/restart/hot reload, resolution & orientation
 * simulation, scale modes, fullscreen, virtual gamepad, live metrics, mini
 * console and debugger stepping bar. Rendering is delegated to the active
 * transport (web iframe or native runtime).
 */
export const previewPanel: PanelContribution = {
  id: 'preview', title: 'Jogo', icon: 'play', location: 'nav', order: 10,
  mount(el, ctx) {
    el.classList.add('preview-panel');
    const toolbar = h('div', { class: 'pv-toolbar' });
    const stage = h('div', { class: 'pv-stage' });
    const device = h('div', { class: 'pv-device' });
    const overlay = h('div', { class: 'pv-metrics' });
    const placeholder = h('div', { class: 'pv-placeholder' });
    const debugBar = h('div', { class: 'pv-debugbar' });
    const consoleStrip = h('div', { class: 'pv-console', onclick: () => registry.panels.some((p) => p.id === 'debug') && ctx.workbench.showPanel('debug') });
    stage.append(device, overlay, placeholder);
    el.append(toolbar, stage, debugBar, consoleStrip);
    preview.attach(device);
    const frame = deviceFrame(device,()=>{fitDevice();renderToolbar();});

    const fitDevice = () => {
      if (!project.isOpen) return;
      const r = preview.effectiveResolution();
      const margin = frame.active ? 48 : 8;
      stage.classList.toggle('framing', frame.active);
      const sw = Math.max(0,stage.clientWidth-margin), sh = Math.max(0,stage.clientHeight-margin-(frame.active ? 36 : 0));
      frame.paint();
      const s = Math.min(sw / r.width, sh / r.height);
      device.style.width = Math.floor(r.width * s) + 'px';
      device.style.height = Math.floor(r.height * s) + 'px';
    };
    const stageObserver = new ResizeObserver(fitDevice);
    stageObserver.observe(stage);

    const tb = (label: HTMLElement | string, title: string, fn: () => void, on = false) =>
      h('button', { class: 'tb-btn' + (on ? ' on' : ''), title, 'aria-label': title, onclick: fn }, label);

    const webOptions = (o: Record<string, unknown>) => (preview.active as any)?.options?.(o);

    const renderToolbar = () => {
      const st = preview.status;
      const running = st === 'running' || st === 'paused' || st === 'booting';
      const caps = project.framework?.runtime.capabilities;
      fill(toolbar,
        running
          ? tb(icon(st === 'paused' ? 'play' : 'pause'), st === 'paused' ? 'Continuar' : 'Pausar', () => (st === 'paused' ? (debug.state.status === 'paused' ? debug.continue() : preview.resume()) : preview.pause()))
          : tb(icon('play'), 'Executar', () => void (window as any).gameide.shell.run()),
        tb(icon('restart'), 'Reiniciar', () => void ctx.workbench.saveAll().then(() => preview.restart())),
        running && tb(icon('stop'), 'Parar', () => preview.stop()),
        tb(icon('reload'), caps?.hotReload ? 'Hot reload (ligado/desligado)' : 'Hot reload não suportado: reinicia ao salvar', () => { settings.set('preview.hotReload', !settings.get('preview.hotReload')); renderToolbar(); }, !!settings.get('preview.hotReload') && !!caps?.hotReload),
        tb(icon('phone'), 'Resolução', () => void pickResolution()),
        tb(icon('device-frame'), 'Moldura do aparelho', frame.choose, frame.active),
        tb(icon('rotate'), 'Girar orientação', () => { const r = preview.effectiveResolution(); preview.landscape = !(r.width > r.height); preview.setResolution(preview.resolution); fitDevice(); }),
        tb(h('span', { class: 'tb-text' }, ({ fit: 'Ajustar', pixel: 'Pixel', native: '1:1' } as Record<string, string>)[settings.get<string>('preview.scaleMode')!] ?? 'Ajustar'), 'Escala', () => {
          const order = ['fit', 'pixel', 'native'];
          const next = order[(order.indexOf(settings.get<string>('preview.scaleMode')!) + 1) % 3];
          settings.set('preview.scaleMode', next); webOptions({ scaleMode: next }); ctx.notify.info({ fit: 'Ajustar', pixel: 'Pixel perfeito', native: '1:1' }[next]!); renderToolbar();
        }),
        tb(icon('pad'), 'Gamepad virtual', () => { const v = !settings.get('preview.virtualGamepad'); settings.set('preview.virtualGamepad', v); webOptions({ gamepad: v }); renderToolbar(); }, !!settings.get('preview.virtualGamepad')),
        tb(icon('chart'), 'Métricas', () => { settings.set('preview.showMetrics', !settings.get('preview.showMetrics')); overlay.hidden = !settings.get('preview.showMetrics'); renderToolbar(); }, !!settings.get('preview.showMetrics')),
        tb(icon('full'), 'Tela cheia', () => void fullscreen()),
        tb(icon('qr'), 'Preview remoto', () => ctx.workbench.showPanel('remote')),
        tb(icon('info'), 'Runtime e compatibilidade', () => void info()),
      );
      if (!toolbar.clientWidth || toolbar.scrollWidth <= toolbar.clientWidth) return;
      const overflow: HTMLButtonElement[] = [];
      const more = tb(icon('more'), 'Mais opções do jogo', () => {
        ctx.workbench.sheet('Opções do jogo', (body, close) => {
          for (const action of overflow) {
            body.append(h('button', {
              class: 'pick-item pv-overflow', onclick: () => { close(); action.click(); },
            }, action.firstElementChild?.cloneNode(true), h('span', null, action.title),
            action.classList.contains('on') && icon('check')));
          }
        });
      });
      toolbar.append(more);
      const width = toolbar.clientWidth;
      let used = toolbar.scrollWidth;
      for (let b = more.previousElementSibling; b && used > width; b = b.previousElementSibling) {
        const button = b as HTMLButtonElement;
        used -= button.offsetWidth;
        overflow.unshift(button);
      }
      for (const button of overflow) button.remove();
    };
    const toolbarObserver = new ResizeObserver(renderToolbar);
    toolbarObserver.observe(toolbar);

    const pickResolution = async () => {
      const choice = await ctx.notify.pick('Simular resolução', [
        ...RESOLUTION_PRESETS.map(p => ({label:p.label, detail:p.group, value:p})),
        {label:'Personalizada…', detail:'Largura × altura', value:{width:-1,height:-1,group:'',label:''}},
      ]);
      if (!choice) return;
      let {width, height} = choice;
      if (width < 0) {
        const current = preview.effectiveResolution();
        const text = await ctx.notify.prompt('Largura × altura', current.width + 'x' + current.height);
        if (text == null) return;
        const match = /^\s*(\d+)\s*[x×*]\s*(\d+)\s*$/i.exec(text);
        if (!match || !+match[1] || !+match[2]) { ctx.notify.warn('Informe uma resolução como 390 × 844.'); return; }
        width = +match[1]; height = +match[2];
      }
      frame.reset(); renderToolbar();
      preview.landscape = null;
      preview.setResolution(width ? {width, height} : null);
      fitDevice();
    };

    /*
     * Fullscreen: the Fullscreen API when the platform allows it; otherwise
     * (Android WebView, iOS) the stage covers the whole app with CSS and a
     * floating button exits. Either way fitDevice() re-measures the stage.
     */
    const exitBtn = h('button', { class: 'pv-exit-full tb-btn', title: 'Sair da tela cheia', 'aria-label': 'Sair da tela cheia', onclick: () => void fullscreen() }, icon('close'));
    stage.append(exitBtn);
    const setPseudo = (on: boolean) => {
      stage.classList.toggle('pv-pseudo-full', on);
      document.documentElement.classList.toggle('pv-pseudo-full-on', on);
      requestAnimationFrame(fitDevice);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && stage.classList.contains('pv-pseudo-full')) setPseudo(false); };
    addEventListener('keydown', onKey);
    const fullscreen = async () => {
      if (stage.classList.contains('pv-pseudo-full')) { setPseudo(false); return; }
      if (document.fullscreenElement) { await document.exitFullscreen().catch(() => {}); requestAnimationFrame(fitDevice); return; }
      try {
        if (!document.fullscreenEnabled || !(stage as any).requestFullscreen) throw new Error('sem API');
        await (stage as any).requestFullscreen({ navigationUI: 'hide' });
      } catch {
        setPseudo(true);
      }
      const r = preview.effectiveResolution();
      await (screen.orientation as any)?.lock?.(r.width > r.height ? 'landscape' : 'portrait').catch(() => {});
      requestAnimationFrame(fitDevice);
    };

    const info = async () => {
      const fw = project.framework;
      if (!fw) return;
      const ts = await preview.transportsFor(fw.id);
      const c = fw.runtime.capabilities;
      const yes = (b: boolean) => (b ? 'Sim' : 'Não');
      ctx.workbench.sheet('Runtime', (body) => {
        fill(body, 
          h('h3', null, 'Recursos do ' + fw.name),
          h('table', { class: 'caps' }, ...([
            ['Hot reload', c.hotReload], ['Breakpoints', c.breakpoints], ['Passo a passo', c.stepping], ['Variáveis', c.variables], ['Avaliar expressões', c.evaluate],
            ['Toque', c.touch], ['Áudio', c.audio], ['Shaders', c.shaders], ['FPS', c.profiler.fps], ['Frame time', c.profiler.frameTime],
            ['Memória', c.profiler.memory], ['Draw calls', c.profiler.drawCalls], ['Tempo por função', c.profiler.functionTimings],
          ] as [string, boolean][]).map(([k, v]) => h('tr', null, h('td', null, k), h('td', null, yes(v))))),
          h('h3', null, 'Onde executar'),
          ...ts.map((t) => h('label', { class: 'radio' },
            h('input', { type: 'radio', name: 'tr', checked: preview.preferredTransportId() === t.id, onchange: () => settings.set('preview.transport', t.id) }),
            h('span', null, h('b', null, t.label), h('small', null, t.notes ?? '')))),
          ts.length ? null : h('p', { class: 'muted' }, 'Nenhum runtime disponível para este framework.'),
          fw.runtime.notes && h('details',{ class:'runtime-notes' }, h('summary',null,'Notas de compatibilidade'),h('p',null,fw.runtime.notes)),
        );
      });
    };

    const renderPlaceholder = () => {
      const st = preview.status;
      placeholder.hidden = st === 'running' || st === 'paused';
      const external = preview.active?.presentation === 'external';
      if (st === 'booting') {
        placeholder.replaceChildren(h('div', {role:'status'}, h('progress',{class:'runtime-progress'}), 'Carregando o motor…'));
        return;
      }
      placeholder.replaceChildren(h('div', null,
        h('img',{src:'./brand/symbol.svg',alt:'',width:56}),
        external && (st === 'running' || st === 'paused') ? h('p', null, `Executando em: ${preview.active!.label}`) : null,
        h('button', { class: 'btn primary big', onclick: () => void (window as any).gameide.shell.run() }, icon('play'), 'Executar'),
        h('button', { class: 'btn', onclick: () => void (window as any).gameide.shell.run({ stopOnEntry: true }) }, icon('bug'), 'Depurar desde o início'),
        st === 'error' ? h('p', { class: 'err' }, 'O jogo parou com erro. Veja o console.') : null));
      if (external && (st === 'running' || st === 'paused')) placeholder.hidden = false;
    };

    const renderDebugBar = () => {
      const s = debug.state;
      debugBar.hidden = s.status !== 'paused';
      if (s.status !== 'paused') return;
      fill(debugBar, 
        h('span', { class: 'pv-where', onclick: () => s.file && ctx.workbench.openFile(s.file, { line: s.line }) }, `Pausado em ${s.file ?? ''}:${s.line ?? ''}`),
        h('button', { class: 'tb-btn', title: 'Continuar', onclick: () => debug.continue() }, icon('cont')),
        h('button', { class: 'tb-btn', title: 'Passar por cima', onclick: () => debug.step('over') }, icon('step')),
        h('button', { class: 'tb-btn', title: 'Entrar', onclick: () => debug.step('into') }, icon('into')),
        h('button', { class: 'tb-btn', title: 'Sair', onclick: () => debug.step('out') }, icon('out')),
      );
    };

    const renderMetrics = (m: RuntimeMetrics) => {
      if (!settings.get('preview.showMetrics')) return;
      fill(overlay,
        h('b', { class: m.fps < 30 ? 'bad' : m.fps < 55 ? 'mid' : 'ok' }, `${Math.round(m.fps)} FPS`),
        h('span', null, `${m.frameTime.toFixed(1)} ms`),
        m.memoryKB != null ? h('span', null, `${(m.memoryKB / 1024).toFixed(1)} MB`) : null,
        m.drawCalls != null ? h('span', null, `${m.drawCalls} draws`) : null);
    };

    const renderConsole = () => {
      const last = debug.logs.slice(-3);
      consoleStrip.replaceChildren(...last.map((l) => h('div', { class: 'log ' + l.level }, l.count > 1 ? `(${l.count}) ` : '', l.message)));
      consoleStrip.hidden = !last.length;
    };

    const subs = [
      events.on('preview:status', () => { renderToolbar(); renderPlaceholder(); if (preview.status === 'booting') overlay.replaceChildren(); }),
      events.on('debug:state', renderDebugBar),
      events.on('debug:metrics', renderMetrics),
      events.on('debug:logs', renderConsole),
      events.on('project:opened', () => { frame.reset(); preview.resolution = null; preview.landscape = null; fitDevice(); renderToolbar(); renderPlaceholder(); }),
      events.on('preview:resolution', fitDevice),
      events.on('runtime:event', (ev: RuntimeEvent) => {
        if (ev.type === 'error') ctx.notify.error(ev.message.split('\n')[0], ev.file ? { label: 'Ir para', run: () => void ctx.workbench.openFile(ev.file!, { line: ev.line }) } : undefined);
        if (ev.type === 'hotReloaded' && !ev.ok && settings.get('preview.autoRestart')) void preview.restart();
        if (ev.type === 'hotReloaded' && ev.ok) ctx.notify.info('Hot reload aplicado');
      }),
    ];
    overlay.hidden = !settings.get('preview.showMetrics');
    renderToolbar(); renderPlaceholder(); renderDebugBar(); renderConsole(); fitDevice();
    return { dispose: () => {
      toolbarObserver.disconnect();
      stageObserver.disconnect();
      removeEventListener('keydown', onKey);
      subs.forEach(s => s.dispose());
    } };
  },
  onShow() { (preview.active as any)?.focus?.(); },
};
