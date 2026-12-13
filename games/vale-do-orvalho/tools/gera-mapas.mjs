// OBSOLETO: os mapas já foram convertidos para os terrenos finais (tools/converte-mapas.mjs) e são
// editados no editor de tilemap. Rodar este script de novo APAGA essas edições.
// Gera o RASCUNHO dos 6 mapas no formato .tilemap.json do editor de tilemap do GameIDE.
// Depois de gerados, os mapas são ajustados no próprio editor (pintar, autotile, objetos).
// ATENÇÃO: rodar de novo sobrescreve maps/*.tilemap.json. Use --so=<id> para gerar só um.
// node games/vale-do-orvalho/tools/gera-mapas.mjs [--so=fazenda]
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { rng } from './lib/pixels.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const IDX = JSON.parse(readFileSync(join(ROOT, 'assets/tmp/terreno.indices.json'), 'utf8'));
const OBJ = Object.fromEntries(JSON.parse(readFileSync(join(ROOT, 'assets/tmp/objetos.atlas.json'), 'utf8')).frames.map((f) => [f.name, f]));
const only = (process.argv.find((a) => a.startsWith('--so=')) || '').slice(5);
const T = 16;
const gid = (name) => { if (!(name in IDX)) throw new Error('tile ' + name); return IDX[name] + 1; };
const FAM = { grass: 0, dirt: 16, water: 32 };

