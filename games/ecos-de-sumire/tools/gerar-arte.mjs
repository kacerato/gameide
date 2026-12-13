// Arte TEMPORÁRIA de Ecos de Sumirê (CC0). Rodar na raiz do repositório:
//   node games/ecos-de-sumire/tools/gerar-arte.mjs
// Gera assets/tmp/<nome>.png + .atlas.json (+ .anim.json). O jogo carrega pelo
// NOME do atlas e prefere assets/<nome>.atlas.json quando existir: a arte final
// substitui a temporária sem mudar código.
import { Pixels, sheet, writeJson, forgetRed, forgetHue } from './px.mjs';
import { chibi, characterCells, mirror, SUMIRE, NPCS, INK } from './personagens.mjs';
import { buildTiles, C, usarTema } from './tileset.mjs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'assets', 'tmp');

// ------------------------------------------------------------------ tilesets (um por ilha, mesmo layout de índices)
function tileset(nome, tema, esquecer) {
  const tiles = buildTiles(tema);
  const COLS = 16;
  const ts = new Pixels(16 * COLS, 16 * Math.ceil(tiles.length / COLS));
  tiles.forEach((t, i) => ts.stamp(t.img, (i % COLS) * 16, Math.floor(i / COLS) * 16));
  ts.save(join(OUT, nome + '.png'));
  esquecer(ts).save(join(OUT, nome + '-sem-cor.png'));
  const idx = (n) => tiles.findIndex((t) => t.name === n);
  const familia = (p) => Array.from({ length: 16 }, (_, m) => idx(p + m));
  const agua = new Set(familia('agua_'));
  writeJson(join(OUT, nome + '.tiles.json'), {
    image: `assets/tmp/${nome}.png`, imageSemCor: `assets/tmp/${nome}-sem-cor.png`,
    tileWidth: 16, tileHeight: 16, columns: COLS, tileCount: Math.ceil(tiles.length / COLS) * COLS,
    names: Object.fromEntries(tiles.map((t, i) => [t.name, i])),
    solid: tiles.map((t, i) => (t.solid ? i : -1)).filter((i) => i >= 0),
    terrainRules: { grass: familia('grama_'), dirt: familia('terra_'), water: familia('agua_') },
    // propriedades por tile no formato do editor de tilemap (sólidos sincronizam a colisão)
    tileProperties: Object.fromEntries(tiles.map((t, i) => [i, t]).filter(([i, t]) => t.solid && !agua.has(i)).map(([i]) => [i, { solid: true }])),
    terrainProperties: { water: { water: true, solid: true } },
    fendas: ['fenda', 'fenda_borda'].map(idx),
  });
}
tileset('ilha-papel', 'papel', forgetRed);
tileset('ilha-bambu', 'bambu', (img) => forgetHue(img, 65, 175));
usarTema('papel');

// ------------------------------------------------------------------ mensageira
{
  const { cells, clips } = characterCells(SUMIRE, { combat: true });
  sheet(OUT, 'sumire', cells, 16, 16, 16, clips);
}

// ------------------------------------------------------------------ NPCs (um atlas com todos)
{
  const cells = [], clips = [];
  for (const n of NPCS) {
    for (const dir of ['sul', 'norte', 'leste', 'oeste']) {
      const base = dir === 'oeste' ? 'leste' : dir;
      const names = [];
      [{ bob: 0 }, { bob: 1 }].forEach((pose, i) => {
        let img = chibi(base, pose, n.look); if (dir === 'oeste') img = mirror(img);
        const name = `${n.id}_${dir}_${i}`; cells.push({ name, img }); names.push(name);
      });
      clips.push({ name: `${n.id}_${dir}`, frames: names, fps: 3, mode: 'loop' });
    }
  }
  sheet(OUT, 'npcs', cells, 16, 16, 16, clips);
}

