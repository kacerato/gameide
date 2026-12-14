-- Centro de 320×180. O cenário se estende na horizontal em celulares
-- ou na vertical em tablets. Os painéis preservam o tamanho original.
-- Telas largas usam a largura extra em vez de faixas pretas. A área segura do aparelho
-- (recorte da câmera, barra de gestos) vira margens em px virtuais (S.safe) para a UI.
local S = { w = 320, h = 180, scale = 1, ox = 0, oy = 0, MIN_W = 320, MAX_W = 432, safe = { l = 0, r = 0, t = 0, b = 0 } }

function S.load()
  love.graphics.setDefaultFilter('nearest', 'nearest')
  S.resize(love.graphics.getDimensions())
end

local function makeCanvas()
  S.canvas = love.graphics.newCanvas(S.w, S.h)
  S.canvas:setFilter('nearest', 'nearest')
end

function S.resize(ww, wh)
  S.retrato = wh > ww * 1.1
  if ww < 1 or wh < 1 then return end
  local w, h = 320, 180
  if not S.retrato then
    w = math.max(S.MIN_W, math.min(S.MAX_W, math.floor(180 * ww / wh + 0.5)))
    h = math.max(180, math.min(240, math.floor(320 * wh / ww + 0.5)))
  end
  if w ~= S.w or h ~= S.h or not S.canvas then S.w, S.h = w, h makeCanvas() end
  local s = math.min(ww / S.w, wh / S.h)
  local mobile = love.system and (love.system.getOS() == 'Android' or love.system.getOS() == 'iOS')
  -- escala inteira só quando sobra pouco; senão preenche a tela (melhor no celular)
  if not mobile and s >= 2 and s - math.floor(s) < 0.12 then s = math.floor(s) end
  S.scale = s
  S.ox = math.floor((ww - S.w * s) / 2)
  S.oy = math.floor((wh - S.h * s) / 2)
  if S.retrato then S.oy = math.floor(wh * 0.18) end
  -- área segura (LÖVE 11.3+): converte para margens virtuais, com folga para a barra de gestos
  local sl, sr, st, sb = 0, 0, 0, 0
  if love.window and love.window.getSafeArea then
    local ok, x, y, aw, ah = pcall(love.window.getSafeArea)
    if ok and x then
      sl = math.max(0, (x - S.ox) / s)
      st = math.max(0, (y - S.oy) / s)
      sr = math.max(0, (S.ox + S.w * s - (x + aw)) / s)
      sb = math.max(0, (S.oy + S.h * s - (y + ah)) / s)
    end
  end
  local g = mobile and 4 or 0
  S.safe = { l = math.ceil(sl) + g, r = math.ceil(sr) + g, t = math.ceil(st), b = math.max(math.ceil(sb), mobile and 6 or 0) }
end

--- px virtuais por dp (para tamanhos mínimos de toque)
-- pixels físicos por dp = getDPIScale (densidade do Android: 520 dpi -> 3,25);
-- pixels físicos por px virtual = altura física / S.h
function S.dp(n)
  local dpi = love.window and love.window.getDPIScale and love.window.getDPIScale() or 1
  local ph = love.graphics.getPixelHeight and love.graphics.getPixelHeight() or (S.h * S.scale)
  return n * dpi / (ph / S.h)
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
    local ww = love.graphics.getDimensions()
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
