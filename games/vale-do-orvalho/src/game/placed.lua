-- Objetos colocados pela jogadora na fazenda (cerca, espantalho, aspersor, baú, tocha, caminho).
local State = require 'src.game.state'
local Assets = require 'src.core.assets'
local Manifest = require 'src.core.manifest'

local P = {}

P.TIPOS = {
  cerca         = { solido = true, item = 'cerca' },
  caminho_pedra = { solido = false, piso = true, item = 'caminho_pedra' },
  espantalho    = { solido = true, item = 'espantalho' },
  aspersor      = { solido = true, item = 'aspersor' },
  bau           = { solido = true, item = 'bau' },
  tocha         = { solido = true, item = 'tocha', luz = 1 },
}

local function key(tx, ty) return tx .. ',' .. ty end
local function parse(k) local x, y = k:match('^(-?%d+),(-?%d+)$') return tonumber(x), tonumber(y) end

function P.at(mapId, tx, ty) return State.mapa(mapId).colocados[key(tx, ty)] end
function P.isSolid(mapId, tx, ty) local c = P.at(mapId, tx, ty) return c and P.TIPOS[c.tipo].solido end

function P.place(mapId, tx, ty, tipo)
  local st = State.mapa(mapId)
  local k = key(tx, ty)
  if st.colocados[k] or st.recursos[k] then return false end
  if st.solo[k] and tipo ~= 'espantalho' and tipo ~= 'aspersor' then return false end
  if st.solo[k] and st.solo[k].planta then return false end
  st.colocados[k] = { tipo = tipo, itens = tipo == 'bau' and {} or nil }
  if st.solo[k] then st.solo[k] = nil end
  return true
end

--- recolhe o objeto e devolve o item
function P.remove(mapId, tx, ty)
  local st = State.mapa(mapId)
  local c = st.colocados[key(tx, ty)]
  if not c then return nil end
  if c.tipo == 'bau' and c.itens and #c.itens > 0 then return nil, 'cheio' end
  st.colocados[key(tx, ty)] = nil
  return P.TIPOS[c.tipo].item
end

-- máscara de autotile entre objetos do mesmo tipo; cerca só usa os 4 lados
local function maskOf(col, tx, ty, tipo, cardinal)
  local m = Manifest.blobMask(function(dx, dy) local c = col[key(tx + dx, ty + dy)] return c and c.tipo == tipo end)
  if cardinal then m = m % 16 end
  return m
end

function P.drawFloor(mapId)
  local col = State.mapa(mapId).colocados
  for k, c in pairs(col) do
    if P.TIPOS[c.tipo] and P.TIPOS[c.tipo].piso then
      local tx, ty = parse(k)
      local at, fr = Manifest.terrainFrame('caminho-colocado', maskOf(col, tx, ty, c.tipo), 1)
      if at then Assets.draw(at, fr, tx * 16, ty * 16) end
    end
  end
end

function P.drawables(mapId, out)
  local col = State.mapa(mapId).colocados
  for k, c in pairs(col) do
    local T = P.TIPOS[c.tipo]
    if T and not T.piso then
      local tx, ty = parse(k)
      if c.tipo == 'cerca' then
        local at, fr = Manifest.terrainFrame('cerca', maskOf(col, tx, ty, 'cerca', true), 1)
        out[#out + 1] = { y = ty * 16 + 14, kind = 'colocado', draw = function() if at then Assets.draw(at, fr, tx * 16 + 8, ty * 16 + 16, 0.5, 1) end end }
      else
        out[#out + 1] = { y = ty * 16 + 14, kind = 'colocado', draw = function() Manifest.drawSprite(c.tipo, tx * 16 + 8, ty * 16 + 16) end }
      end
    end
  end
end

function P.lights(mapId)
  local r = {}
  for k, c in pairs(State.mapa(mapId).colocados) do
    if P.TIPOS[c.tipo] and P.TIPOS[c.tipo].luz then local x, y = parse(k) r[#r + 1] = { x * 16 + 8, y * 16 + 4, 40 } end
  end
  return r
end

P.key, P.parse = key, parse
return P
