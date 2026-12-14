-- Geometria da tela em paisagem. O palco central é 480×270; a largura visível vai de 16:9 a 21:9.
-- area() devolve os limites seguros (L, T, R, B) já com margens; o teste de layout injeta M.simulada.
local unpack = table.unpack or unpack
local M = { W = 480, H = 270, alvo = 36 }

--- limites da tela visível inteira (sem margens): esquerda, topo, direita, base
function M.tudo()
	if M.simuladaTudo then return unpack(M.simuladaTudo) end
	local l, t = display.screenOriginX, display.screenOriginY
	return l, t, l + display.actualContentWidth, t + display.actualContentHeight
end

--- área segura para HUD e botões (respeita recortes de câmera e barras de gesto)
function M.area()
	if M.simulada then return unpack(M.simulada) end
	local l, t = display.safeScreenOriginX or display.screenOriginX, display.safeScreenOriginY or display.screenOriginY
	local w = display.safeActualContentWidth or display.actualContentWidth
	local h = display.safeActualContentHeight or display.actualContentHeight
	return math.ceil(l + 6), math.ceil(t + 4), math.floor(l + w - 6), math.floor(t + h - 8)
end

function M.largura()
	local l, _, r = M.tudo()
	return r - l
end

return M
