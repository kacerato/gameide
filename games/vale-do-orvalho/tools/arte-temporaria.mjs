// Arte TEMPORÁRIA do Vale do Orvalho (CC0). Rode: node games/vale-do-orvalho/tools/arte-temporaria.mjs
// Saída em games/vale-do-orvalho/assets/tmp/. O jogo carrega atlas por NOME (ex.: "itens"):
// procura primeiro assets/<nome>.atlas.json (arte final) e só depois assets/tmp/<nome>.atlas.json.
// Para substituir, entregue um atlas com os MESMOS nomes de frame (lista em docs/ARTE.md).
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { Img, Sheet, P, rng, save, atlasJson, animJson } from './lib/pixels.mjs';
import { buildFont } from './lib/fonte.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'assets', 'tmp');
const rel = (f) => 'assets/tmp/' + f;
const outPng = (f, img) => save(join(OUT, f), img.png());
const outTxt = (f, s) => save(join(OUT, f), s);

/* =============================================================== TERRENO (tileset 16 colunas) */
const T = 16;
function grassFill(img, ox, oy, seed, flowers = 0) {
  const r = rng(seed);
  img.rect(ox, oy, T, T, 'verde');
  for (let i = 0; i < 18; i++) { const x = ox + Math.floor(r() * T), y = oy + Math.floor(r() * T); img.px(x, y, 'verdemedio'); }
  for (let i = 0; i < 6; i++) { const x = ox + Math.floor(r() * 15), y = oy + 1 + Math.floor(r() * 14); img.px(x, y, 'verdeclaro'); img.px(x, y - 1, 'verdemedio'); }
  for (let i = 0; i < flowers; i++) {
    const x = ox + 2 + Math.floor(r() * 12), y = oy + 2 + Math.floor(r() * 12);
    const c = ['amarelo', 'branco', 'salmao', 'rosa'][Math.floor(r() * 4)];
    img.px(x, y, c); img.px(x + 1, y, c); img.px(x, y + 1, c); img.px(x + 1, y + 1, 'laranja');
  }
}
function dirtFill(img, ox, oy, seed) {
  const r = rng(seed); img.rect(ox, oy, T, T, 'bege');
  for (let i = 0; i < 14; i++) img.px(ox + Math.floor(r() * T), oy + Math.floor(r() * T), 'pessego');
  for (let i = 0; i < 4; i++) img.px(ox + Math.floor(r() * T), oy + Math.floor(r() * T), 'terra');
}
function sandFill(img, ox, oy, seed) {
  const r = rng(seed); img.rect(ox, oy, T, T, 'creme');
  for (let i = 0; i < 12; i++) img.px(ox + Math.floor(r() * T), oy + Math.floor(r() * T), 'bege');
  for (let i = 0; i < 3; i++) img.px(ox + Math.floor(r() * T), oy + Math.floor(r() * T), 'branco');
}
function waterFill(img, ox, oy, seed, deep = false) {
  const r = rng(seed); img.rect(ox, oy, T, T, deep ? 'azul' : 'azulvivo');
  for (let i = 0; i < 3; i++) { const x = ox + Math.floor(r() * 12), y = oy + Math.floor(r() * T); img.hline(x, y, 3, deep ? 'azulvivo' : 'celeste'); }
}
/** família de autotile: 16 máscaras (N=1, L=2, S=4, O=8). Lados não conectados recuam `inset` px com borda. */
function family(img, row, fill, inset, edge, edge2) {
  for (let m = 0; m < 16; m++) {
    const ox = m * T, oy = row * T;
    const sub = new Img(T, T); fill(sub, 0, 0, 1000 + row * 16 + m);
    const n = m & 1, e = m & 2, s = m & 4, w = m & 8;
    const x0 = w ? 0 : inset, x1 = e ? T - 1 : T - 1 - inset, y0 = n ? 0 : inset, y1 = s ? T - 1 : T - 1 - inset;
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      let out = x < x0 || x > x1 || y < y0 || y > y1;
      // cantos arredondados quando dois lados vizinhos estão abertos
      const cr = 2;
      if (!out) {
        if (!n && !w && x < x0 + cr && y < y0 + cr && (x - x0) + (y - y0) < cr) out = true;
        if (!n && !e && x > x1 - cr && y < y0 + cr && (x1 - x) + (y - y0) < cr) out = true;
        if (!s && !w && x < x0 + cr && y > y1 - cr && (x - x0) + (y1 - y) < cr) out = true;
        if (!s && !e && x > x1 - cr && y > y1 - cr && (x1 - x) + (y1 - y) < cr) out = true;
      }
      if (out) sub.clear(x, y);
    }
    // borda: pixels opacos vizinhos de transparente (dentro do tile)
    const border = [];
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      if (!sub.alpha(x, y)) continue;
      const open = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const a = x + dx, b = y + dy; return a >= 0 && b >= 0 && a < T && b < T && !sub.alpha(a, b); });
      if (open) border.push([x, y]);
    }
    for (const [x, y] of border) sub.px(x, y, edge);
    if (edge2) for (const [x, y] of border) { if (sub.alpha(x, y + 1) && !border.some(([a, b]) => a === x && b === y + 1)) sub.px(x, y + 1, edge2); }
    img.blit(sub, 0, 0, T, T, ox, oy);
  }
}

