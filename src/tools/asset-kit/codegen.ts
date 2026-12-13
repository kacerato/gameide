import { AUDIO_RE, FONT_RE, IMAGE_RE, dirOf, stem } from './io';

export type FrameworkKind = 'love' | 'solar' | 'monogame' | 'other';

export type AssetKind =
  | 'image' | 'pixel' | 'atlas' | 'anim' | 'tilemap' | 'tiled' | 'particles' | 'audio' | 'sfx'
  | 'font' | 'bmfont' | 'shader' | 'scene' | 'code' | 'data' | 'other';

export function assetKind(rel: string): AssetKind {
  const p = rel.toLowerCase();
  if (p.endsWith('.pixel.json')) return 'pixel';
  if (p.endsWith('.atlas.json')) return 'atlas';
  if (p.endsWith('.anim.json')) return 'anim';
  if (p.endsWith('.tilemap.json')) return 'tilemap';
  if (p.endsWith('.tmx') || p.endsWith('.tmj')) return 'tiled';
  if (p.endsWith('.particles.json')) return 'particles';
  if (p.endsWith('.sfx.json')) return 'sfx';
  if (p.endsWith('.scene.json')) return 'scene';
  if (IMAGE_RE.test(p)) return 'image';
  if (AUDIO_RE.test(p)) return 'audio';
  if (FONT_RE.test(p)) return 'font';
  if (p.endsWith('.fnt')) return 'bmfont';
  if (/\.(glsl|frag|vert|fs|vs|shader|fx|hlsl)$/.test(p)) return 'shader';
  if (/\.(lua|cs|csx)$/.test(p)) return 'code';
  if (/\.(json|xml|txt|csv|md|yml|yaml)$/.test(p)) return 'data';
  return 'other';
}

