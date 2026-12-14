-- Piloto automático para testes e gravação (só desenvolvimento; tools/ fica fora do build).
-- No REPL do depurador da IDE:  require("tools.piloto").ligar()   /   .desligar()
-- Mira cartas quando a bolsa tem espaço, sobrevoa caixas e solta o pacote calculando a queda, desvia de pássaros e raios.
local M = {}
local ouvinte

local function estado() return require("cenas.voo").estado() end

local function alvoDoPiloto(V)
	local B = V.balao
	local alvoY, motivo = 120, "cruzeiro"
	local melhor = 1e9
	for _, o in ipairs(V.ativos) do
		local dx = o.x - B.x
		if o.tipo == "carta" and not o.pego and B.bolsa < B.bolsaMax and dx > -4 and dx < 360 and dx < melhor then
			melhor, alvoY, motivo = dx, o.y, "carta"
		elseif o.tipo == "caixa" and not o.entregue and B.bolsa > 0 and dx > -10 and dx < 420 and dx < melhor then
			melhor, alvoY, motivo = dx, o.y - 62, "caixa"
			M.caixa = o
		elseif o.tipo == "combustivel" and dx > 0 and dx < 300 and B.comb < B.combMax * 0.6 and dx < melhor then
			melhor, alvoY, motivo = dx, o.y, "combustível"
		end
	end
	-- desvia de pássaros e raios à frente
	for _, o in ipairs(V.ativos) do
		local dx = o.x - B.x
		if o.tipo == "passaro" and not o.fugindo and dx > -20 and dx < 150 and math.abs(o.y - alvoY) < 34 then
			alvoY = o.y + (o.y > 120 and -52 or 52); motivo = "desvio"
		elseif o.tipo == "tempestade" and dx > -30 and dx < 150 then
			alvoY = math.max(alvoY, 186); motivo = "raio"
		end
	end
	return math.max(40, math.min(205, alvoY)), motivo
end

local function soltarSeAcerta(V)
	local B, cx = V.balao, M.caixa
	if not cx or cx.entregue or B.bolsa <= 0 then return end
	local dy = (cx.y - 14) - (B.y + 26)
	if dy <= 0 then return end
	local v0 = math.max(30, B.vy * 0.5 + 40)
	local g = 294
	local t = (-v0 + math.sqrt(v0 * v0 + 2 * g * dy)) / g
	local x = B.x + B.vx * 0.85 * t * 0.93
	if math.abs(x - (cx.x - 1)) < 5 and math.abs(V.t - (M.ultimo or -9)) > 0.6 then
		M.ultimo = V.t
		require("cenas.voo").soltar()
	end
end

function M.ligar()
	M.desligar()
	M.ultimo, M.caixa = nil, nil
	ouvinte = function()
		local V = estado()
		if not V or not V.balao or V.pausado then return end
		if V.intro then require("cenas.voo"):comecar() end
		local B = V.balao
		local alvo, motivo = alvoDoPiloto(V)
		M.motivo = motivo
		V.teclaSegura = (B.y + B.vy * 0.35) > alvo
		soltarSeAcerta(V)
	end
	Runtime:addEventListener("enterFrame", ouvinte)
	return "piloto ligado"
end

function M.desligar()
	if ouvinte then Runtime:removeEventListener("enterFrame", ouvinte); ouvinte = nil end
	local V = estado()
	if V then V.teclaSegura = false end
	return "piloto desligado"
end

return M
