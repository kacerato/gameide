// Servidor de build local (protocolo v1 da GameIDE, src/tools/build/SERVER_PROTOCOL.md) usado no tutorial
// para gerar um APK de verdade a partir do projeto feito na IDE.
// LÖVE → love-android 11.5 (sabor embed), em uma CÓPIA de trabalho (não mexe em C:\Android\work\love-android),
// assinado com a chave de exemplo dos jogos (C:\Android\keys, fora do repositório).
// uso: node servidor-build.mjs   (porta 7195)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';

const PORT = 7195;
const WORK = process.env.GV_WORK || 'C:/Users/donod/gameide-video-work';
const LA = path.join(WORK, 'love-android');
const JDK = 'C:/Program Files/Eclipse Adoptium/jdk-17.0.21.10002-hotspot';
const SDK = 'C:/Android/Sdk';
const BT = path.join(SDK, 'build-tools', '35.0.0');
const KEY = 'C:/Android/keys/gameide-exemplos.jks';
const KEYPASS = () => fs.readFileSync('C:/Android/keys/gameide-exemplos.senha.txt', 'utf8').trim();
const jobs = new Map();
let busy = Promise.resolve();

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, X-GameIDE-Protocol, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS' };
const json = (res, code, o) => { res.writeHead(code, { ...cors, 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };

function slug(s) { return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '').toLowerCase() || 'jogo'; }

async function runJob(job, zipBuf, opts) {
  const log = (l) => job.log.push(String(l));
  const stage = (st, p) => { job.stage = st; job.progress = p; log('» ' + st); };
  try {
    job.status = 'running';
    const dir = path.join(WORK, 'jobs', job.id); fs.mkdirSync(dir, { recursive: true });
    const zipPath = path.join(dir, 'project.zip'); fs.writeFileSync(zipPath, zipBuf);
    // manifesto
    stage('Lendo o projeto', 0.05);
    const man = JSON.parse(execFileSync('python', ['-c', 'import zipfile,sys;print(zipfile.ZipFile(sys.argv[1]).read("gameide.json").decode())', zipPath], { encoding: 'utf8' }));
    const name = man.name || 'Jogo';
    const appId = opts.packageId || `com.gameide.${slug(name)}`;
    const orient = opts.orientation || (man.orientation === 'portrait' ? 'portrait' : 'landscape');
    log(`${name} · ${appId} · ${orient}`);
    // .love = o próprio zip do projeto (main.lua na raiz)
    stage('Gerando game.love', 0.1);
    fs.mkdirSync(path.join(LA, 'app/src/embed/assets'), { recursive: true });
    fs.copyFileSync(zipPath, path.join(LA, 'app/src/embed/assets/game.love'));
    const bytes = [...Buffer.from(name, 'utf8')].map((b) => (b > 127 ? b - 256 : b)).join(',');
    let gp = fs.readFileSync(path.join(LA, 'gradle.properties'), 'utf8');
    gp = gp.split(/\r?\n/).filter((l) => !/^\s*#?\s*app\.name(_byte_array)?=/.test(l)).join('\n');
    gp = `app.name_byte_array=${bytes}\n` + gp;
    gp = gp.replace(/^app\.application_id=.*$/m, `app.application_id=${appId}`).replace(/^app\.orientation=.*$/m, `app.orientation=${orient}`)
      .replace(/^app\.version_code=.*$/m, `app.version_code=${opts.versionCode || 1}`).replace(/^app\.version_name=.*$/m, `app.version_name=${opts.version || man.version || '1.0.0'}`);
    fs.writeFileSync(path.join(LA, 'gradle.properties'), gp);
    fs.writeFileSync(path.join(LA, 'local.properties'), `sdk.dir=${SDK.replace(':', '\\:')}\n`);
    stage('Compilando com Gradle (love-android 11.5)', 0.15);
    await new Promise((ok, bad) => {
      const p = spawn('cmd.exe', ['/d', '/c', path.join(LA, 'gradlew.bat'), '--no-daemon', 'assembleEmbedNoRecordRelease'], { cwd: LA, env: { ...process.env, JAVA_HOME: JDK, ANDROID_HOME: SDK } });
      let n = 0;
      const onData = (d) => { for (const l of String(d).split(/\r?\n/)) if (l.trim()) { log(l); n++; job.progress = Math.min(0.85, 0.15 + n / 900); if (/^> Task/.test(l)) job.stage = l.slice(2); } };
      p.stdout.on('data', onData); p.stderr.on('data', onData);
      p.on('close', (c) => (c === 0 ? ok() : bad(new Error('Gradle terminou com código ' + c))));
      job.kill = () => p.kill();
    });
    const outDir = path.join(LA, 'app/build/outputs/apk/embedNoRecord/release');
    const unsigned = fs.readdirSync(outDir).find((f) => f.endsWith('.apk'));
    stage('Alinhando e assinando', 0.9);
    const aligned = path.join(dir, 'aligned.apk'); const final = path.join(dir, `${slug(name)}-${opts.version || man.version || '1.0.0'}.apk`);
    execFileSync(path.join(BT, 'zipalign.exe'), ['-f', '-p', '4', path.join(outDir, unsigned), aligned]);
    execFileSync('cmd.exe', ['/d', '/c', path.join(BT, 'apksigner.bat'), 'sign', '--ks', KEY, '--ks-key-alias', 'gameide', '--ks-pass', 'env:GV_KS', '--key-pass', 'env:GV_KS', '--out', final, aligned], { env: { ...process.env, JAVA_HOME: JDK, GV_KS: KEYPASS() } });
    const size = fs.statSync(final).size;
    log(`APK assinado: ${path.basename(final)} (${(size / 1048576).toFixed(1)} MB)`);
    job.artifacts = [{ name: path.basename(final), mime: 'application/vnd.android.package-archive', size, url: `/v1/builds/${job.id}/artifacts/${path.basename(final)}`, file: final }];
    job.progress = 1; job.status = 'succeeded'; job.stage = 'Pronto';
  } catch (e) {
    log('ERRO: ' + e.message); job.status = 'failed'; job.error = e.message;
  }
}

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
  if (req.method === 'GET' && u.pathname === '/v1/info') return json(res, 200, { name: 'Servidor local (vídeo)', version: '1.0.0', protocol: 1, targets: [{ framework: 'love2d', target: 'love-android-apk' }] });
  if (req.method === 'POST' && u.pathname === '/v1/builds') {
    const r = new Request('http://x' + req.url, { method: 'POST', headers: req.headers, body: req, duplex: 'half' });
    const fd = await r.formData();
    const opts = JSON.parse(fd.get('options') || '{}');
    const zip = Buffer.from(await fd.get('project').arrayBuffer());
    const id = Math.random().toString(36).slice(2, 8);
    const job = { id, status: 'queued', progress: 0, stage: 'Na fila', log: [], target: fd.get('target') };
    jobs.set(id, job);
    busy = busy.then(() => runJob(job, zip, opts));
    return json(res, 201, { id, status: 'queued' });
  }
  const m = u.pathname.match(/^\/v1\/builds\/(\w+)(?:\/artifacts\/(.+))?$/);
  if (m && jobs.has(m[1])) {
    const job = jobs.get(m[1]);
    if (req.method === 'DELETE') { job.kill?.(); job.status = 'canceled'; return json(res, 200, { id: job.id, status: 'canceled' }); }
    if (m[2]) { const a = job.artifacts?.find((x) => x.name === decodeURIComponent(m[2])); if (!a) return json(res, 404, { error: 'artefato não encontrado' }); res.writeHead(200, { ...cors, 'Content-Type': a.mime, 'Content-Length': a.size }); return fs.createReadStream(a.file).pipe(res); }
    const off = +(u.searchParams.get('logOffset') || 0);
    return json(res, 200, { id: job.id, status: job.status, progress: job.progress, stage: job.stage, log: job.log.slice(off), logOffset: job.log.length, retryAfterMs: 1000, error: job.error, artifacts: job.artifacts?.map(({ file, ...a }) => a) });
  }
  json(res, 404, { error: 'rota desconhecida' });
}).listen(PORT, () => console.log('servidor de build em http://localhost:' + PORT));
