-- Carregamento de imagens, atlas (.atlas.json do editor de atlas), fonte, partículas (.particles.json),
-- shader (.glsl do editor de shaders) e sons.
local json = require 'src.lib.json'

local A = { imgs = {}, atlases = {}, sons = {}, defsParticulas = {} }

function A.json(path)
  local s = love.filesystem.read(path)
  if not s then error('arquivo não encontrado: ' .. path) end
  return json.decode(s)
end

function A.img(path)
  local i = A.imgs[path]
  if not i then
    i = love.graphics.newImage(path)
    i:setFilter('nearest', 'nearest')
    A.imgs[path] = i
  end
  return i
end

--- atlas por nome: assets/img/<nome>.atlas.json -> { img, q = {nome = {quad, w, h}} }
function A.atlas(nome)
  local a = A.atlases[nome]
  if a then return a end
  local d = A.json('assets/img/' .. nome .. '.atlas.json')
  local img = A.img(d.image)
  local iw, ih = img:getDimensions()
  a = { img = img, q = {} }
  for _, f in ipairs(d.frames) do
    a.q[f.name] = { quad = love.graphics.newQuad(f.x, f.y, f.w, f.h, iw, ih), w = f.w, h = f.h }
  end
  A.atlases[nome] = a
  return a
end

--- desenha um quadro de atlas com origem no centro (ox, oy opcionais em px do quadro)
function A.quadro(atlas, nome, x, y, r, sx, sy, ox, oy)
  local a = A.atlas(atlas)
  local f = a.q[nome]
  if not f then return end
  love.graphics.draw(a.img, f.quad, x, y, r or 0, sx or 1, sy or sx or 1, ox or f.w / 2, oy or f.h / 2)
end

function A.tamanho(atlas, nome)
  local f = A.atlas(atlas).q[nome]
  return f and f.w or 0, f and f.h or 0
end

function A.fonte()
  if not A._fonte then
    local glifos = love.filesystem.read('assets/fonte.txt')
    A._fonte = love.graphics.newImageFont('assets/fonte.png', glifos, 1)
    A._fonte:setFilter('nearest', 'nearest')
  end
  return A._fonte
end

function A.shader(path)
  A.shaders = A.shaders or {}
  if A.shaders[path] == nil then
    local ok, sh = pcall(love.graphics.newShader, (love.filesystem.read(path)))
    A.shaders[path] = ok and sh or false
    if not ok then print('shader ' .. path .. ': ' .. tostring(sh)) end
  end
  return A.shaders[path] or nil
end

---------------------------------------------------------------- partículas
local function cor(hex)
  hex = hex:gsub('#', '')
  local a = #hex >= 8 and tonumber(hex:sub(7, 8), 16) or 255
  return tonumber(hex:sub(1, 2), 16) / 255, tonumber(hex:sub(3, 4), 16) / 255, tonumber(hex:sub(5, 6), 16) / 255, a / 255
end

local pixel
local function imgPixel()
  if not pixel then
    local d = love.image.newImageData(1, 1)
    d:setPixel(0, 0, 1, 1, 1, 1)
    pixel = love.graphics.newImage(d)
  end
  return pixel
end

--- cria um ParticleSystem a partir de um .particles.json (formato do editor de partículas da IDE)
function A.particulas(nome)
  local path = 'assets/particulas/' .. nome .. '.particles.json'
  local d = A.defsParticulas[path]
  if not d then d = A.json(path) A.defsParticulas[path] = d end
  local tex = imgPixel()
  if d.texture and d.texture ~= '' and love.filesystem.getInfo(d.texture) then tex = A.img(d.texture) end
  local ps = love.graphics.newParticleSystem(tex, d.maxParticles or 100)
  ps:setEmissionRate(d.emissionRate or 0)
  ps:setEmitterLifetime(d.emitterLifetime or -1)
  ps:setParticleLifetime(d.lifetime[1], d.lifetime[2])
  ps:setSpeed(d.speed[1], d.speed[2])
  ps:setDirection(math.rad(d.direction or 0))
  ps:setSpread(math.rad(d.spread or 0))
  local gx, gy = d.gravity and d.gravity.x or 0, d.gravity and d.gravity.y or 0
  ps:setLinearAcceleration(gx, gy, gx, gy)
  ps:setRadialAcceleration(d.radialAcceleration[1], d.radialAcceleration[2])
  ps:setTangentialAcceleration(d.tangentialAcceleration[1], d.tangentialAcceleration[2])
  ps:setLinearDamping(d.linearDamping or 0, d.linearDamping or 0)
  ps:setSizes((table.unpack or unpack)(d.sizes or { 1 }))
  ps:setSizeVariation(d.sizeVariation or 0)
  ps:setRotation(math.rad(d.rotation[1]), math.rad(d.rotation[2]))
  ps:setSpin(math.rad(d.spin[1]), math.rad(d.spin[2]))
  local cs = {}
  for i, c in ipairs(d.colors or { '#ffffffff' }) do
    if i > 8 then break end
    local r, g, b, a = cor(c)
    cs[#cs + 1] = r cs[#cs + 1] = g cs[#cs + 1] = b cs[#cs + 1] = a
  end
  ps:setColors((table.unpack or unpack)(cs))
  local area = d.area or {}
  if area.distribution and area.distribution ~= 'none' then
    ps:setEmissionArea(area.distribution, area.dx or 0, area.dy or 0)
  end
  if (d.emissionRate or 0) > 0 then ps:start() else ps:stop() end
  return ps, d.blend or 'alpha'
end

---------------------------------------------------------------- sons
function A.som(nome)
  local s = A.sons[nome]
  if s == nil then
    local path = 'assets/sons/' .. nome .. '.wav'
    if love.filesystem.getInfo(path) then
      local ok, src = pcall(love.audio.newSource, path, 'static')
      s = ok and src or false
    else
      s = false
    end
    A.sons[nome] = s
  end
  return s or nil
end

return A
