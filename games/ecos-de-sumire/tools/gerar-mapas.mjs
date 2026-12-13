// Rascunho dos mapas da Ilha do Papel no formato do editor de tilemap da IDE
// (gameide-tilemap). Depois de gerados, os mapas são ajustados no editor de
// tilemap e NÃO devem ser regerados por cima: rode com --forcar só para recomeçar.
//   node games/ecos-de-sumire/tools/gerar-mapas.mjs [--forcar] [mapa...]
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { writeJson } from './px.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TSS = Object.fromEntries(['ilha-papel', 'ilha-bambu'].map((n) => [n, JSON.parse(readFileSync(join(ROOT, `assets/tmp/${n}.tiles.json`), 'utf8'))]));
const TS = TSS['ilha-papel'];
const N = TS.names; // mesmo layout de índices nas duas ilhas
const SOLID = new Set(TS.solid);
const FAMILY = { grama: 'grass', terra: 'dirt', agua: 'water' };
const ABOVE = /(_ne|_nd|_nm|telhado_.0)$/;

export function tilesetDe(nome) {
  const T = TSS[nome];
  return { name: nome, image: T.image, imageWidth: T.columns * 16, imageHeight: (T.tileCount / T.columns) * 16, tileWidth: 16, tileHeight: 16, margin: 0, spacing: 0,
    columns: T.columns, tileCount: T.tileCount, firstGid: 1, terrainRules: T.terrainRules, terrainNames: { grass: nome === 'ilha-bambu' ? 'Musgo' : 'Grama', dirt: nome === 'ilha-bambu' ? 'Pedra' : 'Terra', water: 'Água' },
    tileProperties: T.tileProperties, terrainProperties: T.terrainProperties };
}

class MapB {
  constructor(id, w, h, base = 'grama', props = {}, tileset = 'ilha-papel') {
    this.id = id; this.tileset = tileset; this.w = w; this.h = h; this.props = props;
    this.ground = new Array(w * h).fill(base);
    this.deco = new Array(w * h).fill(null);
    this.solidExtra = new Array(w * h).fill(0);
    this.objs = [];
    this.seed = id.length * 97;
  }
  rnd() { return ((this.seed = (this.seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff); }
  in(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  g(x, y, k) { if (this.in(x, y)) this.ground[y * this.w + x] = k; return this; }
  fill(x, y, w, h, k) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.g(x + i, y + j, k); return this; }
  d(x, y, name) { if (this.in(x, y)) { if (!(name in N)) throw new Error('tile ' + name); this.deco[y * this.w + x] = name; } return this; }
  block(x, y, w = 1, h = 1) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (this.in(x + i, y + j)) this.solidExtra[(y + j) * this.w + x + i] = 1; return this; }
  tree(x, y, kind = 'arvore') { this.d(x, y, kind + '_ne').d(x + 1, y, kind + '_nd').d(x, y + 1, kind + '_se').d(x + 1, y + 1, kind + '_sd'); return this; }
  house(x, y, loja = false) {
    ['e', 'm', 'm', 'm', 'd'].forEach((s, i) => { this.d(x + i, y, 'telhado_' + s + '0'); this.d(x + i, y + 1, 'telhado_' + s + '1'); });
    const wall = loja ? ['parede_e', 'parede_loja', 'porta', 'parede_loja', 'parede_d'] : ['parede_e', 'parede_janela', 'porta', 'parede_janela', 'parede_d'];
    wall.forEach((n, i) => this.d(x + i, y + 2, n));
    this.block(x + 2, y + 2); // porta fechada também é sólida
    return this;
  }
  torii(x, y) { ['torii_ne', 'torii_nm', 'torii_nd'].forEach((n, i) => this.d(x + i, y, n)); ['torii_se', 'torii_sm', 'torii_sd'].forEach((n, i) => this.d(x + i, y + 1, n)); return this; }
  path(x0, y0, x1, y1, wd = 2, k = 'terra') {
    let x = x0, y = y0;
    for (;;) { this.fill(x, y, wd, wd, k); if (x === x1 && y === y1) break; if (x !== x1) x += Math.sign(x1 - x); else y += Math.sign(y1 - y); }
    return this;
  }
  scatter(x, y, w, h, names, n) {
    for (let i = 0; i < n; i++) {
      const X = x + Math.floor(this.rnd() * w), Y = y + Math.floor(this.rnd() * h);
      const k = this.ground[Y * this.w + X];
      if ((k === 'grama' || k.startsWith('papel')) && !this.deco[Y * this.w + X] && !this.objAt(X, Y)) this.d(X, Y, names[Math.floor(this.rnd() * names.length)]);
    }
    return this;
  }
  treeRow(x0, x1, y, kind = 'arvore', gapFrom = -1, gapTo = -1) {
    for (let x = x0; x < x1; x += 2) if (x + 1 < gapFrom || x > gapTo) this.tree(x, y, kind);
    return this;
  }
  treeCol(x, y0, y1, kind = 'arvore', gapFrom = -1, gapTo = -1) {
    for (let y = y0; y < y1; y += 2) if (y + 1 < gapFrom || y > gapTo) this.tree(x, y, kind);
    return this;
  }
  objAt(x, y) { return this.objs.some((o) => x >= o.x && y >= o.y && x < o.x + o.w && y < o.y + o.h); }
  o(type, x, y, props = {}, w = 1, h = 1, name = '') { this.objs.push({ type, x, y, w, h, props, name }); return this; }
  clear(x, y, w, h) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (this.in(x + i, y + j)) this.deco[(y + j) * this.w + x + i] = null; return this; }

