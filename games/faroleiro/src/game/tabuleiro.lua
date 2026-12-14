-- Estado de um nível em jogo: posições/orientações das peças, maré, movimentos e desfazer.
-- Também usado pelo solucionador (funções puras sobre "estado").
local Luz = require 'src.game.luz'

local T = {}
T.__index = T

--- estado inicial a partir do nível carregado
function T.estadoInicial(nivel)
  local pos = {}
  for i, p in ipairs(nivel.pecas) do pos[i] = { p.x, p.y, p.o or 0 } end
  return { pos = pos, mare = nivel.mare0 or 0, mov = 0 }
end

function T.copia(e)
  local pos = {}
  for i, q in ipairs(e.pos) do pos[i] = { q[1], q[2], q[3] } end
  return { pos = pos, mare = e.mare, mov = e.mov }
end

function T.chave(nivel, e)
  local t = {}
  for i, q in ipairs(e.pos) do t[i] = q[1] .. ',' .. q[2] .. ',' .. q[3] end
  local c = table.concat(t, ';') .. '|' .. e.mare
  if (nivel.ciclo or 0) > 0 then c = c .. '|' .. (e.mov % nivel.ciclo) end
  return c
end

function T.ocupada(e, x, y, exceto)
  for i, q in ipairs(e.pos) do
    if i ~= exceto and q[1] == x and q[2] == y then return i end
  end
  return nil
end

--- encaixes livres para onde a peça i pode ir
function T.destinos(nivel, e, i)
  local out = {}
  for _, c in ipairs(nivel.encaixes) do
    if not T.ocupada(e, c[1], c[2], i) and not (e.pos[i][1] == c[1] and e.pos[i][2] == c[2]) then out[#out + 1] = c end
  end
  return out
end

function T.podeGirar(nivel, e, i)
  local p = nivel.pecas[i]
  return p.gira and Luz.ativa(p, e.mare)
end

function T.podeMover(nivel, e, i)
  local p = nivel.pecas[i]
  return p.move and Luz.ativa(p, e.mare)
end

--- aplica um lance em uma cópia e devolve o novo estado (ou nil se inválido)
-- lance = { 'girar', i } | { 'mover', i, x, y } | { 'sino', i }
function T.aplicar(nivel, e, lance)
  local n = T.copia(e)
  local tipo, i = lance[1], lance[2]
  local p = nivel.pecas[i]
  if not p then return nil end
  if tipo == 'girar' then
    if not T.podeGirar(nivel, e, i) then return nil end
    local q = n.pos[i]
    if p.tipo == 'farol' then q[3] = (q[3] + 1) % 4 else q[3] = 1 - q[3] end
  elseif tipo == 'mover' then
    if not T.podeMover(nivel, e, i) then return nil end
    local x, y = lance[3], lance[4]
    if not nivel.encaixe[(y - 1) * nivel.w + x] or T.ocupada(e, x, y, i) then return nil end
    if e.pos[i][1] == x and e.pos[i][2] == y then return nil end
    n.pos[i][1], n.pos[i][2] = x, y
  elseif tipo == 'sino' then
    if p.tipo ~= 'sino' then return nil end
    n.mare = 1 - n.mare
  else
    return nil
  end
  n.mov = e.mov + 1
  if (nivel.ciclo or 0) > 0 and n.mov % nivel.ciclo == 0 then n.mare = 1 - n.mare end
  return n
end

--- todos os lances possíveis em um estado
function T.lances(nivel, e)
  local out = {}
  for i, p in ipairs(nivel.pecas) do
    if p.tipo == 'sino' then out[#out + 1] = { 'sino', i } end
    if T.podeGirar(nivel, e, i) then out[#out + 1] = { 'girar', i } end
    if T.podeMover(nivel, e, i) then
      for _, c in ipairs(T.destinos(nivel, e, i)) do out[#out + 1] = { 'mover', i, c[1], c[2] } end
    end
  end
  return out
end

--- movimentos até faltar 1 estrela: <= par → 3, <= par + folga → 2, resto → 1
function T.folga(par) return math.max(2, math.ceil(par * 0.5)) end
function T.estrelas(par, mov)
  if mov <= par then return 3 end
  if mov <= par + T.folga(par) then return 2 end
  return 1
end

---------------------------------------------------------------- objeto de partida
function T.novo(nivel)
  local self = setmetatable({}, T)
  self.nivel = nivel
  self.estado = T.estadoInicial(nivel)
  self.historico = {}
  self:recalcular()
  return self
end

function T:recalcular()
  self.luz = Luz.tracar(self.nivel, self.estado)
  return self.luz
end

function T:jogar(lance)
  local n = T.aplicar(self.nivel, self.estado, lance)
  if not n then return false end
  self.historico[#self.historico + 1] = self.estado
  self.estado = n
  self:recalcular()
  return true
end

function T:desfazer()
  if #self.historico == 0 then return false end
  self.estado = table.remove(self.historico)
  self:recalcular()
  return true
end

function T:reiniciar()
  if self.estado.mov == 0 and #self.historico == 0 then return false end
  self.historico = {}
  self.estado = T.estadoInicial(self.nivel)
  self:recalcular()
  return true
end

function T:pecaEm(x, y)
  local i = T.ocupada(self.estado, x, y)
  return i
end

return T