class TMap {
  constructor(id, w, h, props) {
    this.id = id; this.w = w; this.h = h; this.props = props;
    this.chao = new Array(w * h).fill(0); this.terreno = new Array(w * h).fill(0); this.deco = new Array(w * h).fill(0);
    this.col = new Array(w * h).fill(0); this.acima = new Array(w * h).fill(0);
    this.fam = new Array(w * h).fill(null); this.objects = []; this.nextId = 1; this.r = rng(id.length * 7919);
  }
  i(x, y) { return y * this.w + x; }
  ok(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  fill(layer, x, y, w, h, name) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (this.ok(i, j)) this[layer][this.i(i, j)] = typeof name === 'function' ? gid(name(i, j)) : (name ? gid(name) : 0); }
  terrain(x, y, w, h, fam) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (this.ok(i, j)) this.fam[this.i(i, j)] = fam; }
  blob(cx, cy, rx, ry, fam) { for (let j = cy - ry; j <= cy + ry; j++) for (let i = cx - rx; i <= cx + rx; i++) if (((i - cx) / rx) ** 2 + ((j - cy) / ry) ** 2 <= 1.05 && this.ok(i, j)) this.fam[this.i(i, j)] = fam; }
  solid(x, y, w = 1, h = 1, v = 1) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (this.ok(i, j)) this.col[this.i(i, j)] = v; }
  border(exits = []) {
    for (let x = 0; x < this.w; x++) { this.solid(x, 0); this.solid(x, this.h - 1); }
    for (let y = 0; y < this.h; y++) { this.solid(0, y); this.solid(this.w - 1, y); }
    for (const [x, y, w, h] of exits) this.solid(x, y, w, h, 0);
  }
  obj(type, name, x, y, w, h, properties = {}) { this.objects.push({ id: this.nextId++, name, type, x, y, width: w, height: h, properties }); }
  spawn(name, tx, ty, dir) { this.obj('spawn', name, tx * T, ty * T, T, T, { dir }); }
  ponto(name, tx, ty, dir = 'sul') { this.obj('ponto', name, tx * T, ty * T, T, T, { dir }); }
  porta(tx, ty, w, h, destino, entrada, extra = {}) { this.obj('porta', 'para_' + destino, tx * T, ty * T, w * T, h * T, { destino, entrada, ...extra }); }
  /** sprite do atlas "objetos" com a BASE no fim da linha `bottomRow` e centro em `cx` (px) */
  sprite(type, frame, cx, bottomPx, props = {}, collideRows = 1) {
    const f = OBJ[frame]; if (!f) throw new Error('objeto ' + frame);
    const x = Math.round(cx - f.w / 2), y = bottomPx - f.h;
    this.obj(type, frame, x, y, f.w, f.h, { sprite: frame, ...props });
    if (collideRows > 0) {
      for (let j = Math.ceil(bottomPx / T) - collideRows; j < Math.ceil(bottomPx / T); j++)
        for (let i = 0; i < this.w; i++) { const c = i * T + 8; if (c > x + 1 && c < x + f.w - 1) this.solid(i, j); }
    }
    return { x, y, w: f.w, h: f.h };
  }
  /** construção com a porta centrada no tile (doorTx) e base na linha bottomTy */
  building(frame, doorTx, bottomTy, destino, entrada, depth = 3, porta = {}) {
    const f = OBJ[frame];
    const r = this.sprite('construcao', frame, doorTx * T + 8, bottomTy * T, {}, depth);
    this.solid(doorTx, bottomTy - 1, 1, 1, 0);
    if (destino) this.porta(doorTx, bottomTy - 1, 1, 1, destino, entrada, porta);
    else this.obj('placa', frame + '_porta', doorTx * T, (bottomTy - 1) * T, T, T, { texto: porta.texto ?? 'A porta está trancada.' });
    return r;
  }
  tree(kind, tx, ty, collide = true) { this.sprite('decor', 'arvore_' + kind, tx * T + 8, (ty + 1) * T, {}, collide ? 1 : 0); }
  autotile() {
    const edgeIn = this.props.bordaConecta !== false;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const f = this.fam[this.i(x, y)]; if (!f) continue;
      let m = 0;
      [[0, -1, 1], [1, 0, 2], [0, 1, 4], [-1, 0, 8]].forEach(([dx, dy, bit]) => {
        const nx = x + dx, ny = y + dy;
        if (!this.ok(nx, ny)) { if (edgeIn) m |= bit; return; }
        if (this.fam[this.i(nx, ny)] === f) m |= bit;
      });
      this.terreno[this.i(x, y)] = FAM[f] + m + 1;
      if (f === 'water') this.col[this.i(x, y)] = this.col[this.i(x, y)] === 2 ? 0 : 1;
    }
  }
  json() {
    this.autotile();
    const n = this.w * this.h;
    const col = this.col.map((v) => (v === 1 ? 1 : 0));
    return JSON.stringify({
      format: 'gameide-tilemap', version: 1, width: this.w, height: this.h, tileWidth: T, tileHeight: T, background: this.props.fundo ?? '#3f2631',
      tilesets: [{ name: 'terreno', image: 'assets/tmp/terreno.png', imageWidth: 256, imageHeight: 128, tileWidth: T, tileHeight: T, margin: 0, spacing: 0, columns: 16, tileCount: 128, firstGid: 1,
        terrainRules: { grass: [...Array(16).keys()].map((i) => i), dirt: [...Array(16).keys()].map((i) => 16 + i), water: [...Array(16).keys()].map((i) => 32 + i) } }],
      layers: [
        { id: 1, name: 'Chão', type: 'tile', visible: true, opacity: 1, collision: false, data: this.chao },
        { id: 2, name: 'Terreno', type: 'tile', visible: true, opacity: 1, collision: false, data: this.terreno },
        { id: 3, name: 'Decoração', type: 'tile', visible: true, opacity: 1, collision: false, data: this.deco },
        { id: 4, name: 'Colisão', type: 'tile', visible: true, opacity: 0.5, collision: true, data: col },
        { id: 5, name: 'Objetos', type: 'object', visible: true, opacity: 1, color: '#4fa3ff', objects: this.objects },
        { id: 6, name: 'Acima', type: 'tile', visible: true, opacity: 1, collision: false, data: this.acima.length === n ? this.acima : new Array(n).fill(0) },
      ],
      nextLayerId: 7, nextObjectId: this.nextId, properties: this.props,
    }, null, 1);
  }
}