  build() {
    const W = this.w, H = this.h, gid = (n) => (n == null ? 0 : N[n] + 1);
    const fam = (k) => FAMILY[k];
    const chao = this.ground.map((k, i) => {
      const f = fam(k);
      if (!f) {
        if (k === 'papel') { const r = (i * 2654435761 >>> 0) % 23; return gid(r === 0 ? 'papel1' : r === 1 ? 'papel2' : r === 2 ? 'papel3' : 'papel0'); }
        return gid(k);
      }
      const x = i % W, y = Math.floor(i / W);
      let m = 0;
      [[0, -1, 1], [1, 0, 2], [0, 1, 4], [-1, 0, 8]].forEach(([dx, dy, bit]) => {
        const X = x + dx, Y = y + dy;
        const nk = X < 0 || Y < 0 || X >= W || Y >= H ? k : this.ground[Y * W + X];
        if (nk === k) m |= bit;
      });
      return TS.terrainRules[f][m] + 1;
    });
    const deco = this.deco.map((n) => (n && !ABOVE.test(n) ? gid(n) : 0));
    const acima = this.deco.map((n) => (n && ABOVE.test(n) ? gid(n) : 0));
    const col = chao.map((g, i) => (SOLID.has(g - 1) || SOLID.has(deco[i] - 1) || this.solidExtra[i] ? 1 : 0));
    let oid = 1;
    const objects = this.objs.map((o) => ({ id: oid++, name: o.name || o.props.id || '', type: o.type, x: o.x * 16, y: o.y * 16, width: o.w * 16, height: o.h * 16, properties: o.props }));
    const fendas = ['fenda', 'fenda_borda'].map((n) => N[n] + 1).join(',');
    const T = TSS[this.tileset];
    return {
      format: 'gameide-tilemap', version: 1, width: W, height: H, tileWidth: 16, tileHeight: 16, background: '#5b9bd5',
      tilesets: [tilesetDe(this.tileset)],
      layers: [
        { id: 1, name: 'Chão', type: 'tile', visible: true, opacity: 1, collision: false, data: chao },
        { id: 2, name: 'Decoração', type: 'tile', visible: true, opacity: 1, collision: false, data: deco },
        { id: 3, name: 'Acima', type: 'tile', visible: true, opacity: 1, collision: false, above: true, data: acima },
        { id: 4, name: 'Colisão', type: 'tile', visible: true, opacity: 0.5, collision: true, data: col },
        { id: 5, name: 'Entidades', type: 'object', visible: true, opacity: 1, color: '#f2c14e', objects },
      ],
      nextLayerId: 6, nextObjectId: oid, properties: { fendas, ...this.props },
    };
  }
}

// ======================================================================= mapas
const maps = {};