// ------------------------------------------------------------------ inimigos
function enemyFrames() {
  const E = {};
  const mk = (fn, w = 16, h = 16) => { const p = new Pixels(w, h); fn(p); p.outline(INK); return p; };
  const eyes = (p, x, y, c = INK, gap = 4) => { p.set(x, y, c); p.set(x + gap, y, c); };
  // 1 Amassado: bola de papel amassado
  E.amassado = [0, 1, 2, 3].map((f) => mk((p) => {
    const sq = f % 2; p.ellipse(8, 10 + sq, 6 + sq, 5 - sq, C.papel3);
    p.line(4, 8 + sq, 9, 12, C.vinco); p.line(11, 7 + sq, 7, 13, C.vinco); p.set(10, 10, C.papel2); eyes(p, 6, 9 + sq);
  }));
  E.amassado_atk = [mk((p) => { p.ellipse(8, 11, 7, 4, C.papel3); p.line(3, 10, 13, 10, C.vinco); eyes(p, 6, 9, C.carmim); }), mk((p) => { p.ellipse(8, 8, 5, 7, C.papel3); p.line(6, 4, 10, 12, C.vinco); eyes(p, 6, 6, C.carmim); })];
  // 2 Grou de papel
  E.grou = [0, 1, 2, 3].map((f) => mk((p) => {
    const up = f % 2 === 0; p.line(2, 11, 8, 8, C.papel3); p.line(8, 8, 14, 6, C.papel3); p.rect(5, 8, 6, 3, C.papel3);
    if (up) { p.line(5, 8, 2, 1, C.papel2); p.line(10, 8, 13, 1, C.papel2); p.line(6, 8, 3, 2, C.papel3); p.line(9, 8, 12, 2, C.papel3); }
    else { p.line(5, 10, 1, 14, C.papel2); p.line(10, 10, 14, 14, C.papel2); }
    p.set(14, 5, C.carmim); eyes(p, 12, 6, INK, 0);
  }));
  E.grou_atk = [mk((p) => { p.ellipse(8, 9, 6, 3, C.papel3); p.line(1, 9, 15, 9, C.papel2); p.set(15, 8, C.carmim); }), mk((p) => { p.ellipse(8, 9, 7, 2, 0xffffff); p.set(15, 9, C.carmim); })];
  // 3 Tinteiro
  E.tinteiro = [0, 1, 2, 3].map((f) => mk((p) => {
    p.rect(3, 7 + (f % 2), 10, 8 - (f % 2), C.tinta); p.rect(5, 4 + (f % 2), 6, 3, C.tinta); p.rect(4, 3 + (f % 2), 8, 1, C.madeira);
    p.set(6, 10, 0xffffff); p.set(10, 10, 0xffffff); p.set(3, 14, 0x4a3a66); p.set(13, 13, 0x4a3a66);
  }));
  E.tinteiro_atk = [mk((p) => { p.rect(2, 8, 12, 7, C.tinta); p.rect(4, 4, 8, 4, C.tinta); p.set(6, 10, C.carmim); p.set(10, 10, C.carmim); }), mk((p) => { p.rect(3, 6, 10, 9, C.tinta); p.rect(5, 1, 6, 5, 0x4a3a66); p.rect(6, 0, 4, 2, C.tinta); p.set(6, 10, C.carmim); p.set(10, 10, C.carmim); })];
  // 4 Lanceiro dobrado (humanoide de papel)
  const lance = { hair: C.papel3, coat: C.papel3, coat2: C.vinco, pants: C.papel2, hat: 'dobra', hatC: C.papel, belt: C.carmim2 };
  const withSpear = (img, f, atk) => { const p = img.clone(); const y = atk ? 9 : 6 + (f % 2); p.line(atk ? 9 : 12, atk ? y : 15, atk ? 15 : 12, atk ? y : 2, C.madeira); p.set(atk ? 15 : 12, atk ? y - 1 : 1, C.pedra3); p.set(atk ? 15 : 12, atk ? y + 1 : 2, C.pedra3); return p; };
  E.lanceiro = [0, 1, 2, 3].map((f) => withSpear(chibi('leste', f % 2 ? { bob: 1 } : { legA: 1 }, lance), f, false));
  E.lanceiro_atk = [withSpear(chibi('leste', { lean: -1, arm: 'tras' }, lance), 0, false), withSpear(chibi('leste', { lean: 1, arm: 'frente' }, lance), 0, true)];
  // 5 Tesourinha
  E.tesoura = [0, 1, 2, 3].map((f) => mk((p) => {
    const o = f % 2 ? 2 : 4; p.line(8, 8, 15, 8 - o, C.pedra3); p.line(8, 9, 15, 9 + o, C.pedra3); p.line(8, 8, 14, 8 - o, C.pedra); p.line(8, 9, 14, 9 + o, C.pedra);
    p.ring(4, 5, 2, C.carmim); p.ring(4, 12, 2, C.carmim); p.set(8, 8, C.ouro); p.set(8, 9, C.ouro);
  }));
  E.tesoura_atk = [mk((p) => { p.line(8, 8, 15, 2, C.pedra3); p.line(8, 9, 15, 15, C.pedra3); p.ring(4, 5, 2, C.carmim); p.ring(4, 12, 2, C.carmim); }), mk((p) => { p.line(3, 8, 15, 8, C.pedra3); p.line(3, 9, 15, 9, C.pedra); p.ring(2, 6, 2, C.carmim); p.ring(2, 11, 2, C.carmim); })];
  // 6 Lanterna errante
  E.lanterna = [0, 1, 2, 3].map((f) => mk((p) => {
    const y = f % 2; p.ellipse(8, 8 + y, 5, 6, C.carmim); p.rect(5, 1 + y, 6, 2, C.tinta); p.rect(5, 14 + y, 6, 1, C.tinta);
    for (let k = 4; k < 14; k += 3) p.rect(3, k + y, 10, 1, C.carmim2); p.set(6, 8 + y, C.ouro); p.set(10, 8 + y, C.ouro); p.rect(7, 10 + y, 3, 1, C.ouro);
  }));
  E.lanterna_atk = [mk((p) => { p.ellipse(8, 8, 6, 7, C.carmim3); p.set(6, 8, 0xffffff); p.set(10, 8, 0xffffff); p.rect(6, 10, 5, 2, 0xffffff); }), mk((p) => { p.ellipse(8, 8, 6, 7, 0xfff0b0); p.rect(6, 10, 5, 2, C.ouro); })];
  return E;
}
{
  const E = enemyFrames();
  const cells = [], clips = [];
  for (const [k, frames] of Object.entries(E)) {
    const names = frames.map((img, i) => { const name = `${k}_${i}`; cells.push({ name, img }); return name; });
    clips.push({ name: k, frames: names, fps: k.endsWith('_atk') ? 6 : 8, mode: 'loop' });
  }
  sheet(OUT, 'inimigos', cells, 16, 16, 8, clips);
}

