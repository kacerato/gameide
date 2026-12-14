-- Costa Brava • primeiro passeio
local g = love.graphics
local bairro, frota, carro
local x = 591
local esquina = 984
local andando = false

function love.load()
  love.window.setMode(540, 960)
  g.setDefaultFilter("nearest", "nearest")
  bairro = g.newImage("assets/porto.png")
  frota = g.newImage("assets/frota.png")
  carro = g.newQuad(0,0,32,52,
    frota:getDimensions())
end

function love.update(dt)
  -- Segure para chegar à esquina.
  if andando then
    x = math.min(esquina, x + 136 * dt)
  end
end

function love.draw()
  g.push()
  g.scale(2, 2)
  local centro = math.floor(x) - 135
  g.draw(bairro, -centro, -esquina)
  g.draw(frota, carro, 135, 318,
    math.pi / 2, 1, 1, 16, 26)
  g.pop()
end

function love.mousepressed()
  if x >= esquina then x = 591 end
  andando = true
end

function love.mousereleased()
  andando = false
end

love.touchpressed = love.mousepressed
love.touchreleased = love.mousereleased