// ---- 1. Vila Dobradura ------------------------------------------------------
maps.vila = () => {
  const m = new MapB('vila', 40, 28, 'grama', { nome: 'Vila Dobradura', ilha: 'papel', musica: 'vila' });
  m.fill(0, 23, 40, 5, 'agua').fill(0, 0, 3, 28, 'agua').fill(37, 0, 3, 28, 'agua');
  m.fill(3, 21, 34, 2, 'areia');
  m.treeRow(3, 37, 0, 'arvore', 17, 22);
  m.treeCol(3, 2, 20, 'pinho'); m.treeCol(35, 2, 20, 'pinho');
  // praça e caminhos
  m.path(18, 0, 18, 21, 3); m.path(6, 12, 33, 12, 2);
  m.fill(15, 10, 9, 6, 'papel');
  m.fill(18, 21, 3, 6, 'cais').fill(21, 25, 4, 1, 'cais');
  m.d(24, 24, 'barco');
  // casas
  m.house(6, 6).path(8, 9, 8, 11, 1);
  m.house(27, 6, true).path(29, 9, 29, 11, 1);
  m.house(6, 15).path(8, 14, 8, 17, 1);
  m.house(27, 15).path(29, 14, 29, 17, 1);
  // cercas e decoração
  for (let x = 12; x < 16; x++) m.d(x, 16, 'cerca_h');
  for (let x = 23; x < 26; x++) m.d(x, 16, 'cerca_h');
  m.d(15, 10, 'poste').d(23, 10, 'poste').d(15, 15, 'poste').d(23, 15, 'poste');
  m.d(16, 10, 'vaso').d(22, 15, 'vaso');
  m.d(32, 9, 'caixote').d(33, 9, 'caixote').d(33, 10, 'caixote');
  m.d(11, 8, 'flor_carmim').d(12, 7, 'flor_carmim').d(25, 8, 'flor_carmim').d(11, 18, 'flor_amarela');
  m.tree(12, 3).tree(24, 3).tree(31, 2).tree(6, 2);
  m.scatter(4, 2, 32, 18, ['capim', 'flor_amarela', 'flor_carmim', 'arbusto', 'capim'], 40);
  m.clear(17, 0, 5, 22).clear(14, 9, 11, 8);
  m.d(17, 20, 'placa');
  // entidades
  m.o('spawn', 19, 23, { id: 'cais', dir: 'norte' });
  m.o('spawn', 19, 2, { id: 'norte', dir: 'sul' });
  m.o('porta', 17, 0, { para: 'trilha', spawn: 'sul' }, 5, 1);
  m.o('placa', 17, 20, { texto: 'Vila Dobradura. Ao norte: Trilha dos Varais. Ao sul: o mar e as outras ilhas.' });
  m.o('lanterna', 21, 11, { id: 'vila' });
  m.o('npc', 10, 10, { id: 'anciao', dir: 'sul', dialogo: 'origo' });
  m.o('npc', 29, 10, { id: 'lojista', dir: 'sul', dialogo: 'kami', loja: 'kami' });
  m.o('npc', 16, 20, { id: 'carteiro', dir: 'leste', dialogo: 'tobias' });
  m.o('npc', 13, 13, { id: 'menina', dir: 'leste', dialogo: 'yuzu', vagar: 2 });
  m.o('npc', 22, 25, { id: 'pescador', dir: 'oeste', dialogo: 'nori' });
  m.o('npc', 11, 18, { id: 'tecela', dir: 'sul', dialogo: 'fita' });
  m.o('npc', 20, 3, { id: 'guarda', dir: 'sul', dialogo: 'dobra' });
  m.o('bloqueio', 17, 1, { semFlag: 'carta_entregue', fala: 'dobra' }, 5, 1);
  m.o('bau', 33, 19, { id: 'vila_bau1', item: 'cha_petala', qtd: 2 });
  return m;
};

