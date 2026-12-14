// Rascunho dos 30 níveis do Faroleiro -> niveis/<id>.tilemap.json (formato do editor de tilemap da GameIDE).
// Cada nível é uma grade lógica: o terreno (ilhas) é gerado em volta das peças que ficam em terra.
// Depois de gerado, o nível é aberto e ajustado no editor de tilemap da IDE; ver docs/NIVEIS.md.
// Uso: node tools/gera-niveis.mjs [id ...]   (sem ids: todos; NÃO sobrescreve níveis marcados como "editado" no editor)
//
// Grade: '.' automático · '~' mar · '#' terra · 'R' rocha · 'r' recife · 'o' encaixe vazio · letras = peças da legenda
// Legenda: 'farol E w gira' | 'espelho / gira move mare=alta' | 'divisor \\ gira' | 'prisma move' | 'filtro r move'
//          'lanterna' | 'cristal y' | 'sino'     (cores: w r g b y m c · direções E S W N)
import { readFileSync, existsSync } from 'node:fs';
import { writeJson, hash2 } from './lib/img.mjs';
import { NIVEIS } from './niveis-dados.mjs';

const TS = {
  name: 'Arquipélago', id: 'arquipelago', image: 'assets/img/terreno.png', imageWidth: 256, imageHeight: 48,
  tileWidth: 16, tileHeight: 16, margin: 0, spacing: 0, firstGid: 1, columns: 16, tileCount: 48,
  terrainRules: { terra: Array.from({ length: 16 }, (_, i) => i) },
  terrainNames: { terra: 'Ilha' },
  terrainProperties: { terra: { terreno: 'terra' } },
  tileProperties: {
    16: { terreno: 'mar' },
    17: { terreno: 'rocha', solid: true }, 18: { terreno: 'rocha', solid: true }, 19: { terreno: 'rocha', solid: true },
    20: { terreno: 'recife' }, 21: { terreno: 'recife' },
    22: { encaixe: true },
    23: { decoracao: 'tufo' }, 24: { decoracao: 'flores' }, 25: { decoracao: 'conchas' }, 26: { decoracao: 'coqueiro' },
  },
};
const MAR = 17, ROCHAS = [18, 19, 20], RECIFE = 21, ENCAIXE = 23, DECOR = { tufo: 24, flores: 25, conchas: 26 };
const DIRS = { E: 0, S: 1, W: 2, N: 3 };
const EM_TERRA = new Set(['farol', 'lanterna', 'cristal', 'sino']);
const SPRITE = { farol: 'farol', espelho: 'espelho', divisor: 'divisor', prisma: 'prisma', filtro: 'filtro_moldura', lanterna: 'lanterna_apagada', cristal: 'cristal', sino: 'sino_0' };

function parseLegenda(s) {
  const t = s.trim().split(/\s+/);
  const p = { tipo: t[0] };
  for (const w of t.slice(1)) {
    if (w in DIRS) p.dir = DIRS[w];
    else if (w === '/' ) p.o = 0;
    else if (w === '\\') p.o = 1;
    else if (/^[wrgbymc]$/.test(w)) p.cor = w;
    else if (w === 'gira') p.gira = true;
    else if (w === 'move') p.move = true;
    else if (w.startsWith('mare=')) p.mare = w.slice(5);
    else throw new Error(`legenda: "${w}" em "${s}"`);
  }
  return p;
}

