-- Inventário de 36 espaços (os 10 primeiros formam a barra rápida). Pilhas por item + qualidade.
-- Qualidade: nil/0 normal, 1 prata, 2 ouro (afeta preço).
local State = require 'src.game.state'
local ITEMS = require 'src.data.items'
local Events = require 'src.core.events'

local Inv = {}

local function slots() return State.current.inventario end
local function same(s, id, q) return s and s.id == id and (s.q or 0) == (q or 0) end

function Inv.item(id) return ITEMS[id] end

function Inv.count(id)
  local n = 0
  for _, s in ipairs(slots()) do if s and s.id == id then n = n + s.qtd end end
  return n
end

function Inv.has(id, n) return Inv.count(id) >= (n or 1) end

--- quanto cabe de um item
function Inv.space(id, q)
  local it = ITEMS[id]
  local free = 0
  for _, s in ipairs(slots()) do
    if not s then free = free + it.pilha
    elseif same(s, id, q) then free = free + (it.pilha - s.qtd) end
  end
  return free
end

--- adiciona; retorna quanto sobrou (0 = coube tudo)
function Inv.add(id, n, q)
  local it = ITEMS[id]
  if not it then error('item desconhecido: ' .. tostring(id)) end
  n = n or 1
  local inv = slots()
  for _, s in ipairs(inv) do
    if n <= 0 then break end
    if same(s, id, q) and s.qtd < it.pilha then
      local k = math.min(n, it.pilha - s.qtd)
      s.qtd = s.qtd + k; n = n - k
    end
  end
  for i = 1, State.SLOTS_INV do
    if n <= 0 then break end
    if not inv[i] then
      local k = math.min(n, it.pilha)
      inv[i] = { id = id, qtd = k, q = (q and q > 0) and q or nil }
      n = n - k
    end
  end
  Events.emit('inventario')
  return n
end

--- remove n unidades (qualquer qualidade, das menores primeiro). Retorna true se removeu tudo.
function Inv.remove(id, n)
  n = n or 1
  if Inv.count(id) < n then return false end
  local inv = slots()
  for q = 0, 2 do
    for i = State.SLOTS_INV, 1, -1 do
      local s = inv[i]
      if n <= 0 then break end
      if s and s.id == id and (s.q or 0) == q then
        local k = math.min(n, s.qtd)
        s.qtd = s.qtd - k; n = n - k
        if s.qtd <= 0 then inv[i] = false end
      end
    end
  end
  Events.emit('inventario')
  return true
end

function Inv.removeAt(i, n)
  local s = slots()[i]
  if not s then return nil end
  n = math.min(n or s.qtd, s.qtd)
  s.qtd = s.qtd - n
  local taken = { id = s.id, qtd = n, q = s.q }
  if s.qtd <= 0 then slots()[i] = false end
  Events.emit('inventario')
  return taken
end

function Inv.slot(i) return slots()[i] end

function Inv.swap(a, b)
  local inv = slots()
  local sa, sb = inv[a], inv[b]
  if sa and sb and same(sa, sb.id, sb.q) and a ~= b then
    local it = ITEMS[sa.id]
    local k = math.min(sa.qtd, it.pilha - sb.qtd)
    sb.qtd = sb.qtd + k; sa.qtd = sa.qtd - k
    if sa.qtd <= 0 then inv[a] = false end
  else
    inv[a], inv[b] = sb, sa
  end
  Events.emit('inventario')
end

function Inv.selected()
  local g = State.current
  local s = slots()[g.hot]
  return s, s and ITEMS[s.id]
end

function Inv.select(i)
  State.current.hot = ((i - 1) % State.HOTBAR) + 1
  Events.emit('hotbar')
end

--- preço de venda considerando qualidade
function Inv.price(id, q)
  local it = ITEMS[id]
  local p = it.preco or 0
  if q == 1 then p = math.floor(p * 1.25) elseif q == 2 then p = math.floor(p * 1.5) end
  return p
end

return Inv
