// Faroleiro — arte original em pixel art gerada por código (CC0).
// Paleta noturna: mar azul-tinta, areia ao luar, luz quente de farol.
// Uso: node tools/gera-arte.mjs   (na pasta games/faroleiro)
// Saída: assets/img/*.png + assets/img/*.atlas.json (formato do editor de atlas da GameIDE)
import { Img, Packer, hash2, writeJson, hex } from './lib/img.mjs';
import { existsSync } from 'node:fs';

const OUT = 'assets/img/';
// Arquivos retocados à mão no editor de pixel art da IDE: não sobrescrever (ver docs/ARTE.md)
const RETOCADOS = new Set(process.argv.includes('--tudo') ? [] : ['faroleira.png']);

export const C = {
  k: '#080a17', // contorno
  // mar
  sea0: '#0a1430', sea1: '#0f1e44', sea2: '#152a57', sea3: '#1d3a6b', sea4: '#2a5283', foam: '#8fc3d6', foamD: '#4d7ea0',
  // areia ao luar
  sand0: '#2f2740', sand1: '#4b3d58', sand2: '#6a5873', sand3: '#8d7988', sand4: '#ad98a0',
  // grama noturna
  g0: '#142a33', g1: '#1b3d3e', g2: '#26564b', g3: '#3a7257', g4: '#5a9468',
  // rocha
  r0: '#16172a', r1: '#272a42', r2: '#3d4260', r3: '#5d6585', r4: '#8a93b2',
  // madeira
  w0: '#24161e', w1: '#432a2a', w2: '#673f31', w3: '#8d5a3c', w4: '#b07a4e',
  // metal
  m0: '#262c48', m1: '#4b5577', m2: '#7e8aae', m3: '#bcc6e2', m4: '#eef2ff',
  // luz quente
  l0: '#6e3326', l1: '#b5552d', l2: '#ec8f3a', l3: '#ffcf6e', l4: '#fff1c2',
  // faixas do farol
  red0: '#7c2a2f', red1: '#b53f3a', red2: '#dc5f48', cr0: '#8f8a95', cr1: '#c6c0c0', cr2: '#ece6dc',
  // vidro
  gl0: '#23446e', gl1: '#3f7fb4', gl2: '#86c8ea', gl3: '#d8f6ff',
  pele: '#e3a988', pele2: '#b9766a', cabelo: '#3a2026',
};

const img = (w, h) => new Img(w, h);
const pal = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, C[v] ?? v]));

/* ============================================================ água animada (64×64 × 4 quadros) */
function mar() {
  const F = 4, S = 64, out = img(S * F, S);
  for (let f = 0; f < F; f++) {
    const t = (f / F) * Math.PI * 2;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      // ondas diagonais suaves e tileáveis (períodos divisores de 64)
      const a = Math.sin((x / S) * Math.PI * 4 + (y / S) * Math.PI * 2 + t) + Math.sin((y / S) * Math.PI * 6 - (x / S) * Math.PI * 2 + t * 2) * 0.6;
      const n = hash2(x, y, 7) * 0.35;
      const v = a + n;
      let c = C.sea1;
      if (v > 1.45) c = C.sea3; else if (v > 0.95) c = C.sea2; else if (v < -1.35) c = C.sea0;
      out.set(f * S + x, y, c);
    }
    // cristas: traços curtos que derivam
    for (let i = 0; i < 26; i++) {
      const bx = Math.floor(hash2(i, 1, 3) * S), by = Math.floor(hash2(i, 2, 3) * S);
      const ph = hash2(i, 3, 3) * Math.PI * 2;
      const vis = Math.sin(t + ph);
      if (vis < 0) continue;
      const len = 2 + Math.floor(vis * 3);
      const dx = Math.round(Math.cos(t + ph) * 1.5);
      for (let k = 0; k < len; k++) out.set(f * S + ((bx + dx + k) % S), by, vis > 0.7 ? C.sea4 : C.sea3);
      if (vis > 0.85) out.set(f * S + ((bx + dx + 1) % S), (by + S - 1) % S, C.foamD);
    }
  }
  return out;
}

/* ============================================================ terreno (tileset do editor de tilemap) */
// máscara de vizinhos que também são terra: N=1, L=2, S=4, O=8
function terraTile(mask) {
  const t = img(16, 16);
  const N = mask & 1, E = mask & 2, S = mask & 4, W = mask & 8;
  const M = 2.5; // margem até a água
  const R = 4;
  // distância (positiva dentro) até a borda da terra
  const dist = (x, y) => {
    const px = x + 0.5, py = y + 0.5;
    let d = 99;
    const top = N ? -99 : M, bot = S ? 99 : 16 - M, left = W ? -99 : M, right = E ? 99 : 16 - M;
    // cantos arredondados
    const cx = !W && px < left + R ? left + R : !E && px > right - R ? right - R : null;
    const cy = !N && py < top + R ? top + R : !S && py > bot - R ? bot - R : null;
    if (cx !== null && cy !== null) return R - Math.hypot(px - cx, py - cy);
    d = Math.min(d, py - top, bot - py, px - left, right - px);
    return d;
  };
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const d = dist(x, y);
    const n = hash2(x, y, mask + 11);
    if (d < -1.2) continue;
    if (d < 0) { // espuma na beira
      if (n > 0.35) t.set(x, y, [143, 195, 214, d > -0.6 ? 150 : 70]);
      continue;
    }
    // face sul (desnível) para dar volume
    if (!S && y >= 16 - M - 2 && d < 2.2) { t.set(x, y, d < 1 ? C.sand0 : C.sand1); continue; }
    if (d < 1) { t.set(x, y, C.sand2); continue; }
    if (d < 3.2 + n * 1.5) { t.set(x, y, n > 0.82 ? C.sand4 : n < 0.2 ? C.sand2 : C.sand3); continue; }
    // grama com variação
    const g = n > 0.9 ? C.g4 : n > 0.62 ? C.g3 : n < 0.12 ? C.g1 : C.g2;
    t.set(x, y, g);
  }
  return t;
}

