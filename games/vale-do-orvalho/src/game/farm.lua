-- Agricultura: terra arada (seca/molhada), adubo, plantio, crescimento por dia, orvalho e colheita.
-- O ORVALHO: plantas regadas antes das 8h crescem 50% mais naquele dia.
local State = require 'src.game.state'
local CROPS = require 'src.data.crops'
local Assets = require 'src.core.assets'
local U = require 'src.lib.util'
local Manifest = require 'src.core.manifest'

local F = { ORVALHO_ATE = 8 * 60, squash = {} }

--- "squash" visual numa planta (colheita, rega)
function F.pop(tx, ty) F.squash[tx .. ',' .. ty] = love.timer.getTime() end

local function key(tx, ty) return tx .. ',' .. ty end
F.key = key
local function parse(k) local x, y = k:match('^(-?%d+),(-?%d+)$') return tonumber(x), tonumber(y) end
F.parse = parse

function F.solo(mapId, tx, ty) return State.mapa(mapId).solo[key(tx, ty)] end

function F.inSeason(cropId, estacao)
  return U.contains(CROPS[cropId].estacoes, estacao or State.estacao())
end

function F.cultivavel(map, tx, ty)
  local px, py = tx * 16 + 8, ty * 16 + 8
  for _, o in ipairs(map:ofType('cultivavel')) do
    if px >= o.x and px < o.x + o.width and py >= o.y and py < o.y + o.height then return true end
  end
  return false
end

function F.till(mapId, tx, ty)
  local solo = State.mapa(mapId).solo
  if solo[key(tx, ty)] then return false end
  solo[key(tx, ty)] = { molhado = false, adubo = 0 }
  return true
end

function F.untill(mapId, tx, ty)
  local s = F.solo(mapId, tx, ty)
  if s and not s.planta then State.mapa(mapId).solo[key(tx, ty)] = nil return true end
  return false
end

function F.water(mapId, tx, ty)
  local s = F.solo(mapId, tx, ty)
  if not s then return false end
  local was = s.molhado
  s.molhado = true
  if s.planta and State.current.minutos < F.ORVALHO_ATE then s.planta.orvalho = true end
  return not was
end

function F.fertilize(mapId, tx, ty, nivel)
  local s = F.solo(mapId, tx, ty)
  if not s or s.planta or (s.adubo or 0) >= nivel then return false end
  s.adubo = nivel
  return true
end

function F.plant(mapId, tx, ty, cropId)
  local s = F.solo(mapId, tx, ty)
  if not s or s.planta then return false, 'ocupado' end
  if not F.inSeason(cropId) then return false, 'estacao' end
  s.planta = { id = cropId, estagio = 0, prog = 0, orvalho = s.molhado and State.current.minutos < F.ORVALHO_ATE }
  return true
end

function F.ready(s) return s and s.planta and not s.planta.morta and s.planta.estagio >= 4 end

--- colhe: retorna itemId, qtd, qualidade
function F.harvest(mapId, tx, ty)
  local s = F.solo(mapId, tx, ty)
  if not F.ready(s) then return nil end
  local crop = CROPS[s.planta.id]
  local qtd = love.math.random(crop.qtd[1], crop.qtd[2])
  local adubo = s.adubo or 0
  local r = love.math.random()
  local q = 0
  local gold = 0.02 + adubo * 0.06 + (s.planta.orvalhos or 0) * 0.01
  local silver = gold + 0.12 + adubo * 0.12
  if r < gold then q = 2 elseif r < silver then q = 1 end
  if crop.rebrota then
    s.planta.estagio = 3
    s.planta.prog = crop.dias[4] - crop.rebrota
  else
    s.planta = nil
  end
  State.current.stats.colhidos = (State.current.stats.colhidos or 0) + qtd
  return crop.colheita, qtd, q
end

function F.removePlant(mapId, tx, ty)
  local s = F.solo(mapId, tx, ty)
  if s and s.planta then s.planta = nil return true end
  return false
end

