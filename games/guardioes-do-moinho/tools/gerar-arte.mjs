// Arte ORIGINAL de Guardiões do Moinho, toda gerada por código (pixel art, paleta única).
//   node games/guardioes-do-moinho/tools/gerar-arte.mjs
// Saída em assets/: folhas PNG + .atlas.json/.anim.json (abrem nos editores da IDE) + manifest.json
// (nome lógico -> imagem, quadro, origem, animações; o jogo só conhece nomes lógicos).
// Quem retocar uma folha no editor de pixel art da IDE deve registrá-la em RETOCADAS (abaixo):
// o gerador não sobrescreve esses PNGs, só regenera os metadados.
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { Px, hex, mix, rng } from './png.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const A = join(ROOT, 'assets');
const RETOCADAS = new Set(process.argv.includes('--tudo') ? [] : ['torres.png']);
const manifest = { _sobre: 'Gerado por tools/gerar-arte.mjs. Nome lógico -> imagem/quadros. Não editar à mão.' };

// ------------------------------------------------------------------ paleta
const P = {
  k: '#2b1d14', k2: '#4a3324', w: '#fff8e8',
  palha: '#f4d58d', palha2: '#d9a84e', palha3: '#a8742c',
  mad: '#9a6634', mad2: '#6e4422', mad3: '#4a2c16',
  ver: '#d0483a', ver2: '#8e2a26', azul: '#4a78b8', azul2: '#2f4f80',
  chap: '#b07a3e', chap2: '#7a4e24',
  ab: '#f39a2c', ab2: '#c4621a', ab3: '#ffd06a', caule: '#5aa03a', caule2: '#3a6a28',
  ouro: '#ffd75e', ouro2: '#d69a22', ouro3: '#8a5a10',
  aco: '#c3ced8', aco2: '#8494a3', aco3: '#4f5c6a', aco4: '#323b46',
  fer: '#c8683a', fer2: '#8c3f22', fer3: '#5c2814',
  cob: '#e8935a', cob2: '#b0602e',
  olho: '#ff5040', brilho: '#ffe4a0',
  vid: '#a6ecff', vid2: '#5ab4d8',
  ped: '#b9b4a6', ped2: '#8a8476', ped3: '#5e594e',
  cal: '#f1e8d6', cal2: '#cdbfa4',
  tel: '#c0563a', tel2: '#88352a',
  gelo: '#d8f2ff', gelo2: '#94c8e6', gelo3: '#5a8fb8',
  verde: '#6cae3c', verde2: '#3f7a2c',
};
const OUT = P.k;

// ------------------------------------------------------------------ utilitários de folha
function salvar(px, nome) {
  const caminho = join(A, nome);
  if (RETOCADAS.has(nome) && existsSync(caminho)) { console.log(`  (mantida: ${nome} foi retocada no editor de pixel art)`); return; }
  px.save(caminho);
}
/** grava uma folha em grade (linhas de quadros), o .atlas.json e o .anim.json da IDE */
function folha(nome, fw, fh, linhas, info = {}) {
  const cols = Math.max(...linhas.map((l) => l.length));
  const px = new Px(cols * fw, linhas.length * fh);
  const frames = [];
  linhas.forEach((l, j) => l.forEach((f, i) => { if (f) px.draw(f, i * fw, j * fh); frames.push({ name: `${nome}_${j * cols + i}`, x: i * fw, y: j * fh, w: fw, h: fh }); }));
  salvar(px, nome + '.png');
  writeFileSync(join(A, nome + '.atlas.json'), JSON.stringify({ format: 'gameide-atlas', version: 1, image: `assets/${nome}.png`, mode: 'slice', grid: { cellW: fw, cellH: fh, margin: 0, spacing: 0 }, sources: [], padding: 0, pot: false, frames }, null, 1));
  if (info.anims) {
    const clips = [];
    for (const [k, a] of Object.entries(info.anims)) clips.push({ name: k, frames: a.frames.map((i) => `${nome}_${i}`), fps: a.fps ?? 8, mode: a.loop === false ? 'once' : 'loop' });
    writeFileSync(join(A, nome + '.anim.json'), JSON.stringify({ format: 'gameide-anim', version: 1, atlas: `assets/${nome}.atlas.json`, clips }, null, 1));
  }
  return { image: nome + '.png', w: fw, h: fh, cols };
}
/** quadros com nome e tamanhos livres, empacotados em prateleiras */
function pacote(nome, itens, largura = 256) {
  let x = 0, y = 0, linha = 0;
  const pos = [];
  for (const it of itens) {
    if (x + it.px.w > largura) { x = 0; y += linha + 1; linha = 0; }
    pos.push({ ...it, x, y });
    x += it.px.w + 1; linha = Math.max(linha, it.px.h);
  }
  const h = y + linha;
  const px = new Px(largura, h);
  const regions = {};
  const frames = [];
  for (const p of pos) { px.draw(p.px, p.x, p.y); regions[p.nome] = [p.x, p.y, p.px.w, p.px.h]; frames.push({ name: p.nome, x: p.x, y: p.y, w: p.px.w, h: p.px.h }); }
  salvar(px, nome + '.png');
  writeFileSync(join(A, nome + '.atlas.json'), JSON.stringify({ format: 'gameide-atlas', version: 1, image: `assets/${nome}.png`, mode: 'manual', grid: { cellW: 16, cellH: 16, margin: 0, spacing: 0 }, sources: [], padding: 1, pot: false, frames }, null, 1));
  return regions;
}
const novo = (w, h) => new Px(w, h);
function contorno(px, c = OUT) { px.outline(c); return px; }

