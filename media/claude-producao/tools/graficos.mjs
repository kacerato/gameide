// Gráficos dos vídeos (títulos, painéis, lower-thirds, molduras) desenhados em HTML/CSS
// com as fontes da própria IDE e renderizados em PNG transparente pelo Edge.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const ROOT = path.resolve(import.meta.dirname, '..');
const REPO = path.resolve(ROOT, '..', '..');
const FS = path.join(REPO, 'node_modules', '@fontsource');
const font = (f) => pathToFileURL(path.join(FS, f)).href;
const brand = (f) => pathToFileURL(path.join(REPO, 'public', 'brand', f)).href;

export const C = { ink: '#101320', panel: '#191e2e', raised: '#242c40', line: '#2b3349', lineStrong: '#414d67', text: '#f3f6ff', dim: '#b4bed5', brand: '#5ef2be', amber: '#ffbb62', love: '#e95fa0', solar: '#ff9a3c', mono: '#ff6a3d' };

const BASE_CSS = `
@font-face{font-family:Atk;src:url(${font('atkinson-hyperlegible/files/atkinson-hyperlegible-latin-400-normal.woff2')});font-weight:400}
@font-face{font-family:Atk;src:url(${font('atkinson-hyperlegible/files/atkinson-hyperlegible-latin-700-normal.woff2')});font-weight:700}
@font-face{font-family:Atk;src:url(${font('atkinson-hyperlegible/files/atkinson-hyperlegible-latin-ext-400-normal.woff2')});font-weight:400;unicode-range:U+0100-024F}
@font-face{font-family:Mono;src:url(${font('jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2')});font-weight:400}
@font-face{font-family:Mono;src:url(${font('jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2')});font-weight:700}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:transparent;font-family:Atk,sans-serif;color:${C.text};-webkit-font-smoothing:antialiased}
.step{clip-path:polygon(0 12px,6px 12px,6px 6px,12px 6px,12px 0,calc(100% - 12px) 0,calc(100% - 12px) 6px,calc(100% - 6px) 6px,calc(100% - 6px) 12px,100% 12px,100% calc(100% - 12px),calc(100% - 6px) calc(100% - 12px),calc(100% - 6px) calc(100% - 6px),calc(100% - 12px) calc(100% - 6px),calc(100% - 12px) 100%,12px 100%,12px calc(100% - 6px),6px calc(100% - 6px),6px calc(100% - 12px),0 calc(100% - 12px))}
.pix{image-rendering:pixelated}
`;

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** painel lateral (layout com o celular à esquerda) */
export function side({ title, kicker, bullets = [], accent = C.brand, w = 1920, h = 1080, x = 860, y = null, width = 960 }) {
  const items = bullets.map((b) => `<li><i style="background:${accent}"></i><span>${esc(b)}</span></li>`).join('');
  return { w, h, html: `<style>${BASE_CSS}
  .p{position:absolute;left:${x}px;${y == null ? 'top:50%;transform:translateY(-50%)' : `top:${y}px`};width:${width}px}
  .k{font:700 30px Atk;color:${accent};margin-bottom:14px;letter-spacing:.01em}
  .t{font:700 74px/1.04 Atk;color:${C.text};text-shadow:0 4px 0 rgba(0,0,0,.35)}
  .bar{display:flex;gap:6px;margin:26px 0 30px}.bar b{height:10px;background:${accent}}.bar b:nth-child(1){width:64px}.bar b:nth-child(2){width:22px;opacity:.7}.bar b:nth-child(3){width:10px;opacity:.45}
  ul{list-style:none;display:flex;flex-direction:column;align-items:flex-start;gap:18px}
  li{display:flex;align-items:flex-start;gap:20px;font:400 38px/1.25 Atk;color:${C.text};background:rgba(16,19,32,.82);padding:16px 26px 18px 22px;border-left:0}
  li i{flex:none;width:14px;height:14px;margin-top:16px}
  </style><div class="p">${kicker ? `<div class="k">${esc(kicker)}</div>` : ''}<div class="t">${esc(title)}</div><div class="bar"><b></b><b></b><b></b></div><ul>${items}</ul></div>` };
}