function buildTerreno() {
  const img = new Img(16 * T, 8 * T);
  const names = [];
  const name = (i, n) => { names[i] = n; };
  family(img, 0, (s, x, y, seed) => grassFill(s, x, y, seed), 2, 'verdemedio');
  family(img, 1, (s, x, y, seed) => dirtFill(s, x, y, seed), 2, 'terra');
  family(img, 2, (s, x, y, seed) => waterFill(s, x, y, seed), 3, 'celeste', 'azul');
  for (let m = 0; m < 16; m++) { name(m, 'grama_auto_' + m); name(16 + m, 'terra_auto_' + m); name(32 + m, 'agua_auto_' + m); }
  // linha 3: pisos simples
  const r3 = 3 * T; let c = 0;
  const tile = (n, draw) => { const i = 48 + c; draw(c * T, r3); name(i, n); c++; };
  tile('grama', (x, y) => grassFill(img, x, y, 1));
  tile('grama_2', (x, y) => grassFill(img, x, y, 2));
  tile('grama_3', (x, y) => grassFill(img, x, y, 3));
  tile('grama_flores', (x, y) => grassFill(img, x, y, 4, 3));
  tile('grama_flores_2', (x, y) => grassFill(img, x, y, 5, 2));
  tile('terra', (x, y) => dirtFill(img, x, y, 6));
  tile('caminho_pedra', (x, y) => { dirtFill(img, x, y, 7); const r = rng(77); for (const [a, b] of [[1, 1], [8, 2], [3, 8], [10, 9], [6, 12]]) { const w = 4 + Math.floor(r() * 3), h = 3 + Math.floor(r() * 2); img.rect(x + a, y + b, w, h, 'cinza1'); img.hline(x + a, y + b + h, w, 'cinza2'); } });
  tile('areia', (x, y) => sandFill(img, x, y, 8));
  tile('areia_2', (x, y) => { sandFill(img, x, y, 9); img.px(x + 5, y + 6, 'salmao'); img.px(x + 6, y + 6, 'salmao'); });
  tile('paralelepipedo', (x, y) => { img.rect(x, y, T, T, 'cinza2'); for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) { const ox = x + i * 8 + (j % 2) * 4 - 4; img.rect(ox + 1, y + j * 4 + 1, 7, 3, 'cinza1'); img.hline(ox + 1, y + j * 4 + 3, 7, 'cinza2'); } });
  tile('calcada', (x, y) => { img.rect(x, y, T, T, 'creme'); img.frame(x, y, 8, 8, 'bege'); img.frame(x + 8, y, 8, 8, 'bege'); img.frame(x, y + 8, 8, 8, 'bege'); img.frame(x + 8, y + 8, 8, 8, 'bege'); });
  tile('ponte_h', (x, y) => { img.rect(x, y, T, T, 'terra'); for (let i = 0; i < T; i += 4) img.vline(x + i, y, T, 'marrom'); img.hline(x, y, T, 'contorno'); img.hline(x, y + 15, T, 'contorno'); });
  tile('ponte_v', (x, y) => { img.rect(x, y, T, T, 'terra'); for (let i = 0; i < T; i += 4) img.hline(x, y + i, T, 'marrom'); img.vline(x, y, T, 'contorno'); img.vline(x + 15, y, T, 'contorno'); });
  tile('piso_madeira', (x, y) => { img.rect(x, y, T, T, 'bege'); for (let i = 0; i < T; i += 4) img.hline(x, y + i + 3, T, 'pessego'); img.vline(x + 5, y, 4, 'pessego'); img.vline(x + 11, y + 4, 4, 'pessego'); img.vline(x + 3, y + 8, 4, 'pessego'); img.vline(x + 13, y + 12, 4, 'pessego'); });
  tile('piso_pedra', (x, y) => { img.rect(x, y, T, T, 'cinza1'); img.frame(x, y, T, T, 'cinza2'); img.hline(x, y + 8, T, 'cinza2'); img.vline(x + 8, y, 8, 'cinza2'); img.vline(x + 4, y + 8, 8, 'cinza2'); });
  tile('tapete', (x, y) => { img.rect(x, y, T, T, 'tijolo'); img.frame(x + 1, y + 1, 14, 14, 'amarelo'); img.rect(x + 6, y + 6, 4, 4, 'amarelo'); });
  // linha 4: paredes, caverna, especiais
  c = 0; const r4 = 4 * T;
  const tile4 = (n, draw) => { draw(c * T, r4); name(64 + c, n); c++; };
  tile4('parede_topo', (x, y) => { img.rect(x, y, T, T, 'marrom'); img.hline(x, y + 15, T, 'contorno'); for (let i = 0; i < T; i += 5) img.px(x + i, y + 7, 'terra'); });
  tile4('parede', (x, y) => { img.rect(x, y, T, T, 'creme'); for (let i = 0; i < T; i += 4) img.vline(x + i, y, T, 'bege'); });
  tile4('parede_rodape', (x, y) => { img.rect(x, y, T, T, 'creme'); for (let i = 0; i < T; i += 4) img.vline(x + i, y, 11, 'bege'); img.rect(x, y + 11, T, 5, 'terra'); img.hline(x, y + 11, T, 'marrom'); });
  tile4('parede_janela', (x, y) => { img.rect(x, y, T, T, 'creme'); for (let i = 0; i < T; i += 4) img.vline(x + i, y, T, 'bege'); img.rect(x + 3, y + 3, 10, 9, 'marrom'); img.rect(x + 4, y + 4, 8, 7, 'celeste'); img.vline(x + 8, y + 4, 7, 'marrom'); img.hline(x + 4, y + 7, 8, 'marrom'); img.px(x + 5, y + 5, 'branco'); });
  tile4('porta_interna', (x, y) => { img.rect(x, y, T, T, 'contorno'); img.rect(x + 2, y + 1, 12, 15, 'marrom'); img.rect(x + 3, y + 2, 10, 14, 'terra'); img.px(x + 11, y + 9, 'amarelo'); });
  tile4('capacho', (x, y) => { img.rect(x + 2, y + 4, 12, 8, 'laranja2'); img.frame(x + 2, y + 4, 12, 8, 'terra'); for (let i = 4; i < 13; i += 2) img.vline(x + i, y + 6, 4, 'pessego'); });
  tile4('caverna_chao', (x, y) => { const r = rng(41); img.rect(x, y, T, T, 'cinza3'); for (let i = 0; i < 16; i++) img.px(x + Math.floor(r() * T), y + Math.floor(r() * T), 'cinza4'); for (let i = 0; i < 5; i++) img.px(x + Math.floor(r() * T), y + Math.floor(r() * T), 'cinza2'); });
  tile4('caverna_chao_2', (x, y) => { const r = rng(42); img.rect(x, y, T, T, 'cinza3'); for (let i = 0; i < 16; i++) img.px(x + Math.floor(r() * T), y + Math.floor(r() * T), 'cinza4'); img.rect(x + 5, y + 6, 3, 2, 'cinza2'); });
  tile4('caverna_parede', (x, y) => { img.rect(x, y, T, T, 'noite'); img.rect(x, y + 8, T, 8, 'cinza4'); for (let i = 0; i < T; i += 6) img.vline(x + i, y + 9, 6, 'noite'); img.hline(x, y + 8, T, 'cinza3'); });
  tile4('caverna_teto', (x, y) => { img.rect(x, y, T, T, 'noite'); const r = rng(43); for (let i = 0; i < 5; i++) img.px(x + Math.floor(r() * T), y + Math.floor(r() * T), 'contorno'); });
  tile4('escada_desce', (x, y) => { img.rect(x, y, T, T, 'contorno'); for (let i = 0; i < 4; i++) { img.rect(x + 2 + i, y + 2 + i * 3, 12 - i * 2, 2, 'terra'); } });
  tile4('escada_sobe', (x, y) => { img.rect(x, y, T, T, 'cinza3'); img.vline(x + 3, y, T, 'terra'); img.vline(x + 12, y, T, 'terra'); for (let i = 1; i < T; i += 4) img.hline(x + 3, y + i, 10, 'bege'); });
  tile4('agua_funda', (x, y) => waterFill(img, x, y, 44, true));
  tile4('penhasco', (x, y) => { img.rect(x, y, T, T, 'terra'); for (let i = 0; i < T; i += 4) img.vline(x + i + 1, y, T, 'marrom'); img.hline(x, y, T, 'verdemedio'); img.hline(x, y + 1, T, 'contorno'); });
  tile4('preto', (x, y) => img.rect(x, y, T, T, 'contorno'));
  tile4('canteiro', (x, y) => { img.rect(x, y, T, T, 'marrom'); img.frame(x, y, T, T, 'terra'); const r = rng(45); for (let i = 0; i < 6; i++) { const a = x + 2 + Math.floor(r() * 11), b = y + 2 + Math.floor(r() * 11); img.px(a, b, ['vermelho', 'amarelo', 'rosa'][i % 3]); img.px(a, b + 1, 'verdemedio'); } });
  // linha 5: decoração de chão (transparente)
  c = 0; const r5 = 5 * T;
  const tile5 = (n, draw) => { draw(c * T, r5); name(80 + c, n); c++; };
  tile5('deco_flores_amarelas', (x, y) => { for (const [a, b] of [[3, 4], [9, 3], [6, 9], [12, 11]]) { img.px(x + a, y + b, 'amarelo'); img.px(x + a + 1, y + b, 'amarelo'); img.px(x + a, y + b + 1, 'laranja'); img.px(x + a, y + b + 2, 'verdemedio'); } });
  tile5('deco_flores_rosa', (x, y) => { for (const [a, b] of [[4, 3], [10, 6], [3, 11], [11, 12]]) { img.px(x + a, y + b, 'rosa'); img.px(x + a + 1, y + b, 'salmao'); img.px(x + a, y + b + 1, 'verdemedio'); } });
  tile5('deco_tufo', (x, y) => { for (const [a, b] of [[4, 8], [9, 10]]) { img.vline(x + a, y + b, 3, 'verdemedio'); img.vline(x + a + 2, y + b - 1, 4, 'musgo'); img.vline(x + a + 1, y + b + 1, 2, 'verdeclaro'); } });
  tile5('deco_pedrinhas', (x, y) => { for (const [a, b] of [[3, 5], [11, 9], [6, 12]]) { img.rect(x + a, y + b, 2, 1, 'cinza1'); img.rect(x + a, y + b + 1, 2, 1, 'cinza2'); } });
  tile5('deco_conchas', (x, y) => { img.pattern(x + 4, y + 5, ['.#.', '###'], { '#': 'salmao' }); img.pattern(x + 10, y + 10, ['##', '#.'], { '#': 'neve' }); });
  tile5('deco_cogumelo', (x, y) => { img.rect(x + 6, y + 6, 4, 2, 'vermelho'); img.px(x + 7, y + 6, 'branco'); img.rect(x + 7, y + 8, 2, 2, 'neve'); });
  tile5('deco_trilho', (x, y) => { img.vline(x + 4, y, T, 'cinza2'); img.vline(x + 11, y, T, 'cinza2'); for (let i = 1; i < T; i += 5) img.hline(x + 3, y + i, 10, 'marrom'); });
  tile5('deco_sombra', (x, y) => { for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) if ((i + j) % 2 === 0) img.px(x + i, y + j, [38, 43, 68, 90]); });
  return { img, names };
}

