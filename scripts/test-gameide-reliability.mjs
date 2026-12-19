// Run from the repository: node scripts/test-gameide-reliability.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { rolldown } from 'rolldown';

const build = await rolldown({
  input: {
    io: 'src/tools/asset-kit/io.ts',
    drafts: 'src/tools/asset-kit/drafts.ts',
    anim: 'src/tools/animation/model.ts',
    atlas: 'src/tools/atlas/references.ts',
  },
  platform: 'node',
  plugins: [{
    name: 'isolated-storage-fixture',
    resolveId(id) { if (id === '../../core/fs') return '\0mock-storage'; },
    load(id) {
      // Only asset-kit/io imports VFS here. The tests exercise the real save
      // queue and JSON wrapper, injecting I/O; don't boot the browser backend.
      if (id === '\0mock-storage') return 'export class VFS {}';
    },
  }],
});
const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'gameide-reliability-'));
try {
  await build.write({ dir, format: 'esm', entryFileNames: '[name].mjs', chunkFileNames: '[name]-[hash].mjs' });
  const mod = (name) => import(pathToFileURL(path.join(dir, name + '.mjs')).href);
  const { AutoSaver } = await mod('io');
  const { jsonAutoSaver, pendingJson } = await mod('drafts');
  const { frameAt, exportLoveAnim, exportSolarSequences, resolveClipFrames } = await mod('anim');
  const { renamedFrameNames, atlasRenameReferences } = await mod('atlas');
  globalThis.window ??= { addEventListener() {}, setTimeout };
  globalThis.document ??= { addEventListener() {} };

  const originalError = console.error;
  // All deliberate I/O failures below contain this exact marker.
  console.error = (e, ...other) => { if (e?.message !== 'mock write rejection') originalError(e, ...other); };
  const injection = new Error('mock write rejection');
  const notices = [];
  let attempt = 0;
  const saver = new AutoSaver(async () => { if (++attempt === 1) throw injection; }, 10_000, (e) => notices.push(e));
  saver.touch();
  await saver.flush();
  assert.equal(saver.dirty, true);
  await saver.flush();
  assert.equal(saver.dirty, false);
  assert.equal(attempt, 2);
  assert.deepEqual(notices, [injection]);
  await saver.close();

  const writes = [];
  let state = 'first';
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  const queue = new AutoSaver(async () => {
    const text = state;
    if (!writes.length) await gate;
    writes.push(text);
  }, 10_000);
  queue.touch();
  const first = queue.flush();
  await Promise.resolve(); // in-flight write snapped 'first'
  assert.equal(queue.dirty, true);
  state = 'latest';
  queue.touch();
  const next = queue.flush();
  release();
  await Promise.all([first, next, queue.close()]);
  assert.deepEqual(writes, ['first', 'latest']);
  assert.equal(queue.dirty, false);

  const file = 'hero.anim.json';
  const absolute = '/p/' + file;
  const mock = new Map([[absolute, '{"version":1}']]);
  let fail = true;
  let flushFailure = false;
  const warnings = [];
  const ctx = {
    fs: {
      p: { async flush() { if (flushFailure) throw injection; } },
      async readText(key) { return mock.get(key); },
      async write(key, text) { if (fail) throw injection; mock.set(key, text); },
    },
    project: { root: '/p', abs(rel) { return this.root + '/' + rel; } },
    notify: { error: (m) => warnings.push(m), warn: (m) => warnings.push(m), info: (m) => warnings.push(m) },
  };
  let document = { version: 2 };
  const open = () => jsonAutoSaver(ctx, file, () => document, 10_000);
  let session = open();
  assert.deepEqual(await session.load(() => null), { version: 1 });
  session.touch();
  await session.close();
  assert.match(warnings[0], /Rascunho mantido/);
  assert.equal(mock.get(absolute), '{"version":1}');
  session = open();
  assert.deepEqual(await session.load(() => null), { version: 2 });
  assert.match(warnings.at(-1), /Rascunho recuperado/);
  fail = false;
  assert.equal(await session.flush(), true);
  assert.deepEqual(JSON.parse(mock.get(absolute)), { version: 2 });
  assert.equal(pendingJson(ctx, file), undefined);
  document = { version: 3 };
  session.touch();
  mock.set(absolute, '{"version":42}');
  // External edit: get a conflict rather than overwriting it during retry/close.
  console.error = () => {};
  await session.close();
  console.error = originalError;
  session = open();
  assert.deepEqual(await session.load(() => null), { version: 42 });
  assert.match(warnings.at(-1), /não vai sobrescrever/);
  assert.equal(pendingJson(ctx, file), undefined);
  await session.close();
  assert.equal(mock.get(absolute), '{"version":42}');

  // A fresh fs identity simulates a new renderer using the same device storage.
  const journal = new Map();
  const scheduledTimer = window.setTimeout;
  window.setTimeout = () => 0;
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => journal.get(key) ?? null,
    setItem: (key, value) => journal.set(key, value),
    removeItem: key => journal.delete(key),
  } });
  const restart = (pick) => jsonAutoSaver({ ...ctx, fs: { ...ctx.fs },
    notify: { ...ctx.notify, pick } }, file, () => document, 10_000);
  let reboot = restart();
  document = { version: 77 };
  assert.deepEqual(await reboot.load(() => null), { version: 42 });
  reboot.touch();
  assert.equal(journal.size, 1);
  assert.equal(mock.get(absolute), '{"version":42}');
  reboot = restart(async () => null);
  await assert.rejects(reboot.load(() => null), /preservado/);
  assert.equal(journal.size, 1);
  reboot = restart(async () => 'restore');
  assert.deepEqual(await reboot.load(() => null), { version: 77 });
  assert.equal(mock.get(absolute), '{"version":42}');
  flushFailure = true;
  assert.equal(await reboot.flush(), false);
  assert.equal(journal.size, 1);
  assert.equal(reboot.dirty, true);
  document = { version: 78 };
  reboot.touch();
  assert.equal(JSON.parse([...journal.values()][0]).base, '{\"version\":42}');
  assert.equal(await reboot.flush(), false);
  assert.equal(JSON.parse(mock.get(absolute)).version, 78);
  assert.equal(journal.size, 1);
  flushFailure = false;
  assert.equal(await reboot.flush(), true);
  assert.equal(journal.size, 0);
  document = { version: 88 };
  reboot.touch();
  mock.set(absolute, '{"version":99}');
  reboot = restart(async (_, options) => {
    assert.equal(options.some(o => o.value === 'restore'), false);
    return 'discard';
  });
  assert.deepEqual(await reboot.load(() => null), { version: 99 });
  assert.equal(journal.size, 0);
  assert.equal(mock.get(absolute), '{"version":99}');

  const rapidLog = [];
  let releaseBarrier;
  let enterBarrier;
  const entered = new Promise(resolve => { enterBarrier = resolve; });
  const held = new Promise(resolve => { releaseBarrier = resolve; });
  let barrierCount = 0;
  const rapidFs = { ...ctx.fs, p: { async flush() {
    const turn = ++barrierCount;
    rapidLog.push('flush ' + turn);
    if (turn === 1) { enterBarrier(); await held; }
  } }, async write(key, text) {
    rapidLog.push('write ' + JSON.parse(text).version);
    mock.set(key, text);
  } };
  const rapid = jsonAutoSaver({ ...ctx, fs: rapidFs }, file, () => document, 10_000);
  await rapid.load(() => null);
  document = { version: 100 }; rapid.touch();
  const writing = rapid.flush();
  await entered;
  document = { version: 101 }; rapid.touch();
  const queued = rapid.flush();
  assert.equal(rapid.dirty, true);
  assert.equal(journal.size, 1);
  assert.deepEqual(rapidLog, ['write 100', 'flush 1']);
  releaseBarrier();
  await Promise.all([writing, queued]);
  assert.deepEqual(rapidLog, ['write 100', 'flush 1', 'write 101', 'flush 2']);
  assert.equal(rapid.dirty, false);
  assert.equal(journal.size, 0);
  assert.equal(JSON.parse(mock.get(absolute)).version, 101);

  window.setTimeout = scheduledTimer;

  const frame = (name) => ({name, x:0, y:0, w:16, h:16});
  const atlas = {frames:[frame('start'), frame('middle'), frame('end')]};
  const clip = {name:'idle', frames:['start','middle','end'], fps:8, mode:'pingpong'};
  const a = {clips:[clip], atlas:'hero.atlas.json'};
  assert.deepEqual(resolveClipFrames(clip, atlas.frames).map(({name}) => name), clip.frames);
  assert.deepEqual(Array.from({length:5}, (_, i) => frameAt(clip,i/8)), [0,1,2,1,0]);
  assert.match(exportSolarSequences(a,atlas,file), /frames = \{ 1, 2, 3 \}/);
  assert.match(exportLoveAnim(a,file,'quads.lua',atlas), /"start", "middle", "end"/);
  for (const exporter of [(x, y) => exportSolarSequences(x,y,file), (x,y) => exportLoveAnim(x,file,'quads.lua',y)]) {
    assert.throws(() => exporter(a,{frames:atlas.frames.slice(0,2)}), /idle.*end.*não existe/);
    assert.throws(() => exporter(a,{frames:[...atlas.frames,frame('end')]}), /idle.*end.*duplicado/);
    assert.throws(() => exporter({...a, clips:[{...clip, frames:[]}]},atlas), /idle.*sem quadros/);
  }
  const renamed = renamedFrameNames(['start','middle','end'],['middle','start','end']);
  assert.deepEqual([...renamed], ['start','middle']); // name swap must still be detected
  assert.throws(() => renamedFrameNames(['start','middle'],['middle','middle']), /diferente/);
  assert.equal(atlasRenameReferences(file,JSON.stringify(a),'other.atlas.json',renamed).length,0);
  assert.deepEqual(atlasRenameReferences(file,JSON.stringify(a),a.atlas,renamed), [
    'hero.anim.json · clipe "idle" · "start"', 'hero.anim.json · clipe "idle" · "middle"',
  ]);
  const scene = {layers:[{objects:[{children:[{name:'pai',sprite:{asset:a.atlas,frame:'start'}}]}]}]};
  assert.deepEqual(atlasRenameReferences('room.scene.json',JSON.stringify(scene),a.atlas,renamed), [
    'room.scene.json · objeto "pai" · "start"',
  ]);
  console.log('GameIDE: 5 blocos de regressão passaram (fila, recuperação, exportadores, quadros e referências).');
} finally {
  await build.close();
  await fs.rm(dir,{recursive:true,force:true});
}
