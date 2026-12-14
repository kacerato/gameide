-- Vibração opcional (Opções). No Android pede a permissão VIBRATE (build.settings).
local Perfil = require("lib.perfil")
local M = {}
local ultima = 0

function M.curta(forte)
	if not Perfil.dados.opcoes.vibracao then return end
	local agora = system.getTimer()
	if agora - ultima < 120 then return end
	ultima = agora
	pcall(system.vibrate, forte and "impact" or "selection", forte and "heavy" or nil)
end

return M