/** cartão de capítulo, centralizado sobre o fundo */
export function chapter({ title, sub, num, accent = C.brand, w = 1920, h = 1080, icon }) {
  return { w, h, html: `<style>${BASE_CSS}
  .c{position:absolute;left:50%;top:46%;transform:translate(-50%,-50%);text-align:center;width:1500px}
  .box{display:inline-block;background:rgba(16,19,32,.9);padding:46px 84px 52px;border:3px solid ${C.line}}
  .n{font:700 32px Atk;color:${accent};margin-bottom:12px}
  .t{font:700 104px/1.05 Atk}
  .s{font:400 42px/1.3 Atk;color:${C.dim};margin-top:20px}
  .bar{display:flex;gap:8px;justify-content:center;margin-top:30px}.bar b{height:12px;background:${accent}}.bar b:nth-child(1){width:12px;opacity:.45}.bar b:nth-child(2){width:28px;opacity:.7}.bar b:nth-child(3){width:96px}.bar b:nth-child(4){width:28px;opacity:.7}.bar b:nth-child(5){width:12px;opacity:.45}
  ${icon ? '.ic{width:96px;height:96px;margin:0 auto 22px;image-rendering:pixelated}' : ''}
  </style><div class="c"><div class="box step">${icon ? `<img class="ic" src="${icon}">` : ''}${num ? `<div class="n">${esc(num)}</div>` : ''}<div class="t">${esc(title)}</div>${sub ? `<div class="s">${esc(sub)}</div>` : ''}<div class="bar"><b></b><b></b><b></b><b></b><b></b></div></div></div>` };
}

/** lower-third (canto inferior esquerdo ou direito) */
export function lower({ title, sub, accent = C.brand, w = 1920, h = 1080, x = 860, y = 900 }) {
  return { w, h, html: `<style>${BASE_CSS}
  .l{position:absolute;left:${x}px;top:${y}px;display:flex;align-items:stretch}
  .a{width:14px;background:${accent}}
  .b{background:rgba(16,19,32,.94);padding:14px 30px 16px 24px;border:2px solid ${C.line};border-left:0}
  .t{font:700 40px Atk}.s{font:400 28px Atk;color:${C.dim};margin-top:4px}
  </style><div class="l"><div class="a"></div><div class="b"><div class="t">${esc(title)}</div>${sub ? `<div class="s">${esc(sub)}</div>` : ''}</div></div>` };
}

/** selo pequeno (ex.: velocidade acelerada) */
export function badge({ w = 1920, h = 1080, x, y, text, accent = C.amber }) {
  return { w, h, html: `<style>${BASE_CSS}.b{position:absolute;left:${x}px;top:${y}px;background:${accent};color:${C.ink};font:700 28px Atk;padding:6px 16px 8px}</style><div class="b step">${esc(text)}</div>` };
}

/** moldura de celular (tela transparente). rect = área da tela */
export function phone({ w = 1920, h = 1080, rect, radius = 44, bezel = 18 }) {
  const [x, y, sw, sh] = rect; const land = sw > sh;
  const cam = land ? `left:${x - bezel / 2 - 5}px;top:${y + sh / 2 - 5}px` : `left:${x + sw / 2 - 5}px;top:${y - bezel / 2 - 5}px`;
  return { w, h, html: `<style>${BASE_CSS}
  .ph{position:absolute;left:${x - bezel}px;top:${y - bezel}px;width:${sw + 2 * bezel}px;height:${sh + 2 * bezel}px;border-radius:${radius + bezel}px;
      border:${bezel}px solid #0a0c15;box-shadow:0 0 0 3px #2b3349, 0 0 0 5px #0a0c15, 0 30px 60px rgba(0,0,0,.55)}
  .in{position:absolute;inset:-1px;border-radius:${radius}px;box-shadow:inset 0 0 0 2px rgba(0,0,0,.6)}
  .cam{position:absolute;${cam};width:10px;height:10px;border-radius:50%;background:#1d2232;box-shadow:inset 0 0 0 2px #2b3349}
  .btn{position:absolute;background:#2b3349;border-radius:3px;${land ? `left:${x + sw * 0.18}px;top:${y - bezel - 9}px;width:90px;height:6px` : `left:${x + sw + bezel + 3}px;top:${y + sh * 0.2}px;width:6px;height:90px`}}
  </style><div class="ph"><div class="in"></div></div><div class="cam"></div><div class="btn"></div>` };
}