const grassVar = (m) => (x, y) => { const v = m.r(); return v < 0.06 ? 'grama_flores' : v < 0.1 ? 'grama_flores_2' : v < 0.4 ? 'grama_2' : v < 0.6 ? 'grama_3' : 'grama'; };
function scatterDeco(m, x, y, w, h, names, chance) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (m.r() < chance && !m.fam[m.i(i, j)] && !m.col[m.i(i, j)]) m.deco[m.i(i, j)] = gid(names[Math.floor(m.r() * names.length)]); }

const MAPS = {};

/* ------------------------------------------------------------------ FAZENDA */
MAPS.fazenda = () => {
  const m = new TMap('fazenda', 40, 30, { nome: 'Pomar da Lia', musica: 'fazenda', externo: true, fazenda: true });
  m.fill('chao', 0, 0, 40, 30, grassVar(m));
  m.border([[39, 7, 1, 4], [18, 29, 3, 1]]);
  // caminhos de terra
  m.terrain(7, 7, 2, 3, 'dirt'); m.terrain(7, 8, 33, 2, 'dirt'); m.terrain(18, 9, 3, 21, 'dirt');
  // lago
  m.blob(33, 21, 4, 3, 'water'); m.blob(30, 23, 3, 2, 'water');
  // casa e caixa de envio
  m.building('casa_lia', 7, 7, 'casa', 'porta', 3);
  m.spawn('casa', 7, 7, 'sul');
  m.sprite('caixa_envio', 'caixa_envio', 12 * T, 7 * T, {}, 1);
  m.sprite('placa', 'placa', 4 * T + 8, 8 * T, { texto: 'Pomar da Lia. Herança da vovó Rosa.' }, 1);
  m.sprite('decor', 'poco', 15 * T, 6 * T, {}, 1);
  // árvores da borda
  for (let x = 1; x < 39; x += 3) if (x < 4 || x > 10) m.tree(x % 2 ? 'pinheiro' : 'carvalho', x, 1, true);
  for (let y = 4; y < 28; y += 3) { m.tree('pinheiro', 1, y, true); if (y < 6 || y > 11) m.tree('carvalho', 38, y, true); }
  for (const [x, y] of [[3, 10], [3, 14], [3, 18]]) m.tree('macieira', x, y, true);
  for (let x = 2; x < 38; x += 4) if (x < 16 || x > 22) m.tree('pinheiro', x, 28, true);
  // áreas
  m.obj('cultivavel', 'campo', 6 * T, 11 * T, 22 * T, 14 * T, {});
  m.obj('recursos', 'entulho', 6 * T, 11 * T, 22 * T, 14 * T, { tipos: 'mato,mato,mato,pedra,galho,galho,toco', densidade: 0.16, inicial: 1 });
  m.obj('recursos', 'beira', 22 * T, 12 * T, 14 * T, 6 * T, { tipos: 'mato,flor_silvestre_chao,galho', densidade: 0.08 });
  // saídas
  m.porta(39, 7, 1, 4, 'vila', 'oeste'); m.spawn('leste', 38, 8, 'oeste');
  m.porta(18, 29, 3, 1, 'praia', 'fazenda'); m.spawn('sul', 19, 28, 'norte');
  m.ponto('caixa', 13, 8, 'norte'); m.ponto('campo', 16, 10, 'sul'); m.ponto('lago', 29, 19, 'leste');
  scatterDeco(m, 1, 1, 38, 28, ['deco_flores_amarelas', 'deco_tufo', 'deco_flores_rosa', 'deco_pedrinhas'], 0.03);
  return m;
};

