-- Primeiro Compasso
local g = love.graphics
local tempo = 0
local ceu, morros, vila, bandeiras

function love.load()
  love.window.setMode(960, 540)
  g.setDefaultFilter("nearest", "nearest")
  ceu = g.newImage("ceu1.png")
  morros = g.newImage("morros1.png")
  vila = g.newImage("vila1.png")
  bandeiras = g.newImage("bandeiras.png")
end

function love.update(dt)
  tempo = tempo + dt
end

local function rua()
  g.setColor(1, 1, 1)
  g.draw(ceu, 0, 0)
  g.draw(morros, 0, -14)
  local x = math.floor(tempo * 18) % 640
  g.draw(vila, -x, -11)
  g.draw(vila, 640 - x, -11)
  g.draw(bandeiras, 0, -6)
  g.setColor(0.19, 0.10, 0.25)
  g.rectangle("fill", 0, 145, 320, 35)
  for i = -1, 20 do
    local px = i * 16 - math.floor(tempo * 120) % 16
    g.setColor(0.80, 0.23, 0.27)
    g.rectangle("fill", px, 145, 15, 7)
    g.setColor(1, 0.65, 0.31)
    g.rectangle("fill", px, 145, 15, 2)
  end
end

function love.draw()
  g.push()
  g.scale(g.getWidth() / 320, g.getHeight() / 180)
  rua()
  g.pop()
end
