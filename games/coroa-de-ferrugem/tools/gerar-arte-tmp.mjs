// Arte TEMPORÁRIA de Coroa de Ferrugem, gerada por código (CC0, original do projeto).
//   node games/coroa-de-ferrugem/tools/gerar-arte-tmp.mjs
// Saída: assets/tmp/*.png + assets/tmp/manifest.json (nome lógico -> arquivo, quadros e animações).
// O jogo carrega cada imagem pelo nome: se existir assets/<nome>.png (arte final), ela
// substitui a temporária sem mudar código; para outros nomes/caminhos, basta assets/manifest.json.
import { Px, rng } from './png.mjs';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'tmp');
const P = {
  ink: '#1b1424', ink2: '#2a2033',
  stone0: '#2c2438', stone1: '#3e3450', stone2: '#544867', stone3: '#6e6185', stone4: '#8b7fa0',
  brick0: '#4a2430', brick1: '#6e3438', brick2: '#8f4a3e', brick3: '#ad6248',
  wood0: '#4a2c1e', wood1: '#6b4226', wood2: '#8f5a32', wood3: '#b5773e',
  gold0: '#a8621c', gold1: '#e09a2a', gold2: '#ffd06b', gold3: '#fff2b0',
  red0: '#5e1626', red1: '#952636', red2: '#c93a42', red3: '#ef6a5a',
  blue0: '#1f2850', blue1: '#33407a', blue2: '#4d62a8',
  skin0: '#b0684e', skin1: '#e09a76', skin2: '#f6c39c',
  beard0: '#8c8aa0', beard1: '#c9c6d6', beard2: '#f0eef6',
  iron0: '#3b3f52', iron1: '#5d6378', iron2: '#8a92a8', iron3: '#c3cadb',
  rust0: '#6a2e1c', rust1: '#a04a24', rust2: '#d0702e',
  pig0: '#9c4d5a', pig1: '#d07a80', pig2: '#f0a8a0', pig3: '#ffd3c8',
  green0: '#2e4a3a', green1: '#4f7a4a',
  fire0: '#7a1f1f', fire1: '#e0452a', fire2: '#ff9a2e', fire3: '#ffe07a', fire4: '#fffbe0',
  smoke0: '#3a3344', smoke1: '#5e566a', smoke2: '#857d90',
  white: '#ffffff', black: '#000000',
};
const sheets = {};
const R = (s) => rng(s);

/** monta uma folha horizontal a partir de funções de desenho por quadro */
function sheet(name, w, h, frames, anims, extra = {}) {
  const img = new Px(w * frames.length, h);
  frames.forEach((draw, i) => {
    const f = new Px(w, h);
    draw(f);
    if (!extra.noOutline) f.outline(P.ink);
    img.blit(f, 0, 0, w, h, i * w, 0);
  });
  img.save(join(OUT, name + '.png'));
  sheets[name] = { image: name, w, h, ox: extra.ox ?? w / 2, oy: extra.oy ?? h - 1, anims };
}
const A = (frames, fps = 8, loop = true) => ({ frames, fps, loop });
const range = (a, n) => Array.from({ length: n }, (_, i) => a + i);

/* ================================================================ REI */
function king(f, o = {}) {
  const { bob = 0, legA = 0, legB = 0, arm = 'hold', cape = 0, squash = 0, hurt = false, carry = false, climb = -1, dead = 0 } = o;
  const X = 16, base = 30;
  const y0 = base - 22 + bob + squash;
  const col = (c) => (hurt ? P.white : c);
  if (dead) {
    // caído de costas
    f.rect(6, 25, 20, 5, col(P.blue1)); f.rect(6, 25, 20, 1, col(P.blue2));
    f.rect(3, 23, 7, 7, col(P.skin1)); f.rect(3, 27, 7, 3, col(P.beard1));
    f.rect(24, 26, 5, 3, col(P.ink2));
    f.rect(10, 29, 14, 2, col(P.red1));
    if (dead > 1) { f.set(1 + dead, 21, P.gold2); f.set(2 + dead, 20, P.gold1); f.rect(dead, 22, 4, 2, P.gold1); }
    return;
  }
  if (climb >= 0) {
    // de costas, subindo
    const s = climb % 2 ? 1 : -1;
    f.rect(X - 5, y0 + 9, 10, 10, col(P.red1)); f.rect(X - 5, y0 + 9, 10, 1, col(P.red2));
    f.rect(X - 4, y0 + 19 - s, 3, 4, col(P.ink2)); f.rect(X + 1, y0 + 19 + s, 3, 4, col(P.ink2));
    f.oval(X, y0 + 5, 4, 4, col(P.beard1));
    f.rect(X - 4, y0 + 1, 9, 3, col(P.gold1)); f.set(X - 4, y0, P.gold2); f.set(X, y0 - 1, P.gold2); f.set(X + 4, y0, P.gold2);
    f.rect(X - 7, y0 + 7 + s * 2, 3, 3, col(P.skin1)); f.rect(X + 4, y0 + 7 - s * 2, 3, 3, col(P.skin1));
    return;
  }
  // capa (atrás)
  for (let i = 0; i < 12; i++) f.rect(X - 6 - Math.floor((i * cape) / 12), y0 + 8 + i, 4, 1, col(i < 2 ? P.red2 : P.red1));
  // pernas
  const leg = (dx, lift, c) => { f.rect(X + dx, y0 + 17 - lift, 3, 4, col(c)); f.rect(X + dx - (dx < 0 ? 0 : 0), y0 + 20 - lift, 4, 2, col(P.ink2)); };
  leg(-4 + legB, Math.max(0, -legA), P.blue0);
  leg(1 + legA, Math.max(0, legA), P.blue0);
  // túnica
  f.rect(X - 4, y0 + 8, 9, 10 - squash, col(P.blue1));
  f.rect(X - 4, y0 + 8, 9, 1, col(P.blue2));
  f.rect(X - 4, y0 + 14 - squash, 9, 2, col(P.gold1));
  f.set(X, y0 + 14 - squash, P.gold3);
  // cabeça
  f.oval(X + 1, y0 + 4, 4, 4, col(P.skin1));
  f.rect(X - 2, y0 + 1, 3, 3, col(P.beard1)); // cabelo atrás
  f.rect(X, y0 + 6, 6, 4, col(P.beard1)); f.rect(X + 1, y0 + 9, 4, 2, col(P.beard2)); // barba
  f.set(X + 3, y0 + 3, P.ink); f.set(X + 5, y0 + 5, col(P.skin2)); f.set(X + 6, y0 + 5, col(P.skin0));
  // coroa
  f.rect(X - 3, y0 - 1, 8, 2, col(P.gold1));
  f.set(X - 3, y0 - 2, col(P.gold2)); f.set(X + 1, y0 - 3, col(P.gold2)); f.set(X + 1, y0 - 2, col(P.gold2)); f.set(X + 4, y0 - 2, col(P.gold2));
  f.set(X + 1, y0 - 1, col(P.red3));
  // braço + martelo
  const hand = { hold: [X + 4, y0 + 12], up: [X + 2, y0 + 1], back: [X - 3, y0 + 4], swing: [X + 7, y0 + 9], down: [X + 6, y0 + 14], carry: [X + 1, y0 - 1], throw: [X + 6, y0 + 4], none: [X + 4, y0 + 12] }[carry ? 'carry' : arm];
  f.line(X + 1, y0 + 9, hand[0], hand[1], col(P.blue2));
  f.rect(hand[0] - 1, hand[1] - 1, 2, 2, col(P.skin1));
  if (carry) { f.line(X - 1, y0 + 9, X - 2, y0 - 1, col(P.blue2)); f.rect(X - 3, y0 - 2, 2, 2, col(P.skin1)); return; }
  if (arm === 'throw' || arm === 'none') return;
  const ang = { hold: 1.2, up: -1.9, back: -2.5, swing: 0.0, down: 0.9 }[arm];
  const len = 8, hx = hand[0] + Math.cos(ang) * len, hy = hand[1] + Math.sin(ang) * len;
  f.line(hand[0], hand[1], hx, hy, col(P.wood2));
  // cabeça do martelo, perpendicular ao cabo
  const px = -Math.sin(ang), py = Math.cos(ang);
  for (let t = -3; t <= 3; t++) for (let k = -1; k <= 1; k++) f.set(hx + px * t + Math.cos(ang) * k, hy + py * t + Math.sin(ang) * k, col(t === -3 || t === 3 ? P.iron1 : P.iron2));
  f.set(hx + px * -2, hy + py * -2, col(P.iron3));
}
{
  const fr = [], an = {};
  const add = (name, list, fps, loop = true) => { an[name] = A(range(fr.length, list.length), fps, loop); fr.push(...list); };
  add('idle', [0, 0, 1, 1].map((b) => (f) => king(f, { bob: b, cape: 1 })), 4);
  add('run', [[2, -2, 0], [1, 0, 1], [0, 2, 0], [-2, 2, 1], [-1, 0, 0], [0, -2, 1]].map(([a, b, bob]) => (f) => king(f, { legA: a, legB: b, bob, cape: 4 })), 12);
  add('jump', [(f) => king(f, { legA: 2, legB: -1, cape: 2, arm: 'hold' })], 1);
  add('fall', [(f) => king(f, { legA: -1, legB: 1, cape: -2, arm: 'up' })], 1);
  add('land', [(f) => king(f, { squash: 2, cape: 1 })], 1);
  add('attack', [(f) => king(f, { arm: 'back', cape: 1 }), (f) => king(f, { arm: 'up', cape: 2 }), (f) => king(f, { arm: 'swing', cape: 3, legA: 2 }), (f) => king(f, { arm: 'down', cape: 2, legA: 2 })], 20, false);
  add('hurt', [(f) => king(f, { hurt: true, arm: 'up', cape: -2 }), (f) => king(f, { arm: 'up', cape: -2 })], 12);
  add('dead', [1, 2, 3, 4].map((d) => (f) => king(f, { dead: d })), 6, false);
  add('carry_idle', [0, 1].map((b) => (f) => king(f, { bob: b, carry: true, cape: 1 })), 4);
  add('carry_run', [[2, -2, 0], [1, 0, 1], [0, 2, 0], [-2, 2, 1], [-1, 0, 0], [0, -2, 1]].map(([a, b, bob]) => (f) => king(f, { legA: a, legB: b, bob, carry: true, cape: 4 })), 12);
  add('throw', [(f) => king(f, { arm: 'throw', cape: 2 }), (f) => king(f, { arm: 'none', cape: 3, legA: 2 })], 12, false);
  add('climb', [0, 1, 2, 3].map((c) => (f) => king(f, { climb: c })), 8);
  sheet('rei', 32, 32, fr, an, { ox: 16, oy: 30 });
}