// ------------------------------------------------------------------ chefe: Pipa Carmim (48×48)
{
  const kite = (f, mode) => {
    const p = new Pixels(48, 48);
    const fl = f % 2;
    const red = mode === 'furia' ? 0xe85060 : C.carmim, red2 = C.carmim2;
    // cauda de fitas
    for (let i = 0; i < 6; i++) { const x = 24 + Math.round(Math.sin((i + f) * 1.1) * 4), y = 34 + i * 2; p.rect(x - 2, y, 4, 2, i % 2 ? C.ouro : red); }
    // losango
    for (let y = 2; y < 36; y++) { const half = y < 14 ? Math.round((y - 2) * 1.6) : Math.round((36 - y) * 0.95); p.rect(24 - half, y + fl, half * 2 + 1, 1, red); }
    for (let y = 2; y < 36; y++) { const half = y < 14 ? Math.round((y - 2) * 1.6) : Math.round((36 - y) * 0.95); p.set(24 - half, y + fl, red2); p.set(24 + half, y + fl, red2); }
    p.line(24, 3 + fl, 24, 35 + fl, C.madeira); p.line(5, 14 + fl, 43, 14 + fl, C.madeira);
    // rosto
    const eyeC = mode === 'aviso' ? 0xffffff : mode === 'dano' ? 0xffffff : C.ouro;
    p.rect(16, 16 + fl, 5, 3, INK); p.rect(27, 16 + fl, 5, 3, INK); p.rect(18, 17 + fl, 2, 1, eyeC); p.rect(29, 17 + fl, 2, 1, eyeC);
    if (mode === 'aviso' || mode === 'furia') { p.rect(20, 23 + fl, 8, 3, INK); p.rect(21, 24 + fl, 6, 1, 0xffffff); } else p.line(21, 24 + fl, 27, 24 + fl, INK);
    if (mode === 'furia') { p.line(10, 8, 16, 20, C.papel3); p.line(38, 10, 31, 22, C.papel3); }
    p.outline(INK);
    if (mode === 'dano') p.map((r, g, b, a) => (((Math.min(255, r + 90)) << 24) | ((Math.min(255, g + 90)) << 16) | ((Math.min(255, b + 90)) << 8) | a));
    return p;
  };
  const cells = [], clips = [];
  const clip = (name, frames, fps) => { const names = frames.map((img, i) => { const n = `${name}_${i}`; cells.push({ name: n, img }); return n; }); clips.push({ name, frames: names, fps, mode: 'loop' }); };
  clip('pipa_voo', [kite(0, ''), kite(1, ''), kite(2, ''), kite(3, '')], 6);
  clip('pipa_aviso', [kite(0, 'aviso'), kite(1, 'aviso')], 10);
  clip('pipa_dano', [kite(0, 'dano')], 1);
  clip('pipa_furia', [kite(0, 'furia'), kite(1, 'furia'), kite(2, 'furia'), kite(3, 'furia')], 10);
  // Guardião de Jade: estátua de pedra com coroa de bambu e núcleo de jade
  const guard = (f, mode) => {
    const p = new Pixels(48, 48);
    const bob = f % 2, jade = 0x3fa877, jade2 = 0x2a7a55, jade3 = 0x8fd8a8, pedra = mode === 'furia' ? 0x8a7f86 : 0x9aa3a0, pedra2 = 0x6e7774;
    const passo = mode === '' ? (f % 4 < 2 ? 1 : -1) : 0;
    p.rect(12 + passo, 38, 9, 9, pedra2); p.rect(27 - passo, 38, 9, 9, pedra2);
    p.ellipse(24, 30 + bob, 15, 11, pedra); p.ellipse(24, 33 + bob, 12, 6, pedra2);
    p.rect(4, 22 + bob, 7, 14, pedra); p.rect(37, 22 + bob, 7, 14, pedra);
    if (mode === 'aviso') { p.rect(3, 14 + bob, 8, 10, pedra); p.rect(37, 14 + bob, 8, 10, pedra); }
    p.ellipse(24, 15 + bob, 11, 9, pedra);
    for (const x of [15, 20, 25, 30]) { p.rect(x, 2 + bob + (x % 2), 3, 9, jade); p.rect(x, 5 + bob, 3, 1, jade2); }
    const olho = mode === 'aviso' || mode === 'exposto' ? 0xffffff : mode === 'furia' ? 0xd2414b : jade3;
    p.rect(17, 14 + bob, 4, 3, 0x1e2a26); p.rect(27, 14 + bob, 4, 3, 0x1e2a26); p.rect(18, 15 + bob, 2, 1, olho); p.rect(28, 15 + bob, 2, 1, olho);
    if (mode === 'exposto') { p.disc(24, 30 + bob, 6, jade3); p.disc(24, 30 + bob, 3, 0xffffff); p.ring(24, 30 + bob, 7, jade2); }
    else { p.disc(24, 30 + bob, 4, jade); p.set(23, 29 + bob, jade3); }
    if (mode === 'furia') { p.line(14, 22, 20, 34, 0x3a3236); p.line(34, 20, 29, 36, 0x3a3236); }
    p.outline(INK);
    if (mode === 'dano') p.map((r, g, b, a) => (((Math.min(255, r + 90)) << 24) | ((Math.min(255, g + 90)) << 16) | ((Math.min(255, b + 90)) << 8) | a));
    return p;
  };
  clip('guardiao_andar', [0, 1, 2, 3].map((f) => guard(f, '')), 5);
  clip('guardiao_aviso', [guard(0, 'aviso'), guard(1, 'aviso')], 10);
  clip('guardiao_dano', [guard(0, 'dano')], 1);
  clip('guardiao_exposto', [guard(0, 'exposto'), guard(1, 'exposto')], 6);
  clip('guardiao_furia', [0, 1, 2, 3].map((f) => guard(f, 'furia')), 8);
  sheet(OUT, 'chefes', cells, 48, 48, 4, clips);
}

