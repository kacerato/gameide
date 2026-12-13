-- O mundo jogável: mapa atual, jogadora, moradores, objetos, portas e desenho com ordenação por Y.
local Map = require 'src.world.map'
local Cam = require 'src.world.camera'
local Player = require 'src.entities.player'
local Actor = require 'src.entities.actor'
local Assets = require 'src.core.assets'
local State = require 'src.game.state'
local Farm = require 'src.game.farm'
local Res = require 'src.game.resources'
local Placed = require 'src.game.placed'
local NPCs = require 'src.game.npcs'
local Clock = require 'src.game.clock'
local FX = require 'src.fx.fx'
local Events = require 'src.core.events'
local Screen = require 'src.core.screen'
local Manifest = require 'src.core.manifest'

local W = { maps = {}, map = nil, player = nil, fade = 0, fadeDir = 0, pending = nil, doorLock = false, time = 0, npcActors = {} }

W.INTERATIVOS = { cama = true, caixa_envio = true, bancada = true, fogao = true, balcao = true, placa = true, quadro_avisos = true, mina = true }

function W.getMap(id)
  local m = W.maps[id]
  if not m then m = Map.load(id) W.maps[id] = m end
  return m
end

local function ocupadoPorObjeto(map)
  return function(tx, ty)
    local px, py = tx * 16 + 8, ty * 16 + 8
    for _, o in ipairs(map.objects) do
      if o.type ~= 'recursos' and o.type ~= 'cultivavel' and o.type ~= 'ponto' and px >= o.x - 8 and px < o.x + o.width + 8 and py >= o.y and py < o.y + o.height + 8 then return true end
    end
    for _, n in ipairs(NPCs.list) do if n.mapa == map.id and math.floor(n.x / 16) == tx and math.floor((n.y - 4) / 16) == ty then return true end end
    return false
  end
end
W.ocupadoPorObjeto = ocupadoPorObjeto

--- entra num mapa por um spawn (nome) ou posição
function W.enter(mapId, entrada, x, y, dir)
  local map = W.getMap(mapId)
  W.map = map
  local g = State.current
  local st = State.mapa(mapId)
  if not st.gerado then Res.populate(map, 1, ocupadoPorObjeto(map)) end
  local sp = entrada and map.spawns[entrada]
  if sp then x, y, dir = sp.x + 8, sp.y + 14, sp.properties.dir or dir end
  if not x then
    local any = next(map.spawns) and map.spawns[next(map.spawns)]
    x, y = any and any.x + 8 or map.pw / 2, any and any.y + 14 or map.ph / 2
  end
  if W.player then W.player.x, W.player.y, W.player.dir = x, y, dir or W.player.dir
  else W.player = Player.new(x, y, dir) end
  W.player.acao = nil
  g.mapa, g.x, g.y, g.dir = mapId, x, y, W.player.dir
  Cam.setBounds(map.pw, map.ph)
  Cam.snap(x, y + 10)
  W.doorLock = true
  W.buildStatic()
  FX.clear()
  Events.emit('mapa', mapId, map)
end

--- desenháveis estáticos (objetos do mapa com sprite)
function W.buildStatic()
  local list = {}
  for _, o in ipairs(W.map.objects) do
    local sp = o.properties.sprite
    if sp then
      local cx, bottom = o.x + o.width / 2, o.y + o.height
      local roof = Manifest.sprite(sp) and Manifest.sprite(sp).telhado
      list[#list + 1] = { y = bottom - 2, obj = o, draw = function()
        local a = 1
        if roof and W.player then
          -- telhado fica translúcido quando a jogadora passa atrás da construção
          local p = W.player
          if p.x > o.x - 8 and p.x < o.x + o.width + 8 and p.y < bottom - 8 and p.y > bottom - 96 then a = 0.45 end
        end
        Manifest.drawSprite(sp, cx, bottom, { time = W.time, roofAlpha = a })
      end }
    end
  end
  W.static = list
end

function W.actorFor(n)
  local a = W.npcActors[n.id]
  if not a then
    local anim, clipes = Manifest.morador(n.id)
    a = Actor.new(anim, clipes)
    W.npcActors[n.id] = a
  end
  return a