function rocha(seed, big) {
  const t = img(16, 16);
  const cx = 7.5 + (hash2(seed, 1) - 0.5) * 1.5, cy = 8.5, rx = big ? 7.2 : 6, ry = big ? 6.4 : 5.2;
  const blobs = [[cx, cy, rx, ry], [cx - 3, cy + 1.5, 3.5, 3], [cx + 3.5, cy + 2, 3, 2.6]];
  const inside = (x, y) => blobs.some(([bx, by, ax, ay]) => ((x - bx) / ax) ** 2 + ((y - by) / ay) ** 2 <= 1 + (hash2(Math.floor(x), Math.floor(y), seed) - 0.5) * 0.25);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    if (!inside(x + 0.5, y + 0.5)) continue;
    const lx = (x - cx) / rx, ly = (y - cy) / ry;
    const light = -lx * 0.6 - ly * 0.9 + (hash2(x, y, seed + 5) - 0.5) * 0.5;
    t.set(x, y, light > 0.75 ? C.r4 : light > 0.25 ? C.r3 : light > -0.3 ? C.r2 : C.r1);
  }
  t.outline(C.k);
  // espuma na linha d'água
  for (let x = 1; x < 15; x++) for (let y = 15; y >= 8; y--) {
    if (t.get(x, y)[3] > 200) { if (hash2(x, y, seed) > 0.3) t.set(x, Math.min(15, y + 1), [143, 195, 214, 180]); break; }
  }
  return t;
}

function recife(submerso) {
  const t = img(16, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const dx = (x - 7.5) / 7, dy = (y - 8.5) / 5;
    const n = hash2(x, y, 41);
    if (dx * dx + dy * dy > 1 + (n - 0.5) * 0.5) continue;
    if (submerso) {
      if (n > 0.25) t.set(x, y, [29, 58, 107, n > 0.7 ? 200 : 140]);
    } else {
      const c = n > 0.85 ? '#c27a7a' : n > 0.6 ? C.r3 : n > 0.3 ? '#6e4f6a' : C.r2;
      t.set(x, y, c);
    }
  }
  if (!submerso) {
    t.outline(C.k);
    // cracas e corais
    for (const [x, y] of [[4, 7], [10, 6], [7, 10], [12, 9]]) { t.set(x, y, '#e8b4a0'); t.set(x, y - 1, '#f2d6c8'); }
  } else {
    // ondulação na superfície
    for (const [x, y, l] of [[3, 5, 4], [9, 4, 3], [5, 12, 5], [11, 11, 3]]) for (let k = 0; k < l; k++) t.set(x + k, y, [143, 195, 214, 110]);
  }
  return t;
}

function encaixe() {
  // argola de amarração dourada: onde peças em jangada podem ser postas
  const t = img(16, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const d = Math.hypot(x - 7.5, y - 7.5);
    const a = Math.atan2(y - 7.5, x - 7.5);
    const seg = Math.floor(((a + Math.PI) / (Math.PI * 2)) * 12) % 2 === 0;
    if (d > 5.6 && d < 6.8) t.set(x, y, seg ? [255, 207, 110, 200] : [236, 143, 58, 130]);
    if (d < 1.2) t.set(x, y, [255, 207, 110, 120]);
  }
  return t;
}

