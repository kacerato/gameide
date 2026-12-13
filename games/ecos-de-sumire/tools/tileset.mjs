// Tileset da Ilha do Papel (16×16). Ordem e nomes exportados em tiles.json
// para o gerador de mapas. As famílias de autotile seguem a máscara de
// 4 vizinhos do editor de tilemap (N=1, L=2, S=4, O=8).
import { Pixels } from './px.mjs';
import { INK } from './personagens.mjs';

const PAPEL = {
  papel: 0xeadbbd, papel2: 0xdcc8a2, papel3: 0xf6ecd8, vinco: 0xc9b28c,
  grama: 0x8db85a, grama2: 0x6c9a48, grama3: 0xb2d47a, gramaE: 0x4e7a3a,
  terra: 0xc99a6a, terra2: 0xa97a50, terra3: 0xdcb488,
  agua: 0x5b9bd5, agua2: 0x3d6fa8, agua3: 0x9bd0f0, espuma: 0xf4f8ff,
  madeira: 0x8a5a3c, madeira2: 0x6a4030, madeira3: 0xb07a50,
  carmim: 0xd2414b, carmim2: 0xa8283a, carmim3: 0xf07a7a,
  pedra: 0xa8a4b0, pedra2: 0x7e7a8a, pedra3: 0xcac6d2,
  ouro: 0xf2c14e, lilas: 0x9c7bd0, lilas2: 0x6b4fa0, tinta: 0x2e2440,
  telhado: 0xc8404a, telhado2: 0x962838, parede: 0xf4e7cf, parede2: 0xd8c4a0,
  templo: 0x8a7aa0, templo2: 0x6a5a80, templo3: 0xb0a0c4,
};

const BAMBU = {
  ...PAPEL,
  papel: 0xdfe2c6, papel2: 0xccd1ad, papel3: 0xeef0dc, vinco: 0xb3b993,
  grama: 0x6fae5a, grama2: 0x4f8c46, grama3: 0x9fcf78, gramaE: 0x356a3a,
  terra: 0xa8a69a, terra2: 0x86847a, terra3: 0xc6c4b6,
  agua: 0x4fb3a0, agua2: 0x2f8a7e, agua3: 0x9fe3d2,
  carmim: 0x3fa877, carmim2: 0x2a7a55, carmim3: 0x8fd8a8,
  telhado: 0x4f9a5a, telhado2: 0x356f42, parede: 0xeef0dc, parede2: 0xc9cfae,
  templo: 0x6e9a86, templo2: 0x4d7562, templo3: 0xa9cdb8,
};
export let C = PAPEL;
export function usarTema(tema) { C = tema === 'bambu' ? BAMBU : PAPEL; return C; }

let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

function paper(p, v = 0) {
  p.rect(0, 0, 16, 16, C.papel);
  seed = 11 + v * 31;
  for (let i = 0; i < 7; i++) p.set(Math.floor(rnd() * 16), Math.floor(rnd() * 16), rnd() < 0.5 ? C.papel2 : C.papel3);
  if (v === 1) { p.line(2, 3, 9, 6, C.vinco); }
  if (v === 2) { p.line(12, 1, 6, 13, C.vinco); }
  if (v === 3) { p.set(4, 10, C.grama2); p.set(5, 9, C.grama2); p.set(6, 10, C.grama2); p.set(11, 4, C.grama2); p.set(12, 3, C.grama2); }
}

/** família 4-vizinhos: fill() pinta o interior; edge() a borda dos lados abertos */
function family(base, fill, edgeC, inset = 3, wavy = true, deco) {
  const out = [];
  for (let m = 0; m < 16; m++) {
    const p = new Pixels(16, 16);
    base(p);
    const n = m & 1, e = m & 2, s = m & 4, w = m & 8;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const wv = wavy ? ((x * 7 + y * 3) % 5 === 0 ? 1 : 0) : 0;
      const t = n ? -1 : inset + wv, r = e ? 16 : 16 - inset - wv, b = s ? 16 : 16 - inset - wv, l = w ? -1 : inset + wv;
      if (y > t && x < r && y < b && x > l) {
        fill(p, x, y);
        const isEdge = (!n && y === t + 1) || (!e && x === r - 1) || (!s && y === b - 1) || (!w && x === l + 1);
        if (isEdge) p.set(x, y, edgeC);
      }
    }
    if (deco) deco(p, m);
    out.push(p);
  }
  return out;
}

const T = [];
const add = (name, img, solid = false) => { T.push({ name, img, solid }); return img; };
const make = (fn) => { const p = new Pixels(16, 16); fn(p); return p; };

