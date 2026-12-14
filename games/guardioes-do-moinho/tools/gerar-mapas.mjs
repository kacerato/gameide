// Semeia os 3 mapas (primavera, outono, inverno) no formato do EDITOR DE TILEMAP da IDE.
//   node games/guardioes-do-moinho/tools/gerar-mapas.mjs [--force] [primavera ...]
// Sem --force não sobrescreve: depois de criado, o mapa é editado na IDE (tilemap + camada de objetos).
//  - camada de tiles "Chão"; cada tile do tileset tem propriedades: caminho / construivel / bloqueado
//  - camada de objetos "Rotas": spawn (props.rotas = "A,B"), ponto (props.rota, props.ordem), celeiro
//  - camada de objetos "Decoração": props.sprite = "decor#<quadro>" (moinho, casa, árvore, fardo...)
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { rng } from './png.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const W = 26, H = 14, T = 16;
const force = process.argv.includes('--force');
const so = process.argv.slice(2).filter((a) => !a.startsWith('--'));

// índices locais do tileset (ver tools/gerar-arte.mjs)
const LOTE = 16, TRIGO = 20, RELVA = 24, FLORES = 25, PEDRA = 26, ARBUSTO = 27, LAGO = 28, FARDO = 29, CERCA = 30, TOCO = 31;
const tileProperties = {};
for (let m = 0; m < 16; m++) tileProperties[m] = { caminho: true };
for (let i = 16; i < 20; i++) tileProperties[i] = { construivel: true };
for (let i = 20; i < 32; i++) tileProperties[i] = { bloqueado: true };

const MAPAS = {
  primavera: {
    nome: 'Campos da Primavera', seed: 101,
    rotas: { A: [[0, 7], [5, 7], [5, 3], [13, 3], [13, 7], [23, 7]], B: [[0, 7], [5, 7], [5, 11], [10, 11], [10, 9], [17, 9], [17, 7], [23, 7]] },
    spawns: [{ pos: [0, 7], rotas: 'A,B' }],
    celeiro: { cols: [21, 24], linhas: [4, 6], porta: [368, 112] },
    lotes: [[7, 4, 2, 2], [10, 5, 2, 2], [7, 8, 2, 1], [15, 5, 2, 1], [19, 8, 2, 1], [12, 10, 2, 2], [2, 5, 2, 1], [3, 9, 1, 2], [15, 1, 2, 1], [19, 5, 1, 1], [7, 12, 2, 1], [20, 10, 2, 1]],
    relva: [[0, 0, 5, 4], [16, 0, 5, 2], [20, 3, 6, 4], [24, 7, 2, 3], [0, 12, 4, 2], [22, 11, 4, 3]],
    pontos: [[1, 10, FLORES], [2, 11, FLORES], [9, 1, PEDRA], [18, 12, ARBUSTO], [11, 13, PEDRA], [23, 12, LAGO], [24, 12, LAGO], [3, 12, FARDO], [20, 0, ARBUSTO], [8, 6, FLORES], [16, 13, TOCO], [21, 9, CERCA], [22, 9, CERCA], [23, 9, CERCA]],
    decor: [['moinho', 40, 62], ['arvore_primavera', 72, 30], ['casa', 290, 30], ['arvore_primavera', 324, 28], ['fardo', 20, 216], ['poco', 404, 60], ['espantalho', 382, 160], ['arvore_primavera', 404, 214], ['aboboras', 360, 180]],
  },
  outono: {
    nome: 'Colheita de Outono', seed: 202,
    rotas: {
      A: [[0, 3], [8, 3], [8, 7], [3, 7], [3, 11], [23, 11]],
      B: [[0, 3], [8, 3], [8, 7], [12, 7], [12, 11], [23, 11]],
      C: [[17, 0], [17, 4], [14, 4], [14, 11], [23, 11]],
    },
    spawns: [{ pos: [0, 3], rotas: 'A,B' }, { pos: [17, 0], rotas: 'C' }],
    celeiro: { cols: [21, 24], linhas: [8, 10], porta: [368, 176] },
    lotes: [[5, 8, 2, 2], [9, 9, 2, 1], [10, 4, 2, 2], [15, 6, 2, 2], [3, 5, 2, 1], [19, 2, 2, 2], [19, 12, 2, 1], [6, 12, 2, 1], [2, 9, 1, 2], [11, 1, 2, 1], [16, 9, 2, 1], [21, 6, 2, 1], [13, 8, 1, 2], [10, 12, 2, 1]],
    relva: [[0, 0, 3, 2], [20, 7, 6, 4], [23, 0, 3, 5], [0, 12, 3, 2], [12, 12, 2, 2]],
    pontos: [[6, 1, ARBUSTO], [13, 1, PEDRA], [1, 6, FLORES], [6, 5, FLORES], [10, 13, FARDO], [24, 13, FARDO], [22, 3, LAGO], [21, 3, LAGO], [17, 13, TOCO], [1, 13, PEDRA], [4, 9, FLORES], [24, 12, ARBUSTO]],
    decor: [['moinho', 376, 72], ['casa', 34, 32], ['arvore_outono', 64, 30], ['arvore_outono', 166, 222], ['fardo', 150, 222], ['aboboras', 404, 220], ['arvore_outono', 330, 60], ['espantalho', 120, 108], ['poco', 24, 216]],
  },
  inverno: {
    nome: 'Geada do Inverno', seed: 303,
    rotas: {
      A: [[0, 2], [6, 2], [6, 6], [10, 6], [10, 2], [16, 2], [16, 8], [23, 8]],
      C: [[0, 2], [6, 2], [6, 6], [13, 6], [13, 11], [19, 11], [19, 8], [23, 8]],
      B: [[0, 11], [8, 11], [8, 9], [13, 9], [13, 11], [19, 11], [19, 8], [23, 8]],
    },
    spawns: [{ pos: [0, 2], rotas: 'A,C' }, { pos: [0, 11], rotas: 'B' }],
    celeiro: { cols: [21, 24], linhas: [5, 7], porta: [368, 128] },
    lotes: [[7, 3, 2, 2], [11, 3, 2, 2], [14, 4, 1, 2], [9, 10, 2, 1], [17, 9, 1, 2], [3, 4, 2, 2], [3, 8, 2, 1], [20, 3, 2, 1], [15, 12, 2, 1], [21, 10, 2, 1], [10, 8, 2, 1], [17, 4, 1, 2]],
    relva: [[0, 5, 2, 2], [19, 0, 7, 4], [22, 9, 4, 5], [0, 13, 7, 1], [9, 13, 4, 1]],
    pontos: [[2, 0, PEDRA], [12, 0, ARBUSTO], [4, 13, FARDO], [11, 13, PEDRA], [24, 10, LAGO], [25, 10, LAGO], [15, 7, TOCO], [1, 9, ARBUSTO], [5, 9, PEDRA], [22, 12, CERCA], [23, 12, CERCA], [24, 12, CERCA]],
    decor: [['moinho_neve', 344, 52], ['casa_neve', 392, 40], ['arvore_inverno', 18, 104], ['arvore_inverno', 120, 30], ['fardo_neve', 286, 140], ['arvore_inverno', 384, 220], ['casa_neve', 40, 222]],
  },
};