/* ------------------------------------------------------------------ VILA */
MAPS.vila = () => {
  const m = new TMap('vila', 40, 30, { nome: 'Vila do Orvalho', musica: 'vila', externo: true });
  m.fill('chao', 0, 0, 40, 30, grassVar(m));
  m.border([[0, 13, 1, 2], [19, 29, 2, 1], [19, 0, 2, 1]]);
  // praça e caminhos
  m.fill('terreno', 12, 11, 16, 10, 'paralelepipedo');
  m.fill('terreno', 0, 13, 12, 2, 'caminho_pedra');
  m.fill('terreno', 19, 0, 2, 11, 'caminho_pedra');
  m.fill('terreno', 19, 21, 2, 9, 'caminho_pedra');
  m.fill('terreno', 7, 10, 1, 3, 'caminho_pedra'); m.fill('terreno', 28, 10, 4, 2, 'caminho_pedra'); m.fill('terreno', 28, 21, 4, 4, 'caminho_pedra');
  m.fill('terreno', 8, 21, 11, 2, 'caminho_pedra'); m.fill('terreno', 8, 23, 1, 2, 'caminho_pedra'); m.fill('terreno', 14, 23, 1, 2, 'caminho_pedra');
  m.fill('terreno', 10, 4, 3, 2, 'canteiro'); m.fill('terreno', 26, 4, 3, 2, 'canteiro');
  m.solid(10, 4, 3, 2); m.solid(26, 4, 3, 2);
  // construções
  m.building('mercearia', 7, 10, 'loja', 'porta', 3);
  m.building('ferraria', 31, 10, null, null, 3, { texto: 'Ferraria do Tomé. "Volte quando eu terminar a fornalha nova!"' });
  m.building('oficina', 31, 25, null, null, 3, { texto: 'Oficina da Bia. Um bilhete: "Testando um invento. NÃO ENTRE (ainda)."' });
  m.building('casa_azul', 8, 25, null, null, 3, { texto: 'Casa do Bento. Cheira a maresia.' });
  m.building('casa_verde', 14, 25, null, null, 3, { texto: 'Casa do Nilo. Há pacotes empilhados na porta.' });
  m.sprite('decor', 'fonte', 20 * T, 17 * T, {}, 2);
  m.sprite('quadro_avisos', 'quadro_avisos', 25 * T, 12 * T, { texto: 'Mural: "Festival das Lanternas no dia 24 do verão!" e "Procura-se: 10 madeiras — Tomé".' }, 1);
  m.sprite('decor', 'bigorna', 28 * T + 8, 11 * T, {}, 1);
  for (const [x, y] of [[12, 11], [27, 11], [12, 20], [27, 20]]) m.sprite('decor', 'lampiao', x * T + 8, (y + 1) * T, { luz: 1 }, 1);
  for (const [x, y] of [[2, 3], [5, 3], [14, 2], [24, 2], [35, 3], [36, 7], [2, 18], [3, 22], [36, 15], [37, 19], [36, 27], [24, 27], [2, 27]]) m.tree(x % 3 ? 'carvalho' : 'pinheiro', x, y, true);
  m.sprite('decor', 'barril', 10 * T + 8, 10 * T, {}, 1); m.sprite('decor', 'caixote', 4 * T + 8, 10 * T, {}, 1);
  // saídas e pontos
  m.porta(0, 13, 1, 2, 'fazenda', 'leste'); m.spawn('oeste', 1, 13, 'leste');
  m.porta(19, 29, 2, 1, 'praia', 'vila'); m.spawn('sul', 19, 28, 'norte');
  m.porta(19, 0, 2, 1, 'caverna', 'entrada'); m.spawn('norte', 19, 1, 'sul');
  m.spawn('mercearia', 7, 10, 'sul');
  m.ponto('praca_banco', 15, 18, 'leste'); m.ponto('praca_fonte', 23, 17, 'oeste'); m.ponto('frente_mercearia', 9, 11, 'sul');
  m.ponto('forja', 29, 12, 'norte'); m.ponto('oficina', 30, 26, 'sul'); m.ponto('quadro', 25, 13, 'norte'); m.ponto('canteiros', 11, 6, 'norte');
  m.ponto('caminho_norte', 20, 6, 'sul'); m.ponto('casa_nilo', 14, 26, 'sul');
  m.obj('recursos', 'flores', 2 * T, 2 * T, 36 * T, 8 * T, { tipos: 'flor_silvestre_chao,arbusto', densidade: 0.012 });
  scatterDeco(m, 1, 1, 38, 28, ['deco_flores_amarelas', 'deco_tufo', 'deco_flores_rosa'], 0.03);
  return m;
};

