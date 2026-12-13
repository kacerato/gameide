-- Regras do festival: dia, horário, rotina especial dos moradores, falas e a lanterna da jogadora.
local State = require 'src.game.state'
local DATA = require 'src.data.festival'

local F = { DATA = DATA }

function F.isDay(g)
  g = g or State.current
  return g and State.estacao(g) == DATA.estacao and g.dia == DATA.dia
end

function F.active(g)
  g = g or State.current
  return F.isDay(g) and g.minutos >= DATA.inicio and g.minutos < DATA.fim
end

--- rotina do dia do festival: a rotina normal até o início, depois a praça
function F.routine(id, normal)
  local p = DATA.pontos[id]
  if not p then return normal end
  local r = {}
  for _, e in ipairs(normal) do if e[1] < DATA.inicio then r[#r + 1] = e end end
  r[#r + 1] = { DATA.inicio, DATA.mapa, p }
  r[#r + 1] = { DATA.fim, nil }
  return r
end

--- conversa especial (uma vez por dia)
function F.conversa(id, npc)
  if F.active() and npc.mapa == DATA.mapa and DATA.falas[id] then
    return { id = 'festival_' .. DATA.id, falas = DATA.falas[id], prioridade = 99 }
  end
end

--- objeto do mapa visível hoje?
function F.visivel(o) return not o.properties.sohFestival or F.isDay() end

function F.soltouHoje() return State.flag('festival_' .. DATA.id .. '_' .. State.current.ano) end

return F