function decor(kind) {
  const t = img(16, 16);
  if (kind === 'tufo') {
    t.chars(3, 6, ['..a...a.', '.a.a.a..', '.aba.ab.', 'abbababa', '.cbcbbc.'], pal({ a: 'g4', b: 'g3', c: 'g2' }));
    t.chars(9, 10, ['.a.', 'aba', 'bcb'], pal({ a: 'g4', b: 'g3', c: 'g2' }));
  } else if (kind === 'flores') {
    t.chars(2, 5, ['.w.....', 'wyw..w.', '.w..wyw', '.g...w.', '.g...g.', 'ggg.ggg'], pal({ w: 'cr2', y: 'l3', g: 'g3' }));
    t.chars(8, 10, ['.p.', 'pyp', '.p.', '.g.'], pal({ p: '#c8a6e6', y: 'l3', g: 'g3' }));
  } else if (kind === 'conchas') {
    t.chars(3, 9, ['.ab.', 'abba', 'cbbc'], pal({ a: '#f2d6c8', b: '#d49a8a', c: '#8a5a62' }));
    t.chars(10, 5, ['ab', 'bc'], pal({ a: C.sand4, b: C.r3, c: C.r2 }));
    t.chars(9, 12, ['.a.', 'aba'], pal({ a: '#f2e6d0', b: '#c4a890' }));
  } else if (kind === 'coqueiro') {
    // coqueiro pequeno visto de cima-lado
    t.chars(2, 0, [
      '....aa..bb....',
      '..aabbaabba...',
      '.abb..cbb.bba.',
      'ab....dc....ba',
      'b.....dc.....b',
      '......de......',
      '......de......',
      '.....dde......',
      '.....de.......',
      '.....de.......',
      '....dde.......',
      '...ffff.......',
    ], pal({ a: '#7fb86a', b: 'g4', c: 'w1', d: 'w3', e: 'w2', f: 'sand1' }));
    t.outline(C.k);
  }
  return t;
}

function tileset() {
  const ts = img(256, 48);
  for (let m = 0; m < 16; m++) ts.blit(terraTile(m), 0, 0, 16, 16, m * 16, 0);
  const row1 = [null, rocha(1, false), rocha(2, true), rocha(3, false), recife(false), recife(true), encaixe(), decor('tufo'), decor('flores'), decor('conchas'), decor('coqueiro')];
  row1.forEach((t, i) => { if (t) ts.blit(t, 0, 0, 16, 16, i * 16, 16); });
  // tile "mar" (índice 16): água opaca para o editor ver; o jogo desenha a água animada por baixo
  const m = mar();
  ts.blit(m, 0, 0, 16, 16, 0, 16);
  return ts;
}

/* ============================================================ peças */
function base(kind) {
  const t = img(16, 16);
  if (kind === 'jangada') {
    // jangada de tábuas, amarrada com corda: pode ser arrastada
    for (let y = 3; y < 14; y++) for (let x = 1; x < 15; x++) {
      const plank = Math.floor((x - 1) / 3.5);
      const edge = (x - 1) % 3.5 < 1;
      const top = y === 3 || y === 13;
      const shade = y > 11 ? 0 : y < 5 ? 2 : 1;
      t.set(x, y, edge ? C.w1 : [C.w1, C.w2, C.w3][shade + (plank % 2 === 0 && shade < 2 ? 1 : 0) > 2 ? 2 : shade + (plank % 2 === 0 && shade < 2 ? 1 : 0)]);
      if (top && (x === 1 || x === 14)) t.set(x, y, [0, 0, 0, 0]);
    }
    for (const y of [5, 11]) for (let x = 1; x < 15; x++) t.set(x, y, (x % 2) ? C.l2 : '#c88a4a');
    t.outline(C.k);
    for (let x = 2; x < 14; x++) t.set(x, 15, [143, 195, 214, 120]);
  } else if (kind === 'pedra') {
    // pedestal redondo com setas gravadas: pode ser girado
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x - 7.5, y - 8);
      if (d > 7) continue;
      const light = -(x - 7.5) * 0.08 - (y - 8) * 0.12;
      t.set(x, y, d > 6 ? C.r1 : light > 0.35 ? C.r4 : light > -0.1 ? C.r3 : C.r2);
    }
    // setas circulares
    for (let a = 0; a < 360; a += 10) {
      const r = a * Math.PI / 180;
      if ((a > 20 && a < 150) || (a > 200 && a < 330)) t.set(7.5 + Math.cos(r) * 5, 8 + Math.sin(r) * 5, C.l3);
    }
    t.set(12, 11, C.l3); t.set(13, 11, C.l3); t.set(12, 10, C.l3);
    t.set(3, 5, C.l3); t.set(2, 5, C.l3); t.set(3, 6, C.l3);
    t.outline(C.k);
  } else {
    // placa de ferro com parafusos: fixa
    for (let y = 2; y < 15; y++) for (let x = 1; x < 15; x++) {
      const c = (x === 1 || y === 14) ? C.m0 : (y === 2 || x === 14) ? C.m2 : C.m1;
      t.set(x, y, c);
    }
    for (const [x, y] of [[3, 4], [12, 4], [3, 12], [12, 12]]) { t.set(x, y, C.m3); t.set(x + 1, y + 1, C.m0); }
    t.outline(C.k);
  }
  return t;
}

function espelho(divisor) {
  // diagonal "/": vidro claro com moldura; o código gira 90° para "\"
  const t = img(16, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const px = x + 0.5, py = y + 0.5;
    const d = (px + py - 16) / Math.SQRT2; // distância à diagonal
    const along = (px - py) / Math.SQRT2;
    if (Math.abs(along) > 6.6) continue;
    if (Math.abs(d) > 2.2) continue;
    let c;
    if (d < -1.3) c = C.w2; // costas de madeira
    else if (d > 1.3) c = C.m1;
    else if (divisor) c = Math.abs(along) % 3 < 1.5 ? [216, 246, 255, 230] : [134, 200, 234, 150];
    else c = along > 2.5 ? C.gl3 : along > -1 ? C.gl2 : C.gl1;
    t.set(x, y, c);
  }
  t.outline(C.k);
  // brilho
  if (!divisor) { t.set(9, 5, C.m4); t.set(10, 4, C.m4); }
  return t;
}

