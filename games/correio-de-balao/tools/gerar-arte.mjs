// Arte original do Correio de Balão, gerada por código (CC0).
//   node games/correio-de-balao/tools/gerar-arte.mjs
// Saída: assets/balao.*, assets/objetos.*, assets/ui.*, assets/fx/*.png, assets/fundo/<regiao>_<camada>.png
// Paleta quente e única para o jogo todo; contorno de tinta-ameixa (#2b1d34), sem preto puro.
import { Pixels, pack, mix, dither, rng } from './px.mjs';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const A = join(RAIZ, 'assets');

// ------------------------------------------------------------------ paleta
const P = {
  tinta: 0x2b1d34, ameixa: 0x4a2d4f, marinho: 0x2c3a63, azul: 0x3d5a8a, celeste: 0x6fa8dc, ceuClaro: 0xb8e0f0,
  nuvem: 0xfff6e8, nuvemSombra: 0xf2d7c8, rosado: 0xd9b3b8, coral: 0xef6f5c, vermelho: 0xc8443f, laranja: 0xf59a4a,
  ouro: 0xffc857, creme: 0xfff1c1, verde: 0x6cbf6a, verdeEsc: 0x3e8a5a, marrom: 0x8a5a3c, marromEsc: 0x5c3a2e,
  caramelo: 0xc98c5a, lavanda: 0x9a7fc4, roxo: 0x6a4f9a, petroleo: 0x3fa7a0, noite: 0x1a1a33, pele: 0xf2c7a0, peleSombra: 0xd99a78,
  branco: 0xfffcf5, cinza: 0x8b8aa0, cinzaEsc: 0x5b5d78,
};

// ------------------------------------------------------------------ nuvens
/** sombreia uma máscara de nuvem: luz no topo, sombra embaixo, com pontilhado nas transições */
function sombrearNuvem(img, mask, cores, wrap = false) {
  const { w, h } = img;
  const on = (x, y) => { if (wrap) x = ((x % w) + w) % w; return x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x]; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!mask[y * w + x]) continue;
    let up = 0; while (up < 6 && on(x, y - up - 1)) up++;
    let dn = 0; while (dn < 9 && on(x, y + dn + 1)) dn++;
    let lf = 0; while (lf < 3 && on(x - lf - 1, y)) lf++;
    let c = cores.base;
    if (dn <= 1) c = cores.sombra2;
    else if (dn <= 3) c = dither(x, y, 0.5) ? cores.sombra2 : cores.sombra;
    else if (dn <= 6) c = cores.sombra;
    else if (dn <= 8 && dither(x, y, 0.5)) c = cores.sombra;
    if (up <= 1 && dn > 3) c = cores.luz;
    else if (up === 2 && dn > 4 && dither(x, y, 0.5)) c = cores.luz;
    if (lf === 0 && dn > 2 && up > 1) c = cores.luz;
    img.set(x, y, c, cores.alfa ?? 255);
  }
}
function mascaraDeCirculos(w, h, circulos, wrap) {
  const m = new Uint8Array(w * h);
  for (const [cx, cy, r] of circulos) {
    for (let j = -Math.ceil(r); j <= r; j++) for (let i = -Math.ceil(r); i <= r; i++) {
      if (i * i + j * j > r * r + 0.3) continue;
      let x = Math.round(cx + i); const y = Math.round(cy + j);
      if (wrap) x = ((x % w) + w) % w;
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      m[y * w + x] = 1;
    }
  }
  // fecha furinhos entre os círculos (evita riscos de luz dentro da nuvem)
  const on = (x, y) => { if (wrap) x = ((x % w) + w) % w; return x >= 0 && y >= 0 && x < w && y < h && m[y * w + x]; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (m[y * w + x]) continue;
    let l = 0, r = 0, u = 0, d = 0;
    for (let k = 1; k <= 10; k++) { if (!l && on(x - k, y)) l = k; if (!r && on(x + k, y)) r = k; if (!u && on(x, y - k)) u = k; if (!d && on(x, y + k)) d = k; }
    if (l && r && u && d) m[y * w + x] = 2;
  }
  // preenche buracos fechados: o que o céu (borda de cima e laterais) não alcança vira nuvem
  const fora = new Uint8Array(w * h), fila = [];
  const semear = (x, y) => { const k = y * w + x; if (!m[k] && !fora[k]) { fora[k] = 1; fila.push(k); } };
  for (let x = 0; x < w; x++) semear(x, 0);
  if (!wrap) for (let y = 0; y < h; y++) { semear(0, y); semear(w - 1, y); }
  while (fila.length) {
    const k = fila.pop(), x = k % w, y = (k - x) / w;
    if (y > 0) semear(x, y - 1); if (y < h - 1) semear(x, y + 1);
    if (x > 0) semear(x - 1, y); else if (wrap) semear(w - 1, y);
    if (x < w - 1) semear(x + 1, y); else if (wrap) semear(0, y);
  }
  for (let k = 0; k < w * h; k++) if (!m[k] && !fora[k]) m[k] = 2;
  return m;
}
/** um cúmulo: base achatada e bolhas por cima */
function cumulo(rand, cx, base, larg, alt) {
  const cs = [];
  const n = Math.max(3, Math.round(larg / 10));
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const x = cx - larg / 2 + t * larg;
    const bojo = Math.sin(t * Math.PI);
    const r = 4 + bojo * alt * (0.45 + rand() * 0.25);
    cs.push([x, base - r * 0.6, r]);
  }
  // base reta
  for (let x = cx - larg / 2; x <= cx + larg / 2; x += 3) cs.push([x, base - 3, 3.5]);
  return cs;
}

