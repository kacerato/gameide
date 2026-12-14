-- Tela de título: usa a composição de assets/titulo.json (arte do design).
local composer = require("composer")
local Atlas = require("lib.atlas")
local UI = require("lib.ui")
local Input = require("lib.input")
local E = require("lib.estado")
local Som = require("lib.som")

local scene = composer.newScene()
local lista, acao

local function iniciar(continuar)
	Input.desempilharMenu(acao)
	if continuar then E.carregar() else E.reiniciar() end
	Som.tocar("confirmar")
	composer.removeScene("cenas.mundo")
	composer.gotoScene("cenas.mundo", { effect = "fade", time = 500 })
end

function scene:create(event)
	local view = self.view
	local W, H = UI.W, UI.H
	local aw, ah = require("lib.tela").tamanho()
	local fundo = display.newRect(view, W / 2, H / 2, aw, ah)
	fundo:setFillColor(0.96, 0.91, 0.81)
	local arqTitulo = Atlas.arquivo("titulo")
	local pastaTitulo = arqTitulo:match("^(.*/)") or "assets/"
	local t = Atlas.lerJson(arqTitulo)
	local esc = t and (W / t.width) or 1
	local comp = display.newGroup(); view:insert(comp)
	comp.xScale, comp.yScale = esc, esc
	scene.botao = nil
	if t then
		for _, l in ipairs(t.layers) do
			local img = display.newImage(comp, pastaTitulo .. l.image)
			if img then
				img.anchorX, img.anchorY = 0, 0
				img.x, img.y = l.x, l.y
				if l.image == "fundo.png" then
					local k = math.max(aw / t.width, ah / t.height) / esc
					img.xScale, img.yScale = k, k
					img.x, img.y = (1 - k) * t.width / 2, (1 - k) * t.height / 2
				end
				if l.action == "iniciar" then
					img.y = math.min(img.y, 148)
					img.yScale = math.max(1, 34 / (img.height * esc))
					scene.botao = img
					img:addEventListener("touch", function(e) if e.phase == "ended" then iniciar(E.existe()) end return true end)
				end
				if l.image == "logo.png" then
					transition.to(img, { y = l.y + 2, time = 1400, iterations = 0, transition = easing.continuousLoop })
				end
			end
		end
	else
		UI.texto(view, "Ecos de Sumirê", W / 2, 60, 24, UI.cores.tinta, { ax = 0.5 })
	end
end

function scene:show(event)
	if event.phase == "will" then
		Input.limpar()
		if lista then display.remove(lista.grupo) lista = nil end
		local ops = {}
		local temSave = E.existe()
		local view = self.view
		local function reabrir() Input.empilharMenu(acao) end
		if temSave then ops[#ops + 1] = { rotulo = "Continuar", acao = function() iniciar(true) end } end
		ops[#ops + 1] = { rotulo = "Novo jogo", acao = function()
			if not temSave then iniciar(false) return end
			Input.desempilharMenu(acao)
			require("lib.ui").dialogo(view, { linhas = { { t = "Começar um novo jogo apaga o progresso salvo. Confirme em \"Novo jogo\" de novo para apagar." } } }, function()
				temSave = false
				reabrir()
			end)
		end }
		ops[#ops + 1] = { rotulo = "Opções", acao = function() Input.desempilharMenu(acao); require("lib.opcoes").tela(view, reabrir) end }
		ops[#ops + 1] = { rotulo = "Créditos", acao = function() Input.desempilharMenu(acao); require("lib.opcoes").creditos(view, reabrir) end }
		local g = display.newGroup(); self.view:insert(g)
		local _, _, right = require("lib.tela").area()
		local x, y = math.min(right - 128, UI.W + 20), 212 - #ops * 34
		UI.painel(g, x, y, 122, #ops * 34 + 12)
		lista = UI.lista(g, x + 6, y + 6, 110, ops)
		lista.grupo = g
		acao = function(a) lista.acao(a) end
		Input.empilharMenu(acao)
		Som.musica("titulo")
		if scene.botao then scene.botao.alpha = 1 end
	end
end

function scene:hide(event)
	if event.phase == "will" then
		Input.desempilharMenu(acao)
		if lista and lista.grupo then display.remove(lista.grupo) lista = nil end
	end
end

scene:addEventListener("create", scene)
scene:addEventListener("show", scene)
scene:addEventListener("hide", scene)
return scene
