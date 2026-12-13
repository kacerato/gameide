-- Resolução virtual 320x180 desenhada num canvas e ampliada para a janela (escala inteira
-- quando possível). Converte coordenadas de tela <-> virtuais para toque e mouse.
local S = { w = 320, h = 180, scale = 1, ox = 0, oy = 0 }

function S.load()
  love.graphics.setDefaultFilter('nearest', 'nearest')
  S.canvas = love.graphics.newCanvas(S.w, S.h)
  S.canvas:setFilter('nearest', 'nearest')
  S.resize(love.graphics.getDimensions())
end

function S.resize(ww, wh)
  local s = math.min(ww / S.w, wh / S.h)
  if s >= 1 then s = math.max(1, math.floor(s * 4) / 4) end -- passos de 0.25 para nitidez razoável
  if s >= 2 and ww / S.w >= math.floor(s) and wh / S.h >= math.floor(s) and s - math.floor(s) < 0.5 then s = math.floor(s) end
  S.scale = s
  S.ox = math.floor((ww - S.w * s) / 2)
  S.oy = math.floor((wh - S.h * s) / 2)
  S.retrato = wh > ww * 1.1
  -- em retrato o jogo fica no terço de cima e o aviso de girar vai embaixo
  if S.retrato then S.oy = math.floor(wh * 0.18) end
end

function S.toVirtual(x, y) return (x - S.ox) / S.scale, (y - S.oy) / S.scale end

function S.begin()
  love.graphics.setCanvas(S.canvas)
  love.graphics.clear(0.06, 0.05, 0.09, 1)
  love.graphics.origin()
end

function S.finish()
  love.graphics.setCanvas()
  love.graphics.origin()
  love.graphics.clear(0.02, 0.02, 0.03, 1)
  love.graphics.setColor(1, 1, 1, 1)
  love.graphics.setShader()
  love.graphics.setBlendMode('alpha', 'premultiplied')
  love.graphics.draw(S.canvas, S.ox, S.oy, 0, S.scale, S.scale)
  love.graphics.setBlendMode('alpha')
  if S.retrato and S.font then
    local ww, wh = love.graphics.getDimensions()
    local k = math.max(2, math.floor(S.scale * 1.5))
    local msg = { 'Gire o aparelho', 'para jogar na horizontal' }
    for i, m in ipairs(msg) do
      local w = S.font:getWidth(m) * k
      love.graphics.setFont(S.font)
      love.graphics.setColor(0.97, 0.76, 0.51, 1)
      love.graphics.print(m, math.floor((ww - w) / 2), math.floor(S.oy + S.h * S.scale + 40 + (i - 1) * 12 * k), 0, k, k)
    end
    love.graphics.setColor(1, 1, 1, 1)
  end
end

return S
