/**
 * Download e cache dos runners (Release `runners-v1` do repositório). Cada arquivo
 * é conferido por tamanho e SHA-256 antes de entrar no cache (IndexedDB), e a
 * chave do cache inclui o checksum: trocar a versão no catálogo baixa de novo.
 *
 * Origem do download, na ordem:
 *  1. app nativo (Tauri): comando Rust `http_download` (sem CORS);
 *  2. espelho configurado em `build.runnersMirror` (precisa servir CORS);
 *  3. proxy do servidor de desenvolvimento (`/_gameide/runners/...`, ver scripts/runner-proxy.ts);
 *  4. URL da Release (só funciona se o GitHub passar a mandar CORS).
 * Se nada der certo, o usuário pode importar o arquivo baixado à mão (importRunner).
 */
import { isTauri } from '../../git/secrets';
import { RUNNER_TAG, RUNNERS, runnerUrl, type RunnerInfo } from './catalog';

const DB = 'gameide-runners';
const STORE = 'files';

function db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  return new Promise<T>((resolve, reject) => {
    const t = d.transaction(STORE, mode);
    const r = fn(t.objectStore(STORE));
    t.oncomplete = () => { d.close(); resolve(r.result); };
    t.onerror = () => { d.close(); reject(t.error); };
  });
}
const cacheKey = (r: RunnerInfo) => `${r.file}@${r.sha256}`;

export async function sha256Hex(data: Uint8Array): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', data as BufferSource));
  return [...d].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function cachedRunner(r: RunnerInfo): Promise<Uint8Array | null> {
  const blob = await tx<Blob | undefined>('readonly', (s) => s.get(cacheKey(r)));
  return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
}

export async function cachedIds(): Promise<Set<string>> {
  const keys = await tx<IDBValidKey[]>('readonly', (s) => s.getAllKeys());
  const set = new Set(keys.map(String));
  return new Set(RUNNERS.filter((r) => set.has(cacheKey(r))).map((r) => r.id));
}

export async function clearRunners(): Promise<void> { await tx('readwrite', (s) => s.clear()); }

async function verify(r: RunnerInfo, data: Uint8Array): Promise<void> {
  if (data.length !== r.size) throw new Error(`${r.file}: tamanho ${data.length} (esperado ${r.size})`);
  const got = await sha256Hex(data);
  if (got !== r.sha256) throw new Error(`${r.file}: checksum não confere (arquivo corrompido ou de outra versão)`);
}

async function store(r: RunnerInfo, data: Uint8Array) {
  // remove versões antigas do mesmo runner
  const keys = await tx<IDBValidKey[]>('readonly', (s) => s.getAllKeys());
  for (const k of keys) if (String(k).startsWith(r.file + '@') && String(k) !== cacheKey(r)) await tx('readwrite', (s) => s.delete(k));
  await tx('readwrite', (s) => s.put(new Blob([data as BlobPart]), cacheKey(r)));
}

async function fetchBytes(url: string, onProgress: (f: number) => void, signal?: AbortSignal): Promise<Uint8Array> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const total = Number(res.headers.get('content-length')) || 0;
  if (!res.body || !total) return new Uint8Array(await res.arrayBuffer());
  const out = new Uint8Array(total);
  const reader = res.body.getReader();
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (got + value.length > out.length) throw new Error('resposta maior que o esperado');
    out.set(value, got); got += value.length;
    onProgress(got / total);
  }
  return out.subarray(0, got);
}

export interface RunnerIO { log(line: string): void; progress(f: number, label?: string): void; signal?: AbortSignal; mirror?: string }

