-- Tela de título: céu do amanhecer passando, balão respirando e o menu principal.
local composer = require("composer")
local Tela = require("lib.tela")
local Fonte = require("lib.fonte")
local UI = require("lib.ui")
local Som = require("lib.som")
local Perfil = require("lib.perfil")
local Atlas = require("lib.atlas")
local Parallax = require("lib.parallax")
local Teclado = require("lib.teclado")

local cena = composer.newScene()
local C = UI.cores
local S -- estado da tela

local function ir(destino, params)
	composer.gotoScene(destino, { effect = "fade", time = 280, params = params })
end

function cena:create()
	local view = self.view
	local L, T, R, B = Tela.area()
	S = { t = 0 }
	local fundo, frente = display.newGroup(), display.newGroup()
	local meio = display.newGroup()
	view:insert(fundo); view:insert(meio); view:insert(frente)
	S.ceu = Parallax.novo(fundo, frente, "amanhecer")
	-- cartas voando ao fundo e o balão
	S.cartas = {}
	for i = 1, 5 do
		local c = Atlas.sprite(meio, "objetos", "carta")
		c.x, c.y = L + i * 110, 104 + (i * 37) % 96
		c.vel = 14 + i * 3
		S.cartas[i] = c
	end
	S.balao = display.newGroup(); meio:insert(S.balao)
	S.chama = Atlas.sprite(S.balao, "balao", "chama"); S.chama.y = 5; S.chama.isVisible = false
	S.spr = Atlas.sprite(S.balao, "balao", Perfil.dados.balao)
	S.chama:toFront()
	S.balao.xScale, S.balao.yScale = 2, 2
	S.balao.x, S.balao.y = L + 62, 150

	local ui = display.newGroup(); view:insert(ui)
	-- logotipo em fonte bitmap, com sombra
	Fonte.texto(ui, "Correio de Balão", 240, 34, { alinhar = "centro", escala = 4, cor = C.vermelho }).semChecagem = true -- sombra
	Fonte.texto(ui, "Correio de Balão", 240, 31, { alinhar = "centro", escala = 4, cor = C.creme })
	Fonte.texto(ui, "entregas nas nuvens", 240, 84, { alinhar = "centro", escala = 1, cor = C.tinta, contorno = false })

	S.menu = UI.menu(function() native.requestExit() end)
	UI.botao(ui, { x = 240, y = 140, w = 156, h = 40, texto = "Campanha", icone = "carta", estilo = "coral", escala = 2, som = "confirma",
		aoTocar = function() ir("cenas.mapa") end })
	UI.botao(ui, { x = 240, y = 186, w = 156, h = 36, texto = "Infinito", icone = "infinito", estilo = "ceu", escala = 1, som = "confirma",
		aoTocar = function() ir("cenas.voo", { modo = "infinito" }) end })
	local rx = math.min(R - 60, 412)
	UI.botao(ui, { x = rx, y = 130, w = 112, h = 36, texto = "Loja", icone = "sacola", estilo = "papel", aoTocar = function() ir("cenas.loja") end })
	UI.botao(ui, { x = rx, y = 172, w = 112, h = 36, texto = "Conquistas", icone = "trofeu", estilo = "papel", aoTocar = function() ir("cenas.conquistas") end })
	UI.botao(ui, { x = rx, y = 214, w = 112, h = 36, texto = "Opções", icone = "engrenagem", estilo = "papel", aoTocar = function() ir("cenas.opcoes") end })
	S.menu:fechar()

	local rec = Perfil.dados.recorde > 0 and ("Recorde infinito: " .. Fonte.numero(Perfil.dados.recorde) .. " m") or "Segure para subir, solte para descer"
	Fonte.texto(ui, rec, 240, 222, { alinhar = "centro", ancoraY = 0.5, cor = C.creme })
	-- placas de selos e estrelas
	UI.painel(ui, R - 44, T + 15, 84, 26, "noite")
	UI.icone(ui, "selo", R - 76, T + 15)
	Fonte.texto(ui, Fonte.numero(Perfil.dados.selos), R - 8, T + 15, { alinhar = "direita", ancoraY = 0.5, cor = C.creme })
	UI.painel(ui, L + 44, T + 15, 84, 26, "noite")
	UI.icone(ui, "estrela", L + 13, T + 15)
	Fonte.texto(ui, Perfil.estrelasTotais() .. "/60", L + 80, T + 15, { alinhar = "direita", ancoraY = 0.5, cor = C.creme })
	Fonte.texto(ui, "v1.0  ·  feito na GameIDE", 240, B - 6, { alinhar = "centro", ancoraY = 1, cor = C.tinta, contorno = false })
	S.ui = ui
end

local function quadro()
	if not S then return end
	local agora = system.getTimer()
	local dt = math.min(0.05, (agora - (S.ultimo or agora)) / 1000)
	S.ultimo = agora
	S.t = S.t + dt
	S.ceu:atualizar(S.t * 22)
	local L, _, R = Tela.tudo()
	for _, c in ipairs(S.cartas) do
		c.x = c.x - c.vel * dt
		c.y = c.y + math.sin(S.t * 2 + c.vel) * 0.2
		if c.x < L - 20 then c.x = R + 20 end
	end
	-- o balão dá umas aquecidas de vez em quando
	local ciclo = S.t % 4
	S.chama.isVisible = ciclo < 0.8
	S.balao.y = 150 + math.sin(S.t * 1.2) * 8
	S.balao.rotation = math.sin(S.t * 0.9) * 3
end

function cena:show(e)
	if e.phase == "did" then
		Som.musica("tema")
		S.ultimo = system.getTimer()
		Runtime:addEventListener("enterFrame", quadro)
	end
end
function cena:hide(e)
	if e.phase == "will" then Runtime:removeEventListener("enterFrame", quadro) end
end
function cena:destroy()
	Runtime:removeEventListener("enterFrame", quadro)
	if S and S.menu then S.menu:destruir() end
	S = nil
end
cena:addEventListener("create", cena)
cena:addEventListener("show", cena)
cena:addEventListener("hide", cena)
cena:addEventListener("destroy", cena)
return cena
