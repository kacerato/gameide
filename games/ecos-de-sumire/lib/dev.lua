-- Atalhos de teste (só no simulador / preview da IDE):
-- F1..F4 vão para vila, trilha, bosque, santuário; F5 dá 3 fragmentos e 200 moedas;
-- F6 liga/desliga invencibilidade; F7 dá o Passo de Vento e o Corte de Jade; F8 restaura a cor da ilha.
-- Shift+F1..F4 vão para porto, bambuzal, lago e templo do bambu; Shift+F5 dá 3 fragmentos verdes.
local E = require("lib.estado")

local M = {}
if system.getInfo("environment") ~= "simulator" then return M end

local mapas = { f1 = { "vila", "norte" }, f2 = { "trilha", "sul" }, f3 = { "bosque", "oeste" }, f4 = { "santuario", "sul" } }
local mapas2 = { f1 = { "porto", "barco" }, f2 = { "bambuzal", "sul" }, f3 = { "lago", "oeste" }, f4 = { "templo_bambu", "sul" } }

Runtime:addEventListener("key", function(e)
	if e.phase ~= "down" then return false end
	local Mundo = package.loaded["lib.mundo"]
	if not Mundo or not Mundo.mapa then return false end
	local k = e.keyName
	if e.isShiftDown and mapas2[k] then Mundo.mudarMapa(mapas2[k][1], mapas2[k][2]) return true end
	if e.isShiftDown and k == "f5" then
		E.dar("fragmento_verde", 3 - E.qtd("fragmento_verde")); E.iniciarMissao("verdes"); E.concluirMissao("verdes"); E.iniciarMissao("guardiao")
		Mundo.aviso("[dev] 3 fragmentos verdes") return true
	end
	if mapas[k] then Mundo.mudarMapa(mapas[k][1], mapas[k][2]) return true end
	if k == "f5" then
		E.dar("fragmento_carmim", 3 - E.qtd("fragmento_carmim")); E.dar("moedas", 200)
		E.marcar("carta_entregue"); E.concluirMissao("carta"); E.concluirMissao("fragmentos"); E.iniciarMissao("pipa")
		Mundo.aviso("[dev] 3 fragmentos e 200 moedas")
		return true
	end
	if k == "f6" then M.deus = not M.deus; Mundo.aviso("[dev] invencível: " .. tostring(M.deus)) return true end
	if k == "f7" then E.G.habilidades.vento = true; E.G.habilidades.jade = true; Mundo.aviso("[dev] Passo de Vento + Corte de Jade") return true end
	if k == "f8" then E.G.cores[Mundo.mapa.props.ilha or "papel"] = true; Mundo.mapa:restaurarCor(Mundo.jogador.x, Mundo.jogador.y) return true end
	return false
end)

return M
