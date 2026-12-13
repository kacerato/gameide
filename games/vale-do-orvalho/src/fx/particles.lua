-- Carrega efeitos .particles.json (formato do editor de partículas da GameIDE) como
-- ParticleSystem do LÖVE. Campo extra "quadros" = "atlas#clipe" usa os quadros de um clipe
-- de animação como textura (ex.: gotas e flocos da arte de clima); sem ele, pixel branco.
local Assets = require 'src.core.assets'

local P = { cache = {} }

local function color(hex)
  hex = hex:gsub('#', '')
  local r, g, b = tonumber(hex:sub(1, 2), 16), tonumber(hex:sub(3, 4), 16), tonumber(hex:sub(5, 6), 16)
  local a = #hex >= 8 and tonumber(hex:sub(7, 8), 16) or 255
  return r / 255, g / 255, b / 255, a / 255
end

local pixel
local function pixelImage()
  if not pixel then
    local d = love.image.newImageData(1, 1)
    d:setPixel(0, 0, 1, 1, 1, 1)
    pixel = love.graphics.newImage(d)
    pixel:setFilter('nearest', 'nearest')
  end
  return pixel
end

function P.def(path)
  local d = P.cache[path]
  if not d then d = Assets.readJson(path) P.cache[path] = d end
  return d
end

--- cria um sistema a partir do arquivo; retorna { ps, blend, def }
function P.new(path)
  local d = P.def(path)
  local tex, quads = pixelImage(), nil
  if d.quadros then
    local atlasName, clip = d.quadros:match('^(.-)#(.+)$')
    local ok, an = pcall(Assets.anim, atlasName)
    if ok and an.clips[clip] then
      local at = Assets.atlas(an.atlas)
      tex = at.image
      quads = {}
      for _, f in ipairs(an.clips[clip].frames) do if at.frames[f] then quads[#quads + 1] = at.frames[f].quad end end
    end
  elseif d.texture and d.texture ~= '' and love.filesystem.getInfo(d.texture) then
    tex = Assets.image(d.texture)
  end
  local ps = love.graphics.newParticleSystem(tex, d.maxParticles or 200)
  if quads and #quads > 0 then ps:setQuads(quads) end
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
  ps:setRotation(d.rotation[1], d.rotation[2])
  ps:setSpin(d.spin[1], d.spin[2])
  local cs = {}
  for i, c in ipairs(d.colors or { '#ffffffff' }) do
    if i > 8 then break end
    local r, g, b, a = color(c)
    cs[#cs + 1] = r cs[#cs + 1] = g cs[#cs + 1] = b cs[#cs + 1] = a
  end
  ps:setColors((table.unpack or unpack)(cs))
  local area = d.area or {}
  if area.distribution and area.distribution ~= 'none' then
    ps:setEmissionArea(area.distribution == 'ellipse' and 'ellipse' or area.distribution, area.dx or 0, area.dy or 0)
  end
  if d.emissionRate and d.emissionRate > 0 then ps:start() end
  return { ps = ps, blend = d.blend or 'alpha', def = d }
end

function P.draw(sys, x, y)
  love.graphics.setBlendMode(sys.blend == 'add' and 'add' or 'alpha')
  love.graphics.setColor(1, 1, 1, 1)
  love.graphics.draw(sys.ps, x or 0, y or 0)
  love.graphics.setBlendMode('alpha')
end

return P