/* =============================================================== SOLO ARADO (16 máscaras seco/molhado) */
function buildSolo() {
  const img = new Img(16 * T, 2 * T); const frames = [];
  for (const [row, base, furrow, edge, nm] of [[0, 'terra', 'marrom', 'marrom', 'seco'], [1, 'marrom', 'contorno', 'contorno', 'molhado']]) {
    family(img, row, (s, x, y) => { s.rect(x, y, T, T, base); for (let j = 2; j < T; j += 4) s.hline(x, y + j, T, furrow); }, 1, edge);
    for (let m = 0; m < 16; m++) frames.push({ name: `arado_${nm}_${m}`, x: m * T, y: row * T, w: T, h: T });
  }
  return { img, frames };
}

/* =============================================================== PLANTAS (16x32, ancoradas embaixo) */
const CROPS = {
  nabo: { fruto: 'neve', fruto2: 'rosa', folha: 'verde', tipo: 'raiz' },
  cenoura: { fruto: 'laranja', fruto2: 'laranja2', folha: 'verdemedio', tipo: 'raiz' },
  batata: { fruto: 'pessego', fruto2: 'terra', folha: 'musgo', tipo: 'raiz', flor: 'branco' },
  morango: { fruto: 'vermelho', fruto2: 'vinho', folha: 'verdemedio', tipo: 'arbusto' },
  tomate: { fruto: 'tijolo', fruto2: 'vermelho', folha: 'verdemedio', tipo: 'estaca' },
  milho: { fruto: 'amarelo', fruto2: 'verdeclaro', folha: 'verde', tipo: 'alto' },
  abobora: { fruto: 'laranja2', fruto2: 'laranja', folha: 'musgo', tipo: 'grande' },
  girassol: { fruto: 'amarelo', fruto2: 'marrom', folha: 'verdemedio', tipo: 'flor' },
  melancia: { fruto: 'verdeazul', fruto2: 'verdeclaro', folha: 'verde', tipo: 'grande' },
  uva: { fruto: 'roxo', fruto2: 'rosa', folha: 'verdemedio', tipo: 'estaca' },
};
function plant(s, crop, stage) {
  const c = CROPS[crop]; const by = 29; // linha do chão
  if (stage === 0) { s.px(6, by, 'marrom'); s.px(9, by - 1, 'marrom'); s.px(8, by + 1, 'marrom'); return; }
  if (stage === 1) { s.vline(8, by - 3, 3, c.folha); s.px(7, by - 4, c.folha); s.px(9, by - 4, c.folha); s.px(6, by - 4, 'verdeclaro'); s.px(10, by - 4, 'verdeclaro'); return s.outline(); }
  const leaf = (x, y, dir) => { s.px(x, y, c.folha); s.px(x + dir, y - 1, c.folha); s.px(x + 2 * dir, y - 1, 'verdeclaro'); };
  if (c.tipo === 'raiz' || c.tipo === 'arbusto') {
    const h = stage === 2 ? 4 : 6;
    s.vline(8, by - h, h, c.folha); s.vline(7, by - h + 1, h - 1, c.folha);
    for (let i = 0; i < h; i += 2) { leaf(6, by - i - 1, -1); leaf(9, by - i - 1, 1); }
    if (c.flor && stage === 3) { s.px(8, by - h - 1, c.flor); s.px(7, by - h - 1, 'amarelo'); }
    if (stage === 4) {
      if (c.tipo === 'raiz') { s.rect(6, by - 1, 4, 2, c.fruto); s.px(7, by - 1, c.fruto2); }
      else { for (const [x, y] of [[5, by - 2], [10, by - 3], [7, by - 4]]) { s.rect(x, y, 2, 2, c.fruto); s.px(x, y, 'branco'); } }
    }
  } else if (c.tipo === 'estaca' || c.tipo === 'alto' || c.tipo === 'flor') {
    const h = [0, 0, 7, 13, 16][stage] + (c.tipo === 'alto' || c.tipo === 'flor' ? 4 : 0);
    if (c.tipo === 'estaca') s.vline(11, by - h - 2, h + 2, 'terra');
    s.vline(8, by - h, h, c.folha);
    for (let i = 1; i < h; i += 3) { leaf(7, by - i, -1); leaf(9, by - i - 1, 1); }
    if (stage === 4) {
      if (c.tipo === 'estaca') for (const [x, y] of [[5, by - 6], [9, by - 9], [6, by - 12]]) { s.rect(x, y, 2, 2, c.fruto); s.px(x + 1, y + 1, c.fruto2); }
      if (c.tipo === 'alto') { s.rect(9, by - h + 3, 2, 5, c.fruto); s.px(9, by - h + 2, c.fruto2); }
      if (c.tipo === 'flor') { s.disc(8, by - h - 1, 3, c.fruto); s.disc(8, by - h - 1, 1, c.fruto2); }
    } else if (stage === 3 && c.tipo === 'flor') s.disc(8, by - h - 1, 1.5, 'verdeclaro');
  } else if (c.tipo === 'grande') {
    s.vline(8, by - 3, 3, c.folha);
    leaf(6, by - 2, -1); leaf(10, by - 2, 1);
    if (stage >= 3) { s.ellipse(4, by - 2, 2, 1, c.folha); s.ellipse(12, by - 3, 2, 1, c.folha); }
    if (stage === 4) { s.ellipse(8, by - 2, 5, 3.5, c.fruto); s.hline(5, by - 3, 6, c.fruto2); s.px(8, by - 6, 'marrom'); }
  }
  s.outline();
}
function buildPlantas() {
  const sh = new Sheet(16 * 12);
  for (const crop of Object.keys(CROPS)) for (let st = 0; st <= 4; st++) sh.add(`${crop}_${st}`, 16, 32, (s) => plant(s, crop, st));
  sh.add('murcha', 16, 32, (s) => { s.vline(8, 24, 6, 'pessego'); s.px(7, 25, 'pessego'); s.px(6, 26, 'bege'); s.px(9, 27, 'pessego'); s.px(10, 28, 'bege'); s.outline(); });
  sh.add('morta', 16, 32, (s) => { s.line(8, 29, 6, 25, 'marrom'); s.line(8, 29, 10, 26, 'marrom'); s.px(5, 24, 'terra'); s.outline(); });
  return sh.build();
}