// ---- 2. Trilha dos Varais --------------------------------------------------
maps.trilha = () => {
  const m = new MapB('trilha', 48, 26, 'papel', { nome: 'Trilha dos Varais', ilha: 'papel', musica: 'campo' });
  m.treeRow(0, 48, 0, 'pinho', 6, 10).treeRow(0, 48, 24, 'pinho', 6, 10);
  m.treeCol(0, 2, 24, 'pinho'); m.treeCol(46, 2, 24, 'pinho', 9, 13);
  m.fill(2, 2, 18, 10, 'grama').fill(26, 14, 18, 9, 'grama').fill(4, 15, 12, 8, 'grama');
  // rio vertical com ponte
  m.fill(21, 0, 4, 26, 'agua').fill(21, 11, 4, 2, 'ponte_h');
  m.path(7, 25, 7, 11, 2).path(7, 11, 45, 11, 2);
  // fenda a nordeste (Passo de Vento)
  m.fill(34, 2, 3, 7, 'fenda').fill(34, 2, 3, 1, 'fenda_borda');
  m.fill(37, 2, 9, 7, 'grama');
  m.d(41, 4, 'flor_carmim').d(43, 6, 'flor_carmim');
  for (let x = 37; x < 46; x++) m.d(x, 9, 'cerca_h');
  // varais: postes e cercas
  for (const [x, y] of [[11, 4], [16, 4], [11, 8], [16, 8], [28, 16], [34, 16], [28, 20], [34, 20]]) m.d(x, y, 'poste');
  for (let x = 30; x < 34; x++) m.d(x, 18, 'cerca_h');
  m.tree(4, 3).tree(17, 16).tree(40, 19).tree(26, 3).tree(29, 5);
  m.scatter(2, 2, 44, 22, ['capim', 'arbusto', 'pedra', 'flor_amarela', 'capim', 'flor_carmim'], 70);
  m.clear(6, 9, 41, 5).clear(20, 10, 6, 4).clear(6, 12, 3, 14).clear(34, 2, 3, 7);
  // entidades
  m.o('spawn', 7, 23, { id: 'sul', dir: 'norte' });
  m.o('spawn', 44, 11, { id: 'leste', dir: 'oeste' });
  m.o('porta', 6, 25, { para: 'vila', spawn: 'norte' }, 4, 1);
  m.o('porta', 47, 9, { para: 'bosque', spawn: 'oeste' }, 1, 5);
  m.o('lanterna', 10, 13, { id: 'trilha' });
  m.o('placa', 12, 13, { texto: 'Trilha dos Varais. Cuidado: os papéis soltos andam mordendo os viajantes.' });
  m.d(12, 13, 'placa');
  m.o('bau', 4, 6, { id: 'trilha_sapo', item: 'origami_sapo', qtd: 1 });
  m.o('bau', 41, 21, { id: 'trilha_frag', item: 'fragmento_carmim', qtd: 1 });
  m.o('bau', 42, 4, { id: 'trilha_coracao', item: 'coracao_papel', qtd: 1 });
  m.o('bau', 30, 21, { id: 'trilha_moedas', item: 'moedas', qtd: 30 });
  m.o('inimigo', 12, 6, { tipo: 'amassado' }); m.o('inimigo', 15, 17, { tipo: 'amassado' }); m.o('inimigo', 9, 20, { tipo: 'amassado' });
  m.o('inimigo', 30, 9, { tipo: 'tesoura' }); m.o('inimigo', 38, 14, { tipo: 'tesoura' });
  m.o('inimigo', 28, 3, { tipo: 'grou', patrulha: '28,3;40,3' }); m.o('inimigo', 33, 19, { tipo: 'grou', patrulha: '29,19;42,19' });
  m.o('inimigo', 39, 21, { tipo: 'amassado_grande' });
  return m;
};