/** máscara da tela (branco = visível) para arredondar os cantos do vídeo */
export function mask({ sw, sh, radius = 44 }) {
  return { w: sw, h: sh, opaque: true, html: `<style>html,body{background:#000}div{width:${sw}px;height:${sh}px;border-radius:${radius}px;background:#fff}</style><div></div>` };
}

/** cartão de lupa (moldura do recorte ampliado) */
export function zoomFrame({ w = 1920, h = 1080, rect, label, accent = C.brand }) {
  const [x, y, zw, zh] = rect;
  return { w, h, html: `<style>${BASE_CSS}
  .z{position:absolute;left:${x - 10}px;top:${y - 10}px;width:${zw + 20}px;height:${zh + 20}px;border:10px solid ${accent};box-shadow:0 24px 50px rgba(0,0,0,.5)}
  .lb{position:absolute;left:${x - 10}px;top:${y + zh + 10}px;background:${accent};color:${C.ink};font:700 30px Atk;padding:8px 18px 10px}
  </style><div class="z"></div>${label ? `<div class="lb">${esc(label)}</div>` : ''}` };
}

/** retângulo de destaque desenhado sobre a tela do celular */
export function highlight({ w = 1920, h = 1080, rect, accent = C.brand }) {
  const [x, y, rw, rh] = rect;
  return { w, h, html: `<style>.r{position:absolute;left:${x - 4}px;top:${y - 4}px;width:${rw + 8}px;height:${rh + 8}px;border:4px solid ${accent};border-radius:10px;box-shadow:0 0 0 3px rgba(16,19,32,.7)}</style><div class="r"></div>` };
}

/** logo grande (abertura/encerramento) */
export function logo({ w = 1920, h = 1080, sub, scale = 1, y = 0.42 }) {
  return { w, h, html: `<style>${BASE_CSS}
  .c{position:absolute;left:50%;top:${y * 100}%;transform:translate(-50%,-50%);text-align:center}
  .lg{width:${Math.round(1100 * scale)}px;image-rendering:pixelated;filter:drop-shadow(0 10px 0 rgba(0,0,0,.35))}
  .s{font:700 ${Math.round(46 * scale)}px Atk;color:${C.text};margin-top:${Math.round(34 * scale)}px;text-shadow:0 4px 0 rgba(0,0,0,.4)}
  </style><div class="c"><img class="lg" src="${brand('logo.svg')}">${sub ? `<div class="s">${esc(sub)}</div>` : ''}</div>` };
}

/** encerramento com chamada para ação */
export function cta({ w = 1920, h = 1080, title, lines = [], scale = 1 }) {
  return { w, h, html: `<style>${BASE_CSS}
  .c{position:absolute;left:50%;top:40%;transform:translate(-50%,-50%);text-align:center;width:${1500 * scale}px}
  .lg{width:${Math.round(760 * scale)}px;image-rendering:pixelated}
  .t{font:700 ${64 * scale}px/1.1 Atk;margin-top:${40 * scale}px}
  .row{display:flex;gap:${22 * scale}px;justify-content:center;margin-top:${36 * scale}px;flex-wrap:wrap}
  .b{background:${C.brand};color:${C.ink};font:700 ${36 * scale}px Atk;padding:${18 * scale}px ${34 * scale}px ${20 * scale}px}
  .b.o{background:rgba(16,19,32,.92);color:${C.text};border:3px solid ${C.lineStrong}}
  </style><div class="c"><img class="lg" src="${brand('logo.svg')}"><div class="t">${esc(title)}</div><div class="row">${lines.map((l, i) => `<div class="b step ${i ? 'o' : ''}">${esc(l)}</div>`).join('')}</div></div>` };
}