// ------------------------------------------------------------------ regiões (paletas dos fundos)
const REGIOES = {
  amanhecer: {
    ceu: [0x7d6bb3, 0xc58bb5, 0xf6a6a0, 0xffd0a8, 0xffe9c4],
    serra: [0xb78aa8, 0xd8a6b4, 0x9a7298], neve: 0xfff1e4,
    longe: { luz: 0xfff2e6, base: 0xf8d6cf, sombra: 0xe7b2b4, sombra2: 0xc98fa2 },
    meio: { luz: 0xfffaf2, base: 0xffe7dc, sombra: 0xf4c4bd, sombra2: 0xdba0a8 },
    perto: { luz: 0xfffdf8, base: 0xfff0e6, sombra: 0xf7d0c6, sombra2: 0xe4aeb0 },
    estrelas: 0,
  },
  tarde: {
    ceu: [0x3f86d0, 0x5aa2e0, 0x7fbdea, 0xa9d8f2, 0xd2eef7],
    serra: [0x7fa9cc, 0x9cc4de, 0x6890b8], neve: 0xf2fbff,
    longe: { luz: 0xf4fbff, base: 0xdbeef8, sombra: 0xb9d8ec, sombra2: 0x98bedc },
    meio: { luz: 0xffffff, base: 0xf1f8fc, sombra: 0xcfe3ef, sombra2: 0xaecbe0 },
    perto: { luz: 0xffffff, base: 0xf7fbfd, sombra: 0xdbe9f2, sombra2: 0xbcd3e4 },
    estrelas: 0,
  },
  crepusculo: {
    ceu: [0x2e2557, 0x5a3672, 0xa64a73, 0xec7a5c, 0xffb86b],
    serra: [0x5c3466, 0x7a4470, 0x45284f], neve: 0xf7b48c,
    longe: { luz: 0xffc08a, base: 0xe98a74, sombra: 0xb95d6e, sombra2: 0x7e3f63 },
    meio: { luz: 0xffcf9a, base: 0xf5a07c, sombra: 0xcf6f72, sombra2: 0x93496a },
    perto: { luz: 0xffd9a8, base: 0xf8b088, sombra: 0xdb7f78, sombra2: 0xa4566c },
    estrelas: 18,
  },
  tempestade: {
    ceu: [0x0e1128, 0x161b3a, 0x1f2648, 0x283058, 0x323b68],
    serra: [0x2a3155, 0x363e66, 0x1e2444], neve: 0x6d76a6,
    longe: { luz: 0x5a6390, base: 0x434b76, sombra: 0x343b62, sombra2: 0x272d4f },
    meio: { luz: 0x6a73a0, base: 0x4f5784, sombra: 0x3d446f, sombra2: 0x2e345a },
    perto: { luz: 0x7a83ad, base: 0x5c6491, sombra: 0x474e7a, sombra2: 0x353b63 },
    estrelas: 40,
  },
};