// ------------------------------------------------------------------ efeitos (24×24)
{
  const cells = [], clips = [];
  const clip = (name, frames, fps, mode = 'once') => { const names = frames.map((img, i) => { const n = `${name}_${i}`; cells.push({ name: n, img }); return n; }); clips.push({ name, frames: names, fps, mode }); };
  const mk = (fn) => { const p = new Pixels(24, 24); fn(p); return p; };
  // corte do pincel (virado para leste; o jogo gira)
  clip('corte', [0, 1, 2].map((f) => mk((p) => {
    const a0 = -70 + f * 25, a1 = a0 + 110;
    for (let a = a0; a <= a1; a += 3) {
      const t = a * Math.PI / 180;
      for (let r = 6; r <= 11; r++) { const c = r === 11 ? 0xffffff : r > 8 ? C.tinta : 0x4a3a66; if (f === 2 && r < 9) continue; p.set(Math.round(12 + Math.cos(t) * r), Math.round(12 + Math.sin(t) * r), c); }
    }
  })), 18);
  clip('impacto', [0, 1, 2].map((f) => mk((p) => { const r = 3 + f * 3; for (let k = 0; k < 8; k++) { const t = k * Math.PI / 4; p.line(12 + Math.round(Math.cos(t) * (r - 2)), 12 + Math.round(Math.sin(t) * (r - 2)), 12 + Math.round(Math.cos(t) * r), 12 + Math.round(Math.sin(t) * r), f === 2 ? C.ouro : 0xffffff); } if (f === 0) p.disc(12, 12, 2, 0xffffff); })), 16);
  clip('poeira', [0, 1, 2, 3].map((f) => mk((p) => { for (let k = 0; k < 5; k++) { const t = k * 1.3; p.disc(12 + Math.round(Math.cos(t) * f * 2.5), 12 + Math.round(Math.sin(t) * f * 2.5), Math.max(0, 3 - f * 0.7), f > 2 ? C.papel2 : C.papel3); } })), 12);
  clip('cor', [0, 1, 2, 3].map((f) => mk((p) => { const cs = [C.carmim, C.ouro, C.carmim3, 0xffffff]; for (let k = 0; k < 8; k++) { const t = k * Math.PI / 4 + f * 0.3; const r = 2 + f * 3; p.disc(12 + Math.round(Math.cos(t) * r), 12 + Math.round(Math.sin(t) * r), f < 2 ? 1.5 : 1, cs[(k + f) % 4]); } })), 10);
  clip('brilho', [0, 1, 2, 3].map((f) => mk((p) => { const r = [1, 3, 5, 3][f]; p.line(12 - r, 12, 12 + r, 12, 0xffffff); p.line(12, 12 - r, 12, 12 + r, 0xffffff); p.set(12, 12, C.ouro); })), 10, 'loop');
  clip('gota', [0, 1].map((f) => mk((p) => { p.disc(12, 12, 3 + f, C.tinta); p.set(11, 11, 0x6b5a9a); p.outline(0x6b4fa0); })), 8, 'loop');
  clip('pena', [0, 1].map((f) => mk((p) => { p.line(8, 16 - f, 16, 8 + f, C.papel3); p.line(9, 16 - f, 16, 9 + f, C.carmim); p.outline(INK); })), 8, 'loop');
  clip('aviso', [0, 1].map((f) => mk((p) => { p.ring(12, 12, 10, f ? C.carmim : 0xffffff); p.ring(12, 12, 9, f ? C.carmim3 : C.carmim); })), 8, 'loop');
  clip('sombra', [mk((p) => p.ellipse(12, 20, 6, 2, 0x2a1e2a))], 1, 'loop');
  clip('moeda', [0, 1, 2, 3].map((f) => mk((p) => { const w = [4, 3, 1, 3][f]; p.ellipse(12, 12, w, 4, C.ouro); if (w > 2) p.rect(12, 10, 1, 4, 0xc99a30); p.outline(INK); })), 10, 'loop');
  clip('coracao', [0, 1].map((f) => mk((p) => { p.disc(10, 11 - f, 2, C.carmim); p.disc(14, 11 - f, 2, C.carmim); for (let y = 0; y < 5; y++) p.rect(8 + y, 12 + y - f, 7 - y * 2, 1, C.carmim); p.set(9, 10 - f, 0xffffff); p.outline(INK); })), 4, 'loop');
  clip('fragmento', [0, 1, 2, 3].map((f) => mk((p) => { const c = [C.carmim, C.carmim3, 0xffffff, C.carmim3][f]; for (let y = 0; y < 8; y++) p.rect(12 - Math.floor(y / 2), 5 + y, Math.floor(y / 2) * 2 + 1, 1, C.carmim); for (let y = 0; y < 6; y++) p.rect(12 - (2 - Math.floor(y / 2)), 13 + y, (2 - Math.floor(y / 2)) * 2 + 1, 1, C.carmim2); p.set(11, 8, c); p.set(11, 9, c); p.outline(INK); })), 8, 'loop');
  clip('lanterna_save', [0, 1, 2, 3].map((f) => mk((p) => { p.rect(11, 14, 2, 9, C.madeira); p.ellipse(12, 9, 5, 6, C.papel3); p.rect(8, 2, 8, 2, C.tinta); p.disc(12, 10, 2 + (f % 2), 0xfff0b0); p.set(12, 9 - (f % 3 === 0 ? 1 : 0), C.ouro); p.outline(INK); })), 6, 'loop');
  clip('bau', [0, 1].map((f) => mk((p) => { p.rect(5, 10, 14, 10, C.madeira3); p.rect(5, 15, 14, 1, C.madeira); if (f === 0) { p.rect(4, 7, 16, 5, C.madeira); p.rect(11, 10, 2, 3, C.ouro); } else { p.rect(4, 4, 16, 4, C.madeira); p.rect(6, 10, 12, 3, 0x2a1e2a); p.set(10, 9, C.ouro); p.set(14, 8, 0xffffff); } p.outline(INK); })), 1, 'loop');
  clip('portao', [0, 1].map((f) => mk((p) => { if (f === 0) { p.rect(2, 4, 20, 20, C.madeira2); for (let x = 3; x < 22; x += 4) p.rect(x, 4, 2, 20, C.madeira); p.rect(2, 10, 20, 2, C.pedra2); p.disc(12, 14, 3, C.lilas); p.set(12, 14, 0xdcefff); } else { p.rect(2, 22, 20, 2, C.madeira2); } p.outline(INK); })), 1, 'loop');
  clip('selo_porta', [0, 1].map((f) => mk((p) => { p.rect(2, 2, 20, 22, C.templo2); p.disc(12, 12, 8, f ? C.carmim : C.carmim2); p.ring(12, 12, 8, C.ouro); for (let k = 0; k < 3; k++) p.disc(7 + k * 5, 20, 1.5, C.ouro); p.outline(INK); })), 2, 'loop');
  clip('estilhaco', [0, 1].map((f) => mk((p) => { p.disc(12, 12, 4, f ? C.carmim3 : C.carmim); p.disc(12, 12, 2, 0xffffff); p.outline(INK); })), 10, 'loop');
  clip('papel_voando', [0, 1, 2, 3].map((f) => mk((p) => { const pts = [[8, 10], [12, 8], [16, 12], [12, 16]]; const s = f % 2 ? 2 : 3; p.rect(pts[f][0] - s, pts[f][1] - s, s * 2, s * 2, C.papel3); p.outline(C.vinco); })), 10, 'loop');
  clip('broto', [0, 1, 2, 3].map((f) => mk((p) => { const h = [3, 12, 18, 10][f]; for (const [x, k] of [[9, 1], [12, 0.8], [15, 0.6]]) { const hh = Math.round(h * k); p.rect(x, 22 - hh, 3, hh, 0x6fae5a); p.set(x + 1, 22 - hh, 0x9fcf78); } p.rect(6, 21, 13, 2, 0x5a4a3a); p.outline(INK); })), 14);
  clip('onda', [0, 1, 2].map((f) => mk((p) => { p.ring(12, 12, 4 + f * 4, f === 2 ? 0x8fd8a8 : 0xffffff); p.ring(12, 12, 3 + f * 4, 0x3fa877); })), 12);
  clip('moita', [0, 1].map((f) => mk((p) => { if (f === 0) { for (const x of [4, 8, 12, 16]) { p.rect(x, 3 + (x % 3), 3, 20 - (x % 3), 0x4f8c46); p.rect(x, 10, 3, 1, 0x356a3a); p.line(x + 1, 4, x - 2, 1, 0x9fcf78); } } else { for (const x of [4, 8, 12, 16]) p.rect(x, 18, 3, 5, 0x4f8c46); p.line(3, 17, 20, 15, 0x9fcf78); } p.outline(INK); })), 1);
  clip('rachadura', [0, 1].map((f) => mk((p) => { if (f === 0) { p.rect(1, 1, 22, 22, 0xa8a4b0); for (let y = 1; y < 23; y += 6) p.rect(1, y, 22, 1, 0x7e7a8a); p.line(6, 2, 12, 12, 0x3f2631); p.line(12, 12, 9, 22, 0x3f2631); p.line(12, 12, 19, 16, 0x3f2631); } else { p.rect(1, 18, 6, 5, 0xa8a4b0); p.rect(15, 19, 7, 4, 0xa8a4b0); } p.outline(INK); })), 1);
  sheet(OUT, 'efeitos', cells, 24, 24, 8, clips);
}

