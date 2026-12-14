/**
 * Monta o pacote final a partir de um runner: Android (APK/AAB com manifesto
 * ajustado, ícone trocado e assinatura v1/v2) e desktop (zip/tar.gz com o jogo
 * fundido ou ao lado do executável). Tudo em TypeScript, sem toolchain.
 */
import type { BuildArtifact } from '../../../core/types';
import { patchBinaryManifest, type ManifestPatch } from './axml';
import { getRunner, type RunnerIO } from './cache';
import { runnerById } from './catalog';
import { patchProtoManifest } from './protoxml';
import { signApk, signJar, stripSignature, type SigningKey } from './sign';
import { apkAlign, entryData, makeEntry, readZip, writeZip, type ZipEntry } from './zip';

export interface AndroidJob {
  runner: string;
  /** arquivos a incluir, com caminho relativo ao APK (ex.: 'assets/game.love') */
  files: Record<string, Uint8Array>;
  /** remove entradas do runner (ex.: os assets do jogo de exemplo) */
  remove?: (path: string) => boolean;
  appName: string;
  packageId: string;
  versionName: string;
  versionCode: number;
  orientation?: string;
  minSdk?: number;
  /** só APK: mantém apenas esta ABI em lib/ (vazio = universal, todas as do runner) */
  abi?: string;
  metaData?: Record<string, string>;
  icon?: Blob | null;
  key: SigningKey;
  /** nome do arquivo de saída sem extensão */
  output: string;
}

/** PNG quadrado do tamanho pedido (vizinho mais próximo ao ampliar: pixel art fica nítido) */
export async function iconPng(icon: Blob, size: number): Promise<Uint8Array> {
  const bmp = await createImageBitmap(icon);
  const canvas = new OffscreenCanvas(size, size);
  const g = canvas.getContext('2d')!;
  g.imageSmoothingEnabled = bmp.width > size || bmp.height > size;
  g.imageSmoothingQuality = 'high';
  const s = Math.min(size / bmp.width, size / bmp.height);
  const w = Math.round(bmp.width * s), h = Math.round(bmp.height * s);
  g.drawImage(bmp, Math.floor((size - w) / 2), Math.floor((size - h) / 2), w, h);
  bmp.close();
  return new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer());
}

