import JSZip from 'jszip';
import type { BuildTarget } from '../../core/types';
import { fmtBytes } from './client';

/** converte "build/, *.love, secrets/*.jks" em teste de caminho */
export function excludeMatcher(patterns: string): (path: string) => boolean {
  const rx = patterns.split(/[,\n]/).map((p) => p.trim()).filter(Boolean).map((p) => {
    const dir = p.endsWith('/');
    const body = p.replace(/\/$/, '').replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '§').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]').replace(/§/g, '.*');
    const anchored = p.includes('/') && !dir ? `^${body}$` : `(^|/)${body}${dir ? '(/|$)' : '$'}`;
    return new RegExp(anchored, 'i');
  });
  return (path) => rx.some((r) => r.test(path));
}

/** Alvo universal: exporta os arquivos do projeto como .zip. */
export const zipTarget: BuildTarget = {
  id: 'export-zip',
  label: 'Exportar projeto (.zip)',
  platform: 'any',
  format: 'zip',
  mode: 'in-app',
  options: [
    { key: 'exclude', label: 'Excluir também', type: 'string', default: '', help: 'Além da lista "Excluir do pacote" do projeto. Padrões separados por vírgula.' },
    { key: 'includeManifest', label: 'Incluir gameide.json', type: 'boolean', default: true },
    { key: 'level', label: 'Compressão', type: 'select', default: 'normal', options: ['nenhuma', 'normal', 'máxima'] },
  ],
  async build(ctx) {
    const p = ctx.project;
    const exclude = excludeMatcher(String(ctx.options.exclude ?? ''));
    const files = (await p.listFiles()).filter((f) => !exclude(f) && (ctx.options.includeManifest !== false || f !== 'gameide.json'));
    if (!files.length) throw new Error('Nenhum arquivo para exportar (todos excluídos?)');
    ctx.log(`${files.length} arquivo(s) no pacote`);
    const zip = new JSZip();
    for (let i = 0; i < files.length; i++) {
      if (ctx.signal.aborted) throw new DOMException('Cancelado', 'AbortError');
      zip.file(files[i], await p.readBinary(files[i]));
      ctx.progress((i + 1) / files.length * 0.4, `Lendo ${files[i]}`);
    }
    const level = ctx.options.level === 'máxima' ? 9 : 6;
    const data = await zip.generateAsync(
      { type: 'blob', compression: ctx.options.level === 'nenhuma' ? 'STORE' : 'DEFLATE', compressionOptions: { level }, mimeType: 'application/zip' },
      (m) => { ctx.progress(0.4 + (m.percent / 100) * 0.6, m.currentFile ? `Compactando ${m.currentFile}` : 'Compactando'); },
    );
    if (ctx.signal.aborted) throw new DOMException('Cancelado', 'AbortError');
    const base = (p.manifest.name || 'projeto').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w\-]+/g, '-').replace(/^-+|-+$/g, '') || 'projeto';
    const version = String(ctx.options.version ?? p.manifest.version ?? '0.1.0');
    ctx.log(`Pacote gerado: ${fmtBytes(data.size)}`);
    return [{ name: `${base}-${version}.zip`, data, mime: 'application/zip' }];
  },
};