function prisma() {
  const t = img(16, 16);
  for (let y = 2; y < 15; y++) for (let x = 1; x < 15; x++) {
    const h = y - 2; // 0..12
    const half = h * 0.55;
    if (Math.abs(x + 0.5 - 8) > half + 0.3) continue;
    const rel = (x + 0.5 - 8) / Math.max(1, half);
    let c = rel < -0.4 ? C.gl2 : rel < 0.3 ? C.gl3 : C.gl1;
    if (y === 14) c = C.gl0;
    t.set(x, y, c);
  }
  // reflexo arco-íris na base
  const arco = ['#ff6a6a', '#ffc65a', '#7dff8a', '#5ab4ff', '#b07aff'];
  arco.forEach((c, i) => t.set(5 + i + (i > 2 ? 1 : 0), 13, c));
  t.outline(C.k);
  return t;
}

function filtroVidro() {
  const t = img(16, 16);
  for (let y = 3; y < 13; y++) for (let x = 4; x < 12; x++) t.set(x, y, (x + y) % 5 === 0 ? [255, 255, 255, 255] : [235, 235, 235, 255]);
  return t;
}
function filtroMoldura() {
  const t = img(16, 16);
  for (let y = 2; y < 14; y++) for (let x = 3; x < 13; x++) {
    const borda = x === 3 || x === 12 || y === 2 || y === 13;
    if (borda) t.set(x, y, y === 2 ? C.w4 : x === 12 || y === 13 ? C.w1 : C.w3);
  }
  // cruz de chumbo do vitral
  for (let y = 3; y < 13; y++) t.set(8, y, [36, 22, 30, 200]);
  for (let x = 4; x < 12; x++) t.set(x, 7, [36, 22, 30, 200]);
  t.rect(5, 14, 6, 1, C.w1);
  t.outline(C.k);
  return t;
}

function lanterna(acesa, f) {
  const t = img(16, 16);
  const vidro = acesa ? (f ? C.l4 : C.l3) : C.gl0;
  const vidro2 = acesa ? C.l2 : '#18294a';
  t.chars(4, 0, [
    '...aa...',
    '..abba..',
    '.cccccc.',
    '.cdeedc.',
    '.cdeedc.',
    '.cdffdc.',
    '.cdffdc.',
    '.cccccc.',
    '..cggc..',
    '...gg...',
    '...gg...',
    '...gg...',
    '..hggh..',
    '.hhhhhh.',
  ], pal({ a: 'm2', b: 'm3', c: 'm1', d: vidro2, e: vidro, f: acesa ? 'l4' : 'gl1', g: 'w2', h: 'r2' }));
  t.outline(C.k);
  if (acesa) { t.set(7, 4, C.l4); t.set(8, 4, '#ffffff'); }
  return t;
}

function cristal(brilho) {
  // cristal em tons de cinza: o jogo tinge com a cor pedida
  const t = img(16, 16);
  const a = brilho ? '#ffffff' : '#d8d8d8', b = brilho ? '#e6e6e6' : '#a8a8a8', c = brilho ? '#bdbdbd' : '#787878', d = '#505050';
  t.chars(2, 0, [
    '......ab....',
    '.....abbc...',
    '.....abbc...',
    '..ab.abbc...',
    '.abbcabbc.a.',
    '.abbcabbcab.',
    '.abbcabbcabc',
    '.abbcabbcabc',
    '.abbcabbcabc',
    '..bbcabbcbc.',
    '..dbcabbcbd.',
    '...dccbbcd..',
    '....ddccd...',
  ], { a, b, c, d });
  t.outline(C.k);
  // base de rocha
  t.chars(3, 12, ['.efffffe..', 'effggfffe.', '.eeeeeee..'], pal({ e: 'r1', f: 'r2', g: 'r3' }));
  return t;
}

function farol() {
  // farol baixo (16×22): a lanterna fica no centro da célula (linha 10), o telhado passa 3 px acima
  const t = img(16, 22);
  t.chars(0, 0, [
    '.......aa.......',
    '......abba......',
    '.....abbbba.....',
    '....cbbbbbbc....',
    '...cccccccccc...',
    '...dddddddddd...',
    '....deeffeed....',
    '....deffffed....',
    '....deffffed....',
    '....deeffeed....',
    '...gggggggggg...',
    '...hgggggggggh..',
    '....hiiiiijh....',
    '....hiiiiijh....',
    '....kkkkkkkl....',
    '....kkkkkkkl....',
    '...hiiimiiijh...',
    '...hiiimiiijh...',
    '..nnnnnnnnnnnn..',
    '.nooooooooooooo.',
    '.nopoopoopoopoo.',
    '..nnnnnnnnnnnn..',
  ], pal({ a: 'red2', b: 'red1', c: 'red0', d: 'm1', e: 'l3', f: 'l4', g: 'm0', h: 'cr1', i: 'cr2', j: 'cr0', k: 'red1', l: 'red0', m: 'gl0', n: 'r1', o: 'r3', p: 'r2' }));
  t.outline(C.k);
  return t;
}

