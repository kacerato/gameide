// Biblioteca de captura roteirizada da GameIDE.
// - Edge instalado (channel 'msedge'), viewport de celular, toque real (CDP Input.dispatchTouchEvent)
// - Gravação de vídeo em alta qualidade via CDP Page.startScreencast (quadros JPEG com carimbo de tempo),
//   montados depois em CFR pelo ffmpeg (ver frames2mp4 em edit/lib).
// - Indicador de toque desenhado por nós (círculo com ondulação), sem cursor nem barras de automação.
// - Marcas de tempo (mark) para sincronizar narração e sons de interface na edição.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export const ROOT = path.resolve(import.meta.dirname, '..');
// material pesado (perfis do navegador, quadros) fica FORA do repositório: o Vite observa o repo inteiro
export const WORK = process.env.GV_WORK || 'C:/Users/donod/gameide-video-work';
export const URL = process.env.GIDE_URL || 'http://localhost:5194/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rnd = (a, b) => a + Math.random() * (b - a);

const FINGER_CSS = `
#gv-finger-layer{position:fixed;inset:0;pointer-events:none;z-index:2147483647;overflow:hidden}
.gv-f{position:absolute;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;
 background:rgba(243,246,255,.42);border:2.5px solid rgba(255,255,255,.92);box-shadow:0 2px 10px rgba(0,0,0,.35);
 transform:scale(1);opacity:0;transition:opacity .14s ease, transform .14s ease}
.gv-f.on{opacity:1}
.gv-f.down{transform:scale(.78);background:rgba(243,246,255,.6)}
.gv-r{position:absolute;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;border:3px solid rgba(255,255,255,.85);
 animation:gvr .5s ease-out forwards}
@keyframes gvr{from{transform:scale(.6);opacity:.9}to{transform:scale(2.1);opacity:0}}`;

const FINGER_JS = `(() => {
  const mk = () => {
    if (document.getElementById('gv-finger-layer')) return;
    const st = document.createElement('style'); st.textContent = ${JSON.stringify(FINGER_CSS)};
    const L = document.createElement('div'); L.id = 'gv-finger-layer';
    const f = document.createElement('div'); f.className = 'gv-f'; L.appendChild(f);
    (document.head || document.documentElement).appendChild(st); document.documentElement.appendChild(L);
    window.__gv = {
      show(x, y) { f.style.left = x + 'px'; f.style.top = y + 'px'; f.classList.add('on'); },
      move(x, y) { f.style.left = x + 'px'; f.style.top = y + 'px'; },
      down() { f.classList.add('down'); const r = document.createElement('div'); r.className = 'gv-r'; r.style.left = f.style.left; r.style.top = f.style.top; L.appendChild(r); setTimeout(() => r.remove(), 600); },
      up() { f.classList.remove('down'); },
      hide() { f.classList.remove('on', 'down'); },
    };
  };
  window.__gvView = () => {
    const cs = [...document.querySelectorAll('.cm-content')];
    const c = cs.find((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.left + r.width / 2 > 0 && r.left + r.width / 2 < innerWidth; }) || cs[0];
    return c && (c.cmTile?.view || c.cmView?.rootView?.view);
  };
  if (window.top !== window) return;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mk); else mk();
})();`;

