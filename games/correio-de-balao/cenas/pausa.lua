-- Pausa (overlay sobre o voo): continuar, reiniciar, som/vibração rápidos e sair.
local composer = require("composer")
local Fonte = require("lib.fonte")
local UI = require("lib.ui")
local Som = require("lib.som")
local Perfil = require("lib.perfil")

local cena = composer.newScene()
local C = UI.cores
local menu

function cena:create(e)
	local view = self.view
	local p = e.params or {}
	local pai = e.parent
	UI.veu(view, 0.62)
	UI.painel(view, 240, 135, 232, 214, "papel")
	Fonte.texto(view, "Pausa", 240, 46, { alinhar = "centro", ancoraY = 0.5, escala = 2, cor = C.vermelho, contorno = false })
	local function continuar() composer.hideOverlay("fade", 120) end
	menu = UI.menu(continuar)
	UI.botao(view, { x = 240, y = 82, w = 184, h = 38, texto = "Continuar", icone = "play", estilo = "coral", som = "confirma", aoTocar = continuar })
	UI.botao(view, { x = 240, y = 124, w = 184, h = 36, texto = "Recomeçar o voo", icone = "voltar", estilo = "papel", aoTocar = function()
		pai:sair("cenas.ponte", { destino = "cenas.voo", params = { modo = p.modo, rota = p.rota } })
	end })
	-- alternâncias rápidas
	local O = Perfil.dados.opcoes
	local function alternar(campo, b, iconeSim, iconeNao)
		return function()
			if campo == "vibracao" then O.vibracao = not O.vibracao
			else O[campo] = (O[campo] > 0) and 0 or 0.7 end
			Perfil.salvar()
			Som.aplicarVolume(); Som.abafar(true)
			b.op.icone = ((campo == "vibracao" and O.vibracao) or (campo ~= "vibracao" and O[campo] > 0)) and iconeSim or iconeNao
			b:redesenhar()
		end
	end
	local bm = UI.botao(view, { x = 182, y = 166, w = 54, h = 36, icone = O.musica > 0 and "som" or "mudo", estilo = "creme" })
	bm.op.aoTocar = alternar("musica", bm, "som", "mudo")
	Fonte.texto(view, "Música", 182, 190, { alinhar = "centro", ancoraY = 0.5, cor = C.tinta, contorno = false })
	local be = UI.botao(view, { x = 240, y = 166, w = 54, h = 36, icone = O.efeitos > 0 and "som" or "mudo", estilo = "creme" })
	be.op.aoTocar = alternar("efeitos", be, "som", "mudo")
	Fonte.texto(view, "Efeitos", 240, 190, { alinhar = "centro", ancoraY = 0.5, cor = C.tinta, contorno = false })
	local bv = UI.botao(view, { x = 298, y = 166, w = 54, h = 36, icone = O.vibracao and "vibra" or "fechar", estilo = "creme" })
	bv.op.aoTocar = alternar("vibracao", bv, "vibra", "fechar")
	Fonte.texto(view, "Vibração", 298, 190, { alinhar = "centro", ancoraY = 0.5, cor = C.tinta, contorno = false })
	UI.botao(view, { x = 240, y = 220, w = 184, h = 36, texto = p.modo == "infinito" and "Sair para o título" or "Sair para o mapa", icone = "mapa", estilo = "papel", som = "voltar",
		aoTocar = function() pai:sair(p.modo == "infinito" and "cenas.titulo" or "cenas.mapa") end })
	menu:fechar()
end

function cena:hide(e)
	if e.phase == "will" then
		if menu then menu:destruir(); menu = nil end
		e.parent:retomar()
	end
end
function cena:destroy() if menu then menu:destruir(); menu = nil end end
cena:addEventListener("create", cena)
cena:addEventListener("hide", cena)
cena:addEventListener("destroy", cena)
return cena