// ======================================================================== TORRES (24x32)
// cada torre: 3 níveis x 3 quadros (parado 0, parado 1, ataque)
function base(px, nivel) {
  if (nivel === 0) { // monte de terra com tufos
    px.oval(12, 30, 8, 2.5, P.mad2); px.oval(12, 29.5, 6, 1.8, P.mad);
    for (const x of [6, 9, 15, 18]) { px.vline(x, 27, 2, P.palha2); px.set(x + 1, 27, P.palha); }
  } else if (nivel === 1) { // caixote de madeira
    px.rect(5, 26, 14, 5, P.mad); px.hline(5, 26, 14, P.palha2); px.hline(5, 28, 14, P.mad2); px.vline(5, 26, 5, P.mad2); px.vline(18, 26, 5, P.mad2);
    px.line(6, 27, 17, 30, P.mad2);
  } else { // pedestal de pedra com friso dourado
    px.rect(4, 26, 16, 5, P.ped); px.hline(4, 26, 16, P.cal); px.hline(4, 28, 16, P.ouro2); px.hline(4, 30, 16, P.ped2);
    for (const x of [7, 12, 17]) px.vline(x, 29, 2, P.ped2);
  }
}
function torreArqueiro(nivel, q) {
  const px = novo(24, 32);
  base(px, nivel);
  const sway = q === 1 ? 1 : 0, atk = q === 2;
  // poste e travessa
  px.rect(11, 15, 2, 13, P.mad); px.vline(12, 15, 13, P.mad2);
  // camisa (xadrez)
  const cam = nivel === 2 ? '#7a54b8' : nivel === 1 ? P.azul : P.ver, cam2 = nivel === 2 ? '#4e3482' : nivel === 1 ? P.azul2 : P.ver2;
  px.rect(8, 15, 8, 8, cam);
  for (let y = 15; y < 23; y += 2) px.hline(8, y, 8, cam2);
  for (let x = 9; x < 16; x += 3) px.vline(x, 15, 8, cam2);
  px.rect(10, 15, 4, 1, P.palha2);
  // braços de palha
  px.rect(4, 16, 4, 2, P.palha); px.hline(4, 17, 4, P.palha2); px.set(3, 16, P.palha); px.set(3, 18, P.palha2); px.set(4, 18, P.palha);
  px.rect(16, 16, 3, 2, P.palha); px.hline(16, 17, 3, P.palha2);
  // capa dourada no nível 3
  if (nivel === 2) { px.rect(7, 16, 1, 9, P.ouro2); px.rect(16, 16, 1, 8, P.ouro2); px.hline(8, 23, 8, P.ouro); }
  // calça / remendo
  px.rect(9, 23, 6, 3, '#6a5a3a'); px.set(10, 24, P.palha2); px.set(13, 25, P.palha);
  // cabeça (saco de estopa)
  const hx = 12 + sway * 0 , hy = 10 + (q === 1 ? 1 : 0);
  px.oval(hx, hy, 4.2, 4.2, P.palha); px.oval(hx - 1, hy - 1, 2.5, 2.2, '#fbe3a8');
  px.set(hx - 2, hy, P.k); px.set(hx + 1, hy, P.k);
  px.hline(hx - 2, hy + 2, 4, P.palha3); px.set(hx - 1, hy + 3, P.palha3); px.set(hx + 1, hy + 3, P.palha3);
  px.set(hx - 5, hy + 2, P.palha2); px.set(hx + 4, hy + 3, P.palha2);
  // chapéu
  const ch = nivel === 2 ? '#3f2a5a' : P.chap, ch2 = nivel === 2 ? '#2a1a3e' : P.chap2;
  px.rect(hx - 6, hy - 4, 12, 2, ch2); px.rect(hx - 3, hy - 8, 6, 4, ch); px.hline(hx - 3, hy - 5, 6, nivel === 2 ? P.ouro : nivel === 1 ? P.ver : ch2);
  if (nivel >= 1) { px.line(hx + 3, hy - 6, hx + 6, hy - 10, nivel === 2 ? P.ouro : P.w); px.set(hx + 5, hy - 9, nivel === 2 ? P.ouro2 : '#d8d0c0'); }
  // arco
  const bx = 19;
  const madArco = nivel === 2 ? P.ouro2 : P.mad2;
  if (!atk) {
    for (let y = 10; y <= 24; y++) { const d = Math.round(Math.sin(((y - 10) / 14) * Math.PI) * 3); px.set(bx + d, y, madArco); }
    px.vline(bx, 10, 15, P.w);
  } else {
    for (let y = 10; y <= 24; y++) { const d = Math.round(Math.sin(((y - 10) / 14) * Math.PI) * 3); px.set(bx + 1 + d, y, madArco); }
    px.line(bx + 1, 10, 15, 17, P.w); px.line(15, 17, bx + 1, 24, P.w);
    px.hline(14, 17, 9, P.palha2); px.set(23, 17, P.aco); px.set(13, 16, P.ver); px.set(13, 18, P.ver);
  }
  return contorno(px);
}
function torreCatapulta(nivel, q) {
  const px = novo(24, 32);
  const fire = q === 2, bob = q === 1 ? 1 : 0;
  // braço (antes da base para ficar atrás das rodas)
  const piv = [12, 19];
  if (!fire) {
    px.line(piv[0], piv[1], 4, 22, P.mad2); px.line(piv[0], piv[1] - 1, 4, 21, P.mad);
    // concha + abóbora
    px.rect(1, 19, 6, 2, P.mad2);
    const r = nivel === 2 ? 3.6 : 3;
    px.oval(4, 16 + bob - (nivel === 2 ? 1 : 0), r + 0.6, r, P.ab); px.vline(3, 14 + bob - (nivel === 2 ? 1 : 0), 4, P.ab2); px.vline(5, 14 + bob, 4, P.ab2);
    px.set(4, 12 + bob - (nivel === 2 ? 1 : 0), P.caule); px.set(5, 12 + bob - (nivel === 2 ? 1 : 0), P.caule2);
  } else {
    px.line(piv[0], piv[1], 18, 5, P.mad2); px.line(piv[0] + 1, piv[1], 19, 5, P.mad);
    px.rect(17, 3, 5, 2, P.mad2);
  }
  // estrutura
  px.poly([[4, 24], [20, 24], [18, 20], [6, 20]], P.mad);
  px.hline(5, 21, 14, P.palha2); px.hline(4, 24, 16, P.mad2);
  px.rect(10, 13, 2, 8, P.mad); px.rect(13, 13, 2, 8, P.mad2); px.rect(9, 12, 7, 2, P.mad2);
  if (nivel >= 1) { px.vline(8, 20, 5, P.aco2); px.vline(16, 20, 5, P.aco2); px.set(8, 21, P.aco); px.set(16, 21, P.aco); }
  if (nivel === 2) { px.hline(9, 12, 7, P.ouro); px.vline(12, 4, 8, P.mad2); px.rect(13, 4, 5, 3, P.ver); px.set(13, 5, P.ouro); }
  // rodas
  for (const cx of [7, 17]) { px.circle(cx, 27, 3.4, P.mad2); px.circle(cx, 27, 2.2, nivel ? P.aco2 : P.mad); px.set(cx - 1, 26, P.mad3); px.set(cx - 1, 27, P.palha2); }
  return contorno(px);
}
function sino(px, nivel, ang, ox, oy) {
  // sino desenhado por polígonos girados em torno do pino (ox, oy): sem serrilhado de rotação
  const rot = (x, y) => [ox + x * Math.cos(ang) - y * Math.sin(ang), oy + x * Math.sin(ang) + y * Math.cos(ang)];
  const L = nivel === 0 ? 5 : 6;
  px.poly([[-2, 2], [2, 2], [L - 1, 9], [L, 11], [-L, 11], [-L + 1, 9]].map(([x, y]) => rot(x, y)), P.ouro2);
  px.poly([[-2, 2], [0, 2], [-2, 9], [-L + 1, 10]].map(([x, y]) => rot(x, y)), P.ouro);
  px.poly([[-L, 11], [L, 11], [L, 12], [-L, 12]].map(([x, y]) => rot(x, y)), P.ouro3);
  const [bx, by] = rot(0, 13); px.circle(bx, by, 1.4, P.aco3);
  const [cx, cy] = rot(0, 1); px.rect(cx - 1, cy - 1, 2, 2, P.aco3);
  if (nivel === 2) { const [a1, b1] = rot(-3, 6), [a2, b2] = rot(1, 6); px.line(a1, b1, a2, b2, P.w); }
}
function torreSino(nivel, q) {
  const px = novo(24, 32);
  base(px, nivel);
  const madeira = nivel === 2 ? P.ped : P.mad, madeira2 = nivel === 2 ? P.ped2 : P.mad2;
  px.rect(4, 8, 2, 19, madeira); px.rect(18, 8, 2, 19, madeira); px.vline(5, 8, 19, madeira2); px.vline(19, 8, 19, madeira2);
  px.rect(4, 8, 16, 2, madeira2);
  const tel = nivel === 0 ? P.palha2 : nivel === 1 ? P.tel : '#3b5f9a', tel2 = nivel === 0 ? P.palha3 : nivel === 1 ? P.tel2 : '#263f6a';
  px.poly([[1, 8], [23, 8], [12, 1]], tel);
  for (let y = 3; y < 8; y += 2) px.hline(12 - (y - 1) * 1.5, y, (y - 1) * 3, tel2);
  if (nivel === 2) { px.set(12, 0, P.ouro); px.set(12, 1, P.ouro2); }
  sino(px, nivel, q === 0 ? 0 : q === 1 ? -0.35 : 0.35, 12, 10);
  if (q === 2) { px.set(2, 18, P.w); px.set(1, 20, P.w); px.set(22, 16, P.w); px.set(23, 18, P.w); }
  return contorno(px);
}
function pasMoinho(px, cx, cy, comp, ang, haste, pano, ponta) {
  for (let i = 0; i < 4; i++) {
    const a = ang + (i * Math.PI) / 2, dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx;
    const p = (t, s) => [cx + dx * t + nx * s, cy + dy * t + ny * s];
    px.poly([p(3, 0), p(comp, 0), p(comp, 3.2), p(3, 2.4)], pano);
    px.line(...p(1, 0), ...p(comp, 0), haste);
    px.set(...p(comp, 0), ponta);
  }
}
function torreMoinho(nivel, q) {
  const px = novo(24, 32);
  base(px, nivel);
  const corpo = nivel === 0 ? P.mad : nivel === 1 ? P.cal : P.ped, corpo2 = nivel === 0 ? P.mad2 : nivel === 1 ? P.cal2 : P.ped2;
  px.poly([[7, 28], [17, 28], [15, 12], [9, 12]], corpo);
  px.poly([[13, 28], [17, 28], [15, 12], [13, 12]], corpo2);
  if (nivel === 0) for (let y = 14; y < 28; y += 3) px.hline(8, y, 9, P.mad2);
  if (nivel === 2) for (let y = 15; y < 28; y += 4) for (let x = 8 + (y % 8 === 3 ? 2 : 0); x < 16; x += 4) px.set(x, y, P.ped3);
  px.rect(11, 22, 3, 6, P.mad3); px.set(12, 22, P.mad2);
  px.rect(11, 16, 2, 2, P.vid2);
  const tel = nivel === 2 ? '#3b5f9a' : P.tel, tel2 = nivel === 2 ? '#263f6a' : P.tel2;
  px.poly([[7, 13], [17, 13], [12, 6]], tel); px.poly([[12, 6], [17, 13], [12, 13]], tel2);
  const ang = (q * Math.PI) / 6 + 0.3;
  pasMoinho(px, 12, 10, nivel === 0 ? 9 : 10.5, ang, nivel === 2 ? P.ouro2 : P.mad2, nivel === 2 ? '#fff2d0' : P.w, nivel === 2 ? P.ouro : P.mad3);
  px.circle(12, 10, 1.4, nivel === 2 ? P.ouro : P.mad3);
  return contorno(px);
}
const TORRES = [torreArqueiro, torreCatapulta, torreSino, torreMoinho];
const NOMES_TORRES = ['arqueiro', 'catapulta', 'sino', 'moinho'];
{
  const linhas = TORRES.map((fn) => { const l = []; for (let n = 0; n < 3; n++) for (let q = 0; q < 3; q++) l.push(fn(n, q)); return l; });
  const f = folha('torres', 24, 32, linhas);
  NOMES_TORRES.forEach((nome, r) => {
    const anims = {};
    for (let n = 0; n < 3; n++) {
      const b = r * 9 + n * 3;
      anims['parado' + (n + 1)] = { frames: nome === 'moinho' ? [b, b + 1, b + 2] : [b, b, b + 1, b + 1], fps: nome === 'moinho' ? 6 : 2 };
      anims['ataque' + (n + 1)] = { frames: nome === 'moinho' ? [b, b + 1, b + 2] : [b + 2], fps: 16, loop: nome === 'moinho' };
    }
    manifest['torre_' + nome] = { image: f.image, w: 24, h: 32, ox: 12, oy: 29, anims };
  });
  const clips = [];
  for (const [nome, e] of Object.entries(manifest).filter(([k]) => k.startsWith('torre_'))) for (const [k, a] of Object.entries(e.anims)) clips.push({ name: `${nome.slice(6)}_${k}`, frames: a.frames.map((i) => `torres_${i}`), fps: a.fps, mode: a.loop === false ? 'once' : 'loop' });
  writeFileSync(join(A, 'torres.anim.json'), JSON.stringify({ format: 'gameide-anim', version: 1, atlas: 'assets/torres.atlas.json', clips }, null, 1));
}

