import { VFS } from '../../core/fs';
import type { ExtensionContext, FileTemplate, SceneDocument } from '../../core/types';
import { h, icon } from '../../ui/dom';
import { allObjects } from './model';
import { parseExports } from './exports';

export interface CodegenResult { files: FileTemplate[]; usage: string; framework: string; scenePath: string }

/**
 * Calls the scene code generator of the project's framework and writes the
 * generated files. Returns null (after telling the user) when the framework
 * has no generator or generation fails.
 */
export async function runCodegen(ctx: ExtensionContext, scene: SceneDocument, scenePath: string, persist = true): Promise<CodegenResult | null> {
  const manifest = ctx.project.manifest;
  const pctx = ctx.project.context();
  if (!manifest || !pctx) { ctx.notify.warn('Nenhum projeto aberto'); return null; }
  if ((scene as any).generateCode === false) return null; // "só dados": o jogo lê o JSON com o loader
  const fw = ctx.registry.frameworks.get(manifest.framework);
  const cg = fw?.sceneCodegen;
  if (!cg) {
    ctx.notify.warn(`${fw?.name ?? manifest.framework} ainda não tem gerador de código de cena. A cena foi salva em JSON (${scenePath}) e pode ser lida pelo seu código.`);
    return null;
  }
  try {
    const clone: SceneDocument = JSON.parse(JSON.stringify(scene));
    const fields = new Map<string, ReturnType<typeof parseExports>>();
    for (const o of allObjects(clone)) {
      if (!o.script) continue;
      if (!fields.has(o.script)) {
        const text = await ctx.fs.readText(ctx.project.abs(o.script)).catch(() => '');
        fields.set(o.script, parseExports(text));
      }
      for (const field of fields.get(o.script)!) o.props[field.key] ??= field.value;
    }
    const files = await cg.generate(clone, scenePath, pctx);
    if (persist) for (const f of files) {
      const rel = f.path.replace(/^\/+/, '');
      if (rel === scenePath) continue; // never let a generator clobber the scene itself
      await ctx.fs.write(ctx.project.abs(rel), f.content);
    }
    return { files, usage: cg.usage(clone, scenePath), framework: fw!.name, scenePath };
  } catch (e: any) {
    console.error(e);
    ctx.notify.error(`Erro ao gerar código da cena: ${e?.message ?? e}`);
    return null;
  }
}

export function showUsage(ctx: ExtensionContext, r: CodegenResult) {
  ctx.workbench.sheet(`Código da cena · ${r.framework}`, (el, close) => {
    const code = h('pre', { class: 'se-code' }, r.usage);
    const copy = h('button', { class: 'btn small primary pixel', onclick: async () => {
      try { await navigator.clipboard.writeText(r.usage); copy.replaceChildren(icon('check'), 'Copiado'); }
      catch { const sel = getSelection(); const rg = document.createRange(); rg.selectNodeContents(code); sel?.removeAllRanges(); sel?.addRange(rg); ctx.notify.info('Selecionado: use copiar do sistema'); }
    } }, icon('copy'), 'Copiar');
    el.append(
      h('p', { class: 'muted', style: { margin: '6px 0' } }, 'Cole no seu código para carregar a cena:'),
      code,
      h('div', { class: 'se-row', style: { margin: '8px 0 14px' } }, copy),
      h('p', { class: 'muted', style: { margin: '6px 0' } }, `Arquivos gerados (${r.files.length}):`),
      ...r.files.map((f) => h('div', { class: 'se-list-item', onclick: () => { close(); void ctx.workbench.openFile(f.path.replace(/^\/+/, '')); } },
        icon('file'), h('span', { class: 'nm' }, VFS.basename(f.path), h('small', null, f.path)), h('span', { class: 'muted' }, icon('right')))),
    );
  });
}

/** paths the framework's generator would write for this scene that exist in the project now */
export async function generatedFiles(ctx: ExtensionContext, scene: SceneDocument, scenePath: string): Promise<string[]> {
  const fw = ctx.project.manifest ? ctx.registry.frameworks.get(ctx.project.manifest.framework) : undefined;
  const pctx = ctx.project.context();
  if (!fw?.sceneCodegen || !pctx) return [];
  try {
    const files = await fw.sceneCodegen.generate(JSON.parse(JSON.stringify(scene)), scenePath, pctx);
    // files other scenes still generate (shared helpers such as a common base class) must stay
    const shared = new Set<string>();
    for (const other of (await pctx.listFiles()).filter((f) => /\.scene\.json$/i.test(f) && f !== scenePath)) {
      try {
        const d = JSON.parse(await pctx.readText(other));
        if (d?.generateCode === false) continue;
        for (const g of await fw.sceneCodegen.generate(d, other, pctx)) shared.add(g.path.replace(/^\/+/, ''));
      } catch { /* ignore broken scenes */ }
    }
    const out: string[] = [];
    for (const f of files) {
      const rel = f.path.replace(/^\/+/, '');
      if (rel !== scenePath && !shared.has(rel) && await ctx.fs.exists(ctx.project.abs(rel))) out.push(rel);
    }
    return out;
  } catch { return []; }
}