function farolApagado() {
  // mesma silhueta com a lanterna escura (farol submerso pela maré ou desligado)
  const t = farol();
  for (let y = 6; y < 10; y++) for (let x = 4; x < 12; x++) { const c = t.get(x, y); if (c[0] > 200 && c[1] > 150) t.set(x, y, C.gl0); }
  return t;
}

function sino(f) {
  const t = img(16, 18);
  const dx = f === 1 ? 1 : f === 2 ? -1 : 0;
  t.chars(1, 0, [
    '.aaaaaaaaaaaa.',
    '.b..........b.',
    '.b..........b.',
  ], pal({ a: 'w3', b: 'w2' }));
  t.chars(4 + dx, 3, [
    '...cc...',
    '..cddc..',
    '.cdeedc.',
    '.cdeedc.',
    '.cdeedc.',
    'cdeeeedc',
    'cccccccc',
    '...ff...',
  ], pal({ c: 'l1', d: 'l2', e: 'l3', f: 'w1' }));
  t.chars(1, 3, ['.b..........b.', '.b..........b.', '.b..........b.', '.b..........b.', '.b..........b.', '.b..........b.', '.b..........b.', '.b..........b.', '.b..........b.', '.b..........b.', '.b..........b.', 'gbg........gbg', 'ggg........ggg'], pal({ b: 'w2', g: 'r2' }));
  t.outline(C.k);
  return t;
}

/* ============================================================ faroleira (16×24) */
function faroleira(quadro) {
  const t = img(16, 24);
  const passo = quadro === 2 ? 1 : quadro === 3 ? -1 : 0;
  const resp = quadro === 1 ? 1 : 0;
  t.chars(3, resp, [
    '...aaaa...',
    '..abbbba..',
    '.aabbbbaa.',
    'aaaaaaaaaa',
    '..cdddc...',
    '..ddedd...',
    '..dddd....',
    '.ffgggf...',
    'fffggggff.',
    'ffgggggffh',
    'ffgggggf.h',
    'ffgggggf.i',
    '.fgggggf..',
    '.fgggggf..',
    '.ffffff...',
  ], pal({ a: 'l2', b: 'l3', c: 'cabelo', d: 'pele', e: 'pele2', f: 'l1', g: 'l2', h: 'm2', i: 'l4' }));
  // pernas
  const pernas = passo === 0 ? ['.jj..jj.', '.jj..jj.', '.kk..kk.'] : passo > 0 ? ['.jj...jj', 'jj....jj', 'kk....kk'] : ['..jj.jj.', '..jj.jj.', '..kk.kk.'];
  t.chars(3, 15 + resp, pernas, pal({ j: 'gl0', k: 'w0' }));
  t.outline(C.k);
  // brilho do lampião
  t.set(12, 11 + resp, C.l4);
  return t;
}

/* ============================================================ ícones da interface (12×12, brancos) */
const ICONES = {
  desfazer: ['....##......', '...##.......', '..########..', '...##....##.', '....##....##', '..........##', '.........##.', '..######.#..', '............'],
  reiniciar: ['....####....', '..##....##..', '.#........#.', '.#.......###', '.#........#.', '.#..........', '..##....##..', '....####....'],
  dica: ['....####....', '...#....#...', '..#......#..', '..#......#..', '...#....#...', '....#..#....', '....####....', '....####....', '.....##.....'],
  pausa: ['..##...##...', '..##...##...', '..##...##...', '..##...##...', '..##...##...', '..##...##...', '..##...##...'],
  voltar: ['....#.......', '...##.......', '..#########.', '.##########.', '..#########.', '...##.......', '....#.......'],
  jogar: ['..#.........', '..###.......', '..#####.....', '..#######...', '..#####.....', '..###.......', '..#.........'],
  estrela: ['.....#.....', '....###....', '#####.#####', '.#.......#.', '..#.....#..', '..#..#..#..', '.#..#.#..#.', '.###...###.'],
  estrela_cheia: ['.....#.....', '....###....', '###########', '.#########.', '..#######..', '..#######..', '.####.####.', '.###...###.'],
  cadeado: ['...####...', '..#....#..', '..#....#..', '.########.', '.###..###.', '.###..###.', '.####.###.', '.########.'],
  som: ['....#.....', '...##..#..', '####...#.#', '####.#.#.#', '####...#.#', '...##..#..', '....#.....'],
  musica: ['....######', '....#....#', '....#....#', '....#....#', '..###..###', '.####.####', '..##...##.'],
  mare: ['..##....##..', '.#..#..#..#.', '#....##....#', '............', '..##....##..', '.#..#..#..#.', '#....##....#'],
  fechar: ['#......#', '.#....#.', '..#..#..', '...##...', '...##...', '..#..#..', '.#....#.', '#......#'],
  menu: ['##########', '..........', '..........', '##########', '..........', '..........', '##########'],
  tela: ['###....###', '#........#', '#........#', '..........', '..........', '#........#', '#........#', '###....###'],
  mao: ['...##.....', '...#.#....', '...#.####.', '.#.#.#.#.#', '#.##.#.#.#', '#.#......#', '.#.......#', '..#.....#.', '...#####..'],
  seta: ['....#....', '...###...', '..#####..', '.#######.', '...###...', '...###...', '...###...'],
};
function icone(rows) {
  const w = Math.max(...rows.map((r) => r.length)), h = rows.length;
  const t = img(12, 12);
  const ox = Math.floor((12 - w) / 2), oy = Math.floor((12 - h) / 2);
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === '#') t.set(ox + i, oy + j, '#ffffff'); }));
  return t;
}