// ======================================================================== INIMIGOS (16x16)
function pernas(px, xs, y, q, cor) { xs.forEach((x, i) => { const o = (i + q) % 2 ? 1 : 0; px.vline(x - o, y, 2, cor); px.set(x - o - (o ? 0 : 1), y + 2, cor); }); }
function besouro(q) {
  const px = novo(16, 16), bob = q % 2;
  pernas(px, [4, 7, 10], 12, q, P.aco4);
  px.oval(7.5, 9 - bob * 0.5, 5.5, 4, P.aco2);
  px.oval(7, 8 - bob * 0.5, 4.5, 3, P.aco);
  px.vline(7, 5 - bob, 7, P.aco3);
  px.set(5, 7 - bob, P.w); px.set(9, 7 - bob, P.w); px.set(4, 10 - bob, P.aco3); px.set(10, 10 - bob, P.aco3);
  px.circle(13, 10 - bob, 2.3, P.aco3); px.set(14, 9 - bob, P.olho); px.set(14, 10 - bob, P.brilho);
  px.line(13, 8 - bob, 15, 5 - bob, P.aco4);
  return contorno(px);
}
function grilo(q) {
  const px = novo(16, 16);
  const hop = [0, -2, -3, -1][q];
  // perna traseira de mola
  const pY = 13;
  px.line(4, 9 + hop, 2, 6 + hop, P.cob2); px.line(2, 6 + hop, 3, pY + Math.min(0, hop + 1), P.cob2);
  for (let y = 7 + hop; y < pY + hop * 0.3; y += 2) px.set(3, y, P.aco);
  px.oval(7, 9 + hop, 4.5, 2.6, P.cob); px.hline(4, 8 + hop, 6, '#f6b47e');
  px.vline(9, 11 + hop, 3, P.cob2); px.vline(6, 11 + hop, 2 - hop * 0.5, P.cob2);
  px.circle(11.5, 8 + hop, 2.2, P.cob2); px.set(12, 7 + hop, P.olho);
  px.line(12, 6 + hop, 15, 2 + hop, P.aco3); px.line(11, 6 + hop, 13, 2 + hop, P.aco3);
  return contorno(px);
}
function tatu(q) {
  const px = novo(16, 16), bob = q % 2;
  pernas(px, [4, 6, 10, 12], 13, q, P.fer3);
  px.oval(8, 9 + bob * 0.3, 6.5, 5, P.fer2);
  px.oval(7.5, 8.5, 5.6, 4, P.fer);
  for (const x of [4, 7, 10]) { px.vline(x, 5, 8, P.aco2); px.set(x, 5, P.aco); }
  px.hline(3, 12, 11, P.fer3);
  px.circle(14, 11, 1.8, P.fer2); px.set(15, 11, P.fer3); px.set(14, 10, P.olho);
  px.set(5, 6, P.w);
  return contorno(px);
}
function libelula(q) {
  const px = novo(16, 16);
  const asa = q % 2 ? -1 : 1;
  px.oval(6, 6 - asa * 1.5, 4, 1.6, P.vid); px.oval(9, 6 - asa * 1.5, 3, 1.4, P.vid);
  px.hline(3, 6 - asa * 1.5, 7, P.vid2);
  px.hline(1, 9, 10, P.aco2); px.hline(1, 10, 10, P.aco3);
  for (const x of [3, 6, 9]) px.set(x, 9, P.azul);
  px.circle(12.5, 9.5, 2.3, P.azul); px.set(13, 9, P.olho); px.set(14, 9, P.brilho);
  // hélice na cauda
  if (q % 2) px.vline(0, 7, 5, P.aco); else { px.set(0, 9, P.aco); px.set(0, 10, P.aco); }
  return contorno(px);
}
function engrenagem(px, cx, cy, r, ang, cor, cor2) {
  px.circle(cx, cy, r, cor);
  for (let i = 0; i < 6; i++) { const a = ang + (i * Math.PI) / 3; px.set(cx - 0.5 + Math.cos(a) * (r + 0.8), cy - 0.5 + Math.sin(a) * (r + 0.8), cor); }
  px.circle(cx, cy, Math.max(0.8, r * 0.38), cor2);
}
function lagarta(q) {
  const px = novo(16, 16);
  [3.5, 7.5, 11].forEach((x, i) => engrenagem(px, x, 10 - ((i + q) % 2), 2.6, q * 0.5 + i, i === 2 ? P.verde : '#8fb34a', P.verde2));
  px.circle(13.5, 9, 2, P.verde2); px.set(14, 8, P.olho);
  px.line(14, 7, 15, 4, P.aco3);
  return contorno(px);
}
function filhote(q) {
  const px = novo(16, 16);
  engrenagem(px, 8, 10, 3.2, (q * Math.PI) / 6, '#a8c45a', P.verde2);
  px.set(9, 9, P.olho);
  return contorno(px);
}
const INIMIGOS = { besouro, grilo, tatu, libelula, lagarta, filhote };
{
  const linhas = Object.values(INIMIGOS).map((fn) => { const l = [0, 1, 2, 3].map(fn); l.push(l[0].silhouette(P.w)); return l; });
  const f = folha('inimigos', 16, 16, linhas);
  Object.keys(INIMIGOS).forEach((nome, r) => {
    manifest['inimigo_' + nome] = { image: f.image, w: 16, h: 16, ox: 8, oy: 14, anims: { anda: { frames: [r * 5, r * 5 + 1, r * 5 + 2, r * 5 + 3], fps: nome === 'grilo' ? 12 : 8 }, branco: { frames: [r * 5 + 4], fps: 1 } } };
  });
}

// ======================================================================== CHEFES (32x32)
function gorgulho(q) {
  const px = novo(32, 32), bob = q % 2;
  for (let i = 0; i < 3; i++) { const x = 9 + i * 6, o = (i + q) % 2; px.line(x, 24, x - 2 + o * 2, 29, P.aco4); px.hline(x - 3 + o * 2, 29, 3, P.aco4); }
  px.rect(7, 4 + bob, 4, 8, P.aco3); px.rect(6, 3 + bob, 6, 2, P.aco4); px.set(8, 6 + bob, P.aco2);
  px.oval(15, 18 + bob * 0.5, 12, 8, '#5f7f63'); px.oval(14, 16 + bob * 0.5, 10, 6, '#7fa07a');
  for (const x of [8, 13, 18]) px.vline(x, 11 + bob, 13, '#45624a');
  for (const [x, y] of [[10, 14], [16, 13], [20, 16], [11, 20]]) px.set(x, y + bob, P.brilho);
  px.line(25, 17 + bob, 31, 23 + bob, P.aco3); px.line(25, 18 + bob, 30, 24 + bob, P.aco2);
  px.circle(25, 17 + bob, 3.4, '#45624a'); px.set(26, 16 + bob, P.olho); px.set(27, 16 + bob, P.brilho);
  return contorno(px);
}
function colheitadeira(q) {
  const px = novo(32, 32);
  px.rect(4, 9, 20, 15, '#b84a2a'); px.rect(4, 9, 20, 3, '#d8683a'); px.hline(4, 18, 20, '#8a3220');
  px.rect(7, 4, 9, 6, '#8a3220'); px.rect(8, 5, 7, 4, P.vid2); px.set(9, 5, P.vid);
  px.rect(17, 2, 2, 7, P.aco3);
  for (const cx of [9, 20]) { px.circle(cx, 25, 5, P.aco4); px.circle(cx, 25, 3, P.aco3); px.set(cx + Math.round(Math.cos(q) * 2), 25 + Math.round(Math.sin(q) * 2), P.aco2); }
  // molinete
  px.line(23, 14, 27, 18, P.aco3);
  for (let i = 0; i < 4; i++) { const a = (q * Math.PI) / 8 + (i * Math.PI) / 2; px.line(27, 18, 27 + Math.cos(a) * 5, 18 + Math.sin(a) * 5, P.ouro2); px.set(27 + Math.cos(a) * 5, 18 + Math.sin(a) * 5, P.ouro); }
  px.circle(27, 18, 1.4, P.aco3);
  px.set(14, 14, P.olho); px.set(18, 14, P.olho);
  return contorno(px);
}
function arado(q) {
  const px = novo(32, 32), bob = q % 2;
  // esteira
  px.rect(3, 23, 22, 6, P.aco4); for (let x = 3 + (q % 3); x < 25; x += 3) px.vline(x, 23, 6, P.aco3);
  px.poly([[4, 22 + bob], [22, 22 + bob], [24, 10 + bob], [8, 8 + bob]], P.gelo3);
  px.poly([[8, 8 + bob], [24, 10 + bob], [22, 14 + bob], [7, 13 + bob]], P.gelo2);
  px.hline(8, 9 + bob, 14, P.gelo);
  px.rect(11, 3 + bob, 6, 6, P.gelo3); px.rect(12, 4 + bob, 4, 3, P.vid); px.set(12, 4 + bob, P.w);
  // lâmina do arado
  px.poly([[24, 12 + bob], [31, 28], [24, 28]], P.aco); px.line(24, 12 + bob, 31, 28, P.w);
  for (const x of [6, 10, 15, 19]) { px.vline(x, 22 + bob, 2 + (x % 3), P.gelo); }
  px.set(20, 16 + bob, P.olho); px.set(21, 16 + bob, P.brilho);
  return contorno(px);
}
const CHEFES = { gorgulho, colheitadeira, arado };
{
  const linhas = Object.values(CHEFES).map((fn) => { const l = [0, 1, 2, 3].map(fn); l.push(l[0].silhouette(P.w)); return l; });
  const f = folha('chefes', 32, 32, linhas);
  Object.keys(CHEFES).forEach((nome, r) => {
    manifest['chefe_' + nome] = { image: f.image, w: 32, h: 32, ox: 16, oy: 29, anims: { anda: { frames: [r * 5, r * 5 + 1, r * 5 + 2, r * 5 + 3], fps: 6 }, branco: { frames: [r * 5 + 4], fps: 1 } } };
  });
}