end

-- colisão --------------------------------------------------------------------
function W.blocked(map, tx, ty, forNpc)
  if map:isSolid(tx, ty) then return true end
  if Res.isSolid(map.id, tx, ty) then return true end
  if Placed.isSolid(map.id, tx, ty) then return true end
  return false
end

function W.collides(p, x, y)
  local bx, by, bw, bh = p:box(x, y)
  local map = W.map
  local x0, y0 = math.floor(bx / 16), math.floor(by / 16)
  local x1, y1 = math.floor((bx + bw - 0.01) / 16), math.floor((by + bh - 0.01) / 16)
  for ty = y0, y1 do for tx = x0, x1 do if W.blocked(map, tx, ty) then return true end end end
  -- moradores são sólidos para a jogadora
  for _, n in ipairs(NPCs.list) do
    if n.mapa == map.id then
      if bx < n.x + 5 and bx + bw > n.x - 5 and by < n.y and by + bh > n.y - 6 then return true end
    end
  end
  return false
end

-- portas -----------------------------------------------------------------------
function W.go(destino, entrada)
  if W.fadeDir ~= 0 then return end
  W.pending = { destino, entrada }
  W.fadeDir = 1
  Events.emit('som', 'porta')
end

local function checkDoors()
  local p = W.player
  local inside = false
  for _, d in ipairs(W.map.portas) do
    if p.x >= d.x and p.x < d.x + d.width and p.y - 2 >= d.y and p.y - 2 < d.y + d.height then
      inside = true
      if not W.doorLock then W.go(d.properties.destino, d.properties.entrada) end
    end
  end
  if not inside then W.doorLock = false end
end

function W.update(dt)
  W.time = W.time + dt
  if W.fadeDir ~= 0 then
    W.fade = W.fade + W.fadeDir * dt * 5
    if W.fadeDir > 0 and W.fade >= 1 then
      W.fade = 1
      local p = W.pending
      W.pending = nil
      W.enter(p[1], p[2])
      NPCs.onTime(W)
      W.fadeDir = -1
    elseif W.fadeDir < 0 and W.fade <= 0 then
      W.fade, W.fadeDir = 0, 0
    end
    return
  end
  W.player:update(dt, W)
  checkDoors()
  NPCs.update(W, dt)
  Res.update(W.map.id, dt)
  local g = State.current
  g.x, g.y, g.dir = W.player.x, W.player.y, W.player.dir
  Cam.follow(W.player.x, W.player.y + 10, dt)
  FX.update(dt)
end

-- consultas para interação -------------------------------------------------------
local function rectHasTile(o, tx, ty)
  local x, y = tx * 16, ty * 16
  return x < o.x + o.width and x + 16 > o.x and y < o.y + o.height and y + 16 > o.y
end

--- o que está à frente da jogadora
function W.facing()
  local p = W.player
  local tx, ty = p:facingTile()
  local map = W.map
  local r = { tx = tx, ty = ty }
  -- morador (pela distância ao ponto à frente)
  local fx, fy = tx * 16 + 8, ty * 16 + 10
  for _, n in ipairs(NPCs.list) do
    if n.mapa == map.id and math.abs(n.x - fx) < 12 and math.abs(n.y - 4 - fy) < 12 then r.npc = n break end
  end
  for _, o in ipairs(map.objects) do
    if W.INTERATIVOS[o.type] and rectHasTile(o, tx, ty) then r.obj = o break end
  end
  r.solo = Farm.solo(map.id, tx, ty)
  r.recurso = Res.at(map.id, tx, ty)
  r.colocado = Placed.at(map.id, tx, ty)
  r.agua = map:isWater(tx, ty)
  return r
end