/* ============================================================ partículas e brilhos */
function brilho(S, pot) {
  const t = img(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const d = Math.hypot(x + 0.5 - S / 2, y + 0.5 - S / 2) / (S / 2);
    if (d >= 1) continue;
    const a = Math.pow(1 - d, pot);
    t.set(x, y, [255, 255, 255, Math.round(a * 255)]);
  }
  return t;
}
function faisca() { const t = img(5, 5); t.chars(0, 0, ['..a..', '..b..', 'abcba', '..b..', '..a..'], { a: [255, 255, 255, 110], b: [255, 255, 255, 200], c: '#ffffff' }); return t; }
function vagalume() { const t = img(3, 3); t.chars(0, 0, ['.a.', 'aba', '.a.'], { a: [255, 255, 255, 120], b: '#ffffff' }); return t; }
function anel() {
  const t = img(11, 11);
  for (let y = 0; y < 11; y++) for (let x = 0; x < 11; x++) { const d = Math.hypot(x - 5, y - 5); if (d > 3.6 && d < 4.8) t.set(x, y, [255, 255, 255, 220]); }
  return t;
}
function gota() { const t = img(2, 3); t.chars(0, 0, ['a.', 'ab', 'a.'], { a: '#ffffff', b: [255, 255, 255, 120] }); return t; }

/* ============================================================ cenários grandes */
// farol grande da tela de título (40×110)
function farolGrande() {
  const W = 40, H = 112, t = img(W, H);
  const topY = 26;
  for (let y = topY; y < H - 6; y++) {
    const k = (y - topY) / (H - 6 - topY);
    const half = 7 + k * 8;
    const faixa = Math.floor((y - topY) / 13) % 2 === 0;
    for (let x = 0; x < W; x++) {
      const rel = (x + 0.5 - W / 2) / half;
      if (Math.abs(rel) > 1) continue;
      const sh = rel > 0.45 ? 0 : rel > -0.35 ? 1 : 2;
      t.set(x, y, faixa ? [C.red0, C.red1, C.red2][sh] : [C.cr0, C.cr1, C.cr2][sh]);
    }
  }
  // janelinhas
  for (const y of [44, 70, 94]) { t.rect(W / 2 - 1, y, 3, 4, C.l3); t.rect(W / 2 - 1, y, 3, 1, C.l1); }
  // galeria + lanterna
  t.rect(10, topY - 3, 20, 3, C.m0); t.rect(9, topY - 4, 22, 1, C.m1);
  for (let x = 10; x < 30; x += 3) t.rect(x, topY - 8, 1, 4, C.m1);
  t.rect(9, topY - 9, 22, 1, C.m1);
  t.rect(13, 10, 14, 8, C.l3); t.rect(15, 11, 10, 6, C.l4); t.rect(13, 10, 1, 8, C.m0); t.rect(26, 10, 1, 8, C.m0); t.rect(19, 10, 2, 8, C.m1);
  for (let y = 0; y < 10; y++) { const half = 2 + y * 0.9; for (let x = 0; x < W; x++) if (Math.abs(x + 0.5 - W / 2) < half) t.set(x, y + 1, y < 2 ? C.red2 : x > W / 2 + 1 ? C.red0 : C.red1); }
  t.rect(19, 0, 2, 2, C.m2);
  // base de pedra
  for (let y = H - 6; y < H; y++) for (let x = 2; x < W - 2; x++) t.set(x, y, (x + y) % 6 === 0 ? C.r1 : y === H - 6 ? C.r4 : C.r3);
  t.outline(C.k);
  return t;
}