/* =============================================================== PORCOS */
function pig(f, o = {}) {
  const { bob = 0, step = 0, arm = 'rest', hurt = false, dead = 0, bomber = false, alert = false } = o;
  const X = 15, base = 30;
  const col = (c) => (hurt ? P.white : c);
  if (dead) {
    f.oval(X, base - 3, 8, 3 - Math.min(2, dead - 1), col(P.pig1));
    f.rect(X + 5, base - 5, 4, 3, col(P.pig2));
    f.set(X + 2, base - 5, P.ink); f.set(X + 3, base - 4, P.ink); f.set(X + 3, base - 6, P.ink); f.set(X + 2, base - 3, P.ink);
    if (!bomber) f.rect(X - 6, base - 6, 6, 2, P.iron1);
    return;
  }
  const y = base - 14 + bob;
  // pernas
  f.rect(X - 5 + step, base - 3, 3, 3, col(P.pig0)); f.rect(X + 2 - step, base - 3, 3, 3, col(P.pig0));
  // corpo
  f.oval(X, y + 6, 7, 6, col(P.pig1));
  f.oval(X - 1, y + 8, 5, 3, col(P.pig2));
  // focinho e rosto (olhando para a direita)
  f.oval(X + 7, y + 6, 2, 2, col(P.pig2)); f.set(X + 7, y + 6, P.pig0); f.set(X + 8, y + 6, P.pig0);
  f.set(X + 4, y + 3, P.ink); f.set(X + 4, y + 2, alert ? P.red2 : P.ink);
  // orelha
  f.set(X - 2, y - 1, col(P.pig1)); f.set(X - 1, y - 1, col(P.pig1)); f.set(X - 2, y - 2, col(P.pig0));
  if (bomber) {
    f.rect(X - 5, y, 10, 2, col(P.red1)); f.set(X - 6, y + 2, col(P.red1)); f.set(X - 7, y + 3, col(P.red2));
  } else {
    // elmo de ferro
    f.rect(X - 5, y - 1, 10, 3, col(P.iron1)); f.rect(X - 5, y - 1, 10, 1, col(P.iron2)); f.set(X, y - 2, col(P.iron2));
  }
  // braço + arma
  if (bomber) {
    if (arm === 'rest') { f.oval(X + 5, y + 9, 3, 3, P.iron0); f.set(X + 6, y + 7, P.iron2); }
    if (arm === 'up') { f.oval(X - 2, y - 5, 3, 3, P.iron0); f.line(X - 1, y - 8, X + 1, y - 10, P.wood3); }
    if (arm === 'throw') f.rect(X + 5, y + 2, 3, 2, col(P.pig1));
    return;
  }
  if (arm === 'rest') { f.line(X + 4, y + 9, X + 8, y + 4, col(P.wood1)); f.rect(X + 7, y + 1, 3, 4, col(P.wood2)); }
  if (arm === 'up') { f.line(X + 2, y + 6, X - 1, y - 3, col(P.wood1)); f.rect(X - 3, y - 6, 4, 4, col(P.wood2)); }
  if (arm === 'hit') { f.line(X + 4, y + 7, X + 12, y + 8, col(P.wood1)); f.rect(X + 11, y + 6, 4, 4, col(P.wood2)); }
}
{
  const mk = (bomber) => {
    const fr = [], an = {};
    const add = (name, list, fps, loop = true) => { an[name] = A(range(fr.length, list.length), fps, loop); fr.push(...list); };
    add('idle', [0, 1].map((b) => (f) => pig(f, { bob: b, bomber })), 3);
    add('walk', [0, 1, 0, -1].map((s, i) => (f) => pig(f, { step: s, bob: i % 2, bomber })), 8);
    add('alert', [(f) => pig(f, { alert: true, bob: -2, bomber })], 1);
    add('attack', bomber ? [(f) => pig(f, { arm: 'up', bomber }), (f) => pig(f, { arm: 'up', bomber, bob: 1 }), (f) => pig(f, { arm: 'throw', bomber })] : [(f) => pig(f, { arm: 'up' }), (f) => pig(f, { arm: 'hit', step: 1 }), (f) => pig(f, { arm: 'hit', step: 1 })], 8, false);
    add('hurt', [(f) => pig(f, { hurt: true, bomber, arm: 'none' }), (f) => pig(f, { bomber, arm: 'none' })], 12);
    add('dead', [1, 2, 3].map((d) => (f) => pig(f, { dead: d, bomber })), 8, false);
    sheet(bomber ? 'porco_bomba' : 'porco', 32, 32, fr, an, { ox: 15, oy: 30 });
  };
  mk(false); mk(true);
}