--- avanço noturno de um mapa
function F.newDay(mapId, estacao, chuva, colocados)
  local st = State.mapa(mapId)
  local remove = {}
  for k, s in pairs(st.solo) do
    local p = s.planta
    if p and not p.morta then
      if not F.inSeason(p.id, estacao) then
        p.morta = true
      elseif s.molhado then
        local crop = CROPS[p.id]
        local growth = p.orvalho and 1.5 or 1
        if p.orvalho then p.orvalhos = (p.orvalhos or 0) + 1 end
        p.prog = p.prog + growth
        while p.estagio < 4 and p.prog >= crop.dias[p.estagio + 1] do
          p.prog = p.prog - crop.dias[p.estagio + 1]
          p.estagio = p.estagio + 1
        end
        if p.estagio >= 4 then p.prog = 0 end
        p.seca = 0
      else
        p.seca = (p.seca or 0) + 1
      end
    elseif not p then
      -- terra arada sem planta e sem adubo pode voltar a ser grama
      if not s.molhado and (s.adubo or 0) == 0 and love.math.random() < 0.12 then remove[#remove + 1] = k end
    end
    s.molhado = chuva and true or false
    if p then p.orvalho = chuva and true or false end
  end
  for _, k in ipairs(remove) do st.solo[k] = nil end
  -- aspersores regam os 4 vizinhos logo cedo (contam como orvalho)
  for k, c in pairs(colocados or {}) do
    if c.tipo == 'aspersor' then
      local x, y = parse(k)
      for _, d in ipairs({ { 1, 0 }, { -1, 0 }, { 0, 1 }, { 0, -1 } }) do
        local s = st.solo[key(x + d[1], y + d[2])]
        if s then s.molhado = true if s.planta then s.planta.orvalho = true end end
      end
    end
  end
end

--- máscara blob do solo; a versão molhada conecta só com solo molhado (a seca, com qualquer solo)
local function mask(solo, tx, ty, wet)
  return Manifest.blobMask(function(dx, dy)
    local s = solo[key(tx + dx, ty + dy)]
    if not s then return false end
    return not wet or s.molhado
  end)
end

function F.drawSoil(mapId, cam)
  local solo = State.mapa(mapId).solo
  for k, s in pairs(solo) do
    local tx, ty = parse(k)
    if cam:visible(tx * 16, ty * 16, 16, 16) then
      -- seco embaixo; molhado por cima (as bordas do molhado mostram o seco ao redor)
      local at, fr = Manifest.terrainFrame('terra-arada-seca', mask(solo, tx, ty, false), 1)
      if at then Assets.draw(at, fr, tx * 16, ty * 16) end
      if s.molhado then
        at, fr = Manifest.terrainFrame('terra-arada-molhada', mask(solo, tx, ty, true), 1)
        if at then Assets.draw(at, fr, tx * 16, ty * 16) end
      end
      if (s.adubo or 0) > 0 then
        love.graphics.setColor(s.adubo > 1 and 0.52 or 0.75, s.adubo > 1 and 0.78 or 0.42, 0.29, 0.8)
        love.graphics.rectangle('fill', tx * 16 + 3, ty * 16 + 12, 2, 1)
        love.graphics.rectangle('fill', tx * 16 + 10, ty * 16 + 5, 2, 1)
        love.graphics.setColor(1, 1, 1, 1)
      end
    end
  end
end

--- drawables das plantas para o y-sort
function F.drawables(mapId, out, time)
  local solo = State.mapa(mapId).solo
  for k, s in pairs(solo) do
    if s.planta then
      local tx, ty = parse(k)
      local p = s.planta
      local estado = p.morta and 'morta' or (((p.seca or 0) >= 2 and p.estagio < 4) and 'murcha' or nil)
      local atlas, frame = Manifest.planta(p.id, p.estagio, estado)
      local ready = p.estagio >= 4 and not p.morta
      out[#out + 1] = {
        y = ty * 16 + 14, kind = 'planta',
        draw = function()
          local sway = ready and math.sin(time * 3 + tx) * 0.04 or 0
          local t0 = F.squash[k]
          local sq = 0
          if t0 then
            local a = love.timer.getTime() - t0
            if a < 0.35 then sq = math.sin(a / 0.35 * math.pi * 2) * 0.25 * (1 - a / 0.35) else F.squash[k] = nil end
          end
          Assets.draw(atlas, frame, tx * 16 + 8, ty * 16 + 16, 0.5, 1, 1 + sq, 1 - sq, sway)
          if ready and math.floor(time * 2 + tx + ty) % 6 == 0 then
            love.graphics.setColor(1, 1, 0.85, 0.9)
            love.graphics.rectangle('fill', tx * 16 + 12, ty * 16 + 1, 1, 1)
            love.graphics.setColor(1, 1, 1, 1)
          end
        end,
      }
    end
  end
end

return F
