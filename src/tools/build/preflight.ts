import type { BuildTarget, ProjectContext } from '../../core/types';
import { h, icon } from '../../ui/dom';

export const PLAY_API = 36; // Celulares e tablets. Regra em vigor desde 31/08/2026.
const HELP = {
  target: 'https://support.google.com/googleplay/android-developer/answer/11926878?hl=pt-BR',
  bundle: 'https://developer.android.com/guide/app-bundle?hl=pt-br',
  version: 'https://developer.android.com/studio/publish/versioning?hl=pt-br',
  alignment: 'https://developer.android.com/guide/practices/page-sizes?hl=pt-br',
};
type Level = 'ok' | 'warning' | 'error';
interface Check { title: string; detail: string; level: Level; help?: string }
export interface AndroidFacts {
  minSdk?: number;
  targetSdk?: number;
  permissions: Set<string>;
  manifest: boolean;
  native: number;
  misaligned: string[];
  unknown: string[];
}

/** Check the 64-bit ELF LOAD segments. Final APK ZIP offsets still need zipalign. */
export function pageAlignment(data: Uint8Array): 'aligned' | 'misaligned' | 'unknown' {
  if (data.length < 64) return 'unknown';
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  if (view.getUint32(0) !== 0x7f454c46 || data[4] !== 2 || data[5] !== 1) return 'unknown';
  const table = Number(view.getBigUint64(32, true));
  const size = view.getUint16(54, true), count = view.getUint16(56, true);
  if (size < 56 || table < 64 || table + size * count > data.length) return 'unknown';
  let loads = 0;
  for (let i = 0; i < count; i++) {
    const pos = table + i * size;
    if (view.getUint32(pos, true) !== 1) continue;
    loads++;
    const alignment = view.getBigUint64(pos + 48, true);
    if (alignment < 16384n || (alignment & (alignment - 1n)) !== 0n ||
        (view.getBigUint64(pos + 8, true) - view.getBigUint64(pos + 16, true)) % 16384n !== 0n) return 'misaligned';
  }
  return loads ? 'aligned' : 'unknown';
}

