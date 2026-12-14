/**
 * Conteúdo MonoGame no modo Rápido, sem o MGCB: lê o Content.mgcb e prepara o que o
 * RawContentManager dos runners carrega (native/monogame-runner/RawContent.cs).
 *  - texturas (.png .jpg .bmp .gif), sons (.wav) e músicas (.ogg .mp3): vão como estão;
 *  - .spritefont: rasterizado aqui com Canvas num atlas (.gamefont.png + .gamefont.json);
 *  - .fx, modelos e processadores próprios: não há como gerar o .xnb sem o MGCB, a IDE avisa.
 */
import type { ProjectContext } from '../../core/types';

export interface ContentEntry { file: string; importer: string; processor: string; params: Record<string, string> }

export function parseMgcb(text: string): ContentEntry[] {
  const out: ContentEntry[] = [];
  let cur: Partial<ContentEntry> & { params: Record<string, string> } = { params: {} };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith('#begin ')) cur = { params: {} };
    else if (line.startsWith('/importer:')) cur.importer = line.slice(10);
    else if (line.startsWith('/processor:')) cur.processor = line.slice(11);
    else if (line.startsWith('/processorParam:')) { const [k, v] = line.slice(16).split('='); cur.params[k] = v ?? ''; }
    else if (line.startsWith('/build:')) { out.push({ file: line.slice(7).split(';')[0].replace(/\\/g, '/'), importer: cur.importer ?? '', processor: cur.processor ?? '', params: cur.params }); cur = { params: {} }; }
    else if (line.startsWith('/copy:')) out.push({ file: line.slice(6).replace(/\\/g, '/'), importer: 'copy', processor: 'copy', params: {} });
  }
  return out;
}

interface FontDesc { name: string; size: number; spacing: number; style: string; chars: number[]; defaultChar: number | null }

function parseSpriteFont(xml: string): FontDesc {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const t = (sel: string) => doc.querySelector(sel)?.textContent?.trim() ?? '';
  const ch = (s: string) => {
    const m = /^&#(x?)([0-9a-f]+);$/i.exec(s);
    return m ? parseInt(m[2], m[1] ? 16 : 10) : s.codePointAt(0) ?? 32;
  };
  const chars = new Set<number>();
  doc.querySelectorAll('CharacterRegion').forEach((r) => {
    const a = ch(r.querySelector('Start')?.textContent?.trim() ?? ' '), b = ch(r.querySelector('End')?.textContent?.trim() ?? '~');
    for (let c = a; c <= b && c - a < 4096; c++) chars.add(c);
  });
  if (!chars.size) for (let c = 32; c <= 126; c++) chars.add(c);
  const def = t('DefaultCharacter');
  return { name: t('FontName') || 'Arial', size: Number(t('Size')) || 12, spacing: Number(t('Spacing')) || 0, style: t('Style') || 'Regular', chars: [...chars].sort((x, y) => x - y), defaultChar: def ? ch(def) : null };
}

let fontSeq = 0;

