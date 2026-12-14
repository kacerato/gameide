-- Verifica conquistas no perfil e avisa as novas.
local Perfil = require("lib.perfil")
local Lista = require("dados.conquistas")
local M = { lista = Lista }

--- confere todas; devolve a lista das recém-desbloqueadas (e mostra um aviso para cada)
function M.verificar(silencioso)
	local P = Perfil.dados
	local novas = {}
	for _, c in ipairs(Lista) do
		if not P.conquistas[c.id] and c.teste(P) then
			P.conquistas[c.id] = true
			novas[#novas + 1] = c
			if not silencioso then require("lib.ui").aviso("Conquista: " .. c.nome, "trofeu") end
		end
	end
	if #novas > 0 then Perfil.salvar() end
	return novas
end

function M.total()
	local n = 0
	for _, c in ipairs(Lista) do if Perfil.dados.conquistas[c.id] then n = n + 1 end end
	return n, #Lista
end

return M