// ilhas do mapa (blob procedural com praia, grama sombreada e enfeites por ilha)
function ilha(seed, W, H, estilo) {
  const t = img(W, H);
  const cx = W / 2, cy = H / 2;
  const lobos = [];
  for (let i = 0; i < 5; i++) lobos.push([cx + (hash2(i, 1, seed) - 0.5) * W * 0.45, cy + (hash2(i, 2, seed) - 0.5) * H * 0.35, W * (0.2 + hash2(i, 3, seed) * 0.12), H * (0.22 + hash2(i, 4, seed) * 0.12)]);
  const f = (x, y) => Math.max(...lobos.map(([bx, by, ax, ay]) => 1 - (((x - bx) / ax) ** 2 + ((y - by) / ay) ** 2))) + (hash2(Math.floor(x / 3), Math.floor(y / 3), seed) - 0.5) * 0.1;
  const dentro = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = f(x + 0.5, y + 0.5);
    const n = hash2(x, y, seed + 9);
    if (v < -0.12) continue;
    if (v < 0) { if (n > 0.4) t.set(x, y, [143, 195, 214, 110]); continue; }
    const fv = f(x + 0.5, y + 3.5);
    if (fv < 0 && v < 0.35) { t.set(x, y, v < 0.12 ? C.sand0 : C.sand1); continue; } // face sul
    if (v < 0.17) { t.set(x, y, n > 0.8 ? C.sand4 : C.sand3); continue; }
    // grama com luz vinda do alto à esquerda (gradiente do campo) e pontilhado
    const gx = f(x - 1.5, y - 1.5) - v;
    const luz = gx < -0.02 ? 1 : gx > 0.02 ? -1 : 0;
    let c = luz > 0 ? (n > 0.5 ? C.g4 : C.g3) : luz < 0 ? (n > 0.6 ? C.g2 : C.g1) : (n > 0.85 ? C.g4 : n > 0.3 ? C.g3 : C.g2);
    if (estilo === 'rocha' && v > 0.3) c = luz > 0 ? (n > 0.5 ? C.g3 : C.g2) : (n > 0.5 ? C.g2 : C.g1);
    t.set(x, y, c);
    if (v > 0.32) dentro.push([x, y]);
  }
  t.outline(C.k);
  // enfeites sobre o terreno
  const sorteio = (k) => dentro[Math.floor(hash2(k, 7, seed) * dentro.length)];
  const stamp = (spr, k, ox = 8, oy = 15) => { const p = sorteio(k); if (p) t.blit(spr, 0, 0, spr.w, spr.h, p[0] - ox, p[1] - oy); };
  if (estilo === 'praia') {
    for (let k = 0; k < 7; k++) stamp(decor('coqueiro'), k);
    for (let k = 10; k < 16; k++) stamp(decor('flores'), k, 8, 10);
  } else if (estilo === 'cristal') {
    const cr = cristal(false);
    const tons = [[255, 110, 110], [110, 255, 140], [110, 160, 255], [255, 230, 110], [255, 120, 230]];
    for (let k = 0; k < 9; k++) {
      const p = sorteio(k); if (!p) continue;
      const tom = tons[k % tons.length];
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = cr.get(x, y); if (c[3]) t.set(p[0] - 8 + x, p[1] - 14 + y, c[0] > 30 ? [c[0] * tom[0] / 255, c[1] * tom[1] / 255, c[2] * tom[2] / 255, 255] : c); }
    }
    for (let k = 20; k < 24; k++) stamp(decor('coqueiro'), k);
  } else {
    for (let k = 0; k < 8; k++) stamp(rocha(k + 3, k % 3 === 0), k);
    // poças de maré
    for (let k = 30; k < 35; k++) {
      const p = sorteio(k); if (!p) continue;
      for (let y = -3; y <= 3; y++) for (let x = -6; x <= 6; x++) if ((x / 6) ** 2 + (y / 3) ** 2 <= 1) t.set(p[0] + x, p[1] + y, (x + y) % 5 === 0 ? C.sea3 : C.sea2);
    }
    for (let k = 40; k < 43; k++) stamp(decor('coqueiro'), k);
  }
  return t;
}

function lua() {
  const t = img(22, 22);
  for (let y = 0; y < 22; y++) for (let x = 0; x < 22; x++) {
    const d = Math.hypot(x + 0.5 - 11, y + 0.5 - 11);
    if (d > 10) continue;
    const d2 = Math.hypot(x + 0.5 - 15, y + 0.5 - 8);
    if (d2 < 8.5) continue; // crescente
    t.set(x, y, d > 8.5 ? '#c9c2a8' : hash2(x, y, 3) > 0.85 ? '#d8d0b4' : '#f2ead0');
  }
  return t;
}

function painel() {
  // 9-slice 24×24: azul-tinta com borda de corda quente
  const t = img(24, 24);
  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
    const e = Math.min(x, y, 23 - x, 23 - y);
    const corner = (x < 2 || x > 21) && (y < 2 || y > 21);
    if (corner && e === 0) continue;
    let c = e === 0 ? C.k : e === 1 ? (y < 12 ? C.l2 : C.l1) : e === 2 ? C.w1 : (y < 4 ? '#1c2545' : '#141b36');
    t.set(x, y, c);
  }
  return t;
}
function botao(estado) {
  const t = img(24, 24);
  const fundo = estado === 'press' ? '#2a2f55' : estado === 'off' ? '#141a30' : '#1f2748';
  const borda = estado === 'off' ? C.m0 : estado === 'press' ? C.l3 : C.m1;
  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
    const e = Math.min(x, y, 23 - x, 23 - y);
    if ((x === 0 || x === 23) && (y === 0 || y === 23)) continue;
    t.set(x, y, e === 0 ? C.k : e === 1 ? borda : y > 20 && estado !== 'press' ? '#121731' : fundo);
  }
  return t;
}

/* ============================================================ montagem */
function atlas(nome, packW, itens) {
  const p = new Packer(packW);
  for (const [n, im] of itens) p.add(n, im);
  const { img: im, frames } = p.build();
  const file = `${OUT}${nome}.png`;
  im.save(file);
  writeJson(`${OUT}${nome}.atlas.json`, { format: 'gameide-atlas', version: 1, image: `assets/img/${nome}.png`, mode: 'pack', sources: [], padding: 0, pot: false, frames });
  return frames.length;
}