// ======================================================================== PROJÉTEIS E EFEITOS (16x16)
function dardo() { const px = novo(16, 16); px.hline(3, 8, 9, P.palha2); px.hline(4, 7, 2, P.palha); px.hline(4, 9, 2, P.palha); px.set(2, 7, P.ver); px.set(2, 9, P.ver); px.set(12, 8, P.aco); px.set(13, 8, P.aco2); return contorno(px); }
function abobora(q) { const px = novo(16, 16); px.oval(8, 9, 4.6, 4, P.ab); px.vline(q ? 6 : 7, 6, 7, P.ab2); px.vline(q ? 10 : 9, 6, 7, P.ab2); px.set(6, 7, P.ab3); px.set(8 + (q ? 1 : 0), 4, P.caule); px.set(9 + (q ? 1 : 0), 4, P.caule2); return contorno(px); }
function lufada(q) {
  const px = novo(16, 16);
  for (let i = 0; i < 3; i++) { const r = 2 + i * 1.6, a0 = q * 0.9 + i; for (let a = a0; a < a0 + 3.4; a += 0.12) px.set(8 + Math.cos(a) * r * 1.4, 8 + Math.sin(a) * r * 0.8, i === 2 ? '#ffffffaa' : P.w); }
  return px;
}
function estrela5(c = P.ouro, c2 = P.ouro2) { const px = novo(16, 16); const pts = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 2.6 : 6.4, a = -Math.PI / 2 + (i * Math.PI) / 5; pts.push([8 + Math.cos(a) * r, 8.4 + Math.sin(a) * r]); } px.poly(pts, c); px.poly([pts[9], pts[0], pts[1], [8, 8.4]], P.w); px.set(8, 10, c2); px.set(7, 10, c2); return px; }
{
  const tonto = (q) => { const px = novo(16, 16); for (let i = 0; i < 3; i++) { const a = q * 0.8 + (i * Math.PI * 2) / 3; const x = 8 + Math.cos(a) * 5, y = 8 + Math.sin(a) * 2; px.set(x, y, P.ouro); px.set(x + 1, y, P.ouro2); px.set(x, y - 1, P.w); } return px; };
  const linha = [dardo(), abobora(0), abobora(1), lufada(0), lufada(1), lufada(2), tonto(0), tonto(1), tonto(2)];
  const f = folha('projeteis', 16, 16, [linha]);
  manifest.dardo = { image: f.image, w: 16, h: 16, ox: 8, oy: 8, anims: { voa: { frames: [0], fps: 1 } } };
  manifest.abobora = { image: f.image, w: 16, h: 16, ox: 8, oy: 9, anims: { voa: { frames: [1, 2], fps: 10 } } };
  manifest.lufada = { image: f.image, w: 16, h: 16, ox: 8, oy: 8, anims: { voa: { frames: [3, 4, 5], fps: 12 } } };
  manifest.tonto = { image: f.image, w: 16, h: 16, ox: 8, oy: 8, anims: { gira: { frames: [6, 7, 8], fps: 10 } } };
}
{
  const R = rng(77);
  const splat = (q) => { const px = novo(32, 32); const r = [4, 8, 11, 12, 12][q]; const cor = q < 2 ? P.ab3 : q < 4 ? P.ab : P.ab2;
    if (q < 4) px.circle(16, 16, r, cor);
    for (let i = 0; i < 9; i++) { const a = i * 0.7 + q * 0.13, d = r + 2 + R() * 3 + q * 1.5; const s = q < 3 ? 2.2 : 1.4; px.circle(16 + Math.cos(a) * d, 16 + Math.sin(a) * d, s, i % 3 ? P.ab : P.ab2); if (q > 1) px.set(16 + Math.cos(a) * (d + 2), 16 + Math.sin(a) * (d + 2), P.caule); }
    if (q < 3) px.circle(16, 16, r * 0.5, P.w);
    if (q >= 3) for (let i = 0; i < 7; i++) { const a = i * 0.9, d = 4 + i; px.set(16 + Math.cos(a) * d, 16 + Math.sin(a) * d, P.ab3); }
    return px; };
  const poeira = (q) => { const px = novo(16, 16); const r = 2 + q * 1.3; const c = ['#f2e2c4', '#e2cfa8', '#d2bc94cc', '#c8b08888', '#c0a88044'][q]; px.circle(6, 10 - q * 0.5, r * 0.8, c); px.circle(10, 9 - q * 0.5, r, c); px.circle(8, 11, r * 0.7, c); return px; };
  const estalo = (q) => { const px = novo(16, 16); const r = [2, 4, 6, 7][q]; const c = q < 2 ? P.w : q < 3 ? P.ouro : P.ouro2; for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 + (q % 2) * 0.3; px.line(8 + Math.cos(a) * (r - 2), 8 + Math.sin(a) * (r - 2), 8 + Math.cos(a) * r, 8 + Math.sin(a) * r, c); } if (q < 2) px.circle(8, 8, 2 - q, P.w); return px; };
  const fumaca = (q) => { const px = novo(16, 16); const c = ['#e8e8e8ee', '#d4d4d4cc', '#bcbcbc99', '#a8a8a855'][q]; px.circle(8, 8, 2.5 + q * 1.5, c); px.circle(6 + q, 6, 1.5 + q, c); return px; };
  const f1 = folha('efeitos', 32, 32, [[0, 1, 2, 3, 4].map(splat)]);
  manifest.splat = { image: f1.image, w: 32, h: 32, ox: 16, oy: 16, anims: { boom: { frames: [0, 1, 2, 3, 4], fps: 18, loop: false } } };
  const f2 = folha('efeitos-p', 16, 16, [[0, 1, 2, 3, 4].map(poeira), [0, 1, 2, 3].map(estalo), [0, 1, 2, 3].map(fumaca)]);
  manifest.poeira = { image: f2.image, w: 16, h: 16, ox: 8, oy: 10, anims: { puf: { frames: [0, 1, 2, 3, 4], fps: 14, loop: false } } };
  manifest.estalo = { image: f2.image, w: 16, h: 16, ox: 8, oy: 8, anims: { pa: { frames: [5, 6, 7, 8], fps: 20, loop: false } } };
  manifest.fumaca = { image: f2.image, w: 16, h: 16, ox: 8, oy: 8, anims: { sobe: { frames: [10, 11, 12, 13], fps: 6, loop: false } } };
}

// ======================================================================== TEXTURAS DE PARTÍCULAS (assets/fx)
{
  const tx = (w, h, fn) => { const px = novo(w, h); fn(px); return px; };
  tx(4, 4, (p) => p.rect(0, 0, 4, 4, P.w)).save(join(A, 'fx', 'pixel.png'));
  tx(6, 2, (p) => { p.hline(0, 0, 5, P.w); p.hline(1, 1, 5, '#e8e0c8'); }).save(join(A, 'fx', 'palha.png'));
  tx(5, 5, (p) => { p.vline(2, 0, 5, P.w); p.hline(0, 2, 5, P.w); p.set(2, 2, '#e8f4ff'); }).save(join(A, 'fx', 'floco.png'));
  tx(4, 3, (p) => { p.hline(1, 0, 2, P.w); p.hline(0, 1, 4, P.w); p.hline(1, 2, 2, '#e0e0e0'); }).save(join(A, 'fx', 'folha.png'));
  tx(4, 4, (p) => { p.set(1, 0, P.w); p.rect(0, 1, 4, 2, P.w); p.set(2, 3, P.w); }).save(join(A, 'fx', 'petala.png'));
}

