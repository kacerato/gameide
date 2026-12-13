import { emptyState } from '../../ui/empty';
import type { Disposable, ExtensionContext, PanelContribution, RuntimeCapabilities, RuntimeMetrics } from '../../core/types';
import { fill, h, icon } from '../../ui/dom';
import { downloadText, isVisible, rafThrottle, runtimeCaps, segmented } from './util';

type Sample = { t: number; m: RuntimeMetrics };
type ProfilerCaps = RuntimeCapabilities['profiler'];
type FnStats = { calls: number; totalMs: number; selfMs?: number };

export interface ProfileSession {
  format: 'gameide-profile';
  version: 1;
  project: string;
  framework: string;
  transport?: string;
  startedAt: string;
  durationMs: number;
  capabilities: ProfilerCaps | null;
  summary: ReturnType<typeof summarize>;
  functions: Record<string, FnStats>;
  samples: { t: number; metrics: RuntimeMetrics }[];
}

function stats(values: number[]) {
  if (!values.length) return null;
  let min = Infinity, max = -Infinity, sum = 0;
  for (const v of values) { if (v < min) min = v; if (v > max) max = v; sum += v; }
  const sorted = [...values].sort((a, b) => a - b);
  const pct = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
  return { min, max, avg: sum / values.length, p1: pct(0.01), p99: pct(0.99) };
}

export function summarize(samples: Sample[]) {
  const pick = (f: (m: RuntimeMetrics) => number | undefined) => samples.map((s) => f(s.m)).filter((v): v is number => typeof v === 'number' && isFinite(v));
  return {
    samples: samples.length,
    fps: stats(pick((m) => m.fps)),
    frameTime: stats(pick((m) => m.frameTime)),
    updateTime: stats(pick((m) => m.updateTime)),
    drawTime: stats(pick((m) => m.drawTime)),
    memoryKB: stats(pick((m) => m.memoryKB)),
    drawCalls: stats(pick((m) => m.drawCalls)),
    textureMemoryKB: stats(pick((m) => m.textureMemoryKB)),
  };
}

export function aggregateFunctions(samples: Sample[]): Record<string, FnStats> {
  const out: Record<string, FnStats> = {};
  for (const s of samples) for (const [name, f] of Object.entries(s.m.functions ?? {})) {
    const a = out[name] ?? (out[name] = { calls: 0, totalMs: 0 });
    a.calls += f.calls; a.totalMs += f.totalMs;
    if (f.selfMs != null) a.selfMs = (a.selfMs ?? 0) + f.selfMs;
  }
  return out;
}

/** Recording state lives outside the panel so palette commands work before it is opened. */
export class ProfilerStore {
  recording = false;
  startedAt = 0;
  samples: Sample[] = [];
  last: ProfileSession | null = null;
  private sub: Disposable;

  constructor(private ctx: ExtensionContext) {
    this.sub = ctx.events.on('debug:metrics', (m: RuntimeMetrics) => {
      if (this.recording) this.samples.push({ t: performance.now(), m });
    });
  }

  start() {
    this.recording = true;
    this.startedAt = Date.now();
    this.samples = [];
    this.ctx.events.emit('profiler:changed', {});
  }

  stop(): ProfileSession | null {
    if (!this.recording) return this.last;
    this.recording = false;
    const p = this.ctx.project;
    const t0 = this.samples[0]?.t ?? 0;
    this.last = {
      format: 'gameide-profile', version: 1,
      project: p.manifest?.name ?? '', framework: p.manifest?.framework ?? '',
      transport: this.ctx.preview.active?.id,
      startedAt: new Date(this.startedAt).toISOString(),
      durationMs: Date.now() - this.startedAt,
      capabilities: runtimeCaps(this.ctx)?.profiler ?? null,
      summary: summarize(this.samples),
      functions: aggregateFunctions(this.samples),
      samples: this.samples.map((s) => ({ t: Math.round(s.t - t0), metrics: s.m })),
    };
    this.ctx.events.emit('profiler:changed', {});
    if (!this.samples.length) this.ctx.notify.warn('Sessão gravada sem amostras: o jogo estava executando?');
    else this.ctx.notify.info(`Sessão gravada: ${this.samples.length} amostras em ${(this.last.durationMs / 1000).toFixed(1)} s`, { label: 'Exportar', run: () => this.export() });
    return this.last;
  }

  toggle() { this.recording ? this.stop() : this.start(); }

  private fileName() {
    const d = new Date(this.last ? Date.parse(this.last.startedAt) : Date.now());
    const stamp = d.toISOString().slice(0, 19).replace(/[:T]/g, '-');
    return `perfil-${(this.last?.project || 'jogo').replace(/[^\w-]+/g, '_')}-${stamp}.json`;
  }

