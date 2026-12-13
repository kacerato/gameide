-- Inimigos da mina: gosma (saltita), morcego (voa rápido) e pedra-viva (disfarçada de rocha).
-- Vagueiam, perseguem quando veem a jogadora, causam dano por contato e soltam itens.
local Actor = require 'src.entities.actor'
local Manifest = require 'src.core.manifest'
local DATA = require 'src.data.mine'
local U = require 'src.lib.util'

local Enemy = U.class()

function Enemy:init(tipo, x, y, rnd)
  self.tipo = tipo
  self.def = DATA.inimigos[tipo]
  self.x, self.y = x, y
  self.vida = self.def.vida
  self.dir = 'sul'
  self.estado = self.def.disfarce and 'disfarce' or 'vagar'
  self.t = 0
  self.wx, self.wy = 0, 0
  self.kx, self.ky = 0, 0
  self.flash = 0
  self.rnd = rnd or love.math.random
  local anim = Manifest.inimigo(tipo)
  if anim then self.actor = Actor.new(anim) self.actor:play('andar_sul') end
end

function Enemy:box(x, y) x, y = x or self.x, y or self.y return x - 5, y - 6, 10, 6 end

local function blockedAt(world, e, x, y)
  if e.def.voa then
    local tx, ty = math.floor(x / 16), math.floor((y - 3) / 16)
    return world.map:isSolid(tx, ty) and not world.map:isWater(tx, ty)
  end
  local bx, by, bw, bh = e:box(x, y)
  for ty = math.floor(by / 16), math.floor((by + bh - 0.01) / 16) do
    for tx = math.floor(bx / 16), math.floor((bx + bw - 0.01) / 16) do
      if world.blocked(world.map, tx, ty) then return true end
    end
  end
  return false
end

function Enemy:move(world, dx, dy)
  if dx ~= 0 and not blockedAt(world, self, self.x + dx, self.y) then self.x = self.x + dx end
  if dy ~= 0 and not blockedAt(world, self, self.x, self.y + dy) then self.y = self.y + dy end
end

function Enemy:update(dt, world)
  self.t = self.t + dt
  self.flash = math.max(0, self.flash - dt)
  if self.estado == 'morto' then
    if self.actor then self.actor:update(dt) end
    self.removerEm = (self.removerEm or 0.7) - dt
    return
  end
  local p = world.player
  local dx, dy = p.x - self.x, p.y - self.y
  local d = math.sqrt(dx * dx + dy * dy)
  if self.estado == 'disfarce' then
    if d < 30 then self.estado = 'perseguir' end
    return
  end
  -- empurrão ao levar golpe
  if math.abs(self.kx) + math.abs(self.ky) > 1 then
    self:move(world, self.kx * dt, self.ky * dt)
    self.kx, self.ky = self.kx * (1 - 8 * dt), self.ky * (1 - 8 * dt)
  end
  local vel = self.def.vel
  if d < self.def.visao then self.estado = 'perseguir' elseif d > self.def.visao * 1.6 then self.estado = 'vagar' end
  local mx, my = 0, 0
  if self.estado == 'perseguir' and d > 1 then
    mx, my = dx / d, dy / d
    if self.def.voa then mx, my = mx + math.sin(self.t * 6) * 0.6, my + math.cos(self.t * 5) * 0.6 end
  else
    if self.t % 2 < dt * 1.5 or (self.wx == 0 and self.wy == 0) then
      local a = self.rnd() * math.pi * 2
      self.wx, self.wy = math.cos(a) * 0.5, math.sin(a) * 0.5
      if self.rnd() < 0.3 then self.wx, self.wy = 0, 0.0001 end
    end
    mx, my = self.wx, self.wy
  end
  local k = 1
  if self.def.salto then k = (math.sin(self.t * 7) > 0) and 1.6 or 0.15 end -- gosma anda aos pulos
  self:move(world, mx * vel * k * dt, my * vel * k * dt)
  if math.abs(mx) > math.abs(my) then self.dir = mx > 0 and 'leste' or 'oeste' elseif math.abs(my) > 0.05 then self.dir = my > 0 and 'sul' or 'norte' end
  if self.actor then
    self.actor:play((d < 18 and 'atacar_' or 'andar_') .. self.dir)
    self.actor:update(dt)
  end
  -- contato
  if d < 11 then world.hurtPlayer(self.def.dano, self.x, self.y) end
end

--- golpe da jogadora; retorna true se morreu
function Enemy:hit(dano, fromX, fromY)
  if self.estado == 'morto' then return false end
  if self.estado == 'disfarce' then self.estado = 'perseguir' end
  self.vida = self.vida - dano
  self.flash = 0.15
  local dx, dy = self.x - fromX, self.y - fromY
  local d = math.max(1, math.sqrt(dx * dx + dy * dy))
  self.kx, self.ky = dx / d * 160, dy / d * 160
  if self.vida <= 0 then
    self.estado = 'morto'
    if self.actor then self.actor:play('morrer_' .. self.dir, true) self.actor.forceOnce = true end
    return true
  end
  return false
end

function Enemy:drops()
  local r = {}
  for id, d in pairs(self.def.drops or {}) do
    if self.rnd() < d[1] then r[#r + 1] = { id, love.math.random(d[2], d[3]) } end
  end
  return r
end

function Enemy:draw(time)
  local a = self.estado == 'morto' and math.max(0, (self.removerEm or 0.7) / 0.7) or 1
  love.graphics.setColor(0.15, 0.1, 0.2, 0.35 * a)
  local hy = self.def.voa and (math.sin(time * 5) * 2 - 6) or 0
  love.graphics.ellipse('fill', math.floor(self.x), math.floor(self.y), 5, 2)
  if self.estado == 'disfarce' then
    love.graphics.setColor(1, 1, 1, 1)
    Manifest.drawSprite('pedra', self.x, self.y + 2)
    return
  end
  if self.flash > 0 then love.graphics.setColor(1, 0.5, 0.5, a) else love.graphics.setColor(1, 1, 1, a) end
  if self.actor then
    self.actor:draw(self.x, self.y + 4 + hy)
  else
    love.graphics.circle('fill', self.x, self.y - 5 + hy, 5)
  end
  love.graphics.setColor(1, 1, 1, 1)
end

return Enemy