// ------------------------------------------------------------------ itens (16×16) — nomes batem com src/dados/itens.lua
export const ITENS = {
  cha_petala: (p) => bottle(p, 0xf07a9a), cha_forte: (p) => bottle(p, 0xd2414b), elixir_tinta: (p) => bottle(p, 0x6b4fa0), agua_fonte: (p) => bottle(p, 0x9bd0f0),
  onigiri: (p) => { p.ellipse(8, 9, 5, 5, 0xffffff); p.rect(5, 11, 7, 4, 0x2e3a2e); p.set(7, 7, 0xe8e8e8); },
  dango: (p) => { p.line(3, 14, 13, 2, C.madeira); p.disc(5, 11, 2, 0xf0a0b0); p.disc(8, 8, 2, 0xffffff); p.disc(11, 5, 2, 0x8db85a); },
  bolinho_lua: (p) => { p.disc(8, 9, 5, 0xe8c070); p.ring(8, 9, 3, 0xc99a30); p.set(8, 9, 0xc99a30); },
  bomba_tinta: (p) => { p.disc(8, 10, 5, C.tinta); p.set(6, 8, 0x6b5a9a); p.line(8, 5, 11, 2, C.madeira); p.set(12, 1, C.ouro); },
  papel_dourado: (p) => { p.rect(3, 3, 10, 10, C.ouro); p.line(3, 3, 12, 12, 0xc99a30); p.set(5, 9, 0xffffff); },
  fita_seda: (p) => { p.line(2, 12, 13, 4, C.lilas); p.line(2, 13, 13, 5, C.lilas2); p.disc(7, 8, 2, C.lilas); },
  tinta_azul: (p) => { p.rect(5, 5, 6, 9, 0x3d6fa8); p.rect(6, 3, 4, 2, C.madeira); p.set(6, 7, 0x9bd0f0); },
  linha_vermelha: (p) => { p.disc(8, 8, 5, C.carmim); p.ring(8, 8, 3, C.carmim2); p.line(12, 10, 15, 14, C.carmim); },
  concha: (p) => { for (let i = 0; i < 5; i++) p.line(8, 13, 3 + i * 2.5 | 0, 4 + Math.abs(2 - i), 0xf4d0c0); p.rect(6, 12, 5, 2, 0xd0a090); },
  pena_grou: (p) => { p.line(3, 13, 13, 3, C.papel3); p.line(4, 13, 13, 4, C.vinco); p.line(3, 13, 1, 15, C.madeira); },
  fragmento_carmim: (p) => { for (let y = 0; y < 6; y++) p.rect(8 - Math.floor(y / 2), 2 + y, Math.floor(y / 2) * 2 + 1, 1, C.carmim); for (let y = 0; y < 6; y++) p.rect(8 - (2 - Math.floor(y / 2)), 8 + y, (2 - Math.floor(y / 2)) * 2 + 1, 1, C.carmim2); p.set(7, 5, 0xffffff); },
  fragmento_verde: (p) => { for (let y = 0; y < 6; y++) p.rect(8 - Math.floor(y / 2), 2 + y, Math.floor(y / 2) * 2 + 1, 1, C.grama); for (let y = 0; y < 6; y++) p.rect(8 - (2 - Math.floor(y / 2)), 8 + y, (2 - Math.floor(y / 2)) * 2 + 1, 1, C.gramaE); p.set(7, 5, 0xffffff); },
  chave_santuario: (p) => { p.ring(5, 5, 3, C.ouro); p.line(7, 7, 13, 13, C.ouro); p.line(11, 13, 13, 11, C.ouro); p.set(10, 12, C.ouro); },
  chave_bambu: (p) => { p.ring(5, 5, 3, C.grama2); p.line(7, 7, 13, 13, C.grama2); p.line(11, 13, 13, 11, C.grama2); },
  carta_selada: (p) => { p.rect(2, 4, 12, 9, C.papel3); p.line(2, 4, 8, 9, C.vinco); p.line(14, 4, 8, 9, C.vinco); p.disc(8, 9, 2, C.carmim); },
  mapa_ilhas: (p) => { p.rect(2, 3, 12, 10, 0xf0dca8); p.rect(4, 5, 3, 3, C.grama); p.rect(9, 8, 3, 3, C.grama2); p.line(6, 8, 9, 9, C.carmim); },
  pincel_bambu: (p) => { p.line(3, 13, 11, 5, C.grama2); p.line(11, 5, 13, 3, C.tinta); p.set(10, 6, C.ouro); },
  pincel_ferro: (p) => { p.line(3, 13, 11, 5, C.pedra2); p.line(11, 5, 13, 3, C.tinta); p.set(10, 6, C.ouro); p.set(4, 12, C.pedra3); },
  amuleto_vento: (p) => { p.disc(8, 9, 4, 0xdcefff); p.ring(8, 9, 4, 0x5b9bd5); p.line(5, 9, 11, 7, 0x5b9bd5); p.rect(7, 2, 2, 3, C.madeira); },
  amuleto_folha: (p) => { p.ellipse(8, 9, 3, 5, C.grama); p.line(8, 4, 8, 14, C.gramaE); p.rect(7, 2, 2, 2, C.madeira); },
  coracao_papel: (p) => { p.disc(6, 6, 3, C.carmim3); p.disc(10, 6, 3, C.carmim3); for (let y = 0; y < 6; y++) p.rect(3 + y, 8 + y, 10 - y * 2, 1, C.carmim3); p.line(5, 5, 11, 11, C.papel3); },
  lanterna_bolso: (p) => { p.ellipse(8, 9, 4, 5, C.carmim); p.rect(6, 3, 4, 2, C.tinta); p.disc(8, 9, 2, 0xfff0b0); },
  semente_cor: (p) => { p.ellipse(8, 9, 3, 4, C.madeira3); p.set(8, 6, C.grama); p.set(9, 5, C.grama); },
  sino_vento: (p) => { p.rect(6, 4, 5, 6, C.ouro); p.rect(5, 9, 7, 1, C.ouro); p.line(8, 10, 8, 14, C.papel3); p.rect(7, 2, 3, 2, C.madeira); },
  pedra_lua: (p) => { p.disc(8, 9, 5, 0xdcd8f0); p.set(6, 7, 0xffffff); p.disc(10, 11, 1, 0xb0a8d0); },
  origami_sapo: (p) => { p.line(3, 12, 8, 5, C.grama); p.line(8, 5, 13, 12, C.grama); p.line(3, 12, 13, 12, C.gramaE); p.rect(6, 9, 5, 3, C.grama); p.set(7, 8, INK); },
  bilhete_barco: (p) => { p.rect(2, 5, 12, 7, C.papel3); p.rect(2, 5, 3, 7, C.carmim); p.line(7, 8, 12, 8, C.vinco); },
};
function bottle(p, c) { p.rect(5, 6, 6, 8, c); p.rect(6, 5, 4, 1, c); p.rect(7, 2, 2, 3, 0xdcefff); p.rect(6, 1, 4, 1, C.madeira); p.set(6, 8, 0xffffff); p.rect(5, 6, 6, 1, 0xffffff); }
{
  const cells = Object.entries(ITENS).map(([name, fn]) => { const p = new Pixels(16, 16); fn(p); p.outline(INK); return { name, img: p }; });
  sheet(OUT, 'itens', cells, 16, 16, 8);
}

