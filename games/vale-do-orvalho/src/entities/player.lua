-- A cartógrafa Lia: movimento com colisão por eixo, direção, animações de ferramenta.
local Actor = require 'src.entities.actor'
local Input = require 'src.core.input'
local U = require 'src.lib.util'

local Player = U.class()

Player.VEL = 64
Player.VEL_CORRER = 88
Player.HW, Player.HH = 5, 3 -- meia-caixa dos pés

local DIRV = { sul = { 0, 1 }, norte = { 0, -1 }, leste = { 1, 0 }, oeste = { -1, 0 } }
Player.DIRV = DIRV

-- clipes por ferramenta
local CLIPE = { enxada = 'carpir', regador = 'regar', machado = 'machado', picareta = 'picareta', foice = 'colher', vara = 'lancar', mao = 'colher', semente = 'colher' }

function Player:init(x, y, dir)
  self.x, self.y, self.dir = x, y, dir or 'sul'
  self.actor = Actor.new('cartografa')
  self.actor:play('parada_' .. self.dir)
  self.acao = nil
  self.passos = 0
end

--- caixa de colisão dos pés
function Player:box(x, y) x, y = x or self.x, y or self.y return x - Player.HW, y - Player.HH * 2, Player.HW * 2, Player.HH * 2 end

--- tile à frente (alvo das ferramentas)
function Player:facingTile()
  local v = DIRV[self.dir]
  local fx, fy = self.x + v[1] * 12, self.y - 3 + v[2] * 12
  return math.floor(fx / 16), math.floor(fy / 16)
end
function Player:tile() return math.floor(self.x / 16), math.floor((self.y - 3) / 16) end

--- inicia uma ação animada; `onHit` roda no meio da animação
function Player:startAction(kind, onHit, fps)
  if self.acao then return false end
  local clip = (CLIPE[kind] or 'colher') .. '_' .. self.dir
  self.actor:play(clip, true)
  self.actor.forceOnce = true
  self.acao = { kind = kind, onHit = onHit, fps = fps or 16, hit = false, t = 0 }
  return true
end

function Player:update(dt, world)
  local a = self.acao
  if a then
    a.t = a.t + dt
    local c = self.actor.anim.clips[self.actor.clip]
    local n = c and #c.frames or 6
    local prog = a.t * a.fps / n
    self.actor.t = a.t * a.fps / (c and c.fps or a.fps)
    if not a.hit and prog >= 0.5 then a.hit = true if a.onHit then a.onHit() end end
    if prog >= 1 then self.acao = nil self.actor.forceOnce = false self.actor:play('parada_' .. self.dir, true) end
    return
  end
  if self.congelada then self.actor:play('parada_' .. self.dir) self.actor:update(dt) return end
  local ax, ay = Input.axis()
  local moving = math.abs(ax) > 0.05 or math.abs(ay) > 0.05
  if moving then
    if math.abs(ax) > math.abs(ay) + 0.1 then self.dir = ax > 0 and 'leste' or 'oeste'
    elseif math.abs(ay) > 0.05 then self.dir = ay > 0 and 'sul' or 'norte' end
    local vel = Input.isDown('correr') and Player.VEL_CORRER or Player.VEL
    local dx, dy = ax * vel * dt, ay * vel * dt
    local ox, oy = self.x, self.y
    self:moveAxis(world, dx, 0)
    self:moveAxis(world, 0, dy)
    local moved = math.abs(self.x - ox) + math.abs(self.y - oy)
    self.passos = self.passos + moved
    self.actor:play('andar_' .. self.dir)
    -- quando travado num canto, desliza ao redor (ajuda no toque)
    if moved < 0.01 then self.actor:play('parada_' .. self.dir) end
  else
    self.actor:play('parada_' .. self.dir)
  end
  self.actor:update(dt)
end

function Player:moveAxis(world, dx, dy)
  if dx == 0 and dy == 0 then return end
  local nx, ny = self.x + dx, self.y + dy
  if not world.collides(self, nx, ny) then self.x, self.y = nx, ny return end
  -- tentar escorregar em quinas (até 4 px)
  -- tolerância generosa: no joystick de toque é difícil alinhar com portas de 1 tile
  for off = 1, 8 do
    for _, s in ipairs({ off, -off }) do
      if dx ~= 0 and not world.collides(self, nx, ny + s) and not world.collides(self, self.x, self.y + s) then self.x, self.y = nx, ny + s * 0.5 return end
      if dy ~= 0 and not world.collides(self, nx + s, ny) and not world.collides(self, self.x + s, self.y) then self.x, self.y = nx + s * 0.5, ny return end
    end
  end
  -- ímã de porta: empurrando contra a parede com uma porta perto, desliza até alinhar com ela
  if world.doorNudge then
    local ox, oy = world.doorNudge(self, dx, dy)
    if ox ~= 0 or oy ~= 0 then
      local step = math.max(math.abs(dx), math.abs(dy))
      local mx = ox ~= 0 and (ox > 0 and math.min(ox, step) or math.max(ox, -step)) or 0
      local my = oy ~= 0 and (oy > 0 and math.min(oy, step) or math.max(oy, -step)) or 0
      if not world.collides(self, self.x + mx, self.y + my) then self.x, self.y = self.x + mx, self.y + my end
    end
  end
end

function Player:draw()
  -- sombra
  love.graphics.setColor(0.15, 0.1, 0.2, 0.35)
  love.graphics.ellipse('fill', math.floor(self.x), math.floor(self.y), 5, 2)
  love.graphics.setColor(1, 1, 1, 1)
  self.actor:draw(self.x, self.y + 1)
end

return Player
