-- Recursos do mapa: mato, galhos, tocos, pedras, minérios, coisas de coleta.
-- São gerados nas áreas "recursos" do mapa (editor de tilemap) e renascem a cada dia.
local State = require 'src.game.state'
local Assets = require 'src.core.assets'
local U = require 'src.lib.util'
local Manifest = require 'src.core.manifest'

local R = {}

R.TIPOS = {
  mato           = { sprite = 'mato', ferramentas = { foice = true, enxada = true }, hp = 1, drop = { fibra = { 1, 1 } }, solido = true, som = 'mato' },
  galho          = { sprite = 'galho', ferramentas = { machado = true }, hp = 1, drop = { madeira = { 1, 2 } }, solido = true, som = 'madeira' },
  toco           = { sprite = 'toco', ferramentas = { machado = true }, hp = 4, drop = { madeira = { 4, 6 }, seiva = { 0, 1 } }, solido = true, som = 'madeira' },
  pedra          = { sprite = 'pedra', ferramentas = { picareta = true }, hp = 1, drop = { pedra = { 1, 2 } }, solido = true, som = 'pedra' },
  pedra_cobre    = { sprite = 'pedra_cobre', ferramentas = { picareta = true }, hp = 2, drop = { pedra = { 0, 1 }, minerio_cobre = { 1, 2 } }, solido = true, som = 'pedra' },
  pedra_ferro    = { sprite = 'pedra_ferro', ferramentas = { picareta = true }, hp = 3, drop = { minerio_ferro = { 1, 2 } }, solido = true, som = 'pedra' },
  pedra_cristal  = { sprite = 'pedra_cristal', ferramentas = { picareta = true }, hp = 3, drop = { cristal = { 1, 1 }, pedra = { 0, 1 } }, solido = true, som = 'pedra' },
  arbusto        = { sprite = 'arbusto', spriteColhido = 'arbusto_vazio', coleta = { amora = { 1, 2 } }, solido = true, ferramentas = { machado = true }, hp = 2, drop = { madeira = { 1, 1 }, fibra = { 1, 2 } }, som = 'mato' },
  flor_silvestre_chao = { sprite = 'flor_silvestre_chao', coleta = { flor_silvestre = { 1, 1 } }, solido = false, ferramentas = { foice = true }, hp = 1, drop = { fibra = { 1, 1 } } },
  concha_chao    = { sprite = 'concha_chao', coleta = { concha = { 1, 1 } }, raro = { coral = 0.15 }, solido = false },
}

local function key(tx, ty) return tx .. ',' .. ty end
local function parse(k) local x, y = k:match('^(-?%d+),(-?%d+)$') return tonumber(x), tonumber(y) end

function R.at(mapId, tx, ty) return State.mapa(mapId).recursos[key(tx, ty)] end
function R.tipo(r) return r and R.TIPOS[r.tipo] end

function R.isSolid(mapId, tx, ty)
  local r = R.at(mapId, tx, ty)
  return r and R.TIPOS[r.tipo].solido
end

-- terrenos onde nada nasce (caminhos ficam sempre livres)
local CAMINHOS = { ['terra-batida'] = true, ['caminho-de-pedra'] = true, paralelepipedo = true, calcada = true, ponte = true, trilhos = true, ['piso-de-madeira'] = true, ['piso-de-pedra'] = true, tapete = true }
function R.isPath(map, tx, ty)
  local k = map.terrainAt and map:terrainAt(tx, ty)
  return k ~= nil and CAMINHOS[k] == true
end

local function freeTile(map, mapId, tx, ty, ocupado)
  if map:isSolid(tx, ty) or map:isWater(tx, ty) then return false end
  if R.isPath(map, tx, ty) then return false end
  local st = State.mapa(mapId)
  local k = key(tx, ty)
  if st.recursos[k] or st.solo[k] or st.colocados[k] then return false end
  if ocupado and ocupado(tx, ty) then return false end
  return true
end