export async function inspectAndroid(project: ProjectContext): Promise<AndroidFacts> {
  const facts: AndroidFacts = { permissions: new Set(), manifest: false, native: 0, misaligned: [], unknown: [] };
  for (const file of await project.listFiles()) {
    if (/^(builds?|\.git|obj|bin)\//i.test(file)) continue;
    if (/\.so$/i.test(file) && !/\/(?:armeabi-v7a|x86)\//i.test('/' + file)) {
      const status = pageAlignment(await project.readBinary(file));
      facts.native++;
      if (status !== 'aligned') facts[status].push(file);
    }
    if (!/(?:^|\/)(?:AndroidManifest\.xml|build\.gradle(?:\.kts)?|build\.settings|[^/]+\.csproj)$/i.test(file)) continue;
    const source = (await project.readText(file)).replace(/<!--[\s\S]*?-->|^\s*(?:\/\/|--)[^\n]*/gm, '');
    if (/AndroidManifest\.xml$/i.test(file) && /<manifest\b/.test(source)) facts.manifest = true;
    const min = source.match(/(?:\bminSdk(?:Version)?|<SupportedOSPlatformVersion)\s*(?:[=>]\s*)?["']?(\d+)/i);
    const target = source.match(/\btargetSdk(?:Version)?\s*(?:=\s*)?["']?(\d+)/i);
    if (min) facts.minSdk = Number(min[1]);
    if (target) facts.targetSdk = Number(target[1]);
    for (const match of source.matchAll(/["'](android\.permission\.[A-Z_0-9]+)["']|<uses-permission(?:-sdk-\d+)?\s+[^>]*?android:name\s*=\s*["']([^"']+)["']/g)) {
      facts.permissions.add(match[1] ?? match[2]);
    }
  }
  return facts;
}

type Options = Record<string, unknown>;
export function checkPlayStore(t: BuildTarget, values: Options, facts: AndroidFacts, keyState: 'validated' | 'missing' | 'unverified'): Check[] {
  const list: Check[] = [];
  const add = (title: string, level: Level, detail: string, help?: string) => list.push({title, level, detail, help});
  const min = Number(values.minSdkVersion ?? facts.minSdk), target = Number(values.targetSdkVersion ?? facts.targetSdk);
  const validApi = (n:number) => Number.isInteger(n) && n > 0;
  const code = Number(values.versionCode), previous = Number(values.lastPublishedCode ?? 0);
  const id = String(values.packageId ?? '').trim();
  const bundle = t.format === 'aab';
  add('Pacote de publicação', bundle ? 'ok' : 'error',
    bundle ? 'Android App Bundle (.aab)' : 'Use o alvo AAB para publicar um jogo novo. APK serve para testes.', HELP.bundle);
  const validId = /^[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_]*)+$/.test(id);
  add('Identificador', !validId ? 'error' : /^(com\.example|com\.gameide)\./i.test(id) ? 'warning' : 'ok',
    !validId ? 'Informe um ID válido, como com.estudio.meujogo.' : /^(com\.example|com\.gameide)\./i.test(id) ? 'Confirme se ' + id + ' pertence ao seu estúdio.' : id);
  const validCode = Number.isInteger(code) && code > 0 && code <= 2100000000;
  const validPrevious = Number.isInteger(previous) && previous >= 0 && previous < code;
  add('Código da versão', validCode && validPrevious ? 'ok' : 'error',
    !validCode ? 'Use um inteiro de 1 a 2100000000.' : !validPrevious ? 'O versionCode precisa superar o último código publicado.' :
      previous ? 'versionCode ' + code + ' supera ' + previous + '.' : 'versionCode ' + code + '. Confira o histórico do Play Console se já publicou.', HELP.version);
  add('Android mínimo', !validApi(min) ? values.minSdkVersion == null ? 'warning' : 'error' : validApi(target) && min > target ? 'error' : 'ok',
    !validApi(min) ? 'Informe a API mínima do jogo nas opções do alvo.' :
      validApi(target) && min > target ? 'A API mínima não pode ultrapassar a API de destino.' : 'minSdk ' + min);
  add('Android de destino', !validApi(target) ? values.targetSdkVersion == null ? 'warning' : 'error' : target < PLAY_API ? 'error' : 'ok',
    !validApi(target) ? 'Confira o targetSdk no compilador. Use API ' + PLAY_API + ' ou superior.' :
      target < PLAY_API ? 'Atualize o targetSdk ' + target + ' para ' + PLAY_API + ' ou superior.' : 'targetSdk ' + target + ' para celulares e tablets.', HELP.target);
  const permissions = [...facts.permissions].map(p => p.replace('android.permission.', ''));
  add('Permissões', permissions.length || !facts.manifest ? 'warning' : 'ok',
    permissions.length ? 'Confira se o jogo precisa de ' + permissions.join(', ') + '.' :
      facts.manifest ? 'Nenhuma encontrada no manifesto do projeto.' : 'Manifesto gerado no build. Revise as permissões do pacote final.');
  add('Páginas de 16 KB', facts.misaligned.length ? 'error' : !facts.native || facts.unknown.length ? 'warning' : 'ok',
    facts.misaligned.length ? 'Recompile com alinhamento de 16 KB. Arquivos afetados ' + facts.misaligned.join(', ') :
      !facts.native ? 'Verifique as bibliotecas do motor e o alinhamento no APK Analyzer após o build.' :
      facts.unknown.length ? 'Não foi possível ler ' + facts.unknown.join(', ') + '.' :
      'Segmentos ELF alinhados em ' + facts.native + ' biblioteca(s). Confira o empacotamento final.', HELP.alignment);
  const debug = values.debuggable || values.configuration === 'Debug' || [values.keystoreAlias, values.keyAlias].includes('androiddebugkey');
  add('Assinatura', debug || keyState === 'missing' ? 'error' : keyState === 'unverified' ? 'warning' : 'ok',
    debug ? 'Use uma configuração de lançamento e uma chave de upload própria.' :
    keyState === 'missing' ? 'Crie ou importe uma chave de upload.' :
    keyState === 'unverified' ? 'Confira a senha e o alias no assistente de keystore.' : 'Arquivo e alias verificados no assistente.');
  return list;
}

export function checklist(checks: Check[]) {
  const n = (status: Level) => checks.filter(c => c.level === status).length;
  const summary = n('error') ? (n('error') === 1 ? '1 item para corrigir' : n('error') + ' itens para corrigir') :
    n('warning') ? 'Confira os avisos' : 'Verificações concluídas';
  const labels = { ok:'Correto', error:'Erro', warning:'Aviso' };
  return h('section', { class:'bld-list' },
    h('h3', { class:'bld-h', role:'status' }, icon('shield-check'), summary),
    ...checks.map(c => h('div', { class:'bld-check ' + c.level },
      h('span', { role:'img', 'aria-label': labels[c.level] }, icon(c.level === 'ok' ? 'check' : c.level === 'warning' ? 'warn' : 'error')),
      h('div', null, h('b', null, c.title), h('p', null, c.detail)),
      c.help && h('a', { href:c.help, target:'_blank', rel:'noopener noreferrer', class:'tb-btn', 'aria-label':'Ajuda do Google sobre ' + c.title }, icon('info')))));
}
