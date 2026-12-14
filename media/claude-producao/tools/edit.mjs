// Motor de edição: transforma uma lista de segmentos (EDL) em vídeo final com ffmpeg.
//
// Segmentos:
//  { kind:'phone', cap, from, to, speed, narr, side:{...}, zooms:[...], lower, layout:'left'|'center'|'vertical' }
//  { kind:'land', cap, from, to, narr, lower, rect }      (captura em paisagem: jogos)
//  { kind:'card', title, sub, num, dur, narr }            (título de capítulo sobre o fundo)
//  { kind:'logo', dur, sub, narr }                        (abertura)
//  { kind:'cta', dur, title, lines, narr }                (encerramento)
//  { kind:'still', image, dur, narr, side }               (imagem parada)
// `from`/`to` aceitam segundos ou rótulos de marca da captura ("rotulo", "rotulo+1.5", "rotulo#2").
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import * as G from './graficos.mjs';

export const ROOT = path.resolve(import.meta.dirname, '..');
export const WORK = process.env.GV_WORK || 'C:/Users/donod/gameide-video-work';
const FPS = 30;
const CAP = (n) => path.join(ROOT, 'capturas', n);
const BUILD = path.join(WORK, 'edit');
const sh = (args, opts = {}) => {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-y', '-v', 'error', ...args], { encoding: 'utf8', maxBuffer: 1 << 26, ...opts });
  if (r.status !== 0) throw new Error('ffmpeg falhou:\n' + r.stderr.slice(-3000) + '\nargs: ' + args.join(' ').slice(0, 2000));
  return r;
};
const probeDur = (f) => parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }));
const hash = (o) => { let h = 2166136261; const s = JSON.stringify(o); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };

// ------------------------------------------------------------------ layouts
export const L16 = {
  W: 1920, H: 1080,
  // celular retrato à esquerda: tela 450×1000 (proporção da captura 412×915)
  left: { screen: [300, 40, 450, 1000], side: { x: 860, width: 960 }, zoom: [880, 160, 920, 560] },
  center: { screen: [735, 40, 450, 1000] },
  land: { screen: [210, 105, 1500, 675] },
};
export const L9 = {
  W: 1080, H: 1920,
  vertical: { screen: [165, 270, 750, 1666] },
  land: { screen: [40, 620, 1000, 450] },
};

