import type { BuildContext, RunnerService } from '../../../core/types';
import { runnerById } from './catalog';
import { fingerprint, debugKey, loadKeystore } from './keys';
import { icns, packAndroid, packDesktop } from './package';
import { downloadAsset, getRunner } from './cache';
import { replaceExeIcon } from './pe-icon';
import type { SigningKey } from './sign';

export { RUNNERS, RUNNER_TAG, runnerUrl } from './catalog';
export { cachedIds, clearRunners, importRunner } from './cache';

const ascii = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
export const fileBase = (s: string) => ascii(s || 'jogo').replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '') || 'jogo';

/** ID de pacote Android válido (segmentos começando com letra) */
export function androidPackage(id: unknown, name: string): string {
  const raw = String(id ?? '').trim();
  if (raw) {
    if (!/^[a-zA-Z][\w]*(\.[a-zA-Z][\w]*)+$/.test(raw)) throw new Error(`ID do pacote inválido: "${raw}". Use algo como com.estudio.jogo.`);
    return raw;
  }
  return 'com.gameide.' + (ascii(name).toLowerCase().replace(/[^a-z0-9]/g, '') || 'jogo').replace(/^(\d)/, 'j$1');
}

/** Serviço entregue no BuildContext dos alvos (modo Rápido). */
export function runnerService(ctx: Omit<BuildContext, 'runners'>, mirror: string): RunnerService {
  const o = ctx.options;
  const m = ctx.project.manifest;
  const io = { log: (l: string) => ctx.log(l), progress: (f: number, l?: string) => ctx.progress(f, l), signal: ctx.signal, mirror };
  const version = () => String(o.version || m.version || '1.0.0');
  const icon = async () => {
    if (o.icon instanceof Blob && o.icon.size) return o.icon;
    const files = new Set(await ctx.project.listFiles());
    const fromManifest = (m as { icon?: string }).icon;
    const guess = [fromManifest, 'icon.png', 'Icon.png', 'icone.png', 'Icon-xxxhdpi.png', 'Icon-xxhdpi.png'].filter(Boolean) as string[];
    const found = guess.find((p) => files.has(p)) ?? [...files].find((p) => /(^|\/)(icon|icone|ícone)\.png$/i.test(p));
    return found ? new Blob([await ctx.project.readBinary(found) as BlobPart], { type: 'image/png' }) : null;
  };
  const key = async (): Promise<SigningKey> => {
    if (o.keystore instanceof Blob) {
      const k = await loadKeystore(o.keystore, String(o.keyAlias || o.keystoreAlias || 'key'), String(o.keystorePassword ?? ''), String(o.keyPassword || o.keystorePassword || ''));
      ctx.log(`Assinando com a keystore ${(o.keystore as File).name ?? ''} (${fingerprint(k.cert).slice(0, 23)}…)`);
      return k;
    }
    const k = await debugKey();
    ctx.log(`Sem keystore: assinando com a chave de depuração desta instalação (${fingerprint(k.cert).slice(0, 23)}…). Para a Play Store, escolha uma keystore.`);
    return k;
  };
  return {
    icon,
    icns,
    fetch: (id) => getRunner(id, io),
    exeIcon: replaceExeIcon,
    download: (url) => downloadAsset(url, io),
    async android(job) {
      const packageId = androidPackage(o.packageId || m.packageId, m.name);
      const versionCode = Math.max(1, Math.floor(Number(o.versionCode) || 1));
      const minSdk = Math.max(18, Math.floor(Number(o.minSdkVersion) || 21));
      return packAndroid({
        ...job, abi: job.abi ?? (String(o.abi ?? '').startsWith('universal') ? undefined : String(o.abi || '') || undefined), orientation: job.orientation || (m.orientation === 'portrait' ? 'sensorPortrait' : 'sensorLandscape'), appName: m.name || 'Jogo', packageId, minSdk, versionName: version(), versionCode, icon: await icon(), key: await key(),
        output: `${fileBase(m.name)}-${version()}`,
      }, io);
    },
    async desktop(job) {
      const info = runnerById(job.runner);
      return packDesktop({ ...job, name: job.name ?? `${fileBase(m.name)}-${version()}-${info?.platform ?? 'desktop'}` }, io);
    },
  };
}
