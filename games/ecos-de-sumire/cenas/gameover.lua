-- Game over: tentar de novo (último save) ou voltar ao título.
local composer = require("composer")
local Atlas = require("lib.atlas")
local UI = require("lib.ui")
local Input = require("lib.input")
local E = require("lib.estado")
local Som = require("lib.som")

local scene = composer.newScene()
local lista, acao

function scene:create(event)
	local view = self.view
	local W, H = UI.W, UI.H
	local f = display.newRect(view, W / 2, H / 2, display.actualContentWidth, display.actualContentHeight)
	f:setFillColor(0.1, 0.07, 0.12)
	UI.texto(view, "A tinta secou...", W / 2, 70, 20, UI.cores.carmim, { ax = 0.5 })
	UI.texto(view, "Sumirê precisa de um descanso.", W / 2, 100, 10, UI.cores.papel, { ax = 0.5, fonte = UI.fonteN })
	local s = Atlas.imagem(view, "mensageira", "dano_sul_0")
	s.x, s.y = W / 2, 145
	s.xScale, s.yScale = 3, 3
	s.alpha = 0.85
end

function scene:show(event)
	if event.phase == "will" then
		Som.musica(nil)
		local g = display.newGroup(); self.view:insert(g)
		local ops = {
			{ rotulo = "Tentar de novo", acao = function()
				Input.desempilharMenu(acao)
				if not E.carregar() then E.reiniciar() end
				E.G.hp = E.G.hpMax
				composer.removeScene("cenas.mundo")
				composer.gotoScene("cenas.mundo", { effect = "fade", time = 400 })
			end },
			{ rotulo = "Voltar ao título", acao = function()
				Input.desempilharMenu(acao)
				composer.gotoScene("cenas.titulo", { effect = "fade", time = 400 })
			end },
		}
		UI.painel(g, UI.W / 2 - 70, 176, 140, 50)
		lista = UI.lista(g, UI.W / 2 - 66, 181, 132, ops, { altura = 20 })
		scene.g = g
		acao = function(a) lista.acao(a) end
		Input.empilharMenu(acao)
	end
end

function scene:hide(event)
	if event.phase == "will" then
		Input.desempilharMenu(acao)
	elseif event.phase == "did" then
		if scene.g then display.remove(scene.g) end
	end
end

scene:addEventListener("create", scene)
scene:addEventListener("show", scene)
scene:addEventListener("hide", scene)
return scene