  export() {
    if (this.recording) this.stop();
    if (!this.last) { this.ctx.notify.warn('Grave uma sessão antes de exportar.'); return; }
    downloadText(this.fileName(), JSON.stringify(this.last, null, 1));
  }

  async saveToProject() {
    if (this.recording) this.stop();
    if (!this.last || !this.ctx.project.isOpen) { this.ctx.notify.warn('Grave uma sessão antes de salvar.'); return; }
    const rel = 'profiles/' + this.fileName();
    await this.ctx.fs.write(this.ctx.project.abs(rel), JSON.stringify(this.last, null, 1));
    this.ctx.notify.info(`Perfil salvo em ${rel}`, { label: 'Abrir', run: () => void this.ctx.workbench.openFile(rel) });
  }

  dispose() { this.sub.dispose(); }
}

/* ================================================================ charts */

interface Series { label: string; color: string; get(m: RuntimeMetrics): number | undefined }
interface ChartDef { id: string; title: string; unit: string; series: Series[]; guides?: { v: number; label: string }[]; fmt(v: number): string; higherIsBetter?: boolean; min?: number }

const css = (name: string, fallback: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

class Chart {
  el: HTMLElement;
  private canvas = h('canvas', { class: 'prof-canvas' });
  private value = h('span', { class: 'prof-val' });
  private legend = h('div', { class: 'prof-legend' });
  private stat = h('small', { class: 'muted prof-stat' });
  constructor(readonly def: ChartDef) {
    this.el = h('div', { class: 'prof-chart card' },
      h('div', { class: 'prof-chart-head' }, h('b', null, def.title), this.value),
      this.canvas,
      h('div', { class: 'prof-chart-foot' }, this.legend, this.stat));
  }

  draw(samples: Sample[]) {
    const d = this.def;
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(50, this.canvas.clientWidth), hgt = Math.max(40, this.canvas.clientHeight);
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(hgt * dpr)) {
      this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(hgt * dpr);
    }
    const g = this.canvas.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, hgt);
    const n = Math.min(samples.length, Math.floor(w / 2));
    const win = samples.slice(samples.length - n);
    const active = d.series.filter((s) => win.some((x) => typeof s.get(x.m) === 'number'));
    let max = d.min ?? 1;
    for (const s of active) for (const x of win) { const v = s.get(x.m); if (typeof v === 'number' && v > max) max = v; }
    for (const gd of d.guides ?? []) if (gd.v * 1.1 > max && gd.v < max * 3) max = gd.v * 1.1;
    max *= 1.12;
    const y = (v: number) => hgt - 4 - (v / max) * (hgt - 10);
    const line = css('--line', '#2f3647');
    g.strokeStyle = line; g.lineWidth = 1;
    g.beginPath(); for (const f of [0.25, 0.5, 0.75]) { g.moveTo(0, Math.round(hgt * f) + 0.5); g.lineTo(w, Math.round(hgt * f) + 0.5); } g.stroke();
    g.font = `10px ${css('--mono', 'ui-monospace, monospace')}`;
    for (const gd of d.guides ?? []) {
      if (gd.v > max) continue;
      g.setLineDash([4, 4]); g.strokeStyle = css('--dim', '#9aa1b1');
      g.beginPath(); g.moveTo(0, Math.round(y(gd.v)) + 0.5); g.lineTo(w, Math.round(y(gd.v)) + 0.5); g.stroke(); g.setLineDash([]);
      g.fillStyle = css('--dim', '#9aa1b1'); g.fillText(gd.label, 4, y(gd.v) - 3);
    }
    g.fillStyle = css('--dim', '#9aa1b1');
    g.fillText(d.fmt(max), w - g.measureText(d.fmt(max)).width - 4, 11);
    const step = n > 1 ? w / (Math.floor(w / 2) - 1) : w;
    const x0 = w - (n - 1) * step;
    for (const s of active) {
      g.strokeStyle = s.color; g.lineWidth = 1.5; g.beginPath();
      let started = false;
      win.forEach((x, i) => {
        const v = s.get(x.m); if (typeof v !== 'number') { started = false; return; }
        const px = x0 + i * step, py = y(v);
        if (!started) { g.moveTo(px, py); started = true; } else g.lineTo(px, py);
      });
      g.stroke();
    }
    const lastM = win[win.length - 1]?.m;
    const main = active[0] ?? d.series[0];
    const cur = lastM ? main.get(lastM) : undefined;
    this.value.textContent = typeof cur === 'number' ? d.fmt(cur) + (d.unit ? ' ' + d.unit : '') : '—';
    fill(this.legend, ...active.map((s) => h('span', null, h('i', { style: { background: s.color } }), s.label, lastM && typeof s.get(lastM) === 'number' ? ' ' + d.fmt(s.get(lastM)!) : '')));
    const vals = win.map((x) => main.get(x.m)).filter((v): v is number => typeof v === 'number');
    const st = stats(vals);
    this.stat.textContent = st ? `mín ${d.fmt(st.min)} · méd ${d.fmt(st.avg)} · máx ${d.fmt(st.max)}` : 'sem dados';
  }
}

