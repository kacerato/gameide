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

local nota, recorte, som, letras
local pontos, tentativas = 0, 0
local x, brilho = 328, 0
local glifos = {}

local function prepararNotas()
  nota = g.newImage("festa.png")
  recorte = g.newQuad(0, 32, 32, 32, 128, 160)
  som = love.audio.newSource("nota.wav", "static")
  letras = g.newImage("letreiro.png")
  local alfabeto = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 !?.-/:+"
  for i = 1, #alfabeto do
    local u = (i - 1) % 16 * 6
    local v = math.floor((i - 1) / 16) * 11
    glifos[alfabeto:sub(i,i)] = g.newQuad(u, v, 6, 11, 96, 44)
  end
end

local function escrever(frase, centro, topo)
  g.setColor(1, 1, 1)
  for i = 1, #frase do
    local letra = glifos[frase:sub(i,i)]
    g.draw(letras, letra, centro - #frase * 3 + (i - 1) * 6, topo)
  end
end

local function atualizarNotas(dt)
  brilho = math.max(0, brilho - dt)
  if tentativas == 8 then return end
  x = x - 120 * dt
  local pegou = math.abs(x - 57) < 17 and y < 122
  if pegou then
    pontos = pontos + 1
    brilho = 0.36
    som:stop()
    som:play()
  end
  if pegou or x < 35 then
    tentativas = tentativas + 1
    x = x + 180
  end
end

local function desenharNotas()
  if tentativas < 8 then
    g.setColor(1, 1, 1)
    g.draw(nota, recorte, math.floor(x) - 16, 73)
    g.setColor(1, 0.77, 0.26)
    g.rectangle("fill", 96, 147, 18, 5)
    for i = 1, 8 do
      if i <= pontos then g.setColor(1,0.81,0.28)
      elseif i <= tentativas then g.setColor(0.78,0.31,0.32)
      else g.setColor(0.42,0.29,0.46) end
      g.rectangle("fill", 8 + (i - 1) * 11, 162, 8, 6)
    end
    escrever("PULE NA MARCA AMARELA", 211, 159)
  else
    g.setColor(0.19, 0.10, 0.25)
    g.rectangle("fill", 57, 41, 206, 48)
    escrever(pontos >= 6 and "O BLOCO VAI PASSAR!" or "VAMOS ENSAIAR?", 160, 48)
    escrever(pontos .. " DE 8 NOTAS", 160, 66)
    escrever("TOQUE PARA RECOMECAR", 160, 159)
  end
  if brilho > 0 then
    g.setColor(1, 0.95, 0.5, brilho / 0.36)
    for i = 1, 8 do
      local r, a = 33 - brilho * 66, i * math.pi / 4
      g.rectangle("fill", 57 + r * math.cos(a), 90 + r * math.sin(a), 3, 3)
    end
  end
end

local function saltar()
  if tentativas == 8 then
    pontos, tentativas, x = 0, 0, 328
    return
  end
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
  prepararNotas()
  ceu = g.newImage("ceu1.png")
  morros = g.newImage("morros1.png")
  vila = g.newImage("vila1.png")
  bandeiras = g.newImage("bandeiras.png")
end

function love.update(dt)
  tempo = tempo + dt
  gravidade(dt)
  atualizarNotas(dt)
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
  desenharNotas()
  g.pop()
end