/* ================================================================ CANHÃO */
function cannon(f, o = {}) {
  const { recoil = 0, flash = 0, hurt = false, broken = false } = o;
  const col = (c) => (hurt ? P.white : c);
  f.rect(7, 22, 18, 5, col(P.wood1)); f.rect(7, 22, 18, 1, col(P.wood2));
  f.oval(10, 27, 3, 3, col(P.wood0)); f.oval(22, 27, 3, 3, col(P.wood0)); f.set(10, 27, P.iron2); f.set(22, 27, P.iron2);
  if (broken) { f.rect(9, 17, 8, 5, col(P.iron0)); f.rect(18, 19, 6, 3, col(P.iron1)); return; }
  const bx = 8 - recoil;
  f.rect(bx, 14, 18, 8, col(P.iron1)); f.rect(bx, 14, 18, 2, col(P.iron2)); f.rect(bx + 2, 15, 6, 1, col(P.iron3));
  f.rect(bx + 17, 13, 3, 10, col(P.iron2)); f.rect(bx - 2, 15, 3, 6, col(P.iron0));
  f.rect(bx + 5, 14, 2, 8, col(P.rust1)); f.rect(bx + 12, 14, 2, 8, col(P.rust1));
  if (flash) { f.oval(bx + 23, 18, 3 + flash, 3 + flash, P.fire2); f.oval(bx + 23, 18, 1 + flash, 2, P.fire3); }
}
sheet('canhao', 32, 32, [(f) => cannon(f), (f) => cannon(f, { recoil: 3, flash: 2 }), (f) => cannon(f, { recoil: 2, flash: 1 }), (f) => cannon(f, { recoil: 1 }), (f) => cannon(f, { hurt: true }), (f) => cannon(f, { broken: true })],
  { idle: A([0], 1), fire: A([1, 2, 3, 0], 14, false), hurt: A([4, 0], 12), dead: A([5], 1, false) }, { ox: 16, oy: 30 });

/* ================================================================= CORVO DE LATA */
function crow(f, o = {}) {
  const { wing = 0, hurt = false, dead = false } = o;
  const col = (c) => (hurt ? P.white : c);
  const X = 12, Y = 12;
  f.oval(X, Y, 6, 4, col(P.iron1)); f.oval(X - 1, Y - 1, 4, 2, col(P.iron2));
  f.oval(X + 5, Y - 3, 3, 3, col(P.iron1)); f.set(X + 6, Y - 4, dead ? P.ink : P.red3);
  f.rect(X + 8, Y - 3, 3, 2, col(P.gold1)); f.set(X + 10, Y - 2, col(P.gold0));
  f.rect(X - 9, Y - 1, 4, 2, col(P.iron0)); f.set(X - 10, Y - 2, col(P.iron0));
  f.set(X - 2, Y + 1, P.rust2); f.set(X + 1, Y + 2, P.rust2);
  const wy = [-7, -3, 1, -3][wing];
  f.line(X - 3, Y - 1, X + 1, Y + wy, col(P.iron2)); f.line(X - 2, Y - 1, X + 3, Y + wy, col(P.iron2)); f.line(X - 4, Y, X - 1, Y + wy + 1, col(P.iron1));
  f.rect(X - 1, Y + 4, 1, 2, col(P.gold0)); f.rect(X + 2, Y + 4, 1, 2, col(P.gold0));
}
sheet('corvo', 24, 24, [0, 1, 2, 3].map((w) => (f) => crow(f, { wing: w })).concat([(f) => crow(f, { hurt: true, wing: 1 }), (f) => crow(f, { dead: true, wing: 2 })]),
  { fly: A([0, 1, 2, 3], 12), hurt: A([4, 1], 12), dead: A([5], 1, false) }, { ox: 12, oy: 12 });

/* ================================================================ BOMBA, BALA, EXPLOSÃO */
function bomb(f, o = {}) {
  const { spark = 0, blink = false } = o;
  f.oval(8, 10, 5, 5, blink ? P.red2 : P.iron0);
  f.oval(7, 9, 3, 3, blink ? P.red3 : P.iron1); f.set(6, 7, P.iron3); f.set(7, 7, P.iron2);
  f.rect(8, 3, 2, 3, P.iron2);
  f.line(9, 3, 11, 1, P.wood3);
  if (spark) { f.set(12, 0, P.fire3); f.set(11 + (spark % 2), 1, P.fire2); f.set(13, 1 - (spark % 2), P.fire4); }
}
sheet('bomba', 16, 16, [(f) => bomb(f), (f) => bomb(f, { spark: 1 }), (f) => bomb(f, { spark: 2 }), (f) => bomb(f, { spark: 1, blink: true }), (f) => bomb(f, { spark: 2, blink: true })],
  { idle: A([0], 1), lit: A([1, 2], 10), fast: A([1, 3, 2, 4], 16) }, { ox: 8, oy: 10 });
sheet('bala', 12, 12, [(f) => { f.oval(6, 6, 4, 4, P.iron0); f.oval(5, 5, 2, 2, P.iron1); f.set(4, 4, P.iron3); }, (f) => { f.oval(6, 6, 4, 4, P.rust1); f.oval(5, 5, 2, 2, P.rust2); f.set(4, 4, P.fire3); }],
  { idle: A([0], 1), reflected: A([1], 1) }, { ox: 6, oy: 6 });
{
  const fr = [];
  const r = R(7);
  for (let i = 0; i < 7; i++) fr.push((f) => {
    const t = i / 6;
    const rad = 6 + t * 16;
    if (i < 5) {
      f.oval(24, 24, rad, rad, i < 2 ? P.fire3 : P.fire1);
      f.oval(24, 24, rad * 0.75, rad * 0.75, i < 2 ? P.fire4 : P.fire2);
      f.oval(24, 24, rad * 0.4, rad * 0.4, i < 3 ? P.fire4 : P.fire3);
    }
    if (i >= 2) for (let k = 0; k < 10; k++) {
      const a = r() * Math.PI * 2, d = rad * (0.6 + r() * 0.5);
      f.oval(24 + Math.cos(a) * d, 24 + Math.sin(a) * d, 2 + (i - 2), 2 + (i - 2), i > 4 ? P.smoke1 : P.smoke0);
    }
  });
  sheet('explosao', 48, 48, fr, { boom: A(range(0, 7), 18, false) }, { ox: 24, oy: 24, noOutline: true });
}

