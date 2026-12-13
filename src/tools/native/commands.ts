/** Commands: sync/reveal workspace, keystore creation and APK signing. */
import type { Disposable, ExtensionContext } from '../../core/types';
import { joinPath, native } from './bridge';
import { baseDir, syncProject } from './workspace';

export function registerCommands(ctx: ExtensionContext): Disposable[] {
  const ask = (msg: string, initial = '') => ctx.notify.prompt(msg, initial);
  return [
    ctx.registerCommand({
      id: 'native.syncWorkspace', title: 'Sincronizar projeto com a pasta no disco', category: 'Nativo',
      async run() { const d = await syncProject(); ctx.notify.info(`Projeto sincronizado em ${d}`); return d; },
    }),
    ctx.registerCommand({
      id: 'native.revealWorkspace', title: 'Abrir pasta do projeto no sistema', category: 'Nativo',
      async run() { const d = await syncProject(); await native.reveal(d); },
    }),
    ctx.registerCommand({
      id: 'native.createKeystore', title: 'Criar keystore Android (keytool)', category: 'Nativo',
      async run() {
        const name = await ask('Nome do arquivo do keystore', 'release.keystore'); if (!name) return;
        const alias = await ask('Alias da chave', 'upload'); if (!alias) return;
        const dname = await ask('Identificação (CN=Nome, O=Organização, C=BR)', `CN=${ctx.project.manifest?.name ?? 'Jogo'}, C=BR`); if (!dname) return;
        const pass = await ask('Senha do keystore (mín. 6 caracteres; não é salva pela IDE)'); if (!pass) return;
        const keystore = joinPath(await baseDir(), '.keys', name);
        try {
          await native.keystoreCreate({ keystore, alias, storePassword: pass, dname });
          ctx.notify.info(`Keystore criado em ${keystore}. Guarde a senha e faça backup: sem ele não dá para atualizar o app na Play Store.`);
        } catch (e: any) { ctx.notify.error(String(e?.message ?? e)); }
      },
    }),
    ctx.registerCommand({
      id: 'native.signApk', title: 'Assinar APK (apksigner/jarsigner)', category: 'Nativo',
      async run(_c, opts?: unknown) {
        const o = (opts ?? {}) as Partial<{ apk: string; keystore: string; alias: string; storePassword: string; out: string }>;
        const apk = o.apk ?? await ask('Caminho do APK não assinado'); if (!apk) return;
        const keystore = o.keystore ?? await ask('Caminho do keystore', joinPath(await baseDir(), '.keys', 'release.keystore')); if (!keystore) return;
        const alias = o.alias ?? await ask('Alias', 'upload'); if (!alias) return;
        const storePassword = o.storePassword ?? await ask('Senha do keystore'); if (!storePassword) return;
        const out = o.out ?? apk.replace(/(\.apk)?$/i, '-signed.apk');
        try {
          const r = await native.apkSign({ apk, out, keystore, alias, storePassword });
          ctx.notify.info(`APK assinado com ${r.tool}: ${out}`);
          return out;
        } catch (e: any) { ctx.notify.error(String(e?.message ?? e)); }
      },
    }),
  ];
}
