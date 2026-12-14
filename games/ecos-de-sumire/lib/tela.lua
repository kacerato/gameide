-- Coordenadas do Solar2D em paisagem. Mantém o centro do palco em (240,135).
local unpack = table.unpack or unpack
local M = { alvo = 34 }
function M.tamanho()
  return M.largura or display.actualContentWidth, M.altura or display.actualContentHeight
end
function M.area()
  if M.simulada then return unpack(M.simulada) end
  local l, t = display.safeScreenOriginX or display.screenOriginX, display.safeScreenOriginY or display.screenOriginY
  local w, h = display.safeActualContentWidth or display.actualContentWidth, display.safeActualContentHeight or display.actualContentHeight
  return math.ceil(l + 6), math.ceil(t + 4), math.floor(l + w - 6), math.floor(t + h - 10)
end
return M