/* ================================================================ ITENS */
{
  const coin = (w) => (f) => { f.oval(8, 8, w, 5, P.gold1); if (w > 1) f.oval(8 - 1, 7, Math.max(1, w - 2), 3, P.gold2); f.vline(8, 5, 6, w > 2 ? P.gold0 : P.gold2); };
  const heart = (s) => (f) => { f.oval(5 + (s ? 0 : 1), 7, 3 + s, 3 + s, P.red2); f.oval(11 - (s ? 0 : 1), 7, 3 + s, 3 + s, P.red2); for (let y = 0; y < 6 + s; y++) f.hline(3 + y - s + (s ? 0 : 1), 8 + y, 11 - 2 * y + 2 * s - (s ? 0 : 2), P.red2); f.set(5, 5, P.red3); f.set(6, 5, P.white); };
  const key = (f) => { f.oval(5, 7, 3, 3, P.gold1); f.set(5, 7, P.ink); f.rect(8, 7, 7, 2, P.gold1); f.rect(12, 9, 2, 3, P.gold1); f.rect(9, 9, 1, 2, P.gold1); f.set(4, 5, P.gold3); };
  sheet('itens', 16, 16, [coin(5), coin(4), coin(2), coin(1), coin(2), coin(4), heart(0), heart(1), key],
    { moeda: A([0, 1, 2, 3, 4, 5], 10), coracao: A([6, 7], 3), chave: A([8], 1) }, { ox: 8, oy: 8 });
}
{
  const flag = (up, wave) => (f) => {
    f.rect(3, 4, 2, 27, P.iron2); f.rect(3, 4, 1, 27, P.iron3); f.rect(1, 30, 6, 2, P.stone2); f.oval(4, 3, 2, 2, P.gold1);
    if (!up) { f.rect(5, 22, 6, 7, P.smoke2); return; }
    for (let x = 0; x < 10; x++) { const dy = Math.round(Math.sin((x + wave * 2) * 0.8)); f.vline(5 + x, 5 + dy, 7, x < 2 ? P.red1 : P.red2); f.set(5 + x, 8 + dy, P.gold2); }
  };
  sheet('bandeira', 16, 32, [flag(false, 0), flag(true, 0), flag(true, 1), flag(true, 2), flag(true, 3)], { baixa: A([0], 1), alta: A([1, 2, 3, 4], 8) }, { ox: 4, oy: 31 });
}
{
  const door = (kind) => (f) => {
    f.rect(2, 4, 28, 44, P.stone2); f.oval(16, 12, 13, 10, P.stone2);
    f.rect(5, 12, 22, 36, P.ink); f.oval(16, 13, 11, 8, P.ink);
    if (kind === 'open') { f.rect(6, 14, 20, 34, '#120c18'); f.oval(16, 14, 10, 7, '#120c18'); return; }
    const wood = kind === 'exit' ? [P.gold0, P.gold1, P.gold2] : [P.wood0, P.wood1, P.wood2];
    f.rect(6, 14, 20, 34, wood[1]); f.oval(16, 14, 10, 7, wood[1]);
    for (let x = 6; x < 26; x += 5) f.vline(x, 9, 39, wood[0]);
    f.hline(6, 20, 20, P.iron1); f.hline(6, 38, 20, P.iron1);
    f.set(22, 30, P.iron3); f.set(22, 31, P.iron2);
    if (kind === 'locked') { f.rect(13, 27, 7, 6, P.gold1); f.rect(14, 24, 5, 3, P.iron2); f.set(16, 29, P.ink); f.set(16, 30, P.ink); }
    if (kind === 'exit') { f.rect(13, 22, 7, 2, P.gold3); f.set(13, 21, P.gold3); f.set(16, 20, P.gold3); f.set(19, 21, P.gold3); }
  };
  sheet('porta', 32, 48, [door('closed'), door('open'), door('locked'), door('exit')], { fechada: A([0], 1), aberta: A([1], 1), trancada: A([2], 1), saida: A([3], 1) }, { ox: 16, oy: 47 });
}
// placa (diálogo) e alavanca
{
  const sign = (f) => { f.rect(7, 8, 2, 8, P.wood1); f.rect(1, 2, 14, 8, P.wood2); f.rect(1, 2, 14, 1, P.wood3); f.hline(3, 5, 9, P.wood0); f.hline(3, 7, 7, P.wood0); };
  const lever = (on) => (f) => { f.rect(3, 12, 10, 4, P.stone3); f.line(8, 12, on ? 12 : 4, 4, P.iron2); f.oval(on ? 12 : 4, 4, 2, 2, on ? P.gold2 : P.red2); };
  sheet('objetos', 16, 16, [sign, lever(false), lever(true)], { placa: A([0], 1), alavanca_off: A([1], 1), alavanca_on: A([2], 1) }, { ox: 8, oy: 15 });
}