// ======================================================================== DECORAÇÃO (pacote com nomes)
function moinhoCorpo(neve) {
  const px = novo(40, 64);
  px.poly([[8, 63], [32, 63], [27, 18], [13, 18]], P.cal); px.poly([[22, 63], [32, 63], [27, 18], [22, 18]], P.cal2);
  for (let y = 22; y < 62; y += 5) for (let x = 12; x < 30; x += 6) px.hline(x + (y % 10 === 2 ? 3 : 0), y, 3, '#d9ccb2');
  px.rect(16, 48, 8, 15, P.mad2); px.rect(17, 49, 6, 14, P.mad); px.circle(20, 49, 3.5, P.mad); px.vline(20, 47, 16, P.mad2); px.set(22, 55, P.ouro);
  for (const [x, y] of [[18, 28], [19, 38]]) { px.rect(x, y, 4, 5, P.mad2); px.rect(x + 1, y + 1, 2, 3, P.vid2); px.set(x + 1, y + 1, P.vid); }
  px.rect(6, 44, 28, 2, P.mad2); px.rect(6, 43, 28, 1, P.mad);
  for (let x = 7; x < 34; x += 3) px.vline(x, 46, 3, P.mad2);
  px.poly([[9, 19], [31, 19], [26, 8], [14, 8]], P.tel); px.poly([[20, 8], [26, 8], [31, 19], [20, 19]], P.tel2);
  for (let y = 10; y < 19; y += 3) px.hline(13 - (y - 10) * 0.4, y, 16 + (y - 10) * 0.8, P.tel2);
  px.rect(17, 4, 6, 5, P.tel2); px.set(20, 3, P.mad3);
  if (neve) { px.poly([[9, 19], [31, 19], [27, 15], [13, 15]], P.w); px.hline(13, 8, 14, P.w); px.hline(6, 42, 28, P.w); for (const x of [12, 19, 26]) px.set(x, 20, P.gelo); }
  return contorno(px);
}
function moinhoPas(q, neve) {
  const g = novo(128, 128);
  // desenhado 2x maior e reduzido, para as pás giradas ficarem limpas
  const ang = (q * Math.PI) / 16;
  for (let i = 0; i < 4; i++) {
    const a = ang + (i * Math.PI) / 2, dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx;
    for (let t = 6; t <= 58; t += 0.5) for (let s = -1.5; s <= 1.5; s += 0.5) g.set(64 + dx * t + nx * s, 64 + dy * t + ny * s, P.mad2);
    for (let t = 16; t <= 58; t += 0.5) for (let s = 2; s <= 15; s += 0.5) {
      const grade = (Math.round(t) % 10 < 2) || s > 13.5;
      g.set(64 + dx * t + nx * s, 64 + dy * t + ny * s, grade ? P.mad : (neve && s > 10 ? P.w : '#f6eedc'));
    }
  }
  g.circle(64, 64, 6, P.mad3); g.circle(64, 64, 3, P.mad);
  const px = g.down(2);
  return contorno(px);
}
function celeiro(neve) {
  const px = novo(56, 48);
  px.rect(6, 18, 44, 29, P.ver); for (let x = 7; x < 50; x += 4) px.vline(x, 18, 29, P.ver2);
  px.poly([[3, 20], [53, 20], [44, 6], [12, 6]], P.tel2); px.poly([[12, 6], [44, 6], [40, 1], [16, 1]], '#6a2a22');
  px.hline(3, 20, 50, P.mad3);
  px.rect(19, 27, 18, 20, P.mad2); px.rect(20, 28, 16, 19, P.mad); px.line(20, 28, 35, 46, P.cal); px.line(35, 28, 20, 46, P.cal); px.rect(19, 27, 18, 1, P.cal); px.vline(27, 28, 19, P.mad3);
  px.rect(24, 10, 8, 7, P.mad3); px.rect(25, 11, 6, 6, P.palha2); px.hline(25, 13, 6, P.palha3);
  for (const x of [9, 41]) { px.rect(x, 25, 6, 5, P.cal); px.rect(x + 1, 26, 4, 3, P.mad3); }
  px.rect(6, 45, 44, 2, P.mad3);
  if (neve) { px.poly([[3, 20], [53, 20], [48, 13], [8, 13]], P.w); px.poly([[12, 6], [44, 6], [40, 1], [16, 1]], P.w); px.hline(7, 47, 42, P.w); }
  return contorno(px);
}
function casa(neve) {
  const px = novo(32, 32);
  px.rect(4, 14, 24, 17, P.cal); px.rect(4, 14, 24, 2, P.cal2);
  px.poly([[1, 15], [31, 15], [24, 4], [8, 4]], P.tel); px.poly([[16, 4], [24, 4], [31, 15], [16, 15]], P.tel2);
  px.rect(21, 1, 3, 5, P.ped2);
  px.rect(13, 21, 6, 10, P.mad); px.set(17, 26, P.ouro);
  px.rect(6, 19, 5, 5, P.mad2); px.rect(7, 20, 3, 3, P.vid2); px.rect(22, 19, 5, 5, P.mad2); px.rect(23, 20, 3, 3, P.vid2);
  if (neve) { px.poly([[1, 15], [31, 15], [27, 10], [5, 10]], P.w); px.hline(8, 4, 16, P.w); }
  return contorno(px);
}
function arvore(est) {
  const px = novo(24, 32);
  px.rect(10, 18, 4, 13, P.mad2); px.vline(11, 18, 13, P.mad); px.line(12, 20, 17, 15, P.mad2);
  const cores = est === 0 ? ['#4f8f34', '#6cae3c', '#9ad05a'] : est === 1 ? ['#b8501e', '#e0782c', '#f6b04a'] : null;
  if (cores) {
    px.circle(12, 11, 9, cores[0]); px.circle(8, 13, 5, cores[0]); px.circle(16, 14, 5, cores[0]);
    px.circle(11, 9, 6.5, cores[1]); px.circle(7, 12, 3, cores[1]); px.circle(15, 11, 4, cores[1]);
    px.circle(9, 7, 3, cores[2]); px.set(15, 8, cores[2]);
    if (est === 0) for (const [x, y] of [[6, 10], [14, 6], [17, 13], [9, 15]]) px.set(x, y, '#ffb6c8');
  } else {
    px.line(12, 18, 6, 8, P.mad2); px.line(12, 16, 18, 6, P.mad2); px.line(9, 13, 4, 11, P.mad2); px.line(15, 11, 20, 10, P.mad2); px.line(12, 18, 12, 4, P.mad2);
    for (const [x, y] of [[6, 7], [18, 5], [12, 3], [4, 10], [20, 9]]) { px.set(x, y, P.w); px.set(x + 1, y, P.w); }
  }
  return contorno(px);
}
function fardo(neve) { const px = novo(16, 12); px.rect(1, 2, 14, 9, P.palha); px.rect(1, 2, 14, 2, '#fbe3a8'); px.hline(1, 9, 14, P.palha2); px.vline(5, 2, 9, P.palha3); px.vline(11, 2, 9, P.palha3); for (const x of [3, 8, 13]) px.set(x, 6, P.palha2); if (neve) px.rect(1, 1, 14, 2, P.w); return contorno(px); }
function poco() { const px = novo(16, 20); px.rect(2, 12, 12, 7, P.ped); px.hline(2, 12, 12, P.cal); px.hline(2, 15, 12, P.ped2); px.vline(3, 3, 9, P.mad2); px.vline(12, 3, 9, P.mad2); px.poly([[0, 4], [16, 4], [8, 0]], P.tel); px.vline(8, 4, 5, P.k2); px.rect(7, 8, 3, 3, P.mad); return contorno(px); }
function pilhaAbobora() { const px = novo(16, 12); for (const [x, y, r] of [[5, 8, 3.4], [11, 8, 3.2], [8, 5, 3]]) { px.oval(x, y, r + 0.6, r, P.ab); px.vline(x - 0.5, y - r + 1, r * 2 - 1, P.ab2); px.set(x, y - r - 0.5, P.caule); } return contorno(px); }
function placa() { const px = novo(16, 16); px.vline(7, 6, 10, P.mad2); px.rect(1, 3, 14, 6, P.mad); px.hline(1, 3, 14, P.palha2); px.hline(3, 5, 10, P.mad3); px.hline(3, 7, 7, P.mad3); return contorno(px); }
function espantalhoDecor() { const px = novo(16, 24); px.vline(7, 8, 16, P.mad2); px.hline(2, 11, 12, P.mad); px.rect(4, 10, 8, 6, P.azul); px.circle(7.5, 6, 3, P.palha); px.rect(3, 2, 9, 2, P.chap2); px.rect(5, 0, 5, 2, P.chap); px.set(6, 6, P.k); px.set(9, 6, P.k); return contorno(px); }
{
  const pas = []; for (let q = 0; q < 8; q++) pas.push({ nome: 'pas_' + q, px: moinhoPas(q, false) });
  const pasN = []; for (let q = 0; q < 8; q++) pasN.push({ nome: 'pasneve_' + q, px: moinhoPas(q, true) });
  const itens = [
    { nome: 'moinho', px: moinhoCorpo(false) }, { nome: 'moinho_neve', px: moinhoCorpo(true) },
    { nome: 'celeiro', px: celeiro(false) }, { nome: 'celeiro_neve', px: celeiro(true) },
    { nome: 'casa', px: casa(false) }, { nome: 'casa_neve', px: casa(true) },
    { nome: 'arvore_primavera', px: arvore(0) }, { nome: 'arvore_outono', px: arvore(1) }, { nome: 'arvore_inverno', px: arvore(2) },
    { nome: 'fardo', px: fardo(false) }, { nome: 'fardo_neve', px: fardo(true) }, { nome: 'poco', px: poco() }, { nome: 'aboboras', px: pilhaAbobora() },
    { nome: 'placa', px: placa() }, { nome: 'espantalho', px: espantalhoDecor() },
    ...pas, ...pasN,
  ];
  const reg = pacote('decor', itens, 512);
  manifest.decor = { image: 'decor.png', regions: reg };
}