/** Lua module path for require(): assets/hero_quads.lua -> assets.hero_quads */
export function luaRequire(rel: string): string { return rel.replace(/\.lua$/, '').replace(/\//g, '.'); }
export function varName(rel: string): string {
  const s = stem(rel).replace(/[^A-Za-z0-9_]/g, '_');
  return /^[0-9]/.test(s) ? '_' + s : s || 'asset';
}
function pascal(rel: string): string { const v = varName(rel); return v.charAt(0).toUpperCase() + v.slice(1); }
/** MonoGame content name: path without extension (Content.Load). */
function contentName(rel: string): string { return rel.replace(/^Content\//i, '').replace(/\.[^/.]+$/, ''); }
function sib(rel: string, name: string): string { const d = dirOf(rel); return d ? d + '/' + name : name; }

/** derived files written by the exporters (kept in one place so the panel can find them) */
export const exported = {
  atlasLove: (rel: string) => sib(rel, `${stem(rel)}_quads.lua`),
  atlasSolar: (rel: string) => sib(rel, `${stem(rel)}_sheet.lua`),
  atlasMono: (rel: string) => sib(rel, `${stem(rel)}_atlas.json`),
  atlasPng: (rel: string) => sib(rel, `${stem(rel)}.png`),
  particlesLove: (rel: string) => sib(rel, `${stem(rel)}_particles.lua`),
  particlesSolar: (rel: string) => sib(rel, `${stem(rel)}_emitter.json`),
  tilemapLua: (rel: string) => sib(rel, `${stem(rel)}_map.lua`),
  tilemapLove: (rel: string) => sib(rel, `${stem(rel)}_love.lua`),
  tilemapSolar: (rel: string) => sib(rel, `${stem(rel)}_solar.lua`),
  tilemapTiled: (rel: string) => sib(rel, `${stem(rel)}.tmj`),
  animLove: (rel: string) => sib(rel, `${stem(rel)}_anim.lua`),
};

/** "copy loading code" for an asset, according to the active framework. */
export function loadCode(fw: FrameworkKind, rel: string): string {
  const kind = assetKind(rel);
  const v = varName(rel);
  if (fw === 'love' || fw === 'other') {
    switch (kind) {
      case 'image': return `local ${v} = love.graphics.newImage("${rel}")\n-- love.draw: love.graphics.draw(${v}, x, y)`;
      case 'pixel': return `-- exporte o PNG no editor de pixel art e carregue:\nlocal ${v} = love.graphics.newImage("${sib(rel, stem(rel) + '.png')}")\n${v}:setFilter("nearest", "nearest")`;
      case 'atlas': return `local ${v} = require("${luaRequire(exported.atlasLove(rel))}")\n-- love.draw: love.graphics.draw(${v}.image, ${v}.quads["nome_do_frame"], x, y)`;
      case 'anim': return `local ${v} = require("${luaRequire(exported.animLove(rel))}")\nlocal anim = ${v}.new("idle")\n-- love.update: anim:update(dt)\n-- love.draw:   anim:draw(x, y)`;
      case 'tilemap': case 'tiled': return `-- exporte "LÖVE (sem bibliotecas)" no editor de tilemap\nlocal ${v} = require("${luaRequire(exported.tilemapLove(rel))}")\n-- love.draw: ${v}.draw()\n-- colisão: ${v}.solidAt(x, y)   objetos: ${v}.findObjects("spawn")\n-- (ou use STI com ${exported.tilemapLua(rel)})`;
      case 'particles': return `local ${v} = require("${luaRequire(exported.particlesLove(rel))}")\nlocal ps = ${v}.new()\n-- love.update: ps:update(dt)\n-- love.draw:   love.graphics.draw(ps, x, y)`;
      case 'audio': return `local ${v} = love.audio.newSource("${rel}", "static")\n${v}:play()`;
      case 'sfx': return `-- exporte o WAV no gerador de efeitos e carregue:\nlocal ${v} = love.audio.newSource("${sib(rel, stem(rel) + '.wav')}", "static")`;
      case 'font': return `local ${v} = love.graphics.newFont("${rel}", 16)\nlove.graphics.setFont(${v})`;
      case 'bmfont': return `local ${v} = love.graphics.newFont("${rel}")\nlove.graphics.setFont(${v})`;
      case 'shader': return `local ${v} = love.graphics.newShader("${rel}")\n-- love.draw: love.graphics.setShader(${v}) ... love.graphics.setShader()`;
      case 'code': return /\.lua$/.test(rel) ? `local ${v} = require("${luaRequire(rel)}")` : `// ${rel}`;
      case 'scene': return `-- use o código gerado pelo editor de cenas para ${rel}`;
      default: return `local data = love.filesystem.read("${rel}")`;
    }
  }
  if (fw === 'solar') {
    switch (kind) {
      case 'image': return `local ${v} = display.newImage("${rel}")\n${v}.x, ${v}.y = display.contentCenterX, display.contentCenterY`;
      case 'pixel': return `display.setDefault("magTextureFilter", "nearest")\nlocal ${v} = display.newImage("${sib(rel, stem(rel) + '.png')}")`;
      case 'atlas': return `local sheetInfo = require("${luaRequire(exported.atlasSolar(rel))}")\nlocal ${v} = graphics.newImageSheet(sheetInfo.image, sheetInfo:getSheet())\nlocal img = display.newImage(${v}, sheetInfo:getFrameIndex("nome_do_frame"))`;
      case 'anim': return `local sheetInfo = require("${luaRequire(exported.atlasSolar(rel.replace(/\.anim\.json$/, '.atlas.json')))}")\nlocal sheet = graphics.newImageSheet(sheetInfo.image, sheetInfo:getSheet())\nlocal sequences = require("${luaRequire(sib(rel, stem(rel) + '_sequences.lua'))}")\nlocal ${v} = display.newSprite(sheet, sequences)\n${v}:setSequence("idle")\n${v}:play()`;
      case 'tilemap': case 'tiled': return `-- exporte "Solar2D (display groups)" no editor de tilemap\nlocal ${v} = require("${luaRequire(exported.tilemapSolar(rel))}")\nlocal mapGroup = ${v}.new()\n-- colisão: ${v}.solidAt(x, y)   objetos: ${v}.findObjects("spawn")`;
      case 'particles': return `local json = require("json")\nlocal params = json.decodeFile(system.pathForFile("${exported.particlesSolar(rel)}", system.ResourceDirectory))\nlocal ${v} = display.newEmitter(params)\n${v}.x, ${v}.y = display.contentCenterX, display.contentCenterY`;
      case 'audio': return `local ${v} = audio.loadSound("${rel}")\naudio.play(${v})`;
      case 'sfx': return `local ${v} = audio.loadSound("${sib(rel, stem(rel) + '.wav')}")\naudio.play(${v})`;
      case 'font': return `local ${v} = native.newFont("${rel.replace(/\.(ttf|otf)$/i, '')}", 24)\nlocal txt = display.newText({ text = "Olá", font = ${v}, fontSize = 24 })`;
      case 'bmfont': return `-- fontes bitmap (.fnt) precisam de uma biblioteca (ex.: bmf.lua)\nlocal bmf = require("bmf")\nlocal ${v} = bmf.loadFont("${rel}")`;
      case 'shader': return `-- Solar2D usa efeitos de kernel:\nlocal kernel = require("${luaRequire(sib(rel, stem(rel) + '_kernel.lua'))}")\ngraphics.defineEffect(kernel)\nobj.fill.effect = "filter.custom.${v}"`;
      case 'code': return /\.lua$/.test(rel) ? `local ${v} = require("${luaRequire(rel)}")` : `-- ${rel}`;
      default: return `local path = system.pathForFile("${rel}", system.ResourceDirectory)`;
    }
  }
  // MonoGame
  switch (kind) {
    case 'image': case 'pixel': return `// via Content Pipeline (adicione ao Content.mgcb):\nTexture2D ${v} = Content.Load<Texture2D>("${contentName(kind === 'pixel' ? sib(rel, stem(rel) + '.png') : rel)}");\n// ou direto do arquivo:\n// var ${v} = Texture2D.FromFile(GraphicsDevice, "${rel}");`;
    case 'atlas': return `// ${exported.atlasMono(rel)} contém { image, frames: { nome: {x,y,w,h} } }\nvar json = File.ReadAllText("${exported.atlasMono(rel)}");\nvar ${v} = System.Text.Json.JsonSerializer.Deserialize<AtlasData>(json);\nvar tex = Texture2D.FromFile(GraphicsDevice, ${v}.image);\n// spriteBatch.Draw(tex, pos, ${v}.frames["nome"].ToRectangle(), Color.White);`;
    case 'anim': return `var json = File.ReadAllText("${rel}");\n// clips: { name, frames[], fps, mode } — avance o frame com gameTime.ElapsedGameTime`;
    case 'tilemap': case 'tiled': return `// mapa no formato Tiled JSON (MonoGame.Extended.Tiled ou leitor próprio)\nvar json = File.ReadAllText("${exported.tilemapTiled(rel)}");`;
    case 'particles': return `// parâmetros do emissor em JSON (use com seu sistema de partículas / MonoGame.Extended.Particles)\nvar ${v} = System.Text.Json.JsonSerializer.Deserialize<ParticleParams>(File.ReadAllText("${rel}"));`;
    case 'audio': case 'sfx': return `SoundEffect ${v} = Content.Load<SoundEffect>("${contentName(kind === 'sfx' ? sib(rel, stem(rel) + '.wav') : rel)}");\n${v}.Play();`;
    case 'font': return `// crie um .spritefont apontando para ${rel} no Content.mgcb\nSpriteFont ${v} = Content.Load<SpriteFont>("${contentName(rel)}");`;
    case 'bmfont': return `// BMFont: use MonoGame.Extended (BitmapFont) ou um leitor .fnt\nvar ${v} = Content.Load<BitmapFont>("${contentName(rel)}");`;
    case 'shader': return `// converta para .fx (HLSL) e adicione ao Content.mgcb\nEffect ${v} = Content.Load<Effect>("${contentName(rel)}");`;
    default: return `var ${pascal(rel)} = File.ReadAllText("${rel}");`;
  }
}