// ------------------------------------------------------------------ interface (16×16) e controles (48×48)
{
  const mk = (fn, w = 16, h = 16) => { const p = new Pixels(w, h); fn(p); return p; };
  const heart = (fill) => mk((p) => {
    const sh = (c) => { p.disc(5, 6, 3, c); p.disc(10, 6, 3, c); for (let y = 0; y < 6; y++) p.rect(2 + y, 8 + y, 12 - y * 2, 1, c); };
    sh(0x5a4050);
    if (fill > 0) { const tmp = new Pixels(16, 16); const save = p.d.slice(); sh(C.carmim); if (fill < 1) for (let y = 0; y < 16; y++) for (let x = 8; x < 16; x++) if (p.get(x, y) === ((C.carmim << 8 | 255) >>> 0)) p.set(x, y, 0x5a4050); p.set(4, 5, 0xffffff); void tmp; void save; }
    p.outline(INK);
  });
  const cells = [
    { name: 'coracao_cheio', img: heart(1) }, { name: 'coracao_meio', img: heart(0.5) }, { name: 'coracao_vazio', img: heart(0) },
    { name: 'moeda', img: mk((p) => { p.disc(8, 8, 5, C.ouro); p.rect(8, 5, 1, 7, 0xc99a30); p.outline(INK); }) },
    { name: 'fragmento', img: mk((p) => { ITENS.fragmento_carmim(p); p.outline(INK); }) },
    { name: 'pausa', img: mk((p) => { p.rect(4, 3, 3, 10, 0xf4f6ff); p.rect(9, 3, 3, 10, 0xf4f6ff); p.outline(INK); }) },
    { name: 'seta', img: mk((p) => { for (let i = 0; i < 5; i++) p.rect(5 + i, 3 + i, 1, 10 - i * 2, 0xf4f6ff); p.outline(INK); }) },
    { name: 'vento', img: mk((p) => { p.line(2, 6, 11, 6, 0xdcefff); p.line(2, 10, 13, 10, 0xdcefff); p.line(11, 6, 12, 4, 0xdcefff); p.line(13, 10, 14, 12, 0xdcefff); p.outline(INK); }) },
    { name: 'pincel', img: mk((p) => { ITENS.pincel_bambu(p); p.outline(INK); }) },
    { name: 'mochila', img: mk((p) => { p.rect(3, 5, 10, 9, C.madeira3); p.rect(5, 3, 6, 3, C.madeira); p.rect(5, 9, 6, 2, C.madeira); p.outline(INK); }) },
    { name: 'balao', img: mk((p) => { p.rect(2, 3, 12, 8, 0xffffff); p.set(5, 11, 0xffffff); p.set(5, 12, 0xffffff); p.set(5, 7, INK); p.set(8, 7, INK); p.set(11, 7, INK); p.outline(INK); }) },
    { name: 'exclamacao', img: mk((p) => { p.rect(7, 2, 3, 8, C.ouro); p.rect(7, 12, 3, 2, C.ouro); p.outline(INK); }) },
    { name: 'cursor', img: mk((p) => { for (let i = 0; i < 4; i++) p.rect(4 + i, 4 + i, 1, 8 - i * 2, C.ouro); p.outline(INK); }) },
  ];
  sheet(OUT, 'ui', cells, 16, 16, 8);
  const ring = (r, fill, edge) => mk((p) => { p.disc(24, 24, r, fill); p.ring(24, 24, r, edge); p.ring(24, 24, r - 1, edge); }, 48, 48);
  const btn = (fill, iconFn) => mk((p) => { p.disc(24, 24, 15, fill); p.ring(24, 24, 15, INK); p.ring(24, 24, 16, INK); p.disc(24, 22, 13, fill); const ic = new Pixels(16, 16); iconFn(ic); ic.outline(INK); const big = new Pixels(32, 32); for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const v = ic.get(x >> 1, y >> 1); if (v & 255) big.d[y * 32 + x] = v; } p.stamp(big, 8, 7); }, 48, 48);
  const ctrl = [
    { name: 'base', img: ring(22, 0x2a2238, 0x9c7bd0) },
    { name: 'pino', img: mk((p) => { p.disc(24, 24, 10, 0xeadbbd); p.ring(24, 24, 10, INK); p.disc(22, 22, 4, 0xffffff); }, 48, 48) },
    { name: 'golpe', img: btn(C.carmim, (p) => ITENS.pincel_bambu(p)) },
    { name: 'esquiva', img: btn(0x5b9bd5, (p) => { p.line(2, 6, 11, 6, 0xffffff); p.line(2, 10, 13, 10, 0xffffff); p.line(11, 6, 12, 4, 0xffffff); }) },
    { name: 'item', img: btn(C.ouro, (p) => bottle(p, 0xf07a9a)) },
    { name: 'falar', img: btn(C.lilas, (p) => { p.rect(2, 3, 12, 8, 0xffffff); p.set(5, 11, 0xffffff); p.set(5, 7, INK); p.set(8, 7, INK); p.set(11, 7, INK); }) },
  ];
  sheet(OUT, 'controles', ctrl, 48, 48, 6);
}

