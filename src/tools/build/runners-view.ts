import type { BuildTarget, ExtensionContext } from '../../core/types';
import { fill, h, icon } from '../../ui/dom';
import { sheet } from '../../ui/sheets';
import { fmtBytes } from './client';
import { cachedIds, clearRunners, importRunner, RUNNERS, RUNNER_TAG, runnerUrl } from './runners';

/** alvos do modo Rápido: declarados como runner ou feitos inteiramente no app */
export const isFast = (t: BuildTarget) => t.tier ? t.tier === 'fast' : t.mode === 'in-app';

const PLATFORM: Record<string, string> = { android: 'Android', windows: 'Windows', macos: 'macOS', linux: 'Linux', any: 'compilador da IDE' };
const ENGINE: Record<string, string> = { love2d: 'LÖVE', solar2d: 'Solar2D', monogame: 'MonoGame' };

/** Folha "Runners": o que já está no cache, importar arquivo baixado à mão, limpar. */
export function openRunners(ctx: ExtensionContext) {
  const { body } = sheet('Runners (motores pré-compilados)');
  const list = h('div', { class: 'bld-runners' });
  const input = h('input', { type: 'file', hidden: true, accept: '.apk,.aab,.zip,.AppImage,application/octet-stream' }) as HTMLInputElement;
  const render = async () => {
    const cached = await cachedIds().catch(() => new Set<string>());
    fill(list, ...RUNNERS.map((r) => h('div', { class: 'bld-runner' },
      icon(cached.has(r.id) ? 'check' : 'download'),
      h('span', { class: 'bld-tinfo' }, h('b', null, `${ENGINE[r.engine]} ${r.engineVersion}, ${PLATFORM[r.platform]} (.${r.format})`),
        h('small', { class: 'muted' }, `${r.file}, ${fmtBytes(r.size)}${cached.has(r.id) ? ', no cache' : ''}`)))));
  };
  input.onchange = async () => {
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    try { const r = await importRunner(f); ctx.notify.info(`Runner importado: ${r.file}`); await render(); }
    catch (e) { ctx.notify.error((e as Error).message); }
  };
  body.append(h('div', { class: 'pad' },
    h('p', { class: 'muted' }, `Cada runner é baixado na primeira exportação da Release ${RUNNER_TAG} e conferido por SHA-256. Sem internet ou sem acesso ao GitHub, baixe o arquivo em outro lugar e importe aqui.`),
    list,
    h('div', { class: 'row gap' },
      h('button', { class: 'btn', onclick: () => input.click() }, icon('upload'), 'Importar arquivo'),
      h('a', { class: 'btn ghost', href: runnerUrl(RUNNERS[0]).replace(/[^/]+$/, '').replace('/download/', '/tag/'), target: '_blank', rel: 'noopener' }, icon('cloud'), 'Página da Release'),
      h('span', { class: 'spacer' }),
      h('button', { class: 'btn ghost', onclick: async () => {
        if (!await ctx.notify.confirm('Apagar os runners guardados? Eles serão baixados de novo na próxima exportação.', 'Apagar')) return;
        await clearRunners(); await render();
      } }, icon('trash'), 'Limpar cache')),
    input));
  void render();
}