export function buildTiles(tema = 'papel') {
  usarTema(tema);
  T.length = 0;
  // linha 0: chão de papel e variações
  for (let v = 0; v < 4; v++) add('papel' + v, make((p) => paper(p, v)));
  add('assoalho', make((p) => { p.rect(0, 0, 16, 16, C.madeira3); for (let y = 3; y < 16; y += 4) p.rect(0, y, 16, 1, C.madeira); p.set(5, 1, C.madeira); p.set(11, 5, C.madeira); p.set(3, 9, C.madeira); p.set(13, 13, C.madeira); }));
  add('tatame', make((p) => { p.rect(0, 0, 16, 16, 0xd8d08a); p.frame(0, 0, 16, 16, 0x8a7a40); for (let x = 2; x < 15; x += 2) p.rect(x, 1, 1, 14, 0xc8c07a); }));
  add('piso_templo', make((p) => { p.rect(0, 0, 16, 16, C.templo3); p.frame(0, 0, 16, 16, C.templo); p.set(7, 7, C.templo); p.set(8, 8, C.templo); }));
  add('piso_templo2', make((p) => { p.rect(0, 0, 16, 16, C.templo3); p.frame(0, 0, 16, 16, C.templo); p.rect(4, 4, 8, 8, C.carmim3); p.frame(4, 4, 8, 8, C.carmim); }));
  add('ponte_h', make((p) => { p.rect(0, 2, 16, 12, C.madeira3); for (let x = 0; x < 16; x += 4) p.rect(x, 2, 1, 12, C.madeira); p.rect(0, 1, 16, 1, C.madeira2); p.rect(0, 14, 16, 1, C.madeira2); }));
  add('ponte_v', make((p) => { p.rect(2, 0, 12, 16, C.madeira3); for (let y = 0; y < 16; y += 4) p.rect(2, y, 12, 1, C.madeira); p.rect(1, 0, 1, 16, C.madeira2); p.rect(14, 0, 1, 16, C.madeira2); }));
  add('cais', make((p) => { p.rect(0, 0, 16, 16, C.madeira3); for (let y = 0; y < 16; y += 5) p.rect(0, y, 16, 1, C.madeira); p.set(3, 2, C.madeira2); p.set(12, 2, C.madeira2); p.set(3, 12, C.madeira2); p.set(12, 12, C.madeira2); }));
  add('fenda', make((p) => { p.rect(0, 0, 16, 16, 0x1a1424); for (let i = 0; i < 6; i++) p.set((i * 5) % 16, (i * 7) % 16, 0x2e2440); }));
  add('fenda_borda', make((p) => { p.rect(0, 0, 16, 16, 0x1a1424); p.rect(0, 0, 16, 5, C.papel2); p.rect(0, 5, 16, 1, C.vinco); for (let x = 0; x < 16; x += 3) p.set(x, 6, C.papel2); }));
  add('terra_lisa', make((p) => { p.rect(0, 0, 16, 16, C.terra); p.set(4, 4, C.terra2); p.set(11, 9, C.terra2); p.set(7, 13, C.terra3); }));
  add('agua_funda', make((p) => { p.rect(0, 0, 16, 16, C.agua2); p.line(2, 5, 6, 5, C.agua); p.line(9, 11, 13, 11, C.agua); }));
  add('areia', make((p) => { p.rect(0, 0, 16, 16, 0xf0dca8); p.set(3, 3, 0xd8c08a); p.set(10, 6, 0xd8c08a); p.set(6, 12, 0xd8c08a); p.set(13, 13, 0xffffff); }));
  add('lanterna_chao', make((p) => { paper(p, 0); p.disc(8, 8, 5, 0xf6e6a0); p.disc(8, 8, 3, 0xfff6d0); }));

  // linhas 1–3: famílias de autotile (grama sobre papel, caminho de terra, água)
  family((p) => paper(p, 0), (p, x, y) => p.set(x, y, (x * 3 + y * 5) % 11 === 0 ? C.grama3 : (x + y * 2) % 13 === 0 ? C.grama2 : C.grama), C.gramaE)
    .forEach((img, i) => add('grama_' + i, img));
  family((p) => paper(p, 0), (p, x, y) => p.set(x, y, (x * 5 + y * 3) % 9 === 0 ? C.terra2 : (x * 2 + y) % 17 === 0 ? C.terra3 : C.terra), C.terra2, 2)
    .forEach((img, i) => add('terra_' + i, img));
  family((p) => paper(p, 0), (p, x, y) => p.set(x, y, (y % 6 === 2 && (x + y) % 8 < 3) ? C.agua3 : C.agua), C.espuma, 2, true,
    (p, m) => { if (m === 15) { p.line(3, 4, 6, 4, C.agua3); p.line(9, 10, 12, 10, C.agua3); } })
    .forEach((img, i) => add('agua_' + i, img, true));

  // linha 4+: decoração (fundo transparente, desenhada na camada de cima)
  const tree = new Pixels(32, 32);
  if (C.papel === BAMBU.papel) {
    // touceira de bambu
    for (const [x, h, c] of [[8, 26, C.grama2], [13, 30, C.grama], [18, 28, C.grama2], [23, 24, C.grama]]) {
      tree.rect(x, 31 - h, 3, h, c); for (let y = 31 - h + 4; y < 31; y += 6) tree.rect(x, y, 3, 1, C.gramaE);
      tree.line(x + 1, 31 - h + 2, x - 3, 31 - h - 1, C.grama3); tree.line(x + 1, 31 - h + 5, x + 6, 31 - h + 2, C.grama3);
    }
    tree.rect(6, 29, 22, 2, C.gramaE);
  } else {
  tree.rect(13, 20, 6, 10, C.madeira); tree.rect(13, 20, 2, 10, C.madeira3); tree.rect(11, 29, 10, 2, C.madeira2);
  tree.disc(16, 12, 11, C.carmim); tree.disc(10, 15, 6, C.carmim2); tree.disc(22, 15, 6, C.carmim2); tree.disc(16, 10, 8, C.carmim);
  tree.disc(13, 7, 3, C.carmim3); tree.disc(20, 9, 2, C.carmim3); tree.set(8, 12, C.carmim3); tree.set(24, 13, C.carmim3);
  }
  tree.outline(INK);
  add('arvore_ne', tree.crop(0, 0, 16, 16)); add('arvore_nd', tree.crop(16, 0, 16, 16));
  add('arvore_se', tree.crop(0, 16, 16, 16), true); add('arvore_sd', tree.crop(16, 16, 16, 16), true);
  const pine = new Pixels(32, 32);
  pine.rect(14, 24, 4, 7, C.madeira);
  for (let k = 0; k < 3; k++) { const y = 4 + k * 7; for (let j = 0; j < 9; j++) pine.rect(16 - j - k * 2, y + j, (j + k * 2) * 2 + 1, 1, k % 2 ? C.grama2 : C.gramaE); }
  pine.outline(INK);
  add('pinho_ne', pine.crop(0, 0, 16, 16)); add('pinho_nd', pine.crop(16, 0, 16, 16));
  add('pinho_se', pine.crop(0, 16, 16, 16), true); add('pinho_sd', pine.crop(16, 16, 16, 16), true);
  add('arbusto', make((p) => { p.disc(8, 10, 5, C.grama2); p.disc(5, 9, 3, C.grama); p.disc(11, 9, 3, C.grama); p.set(6, 7, C.grama3); p.set(7, 9, C.carmim); p.set(11, 11, C.carmim); p.outline(INK); }), true);
  add('pedra', make((p) => { p.ellipse(8, 11, 6, 4, C.pedra); p.ellipse(7, 10, 3, 2, C.pedra3); p.rect(3, 13, 10, 1, C.pedra2); p.outline(INK); }), true);
  add('flor_carmim', make((p) => { for (const [x, y] of [[4, 6], [11, 9], [6, 12]]) { p.set(x, y + 1, C.grama2); p.set(x, y + 2, C.grama2); p.set(x - 1, y, C.carmim); p.set(x + 1, y, C.carmim); p.set(x, y - 1, C.carmim); p.set(x, y, C.ouro); } }));
  add('flor_amarela', make((p) => { for (const [x, y] of [[5, 5], [10, 11]]) { p.set(x, y + 1, C.grama2); p.set(x - 1, y, C.ouro); p.set(x + 1, y, C.ouro); p.set(x, y - 1, C.ouro); p.set(x, y, 0xffffff); } }));
  add('capim', make((p) => { for (const x of [3, 5, 7, 10, 12]) p.line(x, 14, x + (x % 3) - 1, 9 + (x % 4), C.grama2); p.set(6, 9, C.grama3); }));
  add('cerca_h', make((p) => { p.rect(0, 6, 16, 2, C.madeira3); p.rect(0, 10, 16, 2, C.madeira3); p.rect(2, 4, 3, 11, C.madeira); p.rect(11, 4, 3, 11, C.madeira); p.outline(INK); }), true);
  add('cerca_v', make((p) => { p.rect(6, 0, 4, 16, C.madeira); p.rect(7, 0, 1, 16, C.madeira3); p.outline(INK); }), true);
  add('poste', make((p) => { p.rect(7, 6, 2, 9, C.madeira); p.rect(4, 1, 8, 6, C.carmim); p.rect(5, 2, 6, 4, 0xfff0b0); p.rect(4, 0, 8, 1, C.madeira2); p.outline(INK); }), true);
  add('placa', make((p) => { p.rect(7, 9, 2, 6, C.madeira); p.rect(2, 3, 12, 7, C.madeira3); p.rect(3, 4, 10, 5, C.papel3); p.line(4, 6, 11, 6, C.vinco); p.outline(INK); }), true);
  add('caixote', make((p) => { p.rect(2, 3, 12, 12, C.madeira3); p.frame(2, 3, 12, 12, C.madeira); p.line(2, 3, 13, 14, C.madeira); p.outline(INK); }), true);
  add('vaso', make((p) => { p.ellipse(8, 11, 5, 4, C.carmim); p.rect(5, 4, 6, 3, C.carmim2); p.rect(6, 5, 4, 1, C.tinta); p.set(6, 9, C.carmim3); p.outline(INK); }), true);
  // casa: telhado 3×2, parede 3×1 (com porta e janela)
  const roof = (side, row) => make((p) => {
    p.rect(0, 0, 16, 16, C.telhado);
    for (let y = 2; y < 16; y += 4) p.rect(0, y, 16, 1, C.telhado2);
    if (row === 0) { p.rect(0, 0, 16, 2, null); p.rect(0, 2, 16, 1, C.telhado2); }
    if (side === 'e') { for (let y = 0; y < 16; y++) for (let x = 0; x < Math.max(0, 4 - y / 4); x++) p.set(x, y, null); p.rect(0, 0, 1, 16, null); }
    if (side === 'd') { for (let y = 0; y < 16; y++) for (let x = 16 - Math.max(0, 4 - y / 4); x < 16; x++) p.set(x, y, null); p.rect(15, 0, 1, 16, null); }
    if (row === 1) p.rect(0, 14, 16, 2, C.telhado2);
    p.outline(INK);
  });
  add('telhado_e0', roof('e', 0)); add('telhado_m0', roof('m', 0)); add('telhado_d0', roof('d', 0));
  add('telhado_e1', roof('e', 1), true); add('telhado_m1', roof('m', 1), true); add('telhado_d1', roof('d', 1), true);
  const wall = (kind) => make((p) => {
    p.rect(0, 0, 16, 16, C.parede); p.rect(0, 13, 16, 3, C.parede2); p.rect(0, 0, 16, 1, C.parede2);
    if (kind === 'e') p.rect(0, 0, 2, 16, C.madeira); if (kind === 'd') p.rect(14, 0, 2, 16, C.madeira);
    if (kind === 'janela') { p.rect(4, 3, 8, 7, C.madeira); p.rect(5, 4, 6, 5, 0xfff0b0); p.rect(7, 4, 1, 5, C.madeira); p.rect(5, 6, 6, 1, C.madeira); }
    if (kind === 'porta') { p.rect(3, 2, 10, 14, C.madeira2); p.rect(4, 3, 8, 13, C.madeira); p.set(10, 9, C.ouro); p.rect(7, 3, 1, 13, C.madeira2); }
    if (kind === 'loja') { p.rect(1, 2, 14, 5, C.carmim); for (let x = 1; x < 15; x += 4) p.rect(x, 2, 2, 5, C.parede); p.rect(3, 8, 10, 5, 0xfff0b0); p.frame(3, 8, 10, 5, C.madeira); }
  });
  add('parede_e', wall('e'), true); add('parede_m', wall('m'), true); add('parede_d', wall('d'), true);
  add('parede_janela', wall('janela'), true); add('porta', wall('porta')); add('parede_loja', wall('loja'), true);
  // torii (portal carmim) 3×2
  const torii = new Pixels(48, 32);
  torii.rect(0, 2, 48, 4, C.carmim); torii.rect(2, 0, 44, 2, C.tinta); torii.rect(4, 9, 40, 3, C.carmim);
  torii.rect(8, 6, 4, 26, C.carmim); torii.rect(36, 6, 4, 26, C.carmim); torii.rect(22, 6, 4, 3, C.carmim2);
  torii.rect(8, 28, 4, 4, C.tinta); torii.rect(36, 28, 4, 4, C.tinta); torii.rect(0, 5, 48, 1, C.carmim2);
  torii.outline(INK);
  ['torii_ne', 'torii_nm', 'torii_nd'].forEach((n, i) => add(n, torii.crop(i * 16, 0, 16, 16)));
  add('torii_se', torii.crop(0, 16, 16, 16), true); add('torii_sm', torii.crop(16, 16, 16, 16)); add('torii_sd', torii.crop(32, 16, 16, 16), true);
  // muros e templo
  add('muro', make((p) => { p.rect(0, 0, 16, 16, C.pedra); for (let y = 0; y < 16; y += 5) p.rect(0, y, 16, 1, C.pedra2); for (let y = 0; y < 16; y += 5) p.rect(((y / 5) % 2) * 8 + 3, y, 1, 5, C.pedra2); p.rect(0, 0, 16, 1, C.pedra3); }), true);
  add('muro_topo', make((p) => { p.rect(0, 6, 16, 10, C.pedra); p.rect(0, 4, 16, 3, C.pedra3); p.rect(0, 11, 16, 1, C.pedra2); p.outline(INK); }), true);
  add('parede_templo', make((p) => { p.rect(0, 0, 16, 16, C.templo); p.rect(0, 0, 16, 3, C.templo2); p.rect(0, 12, 16, 4, C.templo2); p.rect(3, 4, 10, 7, C.templo3); p.rect(4, 5, 8, 5, C.papel3); }), true);
  add('coluna', make((p) => { p.rect(4, 0, 8, 16, C.carmim); p.rect(5, 0, 2, 16, C.carmim3); p.rect(3, 0, 10, 2, C.tinta); p.rect(3, 14, 10, 2, C.tinta); }), true);
  add('altar', make((p) => { p.rect(1, 6, 14, 9, C.madeira); p.rect(1, 5, 14, 2, C.madeira3); p.rect(5, 1, 6, 5, C.carmim); p.rect(6, 2, 4, 3, C.ouro); p.outline(INK); }), true);
  add('pergaminho_parede', make((p) => { p.rect(4, 1, 8, 13, C.papel3); p.rect(3, 0, 10, 2, C.madeira); p.rect(3, 13, 10, 2, C.madeira); p.line(6, 4, 6, 10, C.tinta); p.line(9, 3, 9, 8, C.tinta); p.outline(INK); }), true);
  add('balcao', make((p) => { p.rect(0, 4, 16, 12, C.madeira); p.rect(0, 3, 16, 3, C.madeira3); p.rect(0, 15, 16, 1, C.madeira2); }), true);
  add('estante', make((p) => { p.rect(1, 0, 14, 16, C.madeira2); for (let y = 2; y < 16; y += 5) { p.rect(2, y, 12, 3, C.papel3); p.rect(3, y, 2, 3, C.carmim); p.rect(7, y, 2, 3, C.lilas); p.rect(10, y, 2, 3, C.grama2); } }), true);
  add('cama', make((p) => { p.rect(2, 1, 12, 14, C.madeira); p.rect(3, 2, 10, 12, C.papel3); p.rect(3, 2, 10, 3, 0xffffff); p.rect(3, 7, 10, 7, C.lilas); p.outline(INK); }), true);
  add('mesa', make((p) => { p.rect(1, 4, 14, 8, C.madeira3); p.rect(1, 11, 14, 2, C.madeira); p.rect(2, 13, 2, 3, C.madeira); p.rect(12, 13, 2, 3, C.madeira); p.rect(5, 5, 4, 3, 0xffffff); p.outline(INK); }), true);
  add('barco', make((p) => { p.ellipse(8, 10, 7, 4, C.madeira); p.rect(1, 6, 14, 3, C.madeira3); p.rect(7, 0, 1, 8, C.madeira2); p.rect(8, 1, 5, 5, C.papel3); p.outline(INK); }), true);
  add('selo', make((p) => { p.rect(0, 0, 16, 16, C.templo2); p.disc(8, 8, 6, C.carmim2); p.disc(8, 8, 4, C.carmim); p.line(5, 8, 11, 8, C.ouro); p.line(8, 5, 8, 11, C.ouro); }), true);
  add('vento_barreira', make((p) => { for (let y = 0; y < 16; y += 3) for (let x = (y % 2) * 2; x < 16; x += 4) { p.set(x, y, 0xdcefff); p.set(x + 1, y, 0xb8dcf8); } }), true);
  add('teia_papel', make((p) => { p.rect(0, 0, 16, 16, C.papel2); for (let i = 0; i < 16; i += 4) { p.line(0, i, 15, 15 - i, C.vinco); p.line(i, 0, 15 - i, 15, C.vinco); } p.frame(0, 0, 16, 16, C.madeira2); }), true);
  return T;
}