/* =============================================================== ITENS (ícones 16x16) */
const seedColor = { nabo: 'rosa', cenoura: 'laranja', batata: 'pessego', morango: 'vermelho', tomate: 'tijolo', milho: 'amarelo', abobora: 'laranja2', girassol: 'amarelo', melancia: 'verdeazul', uva: 'roxo' };
function produce(s, id) {
  const c = CROPS[id];
  switch (id) {
    case 'nabo': s.disc(8, 10, 4, 'neve'); s.rect(5, 7, 7, 2, 'rosa'); s.vline(8, 2, 4, 'verde'); s.px(6, 3, 'verde'); s.px(10, 3, 'verde'); s.px(8, 14, 'cinza1'); break;
    case 'cenoura': s.line(4, 13, 10, 6, 'laranja'); s.line(5, 13, 11, 7, 'laranja'); s.line(5, 12, 11, 6, 'laranja2'); s.line(10, 5, 12, 2, 'verde'); s.line(11, 6, 14, 4, 'verdemedio'); break;
    case 'batata': s.ellipse(8, 9, 5, 4, 'pessego'); s.px(6, 8, 'terra'); s.px(10, 10, 'terra'); s.px(8, 7, 'creme'); break;
    case 'morango': s.disc(8, 9, 4, 'vermelho'); s.rect(6, 12, 4, 1, 'vermelho'); s.px(8, 14, 'vermelho'); s.hline(6, 5, 5, 'verdemedio'); s.px(8, 4, 'verdemedio'); for (const [x, y] of [[6, 8], [9, 9], [7, 11], [10, 7]]) s.px(x, y, 'amarelo'); break;
    case 'tomate': s.disc(8, 9, 5, 'tijolo'); s.px(6, 7, 'salmao'); s.hline(6, 4, 5, 'verdemedio'); break;
    case 'milho': s.ellipse(8, 8, 3, 6, 'amarelo'); for (let y = 3; y < 14; y += 2) s.hline(6, y, 5, 'laranja'); s.line(4, 14, 6, 6, 'verde'); s.line(12, 14, 10, 6, 'verde'); break;
    case 'abobora': s.ellipse(8, 10, 6, 4.5, 'laranja2'); s.vline(6, 7, 7, 'laranja'); s.vline(10, 7, 7, 'laranja'); s.rect(7, 3, 2, 3, 'marrom'); break;
    case 'girassol': s.disc(8, 7, 5, 'amarelo'); s.disc(8, 7, 2, 'marrom'); s.vline(8, 12, 4, 'verdemedio'); break;
    case 'melancia': s.ellipse(8, 9, 6, 5, 'verdeazul'); for (const x of [4, 7, 10, 13]) s.vline(x, 6, 7, 'verdeclaro'); break;
    case 'uva': for (const [x, y] of [[6, 5], [9, 5], [5, 8], [8, 8], [11, 8], [7, 11], [10, 11], [8, 14]]) s.disc(x, y, 1.4, 'roxo'); s.px(7, 4, 'rosa'); s.vline(8, 1, 3, 'verdemedio'); break;
    default: s.disc(8, 8, 5, c?.fruto ?? 'vermelho');
  }
}
const FISH = { sardinha: ['cinza1', 'azul'], tilapia: ['cinza2', 'rosa'], robalo: ['cinza1', 'cinza3'], linguado: ['pessego', 'terra'], carpa: ['laranja2', 'amarelo'], bagre: ['cinza3', 'noite'], peixe_lua: ['neve', 'celeste'], enguia_cega: ['roxo', 'rosa'] };
function fish(s, a, b, eel) {
  if (eel) { for (let x = 2; x < 14; x++) s.rect(x, 8 + Math.round(Math.sin(x / 2) * 2), 1, 2, a); s.px(13, 8, 'branco'); return; }
  s.ellipse(7, 8, 5, 3, a); s.hline(3, 9, 8, b); s.pattern(11, 5, ['..#', '.##', '###', '.##', '..#'], { '#': b }); s.px(4, 7, 'contorno'); s.px(3, 7, 'branco');
}
const ITEM_DRAW = {
  // ferramentas
  enxada: (s) => { s.line(3, 13, 11, 5, 'terra'); s.line(4, 13, 12, 5, 'marrom'); s.rect(9, 2, 5, 3, 'cinza1'); s.rect(12, 4, 2, 3, 'cinza2'); },
  regador: (s) => { s.rect(4, 6, 8, 7, 'azul'); s.rect(5, 7, 6, 2, 'azulvivo'); s.line(11, 8, 14, 5, 'azul'); s.frame(5, 3, 5, 4, 'cinza2'); },
  machado: (s) => { s.line(4, 14, 10, 3, 'terra'); s.line(5, 14, 11, 3, 'marrom'); s.pattern(8, 2, ['.###', '#####', '####.', '.##..'], { '#': 'cinza1' }); s.px(12, 3, 'branco'); },
  picareta: (s) => { s.line(4, 14, 9, 4, 'terra'); s.line(5, 14, 10, 4, 'marrom'); s.line(3, 5, 8, 2, 'cinza1'); s.line(8, 2, 14, 6, 'cinza1'); s.line(3, 6, 8, 3, 'cinza2'); },
  foice: (s) => { s.line(4, 14, 7, 6, 'marrom'); s.line(7, 6, 10, 2, 'cinza1'); s.line(10, 2, 14, 4, 'cinza1'); s.line(10, 3, 13, 5, 'cinza2'); },
  vara: (s) => { s.line(3, 14, 13, 2, 'terra'); s.line(13, 2, 13, 10, 'cinza1'); s.rect(12, 10, 3, 2, 'vermelho'); s.disc(5, 12, 1.5, 'cinza2'); },
  espada: (s) => { s.line(4, 12, 12, 4, 'cinza1'); s.line(5, 12, 13, 4, 'neve'); s.line(3, 10, 6, 13, 'terra'); s.rect(2, 12, 3, 3, 'marrom'); },
  gel: (s) => { s.ellipse(8, 10, 5, 4, 'menta'); s.px(6, 8, 'branco'); s.ellipse(9, 11, 2, 1, 'verdeazul'); },
  lanterna_papel: (s) => { s.rect(5, 4, 6, 9, 'vermelho'); s.hline(5, 6, 6, 'salmao'); s.hline(5, 10, 6, 'salmao'); s.rect(6, 7, 4, 3, 'amarelo'); s.rect(6, 2, 4, 2, 'marrom'); },
  // recursos
  madeira: (s) => { s.rect(2, 6, 12, 6, 'terra'); s.hline(2, 8, 12, 'marrom'); s.ellipse(13, 9, 2, 3, 'creme'); s.px(13, 9, 'terra'); },
  pedra: (s) => { s.ellipse(8, 9, 6, 4, 'cinza1'); s.hline(4, 11, 8, 'cinza2'); s.px(6, 7, 'branco'); },
  fibra: (s) => { for (let i = 0; i < 5; i++) s.line(4 + i * 2, 14, 6 + i, 3, i % 2 ? 'verde' : 'verdemedio'); s.hline(5, 10, 7, 'bege'); },
  carvao: (s) => { s.ellipse(8, 9, 5, 4, 'noite'); s.px(6, 7, 'cinza3'); s.px(10, 9, 'cinza4'); },
  minerio_cobre: (s) => { s.ellipse(8, 9, 6, 4, 'cinza2'); for (const [x, y] of [[5, 8], [9, 7], [10, 10], [7, 11]]) s.rect(x, y, 2, 1, 'laranja'); },
  minerio_ferro: (s) => { s.ellipse(8, 9, 6, 4, 'cinza3'); for (const [x, y] of [[5, 8], [9, 7], [10, 10], [7, 11]]) s.rect(x, y, 2, 1, 'neve'); },
  barra_cobre: (s) => { s.pattern(2, 6, ['..########', '.#########.', '###########', '##########.'], { '#': 'laranja' }); s.hline(4, 7, 7, 'amarelo'); },
  barra_ferro: (s) => { s.pattern(2, 6, ['..########', '.#########.', '###########', '##########.'], { '#': 'cinza1' }); s.hline(4, 7, 7, 'branco'); },
  cristal: (s) => { s.pattern(4, 2, ['...#...', '..###..', '.#####.', '#######', '.#####.', '..###..', '...#...', '...#...'], { '#': 'menta' }); s.px(7, 5, 'branco'); },
  seiva: (s) => { s.rect(5, 5, 6, 8, 'neve'); s.rect(6, 7, 4, 5, 'laranja'); s.rect(6, 3, 4, 2, 'terra'); },
  // coleta
  maca: (s) => { s.disc(8, 9, 5, 'vermelho'); s.px(6, 7, 'salmao'); s.vline(8, 2, 3, 'marrom'); s.px(9, 3, 'verde'); s.px(10, 3, 'verde'); },
  amora: (s) => { for (const [x, y] of [[6, 7], [9, 7], [7, 10], [10, 10], [8, 12]]) s.disc(x, y, 1.6, 'roxo'); s.px(8, 4, 'verdemedio'); },
  cogumelo: (s) => { s.ellipse(8, 7, 6, 3, 'vermelho'); s.px(6, 6, 'branco'); s.px(10, 7, 'branco'); s.rect(6, 9, 4, 5, 'neve'); },
  concha: (s) => { s.pattern(3, 4, ['...###...', '..#####..', '.#######.', '#########', '#########', '.#######.', '..#...#..'], { '#': 'salmao' }); for (const x of [5, 7, 9, 11]) s.vline(x, 6, 4, 'pessego'); },
  coral: (s) => { s.vline(8, 6, 8, 'vermelho'); s.line(8, 9, 4, 4, 'vermelho'); s.line(8, 8, 12, 3, 'vermelho'); s.line(5, 6, 3, 7, 'salmao'); },
  flor_silvestre: (s) => { s.vline(8, 9, 6, 'verdemedio'); for (const [x, y] of [[8, 4], [5, 6], [11, 6], [6, 9], [10, 9]]) s.disc(x, y, 1.5, 'amarelo'); s.disc(8, 7, 1.5, 'laranja'); },
  // comida
  torta_maca: (s) => { s.ellipse(8, 10, 6, 3, 'bege'); s.ellipse(8, 9, 5, 2, 'laranja2'); for (const x of [5, 8, 11]) s.vline(x, 7, 4, 'creme'); },
  cha_ervas: (s) => { s.rect(4, 7, 7, 6, 'neve'); s.rect(5, 8, 5, 2, 'verdemedio'); s.frame(11, 8, 3, 3, 'neve'); s.vline(6, 3, 3, 'cinza1'); s.vline(8, 2, 3, 'cinza1'); },
  pao_milho: (s) => { s.ellipse(8, 10, 6, 3.5, 'amarelo'); s.hline(4, 8, 8, 'laranja'); s.px(6, 9, 'creme'); },
  geleia_morango: (s) => { s.rect(4, 5, 8, 9, 'vermelho'); s.rect(4, 4, 8, 2, 'neve'); s.rect(5, 8, 2, 3, 'salmao'); },
  sopa_abobora: (s) => { s.ellipse(8, 10, 6, 3.5, 'cinza1'); s.ellipse(8, 9, 5, 2, 'laranja'); s.line(10, 4, 12, 9, 'cinza2'); },
  bolo_cenoura: (s) => { s.rect(3, 7, 10, 6, 'laranja2'); s.rect(3, 6, 10, 2, 'neve'); s.hline(3, 10, 10, 'neve'); s.px(8, 4, 'laranja'); s.px(8, 3, 'verde'); },
  // fabricáveis
  cerca: (s) => { s.rect(3, 4, 2, 10, 'terra'); s.rect(11, 4, 2, 10, 'terra'); s.rect(2, 6, 12, 2, 'bege'); s.rect(2, 10, 12, 2, 'bege'); },
  espantalho: (s) => { s.vline(8, 5, 10, 'marrom'); s.hline(3, 8, 10, 'marrom'); s.disc(8, 4, 2.5, 'creme'); s.rect(5, 1, 6, 2, 'amarelo'); s.rect(6, 7, 4, 4, 'tijolo'); },
  aspersor: (s) => { s.ellipse(8, 11, 5, 3, 'cinza2'); s.rect(7, 5, 2, 6, 'laranja'); s.px(5, 3, 'celeste'); s.px(11, 3, 'celeste'); s.px(8, 2, 'celeste'); },
  bau: (s) => { s.rect(2, 5, 12, 9, 'terra'); s.rect(2, 5, 12, 3, 'laranja2'); s.hline(2, 8, 12, 'marrom'); s.rect(7, 7, 2, 3, 'amarelo'); },
  adubo: (s) => { s.rect(4, 4, 8, 10, 'bege'); s.rect(5, 7, 6, 4, 'marrom'); s.hline(4, 4, 8, 'terra'); },
  adubo_bom: (s) => { s.rect(4, 4, 8, 10, 'verdeclaro'); s.rect(5, 7, 6, 4, 'verdemedio'); s.hline(4, 4, 8, 'musgo'); },
  caminho_pedra: (s) => { s.rect(2, 3, 12, 10, 'cinza2'); s.rect(3, 4, 5, 4, 'cinza1'); s.rect(9, 4, 4, 3, 'cinza1'); s.rect(4, 9, 8, 3, 'cinza1'); },
  tocha: (s) => { s.vline(8, 7, 8, 'terra'); s.disc(8, 5, 2.5, 'laranja'); s.disc(8, 4, 1.3, 'amarelo'); },
};
for (const crop of Object.keys(CROPS)) {
  ITEM_DRAW[crop] = (s) => produce(s, crop);
  ITEM_DRAW['semente_' + crop] = (s) => {
    s.rect(3, 2, 10, 12, 'creme'); s.hline(3, 2, 10, 'bege'); s.hline(3, 4, 10, 'bege');
    const mini = new Img(16, 16); produce(mini, crop);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const c = mini.get(x * 2, y * 2); if (c[3]) s.px(4 + x, 5 + y, c); }
    s.px(11, 12, seedColor[crop]);
  };
}
for (const [id, [a, b]] of Object.entries(FISH)) ITEM_DRAW[id] = (s) => fish(s, a, b, id === 'enguia_cega');

