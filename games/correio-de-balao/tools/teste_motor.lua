-- Roda o jogo de verdade no Solar2D de desktop (Lua 5.1, Box2D, emissores nativos) com o piloto automático:
-- título → mapa → rotas de cada região → infinito → loja, registrando qualquer erro de Lua.
local M = {}
function M.run(fim)
	local erros = {}
	Runtime:addEventListener("unhandledError", function(e) erros[#erros + 1] = tostring(e.errorMessage) .. "\n" .. tostring(e.stackTrace); return true end)
	require("lib.perfil").desligado = true
	local composer = require("composer")
	local Piloto = require("tools.piloto")
	local passos = {
		{ 1500, function() composer.gotoScene("cenas.mapa") end },
		{ 1500, function() composer.gotoScene("cenas.loja") end },
		{ 1500, function() composer.gotoScene("cenas.voo", { params = { modo = "campanha", rota = "r1-1" } }); timer.performWithDelay(300, function() Piloto.ligar() end) end },
		{ 15000, function() composer.gotoScene("cenas.ponte", { params = { destino = "cenas.voo", params = { modo = "campanha", rota = "r3-5" } } }); timer.performWithDelay(600, function() Piloto.ligar() end) end },
		{ 15000, function() composer.gotoScene("cenas.ponte", { params = { destino = "cenas.voo", params = { modo = "campanha", rota = "r4-3" } } }); timer.performWithDelay(600, function() Piloto.ligar() end) end },
		{ 15000, function() composer.gotoScene("cenas.ponte", { params = { destino = "cenas.voo", params = { modo = "infinito" } } }); timer.performWithDelay(600, function() Piloto.ligar(); local V = require("cenas.voo").estado(); if V then V.balao.ferir = function() return false, false end; V.balao.x = 2200 end end) end },
		{ 20000, function()
			local V = require("cenas.voo").estado()
			local info = V and ("infinito x=" .. math.floor(V.balao.x) .. " regiao=" .. V.regiao .. " entregas=" .. V.entregas) or "sem voo"
			Piloto.desligar()
			composer.gotoScene("cenas.titulo")
			timer.performWithDelay(1500, function() fim(#erros == 0, info .. "\n" .. table.concat(erros, "\n---\n")) end)
		end },
	}
	local t = 0
	for _, p in ipairs(passos) do
		t = t + p[1]
		timer.performWithDelay(t, function()
			local ok, err = pcall(p[2])
			if not ok then erros[#erros + 1] = tostring(err) end
		end)
	end
end
return M
