-- Carregamento de assets por NOME. A arte final (assets/<nome>.*) tem prioridade sobre
-- a temporária (assets/tmp/<nome>.*), então a troca de arte não exige mudar código.
local json = require 'src.lib.json'

local A = { atlases = {}, anims = {}, images = {}, sounds = {}, missing = {} }

local function exists(p) return love.filesystem.getInfo(p) ~= nil end

function A.readJson(path)
  local s = love.filesystem.read(path)
  if not s then error('arquivo não encontrado: ' .. path) end
  return json.decode(s)
end

function A.image(path)
  local img = A.images[path]
  if not img then
    img = love.graphics.newImage(path)
    img:setFilter('nearest', 'nearest')
    A.images[path] = img
  end
  return img
end

local function resolve(name, ext)
  -- nomes com pasta ('mundo/arvores', 'tmp/objetos') são caminhos relativos a assets/
  if name:find('/', 1, true) then
    local p = 'assets/' .. name .. ext
    if exists(p) then return p end
    return nil
  end
  for _, dir in ipairs({ 'assets/', 'assets/tmp/', 'assets/ui/' }) do
    local p = dir .. name .. ext
    if exists(p) then return p end
  end
end

--- Atlas no formato gameide-atlas. Retorna { image, frames = { nome = {quad, w, h} }, list = {...} }
function A.atlas(name)
  local at = A.atlases[name]
  if at then return at end
  local path = resolve(name, '.atlas.json')
  if not path then error('atlas não encontrado: ' .. name) end
  local data = A.readJson(path)
  local img = A.image(data.image)
  local iw, ih = img:getDimensions()
  at = { name = name, image = img, frames = {}, list = {}, path = path }
  for i, f in ipairs(data.frames or {}) do
    local fr = { quad = love.graphics.newQuad(f.x, f.y, f.w, f.h, iw, ih), w = f.w, h = f.h, x = f.x, y = f.y, name = f.name, index = i }
    at.frames[f.name] = fr
    at.list[i] = fr
  end
  A.atlases[name] = at
  return at
end

function A.hasAtlas(name)
  if A.atlases[name] then return true end
  return resolve(name, '.atlas.json') ~= nil
end

function A.frame(atlasName, frame)
  local at = A.atlas(atlasName)
  local f = at.frames[frame]
  if not f and not A.missing[atlasName .. ':' .. tostring(frame)] then
    A.missing[atlasName .. ':' .. tostring(frame)] = true
    print('[assets] frame ausente: ' .. atlasName .. ':' .. tostring(frame))
  end
  return at, f
end

--- desenha um frame: ox/oy em fração do tamanho (0.5,1 = base centralizada)
function A.draw(atlasName, frame, x, y, ax, ay, sx, sy, r)
  local at, f = A.frame(atlasName, frame)
  if not f then
    love.graphics.rectangle('line', x - 4, y - 8, 8, 8)
    return
  end
  sx = sx or 1
  love.graphics.draw(at.image, f.quad, math.floor(x + 0.5), math.floor(y + 0.5), r or 0, sx, sy or sx, (ax or 0) * f.w, (ay or 0) * f.h)
end

--- "atlas:frame" -> desenha
function A.drawRef(ref, x, y, ax, ay, sx, sy)
  local at, fr = ref:match('^([^:]+):(.+)$')
  if not at then at, fr = 'itens', ref end
  A.draw(at, fr, x, y, ax, ay, sx, sy)
end

--- Clipes de animação (.anim.json). Retorna { clipName = {frames = {frame...}, fps, mode}, atlas = nome }
function A.anim(name)
  local an = A.anims[name]
  if an then return an end
  local path = resolve(name, '.anim.json')
  if not path then error('animação não encontrada: ' .. name) end
  local data = A.readJson(path)
  local atlasName = data.atlas:match('^assets/(.+)%.atlas%.json$') or data.atlas:match('([^/]+)%.atlas%.json$')
  an = { atlas = atlasName, clips = {} }
  for _, c in ipairs(data.clips or {}) do an.clips[c.name] = { frames = c.frames, fps = c.fps or 8, mode = c.mode or 'loop' } end
  A.anims[name] = an
  return an
end

function A.sound(name, kind)
  if A.sounds[name] ~= nil then return A.sounds[name] or nil end
  local src = false
  for _, ext in ipairs({ '.ogg', '.wav', '.mp3' }) do
    local p = 'assets/audio/' .. name .. ext
    if exists(p) then
      local ok, s = pcall(love.audio.newSource, p, kind or 'static')
      if ok then src = s end
      break
    end
  end
  A.sounds[name] = src
  return src or nil
end

--- fonte pixel (image font) gerada em assets/tmp/fonte.png
function A.font()
  if A._font then return A._font end
  local path = require('src.core.manifest').fontImage()
  local glyphs = love.filesystem.read((path:gsub('%.png$', '.txt')))
  local ok, f = pcall(love.graphics.newImageFont, path, glyphs, 1)
  if not ok then
    print('[assets] fonte pixel indisponível: ' .. tostring(f))
    f = love.graphics.newFont(8)
  end
  f:setFilter('nearest', 'nearest')
  f:setLineHeight(1)
  A._font = f
  return f
end

return A