function buildItens() {
  const sh = new Sheet(16 * 12);
  for (const [id, draw] of Object.entries(ITEM_DRAW)) sh.add(id, 16, 16, (s) => { draw(s); s.outline(); });
  return sh.build();
}

/* =============================================================== OBJETOS */
function tree(s, kind, season = 'primavera') {
  const w = s.w; const cx = w / 2;
  s.rect(cx - 2, 36, 4, 10, 'marrom'); s.vline(cx - 2, 36, 10, 'terra'); s.hline(cx - 4, 45, 8, 'marrom');
  if (kind === 'pinheiro') {
    for (let i = 0; i < 4; i++) { const y = 4 + i * 8, hw = 5 + i * 3; for (let j = 0; j < 12; j++) s.hline(Math.round(cx - hw * j / 12), y + j, Math.round(hw * 2 * j / 12) + 1, j < 3 ? 'musgo' : 'verdeazul'); }
  } else {
    const main = season === 'outono' ? 'laranja2' : 'verdemedio', light = season === 'outono' ? 'amarelo' : 'verde';
    for (const [x, y, r] of [[cx, 14, 10], [cx - 8, 22, 8], [cx + 8, 22, 8], [cx, 26, 9]]) s.disc(x, y, r, main);
    for (const [x, y, r] of [[cx - 3, 11, 5], [cx - 9, 20, 3], [cx + 5, 19, 4]]) s.disc(x, y, r, light);
    if (kind === 'macieira') for (const [x, y] of [[cx - 6, 16], [cx + 5, 13], [cx + 8, 24], [cx - 9, 26], [cx, 22]]) { s.rect(x, y, 2, 2, 'vermelho'); s.px(x, y, 'salmao'); }
  }
  s.outline();
}
function building(s, o) {
  const { w, h } = s; const roofH = o.roofH ?? Math.floor(h * 0.45);
  const wallTop = roofH - 4;
  // parede
  s.rect(2, wallTop, w - 4, h - wallTop - 1, o.wall);
  for (let x = 4; x < w - 4; x += o.plank ?? 4) s.vline(x, wallTop, h - wallTop - 1, o.wall2);
  s.hline(2, h - 3, w - 4, o.wall2);
  // telhado
  for (let j = 0; j < roofH; j++) { const inset = Math.max(0, Math.round((roofH - j) * 0.35) - 2); s.hline(inset, j, w - inset * 2, j % 4 === 3 ? o.roof2 : o.roof); }
  s.hline(0, roofH - 1, w, o.roof2);
  // porta
  const dx = o.doorX ?? Math.floor(w / 2) - 6;
  s.rect(dx, h - 21, 12, 20, 'contorno'); s.rect(dx + 1, h - 20, 10, 19, o.door ?? 'marrom'); s.px(dx + 8, h - 11, 'amarelo');
  // janelas
  for (const wx of o.windows ?? []) { s.rect(wx, wallTop + 8, 12, 10, 'marrom'); s.rect(wx + 1, wallTop + 9, 10, 8, 'celeste'); s.vline(wx + 6, wallTop + 9, 8, 'marrom'); s.px(wx + 2, wallTop + 10, 'branco'); }
  if (o.sign) { s.rect(w / 2 - 12, wallTop + 2, 24, 6, 'creme'); s.frame(w / 2 - 12, wallTop + 2, 24, 6, 'marrom'); s.hline(w / 2 - 8, wallTop + 4, 16, o.sign); }
  if (o.chimney) { s.rect(w - 18, 0, 6, roofH - 6, 'cinza3'); s.hline(w - 19, 0, 8, 'cinza4'); }
  if (o.awning) { for (let x = 4; x < w - 4; x++) s.vline(x, wallTop + 1, 4, Math.floor(x / 4) % 2 ? 'branco' : o.awning); }
  s.outline();
}
const B = {
  casa_lia: { w: 80, h: 72, wall: 'bege', wall2: 'pessego', roof: 'tijolo', roof2: 'vinho', windows: [12, 56], chimney: true },
  mercearia: { w: 96, h: 76, wall: 'creme', wall2: 'bege', roof: 'verdemedio', roof2: 'verdeazul', windows: [10, 74], awning: 'vermelho', sign: 'verdeazul' },
  ferraria: { w: 80, h: 72, wall: 'cinza1', wall2: 'cinza2', roof: 'cinza4', roof2: 'noite', windows: [10], chimney: true, sign: 'cinza3', plank: 8 },
  oficina: { w: 64, h: 64, wall: 'neve', wall2: 'cinza1', roof: 'roxo', roof2: 'contorno', windows: [6] },
  casa_azul: { w: 64, h: 64, wall: 'creme', wall2: 'bege', roof: 'azul', roof2: 'noite', windows: [6] },
  casa_verde: { w: 64, h: 64, wall: 'bege', wall2: 'pessego', roof: 'musgo', roof2: 'verdeazul', windows: [44] },
};
function buildObjetos() {
  const sh = new Sheet(512);
  for (const k of ['carvalho', 'macieira', 'pinheiro']) sh.add('arvore_' + k, 32, 48, (s) => tree(s, k));
  sh.add('arvore_carvalho_outono', 32, 48, (s) => tree(s, 'carvalho', 'outono'));
  for (const [id, o] of Object.entries(B)) sh.add(id, o.w, o.h, (s) => building(s, o));
  sh.add('farol', 32, 96, (s) => { for (let y = 20; y < 94; y++) { const inset = Math.round((94 - y) * 0.05); s.hline(6 + inset, y, 20 - inset * 2, Math.floor(y / 12) % 2 ? 'vermelho' : 'neve'); } s.rect(8, 8, 16, 12, 'amarelo'); s.rect(10, 10, 12, 8, 'branco'); s.rect(6, 4, 20, 4, 'vinho'); s.rect(13, 82, 6, 12, 'marrom'); s.hline(4, 20, 24, 'noite'); s.outline(); });
  sh.add('toco', 16, 16, (s) => { s.ellipse(8, 10, 5, 4, 'terra'); s.ellipse(8, 8, 5, 2.5, 'creme'); s.px(8, 8, 'terra'); s.outline(); });
  sh.add('pedra', 16, 16, (s) => { s.ellipse(8, 10, 6, 4.5, 'cinza1'); s.hline(4, 12, 9, 'cinza2'); s.px(6, 8, 'branco'); s.outline(); });
  sh.add('pedra_cobre', 16, 16, (s) => { s.ellipse(8, 10, 6, 4.5, 'cinza2'); for (const [x, y] of [[5, 9], [9, 8], [10, 11]]) s.rect(x, y, 2, 2, 'laranja'); s.outline(); });
  sh.add('pedra_ferro', 16, 16, (s) => { s.ellipse(8, 10, 6, 4.5, 'cinza3'); for (const [x, y] of [[5, 9], [9, 8], [10, 11]]) s.rect(x, y, 2, 2, 'neve'); s.outline(); });
  sh.add('pedra_cristal', 16, 16, (s) => { s.ellipse(8, 11, 6, 4, 'cinza3'); s.pattern(6, 3, ['.#.', '###', '###', '###'], { '#': 'menta' }); s.px(7, 4, 'branco'); s.outline(); });
  sh.add('pedra_grande', 32, 32, (s) => { s.ellipse(16, 18, 13, 11, 'cinza1'); s.ellipse(18, 22, 10, 6, 'cinza2'); s.disc(11, 13, 3, 'neve'); s.outline(); });
  sh.add('mato', 16, 16, (s) => { for (const [x, h] of [[4, 6], [6, 9], [8, 7], [10, 10], [12, 6]]) { s.vline(x, 14 - h, h, 'verdemedio'); s.px(x, 14 - h, 'verdeclaro'); } s.outline(); });
  sh.add('galho', 16, 16, (s) => { s.line(3, 11, 13, 8, 'terra'); s.line(8, 10, 10, 6, 'terra'); s.outline(); });
  sh.add('arbusto', 16, 16, (s) => { s.disc(8, 9, 6, 'verdemedio'); s.disc(6, 7, 3, 'verde'); s.px(10, 10, 'vermelho'); s.outline(); });
  sh.add('flor_silvestre_chao', 16, 16, (s) => { s.vline(8, 8, 6, 'verdemedio'); for (const [x, y] of [[8, 5], [6, 7], [10, 7]]) s.disc(x, y, 1.3, 'amarelo'); s.px(8, 7, 'laranja'); s.outline(); });
  sh.add('concha_chao', 16, 16, (s) => { s.pattern(4, 8, ['..###..', '.#####.', '#######', '.#.#.#.'], { '#': 'salmao' }); s.outline(); });
  sh.add('caixa_envio', 32, 24, (s) => { s.rect(2, 6, 28, 16, 'terra'); for (let x = 2; x < 30; x += 5) s.vline(x, 8, 14, 'marrom'); s.rect(1, 3, 30, 5, 'laranja2'); s.hline(1, 7, 30, 'marrom'); s.rect(13, 9, 6, 4, 'amarelo'); s.outline(); });
  sh.add('cama', 16, 32, (s) => { s.rect(1, 2, 14, 28, 'marrom'); s.rect(2, 4, 12, 6, 'neve'); s.rect(2, 11, 12, 17, 'tijolo'); s.hline(2, 11, 12, 'vermelho'); for (let y = 14; y < 28; y += 4) s.hline(3, y, 10, 'vinho'); s.outline(); });
  sh.add('mesa', 32, 24, (s) => { s.rect(1, 4, 30, 10, 'terra'); s.hline(1, 4, 30, 'bege'); s.rect(3, 14, 3, 9, 'marrom'); s.rect(26, 14, 3, 9, 'marrom'); s.rect(12, 1, 6, 5, 'neve'); s.outline(); });
  sh.add('cadeira', 16, 16, (s) => { s.rect(4, 2, 8, 6, 'terra'); s.rect(3, 8, 10, 3, 'bege'); s.vline(4, 11, 4, 'marrom'); s.vline(11, 11, 4, 'marrom'); s.outline(); });
  sh.add('fogao', 16, 24, (s) => { s.rect(1, 4, 14, 19, 'cinza3'); s.rect(1, 4, 14, 3, 'cinza2'); s.rect(4, 12, 8, 7, 'contorno'); s.rect(5, 15, 6, 3, 'laranja'); s.rect(10, 0, 3, 5, 'cinza4'); s.outline(); });
  sh.add('estante', 32, 32, (s) => { s.rect(1, 1, 30, 30, 'marrom'); for (const y of [3, 12, 21]) { s.rect(3, y, 26, 7, 'contorno'); for (let x = 4; x < 28; x += 3) s.rect(x, y + 1, 2, 6, ['vermelho', 'azul', 'amarelo', 'verdemedio', 'roxo'][(x + y) % 5]); } s.outline(); });
  sh.add('bancada', 32, 24, (s) => { s.rect(1, 6, 30, 8, 'terra'); s.hline(1, 6, 30, 'bege'); s.rect(2, 14, 3, 9, 'marrom'); s.rect(27, 14, 3, 9, 'marrom'); s.line(6, 5, 12, 1, 'cinza1'); s.rect(18, 2, 6, 4, 'cinza2'); s.rect(26, 3, 3, 3, 'vermelho'); s.outline(); });
  sh.add('balcao', 48, 24, (s) => { s.rect(1, 4, 46, 19, 'terra'); s.rect(1, 4, 46, 4, 'bege'); for (let x = 4; x < 46; x += 8) s.vline(x, 9, 13, 'marrom'); s.rect(30, 0, 6, 5, 'amarelo'); s.outline(); });
  sh.add('vaso', 16, 16, (s) => { s.rect(5, 9, 6, 6, 'tijolo'); s.disc(8, 6, 4, 'verdemedio'); s.px(7, 4, 'rosa'); s.outline(); });
  sh.add('quadro', 16, 16, (s) => { s.rect(2, 3, 12, 10, 'marrom'); s.rect(3, 4, 10, 8, 'celeste'); s.rect(3, 9, 10, 3, 'verde'); s.disc(10, 6, 1.5, 'amarelo'); s.outline(); });
  sh.add('bigorna', 16, 16, (s) => { s.rect(2, 5, 12, 3, 'cinza3'); s.rect(5, 8, 6, 3, 'cinza4'); s.rect(3, 11, 10, 3, 'cinza3'); s.outline(); });
  sh.add('barril', 16, 16, (s) => { s.rect(3, 2, 10, 13, 'terra'); s.hline(3, 5, 10, 'cinza3'); s.hline(3, 11, 10, 'cinza3'); s.outline(); });
  sh.add('caixote', 16, 16, (s) => { s.rect(2, 3, 12, 12, 'bege'); s.frame(2, 3, 12, 12, 'terra'); s.line(2, 3, 13, 14, 'terra'); s.outline(); });
  sh.add('placa', 16, 16, (s) => { s.vline(8, 9, 6, 'marrom'); s.rect(2, 3, 12, 7, 'bege'); s.hline(4, 5, 8, 'terra'); s.hline(4, 7, 6, 'terra'); s.outline(); });
  sh.add('poco', 32, 32, (s) => { s.ellipse(16, 22, 12, 8, 'cinza1'); s.ellipse(16, 21, 8, 4, 'azul'); s.vline(5, 4, 18, 'marrom'); s.vline(26, 4, 18, 'marrom'); s.rect(3, 2, 26, 4, 'tijolo'); s.outline(); });
  sh.add('fonte', 48, 40, (s) => { s.ellipse(24, 28, 22, 10, 'cinza1'); s.ellipse(24, 27, 18, 7, 'azulvivo'); s.rect(21, 8, 6, 18, 'cinza1'); s.ellipse(24, 9, 7, 3, 'cinza2'); for (const x of [17, 31]) s.vline(x, 10, 12, 'celeste'); s.outline(); });
  sh.add('quadro_avisos', 32, 32, (s) => { s.vline(4, 14, 17, 'marrom'); s.vline(27, 14, 17, 'marrom'); s.rect(1, 2, 30, 16, 'terra'); s.rect(3, 4, 26, 12, 'creme'); s.rect(5, 6, 7, 5, 'neve'); s.rect(15, 5, 9, 7, 'amarelo'); s.outline(); });
  sh.add('lampiao', 16, 32, (s) => { s.vline(7, 8, 23, 'noite'); s.vline(8, 8, 23, 'cinza4'); s.rect(4, 2, 8, 7, 'noite'); s.rect(5, 3, 6, 5, 'amarelo'); s.hline(5, 30, 6, 'noite'); s.outline(); });
  sh.add('barco', 48, 24, (s) => { s.pattern(0, 8, ['################################################', '.##############################################.', '..############################################..', '...##########################################...', '....########################################....'], { '#': 'terra' }); s.hline(2, 9, 44, 'bege'); s.rect(22, 0, 2, 9, 'marrom'); s.outline(); });
  sh.add('escada_mina', 16, 16, (s) => { s.rect(0, 0, 16, 16, 'contorno'); for (let i = 0; i < 4; i++) s.rect(2 + i, 2 + i * 3, 12 - i * 2, 2, 'terra'); });
  sh.add('aspersor', 16, 16, (s) => { s.ellipse(8, 12, 5, 3, 'cinza2'); s.rect(7, 5, 2, 7, 'laranja'); s.rect(5, 4, 6, 2, 'cinza1'); s.outline(); });
  sh.add('espantalho', 16, 32, (s) => { s.vline(8, 10, 21, 'marrom'); s.hline(2, 15, 13, 'marrom'); s.rect(5, 13, 7, 9, 'tijolo'); s.disc(8, 9, 3.5, 'creme'); s.px(7, 9, 'contorno'); s.px(9, 9, 'contorno'); s.rect(4, 3, 9, 3, 'amarelo'); s.rect(6, 1, 5, 3, 'amarelo'); s.outline(); });
  sh.add('bau', 16, 16, (s) => { s.rect(1, 4, 14, 11, 'terra'); s.rect(1, 4, 14, 4, 'laranja2'); s.hline(1, 8, 14, 'marrom'); s.rect(7, 7, 2, 3, 'amarelo'); s.outline(); });
  sh.add('tocha', 16, 16, (s) => { s.vline(8, 6, 9, 'terra'); s.disc(8, 4, 2.5, 'laranja'); s.disc(8, 3, 1.3, 'amarelo'); s.outline(); });
  sh.add('caminho_pedra', 16, 16, (s) => { s.rect(1, 2, 6, 5, 'cinza1'); s.rect(9, 1, 6, 6, 'cinza1'); s.rect(2, 9, 6, 6, 'cinza1'); s.rect(10, 9, 5, 5, 'cinza1'); s.outline(0, 0, 16, 16, 'cinza2'); });
  // cerca com autotile (N=1 L=2 S=4 O=8)
  for (let m = 0; m < 16; m++) sh.add('cerca_' + m, 16, 16, (s) => {
    s.rect(6, 4, 4, 11, 'terra'); s.hline(6, 4, 4, 'bege');
    if (m & 2) { s.rect(10, 6, 6, 2, 'bege'); s.rect(10, 10, 6, 2, 'bege'); }
    if (m & 8) { s.rect(0, 6, 6, 2, 'bege'); s.rect(0, 10, 6, 2, 'bege'); }
    if (m & 1) s.rect(7, 0, 2, 4, 'bege');
    if (m & 4) s.rect(7, 15, 2, 1, 'bege');
    s.outline();
  });
  return sh.build();
}