// ======================================================================== UI
function painel(fundo, borda, borda2, luz) {
  const px = novo(24, 24);
  px.rect(1, 1, 22, 22, borda); px.rect(3, 3, 18, 18, fundo);
  px.hline(2, 1, 20, luz); px.vline(1, 2, 20, luz); px.hline(2, 22, 20, borda2); px.vline(22, 2, 20, borda2);
  px.hline(3, 3, 18, borda2); px.vline(3, 3, 18, borda2);
  for (const [x, y] of [[2, 2], [21, 2], [2, 21], [21, 21]]) px.set(x, y, P.ouro2);
  px.outline(OUT);
  return px;
}
function botao(cor, cor2, luz, aperto) {
  const px = novo(24, 24);
  const y0 = aperto ? 2 : 1;
  px.rect(1, y0, 22, 21 - (aperto ? 1 : 0), cor2);
  px.rect(1, y0, 22, 18 - (aperto ? 1 : 0), cor);
  px.hline(2, y0, 20, luz); px.vline(1, y0 + 1, 15, luz);
  px.outline(OUT);
  return px;
}
function icone(fn, w = 12, h = 12, sem = false) { const px = novo(w, h); fn(px); if (!sem) px.outline(OUT); return px; }
const ICONES = {
  ic_vida: (p) => { // feixe de trigo
    for (const [x, d] of [[3, -1], [5, 0], [7, 1]]) { p.line(x + d, 1, 5, 10, P.palha2); p.oval(x + d, 2.5, 1.3, 2, P.ouro); }
    p.hline(3, 7, 5, P.ver); p.vline(5, 7, 4, P.palha2);
  },
  ic_farinha: (p) => { p.oval(6, 7.5, 4.6, 4, P.cal); p.rect(4, 1, 4, 3, P.cal2); p.hline(3, 3, 6, P.mad2); p.set(5, 7, P.palha2); p.set(6, 6, P.palha2); p.set(7, 7, P.palha2); p.set(6, 8, P.palha2); },
  ic_onda: (p) => { p.vline(2, 1, 10, P.mad2); p.poly([[3, 1], [11, 3], [3, 6]], P.ver); p.set(4, 2, '#f07a5a'); },
  ic_pausa: (p) => { p.rect(3, 2, 2, 8, P.w); p.rect(7, 2, 2, 8, P.w); },
  ic_play: (p) => { p.poly([[3, 1], [10, 6], [3, 11]], P.w); },
  ic_rapido: (p) => { p.poly([[1, 2], [6, 6], [1, 10]], P.w); p.poly([[6, 2], [11, 6], [6, 10]], P.w); },
  ic_som: (p) => { p.rect(1, 4, 3, 4, P.w); p.poly([[3, 4], [7, 1], [7, 11], [3, 8]], P.w); p.vline(9, 4, 4, P.w); p.vline(11, 2, 8, P.w); },
  ic_mudo: (p) => { p.rect(1, 4, 3, 4, P.w); p.poly([[3, 4], [7, 1], [7, 11], [3, 8]], P.w); p.line(8, 4, 11, 8, P.ver); p.line(11, 4, 8, 8, P.ver); },
  ic_musica: (p) => { p.vline(4, 2, 7, P.w); p.vline(10, 1, 7, P.w); p.line(4, 2, 10, 0, P.w); p.hline(4, 2, 7, P.w); p.oval(3, 9, 2, 1.5, P.w); p.oval(9, 8, 2, 1.5, P.w); },
  ic_cadeado: (p) => { p.rect(2, 5, 8, 6, P.ouro2); p.rect(3, 6, 6, 4, P.ouro); p.ring(6, 5, 3, P.aco2); p.rect(5, 7, 2, 2, P.k); },
  ic_vender: (p) => { p.oval(6, 7, 4.5, 4, P.cal); p.rect(4, 1, 4, 3, P.cal2); p.rect(3, 6, 6, 2, P.ver); },
  ic_melhorar: (p) => { p.poly([[6, 0], [11, 6], [8, 6], [8, 11], [4, 11], [4, 6], [1, 6]], P.verde); p.vline(5, 3, 7, '#a8e070'); },
  ic_fechar: (p) => { p.line(2, 2, 9, 9, P.w); p.line(3, 2, 10, 9, P.w); p.line(9, 2, 2, 9, P.w); p.line(10, 2, 3, 9, P.w); },
  ic_reiniciar: (p) => { for (let a = 0.6; a < 5.6; a += 0.08) { p.set(6 + Math.cos(a) * 4, 6 + Math.sin(a) * 4, P.w); p.set(6 + Math.cos(a) * 3, 6 + Math.sin(a) * 3, P.w); } p.poly([[8, 0], [11, 3], [7, 5]], P.w); },
  ic_mapa: (p) => { p.poly([[1, 2], [4, 1], [8, 2], [11, 1], [11, 10], [8, 11], [4, 10], [1, 11]], P.cal); p.vline(4, 1, 10, P.cal2); p.vline(8, 2, 10, P.cal2); p.set(6, 5, P.ver); p.set(9, 7, P.ver); },
  ic_alvo: (p) => { p.ring(6, 6, 4.5, P.w); p.ring(6, 6, 2, P.w); p.set(5, 5, P.ver); p.set(6, 5, P.ver); p.set(5, 6, P.ver); p.set(6, 6, P.ver); },
  ic_dano: (p) => { p.poly([[6, 0], [8, 4], [12, 4], [9, 7], [10, 11], [6, 9], [2, 11], [3, 7], [0, 4], [4, 4]], P.ver); },
  ic_relogio: (p) => { p.circle(6, 6, 5, P.cal); p.vline(6, 3, 4, P.k); p.hline(6, 6, 3, P.k); },
  ic_voltar: (p) => { p.poly([[1, 6], [6, 1], [6, 4], [11, 4], [11, 8], [6, 8], [6, 11]], P.w); },
  ic_coracao: (p) => { p.circle(4, 4, 3, P.ver); p.circle(8, 4, 3, P.ver); p.poly([[1, 5], [11, 5], [6, 11]], P.ver); p.set(3, 3, P.w); },
};
{
  const itens = [
    { nome: 'painel', px: painel('#f3e2b8', P.mad, P.mad2, '#c08a52') },
    { nome: 'painel_escuro', px: painel('#4a2f1c', P.mad, P.mad2, '#c08a52') },
    { nome: 'botao', px: botao(P.mad, P.mad2, '#c08a52', false) },
    { nome: 'botao_aperto', px: botao(P.mad2, P.mad3, P.mad, true) },
    { nome: 'botao_ouro', px: botao('#e8a830', P.ouro3, P.ouro, false) },
    { nome: 'botao_ouro_aperto', px: botao(P.ouro2, P.ouro3, '#e8a830', true) },
    { nome: 'botao_verde', px: botao('#5a9a38', '#2f5a1f', '#8cc85a', false) },
    { nome: 'botao_off', px: botao('#8a8070', '#5a5448', '#a8a090', false) },
    { nome: 'botao_vermelho', px: botao('#c0483a', '#7a2620', '#e8786a', false) },
    ...Object.entries(ICONES).map(([nome, fn]) => ({ nome, px: icone(fn) })),
    { nome: 'estrela', px: (() => { const p = estrela5(); p.outline(OUT); return p; })() },
    { nome: 'estrela_vazia', px: (() => { const p = estrela5('#7a6650', '#5a4a3a').silhouette('#6a5844'); p.outline(OUT); return p; })() },
    { nome: 'sombra', px: icone((p) => p.oval(8, 3, 8, 3, '#2b1d1466'), 16, 6, true) },
    { nome: 'sombra_g', px: icone((p) => p.oval(16, 5, 16, 5, '#2b1d1466'), 32, 10, true) },
    { nome: 'disco', px: icone((p) => p.circle(32, 32, 32, P.w), 64, 64, true) },
    { nome: 'anel', px: icone((p) => { p.ring(32, 32, 31.5, P.w); p.ring(32, 32, 31, P.w); }, 64, 64, true) },
    { nome: 'selecao', px: icone((p) => { for (const [x, y, dx, dy] of [[0, 0, 1, 1], [17, 0, -1, 1], [0, 17, 1, -1], [17, 17, -1, -1]]) { p.hline(Math.min(x, x + dx * 4), y, 5, P.w); p.vline(x, Math.min(y, y + dy * 4), 5, P.w); } }, 18, 18, true) },
    { nome: 'seta', px: icone((p) => { p.poly([[1, 1], [6, 4], [1, 7]], P.w); }, 8, 8) },
  ];
  manifest.ui = { image: 'ui.png', regions: pacote('ui', itens, 256), nine: { painel: 8, painel_escuro: 8, botao: 7, botao_aperto: 7, botao_ouro: 7, botao_ouro_aperto: 7, botao_verde: 7, botao_off: 7, botao_vermelho: 7 } };
}

// ======================================================================== FONTE 5x7 (maiúsculas, acentos, números)
const GLIFOS = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'], B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'], D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'], F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.####'], H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['###', '.#.', '.#.', '.#.', '.#.', '.#.', '###'], J: ['..###', '...#.', '...#.', '...#.', '#..#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'], L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'], N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'], P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'], R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'], T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'], V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'], X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'], Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  0: ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'], 1: ['.#.', '##.', '.#.', '.#.', '.#.', '.#.', '###'],
  2: ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'], 3: ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  4: ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'], 5: ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  6: ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'], 7: ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  8: ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'], 9: ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  '.': ['.', '.', '.', '.', '.', '.', '#'], ',': ['..', '..', '..', '..', '..', '.#', '#.'], ':': ['.', '.', '#', '.', '.', '#', '.'],
  ';': ['..', '..', '.#', '..', '..', '.#', '#.'], '!': ['#', '#', '#', '#', '#', '.', '#'],
  '?': ['.###.', '#...#', '...#.', '..#..', '..#..', '.....', '..#..'], '-': ['...', '...', '...', '###', '...', '...', '...'],
  '+': ['...', '...', '.#.', '###', '.#.', '...', '...'], '/': ['..#', '..#', '.#.', '.#.', '.#.', '#..', '#..'],
  '(': ['.#', '#.', '#.', '#.', '#.', '#.', '.#'], ')': ['#.', '.#', '.#', '.#', '.#', '.#', '#.'],
  '%': ['##..#', '##.#.', '...#.', '..#..', '.#...', '.#.##', '#..##'], "'": ['#', '#', '.', '.', '.', '.', '.'],
  '"': ['#.#', '#.#', '...', '...', '...', '...', '...'], '×': ['...', '...', '#.#', '.#.', '#.#', '...', '...'],
  '=': ['....', '....', '####', '....', '####', '....', '....'], '<': ['...', '..#', '.#.', '#..', '.#.', '..#', '...'], '>': ['...', '#..', '.#.', '..#', '.#.', '#..', '...'],
  '·': ['.', '.', '.', '#', '.', '.', '.'], '#': ['.#.#.', '#####', '.#.#.', '.#.#.', '#####', '.#.#.', '.....'],
};
const ACENTOS = { 'Á': ['A', 'agudo'], 'À': ['A', 'grave'], 'Â': ['A', 'circ'], 'Ã': ['A', 'til'], 'É': ['E', 'agudo'], 'Ê': ['E', 'circ'], 'Í': ['I', 'agudo'], 'Ó': ['O', 'agudo'], 'Ô': ['O', 'circ'], 'Õ': ['O', 'til'], 'Ú': ['U', 'agudo'], 'Ç': ['C', 'cedilha'] };
{
  const chars = ' ' + Object.keys(GLIFOS).join('') + Object.keys(ACENTOS).join('');
  const CW = 6, CH = 11;
  const px = novo(chars.length * CW, CH);
  const widths = [];
  [...chars].forEach((ch, i) => {
    if (ch === ' ') { widths.push(4); return; }
    let g = GLIFOS[ch], ac = null;
    if (!g) { const [b, a] = ACENTOS[ch]; g = GLIFOS[b]; ac = a; }
    const w = g[0].length;
    g.forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') px.set(i * CW + x, 2 + y, P.w); }));
    const cx = i * CW + Math.floor(w / 2);
    if (ac === 'agudo') { px.set(cx + 1, 0, P.w); px.set(cx, 1, P.w); }
    if (ac === 'grave') { px.set(cx - 1, 0, P.w); px.set(cx, 1, P.w); }
    if (ac === 'circ') { px.set(cx, 0, P.w); px.set(cx - 1, 1, P.w); px.set(cx + 1, 1, P.w); }
    if (ac === 'til') { px.set(cx - 1, 1, P.w); px.set(cx, 0, P.w); px.set(cx + 1, 1, P.w); px.set(cx + 2, 0, P.w); }
    if (ac === 'cedilha') { px.set(cx, 9, P.w); px.set(cx - 1, 10, P.w); }
    widths.push(w + 1);
  });
  salvar(px, 'fonte.png');
  // contorno pré-desenhado (4 vizinhos + sombra em +1,+1), em células 8x13 com 1 px de margem:
  // o jogo desenha 2 vezes por letra (contorno + cor) em vez de 6
  const cont = novo(chars.length * 8, CH + 2);
  for (let i = 0; i < chars.length; i++) for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
    if (!px.a(i * CW + x, y)) continue;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) cont.put(i * 8 + 1 + x + dx, 1 + y + dy, P.k);
  }
  salvar(cont, 'fonte-contorno.png');
  manifest.fonte = { image: 'fonte.png', w: CW, h: CH, chars, widths, topo: 2, contorno: 'fonte-contorno.png' };
}