/** bytes do runner (cache ou download verificado) */
export async function getRunner(id: string, io: RunnerIO): Promise<Uint8Array> {
  const r = RUNNERS.find((x) => x.id === id);
  if (!r) throw new Error(`Runner desconhecido: ${id}`);
  const hit = await cachedRunner(r).catch(() => null);
  if (hit) { io.log(`Runner ${r.file} (cache)`); return hit; }
  const mb = (r.size / 1048576).toFixed(1);
  io.log(`Baixando runner ${r.file} (${mb} MB, uma vez só)`);
  const errors: string[] = [];
  const tries: [string, () => Promise<Uint8Array>][] = [];
  if (isTauri()) {
    tries.push(['app nativo', async () => {
      const { invoke } = await import('@tauri-apps/api/core');
      const buf = await invoke<ArrayBuffer>('http_download', { url: runnerUrl(r) });
      return new Uint8Array(buf);
    }]);
  }
  if (io.mirror) tries.push(['espelho', () => fetchBytes(io.mirror!.replace(/\/?$/, '/') + r.file, (f) => io.progress(f, `Baixando ${r.file}`), io.signal)]);
  if (location.protocol.startsWith('http')) tries.push(['servidor local', () => fetchBytes(new URL(`_gameide/runners/${RUNNER_TAG}/${r.file}`, location.href).href, (f) => io.progress(f, `Baixando ${r.file}`), io.signal)]);
  tries.push(['GitHub', () => fetchBytes(runnerUrl(r), (f) => io.progress(f, `Baixando ${r.file}`), io.signal)]);
  for (const [label, run] of tries) {
    if (io.signal?.aborted) throw new DOMException('Cancelado', 'AbortError');
    try {
      const data = await run();
      await verify(r, data);
      await store(r, data).catch((e) => io.log(`Aviso: não foi possível guardar o runner no cache (${(e as Error).message})`));
      io.log(`Runner verificado (SHA-256 ${r.sha256.slice(0, 12)}…) via ${label}`);
      return data;
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw e;
      errors.push(`${label}: ${(e as Error).message}`);
    }
  }
  throw new Error(`Não foi possível baixar o runner ${r.file}.\n${errors.join('\n')}\n` +
    `Baixe o arquivo em ${runnerUrl(r)} e use Build > Runners > Importar arquivo.`);
}

/** importa um runner baixado à mão: identifica pelo checksum */
export async function importRunner(file: Blob): Promise<RunnerInfo> {
  const data = new Uint8Array(await file.arrayBuffer());
  const hex = await sha256Hex(data);
  const r = RUNNERS.find((x) => x.sha256 === hex);
  if (!r) throw new Error('Este arquivo não corresponde a nenhum runner desta versão da IDE (checksum diferente).');
  await store(r, data);
  return r;
}

/**
 * Download de um asset de release do GitHub (ex.: plugins do Solar2D), com cache por URL.
 * Mesmas rotas dos runners: app nativo, proxy do servidor de desenvolvimento, URL direta.
 */
export async function downloadAsset(url: string, io: RunnerIO): Promise<Uint8Array> {
  const m = /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/releases\/download\/([\w.-]+)\/([\w.-]+)$/.exec(url);
  if (!m) throw new Error(`Só assets de releases do GitHub podem ser baixados: ${url}`);
  const key = 'url:' + url;
  const hit = await tx<Blob | undefined>('readonly', (s) => s.get(key)).catch(() => undefined);
  if (hit) return new Uint8Array(await hit.arrayBuffer());
  const tries: [string, () => Promise<Uint8Array>][] = [];
  if (isTauri()) tries.push(['app nativo', async () => {
    const { invoke } = await import('@tauri-apps/api/core');
    return new Uint8Array(await invoke<ArrayBuffer>('http_download', { url }));
  }]);
  if (location.protocol.startsWith('http')) tries.push(['servidor local', () => fetchBytes(new URL(`_gameide/gh/${m[1]}/${m[2]}/${m[3]}/${m[4]}`, location.href).href, () => {}, io.signal)]);
  tries.push(['GitHub', () => fetchBytes(url, () => {}, io.signal)]);
  const errors: string[] = [];
  for (const [label, run] of tries) {
    try {
      const data = await run();
      await tx('readwrite', (s) => s.put(new Blob([data as BlobPart]), key)).catch(() => {});
      return data;
    } catch (e) { errors.push(`${label}: ${(e as Error).message}`); }
  }
  throw new Error(`Não foi possível baixar ${url}\n${errors.join('\n')}`);
}