/* =============================================================== NPCs DE MAPA (16x16, como a Lia) */
const NPCS = {
  bento: { pele: 'pele', cabelo: 'neve', chapeu: 'cinza3', roupa: 'azul', calca: 'noite', barba: 'neve' },
  iara: { pele: 'peleescura', cabelo: 'contorno', roupa: 'verdemedio', calca: 'verdeazul', flor: 'amarelo', volume: true },
  tome: { pele: 'pele', cabelo: 'tijolo', roupa: 'cinza4', calca: 'marrom', avental: 'terra', barba: 'tijolo' },
  bia: { pele: 'peleescura', cabelo: 'contorno', roupa: 'laranja', calca: 'azul', oculos: 'menta', volume: true },
  lume: { pele: 'pele', cabelo: 'neve', roupa: 'roxo', calca: 'rosa', oculos: 'cinza1' },
  nilo: { pele: 'pelemedia', cabelo: 'contorno', chapeu: 'verdeazul', roupa: 'verdemedio', calca: 'terra', bolsa: 'marrom' },
};
const DIRS = ['sul', 'leste', 'norte', 'oeste'];
function npcFrame(s, n, dir, frame, walking) {
  const bob = walking ? (frame % 2) : (frame === 1 ? 1 : 0);
  const hy = 1 + bob; // topo da cabeça
  // pernas
  const step = walking ? [0, 1, 0, -1][frame] : 0;
  s.rect(5, 12, 2, 3 + (step > 0 ? 0 : 0), n.calca); s.rect(9, 12, 2, 3, n.calca);
  if (walking) { if (step > 0) s.clear(5, 14); if (step < 0) s.clear(9, 14); }
  s.px(5, 15 - (step > 0 ? 1 : 0), 'contorno'); s.px(6, 15 - (step > 0 ? 1 : 0), 'contorno'); s.px(9, 15 - (step < 0 ? 1 : 0), 'contorno'); s.px(10, 15 - (step < 0 ? 1 : 0), 'contorno');
  // corpo
  s.rect(4, 8 + bob, 8, 5 - bob, n.roupa);
  if (n.avental) s.rect(5, 9 + bob, 6, 4 - bob, n.avental);
  if (n.bolsa) { s.line(4, 8 + bob, 11, 12, n.bolsa); s.rect(10, 10, 3, 3, n.bolsa); }
  // braços
  s.vline(3, 9 + bob, 3, n.pele); s.vline(12, 9 + bob, 3, n.pele);
  // cabeça
  s.rect(4, hy + 1, 8, 7, n.pele);
  const hairTop = (c) => { s.rect(3, hy, 10, 3, c); if (n.volume) { s.rect(2, hy, 12, 2, c); s.rect(2, hy + 1, 2, 6, c); s.rect(12, hy + 1, 2, 6, c); } };
  hairTop(n.cabelo);
  if (dir === 'norte') s.rect(4, hy + 1, 8, 6, n.cabelo);
  else if (dir === 'sul') { s.px(6, hy + 4, 'contorno'); s.px(9, hy + 4, 'contorno'); s.px(7, hy + 6, n.barba ?? 'salmao'); if (n.barba) s.rect(5, hy + 6, 6, 2, n.barba); if (n.oculos) { s.px(5, hy + 4, n.oculos); s.px(10, hy + 4, n.oculos); } }
  else { const ex = dir === 'leste' ? 9 : 6; s.px(ex, hy + 4, 'contorno'); s.rect(dir === 'leste' ? 3 : 9, hy + 1, 4, 5, n.cabelo); if (n.barba) s.rect(dir === 'leste' ? 7 : 4, hy + 6, 5, 2, n.barba); if (n.oculos) s.px(ex + (dir === 'leste' ? 1 : -1), hy + 4, n.oculos); }
  if (n.chapeu) { s.rect(3, hy - 1 < 0 ? 0 : hy - 1, 10, 3, n.chapeu); s.hline(2, hy + 1, 12, n.chapeu); }
  if (n.flor && dir !== 'norte') { s.px(dir === 'oeste' ? 11 : 4, hy + 1, n.flor); s.px(dir === 'oeste' ? 12 : 3, hy + 1, 'laranja'); }
  if (n.oculos && dir === 'norte') s.hline(4, hy + 1, 8, n.oculos);
  s.outline();
}
function buildNpc(id) {
  const n = NPCS[id];
  const img = new Img(16 * 6, 16 * 8); const frames = []; const clips = [];
  DIRS.forEach((dir, di) => {
    // parado: 2 quadros; andar: 4 quadros  (linha di = parado, linha 4+di = andar)
    const pn = [], an = [];
    for (let f = 0; f < 2; f++) { const s = new Img(16, 16); npcFrame(s, n, dir, f, false); img.blit(s, 0, 0, 16, 16, f * 16, di * 16); const nm = `parada_${dir}_${f}`; frames.push({ name: nm, x: f * 16, y: di * 16, w: 16, h: 16 }); pn.push(nm); }
    for (let f = 0; f < 4; f++) { const s = new Img(16, 16); npcFrame(s, n, dir, f, true); img.blit(s, 0, 0, 16, 16, f * 16, (4 + di) * 16); const nm = `andar_${dir}_${f}`; frames.push({ name: nm, x: f * 16, y: (4 + di) * 16, w: 16, h: 16 }); an.push(nm); }
    clips.push({ name: 'parada_' + dir, frames: pn, fps: 2, mode: 'loop' }, { name: 'andar_' + dir, frames: an, fps: 8, mode: 'loop' });
  });
  return { img, frames, clips };
}