// ======================================================================== TILESETS POR ESTAÇÃO (8x4 de 16 px)
// 0-15 caminho (máscara N1 L2 S4 O8) · 16-19 lote construível · 20-23 trigal · 24 relva · 25 flores · 26 pedra · 27 arbusto · 28 lago · 29 fardo · 30 cerca · 31 toco
const EST = {
  primavera: { relva: ['#7cbc48', '#5f9e38', '#9cd062'], trigo: ['#f0bf4c', '#d39a30', '#ffe08a', '#a8741e'], terra: ['#c89a68', '#a87848', '#e2bc8a', '#7a5432'], lote: ['#dcc07a', '#b8984e', '#efd898'], agua: ['#5fb6e8', '#3f8fd0', '#b4e6ff'], flor: ['#ff9ec0', '#fff2a0', '#ffffff'], arb: ['#4f8f34', '#6cae3c'] },
  outono: { relva: ['#b4a648', '#8e8032', '#cfc266'], trigo: ['#eaa838', '#c27a22', '#f8cc6a', '#94581a'], terra: ['#b48058', '#8e603c', '#d2a47a', '#6a4428'], lote: ['#d8ae66', '#b08640', '#ecc888'], agua: ['#5aa2c8', '#3a7aa8', '#a8d8ee'], flor: ['#e86a3a', '#f6c04a', '#c84a2a'], arb: ['#b8501e', '#e0782c'] },
  inverno: { relva: ['#e8f0f8', '#c8d6e6', '#ffffff'], trigo: ['#dfe8f2', '#b8c8da', '#ffffff', '#c9a860'], terra: ['#b8a490', '#968270', '#d6c6b2', '#6e5e50'], lote: ['#d8d0c0', '#b4a890', '#eee6d6'], agua: ['#bfe6f5', '#9ccfe8', '#ffffff'], flor: ['#c84a4a', '#ffffff', '#5a8a4a'], arb: ['#3e6a4a', '#5a8a5e'] },
};
function tileset(nome, e, seed) {
  const R = rng(seed);
  const px = novo(128, 64);
  const T = (i) => [(i % 8) * 16, Math.floor(i / 8) * 16];
  const relva = (ox, oy) => { px.rect(ox, oy, 16, 16, e.relva[0]); for (let k = 0; k < 22; k++) { const x = ox + Math.floor(R() * 16), y = oy + Math.floor(R() * 15); px.set(x, y, e.relva[1]); px.set(x, y + 1, R() < 0.5 ? e.relva[1] : e.relva[0]); } for (let k = 0; k < 8; k++) px.set(ox + Math.floor(R() * 16), oy + Math.floor(R() * 16), e.relva[2]); };
  // caminhos
  for (let m = 0; m < 16; m++) {
    const [ox, oy] = T(m);
    relva(ox, oy);
    const dentro = (x, y) => { if (x >= 2 && x <= 13 && y >= 2 && y <= 13) { const cn = (x < 4 && y < 4 && !(m & 8) && !(m & 1)) || (x > 11 && y < 4 && !(m & 2) && !(m & 1)) || (x < 4 && y > 11 && !(m & 8) && !(m & 4)) || (x > 11 && y > 11 && !(m & 2) && !(m & 4)); if (cn) { const dx = x < 4 ? 4 - x : x - 11, dy = y < 4 ? 4 - y : y - 11; return dx + dy <= 2; } return true; }
      if ((m & 1) && y < 2 && x >= 2 && x <= 13) return true; if ((m & 4) && y > 13 && x >= 2 && x <= 13) return true;
      if ((m & 8) && x < 2 && y >= 2 && y <= 13) return true; if ((m & 2) && x > 13 && y >= 2 && y <= 13) return true; return false; };
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (dentro(x, y)) {
      const borda = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const nx = x + dx, ny = y + dy; return nx >= 0 && ny >= 0 && nx < 16 && ny < 16 && !dentro(nx, ny); });
      px.put(ox + x, oy + y, borda ? e.terra[3] : e.terra[0]);
    }
    for (let k = 0; k < 14; k++) { const x = Math.floor(R() * 16), y = Math.floor(R() * 16); if (dentro(x, y) && dentro(x + 1, y) && dentro(x, y + 1) && dentro(x - 1, y) && dentro(x, y - 1)) px.put(ox + x, oy + y, R() < 0.6 ? e.terra[1] : e.terra[2]); }
    for (let k = 0; k < 2; k++) { const x = 4 + Math.floor(R() * 8), y = 4 + Math.floor(R() * 8); px.put(ox + x, oy + y, e.terra[2]); px.put(ox + x + 1, oy + y, e.terra[1]); }
  }
  // lotes construíveis: palha cortada em fileiras, cantos marcados
  for (let v = 0; v < 4; v++) {
    const [ox, oy] = T(16 + v);
    px.rect(ox, oy, 16, 16, e.lote[0]);
    for (let y = 1 + (v % 2); y < 16; y += 3) for (let x = 0; x < 16; x++) if ((x + y + v) % 4 !== 0) px.set(ox + x, oy + y, e.lote[1]);
    for (let k = 0; k < 10; k++) { const x = Math.floor(R() * 16), y = Math.floor(R() * 15); px.set(ox + x, oy + y, e.lote[2]); }
    for (const [x, y, dx, dy] of [[1, 1, 1, 1], [14, 1, -1, 1], [1, 14, 1, -1], [14, 14, -1, -1]]) { px.put(ox + x, oy + y, e.terra[3]); px.put(ox + x + dx, oy + y, e.terra[3]); px.put(ox + x, oy + y + dy, e.terra[3]); }
  }
  // trigal (bloqueado); no inverno, restolho sob a neve
  if (nome === 'inverno') for (let v = 0; v < 4; v++) {
    const [ox, oy] = T(20 + v);
    px.rect(ox, oy, 16, 16, '#e6eef6');
    for (let k = 0; k < 14; k++) { const x = Math.floor(R() * 16), y = Math.floor(R() * 16); px.set(ox + x, oy + y, '#d2deea'); }
    for (let k = 0; k < 4; k++) { const x = Math.floor(R() * 15), y = Math.floor(R() * 14); px.set(ox + x, oy + y + 1, '#ffffff'); px.set(ox + x + 1, oy + y + 1, '#ffffff'); }
    for (let k = 0; k < 5; k++) { const x = 1 + Math.floor(R() * 14), y = 2 + Math.floor(R() * 12); px.vline(ox + x, oy + y, 2, '#c9a860'); px.set(ox + x, oy + y + 2, '#b8c8da'); px.set(ox + x, oy + y - 1, '#ffffff'); }
  }
  else for (let v = 0; v < 4; v++) {
    const [ox, oy] = T(20 + v);
    px.rect(ox, oy, 16, 16, e.trigo[1]);
    for (let k = 0; k < 40; k++) { const x = Math.floor(R() * 16), y = Math.floor(R() * 16); px.set(ox + x, oy + y, e.trigo[3]); }
    const hastes = [];
    for (let k = 0; k < 14; k++) hastes.push([Math.floor(R() * 16), 2 + Math.floor(R() * 13)]);
    hastes.sort((a, b) => a[1] - b[1]);
    for (const [x, y] of hastes) {
      px.vline(ox + x, oy + y, Math.min(4, 16 - y), e.trigo[0]);
      if (y >= 1) { px.set(ox + x, oy + y - 1, e.trigo[2]); px.set(ox + x, oy + y - 2 < oy ? oy : oy + y - 2, e.trigo[2]); }
      px.set(ox + ((x + 1) % 16), oy + y, e.trigo[0]);
    }
  }
  // relva, flores, pedra, arbusto, lago, fardo, cerca, toco
  { const [ox, oy] = T(24); relva(ox, oy); }
  { const [ox, oy] = T(25); relva(ox, oy); for (let k = 0; k < 9; k++) { const x = ox + 1 + Math.floor(R() * 14), y = oy + 1 + Math.floor(R() * 14); px.set(x, y, e.flor[k % 3]); px.set(x, y + 1, e.relva[1]); } }
  { const [ox, oy] = T(26); relva(ox, oy); const s = novo(16, 16); s.oval(8, 10, 6, 4.5, '#a8a29a'); s.oval(7, 9, 4.5, 3, '#c4beb2'); s.set(5, 8, '#e0dace'); s.oval(12, 12, 2.5, 2, '#8a847a'); if (nome === 'inverno') s.oval(7, 7, 4, 1.5, P.w); s.outline(OUT); px.draw(s, ox, oy); }
  { const [ox, oy] = T(27); relva(ox, oy); const s = novo(16, 16); s.circle(8, 9, 6, e.arb[0]); s.circle(6, 7, 3.5, e.arb[1]); s.circle(10, 8, 3, e.arb[1]); if (nome === 'primavera') { s.set(5, 9, '#ff9ec0'); s.set(10, 11, '#ff9ec0'); } if (nome === 'inverno') { s.oval(7, 5, 4, 1.4, P.w); s.set(11, 6, P.w); } s.outline(OUT); px.draw(s, ox, oy); }
  { const [ox, oy] = T(28); relva(ox, oy); const s = novo(16, 16); s.oval(8, 8.5, 7.2, 6.2, e.agua[1]); s.oval(8, 8, 6, 5, e.agua[0]); s.hline(4, 6, 3, e.agua[2]); s.hline(9, 10, 3, e.agua[2]); s.outline(e.terra[3]); px.draw(s, ox, oy); }
  { const [ox, oy] = T(29); relva(ox, oy); const s = fardo(nome === 'inverno'); px.draw(s, ox, oy + 3); }
  { const [ox, oy] = T(30); relva(ox, oy); const s = novo(16, 16); s.rect(0, 6, 16, 2, P.mad); s.rect(0, 10, 16, 2, P.mad); s.hline(0, 6, 16, '#c08a52'); for (const x of [2, 12]) { s.rect(x, 3, 2, 11, P.mad2); s.set(x, 3, '#c08a52'); } if (nome === 'inverno') { s.hline(0, 5, 16, P.w); } s.outline(OUT); px.draw(s, ox, oy); }
  { const [ox, oy] = T(31); relva(ox, oy); const s = novo(16, 16); s.oval(8, 11, 5, 3, P.mad2); s.oval(8, 9, 4.5, 2.2, P.mad); s.ring(8, 9, 2, P.palha2); s.set(8, 9, P.mad2); if (nome === 'inverno') s.oval(8, 8.5, 4, 1.6, P.w); s.outline(OUT); px.draw(s, ox, oy); }
  salvar(px, `tiles-${nome}.png`);
  manifest['tiles_' + nome] = { image: `tiles-${nome}.png`, w: 16, h: 16, ox: 0, oy: 0 };
}
tileset('primavera', EST.primavera, 11);
tileset('outono', EST.outono, 22);
tileset('inverno', EST.inverno, 33);

