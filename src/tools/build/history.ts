/** Histórico de builds com artefatos guardados no IndexedDB (gameide-builds). */

export interface HistoryArtifact { name: string; mime: string; size: number; data: Blob }

export interface BuildRecord {
  id: string;
  projectRoot: string;
  projectName: string;
  framework: string;
  target: string;
  targetLabel: string;
  started: number;
  duration: number;
  status: 'succeeded' | 'failed' | 'canceled';
  error?: string;
  artifacts: HistoryArtifact[];
  /** últimas linhas do log (sem segredos) */
  log: string[];
}

const DB = 'gameide-builds';
const STORE = 'builds';
export const MAX_RECORDS = 20;

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await open();
  return new Promise<T | undefined>((res, rej) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => { db.close(); res(req ? req.result : undefined); };
    t.onerror = () => { db.close(); rej(t.error); };
  });
}

export async function listBuilds(projectRoot?: string): Promise<BuildRecord[]> {
  const all = ((await run<BuildRecord[]>('readonly', (s) => s.getAll())) ?? []).sort((a, b) => b.started - a.started);
  return projectRoot ? all.filter((r) => r.projectRoot === projectRoot) : all;
}

export async function saveBuild(rec: BuildRecord): Promise<void> {
  try {
    await run('readwrite', (s) => s.put(rec));
  } catch (e) {
    // sem espaço: guarda sem os artefatos
    console.warn('[build] não foi possível guardar artefatos', e);
    await run('readwrite', (s) => s.put({ ...rec, artifacts: rec.artifacts.map((a) => ({ ...a, data: new Blob([]) })) }));
  }
  const all = await listBuilds();
  for (const old of all.slice(MAX_RECORDS)) await deleteBuild(old.id);
}

export async function deleteBuild(id: string): Promise<void> { await run('readwrite', (s) => s.delete(id)); }

export async function clearBuilds(projectRoot?: string): Promise<void> {
  for (const r of await listBuilds(projectRoot)) await deleteBuild(r.id);
}