/* =============================================================== saída */
const ter = buildTerreno();
outPng('terreno.png', ter.img);
outTxt('terreno.atlas.json', atlasJson(rel('terreno.png'), ter.names.map((n, i) => n && ({ name: n, x: (i % 16) * 16, y: Math.floor(i / 16) * 16, w: 16, h: 16 })).filter(Boolean)));
outTxt('terreno.indices.json', JSON.stringify(Object.fromEntries(ter.names.map((n, i) => [n, i]).filter(([n]) => n)), null, 1));

for (const [nm, b] of [['solo', buildSolo()], ['plantas', buildPlantas()], ['itens', buildItens()], ['objetos', buildObjetos()]]) {
  outPng(nm + '.png', b.img);
  outTxt(nm + '.atlas.json', atlasJson(rel(nm + '.png'), b.frames));
}
for (const id of Object.keys(NPCS)) {
  const b = buildNpc(id);
  outPng(`npc_${id}.png`, b.img);
  outTxt(`npc_${id}.atlas.json`, atlasJson(rel(`npc_${id}.png`), b.frames));
  outTxt(`npc_${id}.anim.json`, animJson(rel(`npc_${id}.atlas.json`), b.clips));
}
const f = buildFont();
outPng('fonte.png', f.img);
outTxt('fonte.txt', f.glyphs);
console.log('arte temporária gerada em', OUT);