function gerarFundos() {
  const W = 480, H = 270;
  let k = 0;
  for (const [nome, R] of Object.entries(REGIOES)) {
    const rand = rng(1234 + k * 977); k++;
    // céu: faixas pontilhadas entre as 5 cores
    const ceu = new Pixels(W, H);
    for (let y = 0; y < H; y++) {
      const t = Math.min(0.9999, y / (H * 0.92)) * (R.ceu.length - 1);
      const i = Math.floor(t), f = t - i;
      for (let x = 0; x < W; x++) {
        const fq = Math.floor(f * 6) / 6; // bandas
        const c = dither(x, y, (f - fq) * 6) ? mix(R.ceu[i], R.ceu[i + 1], Math.min(1, fq + 1 / 6)) : mix(R.ceu[i], R.ceu[i + 1], fq);
        ceu.set(x, y, c);
      }
    }
    for (let s = 0; s < R.estrelas; s++) {
      const x = Math.floor(rand() * W), y = Math.floor(rand() * H * 0.55);
      ceu.set(x, y, mix(0xffffff, R.ceu[0], 0.2 + rand() * 0.4));
      if (rand() < 0.2) { ceu.set(x + 1, y, mix(0xffffff, R.ceu[0], 0.6)); ceu.set(x - 1, y, mix(0xffffff, R.ceu[0], 0.6)); ceu.set(x, y - 1, mix(0xffffff, R.ceu[0], 0.6)); ceu.set(x, y + 1, mix(0xffffff, R.ceu[0], 0.6)); }
    }
    ceu.save(join(A, 'fundo', `${nome}_ceu.png`));

    // longe: serra periódica + banco de nuvens distante
    const longe = new Pixels(W, H);
    const fase = [rand() * 6.28, rand() * 6.28, rand() * 6.28];
    const cume = (x) => 168 - 26 * Math.max(0, Math.sin((x / W) * Math.PI * 2 * 2 + fase[0])) ** 1.6
      - 16 * Math.max(0, Math.sin((x / W) * Math.PI * 2 * 5 + fase[1])) - 6 * Math.sin((x / W) * Math.PI * 2 * 11 + fase[2]);
    for (let x = 0; x < W; x++) {
      const y0 = Math.round(cume(x));
      const sobe = cume(x + 1) < cume(x - 1);
      for (let y = y0; y < H; y++) {
        let c = R.serra[0];
        if (sobe && y - y0 < 12) c = R.serra[1];
        if (!sobe && y - y0 < 3) c = R.serra[2];
        if (y - y0 < 3 && y0 < 150) c = R.neve;
        if (y - y0 === 3 && y0 < 150 && dither(x, y, 0.5)) c = R.neve;
        longe.set(x, y, c);
      }
    }
    const banco = [];
    for (let x = 0; x < W; x += 9) banco.push([x, 206 + Math.sin(x * 0.07) * 4 + rand() * 5, 10 + rand() * 9]);
    for (let x = 0; x < W; x += 6) banco.push([x, 232, 14]);
    const mb = mascaraDeCirculos(W, H, banco, true);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (y > 238) mb[y * W + x] = 1;
    sombrearNuvem(longe, mb, R.longe, true);
    longe.save(join(A, 'fundo', `${nome}_longe.png`));

    // meio: cúmulos soltos no alto + faixa média
    const meio = new Pixels(W, H);
    const cs = [];
    const xs = [40, 150, 270, 390];
    for (const x of xs) {
      const yb = 70 + rand() * 70, lg = 40 + rand() * 46;
      cs.push(...cumulo(rand, x + rand() * 30, yb, lg, 14 + rand() * 10));
    }
    for (let x = 0; x < W; x += 12) cs.push([x, 228 + Math.sin(x * 0.05 + 1) * 6 + rand() * 4, 13 + rand() * 8]);
    for (let x = 0; x < W; x += 8) cs.push([x, 252, 12]);
    const mm = mascaraDeCirculos(W, H, cs, true);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (y > 258) mm[y * W + x] = 1;
    sombrearNuvem(meio, mm, R.meio, true);
    meio.save(join(A, 'fundo', `${nome}_meio.png`));

    // perto: mar de nuvens onde o balão encosta (y > 238), emenda a cada 480
    const perto = new Pixels(W, 64);
    const cp = [];
    for (let x = 0; x < W; x += 10) cp.push([x, 18 + Math.sin(x * 0.04 + 2) * 5 + rand() * 4, 9 + rand() * 7]);
    for (let x = 0; x < W; x += 7) cp.push([x, 40, 14]);
    const mp = mascaraDeCirculos(W, 64, cp, true);
    for (let y = 44; y < 64; y++) for (let x = 0; x < W; x++) mp[y * W + x] = 1;
    sombrearNuvem(perto, mp, R.perto, true);
    perto.save(join(A, 'fundo', `${nome}_perto.png`));

    // frente: fiapos translúcidos que passam rápido na frente de tudo
    const frente = new Pixels(W, 48);
    const cf = [];
    for (const x of [60, 250, 400]) for (let i = 0; i < 5; i++) cf.push([x + i * 11 + rand() * 6, 30 + rand() * 6, 7 + rand() * 6]);
    for (let x = 0; x < W; x += 8) cf.push([x, 52, 9]);
    const mf = mascaraDeCirculos(W, 48, cf, true);
    sombrearNuvem(frente, mf, R.perto, true);
    frente.save(join(A, 'fundo', `${nome}_frente.png`));
  }
}