const f1 = (v: number) => (Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(1));
const mb = (kb: number) => (kb / 1024 >= 100 ? (kb / 1024).toFixed(0) : (kb / 1024).toFixed(1));

/* ================================================================= panel */

export function createProfilerPanel(store: ProfilerStore): PanelContribution {
  let onShow = () => {};
  return {
    id: 'profiler', title: 'Profiler', icon: 'chart', location: 'more', order: 44,
    onShow: () => onShow(),
    mount(el, ctx) {
      el.classList.add('dbg-panel', 'profiler-panel');
      const bar = h('div', { class: 'prof-bar' });
      const body = h('div', { class: 'dbg-view scroll prof-body' });
      el.append(bar, body);
      let frozen = false;
      let fnMode: 'live' | 'session' = 'live';
      let sortKey: 'name' | 'calls' | 'totalMs' | 'selfMs' = 'totalMs';
      let sortDesc = true;
      let fnQuery = '';
      let charts: Chart[] = [];
      let timer: number | undefined;

      const colors = () => ({ a: css('--info', '#7fb2e5'), ok: css('--run', '#62c27e'), warn: css('--warn', '#f0a04b'), err: css('--err', '#ef6461'), mag: css('--fw', '#e8a93b') });

      const chartDefs = (caps: ProfilerCaps | null, haveTexture: boolean): { show: ChartDef[]; missing: { title: string; why: string }[] } => {
        const c = colors();
        const show: ChartDef[] = [];
        const missing: { title: string; why: string }[] = [];
        const no = caps ? 'o runtime deste framework não reporta esta métrica' : 'nenhum runtime ativo para este projeto';
        if (caps?.fps) show.push({ id: 'fps', title: 'FPS', unit: 'fps', fmt: f1, higherIsBetter: true, min: 30, series: [{ label: 'FPS', color: c.ok, get: (m) => m.fps }], guides: [{ v: 60, label: '60' }, { v: 30, label: '30' }] });
        else missing.push({ title: 'FPS', why: no });
        if (caps?.frameTime) show.push({
          id: 'frame', title: 'Tempo de quadro', unit: 'ms', fmt: f1, min: 8,
          series: [{ label: 'total', color: c.a, get: (m) => m.frameTime }, { label: 'update', color: c.warn, get: (m) => m.updateTime }, { label: 'draw', color: c.mag, get: (m) => m.drawTime }],
          guides: [{ v: 1000 / 60, label: '16,7 ms (60 fps)' }, { v: 1000 / 30, label: '33,3 ms (30 fps)' }],
        });
        else missing.push({ title: 'Tempo de quadro (update/draw)', why: no });
        if (caps?.memory) show.push({ id: 'mem', title: 'Memória (heap do script)', unit: 'MB', fmt: (v) => mb(v * 1024), min: 1, series: [{ label: 'memória', color: c.a, get: (m) => (m.memoryKB != null ? m.memoryKB / 1024 : undefined) }] });
        else missing.push({ title: 'Memória', why: no });
        if (caps?.drawCalls) show.push({ id: 'dc', title: 'Draw calls', unit: '', fmt: (v) => v.toFixed(0), min: 10, series: [{ label: 'draw calls', color: c.warn, get: (m) => m.drawCalls }] });
        else missing.push({ title: 'Draw calls', why: no });
        if (caps?.memory && haveTexture) show.push({ id: 'tex', title: 'Memória de textura', unit: 'MB', fmt: (v) => mb(v * 1024), min: 1, series: [{ label: 'texturas', color: c.mag, get: (m) => (m.textureMemoryKB != null ? m.textureMemoryKB / 1024 : undefined) }] });
        else missing.push({ title: 'Memória de textura', why: caps?.memory ? 'o runtime ainda não enviou textureMemoryKB' : no });
        if (!caps?.functionTimings) missing.push({ title: 'Tempo por função', why: caps ? 'o runtime não instrumenta chamadas de função' : no });
        return { show, missing };
      };

      const renderBar = () => {
        const rec = store.recording;
        const secs = rec ? Math.floor((Date.now() - store.startedAt) / 1000) : 0;
        fill(bar,
          h('button', { class: 'btn small' + (rec ? ' prof-rec' : ''), onclick: () => { store.toggle(); renderAll(); } }, rec ? [icon('stop'), `Parar ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`] : [icon('rec', 'prof-rec-ico'), 'Gravar']),
          h('button', { class: 'btn small', disabled: !store.last && !rec, onclick: () => { store.export(); renderAll(); } }, icon('download'), 'JSON'),
          h('button', { class: 'btn small', disabled: !store.last && !rec, onclick: () => void store.saveToProject().then(renderAll) }, icon('save'), 'Salvar'),
          h('button', { class: 'tb-btn' + (frozen ? ' on' : ''), title: frozen ? 'Retomar gráficos' : 'Congelar gráficos', onclick: () => { frozen = !frozen; renderBar(); if (!frozen) redraw(); } }, icon(frozen ? 'play' : 'pause')));
      };

      const fnHead = h('div', { class: 'prof-chart-head' });
      const fnNote = h('small', { class: 'muted' });
      const fnTable = h('div', { class: 'prof-table-wrap' });
      const fnSearch = h('input', { class: 'input small dbg-search', type: 'search', placeholder: 'Filtrar funções' }) as HTMLInputElement;
      fnSearch.addEventListener('input', () => { fnQuery = fnSearch.value.toLowerCase(); renderFunctions(); });
      const fnSection = h('div', { class: 'card prof-fns' }, fnHead, fnSearch, fnNote, fnTable);
      const chartsBox = h('div', { class: 'prof-charts' });

      const renderAll = () => {
        renderBar();
        const caps = runtimeCaps(ctx)?.profiler ?? null;
        const haveTexture = ctx.debug.metrics.some((s) => s.m.textureMemoryKB != null);
        const { show, missing } = chartDefs(caps, haveTexture);
        charts = show.map((d) => new Chart(d));
        fill(chartsBox, ...charts.map((c) => c.el));
        const running = ctx.preview.status === 'running' || ctx.preview.status === 'paused';
        const sess = store.last;
        if (!running && !ctx.debug.metrics.length && !sess && !store.recording) {
          fill(body, emptyState('profiler', 'Meça o desempenho do jogo',
            'Execute o projeto para acompanhar quadros por segundo, memória e tempo de renderização.',
            'Executar e medir', async () => {
              await ctx.workbench.runCommand('run.start');
              ctx.workbench.showPanel('profiler');
            }));
          return;
        }
        fill(body,
          sess && !store.recording ? sessionCard(sess) : null,
          chartsBox,
          caps?.functionTimings ? fnSection : null,
          missing.length ? h('div', { class: 'card prof-missing' },
            h('b', null, 'Indisponível neste runtime'),
            h('ul', null, ...missing.map((m) => h('li', null, h('span', null, m.title), h('small', { class: 'muted' }, ': ', m.why)))),
            h('small', { class: 'muted' }, 'O que aparece aqui depende de capabilities.profiler declarado pelo framework.'))
            : null);
        redraw();
        renderFunctions();
      };

      const sessionCard = (s: ProfileSession) => {
        const sm = s.summary;
        const kv = (k: string, v: string) => h('div', { class: 'prof-kv' }, h('small', { class: 'muted' }, k), h('b', null, v));
        return h('div', { class: 'card prof-session' },
          h('div', { class: 'prof-chart-head' }, h('b', null, 'Última sessão gravada'), h('small', { class: 'muted' }, new Date(s.startedAt).toLocaleTimeString())),
          h('div', { class: 'prof-kvs' },
            kv('Duração', (s.durationMs / 1000).toFixed(1) + ' s'),
            kv('Amostras', String(sm.samples)),
            sm.fps ? kv('FPS médio', f1(sm.fps.avg)) : null,
            sm.fps ? kv('1% mínimo', f1(sm.fps.p1)) : null,
            sm.frameTime ? kv('Quadro p99', f1(sm.frameTime.p99) + ' ms') : null,
            sm.frameTime ? kv('Pior quadro', f1(sm.frameTime.max) + ' ms') : null,
            sm.memoryKB ? kv('Memória máx.', mb(sm.memoryKB.max) + ' MB') : null,
            sm.drawCalls ? kv('Draw calls méd.', sm.drawCalls.avg.toFixed(0)) : null));
      };

      const redraw = () => {
        if (frozen || !isVisible(el)) return;
        const samples = ctx.debug.metrics;
        for (const c of charts) c.draw(samples);
        renderCustom();
      };

      const customBox = h('div');
      const renderCustom = () => {
        const last = ctx.debug.metrics[ctx.debug.metrics.length - 1]?.m.custom;
        if (!last || !Object.keys(last).length) { customBox.remove(); return; }
        if (!customBox.isConnected) chartsBox.after(customBox);
        fill(customBox, h('div', { class: 'card' }, h('b', null, 'Contadores personalizados'),
          h('div', { class: 'prof-kvs' }, ...Object.entries(last).map(([k, v]) => h('div', { class: 'prof-kv' }, h('small', { class: 'muted' }, k), h('b', null, f1(v)))))));
      };

      const renderFunctions = () => {
        if (!fnSection.isConnected && !(runtimeCaps(ctx)?.profiler.functionTimings)) return;
        let data: Record<string, FnStats>;
        let note: string;
        if (fnMode === 'live') {
          data = ctx.debug.metrics[ctx.debug.metrics.length - 1]?.m.functions ?? {};
          note = 'Último intervalo de amostragem enviado pelo runtime.';
        } else if (store.recording) {
          data = aggregateFunctions(store.samples);
          note = `Acumulado da gravação em andamento (${store.samples.length} amostras).`;
        } else {
          data = store.last?.functions ?? {};
          note = store.last ? 'Acumulado da última sessão gravada.' : 'Grave uma sessão para acumular tempos por função.';
        }
        const rows = Object.entries(data)
          .filter(([n]) => !fnQuery || n.toLowerCase().includes(fnQuery))
          .sort((a, b) => {
            const r = sortKey === 'name' ? a[0].localeCompare(b[0]) : ((a[1][sortKey] ?? -1) - (b[1][sortKey] ?? -1));
            return sortDesc ? -r : r;
          });
        const th = (key: typeof sortKey, label: string) => h('th', {
          class: 'sortable' + (sortKey === key ? ' on' : ''),
          onclick: () => { if (sortKey === key) sortDesc = !sortDesc; else { sortKey = key; sortDesc = key !== 'name'; } renderFunctions(); },
        }, label, sortKey === key ? icon(sortDesc ? 'down' : 'up', 'prof-sort') : null);
        const fmtMs = (v?: number) => (v == null ? '—' : v >= 100 ? v.toFixed(0) : v.toFixed(2));
        const total = rows.reduce((s, [, f]) => s + (f.selfMs ?? 0), 0) || 1;
        fill(fnHead, h('b', null, 'Funções'),
          segmented<'live' | 'session'>([{ id: 'live', label: 'Ao vivo' }, { id: 'session', label: 'Sessão' }], fnMode, (m) => { fnMode = m; renderFunctions(); }));
        fnNote.textContent = note;
        fill(fnTable, h('table', { class: 'prof-table' },
          h('thead', null, h('tr', null, th('name', 'Função'), th('calls', 'Chamadas'), th('totalMs', 'Total ms'), th('selfMs', 'Própria ms'))),
          h('tbody', null, ...rows.slice(0, 150).map(([name, f]) => h('tr', null,
            h('td', { class: 'fn' }, h('span', { class: 'prof-bar-bg', style: { width: Math.min(100, ((f.selfMs ?? 0) / total) * 100) + '%' } }), h('span', null, name)),
            h('td', null, String(f.calls)), h('td', null, fmtMs(f.totalMs)), h('td', null, fmtMs(f.selfMs))))),
          !rows.length ? h('tbody', null, h('tr', null, h('td', { colspan: 4, class: 'muted' }, 'Sem dados de funções.'))) : null));
      };

      const onMetrics = rafThrottle(() => {
        if (!isVisible(el) || frozen) return;
        const caps = runtimeCaps(ctx)?.profiler;
        const lastM = ctx.debug.metrics[ctx.debug.metrics.length - 1]?.m;
        if (caps?.memory && lastM?.textureMemoryKB != null && !charts.some((c) => c.def.id === 'tex')) { renderAll(); return; }
        redraw();
        if (fnMode === 'live' || store.recording) {
            renderFunctions();
        }
      });
      const ro = new ResizeObserver(() => redraw());
      ro.observe(body);
      const subs = [
        ctx.events.on('debug:metrics', onMetrics),
        ctx.events.on('profiler:changed', () => renderAll()),
        ctx.events.on('preview:status', () => renderAll()),
        ctx.events.on('project:opened', () => renderAll()),
      ];
      timer = window.setInterval(() => { if (store.recording && isVisible(el)) renderBar(); }, 1000);
      onShow = renderAll;
      renderAll();
      return { dispose: () => { subs.forEach((s) => s.dispose()); ro.disconnect(); clearInterval(timer); } };
    },
  };
}
