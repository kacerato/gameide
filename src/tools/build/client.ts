/**
 * Cliente HTTP genérico para servidores de build remotos.
 * Protocolo documentado em SERVER_PROTOCOL.md (mantenha os dois em sincronia).
 */
import type { BuildArtifact, BuildServerClient } from '../../core/types';

export const PROTOCOL_VERSION = 1;

export type JobStatus = 'queued' | 'running' | 'succeeded' | 'failed' | 'canceled';

export interface StatusResponse {
  id: string;
  status: JobStatus;
  progress?: number;
  stage?: string;
  log?: string[];
  logOffset?: number;
  error?: string;
  retryAfterMs?: number;
  artifacts?: { name: string; mime?: string; size?: number; url: string }[];
}

export interface ServerInfo { name?: string; version?: string; protocol?: number; targets?: { framework: string; target: string }[] }

const sleep = (ms: number, signal: AbortSignal) => new Promise<void>((res, rej) => {
  const t = setTimeout(res, ms);
  signal.addEventListener('abort', () => { clearTimeout(t); rej(new DOMException('Cancelado', 'AbortError')); }, { once: true });
});

export class HttpBuildServerClient implements BuildServerClient {
  readonly url: string;
  constructor(url: string, private token: () => Promise<string | null> = async () => null, private pollMs = 1500) {
    this.url = url.replace(/\/+$/, '');
  }

  private async headers(): Promise<Record<string, string>> {
    const t = await this.token();
    return { 'X-GameIDE-Protocol': String(PROTOCOL_VERSION), ...(t ? { Authorization: `Bearer ${t}` } : {}) };
  }

  private async req(path: string, init: RequestInit = {}): Promise<Response> {
    const url = /^https?:\/\//.test(path) ? path : `${this.url}${path}`;
    let r: Response;
    const sameServer = new URL(url).origin === new URL(this.url).origin;
    const headers = sameServer ? await this.headers() : {};
    try { r = await fetch(url, { ...init, headers: { ...headers, ...(init.headers as Record<string, string> ?? {}) } }); }
    catch (e: any) {
      if (e?.name === 'AbortError') throw e;
      throw new Error(`Servidor de build inacessível (${new URL(this.url).host}). Verifique a URL, a rede e o CORS do servidor.`);
    }
    if (!r.ok) {
      let detail = '';
      try { const j = await r.clone().json(); detail = j.error ?? j.message ?? ''; } catch { try { detail = (await r.text()).slice(0, 200); } catch { /* */ } }
      if (r.status === 401 || r.status === 403) throw new Error(`Servidor recusou a autenticação (${r.status}). Confira o token do servidor de build.`);
      throw new Error(`Servidor de build: HTTP ${r.status}${detail ? `. ${detail}` : ''}`);
    }
    return r;
  }

  /** GET /v1/info (opcional no servidor) */
  async info(): Promise<ServerInfo> {
    return (await this.req('/v1/info')).json();
  }

  async submit(
    job: { target: string; framework: string; zip: Blob; options: Record<string, unknown> },
    ctx: { log(l: string): void; progress(f: number): void; signal: AbortSignal },
  ): Promise<BuildArtifact[]> {
    const form = new FormData();
    form.set('target', job.target);
    form.set('framework', job.framework);
    // arquivos (keystore, ícone…) vão como partes separadas: file:<chave>
    const plain: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(job.options)) {
      if (v instanceof Blob) {
        const name = (v as File).name || k;
        form.set(`file:${k}`, v, name);
        plain[k] = { $file: `file:${k}`, name };
      } else plain[k] = v;
    }
    form.set('options', JSON.stringify(plain));
    form.set('project', job.zip, 'project.zip');

    ctx.log(`Enviando projeto (${fmtBytes(job.zip.size)}) para ${this.url}`);
    ctx.progress(0.02);
    const created = await (await this.req('/v1/builds', { method: 'POST', body: form, redirect:'error', signal: ctx.signal })).json() as { id: string };
    if (!created?.id) throw new Error('Resposta inválida do servidor: falta "id"');
    ctx.log(`Job ${created.id} criado`);

    const cancel = () => { void this.req(`/v1/builds/${encodeURIComponent(created.id)}`, { method: 'DELETE' }).catch(() => {}); };
    ctx.signal.addEventListener('abort', cancel, { once: true });

    let offset = 0;
    let last: StatusResponse;
    try {
      for (;;) {
        last = await (await this.req(`/v1/builds/${encodeURIComponent(created.id)}?logOffset=${offset}`, { signal: ctx.signal })).json() as StatusResponse;
        for (const l of last.log ?? []) ctx.log(l);
        offset = last.logOffset ?? offset + (last.log?.length ?? 0);
        if (typeof last.progress === 'number') ctx.progress(Math.max(0.05, Math.min(0.95, last.progress)));
        if (last.status === 'succeeded' || last.status === 'failed' || last.status === 'canceled') break;
        await sleep(last.retryAfterMs ?? this.pollMs, ctx.signal);
      }
    } finally { ctx.signal.removeEventListener('abort', cancel); }

    if (last.status === 'canceled') throw new DOMException('Build cancelado no servidor', 'AbortError');
    if (last.status === 'failed') throw new Error(last.error ?? 'Build falhou no servidor');

    const out: BuildArtifact[] = [];
    for (const a of last.artifacts ?? []) {
      ctx.log(`Baixando ${a.name}${a.size ? ` (${fmtBytes(a.size)})` : ''}`);
      const url = /^https?:\/\//.test(a.url) ? a.url : `${this.url}${a.url.startsWith('/') ? '' : '/'}${a.url}`;
      const blob = await (await this.req(url, { signal: ctx.signal })).blob();
      out.push({ name: a.name, data: blob, mime: a.mime ?? blob.type ?? 'application/octet-stream' });
    }
    ctx.progress(1);
    return out;
  }
}

export function fmtBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