function gerar(id, m) {
  const R = rng(m.seed);
  const g = Array.from({ length: H }, () => new Array(W).fill(TRIGO));
  const cam = Array.from({ length: H }, () => new Array(W).fill(false));
  const segs = [];
  for (const pts of Object.values(m.rotas)) for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    if (x0 !== x1 && y0 !== y1) throw new Error(`${id}: segmento diagonal ${pts[i]} -> ${pts[i + 1]}`);
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let k = 0; k <= n; k++) cam[y0 + Math.sign(y1 - y0) * k][x0 + Math.sign(x1 - x0) * k] = true;
    segs.push([pts[i], pts[i + 1]]);
  }
  // ligações: só entre células consecutivas de algum segmento (caminhos paralelos não se fundem)
  const lig = Array.from({ length: H }, () => new Array(W).fill(0));
  for (const [[x0, y0], [x1, y1]] of segs) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)), dx = Math.sign(x1 - x0), dy = Math.sign(y1 - y0);
    for (let k = 0; k < n; k++) {
      const ax = x0 + dx * k, ay = y0 + dy * k, bx = ax + dx, by = ay + dy;
      const mA = dx > 0 ? 2 : dx < 0 ? 8 : dy > 0 ? 4 : 1, mB = dx > 0 ? 8 : dx < 0 ? 2 : dy > 0 ? 1 : 4;
      lig[ay][ax] |= mA; lig[by][bx] |= mB;
    }
  }
  // entradas pelas bordas do mapa
  for (const s of m.spawns) { const [x, y] = s.pos; if (x === 0) lig[y][x] |= 8; if (y === 0) lig[y][x] |= 1; if (x === W - 1) lig[y][x] |= 2; }
  for (const [x, y, w, h] of m.relva) for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (!cam[j][i]) g[j][i] = RELVA;
  for (let j = m.celeiro.linhas[0]; j <= m.celeiro.linhas[1]; j++) for (let i = m.celeiro.cols[0]; i <= m.celeiro.cols[1]; i++) g[j][i] = RELVA;
  for (const [x, y, w, h] of m.lotes) for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
    if (cam[j][i]) throw new Error(`${id}: lote sobre o caminho em ${i},${j}`);
    g[j][i] = LOTE + Math.floor(R() * 4);
  }
  for (const [x, y, t] of m.pontos) if (!cam[y][x]) g[y][x] = t;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    if (cam[j][i]) g[j][i] = lig[j][i];
    else if (g[j][i] === TRIGO) g[j][i] = TRIGO + Math.floor(R() * 4);
  }
  // relatório ASCII
  const ch = (v) => (v < 16 ? '#' : v < 20 ? 'o' : v < 24 ? '.' : v === RELVA ? 'g' : v === FLORES ? 'f' : v === PEDRA ? 'r' : v === ARBUSTO ? 'b' : v === LAGO ? 'w' : v === FARDO ? 'h' : v === CERCA ? 'c' : 't');
  console.log(`\n${id} (${m.nome})\n` + g.map((l) => l.map(ch).join('')).join('\n'));

  let oid = 1;
  const rotas = [];
  m.spawns.forEach((s, k) => rotas.push({ id: oid++, name: 'spawn' + (k + 1), type: 'spawn', x: s.pos[0] * T + 8, y: s.pos[1] * T + 8, width: 16, height: 16, properties: { rotas: s.rotas } }));
  for (const [nome, pts] of Object.entries(m.rotas)) {
    // o primeiro ponto é o spawn e o último fica sob a porta do celeiro: só os do meio viram objetos
    pts.slice(1, -1).forEach((p, k) => rotas.push({ id: oid++, name: `${nome}${k + 1}`, type: 'ponto', x: p[0] * T + 8, y: p[1] * T + 8, width: 0, height: 0, properties: { rota: nome, ordem: k + 1 } }));
    const ult = pts[pts.length - 1];
    rotas.push({ id: oid++, name: `${nome}fim`, type: 'ponto', x: ult[0] * T + 8, y: ult[1] * T + 8, width: 0, height: 0, properties: { rota: nome, ordem: pts.length - 1 } });
  }
  rotas.push({ id: oid++, name: 'celeiro', type: 'celeiro', x: m.celeiro.porta[0], y: m.celeiro.porta[1], width: 56, height: 48, properties: { sprite: id === 'inverno' ? 'decor#celeiro_neve' : 'decor#celeiro' } });
  const decor = m.decor.map(([s, x, y]) => ({ id: oid++, name: s, type: 'decor', x, y, width: 0, height: 0, properties: { sprite: 'decor#' + s } }));

  const mapa = {
    format: 'gameide-tilemap', version: 1, width: W, height: H, tileWidth: T, tileHeight: T, background: '#d39a30',
    properties: { nome: m.nome, estacao: id },
    tilesets: [{ name: id, image: `assets/tiles-${id}.png`, imageWidth: 128, imageHeight: 64, tileWidth: T, tileHeight: T, margin: 0, spacing: 0, columns: 8, tileCount: 32, firstGid: 1, tileProperties }],
    layers: [
      { id: 1, name: 'Chão', type: 'tile', visible: true, opacity: 1, collision: false, data: g.flat().map((v) => v + 1) },
      { id: 2, name: 'Rotas', type: 'object', visible: true, opacity: 1, color: '#ff5040', objects: rotas },
      { id: 3, name: 'Decoração', type: 'object', visible: true, opacity: 1, color: '#5ef2be', objects: decor },
    ],
    nextLayerId: 4, nextObjectId: oid,
  };
  // JSON estável no estilo do editor: uma linha do mapa por linha
  let txt = JSON.stringify(mapa, null, 1);
  txt = txt.replace(/"data": \[\s*([\d,\s]+?)\s*\]/, (_, d) => {
    const nums = d.split(/[,\s]+/).filter(Boolean);
    const linhas = [];
    for (let j = 0; j < H; j++) linhas.push('   ' + nums.slice(j * W, (j + 1) * W).join(','));
    return '"data": [\n' + linhas.join(',\n') + '\n  ]';
  });
  return txt;
}

mkdirSync(join(ROOT, 'maps'), { recursive: true });
for (const [id, m] of Object.entries(MAPAS)) {
  if (so.length && !so.includes(id)) continue;
  const txt = gerar(id, m);
  const f = join(ROOT, 'maps', id + '.tilemap.json');
  if (existsSync(f) && !force) { console.log(`(${id} já existe: edite na IDE ou use --force)`); continue; }
  writeFileSync(f, txt);
}