// ------------------------------------------------------------------ balão
const SKINS = {
  coral: { a: 0xef6f5c, b: 0xfff1c1 },
  ceu: { a: 0x5fa8e0, b: 0xfffcf5 },
  girassol: { a: 0xffc857, b: 0xf5843a },
  ameixa: { a: 0x8a5aa8, b: 0xf2a0c0 },
  retalhos: { a: 0x6cbf6a, b: 0xef6f5c, c: 0xffc857, d: 0x5fa8e0 },
  noite: { a: 0x2c3a63, b: 0x3f5590, estrelas: true },
  postal: { a: 0xc8443f, b: 0xfff6e8, envelope: true },
};
const BW = 34, BH = 48;
function meiaLargura(y) {
  // envelope de y=1 a y=31; boca em y 29..31 com meia largura 5
  if (y < 1 || y > 31) return -1;
  if (y <= 17) { const t = (y - 16) / 15.5; return 14.5 * Math.sqrt(Math.max(0, 1 - t * t)); }
  const t = (y - 17) / 14; return 14.5 + (5 - 14.5) * t ** 0.9;
}
function balao(skin, quadro) {
  const S = SKINS[skin];
  const img = new Pixels(BW, BH);
  const cx = 16.5;
  const balanco = quadro === 1 ? 1 : 0;
  for (let y = 1; y <= 31; y++) {
    const hw = meiaLargura(y);
    for (let x = Math.ceil(cx - hw); x <= Math.floor(cx + hw); x++) {
      const u = Math.max(-1, Math.min(1, (x + 0.5 - cx) / (hw + 0.5)));
      const ang = Math.asin(u) / Math.PI + 0.5; // 0..1
      const gomo = Math.floor(ang * 7);
      let c;
      if (S.c) {
        const faixa = Math.floor((y + 3) / 9);
        c = [S.a, S.b, S.c, S.d][(gomo + faixa * 2) % 4];
      } else c = gomo % 2 === 0 ? S.a : S.b;
      // sombreamento lateral (luz vem da esquerda/alto)
      if (u > 0.55) c = mix(c, P.tinta, 0.32);
      else if (u > 0.3) c = dither(x, y, 0.5) ? mix(c, P.tinta, 0.32) : mix(c, P.tinta, 0.14);
      else if (u < -0.62 && y < 22) c = mix(c, 0xffffff, 0.35);
      if (y > 25) c = mix(c, P.tinta, 0.18);
      if (y >= 29) c = mix(P.marrom, P.tinta, 0.2); // faixa da boca
      img.set(x, y, c);
    }
  }
  // brilho
  for (const [x, y] of [[8, 6], [9, 5], [10, 4], [7, 8], [7, 9], [8, 7]]) img.set(x, y, mix(0xffffff, S.a, 0.15));
  if (S.estrelas) for (const [x, y] of [[12, 8], [20, 6], [17, 14], [9, 17], [24, 18], [14, 22], [21, 24]]) { img.set(x, y, P.ouro); }
  if (S.envelope) {
    // emblema de envelope no centro
    for (let x = 12; x <= 21; x++) for (let y = 11; y <= 17; y++) img.set(x, y, P.creme);
    for (let i = 0; i < 5; i++) { img.set(12 + i, 11 + i, P.vermelho); img.set(21 - i, 11 + i, P.vermelho); }
    img.frame(12, 11, 10, 7, mix(P.vermelho, P.tinta, 0.3));
  }
  img.outline(P.tinta);
  // cordas
  const by = 37 + 0;
  const bx = 11 + balanco;
  img.line(12, 32, bx, by - 1, P.marromEsc);
  img.line(21, 32, bx + 11, by - 1, P.marromEsc);
  // queimador (aro metálico)
  img.rect(14, 33, 6, 2, P.cinzaEsc); img.set(15, 33, P.cinza); img.set(16, 33, P.cinza);
  // carteiro (cabeça acima da borda do cesto)
  const hx = bx + 3;
  img.rect(hx, by - 4, 5, 4, P.pele); img.set(hx + 4, by - 3, P.peleSombra); img.set(hx + 3, by - 3, P.tinta);
  img.rect(hx - 1, by - 6, 6, 2, P.azul); img.set(hx + 5, by - 5, P.vermelho); img.set(hx + 6, by - 5, P.vermelho); img.set(hx, by - 6, P.celeste);
  // bolsa de cartas na borda
  img.rect(bx + 8, by - 2, 3, 3, P.caramelo); img.set(bx + 9, by - 2, P.creme);
  // cesto trançado
  for (let y = 0; y < 9; y++) for (let x = 0; x < 12; x++) {
    let c = (x + (y >> 1)) % 3 === 0 ? P.marrom : P.caramelo;
    if (y === 0) c = P.marromEsc;
    if (x === 11 || y === 8) c = mix(c, P.tinta, 0.35);
    img.set(bx + x, by + y, c);
  }
  img.frame(bx - 1, by - 1, 14, 11, P.tinta);
  img.set(bx - 1, by - 1, null); img.set(bx + 12, by - 1, null);
  return img;
}
function chama(q) {
  const img = new Pixels(7, 11);
  const alt = [8, 10, 7][q];
  for (let y = 0; y < alt; y++) {
    const t = y / alt;
    const hw = Math.min(3, Math.round(3.2 * Math.sqrt(t) * (t > 0.85 ? 0.8 : 1)));
    for (let x = 3 - hw; x <= 3 + hw; x++) {
      const borda = Math.abs(x - 3) === hw;
      const c = t < 0.35 ? (borda ? P.vermelho : P.laranja) : (borda ? P.laranja : (Math.abs(x - 3) <= hw - 1 && t > 0.55 ? P.creme : P.ouro));
      img.set(x, 11 - alt + y, c);
    }
  }
  return img;
}

