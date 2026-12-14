-- Primeiro Compasso
local g = love.graphics
local tempo = 0
local ceu, morros, vila, bandeiras

local gato
local quadros = {}
local y, velocidade = 145, 0

local function prepararGato()
  gato = g.newImage("batuque.png")
  for i = 0, 7 do
    quadros[i] = g.newQuad(i * 32, 32, 32, 32, 256, 128)
  end
  quadros.salto = g.newQuad(0, 64, 32, 32, 256, 128)
end

local function desenharGato()
  local i = math.floor(tempo * 13) % 8
  local pose = y < 145 and quadros.salto or quadros[i]
  g.setColor(1, 1, 1)
  g.draw(gato, pose, 41, math.floor(y) - 32)
end

local function saltar()
  if y == 145 then velocidade = -245 end
end

local function gravidade(dt)
  velocidade = velocidade + 620 * dt
  y = math.min(145, y + velocidade * dt)
  if y == 145 then velocidade = 0 end
end

function love.keypressed(tecla)
  if tecla == "space" then saltar() end
end

function love.touchpressed() saltar() end
function love.mousepressed() saltar() end

function love.load()
  love.window.setMode(960, 540)
  g.setDefaultFilter("nearest", "nearest")
  prepararGato()
  ceu = g.newImage("ceu1.png")
  morros = g.newImage("morros1.png")
  vila = g.newImage("vila1.png")
  bandeiras = g.newImage("bandeiras.png")
end

function love.update(dt)
  tempo = tempo + dt
  gravidade(dt)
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
  desenharGato()
  g.pop()
end
