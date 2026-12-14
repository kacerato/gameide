-- Cena do mundo: mapa, entidades, HUD e controles de toque.
local composer = require("composer")
local Mundo = require("lib.mundo")
local UI = require("lib.ui")
local Input = require("lib.input")
local E = require("lib.estado")
local Som = require("lib.som")

local scene = composer.newScene()
local ultimo = nil
local rodando = false

local function laco(ev)
	if not rodando then return end
	local agora = ev.time
	local dt = ultimo and math.min(0.05, (agora - ultimo) / 1000) or 0.016
	ultimo = agora
	if not Input.emMenu() and not Mundo.trocando then
		E.G.tempo = E.G.tempo + dt
		Mundo.atualizar(dt)
	else
		-- câmera e animações de UI continuam durante diálogos
		Mundo.camera(dt)
	end
	Mundo.gHud.isVisible = not Input.emMenu()
	if Mundo.gHud.isVisible then UI.atualizarHUD() end
	Input.fimQuadro()
end

function Mundo.pausar()
	if Input.emMenu() then return end
	Som.tocar("menu")
	composer.showOverlay("cenas.pausa", { isModal = true, effect = "fade", time = 120 })
end

function Mundo.fimDeJogo()
	rodando = false
	composer.gotoScene("cenas.gameover", { effect = "fade", time = 400 })
end

function scene:create(event)
	local view = self.view
	Mundo.iniciar(view)
	local hud = UI.criarHUD(Mundo.gHud)
	hud.aoPausar = Mundo.pausar
	Input.criarToque(Mundo.gHud)
	require("lib.opcoes").aplicar()
end

function scene:show(event)
	if event.phase == "will" then
		Input.limpar()
		local G = E.G
		Mundo.carregarMapa(G.mapa or "vila", G.spawn or "cais")
		Som.musica(Mundo.mapa.props.musica)
		rodando = true
		ultimo = nil
	elseif event.phase == "did" then
		Runtime:addEventListener("enterFrame", laco)
		if not E.flag("intro") then
			E.marcar("intro")
			timer.performWithDelay(600, function() Mundo.dialogo("intro") end)
		end
	end
end

function scene:hide(event)
	if event.phase == "will" then
		rodando = false
		Runtime:removeEventListener("enterFrame", laco)
	elseif event.phase == "did" then
		Mundo.limparMapa()
	end
end

function scene:destroy(event)
	Runtime:removeEventListener("enterFrame", laco)
end

scene:addEventListener("create", scene)
scene:addEventListener("show", scene)
scene:addEventListener("hide", scene)
scene:addEventListener("destroy", scene)
return scene