// ---- 3. Bosque de Origami --------------------------------------------------
maps.bosque = () => {
  const m = new MapB('bosque', 40, 36, 'grama', { nome: 'Bosque de Origami', ilha: 'papel', musica: 'bosque' });
  m.treeRow(0, 40, 0, 'pinho', 16, 23).treeRow(0, 40, 34, 'pinho');
  m.treeCol(0, 2, 34, 'pinho', 15, 20); m.treeCol(38, 2, 34, 'pinho');
  m.treeRow(2, 14, 2, 'pinho').treeRow(26, 38, 2, 'pinho');
  // caminho principal oeste -> norte (santuário)
  m.path(0, 17, 18, 17, 2).path(18, 17, 18, 4, 3);
  m.fill(14, 4, 11, 4, 'papel');
  m.torii(18, 4);
  m.d(16, 5, 'poste').d(24, 5, 'poste');
  // lago
  m.fill(6, 22, 8, 6, 'agua').fill(7, 21, 5, 1, 'agua').fill(7, 28, 6, 1, 'agua');
  // trilha sul -> clareira
  m.path(18, 18, 18, 29, 2).path(18, 29, 30, 29, 2);
  m.fill(25, 25, 10, 7, 'papel');
  // barreira de vento a leste -> bosquete secreto
  m.path(20, 12, 32, 12, 2);
  m.fill(33, 9, 4, 7, 'papel');
  m.treeCol(31, 8, 11, 'pinho'); m.treeCol(31, 14, 18, 'pinho');
  // floresta densa
  for (const [x, y] of [[4, 6], [8, 8], [11, 5], [26, 6], [29, 7], [5, 12], [10, 13], [24, 15], [27, 19], [33, 22], [4, 30], [10, 31], [22, 23], [35, 27], [14, 25]]) m.tree(x, y, (x + y) % 3 ? 'pinho' : 'arvore');
  m.scatter(2, 2, 36, 32, ['capim', 'arbusto', 'flor_carmim', 'capim', 'pedra'], 60);
  m.clear(0, 16, 21, 4).clear(17, 3, 5, 26).clear(13, 4, 13, 4).clear(18, 28, 14, 3).clear(19, 11, 15, 3).clear(33, 9, 4, 7);
  m.torii(18, 4);
  m.d(16, 5, 'poste').d(24, 5, 'poste');
  // entidades
  m.o('spawn', 1, 14, { id: 'oeste', dir: 'leste' });
  m.o('spawn', 19, 6, { id: 'norte', dir: 'sul' });
  m.o('porta', 0, 15, { para: 'trilha', spawn: 'leste' }, 1, 5);
  m.treeRow(14, 26, 0, 'pinho');
  for (let x = 14; x < 26; x++) { m.d(x, 2, 'muro').d(x, 3, x === 19 ? 'piso_templo' : 'muro_topo'); }
  m.o('selo', 19, 3, { para: 'santuario', spawn: 'sul', precisa: 'fragmento_carmim', qtd: 3 }, 1, 1);
  m.o('lanterna', 22, 8, { id: 'bosque' });
  m.o('placa', 14, 8, { texto: 'Santuário do Carmim. O selo pede três fragmentos da cor esquecida.' });
  m.d(14, 8, 'placa');
  m.o('portao', 31, 12, { habilidade: 'vento', id: 'bosque_vento' }, 1, 2);
  m.o('bau', 34, 10, { id: 'bosque_amuleto', item: 'amuleto_vento', qtd: 1 });
  m.o('bau', 35, 14, { id: 'bosque_moedas', item: 'moedas', qtd: 50 });
  m.o('bau', 4, 25, { id: 'bosque_frag', item: 'fragmento_carmim', qtd: 1 });
  m.o('inimigo', 29, 28, { tipo: 'lanceiro_capitao', drop: 'fragmento_carmim', id: 'capitao_bosque' });
  m.o('inimigo', 26, 26, { tipo: 'lanceiro' }); m.o('inimigo', 32, 30, { tipo: 'lanceiro' });
  m.o('inimigo', 10, 18, { tipo: 'tinteiro' }); m.o('inimigo', 15, 30, { tipo: 'tinteiro' });
  m.o('inimigo', 22, 13, { tipo: 'lanterna' }); m.o('inimigo', 12, 10, { tipo: 'lanterna' });
  m.o('inimigo', 6, 19, { tipo: 'amassado' });
  m.o('npc', 3, 15, { id: 'tecela', dir: 'leste', dialogo: 'fita_bosque', flag: 'fita_no_bosque' });
  return m;
};

// ---- 4. Santuário do Carmim (interior, arena do chefe) ---------------------
maps.santuario = () => {
  const m = new MapB('santuario', 24, 30, 'piso_templo', { nome: 'Santuário do Carmim', ilha: 'papel', musica: 'templo', interior: true });
  m.fill(0, 0, 24, 30, 'piso_templo');
  for (let x = 0; x < 24; x++) { m.d(x, 0, 'parede_templo').d(x, 1, 'parede_templo'); }
  for (let y = 0; y < 30; y++) { m.d(0, y, 'parede_templo').d(23, y, 'parede_templo'); }
  for (let x = 0; x < 24; x++) if (x < 10 || x > 13) m.d(x, 29, 'parede_templo');
  // corredor de entrada
  for (let y = 20; y < 29; y++) { for (let x = 1; x < 9; x++) m.d(x, y, 'parede_templo'); for (let x = 15; x < 23; x++) m.d(x, y, 'parede_templo'); }
  m.fill(10, 20, 4, 9, 'piso_templo2');
  for (let y = 21; y < 28; y += 3) { m.d(9, y, 'coluna').d(14, y, 'coluna'); }
  // arena
  for (const [x, y] of [[4, 5], [19, 5], [4, 15], [19, 15]]) m.d(x, y, 'coluna');
  m.d(11, 2, 'altar').d(12, 2, 'altar').d(5, 2, 'pergaminho_parede').d(18, 2, 'pergaminho_parede');
  m.fill(9, 8, 6, 6, 'piso_templo2');
  m.o('spawn', 11, 27, { id: 'sul', dir: 'norte' });
  m.o('porta', 10, 29, { para: 'bosque', spawn: 'norte' }, 4, 1);
  m.o('lanterna', 12, 24, { id: 'santuario' });
  m.o('chefe', 11, 6, { tipo: 'pipa', id: 'pipa_carmim', area: '1,2,22,17' }, 2, 2);
  m.o('gatilho_chefe', 10, 18, { chefe: 'pipa_carmim' }, 4, 1);
  return m;
};