function gera(n) {
  const linhas = n.grade.map((l) => l.replace(/\s+$/, ''));
  const h = linhas.length, w = Math.max(...linhas.map((l) => l.length));
  const cel = (x, y) => linhas[y]?.[x] ?? '.';
  const pecas = [];
  const forca = new Map(); // índice -> 'terra' | 'mar'
  const rochas = new Set(), recifes = new Set(), encaixes = new Set();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = cel(x, y), k = y * w + x;
    if (c === '.') continue;
    if (c === '~') forca.set(k, 'mar');
    else if (c === '#') forca.set(k, 'terra');
    else if (c === 'R') { rochas.add(k); forca.set(k, 'mar'); }
    else if (c === 'r') { recifes.add(k); forca.set(k, 'mar'); }
    else if (c === 'o') { encaixes.add(k); forca.set(k, 'mar'); }
    else {
      const leg = n.legenda[c];
      if (!leg) throw new Error(`${n.id}: letra "${c}" sem legenda`);
      const p = { ...parseLegenda(leg), x: x + 1, y: y + 1 };
      pecas.push(p);
      if (EM_TERRA.has(p.tipo)) forca.set(k, 'terra');
      if (p.move) { encaixes.add(k); forca.set(k, 'mar'); }
    }
  }
  // ilhas em volta das peças de terra (campo suave + ruído), com o "#"/"~" do autor por cima
  const ancoras = pecas.filter((p) => EM_TERRA.has(p.tipo));
  const seed = n.id.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 9973;
  const terra = new Array(w * h).fill(false);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = -0.5 + (hash2(x, y, seed) - 0.5) * 0.45;
    for (const a of ancoras) { const d2 = (a.x - 1 - x) ** 2 + (a.y - 1 - y) ** 2; s += Math.exp(-d2 / 3.4) * 0.9; }
    for (const [k, v] of forca) if (v === 'terra') { const ax = k % w, ay = Math.floor(k / w); s += Math.exp(-((ax - x) ** 2 + (ay - y) ** 2) / 2) * 0.4; }
    terra[y * w + x] = s > 0;
  }
  for (const [k, v] of forca) terra[k] = v === 'terra';
  // suaviza: fecha buracos de 1 célula e remove pontas soltas que não são âncoras
  for (let it = 0; it < 2; it++) {
    const t2 = terra.slice();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = y * w + x;
      if (forca.has(k)) continue;
      const viz = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => terra[(y + dy) * w + x + dx] && x + dx >= 0 && x + dx < w && y + dy >= 0 && y + dy < h).length;
      if (!terra[k] && viz >= 3) t2[k] = true;
      if (terra[k] && viz <= 0) t2[k] = false;
    }
    terra.splice(0, terra.length, ...t2);
  }
  const ehTerra = (x, y) => x >= 0 && y >= 0 && x < w && y < h && terra[y * w + x];
  const camadaTerreno = [], camadaRochas = [], camadaEncaixes = [], camadaDecor = [];
  const ocupado = new Set(pecas.map((p) => (p.y - 1) * w + p.x - 1));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = y * w + x;
    if (terra[k]) {
      const m = (ehTerra(x, y - 1) ? 1 : 0) | (ehTerra(x + 1, y) ? 2 : 0) | (ehTerra(x, y + 1) ? 4 : 0) | (ehTerra(x - 1, y) ? 8 : 0);
      camadaTerreno.push(1 + m);
    } else camadaTerreno.push(MAR);
    camadaRochas.push(rochas.has(k) ? ROCHAS[Math.floor(hash2(x, y, seed + 1) * 3)] : recifes.has(k) ? RECIFE : 0);
    camadaEncaixes.push(encaixes.has(k) ? ENCAIXE : 0);
    let d = 0;
    if (terra[k] && !ocupado.has(k) && !encaixes.has(k)) {
      const r = hash2(x, y, seed + 2);
      const borda = !(ehTerra(x, y - 1) && ehTerra(x + 1, y) && ehTerra(x, y + 1) && ehTerra(x - 1, y));
      if (r < 0.22) d = DECOR.tufo; else if (r < 0.3) d = DECOR.flores; else if (borda && r < 0.36) d = DECOR.conchas;
    }
    camadaDecor.push(d);
  }
  let oid = 1;
  const objetos = pecas.map((p) => {
    const props = { sprite: `assets/img/pecas.atlas.json#${SPRITE[p.tipo]}` };
    if (p.dir !== undefined) props.dir = ['E', 'S', 'W', 'N'][p.dir];
    if (p.o !== undefined) props.orientacao = p.o === 0 ? '/' : '\\';
    if (p.cor) props.cor = p.cor;
    if (p.gira) props.gira = true;
    if (p.move) props.move = true;
    if (p.mare) props.mare = p.mare;
    return { id: oid++, name: p.tipo, type: p.tipo, x: (p.x - 1) * 16, y: (p.y - 1) * 16 + (p.tipo === 'farol' ? 0 : 0), width: 16, height: 16, properties: props };
  });
  const props = { nome: n.nome, par: n.par ?? 0, dica: n.dica, ilha: Number(n.id[0]) };
  if (n.mare) props.mare = n.mare;
  if (n.ciclo) props.ciclo = n.ciclo;
  if (n.ensina) props.ensina = n.ensina;
  return {
    format: 'gameide-tilemap', version: 1, width: w, height: h, tileWidth: 16, tileHeight: 16, background: '#0f1e44',
    tilesets: [TS],
    layers: [
      { id: 1, name: 'Terreno', type: 'tile', visible: true, opacity: 1, collision: false, data: camadaTerreno },
      { id: 2, name: 'Rochas e recifes', type: 'tile', visible: true, opacity: 1, collision: false, data: camadaRochas },
      { id: 3, name: 'Encaixes', type: 'tile', visible: true, opacity: 1, collision: false, data: camadaEncaixes },
      { id: 4, name: 'Decoração', type: 'tile', visible: true, opacity: 1, collision: false, data: camadaDecor },
      { id: 5, name: 'Peças', type: 'object', visible: true, opacity: 1, color: '#ffcf6e', objects: objetos },
    ],
    nextLayerId: 6, nextObjectId: oid, properties: props, autotile: { edgeConnects: true },
  };
}

function stringify(map) {
  // mesmo formato do editor: uma linha do mapa por linha
  const rows = new Map();
  const tmp = { ...map, layers: map.layers.map((l, i) => {
    if (l.type !== 'tile') return l;
    const key = `@@rows${i}@@`;
    const lines = [];
    for (let r = 0; r < l.data.length; r += map.width) lines.push('        ' + l.data.slice(r, r + map.width).join(', '));
    rows.set(key, '[\n' + lines.join(',\n') + '\n      ]');
    return { ...l, data: key };
  }) };
  let out = JSON.stringify(tmp, null, 2);
  for (const [k, v] of rows) out = out.replace(`"${k}"`, v);
  return out + '\n';
}

import { writeFileSync, mkdirSync } from 'node:fs';
mkdirSync('niveis', { recursive: true });
const pedidos = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const forcar = process.argv.includes('--forcar');
let n = 0, pulados = [];
for (const nv of NIVEIS) {
  if (pedidos.length && !pedidos.includes(nv.id)) continue;
  const arq = `niveis/${nv.id}.tilemap.json`;
  if (!forcar && existsSync(arq)) {
    const atual = JSON.parse(readFileSync(arq, 'utf8'));
    if (atual.properties?.editado) { pulados.push(nv.id); continue; }
  }
  writeFileSync(arq, stringify(gera(nv)));
  n++;
}
writeJson('niveis/lista.json', NIVEIS.map((x) => x.id));
console.log(`${n} níveis gerados` + (pulados.length ? `; mantidos (editados no editor): ${pulados.join(', ')}` : ''));
