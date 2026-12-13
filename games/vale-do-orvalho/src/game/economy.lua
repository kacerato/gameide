-- Economia: caixa de envio (vende à noite), loja (compra/venda com preço por estação) e fabricação.
local State = require 'src.game.state'
local Inv = require 'src.game.inventory'
local ITEMS = require 'src.data.items'
local SHOPS = require 'src.data.shops'
local RECIPES = require 'src.data.recipes'
local NPCs = require 'src.game.npcs'
local U = require 'src.lib.util'

local E = {}

-- caixa de envio -----------------------------------------------------------------
function E.ship(slotIndex, n)
  local taken = Inv.removeAt(slotIndex, n)
  if not taken then return false end
  local env = State.current.envio
  for _, e in ipairs(env) do
    if e.id == taken.id and (e.q or 0) == (taken.q or 0) then e.qtd = e.qtd + taken.qtd return true end
  end
  env[#env + 1] = taken
  return true
end

function E.shipTotal()
  local t = 0
  for _, e in ipairs(State.current.envio) do t = t + Inv.price(e.id, e.q) * e.qtd end
  return t
end

--- desfaz o último envio (antes de dormir)
function E.unship()
  local env = State.current.envio
  local e = env[#env]
  if not e then return false end
  local left = Inv.add(e.id, e.qtd, e.q)
  if left > 0 then e.qtd = left return false end
  env[#env] = nil
  return true
end

--- vende tudo (à noite); retorna total e lista
function E.sellShipped()
  local g = State.current
  local total, list = 0, {}
  for _, e in ipairs(g.envio) do
    local v = Inv.price(e.id, e.q) * e.qtd
    total = total + v
    list[#list + 1] = { id = e.id, qtd = e.qtd, q = e.q, valor = v }
    g.stats.enviados = (g.stats.enviados or 0) + e.qtd
  end
  g.envio = {}
  g.dinheiro = g.dinheiro + total
  g.stats.ganhos = (g.stats.ganhos or 0) + total
  return total, list
end

-- loja -----------------------------------------------------------------------------
function E.shop(id) return SHOPS[id] end

function E.shopOpen(id)
  local s = SHOPS[id]
  local m = State.current.minutos
  local att = s.atendente and NPCs.byId[s.atendente]
  local here = not att or (att.mapa == 'loja' and att.ponto == 'balcao')
  return m >= s.abre and m < s.fecha and here
end

function E.stock(id)
  local s = SHOPS[id]
  local est = State.estacao()
  local mult = s.multiplicador[est] or 1
  local r = {}
  for _, e in ipairs(s.estoque) do
    local itemId, seasons, price = e[1], e[2], e[3]
    if not seasons or U.contains(seasons, est) then
      local it = ITEMS[itemId]
      r[#r + 1] = { id = itemId, preco = math.floor((price or it.compra or it.preco * 2) * mult + 0.5) }
    end
  end
  return r
end

function E.buy(itemId, preco, n)
  local g = State.current
  n = n or 1
  if g.dinheiro < preco * n then return false, 'dinheiro' end
  if Inv.space(itemId) < n then return false, 'espaco' end
  g.dinheiro = g.dinheiro - preco * n
  Inv.add(itemId, n)
  return true
end

function E.sellPrice(shopId, slot)
  local s = SHOPS[shopId]
  return math.floor(Inv.price(slot.id, slot.q) * (s.compraDeVoce or 1))
end

function E.sell(shopId, slotIndex, n)
  local slot = Inv.slot(slotIndex)
  if not slot then return false end
  local it = ITEMS[slot.id]
  if it.tipo == 'ferramenta' then return false, 'ferramenta' end
  local price = E.sellPrice(shopId, slot)
  local taken = Inv.removeAt(slotIndex, n or 1)
  State.current.dinheiro = State.current.dinheiro + price * taken.qtd
  State.current.stats.ganhos = (State.current.stats.ganhos or 0) + price * taken.qtd
  return true, price * taken.qtd
end

-- fabricação ------------------------------------------------------------------------
function E.unlocked(r)
  local g = State.current
  local d = r.desbloqueio
  if g.receitas[r.id] then return true end
  local ok = false
  if d.inicial then ok = true end
  if d.dia and (g.stats.dias or 1) >= d.dia then ok = true end
  if d.flag and g.flags[d.flag] then ok = true end
  if d.amizade and NPCs.coracoes(d.amizade[1]) >= d.amizade[2] then ok = true end
  if ok then g.receitas[r.id] = true end
  return ok
end

function E.recipes(estacao)
  local r = {}
  for _, rec in ipairs(RECIPES) do if rec.estacao == estacao then r[#r + 1] = rec end end
  return r
end

function E.canCraft(r)
  for id, n in pairs(r.usa) do if not Inv.has(id, n) then return false, id end end
  if Inv.space(r.gera[1]) < r.gera[2] then return false, 'espaco' end
  return true
end

function E.craft(r)
  local ok, why = E.canCraft(r)
  if not ok then return false, why end
  for id, n in pairs(r.usa) do Inv.remove(id, n) end
  Inv.add(r.gera[1], r.gera[2])
  return true
end

function E.desc(r)
  local parts = {}
  for _, id in ipairs(U.keys(r.usa)) do parts[#parts + 1] = r.usa[id] .. ' ' .. ITEMS[id].nome end
  return table.concat(parts, ', ')
end

return E
