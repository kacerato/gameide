/**
 * Armazenamento de segredos (tokens do GitHub, senhas de keystore, token do
 * servidor de build). NUNCA use `settings` para isso: settings vai para o
 * localStorage em texto puro e aparece na tela de configurações.
 *
 * Backends:
 *  - Tauri: comandos nativos `secret_get` / `secret_set` / `secret_delete`
 *    (implementados no shell Rust com o keychain do SO / Android Keystore /
 *    stronghold). Se os comandos não existirem, cai no backend web.
 *  - Web: IndexedDB próprio (`gameide-secrets`), valores cifrados com AES-GCM
 *    usando uma CryptoKey NÃO exportável guardada no mesmo banco. Isso impede
 *    vazamento casual (export de dados, logs, backup do localStorage), mas
 *    qualquer script com a mesma origem ainda consegue usar a chave: por isso
 *    `secure` é false e a UI mostra um aviso.
 */

export interface SecretStore {
  /** 'native' (keychain/stronghold) ou 'web' (IndexedDB) */
  readonly kind: 'native' | 'web';
  /** true só quando o segredo fica num cofre do sistema operacional */
  readonly secure: boolean;
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
  /** chaves guardadas (nunca os valores) */
  keys(): Promise<string[]>;
}

export const WEB_SECRET_WARNING =
  'No modo web os segredos ficam no IndexedDB deste navegador, cifrados com uma chave local não exportável. ' +
  'Isso evita vazamentos acidentais, mas não é um cofre seguro: use tokens com escopo mínimo e expiração curta. ' +
  'No app instalado (Tauri) o token vai para o cofre do sistema.';

/* ------------------------------------------------------------- web backend */

const DB = 'gameide-secrets';
const STORE = 'secrets';
const KEY_ID = '__aes_key__';

function idb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return idb().then((db) => new Promise<T>((res, rej) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => { db.close(); res(req.result); };
    t.onerror = () => { db.close(); rej(t.error); };
  }));
}

class WebSecretStore implements SecretStore {
  readonly kind = 'web' as const;
  readonly secure = false;
  private keyP: Promise<CryptoKey | null> | null = null;

  private key(): Promise<CryptoKey | null> {
    if (!crypto?.subtle) return Promise.resolve(null);
    return this.keyP ??= (async () => {
      const existing = await tx<CryptoKey | undefined>('readonly', (s) => s.get(KEY_ID));
      if (existing) return existing;
      const k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      await tx('readwrite', (s) => s.put(k, KEY_ID));
      return k;
    })().catch(() => null);
  }

  async get(key: string): Promise<string | null> {
    const rec = await tx<{ iv?: Uint8Array; data: ArrayBuffer | string } | undefined>('readonly', (s) => s.get('s:' + key));
    if (!rec) return null;
    if (typeof rec.data === 'string') return rec.data;
    const k = await this.key();
    if (!k || !rec.iv) return null;
    try {
      const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: rec.iv as BufferSource }, k, rec.data);
      return new TextDecoder().decode(plain);
    } catch { return null; }
  }

  async set(key: string, value: string): Promise<void> {
    const k = await this.key();
    let rec: { iv?: Uint8Array; data: ArrayBuffer | string };
    if (k) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      rec = { iv, data: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(value)) };
    } else {
      rec = { data: value }; // contexto sem WebCrypto (http não seguro)
    }
    await tx('readwrite', (s) => s.put(rec, 's:' + key));
  }

  async delete(key: string): Promise<void> { await tx('readwrite', (s) => s.delete('s:' + key)); }

  async keys(): Promise<string[]> {
    const all = await tx<IDBValidKey[]>('readonly', (s) => s.getAllKeys());
    return all.map(String).filter((k) => k.startsWith('s:')).map((k) => k.slice(2));
  }
}

/* ---------------------------------------------------------- tauri backend */

type Invoke = (cmd: string, args?: Record<string, unknown>) => Promise<unknown>;

class NativeSecretStore implements SecretStore {
  readonly kind = 'native' as const;
  readonly secure = true;
  constructor(private invoke: Invoke) {}
  async get(key: string) { return ((await this.invoke('secret_get', { key })) as string | null) ?? null; }
  async set(key: string, value: string) { await this.invoke('secret_set', { key, value }); }
  async delete(key: string) { await this.invoke('secret_delete', { key }); }
  async keys() { return ((await this.invoke('secret_keys')) as string[] | null) ?? []; }
}

export function isTauri(): boolean {
  return typeof window !== 'undefined' && ('__TAURI_INTERNALS__' in window || '__TAURI__' in window);
}

let storeP: Promise<SecretStore> | null = null;

/** Cofre de segredos compartilhado por todas as ferramentas. */
export function secrets(): Promise<SecretStore> {
  return storeP ??= (async () => {
    if (isTauri()) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        const s = new NativeSecretStore(invoke as Invoke);
        await s.keys(); // testa se o backend nativo implementa os comandos
        return s;
      } catch (e) {
        console.warn('[secrets] backend nativo indisponível, usando IndexedDB', e);
      }
    }
    return new WebSecretStore();
  })();
}

/** Mascara um segredo para exibição: ghp_…a1b2 */
export function maskSecret(v: string | null | undefined): string {
  if (!v) return '';
  return v.length <= 8 ? '••••' : `${v.slice(0, 4)}…${v.slice(-4)}`;
}