/** rasteriza um .spritefont: atlas PNG + JSON com glyphs [char, x,y,w,h, cropX,cropY,cropW,cropH, A,B,C] */
export async function rasterizeFont(xml: string, dir: string, project: ProjectContext, files: Set<string>): Promise<{ png: Uint8Array; json: Uint8Array; family: string }> {
  const d = parseSpriteFont(xml);
  let family = d.name;
  // FontName pode ser um .ttf/.otf ao lado do .spritefont
  const local = [d.name, d.name + '.ttf', d.name + '.otf'].map((n) => (dir ? dir + '/' : '') + n).find((p) => files.has(p));
  if (local) {
    family = `gameide-font-${++fontSeq}`;
    const face = new FontFace(family, await project.readBinary(local) as BufferSource);
    await face.load();
    (document.fonts as unknown as { add(f: FontFace): void }).add(face);
  }
  const px = Math.max(1, Math.round(d.size * 96 / 72)); // o MGCB usa 96 dpi
  const weight = /bold/i.test(d.style) ? 'bold ' : '', italic = /italic/i.test(d.style) ? 'italic ' : '';
  const font = `${italic}${weight}${px}px "${family}"`;
  const probe = new OffscreenCanvas(8, 8).getContext('2d')!;
  probe.font = font;
  const m = probe.measureText('Hg');
  const ascent = Math.ceil(m.fontBoundingBoxAscent ?? m.actualBoundingBoxAscent ?? px * 0.8);
  const descent = Math.ceil(m.fontBoundingBoxDescent ?? m.actualBoundingBoxDescent ?? px * 0.2);
  const lineH = ascent + descent;
  const glyphs = d.chars.map((c) => {
    const s = String.fromCodePoint(c);
    const g = probe.measureText(s);
    const left = Math.floor(-g.actualBoundingBoxLeft), right = Math.ceil(g.actualBoundingBoxRight);
    const w = Math.max(1, right - left);
    return { c, s, left, w, advance: g.width };
  });
  // empacota em linhas de até 1024 px
  const W = 1024, pad = 1;
  let x = pad, y = pad;
  const placed = glyphs.map((g) => {
    if (x + g.w + pad > W) { x = pad; y += lineH + pad; }
    const at = { ...g, x, y };
    x += g.w + pad;
    return at;
  });
  const H = Math.max(1, y + lineH + pad);
  const canvas = new OffscreenCanvas(W, H);
  const ctx = canvas.getContext('2d')!;
  ctx.font = font; ctx.fillStyle = '#fff'; ctx.textBaseline = 'alphabetic';
  for (const g of placed) ctx.fillText(g.s, g.x - g.left, g.y + ascent);
  const png = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer());
  const json = {
    lineSpacing: lineH, spacing: d.spacing, defaultCharacter: d.defaultChar,
    glyphs: placed.map((g) => [g.c, g.x, g.y, g.w, lineH, 0, 0, g.w, lineH, g.left, g.w, Math.round((g.advance - g.left - g.w) * 100) / 100]),
  };
  return { png, json: new TextEncoder().encode(JSON.stringify(json)), family: local ? local : d.name };
}

/** arquivos de Content/ prontos para o runner + avisos do que não dá para converter */
export async function prepareContent(project: ProjectContext, log: (l: string, level?: 'warn' | 'info') => void): Promise<Record<string, Uint8Array>> {
  const all = await project.listFiles();
  const files = new Set(all);
  const out: Record<string, Uint8Array> = {};
  for (const mgcbPath of all.filter((f) => /\.mgcb$/i.test(f) && !/(^|\/)(bin|obj)\//.test(f))) {
    const dir = mgcbPath.includes('/') ? mgcbPath.slice(0, mgcbPath.lastIndexOf('/')) : '';
    const entries = parseMgcb(await project.readText(mgcbPath));
    const unsupported: string[] = [];
    let fonts = 0, raw = 0;
    for (const e of entries) {
      const src = (dir ? dir + '/' : '') + e.file;
      if (!files.has(src)) { log(`Content.mgcb cita ${e.file}, que não existe no projeto`, 'warn'); continue; }
      if (/\.spritefont$/i.test(e.file)) {
        const r = await rasterizeFont(await project.readText(src), src.includes('/') ? src.slice(0, src.lastIndexOf('/')) : '', project, files);
        const base = src.replace(/\.spritefont$/i, '');
        out[base + '.gamefont.png'] = r.png; out[base + '.gamefont.json'] = r.json; fonts++;
        log(`Fonte ${e.file} rasterizada (${r.family})`, 'info');
      } else if (/\.(png|jpe?g|bmp|gif|wav|ogg|mp3)$/i.test(e.file) || e.importer === 'copy') {
        out[src] = await project.readBinary(src); raw++;
      } else unsupported.push(e.file);
    }
    log(`Conteúdo (${mgcbPath}): ${raw} arquivos originais, ${fonts} fonte(s) convertida(s)`, 'info');
    if (unsupported.length) log(`Sem conversão no modo Rápido (precisam do MGCB, use o modo Avançado): ${unsupported.join(', ')}. Content.Load desses itens vai falhar no jogo.`, 'warn');
  }
  return out;
}
