/**
 * Regression: prefab identity and scene emission for the three engines.
 * Node 24+ and installed project dependencies. DOM stubs limit MonoGame to loading
 * generated code into GameIDE's C# interpreter and running in-memory physics.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { registerHooks, stripTypeScriptTypes } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'wasmoon/dist/glue.wasm?url') return next('data:text/javascript,export default null;', context);
    if (context.parentURL?.startsWith('file:') && specifier.startsWith('.')) {
      const url = new URL(specifier, context.parentURL);
      for (const path of [url.href + '.ts', url.href + '/index.ts']) {
        if (existsSync(new URL(path))) return next(path, context);
      }
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    if (!url.endsWith('.ts')) return next(url, context);
    let text = readFileSync(new URL(url), 'utf8');
    // Vite provides this macro in the app; neither lazy tool is used in these fixture scenes.
    if (url.endsWith('/solar2d/codegen.ts')) text = text.replace(/^const (tilemapLoader|particlesLoader) = .*$/gm, 'const $1 = undefined;');
    return { format: 'module', shortCircuit: true, source: stripTypeScriptTypes(text, { mode: 'transform' }) };
  },
});

const { cloneFresh, newObject, newScene, defaultCollider } = await import('../src/tools/scene-editor/model.ts');
const { mergePrefab, newPrefabInstance, prefabTemplate } = await import('../src/tools/scene-editor/prefab-merge.ts');
const { colliderFilters } = await import('../src/tools/scene-editor/collider-filters.ts');
const { sceneCodegen: love } = await import('../src/extensions/love2d/scene.ts');
const { sceneCodegen: solar } = await import('../src/extensions/solar2d/codegen.ts');
const { sceneCodegen: mono } = await import('../src/extensions/monogame/codegen.ts');
const { Interpreter } = await import('../src/extensions/monogame/runtime/csharp/interp.ts');
const { parseFile } = await import('../src/extensions/monogame/runtime/csharp/parser.ts');
const { XnaRuntime } = await import('../src/extensions/monogame/runtime/xna.ts');
const { Handles } = await import('../src/extensions/love2d/runtime/common.ts');
const { Physics } = await import('../src/extensions/love2d/runtime/physics.ts');

const create = (name, x = 0) => newObject('rect', x, 0, name);
const base = () => {
  const gate = create('Comporta');
  const sensor = create('Sensor');
  sensor.props = { radius: 12, active: true };
  gate.children = [sensor, create('Trava')];
  return gate;
};
const pair = () => {
  const template = base();
  return [template, newPrefabInstance('prefabs/gate.prefab.json', template)];
};
const names = node => node.children.map(o => o.name);
const ids = node => node.children.map(o => o.id);

test('prefab: inserção e reordenação do modelo preservam as referências, as propriedades e o irmão novos', () => {
  const [template, before] = pair();
  const [sensorId, lockId] = ids(before);
  before.children[0].props.radius = 0;
  const next = structuredClone(template);
  next.children[0].props.active = false;
  next.children[1].props.locked = false;
  next.children.unshift(create('Luz'));
  next.children.reverse();

  const { instance } = mergePrefab(before, next);
  assert.deepEqual(names(instance), ['Trava', 'Sensor', 'Luz']);
  assert.deepEqual(ids(instance).slice(0, 2), [lockId, sensorId]);
  assert.deepEqual(instance.children[1].props, { radius: 0, active: false });
  assert.equal(instance.children[0].props.locked, false);
  assert.equal(mergePrefab(instance, next).instance.children[2].id, instance.children[2].id);
  assert.equal(before.children.length, 2);
});

test('prefab: duplicação, nomes repetidos, exclusão, promoção de filho local e reversão', () => {
  const [template, first] = pair();
  template.children[1].name = 'Sensor';
  const instance = mergePrefab(first, template).instance;
  const duplicate = cloneFresh(instance);
  assert.notDeepEqual(ids(instance), ids(duplicate));
  assert.deepEqual(ids(mergePrefab(duplicate, template).instance), ids(duplicate));

  const removed = instance.children.shift();
  instance.children.push(create('Luz'));
  assert.deepEqual(names(mergePrefab(instance, template).instance), ['Sensor', 'Luz']);
  const reverted = mergePrefab(instance, template, false).instance;
  assert.deepEqual(names(reverted), ['Sensor', 'Sensor']);
  assert.equal(reverted.children[1].id, instance.children[0].id);

  const promoted = prefabTemplate(instance, template.name);
  assert.equal(promoted.object.id, template.id);
  assert.equal(promoted.object.children[0].id, template.children[1].id);
  assert.ok(!promoted.object.children.some(c => c.id === removed.id));
  const light = instance.children[1];
  instance.prefab = { ...instance.prefab, base: promoted.object, ids: promoted.ids };
  assert.equal(mergePrefab(instance, promoted.object).instance.children[1].id, light.id);
});

test('prefab: legado migra nomes/IDs inequívocos e recusa atribuição ambígua', () => {
  const [template, old] = pair();
  delete old.prefab.ids;
  const next = structuredClone(template);
  next.children.unshift(create('Luz'));
  assert.deepEqual(ids(mergePrefab(old, next).instance).slice(1), ids(old));
  old.children[0].name = 'desconhecido';
  assert.throws(() => mergePrefab(old, next), /ambíguos/);
  assert.equal(old.children[0].name, 'desconhecido');
});

test('prefab: remover no modelo não descarta edição local existente', () => {
  const [template, current] = pair();
  const target = current.children[0];
  target.props.radius = 42;
  const next = structuredClone(template);
  next.children.shift();
  const updated = mergePrefab(structuredClone(current), next).instance;
  const retained = updated.children.find(o => o.id === target.id);
  assert.equal(retained.props.radius, 42);
  assert.ok(!Object.values(updated.prefab.ids).includes(target.id));
});

test('prefab: mudança de pai preserva ID, ciclo deixa a instância intacta', () => {
  const [template, current] = pair();
  const next = structuredClone(template);
  const [a, b] = next.children;
  a.children = [b];
  next.children = [a];
  assert.equal(mergePrefab(current, next).instance.children[0].children[0].id, current.children[1].id);
  const [a2, b2] = current.children;
  b2.children = [a2];
  current.children = [b2];
  assert.throws(() => mergePrefab(current, next), /ciclo/);
  assert.deepEqual(names(current), ['Trava']);
});

const project = (files = {}) => ({
  listFiles: async () => Object.keys(files),
  readText: async path => {
    if (!Object.hasOwn(files, path)) throw Error('arquivo ausente: ' + path);
    return JSON.stringify(files[path]);
  },
  manifest: { settings: { namespace: 'VerifyScenes' } },
});
function sceneFixture() {
  const scene = newScene('ComportaTest');
  const a = create('Sensor'), b = create('Sensor', 4), c = create('Acesso', 8);
  a.collider = { ...defaultCollider(a, 32, 32), sensor: true, category: 4, mask: 0 };
  b.collider = { ...defaultCollider(b, 32, 32), category: 2, mask: 4 };
  a.props = { radius: 0, armed: false, label: 'Sensor café', offset: 67.25001 };
  a.script = 'Gate.cs';
  scene.layers[0].objects.push(a, b, c);
  scene.camera.follow = a.id;
  scene.gravity = { x: 0, y: 0 };
  return { scene, a, b, c };
}

test('filtros: 0 é explícito e os geradores recusam valores fora dos 16 bits', async () => {
  const { scene, a } = sceneFixture();
  assert.deepEqual(colliderFilters(a.collider, a.name), { category: 4, mask: 0 });
  assert.deepEqual(colliderFilters({}, 'Default'), { category: 1, mask: 65535 });
  const [l] = await love.generate(scene, 'Gate.scene.json', project());
  const [s] = await solar.generate(scene, 'Gate.scene.json', project());
  assert.match(l.content, /fixture:setFilterData\(c.category, c.mask, 0\)/);
  assert.match(l.content, /category = 4,\s+mask = 0/);
  assert.match(s.content, /categoryBits = 4, maskBits = 0/);
  a.collider.mask = 65536;
  for (const gen of [love, solar, mono]) await assert.rejects(gen.generate(scene, 'Gate.scene.json', project()), /0 a 65535/);
});

test('filtros LÖVE preview: bit 4 não vira bit 8 e máscara zero não toca', () => {
  // Métodos reais do backend de preview, sem precisar carregar Canvas ou Lua.
  const physics = new Physics(new Handles());
  const w = physics.newWorld(0, 0, false);
  const a = physics.newBody(w, 0, 0, 'dynamic');
  const b = physics.newBody(w, 1, 0, 'static');
  const circle = physics.circle(0, 0, 8);
  const af = physics.newFixture(a, circle, 1);
  const bf = physics.newFixture(b, circle, 1);
  physics.fixtureCall(af, 'setFilterData', [4, 0, 0]);
  physics.fixtureCall(bf, 'setFilterData', [2, 4, 0]);
  physics.step1(w, 1 / 60);
  physics.step2(w);
  assert.equal(physics.bodyCall(a, 'isTouching', [b]), false);
  physics.fixtureCall(af, 'setFilterData', [4, 2, 0]);
  physics.step1(w, 1 / 60);
  physics.step2(w);
  assert.equal(physics.bodyCall(a, 'isTouching', [b]), true);
});

test('animação da cena: três destinos recusam quadro/clipe inválido e mantêm quadro repetido', async () => {
  const scene = newScene('AnimationFixture');
  const gate = newObject('sprite', 0, 0, 'Comporta');
  const path = 'Content/gate.atlas.json';
  gate.sprite = { asset: path, animation: 'Abrir' };
  scene.layers[0].objects.push(gate);
  const animFile = 'Content/gate.anim.json';
  const data = {
    [path]: { image: 'Content/gate.png', frames: [
      { name: 'Fechada', x: 0, y: 0, w: 16, h: 16 },
      { name: 'Aberta', x: 16, y: 0, w: 16, h: 16 },
    ] },
    [animFile]: { format: 'gameide-anim', atlas: path,
      clips: [{ name: 'Abrir', frames: ['Fechada', 'ausente', 'Aberta'], fps: 8, mode: 'once' }] },
    'Content/gate.png': '',
  };
  const generators = [love, solar, mono];
  const run = gen => gen.generate(scene, 'Gate.scene.json', project(data));
  for (const gen of generators) await assert.rejects(run(gen), /quadro "ausente" não existe/);
  data[animFile].clips[0].frames[1] = 'Fechada';
  assert.match((await run(solar))[0].content, /frames = \{ 1, 1, 2 \}, time = 375/);
  assert.match((await run(love))[0].content, /\{ 0, 0, 16, 16 \},\s+\{ 0, 0, 16, 16 \},\s+\{ 16, 0, 16, 16 \}/);
  assert.match((await run(mono))[1].content, /Rectangle\(0, 0, 16, 16\), new Rectangle\(0, 0, 16, 16\), new Rectangle\(16, 0, 16, 16\)/);
  data['Content/other.anim.json'] = structuredClone(data[animFile]);
  for (const gen of generators) await assert.rejects(run(gen), /duplicado/);
});

class Canvas extends EventTarget {
  width = 1280;
  height = 720;
  style = {};
  getContext() {
    return {
      createImageData(w, h) { return { data: new Uint8ClampedArray(w * h * 4) }; },
      putImageData() {},
    };
  }
}
globalThis.window ??= new EventTarget();
globalThis.HTMLCanvasElement ??= Canvas;
globalThis.ImageBitmap ??= class {};
globalThis.document ??= { createElement() { return new Canvas(); } };

test('MonoGame: carrega C# gerado no preview real, resolve câmera por ID, lê Props e filtra sobreposição', async () => {
  const { scene, a, b, c } = sceneFixture();
  const files = await mono.generate(scene, 'Gate.scene.json', project());
  const code = files[1].content;
  assert.match(code, /#warning Sensor: o script associado Gate\.cs/);
  assert.ok(!code.includes('Nodes["Sensor"] = '));
  const runtime = new XnaRuntime(new Canvas(), { images: new Map(), files: new Map() }, () => undefined);
  const interp = new Interpreter(runtime);
  runtime.interp = interp;
  interp.load(files.flatMap(f => parseFile(f.content, f.path).types));
  const sceneObject = interp.instantiate(interp.classes.get('ComportaTestScene'), []);
  assert.equal(interp.callVirtual(sceneObject, 'LoadContent', [null, runtime.gd]).found, true);
  const byId = id => interp.callVirtual(sceneObject, 'NodeById', [id]).v;
  assert.equal(byId(a.id).f.Id, a.id);
  assert.equal(byId(b.id).f.Id, b.id);
  assert.equal(sceneObject.f.CameraFollow, byId(a.id));
  assert.equal(interp.callVirtual(sceneObject, 'Node', ['Acesso']).v, byId(c.id));
  assert.equal(byId(a.id).f.Props.get_Item('radius'), 0);
  assert.equal(byId(a.id).f.Props.get_Item('armed'), false);
  assert.equal(byId(a.id).f.Props.get_Item('offset'), 67.25001);
  assert.equal(byId(a.id).f.Props.get_Item('label'), 'Sensor café');
  const overlaps = () => interp.callVirtual(sceneObject.f.Physics, 'Overlaps', [byId(a.id).f.Body, byId(b.id).f.Body]).v;
  assert.equal(overlaps(), false);
  byId(a.id).f.Body.f.MaskBits = 2;
  assert.equal(overlaps(), true);
  interp.callVirtual(sceneObject.f.Physics, 'Step', [1 / 60]);
  assert.equal(byId(a.id).f.Position.X, 0, 'sensor não empurra');
});

test('selected-scene preview launches generated scene without replacing project entry', async () => {
  const { scenePreviewFiles } = await import('../src/tools/scene-editor/scene-preview.ts');
  const path = 'scenes/Segunda sala.lua';
  const generated = [{ path, content: 'return { load = function() end }' }];
  const sceneFiles = scenePreviewFiles('love2d', generated);
  const text = (files, path) => new TextDecoder().decode(files.get(path));
  const original = new Map([['main.lua', new TextEncoder().encode('print("primeira sala")')]]);
  const snapshot = new Map([...original, ...sceneFiles]);
  assert.match(text(snapshot, 'main.lua'), /require\("scenes.Segunda sala"\)/);
  assert.match(text(snapshot, 'main.lua'), /love\.draw/);
  assert.equal(text(snapshot, path), generated[0].content);
  assert.match(text(original, 'main.lua'), /primeira sala/);
  assert.match(text(scenePreviewFiles('solar2d', generated), 'main.lua'), /composer\.gotoScene\("scenes.Segunda sala"\)/);
  assert.throws(() => scenePreviewFiles('love2d', [{ path: 'main.lua', content: '' }]), /renomeie/);
});
