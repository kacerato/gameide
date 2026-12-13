-- Ator animado a partir de um .anim.json (clipes "<acao>_<direcao>", como a cartógrafa).
local Assets = require 'src.core.assets'
local U = require 'src.lib.util'

local Actor = U.class()

--- clipes = tradução opcional de nomes { parada = 'parado', ... } (vem do manifesto)
function Actor:init(animName, clipes)
  self.animName = animName
  self.clipes = clipes or {}
  self.anim = Assets.anim(animName)
  self.clip, self.t, self.done = nil, 0, false
end

function Actor:play(name, restart)
  self.clipes = self.clipes or {} -- objetos criados antes de um hot reload não têm o campo
  local acao, dir = name:match('^(.-)_(%a+)$')
  if acao and self.clipes[acao] then name = self.clipes[acao] .. '_' .. dir end
  if not self.anim.clips[name] then
    -- fallback: parada/andar da mesma direção
    local dir = name:match('_(%a+)$') or 'sul'
    local parada = (self.clipes.parada or 'parada') .. '_' .. dir
    name = self.anim.clips[parada] and parada or next(self.anim.clips)
  end
  if self.clip ~= name or restart then self.clip, self.t, self.done = name, 0, false end
end

function Actor:update(dt)
  local c = self.anim.clips[self.clip]
  if not c then return end
  self.t = self.t + dt
  if c.mode == 'once' and self.t * c.fps >= #c.frames then self.done = true end
end

function Actor:frameIndex()
  local c = self.anim.clips[self.clip]
  if not c then return 1 end
  local i = math.floor(self.t * c.fps)
  if c.mode == 'once' or self.forceOnce then return math.min(i, #c.frames - 1) + 1 end
  if c.mode == 'pingpong' then local n = #c.frames * 2 - 2 i = i % math.max(1, n) if i >= #c.frames then i = n - i end return i + 1 end
  return (i % #c.frames) + 1
end

function Actor:frameName()
  local c = self.anim.clips[self.clip]
  return c and c.frames[self:frameIndex()]
end

--- progresso 0..1 de um clipe tocado uma vez
function Actor:progress(fpsOverride)
  local c = self.anim.clips[self.clip]
  if not c then return 1 end
  return U.clamp(self.t * (fpsOverride or c.fps) / #c.frames, 0, 1)
end

function Actor:draw(x, y, sx, sy)
  local f = self:frameName()
  if f then Assets.draw(self.anim.atlas, f, x, y, 0.5, 1, sx, sy) end
end

return Actor