// ======================================================================= Ilha do Bambu (esqueceu o verde)
// ---- 5. Porto do Bambu ------------------------------------------------------
maps.porto = () => {
  const m = new MapB('porto', 40, 28, 'grama', { nome: 'Porto do Bambu', ilha: 'bambu', musica: 'bambu' }, 'ilha-bambu');
  m.fill(0, 23, 40, 5, 'agua').fill(0, 0, 3, 28, 'agua').fill(37, 0, 3, 28, 'agua');
  m.fill(3, 21, 34, 2, 'areia');
  m.treeRow(3, 37, 0, 'arvore', 17, 22);
  m.treeCol(3, 2, 20, 'arvore'); m.treeCol(35, 2, 20, 'arvore', 9, 13);
  m.path(18, 0, 18, 21, 3).path(6, 11, 36, 11, 2);
  m.fill(15, 9, 9, 6, 'papel');
  m.fill(18, 21, 3, 6, 'cais').fill(15, 25, 4, 1, 'cais');
  m.d(14, 24, 'barco');
  m.house(6, 5, true).path(8, 8, 8, 10, 1);       // forja/loja da Brasa
  m.house(27, 5).path(29, 8, 29, 10, 1);
  m.house(27, 15).path(29, 13, 29, 17, 1);
  m.fill(6, 15, 6, 4, 'agua');                      // lago do poeta
  m.d(15, 9, 'poste').d(23, 9, 'poste').d(15, 14, 'poste').d(23, 14, 'poste');
  m.d(12, 8, 'caixote').d(13, 8, 'caixote').d(12, 9, 'vaso');
  m.tree(24, 2).tree(10, 2).tree(31, 18);
  m.scatter(4, 2, 32, 18, ['capim', 'flor_amarela', 'arbusto', 'capim', 'pedra'], 40);
  m.clear(17, 0, 5, 22).clear(14, 8, 11, 8).clear(5, 14, 8, 6).clear(34, 10, 3, 3);
  m.d(21, 20, 'placa');
  m.o('spawn', 19, 24, { id: 'barco', dir: 'norte' });
  m.o('spawn', 19, 2, { id: 'norte', dir: 'sul' });
  m.o('spawn', 35, 11, { id: 'leste', dir: 'oeste' });
  m.o('porta', 17, 0, { para: 'bambuzal', spawn: 'sul' }, 5, 1);
  m.o('porta', 39, 9, { para: 'lago', spawn: 'oeste' }, 1, 5);
  m.o('barco', 14, 24, { para: 'vila', spawn: 'cais', id: 'barco_porto' });
  m.o('placa', 21, 20, { texto: 'Porto do Bambu. Norte: Bambuzal Sussurrante. Leste: Lago de Jade, onde fica o Templo do Bambu.' });
  m.o('lanterna', 21, 10, { id: 'porto' });
  m.o('npc', 8, 9, { id: 'ferreira', dir: 'sul', dialogo: 'brasa', loja: 'brasa' });
  m.o('npc', 12, 16, { id: 'poeta', dir: 'oeste', dialogo: 'haicai' });
  m.o('npc', 25, 12, { id: 'monge', dir: 'oeste', dialogo: 'monge' });
  m.o('npc', 17, 23, { id: 'pescador', dir: 'leste', dialogo: 'nori_bambu' });
  m.o('npc', 30, 11, { id: 'menina', dir: 'sul', dialogo: 'yuzu_bambu', flag: 'yuzu_viajou' });
  m.o('bau', 33, 19, { id: 'porto_bombas', item: 'bomba_tinta', qtd: 3 });
  return m;
};

