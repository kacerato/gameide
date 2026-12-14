-- Tela virtual de 180 px de altura e largura variável (320 a 420: 16:9 até 21:9).
-- Em telas 4:3 a altura cresce até 240. A área segura do aparelho vira margens virtuais.
local Tela = { w = 320, h = 180, escala = 1, ox = 0, oy = 0, MIN_W = 320, MAX_W = 420, seguro = { l = 0, r = 0, t = 0, b = 0 } }

function Tela.mobile()
  local os = love.system and love.system.getOS() or ''
  return os == 'Android' or os == 'iOS'
end

function Tela.carregar()
  love.graphics.setDefaultFilter('nearest', 'nearest')
  Tela.redimensionar(love.graphics.getDimensions())
end

local function novoCanvas()
  Tela.canvas = love.graphics.newCanvas(Tela.w, Tela.h)
  Tela.canvas:setFilter('nearest', 'nearest')
  Tela.versao = (Tela.versao or 0) + 1
end

--- recalcula a tela virtual para uma janela ww×wh (também usado pelo teste de layout)
function Tela.redimensionar(ww, wh, seguro)
  if ww < 1 or wh < 1 then return end
  Tela.retrato = wh > ww * 1.05
  local w, h = 320, 180
  if not Tela.retrato then
    w = math.max(Tela.MIN_W, math.min(Tela.MAX_W, math.floor(180 * ww / wh + 0.5)))
    h = math.max(180, math.min(240, math.floor(w * wh / ww + 0.5)))
  end
  if w ~= Tela.w or h ~= Tela.h or not Tela.canvas then Tela.w, Tela.h = w, h novoCanvas() end
  local s = math.min(ww / Tela.w, wh / Tela.h)
  if not Tela.mobile() and s >= 2 and s - math.floor(s) < 0.1 then s = math.floor(s) end
  Tela.escala = s
  Tela.ox = math.floor((ww - Tela.w * s) / 2)
  Tela.oy = math.floor((wh - Tela.h * s) / 2)
  if Tela.retrato then Tela.oy = math.floor(wh * 0.12) end
  local sl, sr, st, sb = 0, 0, 0, 0
  if seguro then
    sl, sr, st, sb = seguro.l, seguro.r, seguro.t, seguro.b
  elseif love.window and love.window.getSafeArea then
    local ok, x, y, aw, ah = pcall(love.window.getSafeArea)
    if ok and x then
      sl = math.max(0, (x - Tela.ox) / s)
      st = math.max(0, (y - Tela.oy) / s)
      sr = math.max(0, (Tela.ox + Tela.w * s - (x + aw)) / s)
      sb = math.max(0, (Tela.oy + Tela.h * s - (y + ah)) / s)
    end
  end
  local folga = Tela.mobile() and 4 or 0
  Tela.seguro = { l = math.ceil(sl) + folga, r = math.ceil(sr) + folga, t = math.ceil(st), b = math.max(math.ceil(sb), Tela.mobile() and 4 or 0) }
end

--- retângulo útil (dentro da área segura)
function Tela.util()
  local s = Tela.seguro
  return s.l, s.t, Tela.w - s.l - s.r, Tela.h - s.t - s.b
end

function Tela.paraVirtual(x, y) return (x - Tela.ox) / Tela.escala, (y - Tela.oy) / Tela.escala end

function Tela.comecar()
  love.graphics.setCanvas(Tela.canvas)
  love.graphics.clear(0.04, 0.06, 0.15, 1)
  love.graphics.origin()
end

function Tela.terminar(fonte)
  love.graphics.setCanvas()
  love.graphics.origin()
  love.graphics.clear(0.02, 0.03, 0.08, 1)
  love.graphics.setColor(1, 1, 1, 1)
  love.graphics.setShader()
  love.graphics.setBlendMode('alpha', 'premultiplied')
  love.graphics.draw(Tela.canvas, Tela.ox, Tela.oy, 0, Tela.escala, Tela.escala)
  love.graphics.setBlendMode('alpha')
  if Tela.retrato and fonte then
    local ww = love.graphics.getDimensions()
    local k = math.max(2, math.floor(Tela.escala * 1.5))
    love.graphics.setFont(fonte)
    love.graphics.setColor(1, 0.81, 0.43, 1)
    for i, m in ipairs({ 'Gire o aparelho', 'para jogar na horizontal' }) do
      local w = fonte:getWidth(m) * k
      love.graphics.print(m, math.floor((ww - w) / 2), math.floor(Tela.oy + Tela.h * Tela.escala + 30 + (i - 1) * 12 * k), 0, k, k)
    end
    love.graphics.setColor(1, 1, 1, 1)
  end
end

return Tela
