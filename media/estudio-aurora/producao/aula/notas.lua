local nota, recorte, som, letras
local pontos, tentativas = 0, 0
local x, brilho = 328, 0
local glifos = {}

local function prepararNotas()
  nota = g.newImage("festa.png")
  recorte = g.newQuad(0, 32, 32, 32, 128, 160)
  som = love.audio.newSource("sino.wav", "static")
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