// ---- 6. Bambuzal Sussurrante -----------------------------------------------
maps.bambuzal = () => {
  const m = new MapB('bambuzal', 48, 30, 'grama', { nome: 'Bambuzal Sussurrante', ilha: 'bambu', musica: 'bambuzal' }, 'ilha-bambu');
  m.treeRow(0, 48, 0, 'arvore').treeRow(0, 48, 28, 'arvore', 16, 22);
  m.treeCol(0, 2, 28, 'arvore'); m.treeCol(46, 2, 28, 'arvore', 13, 17);
  m.path(18, 29, 18, 20, 2).path(18, 20, 8, 20, 2).path(8, 20, 8, 8, 2).path(8, 8, 30, 8, 2).path(30, 8, 30, 15, 2).path(30, 15, 46, 15, 2);
  // fenda que só o Passo de Vento atravessa (caminho principal)
  m.fill(22, 1, 2, 28, 'fenda').fill(22, 1, 2, 1, 'fenda_borda');
  // bosquete lateral com o 1º fragmento verde (barreira de vento)
  m.fill(36, 2, 9, 8, 'papel');
  // touceiras densas
  for (let y = 2; y < 27; y += 2) for (let x = 2; x < 45; x += 2) if (((x * 7 + y * 13) % 5) < 2) m.tree(x, y);
  m.clear(17, 18, 4, 12).clear(6, 18, 14, 4).clear(6, 6, 4, 16).clear(6, 6, 26, 4).clear(28, 6, 4, 11).clear(28, 13, 19, 5)
   .clear(21, 3, 4, 14).clear(35, 1, 11, 10).clear(12, 22, 8, 6).clear(38, 20, 7, 7);
  m.fill(38, 20, 7, 7, 'papel');                    // clareira (moita: Corte de Jade)
  m.clear(39, 11, 3, 4);
  for (let x = 37; x < 46; x++) { m.d(x, 19, 'cerca_h'); m.d(x, 27, 'cerca_h'); }
  for (let y = 19; y < 28; y++) if (y !== 22 && y !== 23) m.d(37, y, 'cerca_v');
  m.clear(22, 1, 2, 28);
  for (let y = 2; y < 11; y++) m.d(35, y, 'cerca_v');
  for (let x = 36; x < 46; x++) if (x !== 40) m.d(x, 10, 'cerca_h');

  m.scatter(2, 2, 44, 26, ['capim', 'pedra', 'arbusto'], 40);
  m.o('spawn', 18, 27, { id: 'sul', dir: 'norte' });
  m.o('spawn', 45, 15, { id: 'leste', dir: 'oeste' });
  m.o('porta', 16, 29, { para: 'porto', spawn: 'norte' }, 6, 1);
  m.o('porta', 47, 13, { para: 'lago', spawn: 'norte' }, 1, 5);
  m.o('placa', 11, 9, { texto: 'O vento canta entre os bambus. Do outro lado da fenda, o caminho segue para o lago.' });
  m.d(11, 9, 'placa');
  m.o('lanterna', 9, 19, { id: 'bambuzal' });
  m.o('portao', 40, 10, { habilidade: 'vento', id: 'bambuzal_vento' }, 1, 1);
  m.o('bau', 40, 4, { id: 'bambuzal_frag', item: 'fragmento_verde', qtd: 1 });
  m.o('moita', 37, 22, { id: 'bambuzal_moita', habilidade: 'jade' }, 1, 2);
  m.o('bau', 41, 23, { id: 'bambuzal_elixir', item: 'elixir_tinta', qtd: 1 });
  m.o('inimigo', 12, 8, { tipo: 'amassado_musgo' }); m.o('inimigo', 9, 14, { tipo: 'amassado_musgo' });
  m.o('inimigo', 26, 8, { tipo: 'grou_bambu', patrulha: '25,8;29,8' }); m.o('inimigo', 34, 15, { tipo: 'grou_bambu', patrulha: '32,15;43,15' });
  m.o('inimigo', 16, 21, { tipo: 'tesoura_jade' }); m.o('inimigo', 30, 12, { tipo: 'tesoura_jade' });
  m.o('inimigo', 40, 6, { tipo: 'lanceiro' });
  m.o('npc', 14, 24, { id: 'poeta', dir: 'sul', dialogo: 'haicai_bambuzal', flag: 'haicai_passeio' });
  return m;
};

