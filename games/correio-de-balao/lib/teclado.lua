-- Teclado e botão Voltar do Android numa pilha de tratadores: o do topo recebe primeiro.
-- Cada tratador: function(e) -> true quando consumiu. e.nome normalizado: "voltar" (Esc, Back), "ok" (Enter, espaço).
local M = { pilha = {} }

local NOMES = {
	back = "voltar", escape = "voltar", deleteBack = "voltar",
	enter = "ok", ["return"] = "ok", numPadEnter = "ok", space = "espaco",
	up = "cima", w = "cima", down = "baixo", s = "baixo", left = "esquerda", a = "esquerda", right = "direita", d = "direita",
}

function M.empilhar(fn) M.pilha[#M.pilha + 1] = fn; return fn end
function M.remover(fn)
	for i = #M.pilha, 1, -1 do if M.pilha[i] == fn then table.remove(M.pilha, i) end end
end

local function onKey(e)
	local ev = { nome = NOMES[e.keyName] or e.keyName, tecla = e.keyName, fase = e.phase, bruto = e }
	for i = #M.pilha, 1, -1 do
		local ok, r = pcall(M.pilha[i], ev)
		if not ok then print("teclado: " .. tostring(r)) end
		if r then return true end
	end
	-- Back sem tratador: deixa o sistema fechar o app só na tela de título
	return ev.nome == "voltar" and M.prenderVoltar == true
end
Runtime:addEventListener("key", onKey)
M.prenderVoltar = true

return M
