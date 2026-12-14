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
