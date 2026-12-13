-- Clima visível: chuva, tempestade (com relâmpagos), neve, folhas de outono/vento e vaga-lumes
-- nas noites quentes. Sistemas de partículas em espaço de tela, definidos em assets/particulas/.
local Particles = require 'src.fx.particles'
local Manifest = require 'src.core.manifest'
local Screen = require 'src.core.screen'
local State = require 'src.game.state'
local Clock = require 'src.game.clock'
local Events = require 'src.core.events'

local W = { sys = {}, flash = 0, nextBolt = 8, active = {} }

local function sys(name)
  local s = W.sys[name]
  if s == nil then
    local path = Manifest.particulas(name)
    local ok, r = pcall(Particles.new, path)
    if not ok then print('[clima] ' .. tostring(r)) r = false end
    s = r
    W.sys[name] = s
  end
  return s or nil
end

--- quais efeitos valem agora (mapa externo)
local function wanted(map)
  local list = {}
  if not map or map.props.interior or map.props.caverna or map.props.mina then return list end
  local g = State.current
  local est = State.estacao()
  if g.clima == 'chuva' then list.chuva = true end
  if g.clima == 'tempestade' then list.tempestade = true end
  if g.clima == 'neve' then list.neve = true end
  if est == 'outono' or g.clima == 'vento' then list.folhas = true end
  local h = Clock.hora()
  if est == 'verao' and h >= 20 and g.clima == 'sol' then list.vaga_lumes = true end
  return list
end

function W.update(dt, map)
  local want = wanted(map)
  for name in pairs(want) do
    local s = sys(name)
    if s and not W.active[name] then
      W.active[name] = true
      s.ps:start()
      -- pré-aquece para a chuva já estar caindo ao entrar no mapa
      for _ = 1, 30 do s.ps:update(1 / 30) end
    end
  end
  for name in pairs(W.active) do
    local s = sys(name)
    if not want[name] then s.ps:stop() end
    s.ps:update(dt)
    if not want[name] and s.ps:getCount() == 0 then W.active[name] = nil end
  end
  -- relâmpagos
  if want.tempestade then
    W.nextBolt = W.nextBolt - dt
    if W.nextBolt <= 0 then
      W.flash = 1
      W.nextBolt = 6 + love.math.random() * 9
      Events.emit('som', 'trovao')
    end
  end
  W.flash = math.max(0, W.flash - dt * 2.5)
end

local ORIGEM = {
  chuva = function() return Screen.w / 2, -8 end,
  tempestade = function() return Screen.w / 2 - 30, -8 end,
  neve = function() return Screen.w / 2, -6 end,
  folhas = function() return -10, Screen.h / 2 end,
  vaga_lumes = function() return Screen.w / 2, Screen.h / 2 end,
}

function W.draw()
  for name in pairs(W.active) do
    local s = sys(name)
    local x, y = ORIGEM[name]()
    Particles.draw(s, x, y)
  end
  if W.flash > 0 then
    love.graphics.setColor(1, 1, 0.95, W.flash * 0.55)
    love.graphics.rectangle('fill', 0, 0, Screen.w, Screen.h)
    love.graphics.setColor(1, 1, 1, 1)
  end
end

function W.reset() for name in pairs(W.active) do local s = sys(name) if s then s.ps:reset() end end W.active = {} end

return W