-- desenho ------------------------------------------------------------------------
local function lights(map)
  local L = {}
  for _, o in ipairs(map.objects) do
    if o.properties.luz then L[#L + 1] = { o.x + o.width / 2, o.y + 6, 44 } end
    if o.type == 'construcao' then
      -- janelas acesas
      L[#L + 1] = { o.x + o.width / 2, o.y + o.height - 12, 30 }
    end
  end
  for _, l in ipairs(Placed.lights(map.id)) do L[#L + 1] = l end
  return L
end

function W.draw(font)
  local map = W.map
  local bg = map.background
  love.graphics.clear(tonumber(bg:sub(2, 3), 16) / 255, tonumber(bg:sub(4, 5), 16) / 255, tonumber(bg:sub(6, 7), 16) / 255, 1)
  Cam.apply()
  map:drawGround()
  Placed.drawFloor(map.id)
  Farm.drawSoil(map.id, Cam)
  -- ordenação por Y
  local list = {}
  for _, s in ipairs(W.static) do list[#list + 1] = s end
  Res.drawables(map.id, list)
  Farm.drawables(map.id, list, W.time)
  Placed.drawables(map.id, list)
  for _, n in ipairs(NPCs.list) do
    if n.mapa == map.id then
      local a = W.actorFor(n)
      local acao = n.moving and 'andar_' or (n.falando > 0 and 'falar_' or 'parada_')
      a:play(acao .. n.dir)
      a.t = n.anim
      list[#list + 1] = { y = n.y, draw = function()
        love.graphics.setColor(0.15, 0.1, 0.2, 0.35)
        love.graphics.ellipse('fill', math.floor(n.x), math.floor(n.y), 5, 2)
        love.graphics.setColor(1, 1, 1, 1)
        a:draw(n.x, n.y + 1)
      end }
    end
  end
  local p = W.player
  list[#list + 1] = { y = p.y, draw = function() p:draw() end }
  table.sort(list, function(a, b) return a.y < b.y end)
  for _, d in ipairs(list) do d.draw() end
  map:drawAbove()
  W.drawTarget()
  FX.drawWorld(font)
  Cam.release()
  W.drawLight(map)
end

--- realce do tile alvo
function W.drawTarget()
  if W.hideTarget then return end
  local tx, ty = W.player:facingTile()
  local a = 0.35 + math.sin(W.time * 6) * 0.15
  love.graphics.setColor(1, 0.97, 0.85, a)
  love.graphics.rectangle('line', tx * 16 + 0.5, ty * 16 + 0.5, 15, 15)
  love.graphics.setColor(1, 1, 1, 1)
end

--- noite (multiplicativa) + luzes (aditivas) + chuva
function W.drawLight(map)
  local interior = map.props.interior
  local r, g, b = Clock.tint()
  if interior then r, g, b = 1, 0.96, 0.9 end
  if map.props.caverna then r, g, b = 0.62, 0.62, 0.8 end
  if r < 0.999 or g < 0.999 or b < 0.999 then
    love.graphics.setBlendMode('multiply', 'premultiplied')
    love.graphics.setColor(r, g, b, 1)
    love.graphics.rectangle('fill', 0, 0, Screen.w, Screen.h)
    love.graphics.setBlendMode('alpha')
  end
  local night = interior and 0 or Clock.noite()
  if night > 0.25 then
    love.graphics.setBlendMode('add')
    for _, l in ipairs(lights(map)) do
      local sx, sy = Cam.toScreen(l[1], l[2])
      for i = 3, 1, -1 do
        love.graphics.setColor(0.35 * night / i, 0.25 * night / i, 0.08 * night / i, 1)
        love.graphics.circle('fill', math.floor(sx), math.floor(sy), l[3] * i / 3)
      end
    end
    love.graphics.setBlendMode('alpha')
  end
  -- chuva
  if not interior and not map.props.caverna and Clock.chovendo() then
    love.graphics.setColor(0.6, 0.85, 0.97, 0.55)
    local t = W.time
    for i = 1, 70 do
      local x = (i * 47.3 + t * 60) % (Screen.w + 20) - 10
      local y = (i * 31.7 + t * 260) % (Screen.h + 20) - 10
      love.graphics.line(x, y, x - 2, y + 6)
    end
    love.graphics.setColor(1, 1, 1, 1)
  end
  love.graphics.setColor(1, 1, 1, 1)
  if W.fade > 0 then
    love.graphics.setColor(0.06, 0.05, 0.09, W.fade)
    love.graphics.rectangle('fill', 0, 0, Screen.w, Screen.h)
    love.graphics.setColor(1, 1, 1, 1)
  end
end

return W