--- popula as áreas; `fator` multiplica a densidade (1 = estado inicial, ~0.15 = renascimento diário)
function R.populate(map, fator, ocupado)
  local st = State.mapa(map.id)
  for _, area in ipairs(map:ofType('recursos')) do
    local p = area.properties
    local tipos = {}
    for t in tostring(p.tipos or 'mato'):gmatch('[^,%s]+') do if R.TIPOS[t] then tipos[#tipos + 1] = t end end
    local dens = tonumber(p.densidade) or 0.1
    local f = fator
    if p.diario and fator < 1 then f = 1 end
    local x0, y0 = math.floor(area.x / 16), math.floor(area.y / 16)
    local x1, y1 = math.floor((area.x + area.width) / 16) - 1, math.floor((area.y + area.height) / 16) - 1
    -- limite: não passar da densidade alvo
    local cells, have = 0, 0
    for ty = y0, y1 do for tx = x0, x1 do cells = cells + 1 if st.recursos[key(tx, ty)] then have = have + 1 end end end
    local cap = math.floor(cells * dens)
    for ty = y0, y1 do
      for tx = x0, x1 do
        if have >= cap then break end
        if love.math.random() < dens * f and freeTile(map, map.id, tx, ty, ocupado) and #tipos > 0 then
          local t = tipos[love.math.random(#tipos)]
          st.recursos[key(tx, ty)] = { tipo = t, hp = R.TIPOS[t].hp or 1 }
          have = have + 1
        end
      end
    end
  end
  st.gerado = true
end

--- golpe de ferramenta; retorna nil (nada), 'hit' ou 'break', drops
function R.hit(mapId, tx, ty, ferramenta, forca)
  local r = R.at(mapId, tx, ty)
  local T = R.tipo(r)
  if not T or not T.ferramentas or not T.ferramentas[ferramenta] then return nil end
  r.hp = r.hp - (forca or 1)
  r.shake = 0.2
  if r.hp > 0 then return 'hit' end
  State.mapa(mapId).recursos[key(tx, ty)] = nil
  local drops = {}
  for id, q in pairs(T.drop or {}) do
    local n = love.math.random(q[1], q[2])
    if n > 0 then drops[#drops + 1] = { id, n } end
  end
  return 'break', drops, T
end

--- coleta à mão; retorna drops ou nil
function R.pick(mapId, tx, ty)
  local r = R.at(mapId, tx, ty)
  local T = R.tipo(r)
  if not T or not T.coleta then return nil end
  if r.colhido then return nil end
  local drops = {}
  for id, q in pairs(T.coleta) do drops[#drops + 1] = { id, love.math.random(q[1], q[2]) } end
  for id, chance in pairs(T.raro or {}) do if love.math.random() < chance then drops = { { id, 1 } } end end
  if T.solido then r.colhido = true else State.mapa(mapId).recursos[key(tx, ty)] = nil end
  return drops, T
end

--- remove recursos que estejam em caminhos (saves antigos)
function R.cleanPaths(map)
  local st = State.mapa(map.id)
  for k in pairs(st.recursos) do
    local x, y = parse(k)
    if R.isPath(map, x, y) then st.recursos[k] = nil end
  end
end

function R.newDay(map, ocupado)
  local st = State.mapa(map.id)
  for _, r in pairs(st.recursos) do r.colhido = nil end
  R.populate(map, 0.15, ocupado)
end

function R.update(mapId, dt)
  for _, r in pairs(State.mapa(mapId).recursos) do if r.shake then r.shake = r.shake - dt if r.shake <= 0 then r.shake = nil end end end
end

function R.drawables(mapId, out)
  for k, r in pairs(State.mapa(mapId).recursos) do
    local tx, ty = parse(k)
    local T = R.TIPOS[r.tipo]
    if T then
      out[#out + 1] = {
        y = ty * 16 + 13, kind = 'recurso',
        draw = function()
          local dx = r.shake and math.sin(r.shake * 60) * 1.5 or 0
          local sp = T.sprite
          if r.colhido and T.spriteColhido then sp = T.spriteColhido end
          Manifest.drawSprite(sp, tx * 16 + 8 + dx, ty * 16 + 16)
        end,
      }
    end
  end
end

R.key, R.parse = key, parse
return R