/* ================================================================ JAVALI, CHEFE, SERVO */
function boar(f, o = {}) {
  const { step = 0, hurt = false, dead = 0, charge = false, dizzy = false } = o;
  const col = (c) => (hurt ? P.white : c);
  const X = 16, B = 30;
  if (dead) { f.oval(X, B - 3, 11, 3, col(P.iron1)); f.oval(X + 8, B - 4, 3, 2, col(P.rust1)); return; }
  const y = B - 13 + (charge ? 1 : 0);
  f.rect(X - 8 + step, B - 3, 3, 3, col(P.ink2)); f.rect(X + 4 - step, B - 3, 3, 3, col(P.ink2));
  f.oval(X - 1, y + 5, 10, 6, col(P.rust1)); f.oval(X - 2, y + 3, 8, 3, col(P.rust2));
  f.rect(X - 9, y + 1, 13, 3, col(P.iron1)); f.rect(X - 9, y + 1, 13, 1, col(P.iron2));
  f.oval(X + 9, y + 6, 4, 4, col(P.iron2)); f.rect(X + 12, y + 7, 3, 3, col(P.iron1));
  f.set(X + 14, y + 10, P.gold3); f.set(X + 14, y + 9, P.gold3); f.set(X + 10, y + 4, dizzy ? P.gold2 : P.red3);
  if (dizzy) { f.set(X + 6, y - 4, P.gold3); f.set(X + 9, y - 6, P.gold3); f.set(X + 12, y - 4, P.gold3); }
}
{
  const fr = [], an = {};
  const add = (name, list, fps, loop = true) => { an[name] = A(range(fr.length, list.length), fps, loop); fr.push(...list); };
  add('idle', [(f) => boar(f)], 1);
  add('walk', [0, 1, 0, -1].map((s) => (f) => boar(f, { step: s })), 8);
  add('alert', [(f) => boar(f, { step: 1 }), (f) => boar(f, { step: -1 })], 10);
  add('attack', [0, 2, 0, -2].map((s) => (f) => boar(f, { step: s, charge: true })), 14);
  add('hurt', [(f) => boar(f, { hurt: true, dizzy: true }), (f) => boar(f, { dizzy: true })], 8);
  add('dead', [1, 2].map((d) => (f) => boar(f, { dead: d })), 6, false);
  sheet('javali', 32, 32, fr, an, { ox: 16, oy: 30 });
}
function regent(f, o = {}) {
  const { bob = 0, hurt = false, arms = 0, glow = 0 } = o;
  const col = (c) => (hurt ? P.white : c);
  const X = 24, B = 46, y = 10 + bob;
  f.rect(X - 10, B - 6, 7, 6, col(P.ink2)); f.rect(X + 3, B - 6, 7, 6, col(P.ink2));
  f.oval(X, y + 20, 15, 14, col(P.iron0)); f.oval(X, y + 18, 13, 11, col(P.iron1));
  f.oval(X, y + 22, 6, 6, col(P.fire1)); f.oval(X, y + 22, 4 + glow, 4 + glow, col(P.fire2)); f.oval(X, y + 22, 2, 2, col(P.fire3));
  f.rect(X - 19, y + 14 - arms, 6, 12, col(P.rust1)); f.rect(X + 13, y + 14 - arms, 6, 12, col(P.rust1));
  f.rect(X - 8, y + 7, 16, 3, col(P.ink)); f.rect(X + 2, y + 8, 4, 1, P.red3);
  f.rect(X - 7, y + 2, 14, 4, col(P.gold1)); f.set(X - 7, y + 1, P.gold2); f.set(X, y, P.gold2); f.set(X + 6, y + 1, P.gold2); f.set(X, y + 3, P.red3);
}
{
  const fr = [], an = {};
  const add = (name, list, fps, loop = true) => { an[name] = A(range(fr.length, list.length), fps, loop); fr.push(...list); };
  add('idle', [0, 1].map((b) => (f) => regent(f, { bob: b })), 3);
  add('walk', [0, 1, 0, 1].map((b, i) => (f) => regent(f, { bob: b, glow: i % 2 })), 6);
  add('alert', [0, 1].map((g) => (f) => regent(f, { arms: 3, glow: g + 1 })), 10);
  add('attack', [0, 1].map((g) => (f) => regent(f, { arms: 6, glow: 2 - g })), 12);
  add('hurt', [(f) => regent(f, { hurt: true }), (f) => regent(f, { bob: 1 })], 10);
  add('dead', [(f) => regent(f, { bob: 2 })], 1, false);
  sheet('chefe', 48, 48, fr, an, { ox: 24, oy: 46 });
}
function servant(f, o = {}) {
  const { talk = false, bob = 0 } = o;
  const X = 16, B = 30, y = B - 20 + bob;
  f.rect(X - 4, y + 8, 9, 10, '#7a6a52'); f.rect(X - 4, y + 13, 9, 1, P.wood0);
  f.rect(X - 3, B - 3, 3, 3, P.ink2); f.rect(X + 1, B - 3, 3, 3, P.ink2);
  f.oval(X + 1, y + 4, 4, 4, P.skin1); f.rect(X - 3, y - 1, 9, 3, P.white); f.rect(X - 1, y - 3, 5, 2, P.white);
  f.set(X + 3, y + 3, P.ink); if (talk) f.rect(X + 3, y + 6, 2, 1, P.ink); else f.set(X + 3, y + 6, P.skin0);
}
sheet('servo', 32, 32, [(f) => servant(f), (f) => servant(f, { bob: 1 }), (f) => servant(f, { talk: true }), (f) => servant(f)], { idle: A([0, 1], 2), talk: A([2, 3, 2, 3], 8, false) }, { ox: 16, oy: 30 });
{
  const gem = (s) => (f) => { f.oval(8, 8, 5, 5, '#2a8fd0'); f.oval(7, 7, 3, 3, '#6fd0ff'); f.set(6, 5, P.white); if (s) { f.set(13, 3, P.white); f.set(12, 2, '#cff4ff'); } };
  sheet('joia', 16, 16, [gem(0), gem(1)], { idle: A([0, 0, 0, 1], 6) }, { ox: 8, oy: 8 });
  const big = (s) => (f) => { f.oval(5, 7, 4 + s, 4 + s, P.red2); f.oval(11, 7, 4 + s, 4 + s, P.red2); for (let y = 0; y < 7; y++) f.hline(2 + y, 9 + y, 13 - 2 * y, P.red2); f.rect(7, 6, 2, 6, P.gold2); f.rect(5, 8, 6, 2, P.gold2); };
  sheet('vida', 16, 16, [big(0), big(1)], { idle: A([0, 1], 3) }, { ox: 8, oy: 8 });
  const crown = (s) => (f) => { f.rect(2, 7, 12, 5, P.gold1); f.rect(2, 11, 12, 1, P.gold0); f.set(2, 6, P.gold2); f.set(2, 5, P.gold2); f.set(7, 4, P.gold2); f.set(8, 4, P.gold2); f.set(7, 5, P.gold2); f.set(8, 5, P.gold2); f.set(13, 6, P.gold2); f.set(13, 5, P.gold2); f.set(8, 9, P.red3); f.set(4, 9, '#6fd0ff'); f.set(11, 9, '#6fd0ff'); if (s) f.set(3, 8, P.white); };
  sheet('coroa', 16, 16, [crown(0), crown(1)], { idle: A([0, 1], 4) }, { ox: 8, oy: 8 });
}