export async function start(name, opts = {}) {
  const W = opts.width ?? 412, H = opts.height ?? 915, DSF = opts.dsf ?? 2.5;
  const outDir = path.join(ROOT, 'capturas', name);
  const framesDir = path.join(WORK, 'capturas', name, 'frames');
  fs.rmSync(outDir, { recursive: true, force: true }); fs.rmSync(framesDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true }); fs.mkdirSync(framesDir, { recursive: true });
  const profile = path.join(WORK, 'profiles', opts.profile ?? name);
  if (opts.freshProfile !== false || opts.restore) fs.rmSync(profile, { recursive: true, force: true });
  if (opts.restore) fs.cpSync(path.join(WORK, 'profiles', opts.restore), profile, { recursive: true });
  const ctx = await chromium.launchPersistentContext(profile, {
    channel: 'msedge', headless: true, viewport: { width: W, height: H }, deviceScaleFactor: DSF,
    isMobile: true, hasTouch: true, locale: 'pt-BR', colorScheme: 'dark',
    args: ['--hide-scrollbars', '--autoplay-policy=no-user-gesture-required', '--disable-features=TranslateUI'],
  });
  await ctx.addInitScript(FINGER_JS);
  const p = ctx.pages()[0] || (await ctx.newPage());
  const errors = [];
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 400)); });
  p.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  const cdp = await ctx.newCDPSession(p);
  const s = new Session(name, outDir, p, ctx, cdp, errors, { W, H, DSF });
  s.profileDir = profile; s.snapshot = opts.snapshot; s.framesDir = framesDir;
  return s;
}

