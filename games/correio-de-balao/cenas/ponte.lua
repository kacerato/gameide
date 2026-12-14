-- Cena vazia de passagem: permite reiniciar o voo (o Composer não vai de uma cena para ela mesma).
local composer = require("composer")
local cena = composer.newScene()
function cena:show(e)
	if e.phase == "did" then
		local p = e.params or {}
		timer.performWithDelay(1, function() composer.gotoScene(p.destino or "cenas.titulo", { params = p.params }) end)
	end
end
cena:addEventListener("show", cena)
return cena