/* ================================================================ TILES (16x16, 8 colunas) */
{
  const cols = 8, rows = 4, T = 16;
  const img = new Px(cols * T, rows * T);
  const tile = (i, draw) => { const t = new Px(T, T); draw(t, R(100 + i)); img.blit(t, 0, 0, T, T, (i % cols) * T, Math.floor(i / cols) * T); };
  const stone = (t, r, top = false, moss = false) => {
    t.rect(0, 0, 16, 16, P.stone2);
    for (const [x, y, w, h] of [[0, 0, 9, 6], [9, 0, 7, 6], [0, 6, 5, 5], [5, 6, 11, 5], [0, 11, 10, 5], [10, 11, 6, 5]]) {
      t.rect(x, y, w, h, r() < 0.5 ? P.stone2 : P.stone3);
      t.hline(x, y, w, P.stone4); t.vline(x, y, h, P.stone3);
      t.hline(x, y + h - 1, w, P.stone1); t.vline(x + w - 1, y, h, P.stone1);
    }
    for (let k = 0; k < 6; k++) t.set(Math.floor(r() * 16), Math.floor(r() * 16), P.stone1);
    if (top) { t.hline(0, 0, 16, P.stone4); t.hline(0, 1, 16, P.stone3); }
    if (moss) { for (let x = 0; x < 16; x++) if (r() < 0.6) t.vline(x, 0, 1 + Math.floor(r() * 3), r() < 0.5 ? P.rust1 : P.rust2); }
  };
  const brick = (t, r) => {
    t.rect(0, 0, 16, 16, P.brick0);
    for (let row = 0; row < 4; row++) for (let k = -1; k < 2; k++) {
      const x = k * 8 + (row % 2) * 4, y = row * 4;
      t.rect(x + 1, y + 1, 7, 3, r() < 0.5 ? P.brick1 : P.brick2); t.hline(x + 1, y + 1, 7, P.brick3);
    }
  };
  const bgwall = (t, r, dark) => {
    t.rect(0, 0, 16, 16, dark ? '#251d30' : '#2e2339');
    for (let row = 0; row < 4; row++) for (let k = -1; k < 2; k++) {
      const x = k * 8 + (row % 2) * 4, y = row * 4;
      t.rect(x + 1, y + 1, 7, 3, r() < 0.6 ? (dark ? '#2e2539' : '#3a2c45') : (dark ? '#2a2234' : '#34283f'));
    }
  };
  tile(1, (t, r) => stone(t, r));
  tile(2, (t, r) => stone(t, r, true));
  tile(3, (t, r) => brick(t, r));
  tile(4, (t) => { t.rect(0, 0, 16, 5, P.wood2); t.hline(0, 0, 16, P.wood3); t.hline(0, 4, 16, P.wood0); t.vline(7, 0, 5, P.wood1); t.set(2, 2, P.iron2); t.set(13, 2, P.iron2); t.line(3, 5, 6, 9, P.wood1); t.line(12, 5, 9, 9, P.wood1); });
  tile(5, (t) => { t.vline(3, 0, 16, P.wood1); t.vline(4, 0, 16, P.wood2); t.vline(11, 0, 16, P.wood1); t.vline(12, 0, 16, P.wood2); for (const y of [2, 7, 12]) { t.hline(3, y, 10, P.wood3); t.hline(3, y + 1, 10, P.wood0); } });
  tile(6, (t) => { t.rect(0, 13, 16, 3, P.iron0); for (let k = 0; k < 4; k++) { const x = k * 4; for (let y = 0; y < 7; y++) t.hline(x + Math.floor(y / 2.4), 12 - y, 4 - 2 * Math.floor(y / 2.4), y > 4 ? P.iron3 : P.iron2); } });
  tile(7, (t, r) => { stone(t, r); t.line(3, 2, 7, 7, P.ink); t.line(7, 7, 5, 12, P.ink); t.line(7, 7, 12, 9, P.ink); t.line(12, 9, 14, 14, P.ink); t.set(8, 8, P.ink2); });
  tile(8, (t) => { t.rect(0, 0, 16, 16, P.wood1); t.rect(1, 1, 14, 14, P.wood2); t.line(1, 1, 14, 14, P.wood1); t.line(14, 1, 1, 14, P.wood1); t.rect(0, 0, 16, 1, P.wood3); t.rect(0, 15, 16, 1, P.wood0); t.vline(0, 0, 16, P.wood0); t.vline(15, 0, 16, P.wood0); for (const [x, y] of [[1, 1], [14, 1], [1, 14], [14, 14]]) t.set(x, y, P.iron2); });
  tile(9, (t, r) => bgwall(t, r, true));
  tile(10, (t, r) => bgwall(t, r, false));
  tile(11, (t) => { t.rect(0, 0, 16, 16, '#2e2339'); t.rect(3, 3, 10, 13, [0, 0, 0, 0]); for (let y = 3; y < 16; y++) for (let x = 3; x < 13; x++) t.d.set([0, 0, 0, 0], (y * 16 + x) * 4); t.vline(2, 3, 13, P.stone3); t.vline(13, 3, 13, P.stone3); t.hline(2, 2, 12, P.stone3); t.vline(7, 3, 13, P.iron1); t.vline(8, 3, 13, P.iron0); t.hline(3, 9, 10, P.iron1); });
  tile(12, (t, r) => { bgwall(t, r, false); for (let y = 0; y < 16; y += 4) { t.rect(7, y, 2, 3, P.iron1); t.set(7, y, P.iron2); t.rect(6, y + 2, 4, 2, P.iron0); } });
  tile(13, (t, r) => { bgwall(t, r, false); t.rect(6, 8, 4, 2, P.iron1); t.rect(7, 10, 2, 5, P.iron0); t.rect(6, 5, 4, 3, P.wood2); t.oval(8, 3, 2, 3, P.fire2); t.oval(8, 4, 1, 1, P.fire3); });
  tile(14, (t, r) => { bgwall(t, r, false); t.hline(1, 0, 14, P.wood2); t.rect(3, 1, 10, 13, P.red1); t.rect(3, 1, 2, 13, P.red2); for (let x = 3; x < 13; x++) t.set(x, 14 + (x % 2), P.red1); t.rect(6, 5, 4, 2, P.gold1); t.set(6, 4, P.gold2); t.set(8, 3, P.gold2); t.set(9, 4, P.gold2); });
  tile(15, (t, r) => { bgwall(t, r, false); for (let k = 0; k < 18; k++) t.set(Math.floor(r() * 16), Math.floor(r() * 6), r() < 0.5 ? P.rust1 : P.rust0); t.line(0, 0, 15, 15, '#ffffff30'); t.line(15, 0, 0, 15, '#ffffff30'); });
  tile(16, (t) => { t.rect(0, 0, 16, 16, P.iron1); t.rect(0, 0, 16, 1, P.iron2); t.rect(0, 15, 16, 1, P.iron0); for (const x of [2, 13]) for (const y of [2, 13]) t.set(x, y, P.iron3); t.rect(4, 4, 8, 8, P.iron0); t.rect(5, 5, 6, 6, P.rust1); });
  tile(17, (t) => { t.rect(0, 0, 16, 3, P.iron0); for (let k = 0; k < 4; k++) { const x = k * 4; for (let y = 0; y < 7; y++) t.hline(x + Math.floor(y / 2.4), 3 + y, 4 - 2 * Math.floor(y / 2.4), y > 4 ? P.iron3 : P.iron2); } });
  tile(18, (t) => { t.vline(3, 0, 16, P.wood1); t.vline(4, 0, 16, P.wood2); t.vline(11, 0, 16, P.wood1); t.vline(12, 0, 16, P.wood2); t.rect(0, 0, 16, 3, P.wood2); t.hline(0, 0, 16, P.wood3); for (const y of [7, 12]) { t.hline(3, y, 10, P.wood3); t.hline(3, y + 1, 10, P.wood0); } });
  tile(19, (t) => { t.rect(2, 0, 14, 5, P.wood2); t.hline(2, 0, 14, P.wood3); t.hline(2, 4, 14, P.wood0); t.rect(0, 0, 3, 7, P.iron1); });
  tile(20, (t) => { t.rect(0, 0, 14, 5, P.wood2); t.hline(0, 0, 14, P.wood3); t.hline(0, 4, 14, P.wood0); t.rect(13, 0, 3, 7, P.iron1); });
  tile(21, (t, r) => { bgwall(t, r, false); t.rect(0, 5, 16, 6, P.wood0); t.hline(0, 5, 16, P.wood1); t.set(3, 8, P.iron1); t.set(12, 8, P.iron1); });
  tile(22, (t, r) => stone(t, r, true, true));
  tile(23, (t) => { t.rect(0, 0, 16, 16, '#2e2339'); t.oval(8, 16, 7, 12, '#1d1626'); t.oval(8, 16, 5, 10, '#18121f'); });
  // linha 3: variações e decorações extras
  tile(24, (t) => { t.rect(0, 0, 16, 5, P.iron1); t.hline(0, 0, 16, P.iron2); t.hline(0, 4, 16, P.iron0); for (let x = 1; x < 16; x += 3) t.set(x, 2, P.iron3); });
  tile(25, (t, r) => { stone(t, r); t.rect(0, 0, 16, 16, '#00000030'); });
  tile(26, (t) => { t.rect(7, 0, 2, 16, P.wood1); t.rect(6, 0, 1, 16, P.wood0); });
  tile(27, (t, r) => { for (let k = 0; k < 10; k++) { const x = Math.floor(r() * 14), y = 10 + Math.floor(r() * 5); t.rect(x, y, 2, 1, r() < 0.5 ? P.stone3 : P.stone2); } });
  img.save(join(OUT, 'tiles.png'));
}

