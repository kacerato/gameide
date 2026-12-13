import type { Disposable, ExtensionContext } from '../../core/types';
import { fill, h } from '../../ui/dom';
import { baseOf, canvasToPng, copyText, dirOf, loadImage, readBytes, readText, resolveFrom, sibling, stem, writeChecked, writeFile } from '../asset-kit/io';
import { loadCode } from '../asset-kit/codegen';
import { frameworkKind } from '../asset-kit/io';
import { checkField, colorField, injectStyles, intField, section, selectField, textField } from '../asset-kit/ui';
import { CHARSETS, drawBMText, generateBMFont, parseFnt, writeFnt, type GenOptions } from './bmfont';

let fontSeq = 0;

/** TTF/OTF/WOFF preview + bitmap font generator. */
export function openFontEditor(el: HTMLElement, file: string, ctx: ExtensionContext): Disposable {
  injectStyles();
  const family = `gameide-font-${++fontSeq}`;
  let face: FontFace | null = null;
  let sample = 'O rápido jacaré pulou sobre 12 caixas!';
  const opts: GenOptions = { family, face: stem(file), size: 32, chars: CHARSETS['ASCII + português'], padding: 1, spacing: 1, color: '#ffffff', outline: 0, outlineColor: '#000000', pixel: false, maxWidth: 1024 };
  let charsetName = 'ASCII + português';
  const root = h('div', { class: 'ak-root' });
  const body = h('div', { class: 'scroll', style: { flex: '1', minHeight: '0' } });
  root.append(body);
  el.append(root);

  const previewBox = h('div', { style: { padding: '8px 12px' } });
  const genPreview = h('div', { style: { overflow: 'auto', maxHeight: '40dvh', background: 'var(--ink)', border: '1px solid var(--line)', borderRadius: 'var(--r)' } });

  function renderPreview() {
    if (!face) return;
    fill(previewBox, ...[12, 16, 24, 32, 48, 72].map((s) => h('div', { style: { fontFamily: `"${family}"`, fontSize: s + 'px', lineHeight: '1.25', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, h('small', { class: 'muted', style: { fontFamily: 'var(--mono)', fontSize: '11px', marginRight: '8px' } }, String(s)), sample)));
  }

  const genBtn = h('button', { class: 'btn primary', onclick: () => void doGenerate() }) as HTMLButtonElement;
  function generatePreview(): ReturnType<typeof generateBMFont> | null {
    genBtn.textContent = `Gerar ${stem(file)}-${opts.size}.fnt`;
    if (!face) return null;
    const res = generateBMFont(opts);
    res.canvas.style.imageRendering = opts.pixel ? 'pixelated' : 'auto';
    res.canvas.style.display = 'block';
    fill(genPreview, res.canvas);
    return res;
  }

  async function doGenerate() {
    const res = generatePreview();
    if (!res) return;
    const base = `${stem(file)}-${opts.size}`;
    const png = sibling(file, base + '.png'), fnt = sibling(file, base + '.fnt');
    if (await ctx.fs.exists(ctx.project.abs(fnt)) && !(await ctx.notify.confirm(`Substituir ${fnt}?`, 'Substituir'))) return;
    // page first: a .fnt must never point at a missing image
    await writeFile(ctx, png, await canvasToPng(res.canvas));
    await writeFile(ctx, fnt, writeFnt(res.font, baseOf(png), opts));
    ctx.notify.info(`Gerado ${baseOf(fnt)} + ${baseOf(png)} (${res.font.chars.size} glifos, ${res.font.scaleW}×${res.font.scaleH})`, { label: 'Abrir', run: () => void ctx.workbench.openFile(fnt) });
  }

  function render() {
    const glyphs = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(38px, 1fr))', gap: '4px', fontFamily: `"${family}"`, fontSize: '22px' } },
      ...[...new Set([...opts.chars])].filter((c) => c.trim()).map((c) => h('div', { style: { textAlign: 'center', background: 'var(--ink)', borderRadius: 'var(--r)', padding: '4px 0' }, title: `U+${c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}` }, c)));
    const code = loadCode(frameworkKind(ctx), file);
    fill(body,
      section(`Fonte: ${baseOf(file)}`,
        textField('Texto de exemplo', () => sample, (v) => { sample = v || sample; renderPreview(); }),
        previewBox),
      section('Gerar bitmap font (.fnt BMFont + PNG)',
        intField('Tamanho (px)', () => opts.size, (v) => { opts.size = v; generatePreview(); }, 4, 256),
        selectField('Caracteres', Object.keys(CHARSETS).map((k) => ({ value: k, label: k })).concat([{ value: 'custom', label: 'Personalizado…' }]), () => charsetName, async (v) => {
          if (v === 'custom') { const t = await ctx.notify.prompt('Caracteres a incluir', opts.chars); if (t) { opts.chars = t; charsetName = 'custom'; } }
          else { charsetName = v; opts.chars = CHARSETS[v]; }
          render(); generatePreview();
        }),
        colorField('Cor', () => opts.color, (v) => { opts.color = v; generatePreview(); }),
        intField('Contorno (px)', () => opts.outline, (v) => { opts.outline = v; generatePreview(); }, 0, 16),
        colorField('Cor do contorno', () => opts.outlineColor, (v) => { opts.outlineColor = v; generatePreview(); }),
        intField('Preenchimento (px)', () => opts.padding, (v) => { opts.padding = v; generatePreview(); }, 0, 16),
        intField('Espaço entre glifos', () => opts.spacing, (v) => { opts.spacing = v; generatePreview(); }, 0, 16),
        checkField('Pixel art (sem antialias)', () => opts.pixel, (v) => { opts.pixel = v; generatePreview(); }),
        h('div', { class: 'ak-row', style: { margin: '8px 0' } },
          genBtn),
        genPreview),
      section('Glifos', glyphs),
      section('Código de carregamento', h('button', { class: 'btn small', style: { marginBottom: '6px' }, onclick: () => void copyText(ctx, code) }, 'Copiar'), h('pre', { class: 'ak-code' }, code)),
    );
    renderPreview();
    generatePreview();
  }

  (async () => {
    try {
      const bytes = await readBytes(ctx, file);
      face = new FontFace(family, bytes.slice().buffer as ArrayBuffer);
      await face.load();
      document.fonts.add(face);
      render();
    } catch (e: any) {
      fill(body, h('div', { class: 'ak-empty' }, h('b', null, 'Não foi possível carregar a fonte'), h('span', { class: 'ak-err' }, String(e?.message ?? e))));
    }
  })();

  return { dispose() { if (face) document.fonts.delete(face); root.remove(); } };
}