// ======================================================================== CÉUS (640x160, repetem na horizontal)
function ceu(nome, faixas, colinas, campo, opts = {}) {
  const W = 640, H = 160, R = rng(opts.seed ?? 5);
  const px = novo(W, H);
  // faixas com pontilhado entre elas (sem gradiente liso)
  const n = faixas.length, alt = Math.ceil(110 / n);
  for (let y = 0; y < H; y++) {
    const f = Math.min(n - 1, Math.floor(y / alt)), dentro = y - f * alt;
    for (let x = 0; x < W; x++) {
      let c = faixas[f];
      if (f + 1 < n && dentro >= alt - 4) { const k = dentro - (alt - 4); if (((x + y) % 2 === 0 && k >= 2) || ((x % 2 === 0 && y % 2 === 0) && k < 2)) c = faixas[f + 1]; }
      px.put(x, y, c);
    }
  }
  if (opts.sol) { px.circle(opts.sol[0], opts.sol[1], 13, opts.solCor[1]); px.circle(opts.sol[0], opts.sol[1], 10, opts.solCor[0]); }
  // nuvens
  for (let i = 0; i < opts.nuvens; i++) {
    const cx = (i * W) / opts.nuvens + R() * 50, cy = 18 + R() * 46, s = 0.7 + R() * 0.7;
    const parte = (dx) => { for (const [ax, ay, r] of [[0, 0, 9], [10, 3, 7], [-10, 3, 7], [4, -5, 7], [18, 6, 5], [-17, 6, 4]]) { for (const off of [-W, 0, W]) { px.circle(cx + off + (ax + dx) * s, cy + ay * s + 1, r * s, opts.nuvemSombra); } } };
    parte(0);
    for (const [ax, ay, r] of [[0, -1, 9], [10, 2, 7], [-10, 2, 7], [4, -6, 7], [18, 5, 5], [-17, 5, 4]]) for (const off of [-W, 0, W]) px.circle(cx + off + ax * s, cy + ay * s, r * s * 0.92, opts.nuvem);
  }
  // colinas: camadas com moinhos distantes
  colinas.forEach((cor, k) => {
    const base = 104 + k * 14;
    const per = [2, 3, 5][k % 3], amp = [10, 7, 5][k % 3];
    const yAt = (x) => base - amp * (0.6 + 0.4 * Math.sin((x / W) * Math.PI * 2 * per + k * 1.7)) - 3 * Math.sin((x / W) * Math.PI * 2 * (per * 3 + 1));
    for (let x = 0; x < W; x++) { const y0 = Math.round(yAt(x)); for (let y = y0; y < H; y++) px.put(x, y, cor); }
    if (k < 2) {
      const qt = k === 0 ? 4 : 3;
      for (let i = 0; i < qt; i++) {
        const mx = Math.round(((i + 0.3 + k * 0.4) * W) / qt + R() * 40) % W, my = Math.round(yAt(mx));
        const alto = k === 0 ? 14 : 20, larg = k === 0 ? 3 : 4, cc = opts.moinhoCor[k];
        for (let y = 0; y < alto; y++) { const w = Math.round(larg - (y / alto) * (larg - 1.5)); px.rect(mx - w, my - y, w * 2, 1, cc); }
        const hx = mx, hy = my - alto, comp = k === 0 ? 8 : 11, a0 = R() * 2;
        for (let j = 0; j < 4; j++) { const a = a0 + (j * Math.PI) / 2; for (let t = 0; t <= comp; t += 0.5) { px.set(hx + Math.cos(a) * t, hy + Math.sin(a) * t, cc); if (t > 3) px.set(hx + Math.cos(a) * t - Math.sin(a) * 1.5, hy + Math.sin(a) * t + Math.cos(a) * 1.5, cc); } }
      }
    }
    if (k === colinas.length - 1 && opts.arvores) for (let i = 0; i < 18; i++) { const tx = Math.floor(R() * W), ty = Math.round(yAt(tx)); px.circle(tx, ty - 3, 3 + R() * 2.5, opts.arvores); }
  });
  // faixa de campo que encontra o mapa
  for (let y = 146; y < H; y++) for (let x = 0; x < W; x++) px.put(x, y, campo[0]);
  for (let x = 0; x < W; x += 1) { const h = 2 + Math.floor((Math.sin(x * 0.9) + 1) * 1.5 + R() * 2); px.vline(x, 146 - h, h, (x % 3) ? campo[0] : campo[1]); if (R() < 0.3) px.set(x, 146 - h - 1, campo[2]); }
  salvar(px, `ceu-${nome}.png`);
  manifest['ceu_' + nome] = { image: `ceu-${nome}.png`, w: W, h: H, ox: 0, oy: 0, topo: faixas[0] };
}
ceu('primavera', ['#8fd0f8', '#a6dcfa', '#bfe7fb', '#d6f0fb', '#e8f7f6'], ['#a8cf88', '#86b866', '#6ea24e'], ['#f0bf4c', '#d39a30', '#ffe08a'], { nuvens: 6, nuvem: '#ffffff', nuvemSombra: '#d8ecf6', sol: [500, 34], solCor: ['#fff6c8', '#fffbe6'], moinhoCor: ['#8eb8a8', '#6e9a80'], arvores: '#5e9a44', seed: 3 });
ceu('outono', ['#f2a860', '#f6bc74', '#f9cf8e', '#fbe0aa', '#fcecc4'], ['#d89a6a', '#bc7c48', '#a2643a'], ['#eaa838', '#c27a22', '#f8cc6a'], { nuvens: 5, nuvem: '#fff0dc', nuvemSombra: '#f2c8a0', sol: [120, 78], solCor: ['#ffe2a0', '#fff0c8'], moinhoCor: ['#b88064', '#9a6448'], arvores: '#c0602a', seed: 8 });
ceu('inverno', ['#a8bcd4', '#b8cadf', '#c8d7e8', '#d8e3ef', '#e6eef6'], ['#d8e2ee', '#c2d0e0', '#aebfd2'], ['#e8f0f8', '#c8d6e6', '#ffffff'], { nuvens: 7, nuvem: '#f4f8fc', nuvemSombra: '#c6d2e2', moinhoCor: ['#93a6be', '#7a8ea8'], arvores: '#6f8a7a', seed: 13 });

// ======================================================================== LOGO (título)
{
  const F = manifest.fonte;
  const fonte = (() => { /* reusa os glifos */ return null; })();
  void fonte;
  const texto = (px, s, x0, y0, esc, cor) => {
    let x = x0;
    for (const ch of s) {
      if (ch === ' ') { x += 4 * esc; continue; }
      let g = GLIFOS[ch], ac = null;
      if (!g) { const [b, a] = ACENTOS[ch]; g = GLIFOS[b]; ac = a; }
      g.forEach((row, y) => [...row].forEach((c, xx) => { if (c === '#') px.rect(x + xx * esc, y0 + y * esc, esc, esc, cor(y)); }));
      const w = g[0].length, cx = x + Math.floor(w / 2) * esc;
      if (ac === 'til') { for (const [dx, dy] of [[-1, 1], [0, 0], [1, 1], [2, 0]]) px.rect(cx + dx * esc, y0 - (2 - dy) * esc, esc, esc, cor(0)); }
      x += (w + 1) * esc;
    }
    return x;
  };
  const medir = (s, esc) => { let w = 0; for (const ch of s) { if (ch === ' ') { w += 4 * esc; continue; } const g = GLIFOS[ch] ?? GLIFOS[ACENTOS[ch][0]]; w += (g[0].length + 1) * esc; } return w - esc; };
  const W = 300, H = 92;
  const px = novo(W, H);
  const l1 = 'GUARDIÕES', l2 = 'DO MOINHO';
  const e1 = 4, e2 = 3;
  const x1 = Math.round((W - medir(l1, e1)) / 2), x2 = Math.round((W - medir(l2, e2)) / 2);
  const ouro = (y) => (y < 2 ? '#fff0a8' : y < 4 ? P.ouro : P.ouro2);
  const creme = (y) => (y < 3 ? '#fffaf0' : '#f3e2b8');
  // sombra deslocada
  const sombra = novo(W, H);
  texto(sombra, l1, x1, 14, e1, () => P.mad3); texto(sombra, l2, x2, 56, e2, () => P.mad3);
  px.draw(sombra, 2, 3);
  texto(px, l1, x1, 14, e1, ouro); texto(px, l2, x2, 56, e2, creme);
  px.outline(P.mad3); px.outline(OUT);
  // ramos de trigo nas laterais da segunda linha
  for (const [bx, dir] of [[x2 - 30, 1], [x2 + medir(l2, e2) + 30, -1]]) {
    for (let i = 0; i < 4; i++) { const y = 60 + i * 4; px.line(bx, y + 10, bx + dir * 18, y + 2, P.palha2); px.oval(bx + dir * (6 + i * 4), y + 5 - i, 2.2, 1.4, P.ouro); }
  }
  salvar(px, 'logo.png');
  manifest.logo = { image: 'logo.png', w: W, h: H, ox: W / 2, oy: 0 };
  void F;
}

// ======================================================================== ÍCONE DO APP (Android)
{
  const g = novo(96, 96);
  for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) g.put(x, y, y < 58 ? (y < 20 ? '#8fd0f8' : y < 40 ? '#a6dcfa' : '#c4e8fb') : y < 66 ? '#d39a30' : '#f0bf4c');
  for (let x = 0; x < 96; x += 3) g.vline(x, 54 + (x % 2), 5, '#f0bf4c');
  const corpo = moinhoCorpo(false); g.draw(corpo, 28, 30);
  const pas = moinhoPas(1, false); g.draw(pas, 16, 6);
  g.save(join(ROOT, 'Android', 'Resources', 'Drawable', 'Icon.png'));
  const grande = novo(192, 192);
  for (let y = 0; y < 192; y++) for (let x = 0; x < 192; x++) grande.put(x, y, g.get(x >> 1, y >> 1));
  grande.save(join(ROOT, 'docs', 'icone-192.png'));
}

writeFileSync(join(A, 'manifest.json'), JSON.stringify(manifest, null, 1));
console.log('arte gerada em assets/ (' + Object.keys(manifest).length + ' entradas no manifesto)');