class Session {
  constructor(name, outDir, p, ctx, cdp, errors, dims) {
    Object.assign(this, { name, outDir, p, ctx, cdp, errors, dims });
    this.frames = []; this.marks = []; this.t0 = null; this.recording = false; this.fx = { x: dims.W / 2, y: dims.H * 0.7 };
    this.n = 0;
    cdp.on('Page.screencastFrame', async (f) => {
      cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
      if (!this.recording) return;
      const file = `f${String(this.n++).padStart(6, '0')}.jpg`;
      fs.writeFileSync(path.join(this.framesDir, file), Buffer.from(f.data, 'base64'));
      this.frames.push({ file, t: f.metadata.timestamp });
    });
  }
  /** botão visível que contém o texto (o último, que costuma ser o da folha aberta) */
  async b(t) {
    const p = this.p;
    const c = await p.locator(`button:has-text("${t}"), [role=button]:has-text("${t}"), [aria-label="${t}"], [title="${t}"], [role=tab]:has-text("${t}"), [role=menuitem]:has-text("${t}"), li:has-text("${t}")`).all();
    const vw = p.viewportSize(); let best = null, bestScore = -Infinity;
    for (const l of c) {
      const b = await l.boundingBox().catch(() => null);
      if (!b || b.width < 2 || b.height < 2 || b.x + b.width / 2 < -2000) continue;
      const off = b.x + b.width / 2 < 0 || b.x + b.width / 2 > vw.width;
      if (off && b.x < 0) continue; // gaveta fechada (à esquerda)
      const vis = await l.evaluate((e) => { const st = getComputedStyle(e); return st.visibility !== 'hidden' && st.display !== 'none' && !e.closest('[hidden],[inert]'); }).catch(() => false);
      if (!vis) continue;
      const txt = ((await l.getAttribute('aria-label')) || (await l.innerText().catch(() => '')) || '').trim().replace(/\s+/g, ' ');
      const sc = (txt === t ? 3 : txt.toLowerCase().startsWith(t.toLowerCase()) ? 2 : 1) + (await l.evaluate((e) => e.tagName === 'BUTTON' ? 0.5 : 0)) - (off ? 5 : 0);
      if (sc >= bestScore) { best = l; bestScore = sc; }
    }
    if (!best) throw new Error('não achei o botão: ' + t);
    return best;
  }
  /** primeiro elemento do locator cujo centro está dentro da tela */
  async onScreen(loc, { anyY = false } = {}) {
    const vw = this.p.viewportSize();
    for (const l of await loc.all()) { const b = await l.boundingBox().catch(() => null); if (b && b.width > 1 && b.x + b.width / 2 >= 0 && b.x + b.width / 2 <= vw.width && (anyY || (b.y + b.height / 2 >= 0 && b.y + b.height / 2 <= vw.height))) return l; }
    throw new Error('nenhum elemento na tela');
  }
  /** campo de entrada logo depois de um rótulo visível (ex.: "Taxa (/s)") */
  async field(label, sel = 'input[not(@type="range")]') {
    return this.onScreen(this.p.locator(`xpath=//*[normalize-space(text())="${label}"]/following::${sel}[1]`), { anyY: true });
  }
  /** grava preferências da IDE (localStorage 'gameide.settings') e recarrega */
  async settings(obj) {
    await this.p.evaluate((o) => { const k = 'gameide.settings'; const d = JSON.parse(localStorage.getItem(k) || '{}'); Object.assign(d, o); localStorage.setItem(k, JSON.stringify(d)); }, obj);
    await this.goto(this.p.url()); await sleep(1200);
  }
  async goto(url = URL) {
    for (let k = 0; k < 4; k++) {
      await this.p.goto(url, { timeout: 60000 }).catch(() => {});
      await this.p.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
      const ok = await this.p.waitForFunction(() => document.querySelectorAll('button').length > 3, null, { timeout: 30000 }).then(() => true, () => false);
      if (ok) return;
    }
    throw new Error('a IDE não carregou');
  }
  async rec() {
    await this.cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1 });
    this.recording = true; this.t0 = Date.now() / 1000; await sleep(300);
  }
  now() { return Date.now() / 1000 - this.t0; }
  mark(label, extra = {}) { if (!this.recording) return null; const m = { t: this.now(), label, ...extra }; this.marks.push(m); return m; }
  async wait(ms) { await sleep(ms); }
  async pause(a = 600, b = 1100) { await sleep(rnd(a, b)); }

  /** posição (centro) de um seletor/locator */
  async at(target) {
    if (target && typeof target.then === 'function') target = await target;
    if (Array.isArray(target)) return { x: target[0], y: target[1] };
    const loc = typeof target === 'string' ? this.p.locator(target).first() : target;
    await loc.waitFor({ state: 'visible', timeout: 15000 });
    let b = await loc.boundingBox();
    const vw = this.p.viewportSize();
    // fora da tela na horizontal (barra rolável): desliza a barra com o dedo
    const inScroller = b && (b.x + b.width / 2 > vw.width - 4 || b.x + b.width / 2 < 4) ? await loc.evaluate((e) => {
      for (let a = e.parentElement; a; a = a.parentElement) {
        const st = getComputedStyle(a); const r = a.getBoundingClientRect();
        if (/(auto|scroll)/.test(st.overflowX) && a.scrollWidth > a.clientWidth + 2 && r.right > 0 && r.left < innerWidth) return true;
      }
      return false;
    }) : true;
    if (!inScroller) throw new Error('alvo fora da tela (não está numa barra rolável): ' + (typeof target === 'string' ? target : ''));
    for (let k = 0; k < 4 && b && (b.x + b.width / 2 > vw.width - 4 || b.x + b.width / 2 < 4); k++) {
      const y = b.y + b.height / 2, right = b.x > vw.width / 2;
      const from = right ? [vw.width * 0.82, y] : [vw.width * 0.18, y], to = right ? [vw.width * 0.22, y] : [vw.width * 0.78, y];
      await this.drag(from, to, { steps: 14, ms: 380, label: 'swipe', holdStart: 30 });
      await sleep(700); // espera a inércia da rolagem
      b = await loc.boundingBox();
    }
    if (b && (b.y + b.height / 2 > vw.height || b.y < 0 || b.x + b.width / 2 > vw.width || b.x + b.width / 2 < 0)) { await loc.scrollIntoViewIfNeeded().catch(() => {}); await sleep(250); b = await loc.boundingBox(); }
    if (!b) throw new Error('sem caixa: ' + target);
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  }
  async fingerTo(x, y) {
    // o dedo "chega" de onde estava: aparece já no alvo (como um dedo real), com leve ajuste
    await this.p.evaluate(([x, y]) => window.__gv?.show(x, y), [x, y]);
    this.fx = { x, y };
  }
  async touch(type, pts) {
    await this.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q) => ({ x: q.x, y: q.y, radiusX: 8, radiusY: 8, force: 1, id: q.id ?? 0 })) });
  }
  /** toque com indicador visível */
  async tap(target, { hold = 90, label, after = [450, 800], mouse = false } = {}) {
    const { x, y } = await this.at(target);
    await this.fingerTo(x, y); await sleep(rnd(160, 260));
    await this.p.evaluate(() => window.__gv?.down());
    this.mark(label ?? 'tap', { kind: 'tap', x, y });
    if (mouse) { await this.p.mouse.move(x, y); await this.p.mouse.down(); await sleep(hold); await this.p.mouse.up(); }
    else { await this.touch('touchStart', [{ x, y }]); await sleep(hold); await this.touch('touchEnd', []); }
    await this.p.evaluate(() => window.__gv?.up());
    await sleep(120); await this.p.evaluate(() => window.__gv?.hide());
    await sleep(rnd(after[0], after[1]));
  }
  async longPress(target, ms = 700, opts = {}) { return this.tap(target, { ...opts, hold: ms, label: opts.label ?? 'longpress' }); }
  /** arrastar com o dedo (touch); pontos em coordenadas da página */
  async drag(from, to, { steps = 24, ms = 600, label = 'drag', mouse = false, holdStart = 120 } = {}) {
    const a = await this.at(from), b = await this.at(to);
    await this.fingerTo(a.x, a.y); await sleep(180);
    await this.p.evaluate(() => window.__gv?.down());
    this.mark(label, { kind: 'drag' });
    if (mouse) { await this.p.mouse.move(a.x, a.y); await this.p.mouse.down(); } else await this.touch('touchStart', [a]);
    await sleep(holdStart);
    for (let i = 1; i <= steps; i++) {
      const k = i / steps, e = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      const q = { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e };
      await this.p.evaluate(([x, y]) => window.__gv?.move(x, y), [q.x, q.y]);
      if (mouse) await this.p.mouse.move(q.x, q.y); else await this.touch('touchMove', [q]);
      await sleep(ms / steps);
    }
    if (mouse) await this.p.mouse.up(); else await this.touch('touchEnd', []);
    await this.p.evaluate(() => window.__gv?.up()); await sleep(120); await this.p.evaluate(() => window.__gv?.hide());
    await sleep(rnd(350, 600));
  }
  /** caminho livre (pintar etc.) */
  async path(points, { ms = 900, label = 'path', mouse = true } = {}) {
    const [a] = points; await this.fingerTo(a[0], a[1]); await sleep(150);
    await this.p.evaluate(() => window.__gv?.down()); this.mark(label, { kind: 'drag' });
    if (mouse) { await this.p.mouse.move(a[0], a[1]); await this.p.mouse.down(); } else await this.touch('touchStart', [{ x: a[0], y: a[1] }]);
    for (const q of points.slice(1)) {
      await this.p.evaluate(([x, y]) => window.__gv?.move(x, y), q);
      if (mouse) await this.p.mouse.move(q[0], q[1], { steps: 3 }); else await this.touch('touchMove', [{ x: q[0], y: q[1] }]);
      await sleep(ms / points.length);
    }
    if (mouse) await this.p.mouse.up(); else await this.touch('touchEnd', []);
    await this.p.evaluate(() => window.__gv?.up()); await sleep(100); await this.p.evaluate(() => window.__gv?.hide());
  }
  /** digitação em ritmo humano */
  async type(text, { min = 45, max = 120, label = 'type' } = {}) {
    this.mark(label, { kind: 'type', text });
    for (const ch of text) {
      if (ch === '\n') await this.p.keyboard.press('Enter');
      else await this.p.keyboard.type(ch);
      let d = rnd(min, max);
      if (ch === ' ' || ch === '(' || ch === '.') d += rnd(10, 60);
      if (ch === '\n') d += rnd(120, 300);
      await sleep(d);
    }
    this.mark(label + ':end', { kind: 'type-end' });
  }
  // ---- editor de código (CodeMirror 6): digitação "humana" por transações input.type,
  // sem auto-fechamento/auto-indentação bagunçando o texto, mas com o autocompletar reagindo de verdade
  async cmSet(text) {
    await this.p.evaluate((t) => { const el = document.querySelector('.cm-editor .cm-content'); const v = el.cmView.rootView.view; v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: t }, selection: { anchor: 0 } }); }, text);
  }
  async cmGet() { return this.p.evaluate(() => window.__gvView().state.doc.toString()); }
  /** coloca o cursor depois (ou antes) da n-ésima ocorrência de `needle` */
  async cmCursor(needle, { before = false, nth = 0, line } = {}) {
    return this.p.evaluate(([needle, before, nth, line]) => {
      const v = window.__gvView(); const d = v.state.doc.toString();
      let pos;
      if (line != null) pos = v.state.doc.line(line).to;
      else { let i = -1; for (let k = 0; k <= nth; k++) i = d.indexOf(needle, i + 1); if (i < 0) throw new Error('não achei ' + needle); pos = before ? i : i + needle.length; }
      v.focus(); v.dispatch({ selection: { anchor: pos }, scrollIntoView: true }); return pos;
    }, [needle, before, nth, line ?? null]);
  }
  /** rola o editor para deixar o trecho no meio da tela */
  async cmCenter(needle, nth = 0) {
    await this.p.evaluate(([needle, nth]) => {
      const v = window.__gvView(); const d = v.state.doc.toString();
      let i = -1; for (let k = 0; k <= nth; k++) i = d.indexOf(needle, i + 1);
      v.dispatch({ selection: { anchor: i }, effects: v.constructor.scrollIntoView(i, { y: 'center' }) });
    }, [needle, nth]);
    await sleep(300);
  }
  async cmSelect(needle, nth = 0) {
    return this.p.evaluate(([needle, nth]) => {
      const v = window.__gvView(); const d = v.state.doc.toString();
      let i = -1; for (let k = 0; k <= nth; k++) i = d.indexOf(needle, i + 1); if (i < 0) throw new Error('não achei ' + needle);
      v.focus(); v.dispatch({ selection: { anchor: i, head: i + needle.length }, scrollIntoView: true });
    }, [needle, nth]);
  }
  /** posição na tela (centro) de um trecho do código */
  async cmAt(needle, nth = 0) {
    return this.p.evaluate(async ([needle, nth]) => {
      const v = window.__gvView(); const d = v.state.doc.toString();
      let i = -1; for (let k = 0; k <= nth; k++) i = d.indexOf(needle, i + 1);
      if (i < 0) throw new Error('não achei no código: ' + needle);
      const vis = () => { const a = v.coordsAtPos(i); const r = v.scrollDOM.getBoundingClientRect(); return a && a.top >= r.top + 10 && a.bottom <= r.bottom - 10 ? a : null; };
      if (!vis()) { v.dispatch({ selection: { anchor: i }, scrollIntoView: true }); await new Promise((r) => setTimeout(r, 250)); }
      let a = v.coordsAtPos(i), b = v.coordsAtPos(i + needle.length) || a;
      if (!a) { v.dispatch({ selection: { anchor: i }, effects: v.constructor.scrollIntoView(i, { y: 'center' }) }); await new Promise((r) => setTimeout(r, 400)); a = v.coordsAtPos(i); b = v.coordsAtPos(i + needle.length) || a; }
      if (!a) { const r = v.dom.querySelector('.cm-activeLine')?.getBoundingClientRect() ?? v.scrollDOM.getBoundingClientRect(); return [r.left + 120, r.top + r.height / 2]; }
      return [(a.left + Math.max(a.left, b.right)) / 2, (a.top + a.bottom) / 2];
    }, [needle, nth]);
  }
  /** digita código no cursor. `{min,max}` ms por caractere. Linhas novas: atraso maior. */
  async typeCode(text, { min = 28, max = 75, label = 'code', pauseAt = {} } = {}) {
    this.mark(label, { kind: 'type', text });
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      // indentação sai de uma vez (como o editor faria)
      let chunk = ch;
      if (ch === '\n') { let j = i + 1; while (text[j] === ' ') j++; chunk = text.slice(i, j); i = j - 1; }
      await this.p.evaluate((c) => {
        const v = window.__gvView(); const sel = v.state.selection.main;
        v.dispatch({ changes: { from: sel.from, to: sel.to, insert: c }, selection: { anchor: sel.from + c.length }, userEvent: 'input.type', scrollIntoView: true });
      }, chunk);
      let d = rnd(min, max);
      if (ch === ' ' || ch === '(' || ch === '.') d += rnd(5, 40);
      if (ch === '\n') d += rnd(140, 320);
      await sleep(d);
      const key = text.slice(0, i + 1);
      for (const [k, ms] of Object.entries(pauseAt)) if (key.endsWith(k)) await sleep(ms);
    }
    this.mark(label + ':end', { kind: 'type-end' });
  }
  async key(k, label) { this.mark(label ?? 'key:' + k, { kind: 'key' }); await this.p.keyboard.press(k); }
  async eval(fn, arg) { return this.p.evaluate(fn, arg); }
  async cmd(id, ...args) { return this.p.evaluate(([id, args]) => window.gameide.shell.runCommand(id, ...args), [id, args]); }
  async shot(name) { const f = path.join(this.outDir, name + '.png'); await this.p.screenshot({ path: f }); return f; }

  async stop() {
    this.recording = false;
    await this.cdp.send('Page.stopScreencast').catch(() => {});
    const t0 = this.frames[0]?.t ?? 0;
    // linha do tempo dos quadros relativa ao início da gravação (marcas usam o relógio do Node; screencast usa o do navegador; ambos ~epoch)
    const meta = { name: this.name, dims: this.dims, t0: this.t0, frames: this.frames.map((f) => ({ file: f.file, t: f.t - this.t0 })), marks: this.marks, errors: this.errors };
    fs.writeFileSync(path.join(this.outDir, 'capture.json'), JSON.stringify(meta, null, 1));
    await this.ctx.close();
    if (this.snapshot) { const d = path.join(WORK, 'profiles', this.snapshot); fs.rmSync(d, { recursive: true, force: true }); fs.cpSync(this.profileDir, d, { recursive: true }); }
    framesToMp4(this.outDir, meta);
    if (this.errors.length) console.log(`[${this.name}] erros de console:`, this.errors);
    return meta;
  }
}

