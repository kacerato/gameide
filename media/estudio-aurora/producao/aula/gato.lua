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