const tudo = [];
mar().save(`${OUT}mar.png`); tudo.push('mar.png');
tileset().save(`${OUT}terreno.png`); tudo.push('terreno.png');

const pecas = [
  ['base_jangada', base('jangada')], ['base_pedra', base('pedra')], ['base_ferro', base('ferro')],
  ['espelho', espelho(false)], ['divisor', espelho(true)], ['prisma', prisma()],
  ['filtro_vidro', filtroVidro()], ['filtro_moldura', filtroMoldura()],
  ['lanterna_apagada', lanterna(false, 0)], ['lanterna_acesa_0', lanterna(true, 0)], ['lanterna_acesa_1', lanterna(true, 1)],
  ['cristal', cristal(false)], ['cristal_aceso', cristal(true)],
  ['encaixe', encaixe()], ['recife_seco', recife(false)], ['recife_submerso', recife(true)],
  ['farol', farol()], ['farol_apagado', farolApagado()], ['sino_0', sino(0)], ['sino_1', sino(1)], ['sino_2', sino(2)],
];
tudo.push(`pecas: ${atlas('pecas', 128, pecas)} quadros`);

// faroleira: arquivo separado (retocado no editor de pixel art da IDE)
if (!RETOCADOS.has('faroleira.png') || !existsSync(`${OUT}faroleira.png`)) {
  const fa = img(64, 24);
  for (let q = 0; q < 4; q++) fa.blit(faroleira(q), 0, 0, 16, 24, q * 16, 0);
  fa.save(`${OUT}faroleira.png`);
  tudo.push('faroleira.png (novo)');
} else tudo.push('faroleira.png (retocado à mão, mantido)');
writeJson(`${OUT}faroleira.atlas.json`, { format: 'gameide-atlas', version: 1, image: 'assets/img/faroleira.png', mode: 'slice', grid: { cellW: 16, cellH: 24, margin: 0, spacing: 0 }, sources: [], padding: 0, pot: false,
  frames: ['parada_0', 'parada_1', 'anda_0', 'anda_1'].map((name, i) => ({ name, x: i * 16, y: 0, w: 16, h: 24 })) });
writeJson(`${OUT}faroleira.anim.json`, { format: 'gameide-anim', version: 1, atlas: 'assets/img/faroleira.atlas.json', clips: [
  { name: 'parada', frames: ['parada_0', 'parada_1'], fps: 2, mode: 'loop' },
  { name: 'anda', frames: ['anda_0', 'parada_0', 'anda_1', 'parada_0'], fps: 8, mode: 'loop' },
] });

const ui = [
  ...Object.entries(ICONES).map(([n, r]) => ['ic_' + n, icone(r)]),
  ['painel', painel()], ['botao', botao('on')], ['botao_press', botao('press')], ['botao_off', botao('off')],
];
tudo.push(`ui: ${atlas('ui', 128, ui)} quadros`);

const fx = [['brilho', brilho(32, 2.2)], ['brilho_duro', brilho(16, 1.2)], ['faisca', faisca()], ['vagalume', vagalume()], ['anel', anel()], ['gota', gota()]];
tudo.push(`fx: ${atlas('fx', 64, fx)} quadros`);
// texturas de partículas soltas (o editor de partículas da IDE usa uma imagem inteira)
faisca().save(`${OUT}part_faisca.png`); vagalume().save(`${OUT}part_vagalume.png`); anel().save(`${OUT}part_anel.png`); gota().save(`${OUT}part_gota.png`);

farolGrande().save(`${OUT}farol_grande.png`);
// ícone da janela (64×64): farol sobre o mar noturno com feixe
{
  const ic = img(64, 64);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const e = Math.min(x, y, 63 - x, 63 - y);
    if (e < 3 && ((x < 3 || x > 60) && (y < 3 || y > 60))) continue;
    ic.set(x, y, y > 44 ? (y % 4 === 0 ? C.sea2 : C.sea1) : y < 15 ? '#0c1230' : '#141c44');
  }
  for (let x = 30; x < 64; x++) { const h = (x - 30) * 0.35; for (let y = Math.round(17 - h); y <= Math.round(19 + h); y++) ic.set(x, y, [255, 214, 140, 90]); }
  const f = farol();
  for (let y = 0; y < 22; y++) for (let x = 0; x < 16; x++) { const c = f.get(x, y); if (c[3]) ic.rect(16 + x * 2, 8 + y * 2, 2, 2, c); }
  ic.save(`${OUT}icone.png`);
}
lua().save(`${OUT}lua.png`);
ilha(11, 150, 84, 'praia').save(`${OUT}ilha_1.png`);
ilha(23, 150, 84, 'cristal').save(`${OUT}ilha_2.png`);
ilha(37, 150, 84, 'rocha').save(`${OUT}ilha_3.png`);
tudo.push('farol_grande, lua, ilha_1..3');
console.log('arte gerada:\n  ' + tudo.join('\n  '));