// ------------------------------------------------------------------ objetos
function carta(brilho) {
  const img = new Pixels(14, 11);
  img.rect(1, 1, 12, 9, brilho ? 0xfffdf2 : P.creme);
  for (let i = 0; i < 6; i++) { img.set(1 + i, 1 + i, P.caramelo); img.set(12 - i, 1 + i, P.caramelo); }
  img.rect(5, 5, 4, 3, P.vermelho); img.set(6, 6, P.coral);
  img.rect(1, 9, 12, 1, mix(P.creme, P.caramelo, 0.5));
  img.outline(P.tinta);
  return img;
}
function selo(q) {
  const img = new Pixels(13, 15);
  img.rect(1, 1, 11, 13, P.branco);
  for (let i = 1; i < 12; i += 2) { img.set(i, 0, P.branco); img.set(i, 14, P.branco); }
  for (let j = 1; j < 14; j += 2) { img.set(0, j, P.branco); img.set(12, j, P.branco); }
  // figura: balãozinho sobre céu
  const fundo = q === 0 ? P.celeste : P.ceuClaro;
  img.rect(3, 3, 7, 9, fundo);
  img.disc(6, 6, 2.2, P.coral); img.set(5, 5, P.creme);
  img.set(6, 9, P.marrom); img.set(5, 10, P.marrom); img.set(6, 10, P.marrom); img.set(7, 10, P.marrom);
  img.rect(3, 11, 7, 1, P.verde);
  img.outline(P.tinta);
  return img;
}
function combustivel() {
  const img = new Pixels(12, 15);
  img.rect(2, 4, 8, 10, P.vermelho);
  img.rect(2, 4, 2, 10, P.coral);
  img.rect(8, 4, 2, 10, mix(P.vermelho, P.tinta, 0.3));
  img.rect(4, 1, 4, 3, P.cinzaEsc); img.rect(5, 0, 2, 1, P.cinza);
  // chama
  img.set(6, 7, P.ouro); img.set(5, 8, P.ouro); img.set(6, 8, P.creme); img.set(7, 8, P.ouro); img.set(5, 9, P.laranja); img.set(6, 9, P.ouro); img.set(7, 9, P.laranja); img.set(6, 10, P.laranja);
  img.outline(P.tinta);
  return img;
}
function pacote() {
  const img = new Pixels(12, 11);
  img.rect(1, 2, 10, 8, P.caramelo);
  img.rect(1, 2, 10, 1, mix(P.caramelo, 0xffffff, 0.3));
  img.rect(1, 8, 10, 2, mix(P.caramelo, P.tinta, 0.25));
  img.rect(5, 2, 2, 8, P.creme); img.rect(1, 5, 10, 1, P.creme);
  img.set(4, 1, P.creme); img.set(7, 1, P.creme); img.set(5, 0, P.creme); img.set(6, 0, P.creme);
  img.outline(P.tinta);
  return img;
}
function caixa(bandeira) {
  const img = new Pixels(18, 26);
  img.rect(7, 12, 3, 13, P.marrom); img.rect(7, 12, 1, 13, P.caramelo);
  // caixa (arredondada em cima)
  img.rect(2, 5, 13, 9, P.coral);
  img.rect(3, 4, 11, 1, P.coral);
  img.rect(2, 11, 13, 3, mix(P.coral, P.tinta, 0.3));
  img.rect(3, 4, 4, 2, mix(P.coral, 0xffffff, 0.35));
  img.rect(4, 8, 7, 1, P.tinta); // fenda
  // bandeira
  if (bandeira) { img.rect(15, 1, 1, 9, P.cinzaEsc); img.rect(16, 1, 2, 4, P.ouro); }
  else { img.rect(15, 6, 1, 6, P.cinzaEsc); img.rect(16, 10, 2, 2, P.ouro); }
  img.outline(P.tinta);
  return img;
}
function ilha(w = 70) {
  const h = 34;
  const img = new Pixels(w, h);
  const rand = rng(77 + w);
  const cx = w / 2;
  for (let y = 6; y < h; y++) {
    const t = (y - 6) / (h - 7);
    const hw = (w / 2 - 2) * (1 - t ** 1.4) + (y < 12 ? 0 : -rand() * 2);
    for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) {
      let c = t < 0.4 ? P.marrom : P.marromEsc;
      if (x > cx + hw * 0.4) c = mix(c, P.tinta, 0.25);
      if ((x * 7 + y * 13) % 17 === 0) c = P.caramelo;
      img.set(x, y, c);
    }
  }
  // grama por cima
  for (let x = 2; x < w - 2; x++) {
    const g = 6 + ((x * 5) % 3 === 0 ? -1 : 0);
    for (let y = g; y < 10; y++) img.set(x, y, y < 8 ? P.verde : P.verdeEsc);
  }
  // flores
  for (let x = 6; x < w - 6; x += 9) img.set(x, 5, [P.ouro, P.coral, P.branco][x % 3]);
  img.outline(P.tinta);
  return img;
}
function passaro(especie, q) {
  const img = new Pixels(18, 14);
  const corpo = especie === 'gaivota' ? P.branco : 0x3a2d52;
  const asa = especie === 'gaivota' ? 0xc9cfe0 : 0x251c3a;
  const ponta = especie === 'gaivota' ? P.cinzaEsc : 0x5a3f7a;
  const bico = especie === 'gaivota' ? P.laranja : P.ouro;
  // corpo virado para a esquerda
  img.ellipse(9, 8, 5, 2.5, corpo);
  img.rect(13, 7, 3, 2, corpo); img.set(16, 7, ponta); // cauda
  img.disc(4, 7, 2, corpo);
  img.set(1, 7, bico); img.set(2, 7, bico); img.set(2, 8, bico);
  img.set(4, 6, P.tinta);
  if (especie === 'corvo') img.set(4, 6, P.ouro);
  // asa por quadro: 0 alta, 1 meio, 2 baixa, 3 meio
  const pos = [[[8, 7], [9, 4], [11, 1], [12, 1]], [[8, 7], [10, 6], [13, 5], [14, 5]], [[8, 8], [10, 10], [12, 12], [13, 12]], [[8, 7], [10, 6], [13, 5], [14, 5]]][q];
  for (let i = 0; i < pos.length - 1; i++) { img.line(pos[i][0], pos[i][1], pos[i + 1][0], pos[i + 1][1], asa); img.line(pos[i][0] + 1, pos[i][1], pos[i + 1][0] + 1, pos[i + 1][1], asa); }
  const pt = pos[pos.length - 1]; img.set(pt[0], pt[1], ponta); img.set(pt[0] + 1, pt[1], ponta);
  img.outline(P.tinta);
  return img;
}
function nuvemTempestade(q) {
  const W = 72, H = 42;
  const img = new Pixels(W, H);
  const rand = rng(99);
  const cs = cumulo(rand, 36, 34, 56, 18);
  const m = mascaraDeCirculos(W, H, cs, false);
  sombrearNuvem(img, m, { luz: 0x8a8db0, base: 0x62658a, sombra: 0x4a4d70, sombra2: 0x363856 });
  if (q === 1) {
    // brilho interno de carga
    for (const [x, y] of [[26, 24], [40, 20], [48, 27], [33, 29]]) { img.set(x, y, P.ouro); img.set(x + 1, y, P.creme); img.set(x, y + 1, P.ouro); img.set(x - 1, y, 0xb8a6ff); }
  }
  img.outline(0x23213a);
  return img;
}
function raio(q) {
  const W = 20, H = 128;
  const img = new Pixels(W, H);
  const rand = rng(5 + q * 31);
  let x = 10;
  const pts = [[x, 0]];
  for (let y = 10; y < H; y += 10) { x = Math.max(4, Math.min(W - 5, x + Math.round((rand() - 0.5) * 10))); pts.push([x, y]); }
  pts.push([x, H - 1]);
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    for (const dx of [-2, -1, 1, 2]) img.line(x0 + dx, y0, x1 + dx, y1, Math.abs(dx) === 2 ? 0x7c6bd8 : 0xb8c4ff);
  }
  for (let i = 0; i < pts.length - 1; i++) img.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 0xffffff);
  if (q === 1) img.map((r, g, b, a) => (((Math.min(255, r + 30) << 24) | (Math.min(255, g + 20) << 16) | (b << 8) | a) >>> 0));
  return img;
}
function vento() {
  const img = new Pixels(14, 7);
  for (const ox of [0, 6]) { img.line(ox, 0, ox + 3, 3, 0xffffff); img.line(ox + 3, 3, ox, 6, 0xffffff); img.line(ox + 1, 0, ox + 4, 3, 0xffffff); img.line(ox + 4, 3, ox + 1, 6, 0xffffff); }
  return img;
}
function sol() {
  const img = new Pixels(40, 40);
  for (let a = 0; a < 12; a++) { const t = (a / 12) * Math.PI * 2; img.line(20 + Math.cos(t) * 13, 20 + Math.sin(t) * 13, 20 + Math.cos(t) * 18, 20 + Math.sin(t) * 18, 0xffe3a0); }
  img.disc(20, 20, 11, 0xffd36e); img.disc(20, 20, 9, 0xffe7a3); img.disc(17, 17, 3, 0xfff6d8);
  return img;
}
function solPoente() {
  const img = new Pixels(56, 56);
  img.disc(28, 28, 26, 0xffb86b, 0); img.disc(28, 28, 22, 0xffa45e);
  img.disc(28, 28, 19, 0xffc77e);
  for (let y = 30; y < 50; y += 5) img.rect(0, y, 56, 2, null);
  return img;
}
function lua() {
  const img = new Pixels(30, 30);
  img.disc(15, 15, 12, 0xf3eedc);
  img.disc(19, 12, 11, null);
  img.disc(9, 19, 1.5, 0xd8d0b8); img.disc(7, 12, 1, 0xd8d0b8);
  img.outline(0x8e88b8);
  return img;
}
function estrela(q) {
  const img = new Pixels(5, 5);
  img.set(2, 2, 0xffffff);
  if (q === 1) { img.set(1, 2, 0xfff3c4); img.set(3, 2, 0xfff3c4); img.set(2, 1, 0xfff3c4); img.set(2, 3, 0xfff3c4); }
  return img;
}
function vila(variante) {
  const W = 150, H = 96;
  const img = new Pixels(W, H);
  const rand = rng(300 + variante);
  // ilha de nuvem
  const cs = [];
  for (let x = 14; x < W - 14; x += 8) cs.push([x, 74 + rand() * 4, 10 + rand() * 6]);
  for (let x = 30; x < W - 30; x += 10) cs.push([x, 84, 9]);
  const m = mascaraDeCirculos(W, H, cs, false);
  // casas sobre a nuvem
  const telhados = variante === 0 ? [P.coral, P.petroleo, P.ouro, P.lavanda] : [P.lavanda, P.coral, P.verde, P.laranja];
  const casas = [[18, 22, 26], [44, 20, 34], [92, 24, 30], [120, 18, 22]];
  casas.forEach(([x, w, h], i) => {
    const y0 = 68 - h;
    img.rect(x, y0 + 8, w, h - 8, i % 2 ? P.creme : 0xf6e0c8);
    img.rect(x + w - 3, y0 + 8, 3, h - 8, mix(P.creme, P.tinta, 0.2));
    // telhado triangular
    for (let j = 0; j < 9; j++) img.rect(x - 2 + Math.round(j * 0.5), y0 + 8 - j, w + 4 - Math.round(j), 1, j < 1 ? mix(telhados[i], P.tinta, 0.3) : telhados[i]);
    // janelas
    for (let wy = y0 + 12; wy < 64; wy += 9) for (let wx = x + 4; wx < x + w - 6; wx += 8) { img.rect(wx, wy, 4, 4, P.ouro); img.set(wx, wy, 0xfff3c4); }
    img.rect(x + Math.floor(w / 2) - 2, 62, 4, 6, P.marromEsc);
  });
  // agência do correio com torre e bandeira de envelope
  const tx = 66, tw = 24;
  img.rect(tx, 24, tw, 44, 0xfff6e8); img.rect(tx + tw - 4, 24, 4, 44, mix(0xfff6e8, P.tinta, 0.2));
  for (let j = 0; j < 8; j++) img.rect(tx - 2 + j, 24 - j, tw + 4 - 2 * j, 1, P.vermelho);
  img.disc(tx + 12, 34, 4, P.creme); img.set(tx + 12, 32, P.tinta); img.set(tx + 12, 33, P.tinta); img.set(tx + 13, 34, P.tinta);
  img.rect(tx + 8, 56, 8, 12, P.marromEsc); img.rect(tx + 4, 44, 16, 6, P.vermelho);
  img.rect(tx + 6, 45, 12, 4, P.creme); img.set(tx + 8, 46, P.vermelho); img.set(tx + 9, 47, P.vermelho); img.set(tx + 10, 46, P.vermelho);
  img.rect(tx + 12, 2, 1, 15, P.cinzaEsc); img.rect(tx + 13, 2, 9, 6, P.creme); img.line(tx + 13, 2, tx + 17, 5, P.vermelho); img.line(tx + 21, 2, tx + 17, 5, P.vermelho);
  img.outline(P.tinta);
  // nuvem por cima da base das casas
  const nuvem = new Pixels(W, H);
  sombrearNuvem(nuvem, m, { luz: 0xffffff, base: 0xfff6ee, sombra: 0xf0d8d0, sombra2: 0xd9b3b8 });
  nuvem.outline(0xc99aa6);
  img.stamp(nuvem, 0, 0);
  return img;
}
// ------------------------------------------------------------------ efeitos
function fx() {
  const fumaca = new Pixels(16, 16);
  fumaca.disc(8, 8, 6.5, 0xffffff); // branco para tingir
  for (const [x, y] of [[3, 4], [12, 3], [13, 12], [2, 12], [8, 1], [8, 14], [1, 8], [14, 8]]) fumaca.set(x, y, null);
  fumaca.save(join(A, 'fx', 'fumaca.png'));
  const faisca = new Pixels(9, 9);
  faisca.line(4, 0, 4, 8, 0xffffff); faisca.line(0, 4, 8, 4, 0xffffff); faisca.rect(3, 3, 3, 3, 0xffffff);
  faisca.save(join(A, 'fx', 'faisca.png'));
  const gota = new Pixels(10, 10); // quadrada: partículas são desenhadas em quadrados
  gota.line(5, 0, 4, 9, 0xffffff);
  gota.save(join(A, 'fx', 'gota.png'));
  const pena = new Pixels(8, 4);
  pena.line(0, 3, 7, 0, 0xffffff); pena.line(1, 3, 7, 1, 0xffffff); pena.set(0, 3, 0xffffff);
  pena.save(join(A, 'fx', 'pena.png'));
}

