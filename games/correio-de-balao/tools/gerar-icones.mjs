// Ícones do app (Android: Icon-*dpi.png na raiz do projeto, como o Solar2D espera).
//   node games/correio-de-balao/tools/gerar-icones.mjs
// Balão coral sobre céu do amanhecer, em pixel art ampliada sem suavização.
import { Pixels, lerPng, mix, dither } from './px.mjs';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const folha = lerPng(readFileSync(join(RAIZ, 'assets', 'balao.png')));
const atlas = JSON.parse(readFileSync(join(RAIZ, 'assets', 'balao.atlas.json'), 'utf8'));
const f = atlas.frames.find((q) => q.name === 'coral_0');

// base de 48×48: céu em faixas, nuvens embaixo, balão no centro
const base = new Pixels(48, 48);
const ceu = [0x7d6bb3, 0xc58bb5, 0xf6a6a0, 0xffd0a8];
for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) {
  const t = (y / 48) * (ceu.length - 1), i = Math.min(ceu.length - 2, Math.floor(t)), k = t - i;
  base.set(x, y, dither(x, y, k) ? ceu[i + 1] : ceu[i]);
}
for (let x = 0; x < 48; x++) {
  const topo = 38 + Math.round(Math.sin(x * 0.45) * 2 + Math.sin(x * 0.9) * 1);
  for (let y = topo; y < 48; y++) base.set(x, y, y === topo ? 0xfffdf8 : mix(0xfff0e6, 0xf7d0c6, (y - topo) / 10));
}
for (let j = 0; j < f.h; j++) for (let i = 0; i < f.w; i++) {
  const v = folha.get(f.x + i, f.y + j);
  if (v & 255) base.d[(j + 1) * 48 + (i + 7)] = v;
}
const TAM = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
for (const [nome, px] of Object.entries(TAM)) {
  const o = new Pixels(px, px);
  for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) o.d[y * px + x] = base.d[Math.floor((y * 48) / px) * 48 + Math.floor((x * 48) / px)];
  o.save(join(RAIZ, `Icon-${nome}.png`));
}
console.log('ícones gerados');
