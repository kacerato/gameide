-- Atalhos de teste (só no simulador / preview da IDE):
-- F1..F4 vão para vila, trilha, bosque, santuário; F5 dá 3 fragmentos e 200 moedas;
-- F6 liga/desliga invencibilidade; F7 dá o Passo de Vento; F8 restaura a cor da ilha.
local E = require("lib.estado")

local M = {}
if system.getInfo("environment") ~= "simulator" then return M end

local mapas = { f1 = { "vila", "norte" }, f2 = { "trilha", "sul" }, f3 = { "bosque", "oeste" }, f4 = { "santuario", "sul" } }

Runtime:addEventListener("key", function(e)
	if e.phase ~= "down" then return false end
	local Mundo = package.loaded["lib.mundo"]
	if not Mundo or not Mundo.mapa then return false end
	local k = e.keyName
	if mapas[k] then Mundo.mudarMapa(mapas[k][1], mapas[k][2]) return true end
	if k == "f5" then
		E.dar("fragmento_carmim", 3 - E.qtd("fragmento_carmim")); E.dar("moedas", 200)
		E.marcar("carta_entregue"); E.concluirMissao("carta"); E.concluirMissao("fragmentos"); E.iniciarMissao("pipa")
		Mundo.aviso("[dev] 3 fragmentos e 200 moedas")
		return true
	end
	if k == "f6" then M.deus = not M.deus; Mundo.aviso("[dev] invencível: " .. tostring(M.deus)) return true end
	if k == "f7" then E.G.habilidades.vento = true; Mundo.aviso("[dev] Passo de Vento") return true end
	if k == "f8" then E.G.cores.papel = true; Mundo.mapa:restaurarCor(Mundo.jogador.x, Mundo.jogador.y) return true end
	return false
end)

return M