/** faixa de título no topo (Shorts) */
export function topBand({ w = 1080, h = 1920, title, sub, accent = C.brand, y = 70 }) {
  return { w, h, html: `<style>${BASE_CSS}
  .c{position:absolute;left:0;right:0;top:${y}px;text-align:center}
  .t{display:inline-block;font:700 64px/1.1 Atk;background:rgba(16,19,32,.92);padding:16px 34px 20px;border-bottom:8px solid ${accent}}
  .s{font:700 40px Atk;color:${C.text};margin-top:16px;text-shadow:0 3px 0 rgba(0,0,0,.6)}
  </style><div class="c"><div class="t step">${esc(title)}</div>${sub ? `<div class="s">${esc(sub)}</div>` : ''}</div>` };
}

/** miniatura do YouTube (1280×720), com imagem de fundo e recorte de tela */
export function thumb({ bg, shot, title, tag, accent = C.brand, extra = '' }) {
  return { w: 1280, h: 720, opaque: true, html: `<style>${BASE_CSS}
  body{width:1280px;height:720px;overflow:hidden;position:relative;background:${C.ink}}
  .bg{position:absolute;inset:0;width:1280px;height:720px;object-fit:cover;image-rendering:pixelated;filter:brightness(.8)}
  .ph{position:absolute;right:70px;top:40px;width:300px;height:640px;border:12px solid #0a0c15;border-radius:40px;box-shadow:0 0 0 3px #2b3349,0 20px 50px rgba(0,0,0,.6);overflow:hidden;transform:rotate(4deg)}
  .ph img{width:100%;height:100%;object-fit:cover;object-position:top}
  .tt{position:absolute;left:56px;top:70px;width:820px}
  .tag{display:inline-block;background:${accent};color:${C.ink};font:700 40px Atk;padding:8px 22px 12px;margin-bottom:22px}
  .t{font:700 96px/1.0 Atk;color:#fff;text-shadow:0 6px 0 rgba(0,0,0,.55),0 0 30px rgba(0,0,0,.5)}
  .lg{position:absolute;left:56px;bottom:46px;width:330px;image-rendering:pixelated;filter:drop-shadow(0 4px 0 rgba(0,0,0,.5))}
  </style>${bg ? `<img class="bg" src="${bg}">` : ''}${shot ? `<div class="ph"><img src="${shot}"></div>` : ''}<div class="tt">${tag ? `<div class="tag step">${esc(tag)}</div>` : ''}<div class="t">${title}</div></div><img class="lg" src="${brand('logo.svg')}">${extra}` };
}

/** renderiza [{out, w, h, html, opaque}] em PNG */
export async function render(specs, { force = false } = {}) {
  const todo = specs.filter((s) => force || !fs.existsSync(s.out) || (s.hash && readHash(s.out) !== s.hash));
  if (!todo.length) return;
  const b = await chromium.launch({ channel: 'msedge', headless: true });
  const pg = await b.newPage();
  for (const s of todo) {
    await pg.setViewportSize({ width: s.w, height: s.h });
    const tmp = path.join(ROOT, 'build', 'gfx_tmp.html');
    fs.writeFileSync(tmp, `<!doctype html><meta charset="utf-8"><body style="width:${s.w}px;height:${s.h}px;overflow:hidden">${s.html}</body>`);
    await pg.goto(pathToFileURL(tmp).href);
    await pg.evaluate(() => document.fonts.ready);
    await pg.waitForTimeout(60);
    fs.mkdirSync(path.dirname(s.out), { recursive: true });
    await pg.screenshot({ path: s.out, omitBackground: !s.opaque });
    if (s.hash) fs.writeFileSync(s.out + '.hash', s.hash);
  }
  await b.close();
}
function readHash(f) { try { return fs.readFileSync(f + '.hash', 'utf8'); } catch { return null; } }