// ------------------------------------------------------------------ marcas
function loadCap(name) {
  const f = path.join(CAP(name), 'capture.json');
  const m = JSON.parse(fs.readFileSync(f, 'utf8'));
  m.video = path.join(CAP(name), 'screen.mp4');
  m.duration = probeDur(m.video);
  return m;
}
export function resolveT(cap, v, def) {
  if (v == null) return def;
  if (typeof v === 'number') return v;
  const mm = String(v).match(/^(.+?)(?:#(\d+))?([+-]\d[\d.]*)?$/);
  if (!mm) throw new Error('marca inválida ' + v);
  const [, label, nth, off] = mm;
  const hits = cap.marks.filter((k) => k.label === label);
  const k = hits[nth ? +nth : 0];
  if (!k) throw new Error(`marca "${label}" não existe em ${cap.name}: ${[...new Set(cap.marks.map((x) => x.label))].join(', ')}`);
  return Math.max(0, k.t + (off ? parseFloat(off) : 0));
}

// ------------------------------------------------------------------ narração
export function voiceLines(roteiroMd) {
  // "## id" seguido de parágrafo(s)
  const txt = fs.readFileSync(roteiroMd, 'utf8');
  const out = []; let cur = null;
  for (const line of txt.split(/\r?\n/)) {
    const m = line.match(/^##\s+([\w-]+)/);
    if (m) { cur = { id: m[1], text: '' }; out.push(cur); continue; }
    if (!cur || line.startsWith('>') || line.startsWith('#') || line.startsWith('<!--')) continue;
    cur.text += (cur.text && line.trim() ? ' ' : '') + line.trim();
  }
  return out.filter((l) => l.text.trim());
}
export function synthVoices(lines, dir) {
  const f = path.join(WORK, 'falas-' + hash(lines.map((l) => l.id)) + '.json');
  fs.mkdirSync(WORK, { recursive: true });
  fs.writeFileSync(f, JSON.stringify(lines));
  const r = spawnSync('python', [path.join(ROOT, 'tools', 'voz.py'), f, dir], { encoding: 'utf8', stdio: 'inherit' });
  if (r.status) throw new Error('voz.py falhou');
  const map = {};
  for (const l of lines) map[l.id] = JSON.parse(fs.readFileSync(path.join(dir, l.id + '.json'), 'utf8'));
  return map;
}

// recorte automático das faixas pretas (jogo em tela cheia com proporção diferente da tela)
const cropCache = {};
function autoCrop(capm) {
  if (cropCache[capm.name]) return cropCache[capm.name];
  const r = spawnSync('ffmpeg', ['-hide_banner', '-ss', String(Math.max(0, capm.duration / 2 - 3)), '-t', '6', '-i', capm.video, '-vf', 'cropdetect=limit=24:round=2:reset=0', '-f', 'null', '-'], { encoding: 'utf8' });
  const all = [...r.stderr.matchAll(/crop=(\d+):(\d+):(\d+):(\d+)/g)].map((m) => m.slice(1).map(Number));
  const d = capm.dims.DSF;
  const c = all.length ? all[all.length - 1] : [capm.dims.W * d, capm.dims.H * d, 0, 0];
  return (cropCache[capm.name] = [c[2] / d, c[3] / d, c[0] / d, c[1] / d]);
}

// ------------------------------------------------------------------ plano
/** calcula durações e posições; devolve segmentos "planejados" */
export function plan(edl, voices, { gap = 0.55, lead = 0.35 } = {}) {
  let t = 0;
  return edl.map((sg, i) => {
    const s = { ...sg, i };
    const v = s.narr ? voices[s.narr] : null;
    if (s.narr && !v) throw new Error('fala inexistente: ' + s.narr);
    const vd = v ? v.dur : 0;
    s.lead = s.lead ?? (v ? lead : 0);
    if (s.cap) {
      s.capm = loadCap(s.cap);
      s.a = resolveT(s.capm, s.from, 0);
      s.b = resolveT(s.capm, s.to, s.capm.duration - 0.05);
      s.b = Math.min(s.b, s.capm.duration - 0.04);
      if (s.crop === 'auto') s.crop = autoCrop(s.capm);
      if (s.fixDur) { const sp = s.speed ?? 1; s.b = Math.min(s.b, s.a + s.fixDur * sp); }
      const clip = s.b - s.a;
      let speed = s.speed ?? 1;
      const need = vd + s.lead + gap;
      if (s.fit && clip / speed > need) speed = Math.min(s.maxSpeed ?? 4, clip / need);
      s.speed = speed;
      s.dur = s.fixDur ?? Math.max(clip / speed, need, s.minDur ?? 0);
      if (s.dur > clip / speed + 0.01) s.hold = s.dur - clip / speed;
    } else {
      s.dur = s.fixDur ?? Math.max(s.dur ?? 0, vd + s.lead + gap);
    }
    s.dur = Math.round(s.dur * FPS) / FPS;
    s.start = t; t += s.dur;
    s.voice = v;
    return s;
  });
}

// ------------------------------------------------------------------ gráficos
function gfx(spec, name) {
  const h = hash(spec.html + spec.w + spec.h);
  const out = path.join(BUILD, 'gfx', `${name}-${h}.png`);
  return { ...spec, out, hash: h };
}

function segGraphics(s, fmt) {
  const L = fmt === '9x16' ? L9 : L16;
  const list = [];
  const lay = s.kind === 'land' ? L.land : L[s.layout ?? (fmt === '9x16' ? 'vertical' : (s.side || s.zooms ? 'left' : 'center'))];
  s.lay = lay;
  if (s.crop) {
    const ar = s.crop[2] / s.crop[3];
    let sw, sh;
    if (fmt === '9x16') { sw = 1000; sh = Math.round(sw / ar); s.lay = { ...lay, screen: [40, Math.round(980 - sh / 2), sw, sh] }; }
    else { sh = 790; sw = Math.round(sh * ar); if (sw > 1700) { sw = 1700; sh = Math.round(sw / ar); } s.lay = { ...lay, screen: [Math.round((1920 - sw) / 2), 50, sw, sh] }; }
    s.lay.screen = s.lay.screen.map((v) => Math.round(v / 2) * 2);
  }
  if (s.kind === 'phone' || s.kind === 'land') {
    const lay = s.lay;
    const [x, y, w, h] = lay.screen;
    s.g_phone = gfx(G.phone({ w: L.W, h: L.H, rect: lay.screen, radius: s.kind === 'land' ? 30 : 40 }), 'phone');
    s.g_mask = gfx(G.mask({ sw: w, sh: h, radius: s.kind === 'land' ? 30 : 40 }), 'mask');
    list.push(s.g_phone, s.g_mask);
    if (s.side && fmt !== '9x16') { s.g_side = gfx(G.side({ ...s.side, x: lay.side.x, width: lay.side.width, w: L.W, h: L.H }), 'side'); list.push(s.g_side); }
    for (const z of s.zooms ?? []) {
      const zr = z.to ?? lay.zoom;
      // destaque na tela do celular (coordenadas css da captura → tela no vídeo)
      const k = w / s.capm.dims.W;
      const hr = [x + z.rect[0] * k, y + z.rect[1] * k, z.rect[2] * k, z.rect[3] * k];
      // a lupa mantém a proporção do recorte
      const ar = z.rect[2] / z.rect[3];
      let zw = zr[2], zh = zw / ar; if (zh > zr[3]) { zh = zr[3]; zw = zh * ar; }
      z.box = [Math.round(zr[0] + (zr[2] - zw) / 2), Math.round(zr[1] + (zr[3] - zh) / 2), Math.round(zw / 2) * 2, Math.round(zh / 2) * 2];
      z.g_hl = gfx(G.highlight({ w: L.W, h: L.H, rect: hr, accent: z.accent ?? G.C.brand }), 'hl');
      z.g_frame = gfx(G.zoomFrame({ w: L.W, h: L.H, rect: z.box, label: z.label, accent: z.accent ?? G.C.brand }), 'zf');
      list.push(z.g_hl, z.g_frame);
    }
    if (s.lower) { s.g_lower = gfx(G.lower({ ...s.lower, w: L.W, h: L.H, ...(fmt === '9x16' ? { x: 60, y: 1700 } : s.kind === 'land' ? { x: 210, y: 900 } : { x: lay.side?.x ?? 1250, y: 900 }) }), 'lower'); list.push(s.g_lower); }
    if (s.speed > 1.2 && !s.noBadge) { const k = s.speed >= 1.75 ? Math.round(s.speed) : Math.round(s.speed * 2) / 2; s.g_badge = gfx(G.badge({ w: L.W, h: L.H, x: x + 16, y: y + h - 70, text: `▶▶ ${String(k).replace('.', ',')}×` }), 'badge'); list.push(s.g_badge); }
    if (s.top && fmt === '9x16') { s.g_top = gfx(G.topBand({ ...s.top }), 'top'); list.push(s.g_top); }
  }
  if (s.kind === 'card') { s.g_main = gfx(G.chapter({ title: s.title, sub: s.sub, num: s.num, accent: s.accent, w: L.W, h: L.H }), 'card'); list.push(s.g_main); }
  if (s.kind === 'logo') { s.g_main = gfx(G.logo({ sub: s.sub, w: L.W, h: L.H, scale: fmt === '9x16' ? 0.8 : 1 }), 'logo'); list.push(s.g_main); }
  if (s.kind === 'cta') { s.g_main = gfx(G.cta({ title: s.title, lines: s.lines, w: L.W, h: L.H, scale: fmt === '9x16' ? 0.68 : 1 }), 'cta'); list.push(s.g_main); }
  if (s.kind === 'still' && s.side) { s.g_side = gfx(G.side({ ...s.side, x: L16.left.side.x, width: L16.left.side.width }), 'side'); list.push(s.g_side); }
  return list;
}

// ------------------------------------------------------------------ render de segmento
function renderSeg(s, fmt, bgVideo, loopLen) {
  const L = fmt === '9x16' ? L9 : L16;
  const key = hash({ s: { ...s, capm: s.capm ? { n: s.capm.name, d: s.capm.duration, m: fs.statSync(s.capm.video).mtimeMs } : null, voice: null }, fmt, v: 7 });
  const out = path.join(BUILD, fmt, `seg${String(s.i).padStart(3, '0')}-${key}.mp4`);
  if (fs.existsSync(out)) return out; // só existe se terminou: grava em .tmp e renomeia
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const tmp = out.replace(/\.mp4$/, '.tmp.mp4');
  const D = s.dur.toFixed(3);
  const inputs = ['-stream_loop', '-1', '-ss', (s.start % loopLen).toFixed(3), '-t', D, '-i', bgVideo];
  const fc = []; let last = '0:v'; let n = 1;
  const add = (args) => { inputs.push(...args); return n++; };
  const fadeA = (t0, d = 0.35) => `fade=in:st=${t0}:d=${d}:alpha=1`;
  const fadeOutA = (t1, d = 0.3) => `fade=out:st=${Math.max(0, t1 - d)}:d=${d}:alpha=1`;
  const ov = (idx, filters, x = 0, y = 0, enable) => {
    const lab = `g${idx}`;
    fc.push(`[${idx}:v]format=rgba${filters ? ',' + filters : ''}[${lab}]`);
    fc.push(`[${last}][${lab}]overlay=${x}:${y}${enable ? `:enable='${enable}'` : ''}:format=auto[o${idx}]`);
    last = `o${idx}`;
  };
  const still = (g) => add(['-loop', '1', '-t', D, '-i', g.out]);
  if (s.kind === 'phone' || s.kind === 'land') {
    const [x, y, w, h] = s.lay.screen;
    const vi = add(['-ss', s.a.toFixed(3), '-t', (s.b - s.a).toFixed(3), '-i', s.capm.video]);
    const mi = add(['-loop', '1', '-t', D, '-i', s.g_mask.out]);
    const pad = s.hold ? `,tpad=stop_mode=clone:stop_duration=${(s.hold + 0.1).toFixed(3)}` : '';
    const sp = s.speed !== 1 ? `setpts=(PTS-STARTPTS)/${s.speed.toFixed(4)},` : 'setpts=PTS-STARTPTS,';
    const zn = s.zooms?.length ?? 0;
    const cr = s.crop ? (() => { const d = s.capm.dims.DSF; const [cx, cy, cw, ch] = s.crop.map((v) => Math.round(v * d / 2) * 2); return `crop=${cw}:${ch}:${cx}:${cy},`; })() : '';
    let base = `[${vi}:v]${cr}fps=${FPS},${sp.slice(0, -1)}${pad},trim=duration=${D},setpts=PTS-STARTPTS`;
    if (zn) { fc.push(`${base},split=${zn + 1}[src]${Array.from({ length: zn }, (_, k) => `[zsrc${k}]`).join('')}`); base = '[src]'; } else base += ',';
    fc.push(`${base}scale=${w}:${h}:flags=lanczos,format=rgba,fade=in:st=0:d=0.3,fade=out:st=${(s.dur - 0.3).toFixed(3)}:d=0.3[scr0]`);
    fc.push(`[${mi}:v]format=gray[msk]`, `[scr0][msk]alphamerge[scr]`);
    fc.push(`[${last}][scr]overlay=${x}:${y}:format=auto[ph]`); last = 'ph';
    ov(still(s.g_phone), '');
    // zooms
    (s.zooms ?? []).forEach((z, k) => {
      const za = z.at < 0 ? Math.max(0, s.dur + z.at) : z.at; const t0 = za, t1 = Math.min(s.dur, za + z.dur);
      const dsf = s.capm.dims.DSF; const sw = s.capm.dims.W * dsf, sh = s.capm.dims.H * dsf;
      const vw = Math.round(sw / 2) * 2; const kx = vw / (s.capm.dims.W * dsf);
      const [cx, cy, cw, ch] = z.rect.map((v) => Math.round(v * dsf * kx));
      const [bx, by, bw, bh] = z.box;
      fc.push(`[zsrc${k}]crop=${cw}:${ch}:${cx}:${cy},scale=${bw}:${bh}:flags=lanczos,format=rgba,${fadeA(t0, 0.3)},${fadeOutA(t1, 0.3)}[z${k}]`);
      fc.push(`[${last}][z${k}]overlay=${bx}:${by}:enable='between(t,${t0},${t1})':format=auto[zo${k}]`); last = `zo${k}`;
      ov(still(z.g_hl), `${fadeA(t0, 0.3)},${fadeOutA(t1, 0.3)}`, 0, 0, `between(t,${t0},${t1})`);
      ov(still(z.g_frame), `${fadeA(t0, 0.3)},${fadeOutA(t1, 0.3)}`, 0, 0, `between(t,${t0},${t1})`);
    });
    if (s.g_side) {
      const t0 = s.sideAt ?? 0.25;
      ov(still(s.g_side), `${fadeA(t0, 0.45)},${fadeOutA(s.dur - 0.05, 0.35)}`, `'if(lt(t,${t0 + 0.45}),40*(1-(t-${t0})/0.45),0)'`, 0);
    }
    if (s.g_lower) { const t0 = s.lowerAt ?? 0.6, t1 = Math.min(s.dur, t0 + (s.lowerDur ?? 5)); ov(still(s.g_lower), `${fadeA(t0, 0.35)},${fadeOutA(t1, 0.35)}`, 0, 0, `between(t,${t0},${t1})`); }
    if (s.g_badge) ov(still(s.g_badge), `${fadeA(0.4, 0.3)},${fadeOutA(s.dur - 0.2, 0.3)}`);
    if (s.g_top) ov(still(s.g_top), `${fadeA(0.1, 0.35)},${fadeOutA(s.dur, 0.3)}`);
  } else if (s.g_main) {
    const t0 = s.kind === 'logo' ? 0.4 : 0.2;
    const zoomIn = s.kind === 'logo' ? 1 : 0;
    ov(still(s.g_main), `${fadeA(t0, s.kind === 'logo' ? 0.8 : 0.4)},${fadeOutA(s.dur - 0.05, 0.4)}`, 0, `'if(lt(t,${t0 + 0.5}),${zoomIn ? 30 : 24}*(1-(t-${t0})/0.5),0)'`);
  } else if (s.kind === 'still') {
    const ii = add(['-loop', '1', '-t', D, '-i', s.image]);
    const [x, y, w, h] = s.rect ?? [120, 90, 1680, 900];
    fc.push(`[${ii}:v]scale=${w}:${h}:force_original_aspect_ratio=decrease:flags=${s.pixel ? 'neighbor' : 'lanczos'},format=rgba,fade=in:st=0:d=0.4:alpha=1,fade=out:st=${(s.dur - 0.4).toFixed(3)}:d=0.4:alpha=1[st]`);
    fc.push(`[${last}][st]overlay=${x}+(${w}-overlay_w)/2:${y}+(${h}-overlay_h)/2[sto]`); last = 'sto';
    if (s.g_side) ov(still(s.g_side), `${fadeA(0.3, 0.45)},${fadeOutA(s.dur, 0.35)}`);
  }
  fc.push(`[${last}]format=yuv420p[vout]`);
  sh([...inputs, '-filter_complex', fc.join(';'), '-map', '[vout]', '-r', String(FPS), '-t', D, '-c:v', 'libx264', '-preset', process.env.GV_PRESET || 'medium', '-crf', process.env.GV_CRF || '17', '-pix_fmt', 'yuv420p', '-an', tmp]);
  fs.renameSync(tmp, out);
  return out;
}

// ------------------------------------------------------------------ áudio
function audioTrack(segs, fmt, opts, outWav) {
  const total = segs.at(-1).start + segs.at(-1).dur;
  const ev = []; // {file, t, vol}
  for (const s of segs) {
    if (s.voice) ev.push({ file: path.join(opts.voiceDir, s.narr + '.wav'), t: s.start + s.lead, vol: 1, voice: true });
    // toques (som de interface sutil) nos instantes de toque da captura
    if (s.capm && opts.uiSounds !== false) {
      for (const m of s.capm.marks) {
        if (m.t < s.a || m.t > s.b) continue;
        const lt = s.start + (m.t - s.a) / s.speed;
        if (m.kind === 'tap') ev.push({ file: opts.sfx.tap, t: lt, vol: 0.55 });
      }
    }
    if (s.kind === 'card' && opts.sfx.whoosh) ev.push({ file: opts.sfx.whoosh, t: s.start + 0.05, vol: 0.5 });
    if (s.kind === 'logo' && opts.sfx.sting) ev.push({ file: opts.sfx.sting, t: s.start + 0.3, vol: 0.8 });
    if (s.g_side && opts.sfx.pop) ev.push({ file: opts.sfx.pop, t: s.start + (s.sideAt ?? 0.25), vol: 0.35 });
    for (const x of s.sfx ?? []) ev.push({ file: opts.sfx[x.name] ?? x.name, t: s.start + x.at, vol: x.vol ?? 0.7 });
  }
  const voiceEv = ev.filter((e) => e.voice), fxEv = ev.filter((e) => !e.voice);
  const mixGroup = (list, out) => {
    if (!list.length) { sh(['-f', 'lavfi', '-t', total.toFixed(3), '-i', 'anullsrc=r=48000:cl=stereo', out]); return; }
    // em lotes para não estourar a linha de comando
    const parts = []; const B = 40;
    for (let k = 0; k < list.length; k += B) {
      const chunk = list.slice(k, k + B); const args = ['-f', 'lavfi', '-t', total.toFixed(3), '-i', 'anullsrc=r=48000:cl=stereo'];
      const fcs = []; chunk.forEach((e, j) => { args.push('-i', e.file); fcs.push(`[${j + 1}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${e.vol},adelay=${Math.round(e.t * 1000)}|${Math.round(e.t * 1000)}[a${j}]`); });
      fcs.push(`[0:a]${chunk.map((_, j) => `[a${j}]`).join('')}amix=inputs=${chunk.length + 1}:normalize=0:duration=first[m]`);
      const po = out.replace(/\.wav$/, `_p${k}.wav`); parts.push(po);
      sh([...args, '-filter_complex', fcs.join(';'), '-map', '[m]', '-t', total.toFixed(3), po]);
    }
    if (parts.length === 1) fs.renameSync(parts[0], out);
    else sh([...parts.flatMap((p) => ['-i', p]), '-filter_complex', `${parts.map((_, j) => `[${j}:a]`).join('')}amix=inputs=${parts.length}:normalize=0:duration=first[m]`, '-map', '[m]', out]);
  };
  const vWav = outWav.replace(/\.wav$/, '_voz.wav'), fWav = outWav.replace(/\.wav$/, '_fx.wav');
  mixGroup(voiceEv, vWav); mixGroup(fxEv, fWav);
  // música em loop com fade final, ducking pela voz (sidechain)
  const mus = opts.music;
  const musVol = opts.musicVol ?? 0.33;
  const fc = [
    `[0:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:${total.toFixed(3)},volume=${musVol},afade=t=in:d=1.2,afade=t=out:st=${Math.max(0, total - 3).toFixed(3)}:d=3[mus]`,
    `[1:a]asplit=2[v1][v2]`,
    `[mus][v1]sidechaincompress=threshold=0.02:ratio=9:attack=60:release=600:makeup=1[duck]`,
    `[duck][v2][2:a]amix=inputs=3:normalize=0:duration=first[mix]`,
  ];
  sh(['-stream_loop', '-1', ...(opts.musicStart ? ['-ss', String(opts.musicStart)] : []), '-i', mus, '-i', vWav, '-i', fWav, '-filter_complex', fc.join(';'), '-map', '[mix]', '-t', total.toFixed(3), outWav]);
  return total;
}

function loudnorm(inWav, outM4a, target = -14) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-i', inWav, '-af', `loudnorm=I=${target}:TP=-1.5:LRA=11:print_format=json`, '-f', 'null', '-'], { encoding: 'utf8' });
  const j = JSON.parse(r.stderr.match(/\{[^{}]*"input_i"[^{}]*\}/)[0]);
  const af = `loudnorm=I=${target}:TP=-1.5:LRA=11:measured_I=${j.input_i}:measured_TP=${j.input_tp}:measured_LRA=${j.input_lra}:measured_thresh=${j.input_thresh}:offset=${j.target_offset}:linear=true,aresample=48000`;
  sh(['-i', inWav, '-af', af, '-c:a', 'aac', '-b:a', '256k', outM4a]);
  return j;
}

// ------------------------------------------------------------------ legendas
const fmtT = (t) => { const ms = Math.max(0, Math.round(t * 1000)); const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
export function captions(segs, maxChars = 42) {
  const cues = [];
  for (const s of segs) {
    if (!s.voice) continue;
    const words = s.voice.text.split(/\s+/).filter(Boolean);
    const bw = s.voice.words; const t0 = s.start + s.lead;
    // tempo de cada palavra original: interpola pela fração de caracteres (o texto falado pode ter palavras diferentes)
    const fr = []; let acc = 0; const tot = words.join(' ').length;
    for (const w of words) { fr.push([acc / tot, (acc + w.length) / tot]); acc += w.length + 1; }
    const bfr = []; let bacc = 0; const btot = bw.reduce((a, w) => a + w.w.length + 1, 0) || 1;
    for (const w of bw) { bfr.push([bacc / btot, (bacc + w.w.length) / btot]); bacc += w.w.length + 1; }
    const at = (f, end) => {
      if (!bw.length) return f * s.voice.dur;
      let k = bfr.findIndex((x) => x[1] >= f); if (k < 0) k = bw.length - 1;
      const [a, b] = bfr[k]; const q = b > a ? Math.min(1, Math.max(0, (f - a) / (b - a))) : 0;
      return end ? bw[k].s + (bw[k].e - bw[k].s) * q : bw[k].s + (bw[k].e - bw[k].s) * q;
    };
    // frases → blocos de até ~1,8 linha
    const sentences = []; let cur = [];
    words.forEach((w, k) => { cur.push(k); if (/[.!?…:]$/.test(w)) { sentences.push(cur); cur = []; } });
    if (cur.length) sentences.push(cur);
    const chunks = [];
    for (const sn of sentences) {
      const len = sn.map((k) => words[k]).join(' ').length;
      const n = Math.max(1, Math.ceil(len / (maxChars * 1.8)));
      if (n === 1) { chunks.push(sn); continue; }
      const target = len / n; let c = []; let cl = 0;
      sn.forEach((k, idx) => {
        c.push(k); cl += words[k].length + 1;
        const left = sn.length - idx - 1;
        const comma = /[,;]$/.test(words[k]);
        if (chunks.length < 1e6 && left > 1 && (cl >= target * (comma ? 0.7 : 1.0))) { chunks.push(c); c = []; cl = 0; }
      });
      if (c.length) { if (c.length <= 2 && chunks.length) chunks[chunks.length - 1].push(...c); else chunks.push(c); }
    }
    for (const ch of chunks) {
      const a = ch[0], b = ch[ch.length - 1];
      const st = at(fr[a][0], false), en = at(fr[b][1], true);
      const gr = ch.map((k) => words[k]); let text = gr.join(' ');
      if (text.length > maxChars) {
        let best = 0, bd = 1e9, acc2 = 0;
        for (let k = 0; k < gr.length - 1; k++) { acc2 += gr[k].length + 1; const d = Math.abs(acc2 - text.length / 2) - (/[,;]$/.test(gr[k]) ? 6 : 0); if (d < bd) { bd = d; best = k; } }
        text = gr.slice(0, best + 1).join(' ') + '\n' + gr.slice(best + 1).join(' ');
      }
      cues.push({ s: t0 + st, e: t0 + en + 0.3, text });
    }
  }
  for (let k = 0; k < cues.length - 1; k++) cues[k].e = Math.min(cues[k].e, cues[k + 1].s - 0.04);
  return cues;
}
export const toSrt = (cues) => cues.map((c, i) => `${i + 1}\n${fmtT(c.s)} --> ${fmtT(c.e)}\n${c.text}\n`).join('\n');
function toAss(cues, fmt) {
  const W = fmt === '9x16' ? 1080 : 1920, H = fmt === '9x16' ? 1920 : 1080;
  const fs_ = fmt === '9x16' ? 54 : 46, mv = fmt === '9x16' ? 210 : 44;
  const t = (x) => { const cs = Math.round(x * 100); return `${Math.floor(cs / 360000)}:${String(Math.floor(cs / 6000) % 60).padStart(2, '0')}:${String(Math.floor(cs / 100) % 60).padStart(2, '0')}.${String(cs % 100).padStart(2, '0')}`; };
  return `[Script Info]\nScriptType: v4.00+\nPlayResX: ${W}\nPlayResY: ${H}\nWrapStyle: 2\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\nStyle: Default,Atkinson Hyperlegible,${fs_},&H00FFF6F3,&H00FFFFFF,&H00201310,&HD0201310,-1,0,0,0,100,100,0,0,3,14,0,2,80,80,${mv},1\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n` +
    cues.map((c) => `Dialogue: 0,${t(c.s)},${t(c.e)},Default,,0,0,0,,${c.text.replace(/\n/g, '\\N')}`).join('\n') + '\n';
}
export function ensureFonts() {
  const dir = path.join(WORK, 'fonts'); const ttf = path.join(dir, 'AtkinsonHyperlegible-Bold.ttf');
  if (fs.existsSync(ttf)) return dir;
  fs.mkdirSync(dir, { recursive: true });
  const src = path.resolve(ROOT, '..', '..', 'node_modules/@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-700-normal.woff');
  execFileSync('python', ['-c', `from fontTools.ttLib import TTFont; f=TTFont(r'${src}'); f.flavor=None; f.save(r'${ttf}')`]);
  return dir;
}

// ------------------------------------------------------------------ montagem
export async function build(name, edl, opts) {
  const fmt = opts.fmt ?? '16x9';
  const voiceDir = path.join(WORK, 'voz', name); fs.mkdirSync(voiceDir, { recursive: true });
  const voices = opts.roteiro ? synthVoices(voiceLines(opts.roteiro), voiceDir) : {};
  let segs = plan(edl, voices, opts.plan);
  if (opts.preview) { // prévia: só alguns segmentos
    const keep = new Set(opts.preview); segs = plan(edl.filter((_, i) => keep.has(i)), voices, opts.plan);
  }
  const gl = segs.flatMap((s) => segGraphics(s, fmt));
  await G.render(gl);
  const bg = path.join(ROOT, 'build', fmt === '9x16' ? 'fundo_9x16.mp4' : 'fundo_16x9.mp4');
  const loopLen = 12;
  const files = [];
  for (const s of segs) { process.stdout.write(`\r[${name}] segmento ${s.i + 1}/${edl.length}   `); files.push(renderSeg(s, fmt, bg, loopLen)); }
  process.stdout.write('\n');
  const dir = path.join(WORK, 'out', name); fs.mkdirSync(dir, { recursive: true });
  const list = path.join(dir, 'concat.txt');
  fs.writeFileSync(list, files.map((f) => `file '${f.replace(/\\/g, '/')}'`).join('\n'));
  const vid = path.join(dir, 'video.mp4');
  sh(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', vid]);
  const wav = path.join(dir, 'mix.wav');
  audioTrack(segs, fmt, { voiceDir, ...opts }, wav);
  const aac = path.join(dir, 'audio.m4a');
  const ln = loudnorm(wav, aac, opts.lufs ?? -14);
  const outDir = opts.outDir ?? path.join(ROOT, 'saida'); fs.mkdirSync(outDir, { recursive: true });
  const final = path.join(outDir, `${name}.mp4`);
  sh(['-i', vid, '-i', aac, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'copy', '-movflags', '+faststart', '-shortest', final]);
  const cues = captions(segs, fmt === '9x16' ? 28 : 42);
  fs.writeFileSync(path.join(outDir, `${name}.srt`), toSrt(cues));
  if (opts.burn) {
    const ass = path.join(dir, 'legendas.ass'); fs.writeFileSync(ass, toAss(cues, fmt));
    const fd = ensureFonts();
    const esc = (p) => p.replace(/\\/g, '/').replace(/:/g, '\\:');
    sh(['-i', final, '-vf', `subtitles='${esc(ass)}':fontsdir='${esc(fd)}'`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-c:a', 'copy', '-movflags', '+faststart', path.join(outDir, `${name}_legendado.mp4`)]);
  }
  // capítulos (para a descrição do YouTube)
  const chapters = segs.filter((s) => s.chapter).map((s) => ({ t: s.start, title: s.chapter }));
  const meta = { name, duration: segs.at(-1).start + segs.at(-1).dur, loudnorm: ln, chapters, segments: segs.map((s) => ({ i: s.i, kind: s.kind, cap: s.cap, start: +s.start.toFixed(2), dur: s.dur, speed: s.speed, narr: s.narr })) };
  fs.writeFileSync(path.join(outDir, `${name}.json`), JSON.stringify(meta, null, 1));
  return meta;
}
