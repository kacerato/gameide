/**
 * Worker do compilador C# (Roslyn em WebAssembly). Recebe os arquivos do runner
 * `monogame-compiler` (o _framework do .NET 8 browser-wasm), sobe o runtime a partir
 * de blob: URLs e expõe Compiler.Compile(json) (ver native/monogame-runner/compiler).
 */
type Files = Record<string, ArrayBuffer>;
interface DotnetExports { Compiler: { Compile(json: string): string } }

let ready: Promise<DotnetExports> | null = null;
const BASE = 'https://gameide.invalid/_framework/';

const MIME: Record<string, string> = { js: 'text/javascript', wasm: 'application/wasm', json: 'application/json' };

async function boot(files: Files): Promise<DotnetExports> {
  if (!files['dotnet.js']) throw new Error('runner do compilador incompleto (dotnet.js ausente)');
  // Os módulos do .NET resolvem arquivos relativos a import.meta.url; numa blob: URL isso não é uma base
  // válida. Cada módulo passa a "morar" numa base fixa (nunca acessada) e o resource loader troca cada
  // arquivo pela blob: URL correspondente.
  const urls: Record<string, string> = {};
  for (const [name, data] of Object.entries(files)) {
    const type = MIME[name.split('.').pop()!] ?? 'application/octet-stream';
    let body: BlobPart = data;
    if (name.endsWith('.js')) body = new TextDecoder().decode(data).split('import.meta.url').join(JSON.stringify(BASE + name));
    urls[name] = URL.createObjectURL(new Blob([body], { type }));
  }
  const { dotnet } = await import(/* @vite-ignore */ urls['dotnet.js']);
  const runtime = await dotnet
    .withResourceLoader((_type: string, name: string, defaultUri: string) => urls[name] ?? urls[defaultUri.split('/').pop()!.split('?')[0]] ?? defaultUri)
    .withConfig({ disableIntegrityCheck: true })
    .create();
  const exports = await runtime.getAssemblyExports('GameIde.CSharpCompiler.dll');
  return exports as DotnetExports;
}

// erros fora de uma chamada (ex.: dentro do runtime) derrubam as chamadas pendentes em vez de travar
self.addEventListener('unhandledrejection', (e) => {
  const r = (e as PromiseRejectionEvent).reason;
  self.postMessage({ id: -1, ok: false, error: r instanceof Error ? r.message : String(r) });
});

self.onmessage = async (e: MessageEvent<{ id: number; type: 'init'; files: Files } | { id: number; type: 'compile'; request: string }>) => {
  const msg = e.data;
  try {
    if (msg.type === 'init') {
      ready ??= boot(msg.files);
      await ready;
      self.postMessage({ id: msg.id, ok: true });
    } else {
      if (!ready) throw new Error('compilador não iniciado');
      const result = (await ready).Compiler.Compile(msg.request);
      self.postMessage({ id: msg.id, ok: true, result });
    }
  } catch (err) {
    self.postMessage({ id: msg.id, ok: false, error: err instanceof Error ? err.message : String(err) });
  }
};