// ------------------------------------------------------------------ ícones de UI (16×16)
const ICONES = {
  remendo: ['..##....##..', '.#oo#..#oo#.', '#oooo##oooo#', '#oo+ooo+ooo#', '#ooo+o+oooo#', '.#oo-+-oo#..', '..#ooooo#...', '...#ooo#....', '....#o#.....', '.....#......'],
  remendo_vazio: ['..##....##..', '.#..#..#..#.', '#....##....#', '#..........#', '#..........#', '.#........#.', '..#......#..', '...#....#...', '....#..#....', '.....##.....'],
  chama: ['.....#......', '....#o#.....', '...#oo#.....', '..#ooo+#....', '..#o++o#.#..', '.#oo+*+o##o#', '.#o+**+oo+o#', '#o+***+o+o#.', '#o+****+oo#.', '.#o+**+oo#..', '..##oooo#...', '....####....'],
  selo: ['.#.#.#.#.#..', '#++++++++#..', '.+~~~~~~+...', '#+~oo~~~+#..', '.+~ooo~~+...', '#+~~o~~~+#..', '.+~~|~~~+...', '#+gggggg+#..', '.++++++++...', '#.#.#.#.#...'],
  carta: ['############', '#+o++++++o+#', '#++o++++o++#', '#+++o++o+++#', '#++++rr++++#', '#+++++++++##', '############'],
  estrela: ['.....#......', '....#o#.....', '....#o#.....', '###o+o+o###.', '#ooo+++ooo#.', '.#oo+++oo#..', '..#oooooo#..', '..#oo#oo#...', '.#oo#.#oo#..', '.###...###..'],
  estrela_vazia: ['.....#......', '....#.#.....', '....#.#.....', '###.....###.', '#.........#.', '.#.......#..', '..#......#..', '..#..#..#...', '.#..#.#..#..', '.###...###..'],
  cadeado: ['...####.....', '..#....#....', '..#....#....', '.########...', '.#oooooo#...', '.#ooo#oo#...', '.#ooo#oo#...', '.#oooooo#...', '.########...'],
  pausa: ['..###.###...', '..#o#.#o#...', '..#o#.#o#...', '..#o#.#o#...', '..#o#.#o#...', '..#o#.#o#...', '..#o#.#o#...', '..###.###...'],
  play: ['..##........', '..#o##......', '..#ooo##....', '..#ooooo##..', '..#ooooo##..', '..#ooo##....', '..#o##......', '..##........'],
  voltar: ['....#.......', '...#o#......', '..#ooo#####.', '.#ooooooooo#', '..#ooo#####.', '...#o#......', '....#.......'],
  som: ['....#.......', '...##...#...', '.###o#...#..', '#ooo#.#..#..', '#ooo#..#.#..', '#ooo#.#..#..', '.###o#...#..', '...##...#...', '....#.......'],
  mudo: ['....#.......', '...##.......', '.###o#.#..#.', '#ooo#...##..', '#ooo#...##..', '#ooo#..#..#.', '.###o#......', '...##.......', '....#.......'],
  vibra: ['.#.####.#...', '#.#oooo#.#..', '#.#o++o#.#..', '.#.#oo#.#...', '#.#oooo#.#..', '#.#o++o#.#..', '.#.####.#...'],
  trofeu: ['.#########..', '#o#ooooo#o#.', '#o#oo+oo#o#.', '.##ooooo##..', '...#ooo#....', '....#o#.....', '....#o#.....', '...#ooo#....', '..#######...'],
  sacola: ['...####.....', '..#....#....', '.##########.', '.#oooooooo#.', '.#oo+oo+oo#.', '.#oooooooo#.', '.#oooooooo#.', '.##########.'],
  infinito: ['.###....###.', '#ooo#..#ooo#', '#o..o##o..o#', '#o...oo...o#', '#o..o##o..o#', '#ooo#..#ooo#', '.###....###.'],
  mapa: ['############', '#oo#++++#oo#', '#oo#+r++#oo#', '#ox#++r+#xo#', '#oo#+++r#oo#', '#oo#++++#oo#', '############'],
  engrenagem: ['....##......', '.#.#oo#.#...', '#o#oooo#o#..', '.#oo##oo#...', '#oo#..#oo#..', '#oo#..#oo#..', '.#oo##oo#...', '#o#oooo#o#..', '.#.#oo#.#...', '....##......'],
  certo: ['.........##.', '........#o#.', '.......#o#..', '.##...#o#...', '#o#..#o#....', '.#o##o#.....', '..#oo#......', '...##.......'],
  fechar: ['##......##..', '#o#....#o#..', '.#o#..#o#...', '..#o##o#....', '...#oo#.....', '..#o##o#....', '.#o#..#o#...', '#o#....#o#..', '##......##..'],
  vento: ['.....###....', '....#...#...', '........#...', '#######.#...', '........#...', '.#######....', '............', '##########..', '..........#.', '.........#..'],
  balao: ['...####.....', '..#o+o+#....', '.#o+o+o+#...', '.#o+o+o+#...', '.#o+o+o+#...', '..#o+o+#....', '...#oo#.....', '...#..#.....', '...####.....', '...#oo#.....', '...####.....'],
};
function icone(nome) {
  const linhas = ICONES[nome];
  const img = new Pixels(14, 13);
  const pal = {
    '#': P.tinta, o: { remendo: P.coral, chama: P.laranja, selo: P.celeste, estrela: P.ouro, cadeado: P.ouro, trofeu: P.ouro, sacola: P.coral, mapa: P.caramelo, infinito: P.ceuClaro, engrenagem: P.cinza, certo: P.verde, fechar: P.coral, balao: P.coral, vibra: P.cinza, carta: P.vermelho }[nome] ?? P.creme,
    '+': { remendo: P.creme, chama: P.ouro, selo: P.branco, estrela: P.creme, sacola: P.ouro, mapa: P.creme, balao: P.creme, vibra: P.celeste, carta: P.creme }[nome] ?? P.creme,
    '*': P.creme, '-': P.creme, '~': P.celeste, g: P.verde, '|': P.marrom, r: P.vermelho, x: P.marrom,
  };
  if (nome === 'carta') pal['o'] = P.caramelo;
  const ox = Math.floor((14 - linhas[0].length) / 2), oy = Math.floor((13 - linhas.length) / 2);
  img.draw(ox + 1, oy, linhas, pal);
  return img;
}