/* ------------------------------------------------------------------ PRAIA */
MAPS.praia = () => {
  const m = new TMap('praia', 40, 22, { nome: 'Praia da Maré', musica: 'praia', externo: true });
  m.fill('chao', 0, 0, 40, 22, (x, y) => (y < 3 ? grassVar(m)(x, y) : (m.r() < 0.1 ? 'areia_2' : 'areia')));
  m.border([[6, 0, 3, 1], [30, 0, 2, 1]]);
  m.terrain(0, 14, 40, 8, 'water'); m.blob(4, 14, 3, 1, 'water'); m.blob(24, 14, 4, 1, 'water');
  // cais
  m.fill('deco', 10, 12, 2, 8, 'ponte_v');
  for (let y = 12; y < 20; y++) for (let x = 10; x < 12; x++) { m.col[m.i(x, y)] = 2; }
  m.fill('terreno', 6, 0, 3, 3, 'caminho_pedra'); m.fill('terreno', 30, 0, 2, 3, 'caminho_pedra');
  m.building('farol', 34, 10, null, null, 2, { texto: 'Farol da Lume. A escada em caracol sobe, sobe, sobe...' });
  m.sprite('decor', 'barco', 15 * T, 18 * T, {}, 0);
  m.sprite('decor', 'barril', 12 * T + 8, 12 * T, {}, 1);
  for (let x = 1; x < 39; x += 4) if (x < 5 || (x > 9 && x < 28) || x > 33) m.tree('pinheiro', x, 1, true);
  m.porta(6, 0, 3, 1, 'fazenda', 'sul'); m.spawn('fazenda', 7, 1, 'sul');
  m.porta(30, 0, 2, 1, 'vila', 'sul'); m.spawn('vila', 30, 1, 'sul');
  m.ponto('cais', 10, 18, 'sul'); m.ponto('farol', 33, 11, 'sul'); m.ponto('areia', 20, 9, 'sul'); m.ponto('pedras', 26, 11, 'leste');
  m.obj('recursos', 'areia', 2 * T, 4 * T, 36 * T, 9 * T, { tipos: 'concha_chao,concha_chao,pedra', densidade: 0.015, inicial: 1 });
  scatterDeco(m, 1, 4, 38, 9, ['deco_conchas', 'deco_pedrinhas'], 0.03);
  m.props.bordaConecta = true;
  return m;
};