// ---- 7. Lago de Jade --------------------------------------------------------
maps.lago = () => {
  const m = new MapB('lago', 40, 34, 'grama', { nome: 'Lago de Jade', ilha: 'bambu', musica: 'lago' }, 'ilha-bambu');
  m.treeRow(0, 40, 0, 'arvore', 16, 23).treeRow(0, 40, 32, 'arvore', 24, 29);
  m.treeCol(0, 2, 32, 'arvore', 16, 21); m.treeCol(38, 2, 32, 'arvore');
  m.fill(6, 8, 28, 17, 'agua');
  m.fill(12, 12, 6, 5, 'grama').fill(24, 13, 7, 9, 'grama');     // ilhotas
  m.fill(2, 14, 10, 2, 'ponte_h').fill(18, 14, 6, 2, 'ponte_h').fill(26, 6, 2, 7, 'ponte_v').fill(26, 22, 2, 5, 'ponte_v');
  m.path(0, 14, 4, 14, 2).path(19, 2, 19, 6, 3).path(19, 6, 27, 6, 2).path(26, 26, 26, 32, 2);
  m.fill(15, 2, 9, 4, 'papel');
  // gruta murada no sudoeste: parede rachada (bomba de tinta)
  for (let x = 2; x < 10; x++) { m.d(x, 27, 'muro'); m.d(x, 26, 'muro_topo'); }
  for (let y = 26; y < 32; y++) { m.d(10, y, 'muro'); }

  m.tree(13, 12).tree(28, 18);
  m.scatter(2, 2, 36, 30, ['capim', 'arbusto', 'flor_amarela'], 40);
  m.clear(0, 13, 6, 4).clear(16, 1, 9, 7).clear(25, 22, 4, 11).clear(2, 28, 8, 4).clear(9, 26, 1, 2);
  m.torii(18, 3);
  m.treeRow(14, 26, 0, 'arvore');
  for (let x = 14; x < 26; x++) { m.d(x, 2, 'muro').d(x, 3, x === 19 ? 'piso_templo' : 'muro_topo'); }
  m.o('spawn', 1, 14, { id: 'oeste', dir: 'leste' });
  m.o('spawn', 19, 6, { id: 'templo', dir: 'sul' });
  m.o('spawn', 26, 30, { id: 'sul', dir: 'norte' });
  m.o('spawn', 26, 29, { id: 'norte', dir: 'norte' });
  m.o('porta', 0, 12, { para: 'porto', spawn: 'leste' }, 1, 5);
  m.o('porta', 25, 33, { para: 'bambuzal', spawn: 'leste' }, 4, 1);
  m.o('selo', 19, 3, { para: 'templo_bambu', spawn: 'sul', precisa: 'fragmento_verde', qtd: 3, cor: 'verde' }, 1, 1);
  m.o('lanterna', 23, 5, { id: 'lago' });
  m.o('rachadura', 9, 26, { id: 'lago_gruta' }, 1, 2);
  m.o('placa', 12, 25, { texto: 'A gruta do velho Haicai. A parede rachou com o tempo... um bom estouro de tinta a derrubaria.' });
  m.d(12, 25, 'placa');
  m.o('bau', 4, 29, { id: 'lago_frag', item: 'fragmento_verde', qtd: 1 });
  m.o('bau', 29, 14, { id: 'lago_lua', item: 'pedra_lua', qtd: 1 });
  m.o('inimigo', 14, 14, { tipo: 'tinteiro_seiva' }); m.o('inimigo', 28, 20, { tipo: 'tinteiro_seiva' });
  m.o('inimigo', 22, 10, { tipo: 'lanterna' }); m.o('inimigo', 30, 3, { tipo: 'grou_bambu', patrulha: '29,3;36,3' });
  m.o('inimigo', 26, 19, { tipo: 'amassado_grande', drop: 'fragmento_verde', id: 'lago_guardiao_ilhota' });
  m.o('inimigo', 6, 20, { tipo: 'amassado_musgo' }); m.o('inimigo', 33, 28, { tipo: 'tesoura_jade' });
  return m;
};

// ---- 8. Templo do Bambu (arena do Guardião de Jade) -------------------------
maps.templo_bambu = () => {
  const m = maps.santuario();
  m.id = 'templo_bambu'; m.tileset = 'ilha-bambu';
  m.props = { nome: 'Templo do Bambu', ilha: 'bambu', musica: 'templo', interior: true };
  m.objs = m.objs.filter((o) => o.type !== 'chefe' && o.type !== 'gatilho_chefe' && o.type !== 'porta');
  m.o('porta', 10, 29, { para: 'lago', spawn: 'templo' }, 4, 1);
  m.o('chefe', 11, 6, { tipo: 'guardiao', id: 'guardiao_jade', area: '1,2,22,17' }, 2, 2);
  m.o('gatilho_chefe', 10, 18, { chefe: 'guardiao_jade' }, 4, 1);
  return m;
};

const direto = process.argv[1] && fileURLToPath(import.meta.url).toLowerCase() === resolve(process.argv[1]).toLowerCase();
if (direto) {
const force = process.argv.includes('--forcar');
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
for (const [id, fn] of Object.entries(maps)) {
  if (only.length && !only.includes(id)) continue;
  const file = join(ROOT, 'maps', id + '.tilemap.json');
  if (existsSync(file) && !force) { console.log('mantido (editado na IDE):', id); continue; }
  writeJson(file, fn().build());
  console.log('gerado', file);
}
}