// ------------------------------------------------------------------ montagem
gerarFundos();
fx();

const celulasBalao = [];
for (const s of Object.keys(SKINS)) for (let q = 0; q < 2; q++) celulasBalao.push({ name: `${s}_${q}`, img: balao(s, q) });
for (let q = 0; q < 3; q++) celulasBalao.push({ name: `chama_${q}`, img: chama(q) });
pack(A, 'assets', 'balao', celulasBalao, [
  ...Object.keys(SKINS).map((s) => ({ name: s, frames: [`${s}_0`, `${s}_1`], fps: 2, mode: 'loop' })),
  { name: 'chama', frames: ['chama_0', 'chama_1', 'chama_2', 'chama_1'], fps: 14, mode: 'loop' },
], 256);

const celulasObj = [
  { name: 'carta_0', img: carta(false) }, { name: 'carta_1', img: carta(true) },
  { name: 'selo_0', img: selo(0) }, { name: 'selo_1', img: selo(1) },
  { name: 'combustivel', img: combustivel() }, { name: 'pacote', img: pacote() },
  { name: 'caixa_0', img: caixa(false) }, { name: 'caixa_1', img: caixa(true) },
  { name: 'ilha', img: ilha(70) },
  ...[0, 1, 2, 3].map((q) => ({ name: `gaivota_${q}`, img: passaro('gaivota', q) })),
  ...[0, 1, 2, 3].map((q) => ({ name: `corvo_${q}`, img: passaro('corvo', q) })),
  { name: 'tempestade_0', img: nuvemTempestade(0) }, { name: 'tempestade_1', img: nuvemTempestade(1) },
  { name: 'raio_0', img: raio(0) }, { name: 'raio_1', img: raio(1) },
  { name: 'vento', img: vento() }, { name: 'sol', img: sol() }, { name: 'sol_poente', img: solPoente() }, { name: 'lua', img: lua() },
  { name: 'estrela_0', img: estrela(0) }, { name: 'estrela_1', img: estrela(1) },
  { name: 'vila_0', img: vila(0) }, { name: 'vila_1', img: vila(1) },
];
pack(A, 'assets', 'objetos', celulasObj, [
  { name: 'carta', frames: ['carta_0', 'carta_1'], fps: 3, mode: 'loop' },
  { name: 'selo', frames: ['selo_0', 'selo_1'], fps: 4, mode: 'loop' },
  { name: 'caixa', frames: ['caixa_0'], fps: 1, mode: 'once' },
  { name: 'caixa_entregue', frames: ['caixa_1'], fps: 1, mode: 'once' },
  { name: 'gaivota', frames: ['gaivota_0', 'gaivota_1', 'gaivota_2', 'gaivota_3'], fps: 10, mode: 'loop' },
  { name: 'corvo', frames: ['corvo_0', 'corvo_1', 'corvo_2', 'corvo_3'], fps: 12, mode: 'loop' },
  { name: 'tempestade', frames: ['tempestade_0'], fps: 1, mode: 'once' },
  { name: 'tempestade_carga', frames: ['tempestade_0', 'tempestade_1'], fps: 14, mode: 'loop' }, // 14 fps: ajustado no editor de animação da IDE,
  { name: 'raio', frames: ['raio_0', 'raio_1'], fps: 20, mode: 'loop' },
  { name: 'estrela', frames: ['estrela_0', 'estrela_1'], fps: 2, mode: 'pingpong' },
], 512);

// ui.png foi retocada à mão no editor de pixel art da IDE (brilho no remendo): só é refeita com --force
const retocada = existsSync(join(A, 'ui.png')) && !process.argv.includes('--force');
pack(A, 'assets', 'ui', Object.keys(ICONES).map((n) => ({ name: n, img: icone(n) })), null, 128, retocada);
console.log('arte gerada em assets/');