/* ================================================================ FUNDOS (parallax) */
{
  const W = 320, H = 180;
  const meio = new Px(W, H);
  const r = R(55);
  for (let k = 0; k < 4; k++) {
    const x = k * 80;
    meio.rect(x, 0, 14, H, '#241b30'); meio.rect(x + 2, 0, 2, H, '#2e2339');
    meio.rect(x + 14, 0, 66, 18, '#241b30');
    meio.oval(x + 47, 18, 33, 14, '#241b30');
    for (let y = 18; y < 30; y++) for (let i = x + 14; i < x + 80; i++) {
      const dx = (i - (x + 47)) / 30, dy = (y - 18) / 12;
      if (dx * dx + dy * dy < 1) meio.d.set([0, 0, 0, 0], (y * W + i) * 4);
    }
    meio.rect(x + 20 + Math.floor(r() * 30), 40, 2, 30, '#30253c');
  }
  meio.rect(0, 150, W, 30, '#1e1628');
  for (let x = 0; x < W; x += 16) meio.rect(x, 150, 15, 2, '#2a2035');
  meio.save(join(OUT, 'bg_meio.png'));
  const ceu = new Px(W, H);
  for (let y = 0; y < H; y++) { const t = y / H; const c = [Math.round(45 + 120 * t * t), Math.round(31 + 50 * t * t), Math.round(61 + 10 * t), 255]; ceu.hline(0, y, W, c); }
  ceu.oval(240, 120, 24, 24, '#e8834a'); ceu.oval(240, 120, 20, 20, '#f2a35e');
  const rr = R(9);
  for (let k = 0; k < 60; k++) ceu.set(Math.floor(rr() * W), Math.floor(rr() * 90), rr() < 0.3 ? '#fff2b0' : '#8f7fa8');
  for (let x = 0; x < W; x += 1) { const h = 30 + Math.round(10 * Math.sin(x * 0.05) + 8 * Math.sin(x * 0.13)); ceu.vline(x, H - h, h, '#3a2846'); }
  for (const tx of [40, 150, 270]) { ceu.rect(tx, 100, 14, 80, '#3a2846'); for (let y = 0; y < 12; y++) ceu.hline(tx - 2 + Math.floor(y / 2), 88 + y, 18 - Math.floor(y / 2) * 2, '#4a2d4f'); ceu.set(tx + 6, 120, '#f2b43a'); ceu.set(tx + 7, 120, '#f2b43a'); }
  ceu.save(join(OUT, 'bg_ceu.png'));
}

/* ================================================================ UI e botões de toque */
{
  const img = new Px(256, 48);
  // HUD (linha 0): coração cheio, vazio, moeda, chave, bomba
  const heart = (x, full) => { const c = full ? P.red2 : P.smoke0; img.oval(x + 2, 3, 2, 2, c); img.oval(x + 6, 3, 2, 2, c); for (let y = 0; y < 4; y++) img.hline(x + y, 4 + y, 9 - 2 * y, c); if (full) img.set(x + 1, 2, P.red3); };
  heart(0, true); heart(10, false);
  img.oval(23, 4, 3, 3, P.gold1); img.set(22, 3, P.gold3); img.vline(23, 2, 4, P.gold0);
  img.oval(31, 4, 2, 2, P.gold1); img.rect(33, 4, 4, 1, P.gold1); img.rect(35, 5, 1, 2, P.gold1);
  img.oval(43, 5, 3, 3, P.iron0); img.set(42, 4, P.iron3); img.line(44, 1, 46, 0, P.wood3);
  img.oval(53, 4, 3, 3, '#2a8fd0'); img.oval(52, 3, 1, 1, '#6fd0ff'); img.set(51, 2, P.white);
  const hud = new Px(60, 10); hud.blit(img, 0, 0, 60, 10, 0, 0); hud.outline(P.ink, 0, 0, 60, 10);
  img.rect(0, 0, 60, 10, [0, 0, 0, 0]); img.blit(hud, 0, 0, 60, 10, 0, 0);
  // botões 32x32 (linha 1, y=16): esquerda, direita, cima, baixo, pulo, martelo, mão, pausa
  const btn = (i, icon) => {
    const x = i * 32, y = 16;
    const contorno = i >= 4 && i < 7 ? P.gold2 : '#f2e7d8';
    img.oval(x + 16, y + 16, 15, 15, P.ink);
    img.oval(x + 16, y + 16, 14, 14, contorno);
    img.oval(x + 16, y + 16, 13, 13, P.ink2);
    img.oval(x + 16, y + 16, 12, 12, i === 4 ? P.red1 : P.stone1);
    img.hline(x + 12, y + 5, 9, i === 4 ? P.red2 : P.stone3);
    icon(x + 16, y + 16);
  };
  const W = '#f2e7d8';
  const tri = (cx, cy, dx, dy) => { for (let k = 0; k < 6; k++) { const s = 6 - k; for (let j = -s; j <= s; j++) img.set(cx + dx * (k - 3) + (dy ? j : 0), cy + dy * (k - 3) + (dx ? j : 0), W); } };
  btn(0, (x, y) => tri(x, y, -1, 0)); btn(1, (x, y) => tri(x, y, 1, 0)); btn(2, (x, y) => tri(x, y, 0, -1)); btn(3, (x, y) => tri(x, y, 0, 1));
  btn(4, (x, y) => { tri(x, y - 2, 0, -1); img.rect(x - 5, y + 5, 11, 2, W); });
  btn(5, (x, y) => {
    for (let k = 0; k < 9; k++) img.rect(x - 7 + k, y + 5 - k, 3, 3, P.gold2);
    img.rect(x - 2, y - 7, 10, 8, P.iron2);
    img.rect(x - 2, y - 7, 10, 6, P.iron3);
    img.hline(x - 2, y - 7, 10, W);
    img.rect(x + 5, y - 6, 2, 5, P.white);
  });
  btn(6, (x, y) => {
    img.oval(x - 1, y + 2, 6, 6, W);
    img.oval(x - 1, y + 2, 5, 5, P.iron0);
    img.rect(x - 4, y, 2, 2, P.white);
    img.rect(x - 2, y - 5, 4, 2, P.gold2);
    img.line(x, y - 6, x + 4, y - 7, P.gold3);
    img.hline(x + 3, y - 7, 5, P.fire2);
    img.vline(x + 5, y - 9, 5, P.fire3);
    img.set(x + 5, y - 7, P.white);
  });
  btn(7, (x, y) => { img.rect(x - 5, y - 6, 4, 12, W); img.rect(x + 2, y - 6, 4, 12, W); });
  img.save(join(OUT, 'ui.png'));
  sheets.ui = { image: 'ui', w: 32, h: 32, ox: 0, oy: 0, anims: {}, regions: { coracao: [0, 0, 10, 9], coracao_vazio: [10, 0, 10, 9], moeda: [19, 0, 9, 9], chave: [28, 0, 10, 9], bomba: [39, 0, 9, 10], joia: [49, 0, 9, 9], btn_esq: [0, 16, 32, 32], btn_dir: [32, 16, 32, 32], btn_cima: [64, 16, 32, 32], btn_baixo: [96, 16, 32, 32], btn_pulo: [128, 16, 32, 32], btn_martelo: [160, 16, 32, 32], btn_mao: [192, 16, 32, 32], btn_pausa: [224, 16, 32, 32] } };
}

