-- Relógio: 1 minuto de jogo = 0,7 s reais (dia das 6h às 2h ≈ 14 min). Estações de 28 dias.
-- O relógio anda em passos de 10 minutos (como o mostrador) e para em menus e diálogos.
local State = require 'src.game.state'
local Events = require 'src.core.events'
local U = require 'src.lib.util'

local C = {
  SEG_POR_MIN = 0.7,
  INICIO = 6 * 60,
  FIM = 26 * 60,       -- 2h da manhã: desmaio
  DIAS_ESTACAO = 28,
  acc = 0,
  paused = false,
  speed = 1,
}

C.CLIMA_CHANCES = {
  primavera = { sol = 60, chuva = 30, tempestade = 5, nublado = 15 },
  verao = { sol = 70, chuva = 15, tempestade = 10, nublado = 10 },
  outono = { sol = 50, chuva = 30, tempestade = 5, nublado = 20, vento = 10 },
  inverno = { sol = 40, neve = 45, nublado = 15 },
}

function C.update(dt)
  if C.paused then return end
  local g = State.current
  C.acc = C.acc + dt * C.speed
  local step = C.SEG_POR_MIN * 10
  while C.acc >= step do
    C.acc = C.acc - step
    local before = g.minutos
    g.minutos = g.minutos + 10
    Events.emit('minuto', g.minutos, before)
    if math.floor(g.minutos / 60) ~= math.floor(before / 60) then Events.emit('hora', math.floor(g.minutos / 60)) end
    if g.minutos >= C.FIM then Events.emit('desmaio') break end
  end
end

function C.hora() return State.current.minutos / 60 end
function C.texto() return U.hhmm(State.current.minutos) end

--- escurecimento 0..1 (para o filtro de noite). Interiores e cavernas tratam isso à parte.
function C.noite()
  local h = C.hora()
  if h < 6.5 then return U.clamp((6.5 - h) / 1.5, 0, 0.75) end
  if h < 17.5 then return 0 end
  if h < 21 then return U.clamp((h - 17.5) / 3.5, 0, 1) * 0.72 end
  return 0.72 + U.clamp((h - 21) / 4, 0, 1) * 0.08
end

--- cor do céu para tingir o mundo (multiplicativa)
function C.tint()
  local n = C.noite()
  local h = C.hora()
  local g = State.current
  local r, gg, b = 1, 1, 1
  if h >= 17 and h < 19.5 then -- pôr do sol alaranjado
    local t = U.clamp((h - 17) / 1.2, 0, 1) * (1 - U.clamp((h - 18.6) / 0.9, 0, 1))
    r, gg, b = 1, 1 - 0.12 * t, 1 - 0.28 * t
  end
  if g.clima == 'chuva' or g.clima == 'tempestade' then r, gg, b = r * 0.78, gg * 0.82, b * 0.92 end
  if g.clima == 'nublado' then r, gg, b = r * 0.9, gg * 0.9, b * 0.95 end
  if g.clima == 'neve' then r, gg, b = r * 0.9, gg * 0.94, b * 1.0 end
  -- luz de cada estação: verão quente, outono dourado, inverno frio
  local est = State.estacao(g)
  if est == 'verao' then r, gg, b = r * 1.0, gg * 0.98, b * 0.93
  elseif est == 'outono' then r, gg, b = r * 1.0, gg * 0.93, b * 0.84
  elseif est == 'inverno' then r, gg, b = r * 0.88, gg * 0.93, b * 1.0 end
  local k = 1 - n
  return r * (0.25 + 0.75 * k), gg * (0.27 + 0.73 * k), b * (0.45 + 0.55 * k)
end

function C.sortearClima(estacao, rnd)
  return U.weighted(C.CLIMA_CHANCES[estacao] or C.CLIMA_CHANCES.primavera, rnd)
end

--- passa para o dia seguinte (chamado pelo sistema de dormir)
function C.proximoDia()
  local g = State.current
  g.dia = g.dia + 1
  if g.dia > C.DIAS_ESTACAO then
    g.dia = 1
    g.estacao = g.estacao + 1
    if g.estacao > 4 then g.estacao = 1; g.ano = g.ano + 1 end
    Events.emit('estacao', State.estacao(g))
  end
  g.clima = g.climaAmanha or 'sol'
  -- dia 1 de cada estação é sempre ensolarado (dia de plantio)
  local nextDay = g.dia + 1
  if nextDay > C.DIAS_ESTACAO then g.climaAmanha = 'sol'
  else g.climaAmanha = C.sortearClima(State.estacao(g), love.math.random()) end
  if g.estacao == 2 and nextDay == 24 then g.climaAmanha = 'sol' end -- festival
  g.minutos = C.INICIO
  g.stats.dias = (g.stats.dias or 0) + 1
  C.acc = 0
end

function C.chovendo() local c = State.current.clima return c == 'chuva' or c == 'tempestade' end

return C
