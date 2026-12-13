-- Efeitos ("juice"): partículas simples, números flutuantes, animações de efeito do atlas
-- "efeitos" (orvalho, terra, gotas, folhas, colheita) e itens voando até a barra.
local Assets = require 'src.core.assets'

local FX = { parts = {}, floats = {}, anims = {}, flyers = {}, systems = {} }

local COLORS = {
  terra = { { 0.74, 0.42, 0.29 }, { 0.46, 0.23, 0.21 } },
  agua = { { 0.6, 0.85, 0.97 }, { 0, 0.6, 0.86 } },
  folha = { { 0.52, 0.78, 0.41 }, { 0.28, 0.62, 0.29 } },
  pedra = { { 0.75, 0.8, 0.86 }, { 0.55, 0.61, 0.71 } },
  madeira = { { 0.92, 0.65, 0.42 }, { 0.46, 0.23, 0.21 } },
  brilho = { { 1, 0.95, 0.6 }, { 1, 1, 1 } },
}

function FX.burst(x, y, kind, n, spread)
  local cols = COLORS[kind] or COLORS.terra
  for _ = 1, n or 6 do
    local a = love.math.random() * math.pi * 2
    local s = 20 + love.math.random() * (spread or 30)
    FX.parts[#FX.parts + 1] = { x = x, y = y, vx = math.cos(a) * s, vy = math.sin(a) * s - 30, life = 0.35 + love.math.random() * 0.3, t = 0, c = cols[love.math.random(#cols)], g = 140 }
  end
end

function FX.float(x, y, text, color)
  FX.floats[#FX.floats + 1] = { x = x, y = y, text = text, t = 0, life = 1.1, c = color or { 1, 1, 1 } }
end

--- animação de efeito do atlas "efeitos" (tocada uma vez)
function FX.anim(name, x, y)
  local ok, an = pcall(Assets.anim, 'efeitos')
  if not ok or not an.clips[name] then return end
  FX.anims[#FX.anims + 1] = { clip = an.clips[name], atlas = an.atlas, x = x, y = y, t = 0 }
end

--- ícone que voa do mundo até um ponto da tela (coords de tela)
function FX.fly(icon, wx, wy, sx, sy, cam)
  FX.flyers[#FX.flyers + 1] = { icon = icon, wx = wx, wy = wy, sx = sx, sy = sy, t = 0, cam = cam }
end

--- rajada de um efeito .particles.json no mundo (ex.: lanternas subindo, poeira)
function FX.particles(name, x, y, n)
  local Particles = require 'src.fx.particles'
  local path = require('src.core.manifest').particulas(name)
  local ok, sys = pcall(Particles.new, path)
  if not ok then print('[fx] ' .. tostring(sys)) return end
  sys.ps:emit(n or 10)
  FX.systems[#FX.systems + 1] = { sys = sys, x = x, y = y }
end

function FX.update(dt)
  for i = #FX.systems, 1, -1 do
    local s = FX.systems[i]
    s.sys.ps:update(dt)
    if s.sys.ps:getCount() == 0 then table.remove(FX.systems, i) end
  end
  for i = #FX.parts, 1, -1 do
    local p = FX.parts[i]
    p.t = p.t + dt
    p.vy = p.vy + p.g * dt
    p.x, p.y = p.x + p.vx * dt, p.y + p.vy * dt
    if p.t >= p.life then table.remove(FX.parts, i) end
  end
  for i = #FX.floats, 1, -1 do
    local f = FX.floats[i]
    f.t = f.t + dt
    if f.t >= f.life then table.remove(FX.floats, i) end
  end
  for i = #FX.anims, 1, -1 do
    local a = FX.anims[i]
    a.t = a.t + dt
    if a.t * a.clip.fps >= #a.clip.frames then table.remove(FX.anims, i) end
  end
  for i = #FX.flyers, 1, -1 do
    local f = FX.flyers[i]
    f.t = f.t + dt * 2.2
    if f.t >= 1 then table.remove(FX.flyers, i) end
  end
end

function FX.drawWorld(font)
  local Particles = require 'src.fx.particles'
  for _, s in ipairs(FX.systems) do Particles.draw(s.sys, s.x, s.y) end
  for _, a in ipairs(FX.anims) do
    local i = math.min(#a.clip.frames, math.floor(a.t * a.clip.fps) + 1)
    Assets.draw(a.atlas, a.clip.frames[i], a.x, a.y, 0.5, 0.5)
  end
  for _, p in ipairs(FX.parts) do
    love.graphics.setColor(p.c[1], p.c[2], p.c[3], 1 - p.t / p.life * 0.5)
    love.graphics.rectangle('fill', math.floor(p.x), math.floor(p.y), 1, 1)
  end
  love.graphics.setFont(font)
  for _, f in ipairs(FX.floats) do
    local k = f.t / f.life
    local y = f.y - 12 * k - 4
    local w = font:getWidth(f.text)
    love.graphics.setColor(0.25, 0.15, 0.19, 1 - k)
    love.graphics.print(f.text, math.floor(f.x - w / 2) + 1, math.floor(y) + 1)
    love.graphics.setColor(f.c[1], f.c[2], f.c[3], 1 - k)
    love.graphics.print(f.text, math.floor(f.x - w / 2), math.floor(y))
  end
  love.graphics.setColor(1, 1, 1, 1)
end

function FX.drawScreen(cam)
  for _, f in ipairs(FX.flyers) do
    local x0, y0 = f.wx - cam.x, f.wy - cam.y
    local t = f.t
    local x = x0 + (f.sx - x0) * t
    local y = y0 + (f.sy - y0) * t - math.sin(t * math.pi) * 24
    -- estica ao saltar e amassa ao chegar
    local k = t < 0.25 and math.sin(t / 0.25 * math.pi) * 0.35 or (t > 0.85 and -math.sin((t - 0.85) / 0.15 * math.pi) * 0.3 or 0)
    Assets.drawRef(f.icon, x, y, 0.5, 0.5, 1 - k * 0.6, 1 + k)
  end
end

function FX.clear() FX.parts, FX.floats, FX.anims, FX.flyers, FX.systems = {}, {}, {}, {}, {} end

return FX