/* ================================================================ FONTE 5x7 (maiúsculas, acentos) */
{
  const G = {
    A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30],
    E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17],
    I: [14, 4, 4, 4, 4, 4, 14], J: [1, 1, 1, 1, 17, 17, 14], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
    M: [17, 27, 21, 21, 17, 17, 17], N: [17, 17, 25, 21, 19, 17, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16],
    Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4],
    U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 21, 10], X: [17, 17, 10, 4, 10, 17, 17],
    Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31],
    0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 2, 4, 8, 31], 3: [31, 2, 4, 2, 1, 17, 14],
    4: [2, 6, 10, 18, 31, 2, 2], 5: [31, 16, 30, 1, 1, 17, 14], 6: [6, 8, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 8, 8, 8],
    8: [14, 17, 17, 14, 17, 17, 14], 9: [14, 17, 17, 15, 1, 2, 12],
    '.': [0, 0, 0, 0, 0, 12, 12], ',': [0, 0, 0, 0, 12, 4, 8], ':': [0, 12, 12, 0, 12, 12, 0], ';': [0, 12, 12, 0, 12, 4, 8],
    '!': [4, 4, 4, 4, 4, 0, 4], '?': [14, 17, 1, 2, 4, 0, 4], "'": [4, 4, 8, 0, 0, 0, 0], '"': [10, 10, 0, 0, 0, 0, 0],
    '-': [0, 0, 0, 31, 0, 0, 0], '+': [0, 4, 4, 31, 4, 4, 0], '/': [1, 1, 2, 4, 8, 16, 16], '(': [2, 4, 8, 8, 8, 4, 2], ')': [8, 4, 2, 2, 2, 4, 8],
    '%': [24, 25, 2, 4, 8, 19, 3], '<': [2, 4, 8, 16, 8, 4, 2], '>': [8, 4, 2, 1, 2, 4, 8], '=': [0, 0, 31, 0, 31, 0, 0], '*': [0, 4, 21, 14, 21, 4, 0],
    '#': [10, 10, 31, 10, 31, 10, 10], x: [0, 0, 17, 10, 4, 10, 17],
  };
  const ACC = { '̂': [[1, -2], [2, -3], [3, -2]], '́': [[2, -2], [3, -3]], '̀': [[1, -3], [2, -2]], '̃': [[0, -2], [1, -3], [2, -2], [3, -2], [4, -3]], '̧': [[2, 7], [1, 8], [2, 8]] };
  const chars = ' ' + Object.keys(G).filter((k) => k !== 'x').join('') + 'ÁÀÂÃÉÊÍÓÔÕÚÇ' + '×';
  const CW = 6, CH = 12, BASE = 3;
  const img = new Px(CW * chars.length, CH);
  const widths = [];
  [...chars].forEach((ch, idx) => {
    if (ch === ' ') { widths.push(4); return; }
    const [b, acc] = ch === '×' ? ['x'] : ch.normalize('NFD');
    const rows = G[b];
    let maxX = 0;
    for (let y = 0; y < 7; y++) for (let i = 0; i < 5; i++) if (rows[y] & (16 >> i)) { img.set(idx * CW + i, BASE + y, '#ffffff'); maxX = Math.max(maxX, i); }
    if (acc) for (const [u, v] of ACC[acc]) img.set(idx * CW + u, BASE + v, '#ffffff');
    const narrow = ['.', ',', ':', ';', '!', "'"].includes(b) ? maxX + 2 : b === 'I' || b === '1' ? 6 : 6;
    widths.push(narrow);
  });
  img.save(join(OUT, 'fonte.png'));
  sheets.fonte = { image: 'fonte', w: CW, h: CH, ox: 0, oy: BASE, anims: {}, chars, widths };
}

// manifesto único: nome lógico -> arquivo (+ quadros e animações). A arte final vai em assets/manifest.json.
const manifesto = {
  _leia: 'Nome lógico -> asset. O jogo mescla assets/tmp/manifest.json, assets/sprites.json e assets/manifest.json (o último vence). image = nome (procura assets/<nome>.png e assets/tmp/<nome>.png) ou caminho .png relativo a assets/.',
  castelo: { image: 'tiles', tile: 16, columns: 8 },
  'parallax-1': { image: 'bg_ceu' },
  'parallax-2': { image: 'bg_meio' },
  ...sheets,
};
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifesto, null, 1));
// atlas da IDE (um por folha) para o editor de cena mostrar cada entidade pelo 1º quadro
for (const [name, sh] of Object.entries(sheets)) {
  if (name === 'ui' || name === 'fonte') continue;
  const count = Math.max(1, ...Object.values(sh.anims).flatMap((a) => a.frames)) + 1;
  const frames = Array.from({ length: count }, (_, i) => ({ name: `${name}_${i}`, x: i * sh.w, y: 0, w: sh.w, h: sh.h }));
  writeFileSync(join(OUT, name + '.atlas.json'), JSON.stringify({ format: 'gameide-atlas', version: 1, image: `assets/tmp/${sh.image}.png`, mode: 'slice', grid: { cellW: sh.w, cellH: sh.h, margin: 0, spacing: 0 }, sources: [], padding: 0, pot: false, frames }, null, 1));
}
console.log('arte temporária gerada em', OUT, Object.keys(sheets).join(', '));