/* ------------------------------------------------------------------ interiores */
function interior(id, w, h, props, doorX) {
  const m = new TMap(id, w, h, { interior: true, fundo: '#1d1a26', ...props });
  m.fill('chao', 0, 0, w, h, 'preto');
  m.fill('chao', 1, 0, w - 2, 1, 'parede_topo');
  m.fill('chao', 1, 1, w - 2, 1, (x) => (x % 4 === 2 ? 'parede_janela' : 'parede'));
  m.fill('chao', 1, 2, w - 2, 1, 'parede_rodape');
  m.fill('chao', 1, 3, w - 2, h - 4, 'piso_madeira');
  m.fill('chao', doorX, h - 1, 1, 1, 'capacho');
  m.solid(0, 0, w, 3); m.solid(0, 0, 1, h); m.solid(w - 1, 0, 1, h); m.solid(0, h - 1, w, 1); m.solid(doorX, h - 1, 1, 1, 0);
  return m;
}
MAPS.casa = () => {
  const m = interior('casa', 12, 10, { nome: 'Casa da Lia', musica: 'casa' }, 5);
  m.porta(5, 9, 1, 1, 'fazenda', 'casa'); m.spawn('porta', 5, 8, 'norte'); m.spawn('cama', 8, 5, 'sul');
  m.sprite('cama', 'cama', 9 * T + 8, 5 * T, {}, 2);
  m.sprite('bancada', 'bancada', 7 * T, 4 * T, {}, 1);
  m.sprite('fogao', 'fogao', 1 * T + 8, 4 * T, {}, 1);
  m.sprite('decor', 'estante', 4 * T, 3 * T, {}, 0);
  m.sprite('decor', 'mesa', 3 * T, 7 * T, {}, 1);
  m.sprite('decor', 'cadeira', 4 * T + 8, 8 * T, {}, 0);
  m.sprite('decor', 'vaso', 10 * T + 8, 8 * T, {}, 1);
  m.fill('deco', 5, 5, 2, 3, 'tapete');
  m.ponto('mesa', 2, 7, 'leste');
  return m;
};
MAPS.loja = () => {
  const m = interior('loja', 14, 10, { nome: 'Mercearia da Vila', musica: 'loja' }, 6);
  m.porta(6, 9, 1, 1, 'vila', 'mercearia'); m.spawn('porta', 6, 8, 'norte');
  m.sprite('balcao', 'balcao', 6 * T + 8, 5 * T, { loja: 'mercearia', atendente: 'iara' }, 1);
  m.solid(4, 4, 1, 1); m.solid(8, 4, 1, 1);
  m.sprite('decor', 'estante', 2 * T, 3 * T, {}, 0); m.sprite('decor', 'estante', 11 * T + 8, 3 * T, {}, 0);
  for (const [x, y] of [[1, 6], [1, 8], [12, 6]]) m.sprite('decor', 'caixote', x * T + 8, (y + 1) * T, {}, 1);
  m.sprite('decor', 'barril', 12 * T + 8, 9 * T, {}, 1);
  m.sprite('decor', 'vaso', 10 * T + 8, 4 * T, {}, 1); m.sprite('decor', 'vaso', 3 * T + 8, 4 * T, {}, 1);
  m.ponto('balcao', 6, 3, 'sul'); m.ponto('prateleira', 11, 5, 'norte');
  return m;
};
MAPS.caverna = () => {
  const m = new TMap('caverna', 24, 16, { nome: 'Gruta do Farol', musica: 'caverna', caverna: true, fundo: '#262b44' });
  m.fill('chao', 0, 0, 24, 16, (x, y) => (m.r() < 0.2 ? 'caverna_chao_2' : 'caverna_chao'));
  m.fill('chao', 0, 0, 24, 2, 'caverna_teto'); m.fill('chao', 0, 2, 24, 1, 'caverna_parede');
  m.fill('chao', 0, 0, 2, 16, 'caverna_teto'); m.fill('chao', 22, 0, 2, 16, 'caverna_teto');
  m.fill('chao', 0, 15, 24, 1, 'caverna_teto'); m.fill('chao', 11, 15, 2, 1, 'caverna_chao');
  m.solid(0, 0, 24, 3); m.solid(0, 0, 2, 16); m.solid(22, 0, 2, 16); m.solid(0, 15, 24, 1); m.solid(11, 15, 2, 1, 0);
  m.fill('deco', 11, 3, 1, 12, 'deco_trilho');
  m.sprite('mina', 'escada_mina', 11 * T + 8, 4 * T, { texto: 'Uma escada desce para a escuridão. Tomé disse que a mina ainda não é segura.' }, 1);
  m.porta(11, 15, 2, 1, 'vila', 'norte'); m.spawn('entrada', 11, 14, 'norte');
  m.obj('recursos', 'rochas', 2 * T, 4 * T, 20 * T, 10 * T, { tipos: 'pedra,pedra,pedra,pedra_cobre,pedra_cobre,pedra_ferro,pedra_cristal', densidade: 0.12, inicial: 1, diario: 1 });
  m.ponto('fundo', 6, 5, 'sul');
  return m;
};

mkdirSync(join(ROOT, 'maps'), { recursive: true });
for (const [id, make] of Object.entries(MAPS)) {
  if (only && id !== only) continue;
  writeFileSync(join(ROOT, 'maps', id + '.tilemap.json'), make().json());
  console.log('mapa', id);
}