/** monta os quadros com carimbo de tempo num mp4 30 fps (CFR) sem perdas visíveis */
export function framesToMp4(dir, meta, fps = 30) {
  const fdir = path.join(WORK, 'capturas', meta.name, 'frames').replace(/\\/g, '/');
  const fr = meta.frames.filter((f) => f.t >= 0);
  if (!fr.length) throw new Error('nenhum quadro');
  const lines = [];
  for (let i = 0; i < fr.length; i++) {
    const d = i + 1 < fr.length ? fr[i + 1].t - fr[i].t : 0.5;
    lines.push(`file '${fdir}/${fr[i].file}'`, `duration ${Math.max(0.001, d).toFixed(4)}`);
  }
  lines.push(`file '${fdir}/${fr[fr.length - 1].file}'`);
  // o primeiro quadro começa em fr[0].t: preenche o início segurando o primeiro quadro
  if (fr[0].t > 0) lines.unshift(`file '${fdir}/${fr[0].file}'`, `duration ${fr[0].t.toFixed(4)}`);
  const listFile = path.join(WORK, 'capturas', meta.name, 'frames.txt'); fs.writeFileSync(listFile, lines.join('\n'));
  const { W, H, DSF } = meta.dims;
  const ow = Math.round(W * DSF / 2) * 2, oh = Math.round(H * DSF / 2) * 2;
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', listFile,
    '-vf', `scale=${ow}:${oh}:flags=lanczos,fps=${fps},format=yuv420p`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '14', 'screen.mp4'], { cwd: dir });
  // os quadros só servem para gerar o screen.mp4: apaga para poupar disco
  fs.rmSync(path.join(WORK, 'capturas', meta.name, 'frames'), { recursive: true, force: true });
}
