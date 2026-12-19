import { moveBlock, planBlockMove } from './block-move';
import realFarm from '../../../games/vale-do-orvalho/maps/fazenda.tilemap.json';
import { blobOrder, retileAll, terrainIndex } from './autotile';
import { fromTiled, newTilemap, solidCell, tileProps, toTiled, toTmx, type TileLayer, type Tileset } from './model';

function eq<T>(got: T, expected: T, label: string) {
  const stable = (value: unknown) => JSON.stringify(value, (_key, v) => v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
  if (stable(got) !== stable(expected)) {
    throw new Error(label + ': obtido ' + JSON.stringify(got) + '; esperado ' + JSON.stringify(expected));
  }
}
function water(frames: number): Tileset {
  return {
    name: 'Água & gelo', image: 'assets/água.png', firstGid: 1, tileCount: 48 * frames,
    tileWidth: 16, tileHeight: 16, columns: 8, imageWidth: 128, imageHeight: 96 * frames, margin: 0, spacing: 0,
    id: 'agua', terrainNames: { water: 'Água' }, terrainRules: { water: Array.from({ length: 16 }, (_, i) => i * frames) },
    terrainProperties: { water: { solid: true } }, properties: { solid: false, friction: .25, label: 'Frio & gelo' },
    tileProperties: { [47 * frames]: { solid: false }, [0]: { solid: true } },
    blob: { type: 'water', frames, indices: Object.fromEntries(blobOrder.map((m, i) => [m, i * frames])), fills: [47 * frames], fps: 8 },
  };
}

const io = {
  readText: async (rel: string) => { throw Error('Arquivo inesperado: ' + rel); },
  imageSize: async () => { throw Error('As dimensões deveriam estar no tileset'); },
};

const tests: [string, () => Promise<void> | void][] = [
  ['Mover bloco na Fazenda real: sobreposição, camadas, IDs e posições relativas', () => {
    const farm = structuredClone(realFarm) as ReturnType<typeof newTilemap>;
    const before = JSON.stringify(farm);
    const src = { ax: 4, ay: 2, bx: 7, by: 7 }, where = { x: 6, y: 2 };
    const ids = new Set(farm.layers.map(l => l.id));
    const preview = planBlockMove(farm, src, where, ids);
    if (!preview.ok) throw new Error(preview.reason);
    const result = moveBlock(farm, src, where, ids);
    eq(JSON.stringify(farm), before, 'origem intacta durante a prévia e aplicação');
    if (!result.ok) throw new Error(result.reason);
    const objects = result.map.layers.flatMap(l => l.type === 'object' ? l.objects : []);
    const original = farm.layers.flatMap(l => l.type === 'object' ? l.objects : []);
    for (const [name, x, y] of [['casa_lia', 112, 40], ['para_casa', 144, 96], ['casa', 144, 112]] as const) {
      const got = objects.find(o => o.name === name)!;
      eq([got.x, got.y, got.id], [x, y, original.find(o => o.name === name)!.id], name);
    }
    eq(result.map.nextObjectId, farm.nextObjectId, 'não consome IDs');
    const c = (farm.layers.find(l => l.type === 'tile' && l.collision) as TileLayer).data;
    const after = (result.map.layers.find(l => l.type === 'tile' && l.collision) as TileLayer).data;
    eq(Array.from({length: 6}, (_, y) => Array.from({length: 4}, (_, x) => after[(y + 2) * farm.width + x + 6] && c[(y + 2) * farm.width + x + 4])),
      Array.from({length: 6}, (_, y) => c.slice((y + 2) * farm.width + 4, (y + 2) * farm.width + 8)), 'sólidos mantidos');
    eq(moveBlock(farm, src, { x: 38, y: 2 }, ids).ok, false, 'rejeita corte na borda');
  }],
  ['Mover bloco avisa sobre sobrescrita, mantém furos e não toca camadas excluídas', () => {
    const m = newTilemap(5, 1);
    const top = m.layers[0] as TileLayer, mask = m.layers[1] as TileLayer;
    top.data = [1, 2, 0, 8, 9]; mask.data = [0, 1, 1, 0, 0];
    const src = { ax: 0, ay: 0, bx: 2, by: 0 }, ids = new Set([top.id]);
    const where = { x: 2, y: 0 }, plan = planBlockMove(m, src, where, ids);
    if (!plan.ok) throw new Error(plan.reason);
    eq(plan.overwritten, 1, 'sobrescrita no destino');
    const result = moveBlock(m, src, where, ids);
    if (!result.ok) throw new Error(result.reason);
    eq((result.map.layers[0] as TileLayer).data, [0, 0, 1, 2, 9], 'furos transparentes');
    eq(result.map.layers[1], mask, 'camada fora da seleção');
  }],
  ['47 peças, variação e quadros herdam o terreno', () => {
    for (const frames of [1, 2]) {
      const m = newTilemap(3, 3);
      m.tilesets = [water(frames)];
      const d = (m.layers[0] as TileLayer).data;
      d.fill(15 * frames + 1); retileAll(m);
      eq(solidCell(m, 4), true, 'centro antes');
      d[2] = 0; retileAll(m);
      eq(solidCell(m, 4), true, 'centro após remover o vizinho nordeste');
      const different = [...terrainIndex(m).keys()].filter(gid => tileProps(m, gid).solid !== (gid !== 47 * frames + 1));
      eq(different, [], 'solidez efetiva de cada quadro');
    }
  }],
  ...(['TMJ', 'TMX'] as const).map<[string, () => Promise<void>]>((kind) => [kind + ': propriedades, colisão, camadas e autotile ida e volta', async () => {
    const m = newTilemap(3, 2);
    m.tilesets = [water(2)];
    m.autotile = { edgeConnects: false };
    const draw = m.layers[0] as TileLayer, col = m.layers[1] as TileLayer;
    draw.data = [1, 95, 94, 0, 0, 0]; draw.above = true; draw.name = 'Folhagem'; draw.id = 9;
    col.data[2] = 1; col.name = 'Máscara';
    m.layers[2].opacity = .4;
    m.nextLayerId = 18; m.nextObjectId = 42;
    const name = 'maps/m.' + kind.toLowerCase();
    const text = kind === 'TMJ' ? JSON.stringify(toTiled(m, name)) : toTmx(m, name);
    const parsed = await fromTiled(text, name, io);
    eq(parsed.tilesets[0].image, 'assets/água.png', 'caminho de imagem');
    eq(parsed.tilesets[0].properties, m.tilesets[0].properties, 'propriedades do conjunto');
    eq(parsed.tilesets[0].terrainRules, m.tilesets[0].terrainRules, 'regras de terreno');
    eq(parsed.tilesets[0].blob, m.tilesets[0].blob, 'máscaras, variante e quadros');
    eq(parsed.tilesets[0].tileProperties, m.tilesets[0].tileProperties, 'overrides inclusive iguais ao herdado');
    eq(parsed.autotile?.edgeConnects, false, 'borda do mapa');
    eq(parsed.layers[0].id, 9, 'ID da camada');
    eq((parsed.layers[0] as TileLayer).above, true, 'Acima do jogador');
    eq((parsed.layers[0] as TileLayer).data, draw.data, 'GIDs');
    eq((parsed.layers[1] as TileLayer).data, col.data, 'células de colisão');
    eq(parsed.layers[2].opacity, .4, 'opacidade dos objetos');
    eq([parsed.nextLayerId, parsed.nextObjectId], [18, 42], 'contadores');
    eq([0, 1, 2].map(i => solidCell(parsed, i)), [true, false, true], 'sólido, exceção e canto');
  }]),
  ['TSJ/TSX externo sem metadados privados', async () => {
    const tile = { id: 1, properties: [{ name: 'solid', type: 'bool', value: false }] };
    const t = { name: 'pedra', image: '../assets/pedra.png', imagewidth: 32, imageheight: 16, tilewidth: 16, tileheight: 16, tilecount: 2, columns: 2, properties: [{ name: 'solid', type: 'bool', value: true }], tiles: [tile] };
    const props = '<properties><property name="solid" type="bool" value="true"/></properties>';
    const child = '<tile id="1"><properties><property name="solid" type="bool" value="false"/></properties></tile>';
    const tsx = '<tileset name="pedra" tilewidth="16" tileheight="16" tilecount="2" columns="2">' + props + '<image source="../assets/pedra.png" width="32" height="16"/>' + child + '</tileset>';
    for (const xml of [false, true]) {
      const map = xml
        ? '<map width="2" height="1" tilewidth="16" tileheight="16"><tileset firstgid="1" source="../sets/pedra.tsx"/><layer id="7" name="Fundo"><data encoding="csv">1,2</data></layer></map>'
        : JSON.stringify({ width: 2, height: 1, tilewidth: 16, tileheight: 16, tilesets: [{ firstgid: 1, source: '../sets/pedra.tsj' }], layers: [{ id: 7, name: 'Fundo', type: 'tilelayer', data: [1, 0x10000002] }] });
      const parsed = await fromTiled(map, 'levels/m.' + (xml ? 'tmx' : 'tmj'), { ...io, readText: async rel => {
        eq(rel, 'sets/pedra.' + (xml ? 'tsx' : 'tsj'), 'caminho do tileset');
        return xml ? tsx : JSON.stringify(t);
      } });
      eq(parsed.tilesets[0]?.image, 'assets/pedra.png', 'imagem externa');
      eq([solidCell(parsed, 0), solidCell(parsed, 1)], [true, false], 'override padrão de Tiled');
    }
  }],
];

const output = document.getElementById('results')!;
const report: string[] = [];
let failures = 0;
for (const [name, test] of tests) {
  try { await test(); report.push('OK: ' + name); }
  catch (err) { failures++; report.push('FALHOU: ' + name + '\n' + (err instanceof Error ? err.message : String(err))); }
}
output.textContent = report.join('\n');
output.dataset.failures = String(failures);