/** BMFont (.fnt) viewer: page image + rendered sample text. */
export function openFntViewer(el: HTMLElement, file: string, ctx: ExtensionContext): Disposable {
  injectStyles();
  const root = h('div', { class: 'ak-root' });
  const body = h('div', { class: 'scroll', style: { flex: '1', minHeight: '0' } });
  root.append(body);
  el.append(root);
  let sample = 'Olá, mundo! 0123456789';
  let scale = 2;

  (async () => {
    try {
      const f = parseFnt(await readText(ctx, file));
      const pages = await Promise.all(f.pages.map(async (p) => { try { return await loadImage(ctx, resolveFrom(file, p)); } catch { return undefined; } }));
      const canvas = h('canvas', { style: { display: 'block', imageRendering: 'pixelated', maxWidth: '100%' } }) as HTMLCanvasElement;
      const draw = () => {
        const g0 = canvas.getContext('2d')!;
        const lines = sample.split('\n').length;
        g0.font = '1px sans-serif';
        canvas.width = Math.max(40, Math.ceil(drawBMText(g0, f, [], sample, 0, 0, scale)) + 16);
        canvas.height = Math.ceil(f.lineHeight * scale * lines) + 16;
        const g = canvas.getContext('2d')!;
        g.imageSmoothingEnabled = false;
        drawBMText(g, f, pages, sample, 8, 8, scale);
      };
      const render = () => {
        draw();
        fill(body,
          section(`${f.face || baseOf(file)} · ${f.size}px · ${f.chars.size} glifos`,
            textField('Texto', () => sample, (v) => { sample = v; draw(); }),
            intField('Escala', () => scale, (v) => { scale = v; draw(); }, 1, 8),
            h('div', { style: { background: 'var(--ink)', border: '1px solid var(--line)', borderRadius: 'var(--r)', overflow: 'auto', marginTop: '6px' } }, canvas),
            pages.some((p) => !p) && h('p', { class: 'ak-err' }, `Página não encontrada: ${f.pages.map((p) => resolveFrom(file, p)).join(', ')} (pasta ${dirOf(file) || '/'})`)),
          section('Página de textura', ...pages.filter(Boolean).map((p) => { const c = h('canvas', { width: (p as ImageBitmap).width, height: (p as ImageBitmap).height, style: { maxWidth: '100%', imageRendering: 'pixelated', background: '#0006' } }) as HTMLCanvasElement; c.getContext('2d')!.drawImage(p!, 0, 0); return c; })),
          section('Código de carregamento', h('pre', { class: 'ak-code' }, loadCode(frameworkKind(ctx), file))));
      };
      render();
    } catch (e: any) {
      fill(body, h('div', { class: 'ak-empty' }, h('b', null, 'Arquivo .fnt inválido'), h('span', { class: 'ak-err' }, String(e?.message ?? e))));
    }
  })();
  return { dispose: () => root.remove() };
}