// ------------------------------------------------------------------ retratos 48×48 (neutro, feliz)
{
  const portrait = (look, mood) => {
    const p = new Pixels(48, 48);
    p.rect(0, 0, 48, 48, 0xf6ecd8); for (let i = 0; i < 48; i += 6) p.line(0, i, 48, i, 0xeadbbd);
    // ombros
    p.ellipse(24, 46, 16, 9, look.coat); p.rect(8, 44, 32, 4, look.coat); if (look.scarf) p.rect(14, 37, 20, 3, look.scarf);
    if (look.robe) p.line(24, 38, 24, 48, look.coat2);
    // cabeça
    p.ellipse(24, 23, 13, 14, look.hair);
    p.ellipse(24, 26, 10, 10, look.skin ?? 0xf2c9a0);
    p.rect(12, 11, 25, 8, look.hair);
    for (let x = 14; x < 35; x += 4) p.rect(x, 18, 3, 2, look.hair);
    if (look.style === 'longo') { p.rect(10, 20, 4, 18, look.hair); p.rect(34, 20, 4, 18, look.hair); }
    if (look.style === 'coque') p.disc(24, 8, 5, look.hair);
    if (look.style === 'rabo') { p.rect(36, 16, 4, 14, look.hair); }
    if (look.ribbon) { p.disc(37, 13, 3, look.ribbon); p.disc(40, 16, 2, look.ribbon); }
    if (look.hat === 'chapeu') { p.rect(6, 10, 36, 3, look.hatC); p.rect(14, 3, 20, 8, look.hatC); }
    if (look.hat === 'capuz') { p.ellipse(24, 20, 15, 14, look.hatC); p.ellipse(24, 27, 10, 9, look.skin ?? 0xf2c9a0); }
    if (look.hat === 'dobra') { for (let i = 0; i < 12; i++) p.rect(24 - i * 1.6 | 0, 2 + i, (i * 3.2 | 0) + 1, 1, look.hatC); p.rect(8, 13, 32, 2, look.hatC); }
    // olhos e boca
    const ey = 26;
    if (mood === 'feliz') { p.line(17, ey, 19, ey - 2, INK); p.line(19, ey - 2, 21, ey, INK); p.line(27, ey, 29, ey - 2, INK); p.line(29, ey - 2, 31, ey, INK); }
    else { p.rect(18, ey - 2, 3, 4, INK); p.rect(28, ey - 2, 3, 4, INK); p.set(19, ey - 2, 0xffffff); p.set(29, ey - 2, 0xffffff); }
    if (look.glasses) { p.ring(19, ey, 4, INK); p.ring(29, ey, 4, INK); p.line(23, ey, 25, ey, INK); }
    if (look.blush || mood === 'feliz') { p.rect(14, 30, 3, 1, 0xf0a0a0); p.rect(32, 30, 3, 1, 0xf0a0a0); }
    if (mood === 'feliz') { p.rect(21, 32, 7, 2, INK); p.rect(22, 33, 5, 1, C.carmim3); } else p.rect(22, 33, 4, 1, INK);
    if (look.beard) { p.ellipse(24, 37, 8, 5, look.beard); p.rect(22, 33, 4, 1, INK); }
    p.frame(0, 0, 48, 48, INK);
    return p;
  };
  const cast = [{ id: 'sumire', look: SUMIRE }, ...NPCS];
  const cells = [];
  for (const c of cast) for (const mood of ['neutro', 'feliz']) cells.push({ name: `${c.id}_${mood}`, img: portrait(c.look, mood) });
  sheet(OUT, 'retratos', cells, 48, 48, 2);
  writeJson(join(OUT, 'elenco.json'), cast.map((c) => ({ id: c.id, nome: c.nome ?? 'Sumirê' })));
}
console.log('arte temporária gerada em', OUT);