export async function packAndroid(job: AndroidJob, io: RunnerIO): Promise<BuildArtifact> {
  const info = runnerById(job.runner);
  if (!info || info.platform !== 'android') throw new Error(`Runner Android desconhecido: ${job.runner}`);
  const aab = info.format === 'aab';
  const prefix = aab ? 'base/' : '';
  const raw = await getRunner(job.runner, io);
  io.progress(0.3, 'Abrindo runner');
  let entries = stripSignature(readZip(raw));
  const add = new Map(Object.entries(job.files).map(([p, d]) => [prefix + p, d]));
  entries = entries.filter((e) => !add.has(e.name) && !(job.remove?.(aab ? e.name.replace(/^base\//, '') : e.name)));
  const abis = [...new Set(entries.map((e) => /^(?:base\/)?lib\/([^/]+)\//.exec(e.name)?.[1]).filter(Boolean))] as string[];
  if (job.abi && !aab) {
    if (!abis.includes(job.abi)) throw new Error(`O runner não tem bibliotecas para ${job.abi}. Disponíveis: ${abis.join(', ')}`);
    entries = entries.filter((e) => !/^lib\/[^/]+\//.test(e.name) || e.name.startsWith(`lib/${job.abi}/`));
    for (const k of [...add.keys()]) if (/^lib\/[^/]+\//.test(k) && !k.startsWith(`lib/${job.abi}/`)) add.delete(k);
    io.log(`APK menor: só ${job.abi} (o runner traz ${abis.join(', ')})`);
  } else io.log(`Processadores (ABIs): ${abis.join(', ')}${aab ? '' : ' (APK universal)'}`);

  // manifesto
  const patch: ManifestPatch = {
    fromPackage: info.package!, packageId: job.packageId, versionCode: job.versionCode, versionName: job.versionName,
    label: job.appName, orientation: job.orientation, metaData: job.metaData, minSdk: job.minSdk,
  };
  const manifestPath = aab ? 'base/manifest/AndroidManifest.xml' : 'AndroidManifest.xml';
  const mi = entries.findIndex((e) => e.name === manifestPath);
  if (mi < 0) throw new Error('Runner sem AndroidManifest.xml');
  const original = await entryData(entries[mi]);
  const patched = aab ? patchProtoManifest(original, patch) : patchBinaryManifest(original, patch);
  entries[mi] = await makeEntry(manifestPath, patched);
  io.log(`Manifesto: ${job.packageId} ${job.versionName} (${job.versionCode})${job.orientation ? ', ' + job.orientation : ''}`);

  // ícone
  if (job.icon && info.icons?.length) {
    for (const ic of info.icons) {
      const i = entries.findIndex((e) => e.name === ic.path);
      if (i >= 0) entries[i] = { ...(await makeEntry(ic.path, await iconPng(job.icon, ic.size), { store: true })), madeBy: entries[i].madeBy };
    }
    io.log(`Ícone aplicado em ${info.icons.length} densidades`);
  }

  // jogo (sem compressão: o PhysFS do LÖVE e o AssetManager do Solar2D leem direto do APK)
  const added: ZipEntry[] = [];
  for (const [path, data] of add) added.push(await makeEntry(path, data, { store: true }));
  // os arquivos novos entram antes do manifesto/recursos, como o AGP faz com assets
  const at = entries.findIndex((e) => e.name.startsWith(prefix + 'assets/') || e.name === manifestPath);
  entries.splice(at < 0 ? entries.length : at, 0, ...added);
  io.progress(0.45, 'Assinando');

  let data: Uint8Array;
  if (aab) {
    data = writeZip(await signJar(entries, job.key, { name: 'GAMEIDE', progress: (f) => io.progress(0.45 + f * 0.5, 'Assinando') }));
  } else {
    data = await signApk(entries, job.key, { align: apkAlign }, (f) => io.progress(0.45 + f * 0.5, 'Assinando'));
  }
  io.progress(1);
  const mime = aab ? 'application/octet-stream' : 'application/vnd.android.package-archive';
  return { name: `${job.output}.${info.format}`, data: new Blob([data as BlobPart], { type: mime }), mime };
}

/* ------------------------------------------------------------- desktop */

export interface DesktopFile { path: string; data: Uint8Array; mode?: number; link?: string }

export interface DesktopJob {
  runner: string;
  output: 'zip' | 'tar.gz';
  /** pasta raiz no pacote final (ex.: 'Faroleiro' ou 'Faroleiro.app') */
  root: string;
  /** caminho no runner (sem a pasta raiz dele) → novo caminho, ou null para descartar */
  map?: (path: string) => string | null;
  /** edita uma entrada (pelo caminho novo) */
  edit?: Record<string, (data: Uint8Array) => Uint8Array | Promise<Uint8Array>>;
  add?: DesktopFile[];
  /** nome do arquivo de saída sem extensão */
  name: string;
}

const S_IFLNK = 0o120000;

export async function packDesktop(job: DesktopJob, io: RunnerIO): Promise<BuildArtifact> {
  const info = runnerById(job.runner);
  if (!info) throw new Error(`Runner desconhecido: ${job.runner}`);
  const raw = await getRunner(job.runner, io);
  io.progress(0.4, 'Montando pacote');
  let source: ZipEntry[];
  if (info.format === 'zip') {
    source = readZip(raw);
    const roots = new Set(source.map((e) => e.name.split('/')[0]));
    if (roots.size === 1) source = source.map((e) => ({ ...e, name: e.name.split('/').slice(1).join('/') })).filter((e) => e.name);
  } else {
    source = [await makeEntry(info.file, raw, { store: true, mode: 0o100755 })];
  }
  const files: DesktopFile[] = [];
  for (const e of source) {
    if (e.name.endsWith('/')) continue;
    const to = job.map ? job.map(e.name) : e.name;
    if (!to) continue;
    const unix = e.madeBy >> 8 === 3 ? e.attr >>> 16 : 0;
    let data = await entryData(e);
    const link = (unix & 0o170000) === S_IFLNK ? new TextDecoder().decode(data) : undefined;
    if (job.edit?.[to]) data = await job.edit[to](data);
    files.push({ path: to, data, mode: unix & 0o7777 || (/\.(exe|dll|so|dylib)$/i.test(to) ? 0o755 : 0o644), link });
  }
  for (const f of job.add ?? []) {
    const i = files.findIndex((x) => x.path === f.path);
    if (i >= 0) files.splice(i, 1);
    files.push(f);
  }
  io.progress(0.6, 'Compactando');
  const full = files.map((f) => ({ ...f, path: `${job.root}/${f.path}` }));
  let data: Uint8Array, mime: string;
  if (job.output === 'zip') {
    const entries: ZipEntry[] = [];
    for (const f of full) {
      const mode = f.link ? S_IFLNK | 0o755 : 0o100000 | (f.mode ?? 0o644);
      const body = f.link ? new TextEncoder().encode(f.link) : f.data;
      entries.push(await makeEntry(f.path, body, { mode, store: !!f.link }));
    }
    data = writeZip(entries);
    mime = 'application/zip';
  } else {
    data = await gzip(tar(full));
    mime = 'application/gzip';
  }
  io.progress(1);
  return { name: `${job.name}.${job.output}`, data: new Blob([data as BlobPart], { type: mime }), mime };
}

/* ---------------------------------------------------------------- tar */

function tar(files: DesktopFile[]): Uint8Array {
  const te = new TextEncoder();
  const blocks: Uint8Array[] = [];
  const now = Math.floor(Date.now() / 1000);
  const dirs = new Set<string>();
  const header = (path: string, size: number, mode: number, type: string, link = '') => {
    const h = new Uint8Array(512);
    let name = path, prefix = '';
    if (te.encode(name).length > 100) { const cut = path.lastIndexOf('/', 154); prefix = path.slice(0, cut); name = path.slice(cut + 1); }
    const put = (s: string, at: number, len: number) => h.set(te.encode(s).subarray(0, len), at);
    const oct = (v: number, len: number) => v.toString(8).padStart(len - 1, '0');
    put(name, 0, 100); put(oct(mode, 8), 100, 8); put(oct(0, 8), 108, 8); put(oct(0, 8), 116, 8);
    put(oct(size, 12), 124, 12); put(oct(now, 12), 136, 12); put('        ', 148, 8); put(type, 156, 1);
    put(link, 157, 100); put('ustar\u000000', 257, 8); put(prefix, 345, 155);
    let sum = 0; for (const b of h) sum += b;
    put(sum.toString(8).padStart(6, '0') + '\u0000 ', 148, 8);
    return h;
  };
  for (const f of files) {
    const parts = f.path.split('/');
    for (let i = 1; i < parts.length; i++) {
      const d = parts.slice(0, i).join('/') + '/';
      if (!dirs.has(d)) { dirs.add(d); blocks.push(header(d, 0, 0o755, '5')); }
    }
    if (f.link) { blocks.push(header(f.path, 0, 0o777, '2', f.link)); continue; }
    blocks.push(header(f.path, f.data.length, f.mode ?? 0o644, '0'));
    const padded = new Uint8Array(Math.ceil(f.data.length / 512) * 512);
    padded.set(f.data);
    blocks.push(padded);
  }
  blocks.push(new Uint8Array(1024));
  const out = new Uint8Array(blocks.reduce((s, b) => s + b.length, 0));
  let p = 0; for (const b of blocks) { out.set(b, p); p += b.length; }
  return out;
}

async function gzip(d: Uint8Array): Promise<Uint8Array> {
  const r = new Response(new Blob([d as BlobPart]).stream().pipeThrough(new CompressionStream('gzip')));
  return new Uint8Array(await r.arrayBuffer());
}

/** .icns a partir de PNGs (ic07 128, ic08 256, ic09 512, ic10 1024) */
export async function icns(icon: Blob): Promise<Uint8Array> {
  const types: [string, number][] = [['ic07', 128], ['ic08', 256], ['ic09', 512], ['ic10', 1024]];
  const parts: Uint8Array[] = [];
  for (const [t, s] of types) {
    const png = await iconPng(icon, s);
    const h = new Uint8Array(8); h.set(new TextEncoder().encode(t)); new DataView(h.buffer).setUint32(4, png.length + 8);
    parts.push(h, png);
  }
  const total = 8 + parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  out.set(new TextEncoder().encode('icns')); new DataView(out.buffer).setUint32(4, total);
  let p = 8; for (const x of parts) { out.set(x, p); p += x.length; }
  return out;
}
